import type { BattleSide, BattleUnit, CombatState } from "@/lib/game/types"

/**
 * Tactical AI v5 (Grandmaster Fair Edition) — full-strength from Stage 1.
 *
 * Principles:
 * 1. Fog-of-war fairness: NEVER reads hidden opponent cooldowns directly.
 *    Tracks only publicly visible events from `state.log` + visible board state.
 * 2. Exact DEF/RES/Pen/Buff/Shield math for damage estimation & effective HP
 *    (eliminates false-lethal bugs that caused premature target switching).
 * 3. Action-economy Focus Fire (`threat / EHP`) + Turn-Order Tempo denial.
 * 4. Shared round-level Team Intent with AoE reservation (anti-overkill & anti-double-heal).
 * 5. Adaptive Re-targeting when a carry is heavily protected/healed across rounds.
 */

export type TeamIntentMode =
  | "burst_finish"
  | "break_support"
  | "focus_carry"
  | "defend_recover"

export interface FairCombatMemory {
  /** Estimated remaining cooldowns observed from public cast history (never reads hidden fields). */
  observedUltCastAt: Map<string, number>
  /** Observed damage output per enemy unit. */
  observedDamageByUnit: Map<string, number>
  /** Observed healing/shielding actions per enemy unit. */
  observedSupportByUnit: Map<string, number>
  /** Real threat champion identified purely from observed output + visible stats. */
  identifiedCarryUid: string | null
  /** Top support threat identified from observed heals/shields + role. */
  identifiedSupportUid: string | null
  /** Enemies estimated to have recently spent their ultimate (vulnerable window). */
  recentlySpentUltUids: Set<string>
}

export interface TeamIntentPlan {
  mode: TeamIntentMode
  primaryTargetUid: string | null
  secondaryTargetUid: string | null
  /** Estimated non-crit incoming damage reserved onto targets by allies this round. */
  reservedDamageByTarget: Map<string, number>
  /** Ally UIDs already prioritized for healing this round (anti-double-heal). */
  reservedHeals: Set<string>
  /** Enemy UIDs already targeted for hard CC this round (anti-double-stun). */
  reservedCC: Set<string>
}

const DEF_SCALAR = 3500
const MAX_MIT = 0.35

const NATURAL_DEF_PEN: Record<string, number> = {
  common: 0.00,
  rare: 0.04,
  uncommon: 0.04,
  epic: 0.08,
  legendary: 0.14,
  mythic: 0.20,
  celestial: 0.28,
  transcendent: 0.35,
  divine: 0.42,
  primordial: 0.50,
}

const _roundIntentCache = new WeakMap<CombatState, Map<string, TeamIntentPlan>>()

function getOrCreateCache(state: CombatState): Map<string, TeamIntentPlan> {
  let m = _roundIntentCache.get(state)
  if (!m) {
    m = new Map()
    _roundIntentCache.set(state, m)
  }
  return m
}

function getShieldHp(unit: BattleUnit): number {
  let total = 0
  for (const s of unit.statuses) {
    if (s.kind === "shield" && s.value > 0) {
      total += unit.hpMax * s.value
    }
  }
  return Math.round(total)
}

function getEffectiveHp(unit: BattleUnit): number {
  return Math.max(1, unit.hp + getShieldHp(unit))
}

function getEffectiveSpd(unit: BattleUnit): number {
  const spdUp = unit.statuses.filter((s) => s.kind === "spdUp" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0)
  const spdDown = unit.statuses.filter((s) => s.kind === "spdDown" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0)
  return Math.max(1, unit.stats.spd * (1 + (spdUp - spdDown) / 100))
}

function isHardCCd(unit: BattleUnit): boolean {
  return unit.statuses.some((s) => (s.kind === "stun" || s.kind === "freeze") && s.turns > 0)
}

function getAntiHealPct(unit: BattleUnit): number {
  return Math.min(100, unit.statuses.filter((s) => s.name === "__anti_heal_pct").reduce((a, s) => a + s.value, 0))
}

