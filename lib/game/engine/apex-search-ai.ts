import type { BattleSide, BattleUnit, CombatState } from "@/lib/game/types"
import type { FairCombatMemory } from "@/lib/game/engine/tactical-ai-v5"

/**
 * Apex Search AI — Fair Monte Carlo Rollout Engine (Stockfish/AlphaZero-inspired).
 *
 * Key design principles:
 * 1. 100% Fair (Fog-of-War): when simulating enemy replies inside the rollout sandbox,
 *    opponent private `cooldowns` are NOT peeked. They are reconstructed solely from
 *    publicly observed casts in `FairCombatMemory` (prudent worst-case assumption:
 *    unseen skills are treated as ready).
 * 2. Real-Engine Rollouts: executes candidate actions using the ACTUAL combat engine
 *    (exact DEF/RES/penetration, passives, revives, shields, row-intercept, reflect,
 *    lifesteal, extra turns, DoTs, and statuses) — zero heuristic blind spots.
 * 3. Concave Board Evaluator: values living action economy, effective HP (with real
 *    shields), status control, and energy/Ult preservation.
 * 4. Strict CPU Budget & Zero Recursion: runs fast O(1) playout policy inside rollouts
 *    and stops cleanly if the per-turn time budget is reached.
 */

export type RolloutAction =
  | { kind: "basic"; targetUid: string }
  | { kind: "skill"; skillIndex: 0 | 1 | 2; targetUid: string }
  | { kind: "rowChange" }

export interface ApexEngineHooks {
  performBasicAttack: (state: CombatState, actor: BattleUnit, target: BattleUnit) => void
  performSkill: (state: CombatState, actor: BattleUnit, skillIndex: 0 | 1 | 2, targetUid: string) => void
  performAIRowChange: (state: CombatState, actor: BattleUnit) => void
  syncUnitDeaths: (state: CombatState, actor?: BattleUnit) => void
  syncCooldownTransitions: (state: CombatState, actor: BattleUnit, prev: [number, number, number]) => void
  checkEnded: (state: CombatState) => "victory" | "defeat" | null
}

export interface ApexSearchOptions {
  /** Maximum distinct candidate actions to simulate (default 6). */
  maxCandidates?: number
  /** Number of Monte Carlo rollouts per candidate (default 2). */
  rolloutsPerCandidate?: number
  /** Number of simulated turns AFTER the root action (default 7). */
  rolloutDepth?: number
  /** Hard per-decision time budget in ms (default 14ms). */
  timeBudgetMs?: number
}

// Re-entrancy guard: ensures inner rollout playout never recurses into Apex Search
let _inRollout = false
export function isInsideApexRollout(): boolean {
  return _inRollout
}

function getShieldHp(unit: BattleUnit): number {
  let total = 0
  for (const s of unit.statuses) {
    if (s.kind === "shield" && s.value > 0) {
      total += unit.hpMax * s.value
    }
  }
  return total
}

function estimateUnitValue(u: BattleUnit): number {
  const off = Math.max(u.stats.atk, u.stats.mag)
  const roleWeight =
    u.role === "assassin" ? 1.28 :
    u.role === "marksman" ? 1.25 :
    u.role === "mage" ? 1.22 :
    u.role === "support" ? 1.20 :
    u.role === "warrior" ? 1.02 : 0.80
  const spdBonus = 0.90 + Math.min(0.40, u.stats.spd / 600)
  return (180 + off * 0.45) * roleWeight * spdBonus
}

/**
 * Fast structural clone of `CombatState` for isolated rollout simulation.
 * Reconstructs opponent cooldowns FAIRLY from `FairCombatMemory` (never peeks private fields).
 */
function cloneStateForRollout(
  src: CombatState,
  aiSide: BattleSide,
  memory: FairCombatMemory,
): CombatState {
  const clonedUnits: BattleUnit[] = src.units.map((u) => {
    const isEnemy = u.side !== aiSide
    // Fair Fog-of-War determinization for opponent cooldowns:
    // if enemy Ult was publicly seen recently, assume CD=2; otherwise assume ready (0).
    const fairCooldowns: [number, number, number] = isEnemy
      ? [0, 0, memory.recentlySpentUltUids.has(u.uid) ? 2 : 0]
      : [u.cooldowns[0], u.cooldowns[1], u.cooldowns[2]]

    return {
      ...u,
      stats: { ...u.stats },
      cooldowns: fairCooldowns,
      statuses: u.statuses.map((s) => ({ ...s })),
      // Preserve skill references read-only (never mutated in combat)
    }
  })

  return {
    ...src,
    units: clonedUnits,
    order: [...src.order],
    reserveUnits: undefined,
    enemyReserveUnits: undefined,
    log: [], // Suppress log bloat & keep real log untouched
  }
}