function estimateUnitThreat(unit: BattleUnit, memory: FairCombatMemory): number {
  const observedDmg = memory.observedDamageByUnit.get(unit.uid) ?? 0
  const off = Math.max(unit.stats.atk, unit.stats.mag)
  const critFactor = 1 + Math.min(0.6, (unit.stats.crit ?? 0.05)) * 0.5
  const roleMult =
    unit.role === "assassin" ? 1.28 :
    unit.role === "marksman" ? 1.25 :
    unit.role === "mage" ? 1.22 :
    unit.role === "support" ? 1.18 :
    unit.role === "warrior" ? 1.0 : 0.72
  const supActs = memory.observedSupportByUnit.get(unit.uid) ?? 0
  const supBonus = unit.role === "support" ? 140 + supActs * 90 : supActs * 60
  const spdBonus = 0.85 + Math.min(0.45, getEffectiveSpd(unit) / 600)
  return (Math.max(off * critFactor, observedDmg * 0.65) * roleMult + supBonus) * spdBonus
}

/**
 * Exact mitigated single-target damage estimate mirroring `combat.ts` math.
 * Returns `{ floor, expected }` so lethal checks stay conservative (non-crit)
 * while scoring uses true expected value.
 */
function estimateActionDamageVsTarget(
  caster: BattleUnit,
  target: BattleUnit,
  skillIndex?: 0 | 1 | 2,
): { floor: number; expected: number; isAoE: boolean; appliesCC: boolean } {
  const atkUp = caster.statuses.filter((s) => s.kind === "atkUp" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0)
  const atkDown = caster.statuses.filter((s) => s.kind === "atkDown" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0)
  const atkNetPct = Math.min(100, atkUp - atkDown)

  const casterRarity = caster.effectiveRarity ?? caster.rarity
  const naturalPen = NATURAL_DEF_PEN[casterRarity] ?? 0
  const blessingPen = (caster.statuses.find((s) => s.name === "__armor_pen")?.value ?? 0) / 100
  const totalPen = Math.min(0.90, naturalPen + blessingPen)

  const defUp = target.statuses.filter((s) => s.kind === "defUp" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0)
  const defDown = Math.min(50, target.statuses.filter((s) => s.kind === "defDown" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0))
  const resDown = Math.min(50, target.statuses.filter((s) => s.kind === "resDown" && !s.name.startsWith("__")).reduce((a, s) => a + s.value, 0))

  const physMit = Math.min(
    MAX_MIT,
    Math.max(0, target.stats.def * (1 + (defUp - defDown) / 100) * (1 - totalPen)) /
      (Math.max(0, target.stats.def * (1 + (defUp - defDown) / 100) * (1 - totalPen)) + DEF_SCALAR),
  )
  const magMit = Math.min(
    MAX_MIT,
    Math.max(0, target.stats.res * (1 - resDown / 100) * (1 - totalPen)) /
      (Math.max(0, target.stats.res * (1 - resDown / 100) * (1 - totalPen)) + DEF_SCALAR),
  )

  const critChance = Math.min(0.95, Math.max(0, caster.stats.crit ?? 0.05))
  const critEV = 1 + critChance * 0.55

  const sealFactor =
    (caster.sealTiers ?? 0) >= 2 ? Math.max(0.75, 1 - ((caster.sealTiers ?? 0) - 1) * 0.08) : 1

  const calcPart = (statName: string, dmgType: string, scale: number): number => {
    const isMag = statName === "mag"
    const base = isMag ? caster.stats.mag : caster.stats.atk
    const magUp = isMag ? caster.statuses.filter((s) => s.name === "__mag_up").reduce((a, s) => a + s.value, 0) : 0
    const mit = dmgType === "true" ? 0 : dmgType === "magic" ? magMit : physMit
    return Math.max(1, base * scale * sealFactor * (1 - mit) * (1 + (atkNetPct + magUp) / 100))
  }

  if (skillIndex === undefined) {
    const useMag = caster.stats.mag > caster.stats.atk
    const floor = Math.round(calcPart(useMag ? "mag" : "atk", useMag ? "magic" : "physical", 1.0))
    return { floor, expected: Math.round(floor * critEV), isAoE: false, appliesCC: false }
  }

  const sk = caster.skills[skillIndex]
  if (!sk) {
    const useMag = caster.stats.mag > caster.stats.atk
    const floor = Math.round(calcPart(useMag ? "mag" : "atk", useMag ? "magic" : "physical", 1.0))
    return { floor, expected: Math.round(floor * critEV), isAoE: false, appliesCC: false }
  }

  let totalFloor = 0
  let appliesCC = false
  for (const ef of sk.effects ?? []) {
    if (ef.damage?.scale) {
      totalFloor += calcPart(ef.damage.stat ?? "atk", ef.damage.type ?? "physical", ef.damage.scale)
    }
    if (ef.status?.kind === "stun" || ef.status?.kind === "freeze" || ef.status?.kind === "silence") {
      appliesCC = true
    }
  }

  const isAoE = sk.targeting === "all-enemies"
  const floor = Math.round(totalFloor)
  return { floor, expected: Math.round(floor * critEV), isAoE, appliesCC }
}