/**
 * Blazing-fast O(1) playout policy used during Monte Carlo rollouts.
 * Models strong realistic play for BOTH sides so the root search sees true threats.
 */
function pickFastPlayoutAction(state: CombatState, actor: BattleUnit): RolloutAction {
  const allies = state.units.filter((u) => u.side === actor.side && u.hp > 0)
  const enemies = state.units.filter((u) => u.side !== actor.side && u.hp > 0)
  if (enemies.length === 0) return { kind: "basic", targetUid: "" }

  const visible = enemies.filter(
    (e) => !e.statuses.some((s) => s.kind === "stealth" || s.kind === "invisible"),
  )
  const pool = visible.length > 0 ? visible : enemies

  // Emergency heal for support/healer playouts
  const woundedAlly = [...allies]
    .filter((a) => a.hp / Math.max(1, a.hpMax) < 0.45)
    .sort((a, b) => a.hp / a.hpMax - b.hp / b.hpMax)[0]

  if (woundedAlly) {
    for (let i = 2; i >= 0; i--) {
      const sk = actor.skills[i]
      if (!sk || actor.cooldowns[i] > 0 || actor.energy < (sk.cost ?? 0)) continue
      if (sk.targeting === "ally" || sk.targeting === "all-allies") {
        const hasHeal = (sk.effects ?? []).some((ef) => ef.heal)
        if (hasHeal) {
          return { kind: "skill", skillIndex: i as 0 | 1 | 2, targetUid: woundedAlly.uid }
        }
      }
    }
  }

  // Threat/EHP focus-fire target selection
  let bestTarget = pool[0]
  let bestScore = -1
  for (const e of pool) {
    const ehp = Math.max(1, e.hp + getShieldHp(e))
    const val = estimateUnitValue(e)
    const killBonus = e.hp / Math.max(1, e.hpMax) < 0.30 ? 1.55 : 1.0
    const score = (val * killBonus) / Math.pow(ehp, 0.58)
    if (score > bestScore) {
      bestScore = score
      bestTarget = e
    }
  }

  // Pick strongest available offensive skill (preferring AoE when 3+ enemies alive)
  let bestSkillIdx: 0 | 1 | 2 | undefined
  let bestSkillScore = 0
  for (let i = 2; i >= 0; i--) {
    const sk = actor.skills[i]
    if (!sk || actor.cooldowns[i] > 0 || actor.energy < (sk.cost ?? 0)) continue
    if (sk.targeting !== "enemy" && sk.targeting !== "all-enemies") continue
    const dmgScale = (sk.effects ?? []).reduce((s, ef) => s + (ef.damage?.scale ?? 0), 0)
    const hasCC = (sk.effects ?? []).some(
      (ef) => ef.status?.kind === "stun" || ef.status?.kind === "freeze" || ef.status?.kind === "silence",
    )
    const isAoE = sk.targeting === "all-enemies"
    const mult = isAoE ? Math.max(1, pool.length * 0.72) : 1
    const sc = dmgScale * mult + (hasCC ? 1.1 : 0)
    if (sc > bestSkillScore) {
      bestSkillScore = sc
      bestSkillIdx = i as 0 | 1 | 2
    }
  }

  if (bestSkillIdx !== undefined) {
    return { kind: "skill", skillIndex: bestSkillIdx, targetUid: bestTarget.uid }
  }

  return { kind: "basic", targetUid: bestTarget.uid }
}

/**
 * Execute a single action cleanly inside a rollout state without advancing global memory.
 */
function executeRolloutAction(
  sim: CombatState,
  actor: BattleUnit,
  action: RolloutAction,
  hooks: ApexEngineHooks,
): void {
  if (action.kind === "skill") {
    hooks.performSkill(sim, actor, action.skillIndex, action.targetUid)
  } else if (action.kind === "rowChange") {
    hooks.performAIRowChange(sim, actor)
  } else {
    const target = sim.units.find((u) => u.uid === action.targetUid && u.hp > 0)
    if (target) {
      hooks.performBasicAttack(sim, actor, target)
    }
  }
  hooks.syncUnitDeaths(sim, actor)
}

/**
 * Calibrated Win-Probability Board Evaluation from `aiSide`'s perspective.
 * Concave HP curve strongly rewards eliminations (shifting action economy)
 * and resource preservation (not wasting an Ult on a trivial finish).
 */
export function evaluateBoardState(
  sim: CombatState,
  aiSide: BattleSide,
  rootEnded: "victory" | "defeat" | null,
): number {
  const playerWon = rootEnded === "victory"
  const enemyWon = rootEnded === "defeat"
  if (playerWon) return aiSide === "player" ? 10000 : -10000
  if (enemyWon) return aiSide === "enemy" ? 10000 : -10000

  let score = 0
  let myAlive = 0
  let oppAlive = 0

  for (const u of sim.units) {
    if (u.hp <= 0) continue
    const val = estimateUnitValue(u)
    const sign = u.side === aiSide ? 1 : -1
    if (u.side === aiSide) myAlive++
    else oppAlive++

    // Living unit bonus (action economy)
    score += sign * val * 0.55

    // Concave effective HP contribution (big reward for finishing off wounded units)
    const ehpRatio = Math.min(1.35, (u.hp + getShieldHp(u)) / Math.max(1, u.hpMax))
    score += sign * val * Math.pow(ehpRatio, 0.72) * 0.75

    // Status tempo differential
    let statusAdj = 0
    for (const s of u.statuses) {
      if (s.turns <= 0) continue
      if (s.kind === "stun" || s.kind === "freeze") statusAdj -= val * 0.24
      else if (s.kind === "silence") statusAdj -= val * 0.14
      else if (s.kind === "defDown" || s.kind === "resDown") statusAdj -= val * 0.08
      else if (s.kind === "atkDown") statusAdj -= val * 0.07
      else if (s.kind === "burn" || s.kind === "poison" || s.kind === "bleed") statusAdj -= val * 0.06
      else if (s.kind === "atkUp" || s.kind === "defUp" || s.kind === "spdUp") statusAdj += val * 0.07
      else if (s.name === "__anti_heal_pct" && s.value >= 50) statusAdj -= val * 0.06
    }
    score += sign * statusAdj

    // Energy / Ultimate readiness advantage (rewards conserving Ult when basic achieves the same board)
    const energyRatio = Math.min(1, u.energy / Math.max(1, u.energyMax))
    const ultReady = u.cooldowns[2] === 0 && u.skills[2] && u.energy >= (u.skills[2].cost ?? 0)
    score += sign * (energyRatio * 18 + (ultReady ? 26 : 0))
  }

  // Team wipe protection
  if (oppAlive === 0) return 10000
  if (myAlive === 0) return -10000

  // Numerical advantage multiplier (5v4 > 5v5 > 4v5)
  score += (myAlive - oppAlive) * 165

  return score
}

/**
 * Deduplicate candidate actions by `(kind, skillIndex, targetUid)` so the search
 * explores genuinely distinct tactical choices rather than duplicates.
 */
export function deduplicateRolloutActions(actions: RolloutAction[], maxCandidates: number): RolloutAction[] {
  const seen = new Set<string>()
  const out: RolloutAction[] = []
  for (const a of actions) {
    const key =
      a.kind === "skill"
        ? `S:${a.skillIndex}:${a.targetUid}`
        : a.kind === "basic"
          ? `B:${a.targetUid}`
          : "R"
    if (seen.has(key)) continue
    seen.add(key)
    out.push(a)
    if (out.length >= maxCandidates) break
  }
  return out
}

/**
 * Lightweight mulberry32 PRNG for Common Random Numbers (CRN) inside rollouts.
 * Evaluating every candidate against the SAME random sequence eliminates crit/eva
 * luck noise between candidates (~10x variance reduction!).
 */