/**
 * Layer 1 — Fair Perception: build memory exclusively from public combat log & visible board state.
 */
export function buildFairCombatMemory(
  state: CombatState,
  aiSide: BattleSide,
  aliveEnemies: BattleUnit[],
): FairCombatMemory {
  const enemyIds = new Set(aliveEnemies.map((u) => u.uid))
  const observedUltCastAt = new Map<string, number>()
  const observedDamageByUnit = new Map<string, number>()
  const observedSupportByUnit = new Map<string, number>()

  for (const e of aliveEnemies) {
    observedDamageByUnit.set(e.uid, e.damageDealtTotal ?? 0)
  }

  // Parse public log entries to observe cast history without peeking into hidden `e.cooldowns`
  const log = state.log ?? []
  const startIdx = Math.max(0, log.length - 90)
  for (let i = startIdx; i < log.length; i++) {
    const entry = log[i]
    const casterUid = entry.casterUid
    if (!casterUid || !enemyIds.has(casterUid)) continue

    if (entry.kind === "damage" && typeof entry.dmgAmount === "number") {
      observedDamageByUnit.set(
        casterUid,
        Math.max(observedDamageByUnit.get(casterUid) ?? 0, entry.dmgAmount),
      )
    }
    if (entry.kind === "heal" || entry.kind === "buff") {
      observedSupportByUnit.set(casterUid, (observedSupportByUnit.get(casterUid) ?? 0) + 1)
    }
    const txt = entry.text ?? ""
    if (entry.kind === "skill" && (txt.includes("ULT") || txt.includes("⚡") || txt.includes("★"))) {
      observedUltCastAt.set(casterUid, i)
    }
  }

  // Identify most dangerous observed carry & support
  let identifiedCarryUid: string | null = null
  let bestCarryScore = -1
  let identifiedSupportUid: string | null = null
  let bestSupportScore = -1

  for (const e of aliveEnemies) {
    const dmg = observedDamageByUnit.get(e.uid) ?? 0
    const off = Math.max(e.stats.atk, e.stats.mag)
    const carryScore =
      dmg * 1.4 + off * 2.2 + (e.role === "assassin" || e.role === "marksman" || e.role === "mage" ? 220 : 0)
    if (carryScore > bestCarryScore) {
      bestCarryScore = carryScore
      identifiedCarryUid = e.uid
    }

    const supActs = observedSupportByUnit.get(e.uid) ?? 0
    const supScore = supActs * 180 + (e.role === "support" ? 300 : 0)
    if (supScore > bestSupportScore && (supActs > 0 || e.role === "support")) {
      bestSupportScore = supScore
      identifiedSupportUid = e.uid
    }
  }

  const recentlySpentUltUids = new Set<string>()
  const recentWindow = Math.max(6, aliveEnemies.length * 2)
  for (const [uid, castIdx] of observedUltCastAt.entries()) {
    if (log.length - castIdx <= recentWindow) {
      recentlySpentUltUids.add(uid)
    }
  }

  void aiSide

  return {
    observedUltCastAt,
    observedDamageByUnit,
    observedSupportByUnit,
    identifiedCarryUid,
    identifiedSupportUid,
    recentlySpentUltUids,
  }
}

/**
 * Layer 3 & 4 — Team Intent Coordinator using Threat/EHP efficiency + Adaptive Re-targeting.
 */
export function getTeamIntentPlan(
  state: CombatState,
  aiSide: BattleSide,
  aliveAllies: BattleUnit[],
  aliveEnemies: BattleUnit[],
  memory: FairCombatMemory,
): TeamIntentPlan {
  const key = `${aiSide}:${state.round}`
  const cache = getOrCreateCache(state)
  const existing = cache.get(key)
  if (
    existing &&
    existing.primaryTargetUid &&
    aliveEnemies.some((e) => e.uid === existing.primaryTargetUid)
  ) {
    return existing
  }

  const allyHpAvg =
    aliveAllies.length > 0
      ? aliveAllies.reduce((s, a) => s + a.hp / Math.max(1, a.hpMax), 0) / aliveAllies.length
      : 1

  // Rank enemies by true focus-fire efficiency: Threat / Effective HP
  const ranked = aliveEnemies
    .map((e) => {
      const threat = estimateUnitThreat(e, memory)
      const ehp = getEffectiveHp(e)
      const efficiency = threat / Math.pow(ehp, 0.72)
      return { unit: e, threat, ehp, efficiency }
    })
    .sort((a, b) => b.efficiency - a.efficiency)

  const finisher = ranked.find((r) => r.unit.hp / Math.max(1, r.unit.hpMax) <= 0.34)?.unit ?? null
  const carry = aliveEnemies.find((e) => e.uid === memory.identifiedCarryUid) ?? null
  const support = aliveEnemies.find((e) => e.uid === memory.identifiedSupportUid) ?? null

  // Adaptive re-targeting: if it's round >= 3 and carry is still healthy (>= 75% HP)
  // while an active support is alive, pivot to break the support first.
  const carryProtected =
    Boolean(carry && support && state.round >= 3 && carry.hp / Math.max(1, carry.hpMax) >= 0.75)

  let mode: TeamIntentMode = "focus_carry"
  let primaryTargetUid: string | null = ranked[0]?.unit.uid ?? null
  let secondaryTargetUid: string | null = ranked[1]?.unit.uid ?? support?.uid ?? null

  if (allyHpAvg < 0.40 && aliveAllies.some((a) => a.role === "support")) {
    mode = "defend_recover"
    if (finisher) primaryTargetUid = finisher.uid
  } else if (finisher) {
    mode = "burst_finish"
    primaryTargetUid = finisher.uid
    secondaryTargetUid = ranked.find((r) => r.unit.uid !== finisher.uid)?.unit.uid ?? secondaryTargetUid
  } else if (carryProtected && support) {
    mode = "break_support"
    primaryTargetUid = support.uid
    secondaryTargetUid = carry?.uid ?? ranked[0]?.unit.uid ?? null
  }

  const plan: TeamIntentPlan = {
    mode,
    primaryTargetUid,
    secondaryTargetUid,
    reservedDamageByTarget: new Map(),
    reservedHeals: new Set(),
    reservedCC: new Set(),
  }
  cache.set(key, plan)
  return plan
}

/**
 * Layer 2 — Grandmaster Shallow Lookahead & Expected-Value Delta.
 * Returns a tactical score delta added on top of candidate scoring.
 */