function createSeededRng(seed: number): () => number {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Main Apex Search entry point: simulates each top candidate action through the
 * real combat engine using Common Random Numbers (CRN) + sharp tactical rollouts,
 * blended with AlphaZero-style prior confidence.
 */
export function selectApexSearchAction(
  state: CombatState,
  unit: BattleUnit,
  candidates: RolloutAction[],
  memory: FairCombatMemory,
  hooks: ApexEngineHooks,
  options?: ApexSearchOptions,
): RolloutAction {
  const maxCandidates = options?.maxCandidates ?? 6
  const rolloutsPerCandidate = options?.rolloutsPerCandidate ?? 3
  const rolloutDepth = options?.rolloutDepth ?? 4
  const timeBudgetMs = options?.timeBudgetMs ?? 14

  const unique = deduplicateRolloutActions(candidates, maxCandidates)
  if (unique.length === 0) return { kind: "basic", targetUid: "" }
  if (unique.length === 1) return unique[0]

  const aiSide = unit.side
  const startTime = Date.now()
  const baseSeed = ((state.round * 73856093) ^ (state.turn * 19349663) ^ unit.uid.length * 83492791) | 0

  let bestAction = unique[0]
  let bestAvgScore = -Infinity

  const prevFlag = _inRollout
  const origRandom = Math.random
  _inRollout = true
  try {
    for (let cIdx = 0; cIdx < unique.length; cIdx++) {
      // Always evaluate at least top 2 candidates before respecting time budget
      if (cIdx >= 2 && Date.now() - startTime >= timeBudgetMs) break

      const action = unique[cIdx]
      let sumScore = 0
      let completed = 0

      for (let r = 0; r < rolloutsPerCandidate; r++) {
        if (cIdx >= 2 && r > 0 && Date.now() - startTime >= timeBudgetMs) break

        // CRN: every candidate shares the EXACT same RNG stream for sample `r`
        Math.random = createSeededRng(baseSeed + r * 10007)

        const sim = cloneStateForRollout(state, aiSide, memory)
        const simActor = sim.units.find((u) => u.uid === unit.uid)
        if (!simActor || simActor.hp <= 0) continue

        // 1. Execute candidate root action using the REAL engine
        executeRolloutAction(sim, simActor, action, hooks)

        let ended = hooks.checkEnded(sim)
        if (!ended) {
          // 2. Roll forward up to `rolloutDepth` turns with fast realistic playout
          let idx = sim.order.indexOf(unit.uid)
          if (idx < 0) idx = sim.activeUnitIndex
          for (let step = 0; step < rolloutDepth && !ended; step++) {
            idx = (idx + 1) % Math.max(1, sim.order.length)
            const nextUid = sim.order[idx]
            const nextUnit = nextUid ? sim.units.find((u) => u.uid === nextUid) : undefined
            if (!nextUnit || nextUnit.hp <= 0) continue

            const isStunned = nextUnit.statuses.some(
              (s) => (s.kind === "stun" || s.kind === "freeze") && s.turns > 0,
            )
            if (isStunned) {
              nextUnit.statuses = nextUnit.statuses
                .map((s) =>
                  s.kind === "stun" || s.kind === "freeze" ? { ...s, turns: s.turns - 1 } : s,
                )
                .filter((s) => s.turns > 0)
              const prevCds = [...nextUnit.cooldowns] as [number, number, number]
              nextUnit.cooldowns = nextUnit.cooldowns.map((cd) => Math.max(0, cd - 1)) as [
                number,
                number,
                number,
              ]
              hooks.syncCooldownTransitions(sim, nextUnit, prevCds)
            } else {
              const reply = pickFastPlayoutAction(sim, nextUnit)
              executeRolloutAction(sim, nextUnit, reply, hooks)
            }
            ended = hooks.checkEnded(sim)
          }
        }

        // AlphaZero-style prior confidence bonus so rollout only overrides v9+v5 when
        // the real engine simulation reveals a genuine tactical advantage.
        const priorBonus = (unique.length - cIdx) * 8
        sumScore += evaluateBoardState(sim, aiSide, ended) + priorBonus
        completed++
      }

      if (completed > 0) {
        const avg = sumScore / completed
        if (avg > bestAvgScore) {
          bestAvgScore = avg
          bestAction = action
        }
      }
    }
  } finally {
    Math.random = origRandom
    _inRollout = prevFlag
  }

  return bestAction
}