export function evaluateTacticalV5Adjustment(
  candidate: {
    type?: string
    skillIndex?: 0 | 1 | 2
    targetUid?: string | null
    isRowChange?: boolean
    targetIsKillable?: boolean
  },
  unit: BattleUnit,
  aliveEnemies: BattleUnit[],
  aliveAllies: BattleUnit[],
  memory: FairCombatMemory,
  plan: TeamIntentPlan,
): number {
  if (candidate.isRowChange) return 0
  let delta = 0

  const target = candidate.targetUid
    ? aliveEnemies.find((e) => e.uid === candidate.targetUid) ??
      aliveAllies.find((a) => a.uid === candidate.targetUid)
    : undefined

  const isHealAction =
    candidate.type === "heal_emergency" ||
    candidate.type === "heal_ally" ||
    candidate.type === "protect_critical"

  // ── Defensive / Heal evaluation ────────────────────────────────────────
  if (isHealAction && candidate.targetUid) {
    if (plan.reservedHeals.has(candidate.targetUid)) {
      delta -= 30
    } else if (target && target.side === unit.side) {
      const hpPct = target.hp / Math.max(1, target.hpMax)
      const antiHeal = getAntiHealPct(target)
      if (antiHeal >= 70) {
        delta -= 32 // Don't waste heal into heavy anti-heal
      } else if (hpPct >= 0.90) {
        delta -= 24 // Avoid overhealing near-full allies
      } else {
        const allyPriority =
          target.role === "assassin" || target.role === "marksman" || target.role === "mage" ? 1.25 :
          target.role === "support" ? 1.15 : 0.90
        if (hpPct < 0.30) delta += Math.round(30 * allyPriority)
        else if (hpPct < 0.50) delta += Math.round(16 * allyPriority)
        else if (hpPct < 0.70) delta += Math.round(6 * allyPriority)
        delta -= Math.round(antiHeal * 0.25)
      }
    }
    return delta
  }

  // ── Non-target utility / self / team-buff skills (preserve v9's own skill scoring) ──
  if (!target || target.side === unit.side) {
    return delta
  }

  const mySpd = getEffectiveSpd(unit)
  const targetThreat = estimateUnitThreat(target, memory)
  const maxEnemyThreat = Math.max(1, ...aliveEnemies.map((e) => estimateUnitThreat(e, memory)))
  const threatNorm = targetThreat / maxEnemyThreat

  const { floor: estFloor, expected: estExpected, isAoE, appliesCC } = estimateActionDamageVsTarget(
    unit,
    target,
    candidate.skillIndex,
  )

  // Use live HP + real shield HP (never double-subtract already-resolved ally damage!)
  const targetEhp = getEffectiveHp(target)
  const effectiveRemHp = targetEhp

  // If AoE, evaluate REAL board-wide expected damage + multi-kill potential!
  if (isAoE && estExpected > 0) {
    let totalRatio = 0
    let killCount = 0
    let aliveTargetsWithHp = 0
    for (const e of aliveEnemies) {
      const eRem = getEffectiveHp(e)
      if (eRem <= 0) continue
      aliveTargetsWithHp++
      const { floor: eFloor, expected: eExp } = estimateActionDamageVsTarget(unit, e, candidate.skillIndex)
      const dmgApplied = Math.min(eRem, eExp)
      totalRatio += dmgApplied / Math.max(1, e.hpMax)
      if (eFloor >= eRem) killCount++
    }
    if (aliveTargetsWithHp === 0) return -35
    delta += Math.round(totalRatio * 24) + killCount * 32
    if (aliveTargetsWithHp >= 4) delta += 16
    else if (aliveTargetsWithHp === 3) delta += 8
    else if (aliveTargetsWithHp === 1) delta -= 10
    return delta
  }

  const isBasic = candidate.skillIndex === undefined

  // Crisp Focus-Fire nudge (sharpens v9 without overriding passive/synergy/energy scores)
  if (target.uid === plan.primaryTargetUid) delta += isBasic ? 6 : 12
  else if (target.uid === plan.secondaryTargetUid) delta += isBasic ? 2 : 5

  if (plan.mode === "break_support" && target.uid === memory.identifiedSupportUid && !isBasic) {
    delta += 10
  }

  // Efficiency reward: mild preference for high threat removed per point of remaining EHP
  if (estExpected > 0) {
    const chunkRemoved = Math.min(effectiveRemHp, estExpected) / Math.max(1, effectiveRemHp)
    delta += Math.round(chunkRemoved * (6 + threatNorm * 10))
  }

  // Guaranteed Lethal Check (using exact DEF/RES-mitigated non-crit floor!)
  if (estFloor > 0 && estFloor >= effectiveRemHp) {
    const speedTempoBonus = getEffectiveSpd(target) >= mySpd * 0.85 ? 8 : 3
    delta += Math.round(22 + threatNorm * 18 + speedTempoBonus)

    // Overkill guard: don't burn a big Ult when a basic attack already guarantees the kill
    if (candidate.skillIndex === 2 && aliveEnemies.length >= 2) {
      const basic = estimateActionDamageVsTarget(unit, target, undefined)
      if (basic.floor >= effectiveRemHp) {
        delta -= 42
      } else {
        const wastedPct = Math.max(0, (estExpected - effectiveRemHp) / Math.max(1, estExpected))
        if (wastedPct > 0.55) delta -= 12
      }
    }
  } else if (estExpected >= effectiveRemHp * 0.92 && estExpected > 0) {
    delta += Math.round(10 + threatNorm * 8)
  }

  // CC / Stun discipline: huge tempo to stun an unstunned carry; waste to double-stun
  if (appliesCC) {
    if (isHardCCd(target) || plan.reservedCC.has(target.uid)) {
      delta -= 28
    } else {
      delta += Math.round(14 + threatNorm * 18)
    }
  }

  // Penalize dumping single-target burst into an already stunned enemy when a free carry threatens us
  if (isHardCCd(target) && threatNorm < 0.75 && aliveEnemies.length >= 2 && !(estFloor >= effectiveRemHp)) {
    delta -= 10
  }

  // Shield waste awareness (real shield HP check, not broken raw fraction!)
  const shieldHp = getShieldHp(target)
  if (shieldHp >= target.hpMax * 0.15 && candidate.skillIndex === 2 && effectiveRemHp > estExpected) {
    delta -= 16
  }

  // Fair observed Ult window: pressure an enemy who just spent their Ult
  if (memory.recentlySpentUltUids.has(target.uid) && estExpected > 0) {
    delta += 10
  }

  // Anti-tank trap: unless tank is killable or the only enemy, prefer backline/DPS threats
  if (target.role === "tank" && aliveEnemies.length >= 2 && !(estFloor >= effectiveRemHp)) {
    delta -= 12
  }

  return delta
}

/**
 * Commit the chosen action into this round's shared Team Intent plan so subsequent allies adapt.
 * For AoE skills, reserves conservative non-crit damage against ALL alive enemies.
 */
export function commitActionToTeamIntent(
  plan: TeamIntentPlan,
  unit: BattleUnit,
  chosen: { skillIndex?: 0 | 1 | 2; targetUid?: string | null; type?: string },
  aliveEnemies?: BattleUnit[],
): void {
  if (!chosen.targetUid) return
  if (
    chosen.type === "heal_emergency" ||
    chosen.type === "heal_ally" ||
    chosen.type === "protect_critical"
  ) {
    plan.reservedHeals.add(chosen.targetUid)
    return
  }

  const sk = chosen.skillIndex !== undefined ? unit.skills[chosen.skillIndex] : undefined
  if (sk?.targeting === "all-enemies" && aliveEnemies && aliveEnemies.length > 0) {
    for (const e of aliveEnemies) {
      const { floor } = estimateActionDamageVsTarget(unit, e, chosen.skillIndex)
      if (floor > 0) {
        plan.reservedDamageByTarget.set(e.uid, (plan.reservedDamageByTarget.get(e.uid) ?? 0) + floor)
      }
    }
    return
  }

  const target = aliveEnemies?.find((e) => e.uid === chosen.targetUid)
  if (target) {
    const { floor, appliesCC } = estimateActionDamageVsTarget(unit, target, chosen.skillIndex)
    if (floor > 0) {
      plan.reservedDamageByTarget.set(
        target.uid,
        (plan.reservedDamageByTarget.get(target.uid) ?? 0) + floor,
      )
    }
    if (appliesCC) {
      plan.reservedCC.add(target.uid)
    }
  }
}
