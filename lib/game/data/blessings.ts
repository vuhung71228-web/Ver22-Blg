// ============================================================
// Chúc Phúc Thiên Thần (Angel Blessings) & Giao Kèo Ác Quỷ (Devil Pacts)
// ============================================================
// These are special innates equipped to heroes. Each has deep combat effects
// processed in the combat engine. A hero can only hold one (blessing OR pact).
// No two heroes in the team can share the same blessing/pact id.
// ============================================================

import type { BattleUnit, CombatLogEntry, CombatState, Skill, Stats, StatusEffect } from "@/lib/game/types"

// ============================================================
// Token items used to unlock blessings/pacts
// ============================================================
export const BLESSING_SHARD_ID = "blessing_shard"   // Angel Feather Shard
export const PACT_SHARD_ID = "pact_shard"           // Devil Contract Shard

// ============================================================
// Core effect hook types — called by combat engine
// ============================================================

export type BlessingPactContext = {
  state: CombatState
  bearer: BattleUnit  // the hero carrying the blessing/pact
  log: CombatLogEntry[]
  // Optional: attacker/target/action context
  attacker?: BattleUnit
  target?: BattleUnit
  dmg?: number
  allies?: BattleUnit[]
  enemies?: BattleUnit[]
  skillIndex?: 0 | 1 | 2
  skill?: Skill
  isUltimate?: boolean
  isEcho?: boolean
  healed?: number
  anyAttacker?: BattleUnit
  anyTarget?: BattleUnit
  deadUnit?: BattleUnit
}

export type BlessingPactHooks = {
  /** Called once when combat starts */
  onBattleStart?: (ctx: BlessingPactContext) => void
  /** Called at start of bearer's turn */
  onTurnStart?: (ctx: BlessingPactContext) => void
  /** Called at end of bearer's turn */
  onTurnEnd?: (ctx: BlessingPactContext) => void
  /** Called when bearer casts a skill (active skill or ultimate) */
  onSkillCast?: (ctx: BlessingPactContext) => void
  /** Called when bearer deals damage */
  onDealDamage?: (ctx: BlessingPactContext) => void
  /** Called when bearer takes damage */
  onTakeDamage?: (ctx: BlessingPactContext) => void
  /** Called when any unit in battle deals/takes damage */
  onAnyDamage?: (ctx: BlessingPactContext) => void
  /** Called when any unit in battle heals */
  onHeal?: (ctx: BlessingPactContext) => void
  /** Called when bearer kills an enemy */
  onKill?: (ctx: BlessingPactContext) => void
  /** Called when bearer permanently dies */
  onDeath?: (ctx: BlessingPactContext) => void
  /** Called when an ally dies permanently */
  onAllyDeath?: (ctx: BlessingPactContext) => void
  /** Called when bearer's HP drops below 30% (once per battle) */
  onLowHp?: (ctx: BlessingPactContext) => void
  /** Called when bearer uses their ultimate */
  onUltimate?: (ctx: BlessingPactContext) => void
  /** Called every end-of-round (after all units acted) */
  onRoundEnd?: (ctx: BlessingPactContext) => void
}

export type BlessingKind = "blessing" | "pact"

export type BlessingPact = {
  id: string
  name: string
  kind: BlessingKind
  tier: 1 | 2 | 3   // 1=basic, 2=advanced, 3=pinnacle
  shardCost: number
  description: string  // shown in UI
  /** Extra text for the "curse" side of pacts */
  curseSuffix?: string
  /** Visual flavor */
  lore: string
  hooks: BlessingPactHooks
}

// ============================================================
// Combat Bridge (registered by combat.ts to avoid circular imports)
// ============================================================
type CombatBridge = {
  resolveLethal?: (state: CombatState, target: BattleUnit, attacker?: BattleUnit) => void
  syncDeaths?: (state: CombatState, killer?: BattleUnit) => void
  castSkill?: (
    state: CombatState,
    caster: BattleUnit,
    skillIndex: 0 | 1 | 2,
    targetUid: string | null,
    opts?: { isEcho?: boolean; powerScale?: number; isFreeProc?: boolean },
  ) => void
}
const _bridge: CombatBridge = {}
export function registerBlessingCombatBridge(bridge: CombatBridge) {
  Object.assign(_bridge, bridge)
}

// ============================================================
// Shared Engine Helpers
// ============================================================
function uid() { return Math.random().toString(36).slice(2, 9) }

function alive(state: CombatState, side: "player" | "enemy") {
  return state.units.filter(u => u.side === side && u.hp > 0)
}

function pushLog(
  log: CombatLogEntry[],
  text: string,
  kind: CombatLogEntry["kind"] = "status",
  meta?: Pick<CombatLogEntry, "casterUid" | "targetUid" | "dmgType" | "dmgAmount" | "isCrit">,
) {
  log.push({ id: uid(), text, kind, ...meta })
}

export function getInitStat(unit: BattleUnit, key: keyof Stats): number {
  const initStats = (unit as any).__initStats as Partial<Stats> | undefined
  const baseStats = (unit as any).__baseStats as Partial<Stats> | undefined
  return initStats?.[key] ?? baseStats?.[key] ?? unit.stats[key] ?? 0
}

export function hasAntiHeal(unit: BattleUnit): boolean {
  return unit.statuses.some(
    s =>
      s.name === "Tử Huyệt" ||
      s.name === "Băng Hủy" ||
      s.name === "__walking_dead_active" ||
      s.name === "__phoenix_no_heal",
  )
}

export function isDamageImmune(unit: BattleUnit): boolean {
  return unit.statuses.some(
    s =>
      (s.name === "__damage_immune" ||
        s.name === "Thiên Thần Hộ Mệnh" ||
        s.name === "Bất Tử Vực Thẳm") &&
      s.turns > 0,
  )
}

export function isDebuffStatus(s: Pick<StatusEffect, "kind" | "name">): boolean {
  if (s.name.startsWith("__")) return false
  return ["burn", "poison", "bleed", "stun", "silence", "atkDown", "defDown", "spdDown", "resDown"].includes(s.kind)
}

function setTracker(unit: BattleUnit, name: string, value: number, turns = 9999) {
  const ex = unit.statuses.find(s => s.name === name)
  if (ex) {
    ex.value = value
    ex.turns = Math.max(ex.turns, turns)
    ex.kind = "__tracker"
  } else {
    unit.statuses.push({ id: uid(), kind: "__tracker", value, turns, name })
  }
}

function getTracker(unit: BattleUnit, name: string): StatusEffect | undefined {
  return unit.statuses.find(s => s.name === name)
}

function applyDot(unit: BattleUnit, kind: "burn" | "poison" | "bleed", value: number, turns: number, name: string, log: CombatLogEntry[], appliedBy?: string) {
  const ex = unit.statuses.find(s => s.kind === kind && s.name === name)
  if (ex) {
    ex.turns = Math.max(ex.turns, turns)
    ex.value = Math.max(ex.value, value)
    if (appliedBy) ex.appliedBy = appliedBy
    return
  }
  unit.statuses.push({ id: uid(), kind, value, turns, name, appliedBy })
  pushLog(log, `${unit.name} bị ${name}`, "status")
}

function applyBuff(unit: BattleUnit, kind: "atkUp" | "defUp" | "spdUp" | "regen" | "shield", value: number, turns: number, name: string, _log: CombatLogEntry[], appliedBy?: string) {
  if (kind === "shield" && hasAntiHeal(unit) && unit.statuses.some(s => s.name === "Tử Huyệt")) {
    return
  }
  if (kind !== "shield") {
    const ex = unit.statuses.find(s => s.kind === kind && s.name === name)
    if (ex) {
      ex.turns = Math.max(ex.turns, turns)
      ex.value = Math.max(ex.value, value)
      return
    }
  }
  unit.statuses.push({ id: uid(), kind, value, turns, name, appliedBy })
}

function applyDebuff(unit: BattleUnit, kind: "atkDown" | "defDown" | "spdDown" | "resDown" | "stun" | "silence", value: number, turns: number, name: string, log: CombatLogEntry[], appliedBy?: string) {
  if (unit.statuses.some(s => s.name === "__ksan_ccimmune")) return
  if (kind !== "stun") {
    const ex = unit.statuses.find(s => s.kind === kind && s.name === name)
    if (ex) {
      ex.turns = Math.max(ex.turns, turns)
      ex.value = Math.max(ex.value, value)
      return
    }
  }
  unit.statuses.push({ id: uid(), kind, value, turns, name, appliedBy })
  pushLog(log, `${unit.name} bị ${name}`, "status")
}

/**
 * Safely apply direct hook/proc damage:
 * - Honors 1-turn damage immunity (__damage_immune)
 * - Caps single proc damage to capMult * target.hpMax (default 2.5)
 * - Absorbs via shields and triggers Khiên Bình Minh retaliation if broken
 * - Honors Ksan Undying and triggers resolveLethal if target hits 0 HP
 */
export function applyHookDamage(
  state: CombatState,
  attacker: BattleUnit | undefined,
  target: BattleUnit,
  rawDmg: number,
  log: CombatLogEntry[],
  opts?: { canKill?: boolean; ignoreImmune?: boolean; capMult?: number },
): number {
  if (!target || target.hp <= 0 || rawDmg <= 0) return 0
  if (!opts?.ignoreImmune && isDamageImmune(target)) return 0

  let dmg = target.isDummy
    ? Math.max(1, Math.round(rawDmg))
    : Math.min(Math.round(target.hpMax * (opts?.capMult ?? 2.5)), Math.max(1, Math.round(rawDmg)))

  // Absorb via shields
  for (const status of target.statuses.filter(s => s.kind === "shield" && s.value > 0)) {
    if (dmg <= 0) break
    const shieldHp = Math.round(target.hpMax * Math.max(0, status.value))
    const absorb = Math.min(dmg, shieldHp)
    dmg -= absorb
    status.value = Math.max(0, status.value - absorb / Math.max(1, target.hpMax))
    if (status.value <= 0.001) {
      status.value = 0
      status.turns = 0
      if (status.name === "Khiên Bình Minh" && attacker && attacker.hp > 0 && !(target as any).__aegisRetaliating) {
        const ret = target.statuses.find(s => s.name.startsWith("__aegis_retalia:"))
        if (ret && ret.value > 0) {
          target.statuses = target.statuses.filter(s => !s.name.startsWith("__aegis_retalia:"))
          ;(target as any).__aegisRetaliating = true
          try {
            const retDealt = applyHookDamage(state, target, attacker, ret.value, log)
            if (retDealt > 0) {
              pushLog(log, `🌅 [Phản Đòn Bình Minh] Khiên vỡ! ${attacker.name} nhận ${retDealt} sát thương thật!`, "damage", {
                casterUid: target.uid,
                targetUid: attacker.uid,
                dmgType: "true",
                dmgAmount: retDealt,
              })
            }
          } finally {
            ;(target as any).__aegisRetaliating = false
          }
        }
      }
    }
  }

  if (dmg <= 0) return 0

  if (opts?.canKill === false) {
    const dealt = Math.min(dmg, Math.max(0, target.hp - 1))
    target.hp = Math.max(1, target.hp - dmg)
    target.damageTakenTotal = (target.damageTakenTotal ?? 0) + dealt
    return dealt
  }

  target.hp = Math.max(0, target.hp - dmg)
  target.damageTakenTotal = (target.damageTakenTotal ?? 0) + dmg

  if (target.hp <= 0 && target.statuses.some(s => s.name === "__ksan_undying")) {
    target.hp = 1
    pushLog(log, `🛡⚡ ${target.name} BẤT TỬ NHẤT KÍCH! Sống sót với 1 Máu!`, "system")
    return dmg
  }

  if (target.hp <= 0) {
    _bridge.resolveLethal?.(state, target, attacker)
  }

  return dmg
}

/**
 * Safely apply hook healing:
 * - Honors anti-heal (Tử Huyệt, Băng Hủy, Xác Chết Biết Đi, Phượng Hoàng)
 * - Applies Chiến Hỏa healing reduction
 * - Fires onHeal hooks with recursion guard
 */
export function applyHookHeal(
  state: CombatState,
  unit: BattleUnit,
  rawHeal: number,
  log?: CombatLogEntry[],
): number {
  if (!unit || unit.hp <= 0 || rawHeal <= 0) return 0
  if (hasAntiHeal(unit)) return 0

  const warFire = unit.statuses.find(s => s.kind === "warFire")
  const wfMult = warFire ? Math.max(0.1, 1 - warFire.value) : 1
  const heal = Math.max(0, Math.round(rawHeal * wfMult))
  if (heal <= 0) return 0

  const before = unit.hp
  unit.hp = Math.min(unit.hpMax, unit.hp + heal)
  const actual = unit.hp - before

  if (actual > 0 && !(state as any).__inOnHeal) {
    ;(state as any).__inOnHeal = true
    try {
      for (const u of state.units) {
        if (u.hp <= 0 || !u.blessingPactId) continue
        const bp = ALL_BY_ID[u.blessingPactId]
        if (bp?.hooks.onHeal) {
          bp.hooks.onHeal({
            state,
            bearer: u,
            log: log ?? state.log,
            target: unit,
            healed: actual,
            allies: alive(state, u.side),
            enemies: alive(state, u.side === "player" ? "enemy" : "player"),
          })
        }
      }
    } finally {
      ;(state as any).__inOnHeal = false
    }
  }

  return actual
}

/** Process Ký Ức Ánh Sáng spirits at end of each round */
export function processLightMemories(state: CombatState): void {
  if (!state.lightMemories || state.lightMemories.length === 0) return
  for (const mem of state.lightMemories) {
    if (mem.turns <= 0) continue
    const allies = alive(state, mem.side)
    const enemies = alive(state, mem.side === "player" ? "enemy" : "player")
    if (allies.length === 0) {
      mem.turns = 0
      continue
    }
    if (enemies.length > 0) {
      const target = enemies[Math.floor(Math.random() * enemies.length)]
      const raw = Math.max(1, Math.round(mem.mag * 1.15))
      const dealt = applyHookDamage(state, undefined, target, raw, state.log)
      pushLog(state.log, `👼 [Ký Ức Ánh Sáng - ${mem.name}] Linh hồn tấn công ${target.name} -${dealt}!`, "damage", {
        targetUid: target.uid,
        dmgType: "true",
        dmgAmount: dealt,
      })
    }
    const weakest = allies.reduce((a, b) => (a.hp / a.hpMax < b.hp / b.hpMax ? a : b))
    const healed = applyHookHeal(state, weakest, Math.round(weakest.hpMax * 0.10), state.log)
    if (healed > 0) {
      pushLog(state.log, `👼 [Ký Ức Chữa Lành] Hồi ${healed} Máu cho ${weakest.name}!`, "heal")
    }
    mem.turns -= 1
  }
  state.lightMemories = state.lightMemories.filter(m => m.turns > 0)
  _bridge.syncDeaths?.(state)
}

// ============================================================
// ===================== ANGEL BLESSINGS ======================
// ============================================================

export const BLESSINGS: BlessingPact[] = [

  // ── Tier 1 (5) ──────────────────────────────────────────────

  {
    id: "b_mirror_soul",
    name: "Hồn Phản Chiếu",
    kind: "blessing",
    tier: 1,
    shardCost: 4,
    description: "Mỗi khi bị tấn công, phản chiếu 15% sát thương nhận về cho kẻ tấn công dưới dạng sát thương thật. Nếu HP dưới 40%, tỉ lệ tăng lên 28% (tối đa 45% HP tối đa bản thân mỗi đòn).",
    lore: "Ánh sáng thiên thần không chỉ chữa lành — nó còn trả lại mọi đau thương.",
    hooks: {
      onTakeDamage({ state, bearer, attacker, dmg, log }) {
        if (!attacker || !dmg || dmg <= 0 || attacker.hp <= 0 || attacker.uid === bearer.uid) return
        const pct = bearer.hp / bearer.hpMax < 0.4 ? 0.28 : 0.15
        const rawReflect = Math.min(Math.round(bearer.hpMax * 0.45), Math.max(1, Math.round(dmg * pct)))
        const dealt = applyHookDamage(state, bearer, attacker, rawReflect, log)
        if (dealt > 0) {
          pushLog(log, `✨ [Hồn Phản Chiếu] ${bearer.name} phản ${dealt} sát thương thật lên ${attacker.name}!`, "damage", {
            casterUid: bearer.uid,
            targetUid: attacker.uid,
            dmgType: "true",
            dmgAmount: dealt,
          })
        }
      },
    },
  },

  {
    id: "b_last_rites",
    name: "Nghi Lễ Cuối",
    kind: "blessing",
    tier: 1,
    shardCost: 4,
    description: "Khi một đồng đội chết vĩnh viễn, tướng này hồi 12% HP tối đa, nhận +15% ATK/MAG trong 2 lượt và +10 năng lượng.",
    lore: "Linh hồn đồng đội truyền sức mạnh lúc lâm chung.",
    hooks: {
      onAllyDeath({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        const healed = applyHookHeal(state, bearer, Math.round(bearer.hpMax * 0.12), log)
        applyBuff(bearer, "atkUp", 15, 2, "Tưởng Niệm", log, bearer.uid)
        const eGain = bearer.statuses.some(s => s.name === "__void_sovereign_penalty") ? Math.round(10 * 0.6) : 10
        bearer.energy = Math.min(bearer.energyMax, bearer.energy + eGain)
        pushLog(log, `✨ [Nghi Lễ Cuối] ${bearer.name} hấp thụ ý chí đồng đội (+${healed} HP, +15% ATK/MAG, +${eGain} NL)!`, "heal")
      },
    },
  },

  {
    id: "b_chain_lightning",
    name: "Sấm Thiên Đường",
    kind: "blessing",
    tier: 1,
    shardCost: 4,
    description: "Khi gây sát thương (tối đa 1 lần/lượt), 65% cơ hội sét nhảy sang 1 kẻ địch ngẫu nhiên khác gây 45% sát thương vừa gây + 25% ATK/MAG sát thương thật.",
    lore: "Ánh sét thiên đường không dừng ở một chỗ.",
    hooks: {
      onDealDamage({ state, bearer, target, dmg, log }) {
        if (!dmg || dmg <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__clLastTurn === turnKey) return
        ;(bearer as any).__clLastTurn = turnKey
        if (Math.random() >= 0.65) return
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player").filter(u => u.uid !== target?.uid)
        if (enemies.length === 0) return
        const bounce = enemies[Math.floor(Math.random() * enemies.length)]
        const basePower = Math.max(bearer.stats.atk, bearer.stats.mag)
        const bolt = Math.max(1, Math.round(dmg * 0.45 + basePower * 0.25))
        const dealt = applyHookDamage(state, bearer, bounce, bolt, log)
        if (dealt > 0) {
          pushLog(log, `⚡ [Sấm Thiên Đường] Sét nhảy! ${bounce.name} mất ${dealt}!`, "damage", {
            casterUid: bearer.uid,
            targetUid: bounce.uid,
            dmgType: "true",
            dmgAmount: dealt,
          })
        }
      },
    },
  },

  {
    id: "b_sanctified_ground",
    name: "Thánh Địa",
    kind: "blessing",
    tier: 1,
    shardCost: 5,
    description: "Đầu mỗi lượt, thánh hóa chiến trường: bản thân và đồng đội HP% thấp nhất hồi 3.5% HP tối đa, các đồng đội còn lại hồi 1.5% HP tối đa.",
    lore: "Bước chân thiên thần biến đất thường thành đất thánh.",
    hooks: {
      onTurnStart({ state, bearer, log }) {
        const allies = alive(state, bearer.side)
        if (allies.length === 0) return
        const lowest = allies.reduce((a, b) => (a.hp / a.hpMax < b.hp / b.hpMax ? a : b))
        let totalHealed = 0
        for (const ally of allies) {
          const pct = ally.uid === bearer.uid || ally.uid === lowest.uid ? 0.035 : 0.015
          totalHealed += applyHookHeal(state, ally, Math.round(ally.hpMax * pct), log)
        }
        if (totalHealed > 0) {
          pushLog(log, `✨ [Thánh Địa] ${bearer.name} thánh hóa chiến trường, đồng đội hồi tổng ${totalHealed} HP!`, "heal")
        }
      },
    },
  },

  {
    id: "b_thorn_grace",
    name: "Ân Huệ Gai Nhọn",
    kind: "blessing",
    tier: 1,
    shardCost: 4,
    description: "Đầu mỗi lượt, mọc lớp gai thiên đường (+12% DEF trong 2 lượt). Đòn đánh tiếp theo trúng vào tướng này bị phản lại 28% sát thương thật (tối đa 40% HP tối đa bản thân), sau đó lớp gai tan biến.",
    lore: "Thiên thần không chỉ đẹp đẽ — họ còn nguy hiểm khi chạm vào.",
    hooks: {
      onTurnStart({ bearer, log }) {
        applyBuff(bearer, "defUp", 12, 2, "Gai Thiên Đường", log, bearer.uid)
        setTracker(bearer, "__thorn_grace_charge", 1, 2)
        pushLog(log, `🌹 [Ân Huệ Gai Nhọn] ${bearer.name} mọc gai thiên đường (+12% DEF)!`, "status")
      },
      onTakeDamage({ state, bearer, attacker, dmg, log }) {
        if (!attacker || !dmg || dmg <= 0 || attacker.uid === bearer.uid) return
        const charge = getTracker(bearer, "__thorn_grace_charge")
        if (!charge || charge.value <= 0) return
        bearer.statuses = bearer.statuses.filter(s => s.name !== "__thorn_grace_charge" && s.name !== "Gai Thiên Đường")
        const rawReflect = Math.min(Math.round(bearer.hpMax * 0.40), Math.max(1, Math.round(dmg * 0.28)))
        const dealt = applyHookDamage(state, bearer, attacker, rawReflect, log)
        if (dealt > 0) {
          pushLog(log, `🌹 [Gai Kích Hoạt!] ${attacker.name} chịu ${dealt} sát thương thật từ gai!`, "damage", {
            casterUid: bearer.uid,
            targetUid: attacker.uid,
            dmgType: "true",
            dmgAmount: dealt,
          })
        }
      },
    },
  },

  // ── Tier 2 (9) ──────────────────────────────────────────────

  {
    id: "b_echo_strike",
    name: "Vang Vọng Thiên Khải",
    kind: "blessing",
    tier: 2,
    shardCost: 8,
    description: "Đầu trận nhận +15 năng lượng. Ngay sau khi tung chiêu Tối Thượng, chiêu đó tự động vang vọng kích hoạt lại ngay lập tức với 70% sức mạnh (không tốn năng lượng và không bị hồi chiêu thêm).",
    lore: "Tiếng vang của thiên thần khiến phép thuật ngân mãi trong không trung.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.energy = Math.min(bearer.energyMax, bearer.energy + 15)
        pushLog(log, `🔊 [Vang Vọng Thiên Khải] ${bearer.name} khởi đầu với +15 năng lượng!`, "info")
      },
      // Thực thi vang vọng trong performSkill & autoUlt với cờ isEcho để đảm bảo không đệ quy vô hạn
    },
  },

  {
    id: "b_judgment_mark",
    name: "Dấu Phán Xét",
    kind: "blessing",
    tier: 2,
    shardCost: 8,
    description: "Khi tấn công (tối đa 1 dấu/lượt hành động), gán Dấu Phán Xét lên mục tiêu. Khi mục tiêu đủ 2 dấu, nổ tung gây 105% ATK/MAG + 5% HP tối đa địch sát thương thật và xóa dấu.",
    lore: "Trời phán xử — không phải bằng lời, mà bằng sét lửa.",
    hooks: {
      onDealDamage({ state, bearer, target, log }) {
        if (!target || target.hp <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__jmLastTurn === turnKey) return
        ;(bearer as any).__jmLastTurn = turnKey

        const markName = `__judgment_mark_${bearer.uid}`
        let markStatus = getTracker(target, markName)
        if (!markStatus) {
          markStatus = { id: uid(), kind: "__tracker", value: 0, turns: 9999, name: markName }
          target.statuses.push(markStatus)
        }
        markStatus.value += 1
        pushLog(log, `⚖️ [Dấu Phán Xét] ${target.name} nhận dấu thứ ${markStatus.value}/2!`, "status")
        if (markStatus.value >= 2) {
          target.statuses = target.statuses.filter(s => s.name !== markName)
          const power = Math.max(bearer.stats.atk, bearer.stats.mag)
          const burst = Math.max(1, Math.round(power * 1.05 + target.hpMax * 0.05))
          const dealt = applyHookDamage(state, bearer, target, burst, log)
          if (dealt > 0) {
            pushLog(log, `⚖️ [Phán Xét Khai Hỏa!] ${target.name} chịu ${dealt} sát thương thật!`, "damage", {
              casterUid: bearer.uid,
              targetUid: target.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
          }
        }
      },
    },
  },

  {
    id: "b_guardian_angel",
    name: "Thiên Thần Hộ Mệnh",
    kind: "blessing",
    tier: 2,
    shardCost: 9,
    description: "Một lần duy nhất mỗi trận, khi HP về 0 từ bất kỳ nguồn sát thương nào, hồi sinh ngay với 30% HP tối đa, xóa mọi hiệu ứng bất lợi (trừ Chiến Hỏa) và miễn sát thương 1 lượt.",
    lore: "Thiên thần hộ vệ sẽ không để linh hồn tốt lành rơi vào bóng tối.",
    hooks: {
      // Bảo vệ tử vong được xử lý thống nhất trong combat.ts resolveLethalProtection
    },
  },

  {
    id: "b_soul_link",
    name: "Liên Kết Linh Hồn",
    kind: "blessing",
    tier: 2,
    shardCost: 8,
    description: "Tướng này nhận +15% DEF và +10% RES. Khi đồng đội còn sống có HP% thấp nhất bị tấn công (trừ bản thân), 30% sát thương chuyển sang tướng này gánh thay (nếu bản thân còn >15% HP).",
    lore: "Trong ánh sáng thiên đường, ranh giới giữa hai tâm hồn tan biến.",
    hooks: {
      onBattleStart({ bearer, log }) {
        const defAdd = Math.round(getInitStat(bearer, "def") * 0.15)
        const resAdd = Math.round(getInitStat(bearer, "res") * 0.10)
        bearer.stats.def += defAdd
        bearer.stats.res += resAdd
        setTracker(bearer, "__soul_link_active", 1)
        pushLog(log, `🔗 [Liên Kết Linh Hồn] ${bearer.name} liên kết linh hồn (+${defAdd} DEF, +${resAdd} RES)!`, "info")
      },
      // Chuyển 30% sát thương từ đồng đội HP% thấp nhất được xử lý trong combat.ts rollDamage
    },
  },

  {
    id: "b_divine_timing",
    name: "Thời Khắc Thần Thánh",
    kind: "blessing",
    tier: 2,
    shardCost: 7,
    description: "Mỗi lượt tăng 12% tốc độ ban đầu (tối đa 8 lần). Khi đạt ≥190% tốc độ ban đầu lần đầu (và mỗi 3 vòng sau đó), nhận ngay 1 lượt hành động thêm (tối đa 1 lần/vòng).",
    lore: "Thời gian của thiên thần không bị trói buộc như phàm nhân.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__dt_init_spd", Math.max(1, getInitStat(bearer, "spd")))
        setTracker(bearer, "__divine_timing_stack", 0)
      },
      onTurnStart({ state, bearer, log }) {
        const initSpd = getTracker(bearer, "__dt_init_spd")?.value || Math.max(1, getInitStat(bearer, "spd"))
        const stackSt = getTracker(bearer, "__divine_timing_stack")
        const curStacks = stackSt?.value ?? 0
        if (curStacks < 8) {
          const gain = Math.max(1, Math.round(initSpd * 0.12))
          bearer.stats.spd += gain
          setTracker(bearer, "__divine_timing_stack", curStacks + 1)
          pushLog(log, `⏳ [Thời Khắc Thần Thánh] ${bearer.name} +${gain} SPD (${curStacks + 1}/8)`, "status")
        }
        if (bearer.stats.spd >= initSpd * 1.9) {
          const lastRound = getTracker(bearer, "__dt_last_extra_round")?.value ?? -99
          if (state.round - lastRound >= 3 && !(bearer as any).__inExtraTurn) {
            setTracker(bearer, "__dt_last_extra_round", state.round)
            setTracker(bearer, "__pending_extra_turn", 1, 2)
            pushLog(log, `⏳⚡ [Thời Khắc Thần Thánh] ${bearer.name} đạt ≥190% SPD — nhận thêm 1 lượt hành động ngay!`, "system")
          }
        }
      },
    },
  },

  {
    id: "b_star_formation",
    name: "Trận Hình Sao Băng",
    kind: "blessing",
    tier: 2,
    shardCost: 8,
    description: "Đầu trận, kết nối tối đa 2 đồng đội thành trận hình. Mỗi khi thành viên trận hình gây sát thương (tối đa 1 lần/lượt hành động), các thành viên khác trong trận hình hồi 2.5% HP. Nếu cả đội trận hình còn sống hết vòng 5, toàn đội nhận +16% ATK/MAG vĩnh viễn.",
    lore: "Sao băng không đi một mình — chúng tạo thành chòm sao rực rỡ.",
    hooks: {
      onBattleStart({ state, bearer, log }) {
        const allies = alive(state, bearer.side).filter(u => u.uid !== bearer.uid)
        const chosen = allies.slice().sort(() => Math.random() - 0.5).slice(0, 2)
        const ids = [bearer.uid, ...chosen.map(u => u.uid)].join(",")
        bearer.statuses.push({ id: uid(), kind: "__tracker", value: 0, turns: 9999, name: `__star_formation:${ids}` })
        if (chosen.length > 0) {
          pushLog(log, `⭐ [Trận Hình Sao Băng] ${bearer.name} kết nối với ${chosen.map(u => u.name).join(", ")}!`, "info")
        }
      },
      onAnyDamage({ state, bearer, anyAttacker, dmg, log }) {
        if (!anyAttacker || !dmg || dmg <= 0) return
        const formStatus = bearer.statuses.find(s => s.name.startsWith("__star_formation:"))
        if (!formStatus) return
        const ids = formStatus.name.split(":")[1].split(",")
        if (!ids.includes(anyAttacker.uid)) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__starProcTurn === turnKey) return
        ;(bearer as any).__starProcTurn = turnKey
        const members = state.units.filter(u => ids.includes(u.uid) && u.uid !== anyAttacker.uid && u.hp > 0)
        let total = 0
        for (const m of members) {
          total += applyHookHeal(state, m, Math.round(m.hpMax * 0.025), log)
        }
        if (total > 0) {
          pushLog(log, `⭐ [Trận Hình Sao Băng] Đồng đội trận hình hồi ${total} Máu!`, "heal")
        }
      },
      onRoundEnd({ state, bearer, log }) {
        const formStatus = bearer.statuses.find(s => s.name.startsWith("__star_formation:"))
        if (!formStatus) return
        formStatus.value += 1
        if (formStatus.value === 5) {
          const ids = formStatus.name.split(":")[1].split(",")
          const allAlive = ids.every(id => state.units.some(u => u.uid === id && u.hp > 0))
          if (allAlive) {
            for (const a of alive(state, bearer.side)) {
              a.stats.atk += Math.round(getInitStat(a, "atk") * 0.16)
              a.stats.mag += Math.round(getInitStat(a, "mag") * 0.16)
            }
            pushLog(log, `⭐ [Trận Hình Hoàn Hảo!] Toàn đội nhận +16% ATK/MAG cơ bản vĩnh viễn!`, "status")
          }
        }
      },
    },
  },

  {
    id: "b_aegis_of_dawn",
    name: "Khiên Bình Minh",
    kind: "blessing",
    tier: 2,
    shardCost: 9,
    description: "Cuối mỗi vòng, ban lớp Khiên Bình Minh cho đồng đội HP% thấp nhất (hấp thụ 8–18% HP dựa trên công/phép bản thân). Khi khiên bị đánh vỡ, kẻ phá khiên nhận 50% ATK/MAG sát thương thật.",
    lore: "Ánh bình minh bảo vệ người yếu đuối — và trừng phạt kẻ dám tấn công họ.",
    hooks: {
      onRoundEnd({ state, bearer, log }) {
        const allies = alive(state, bearer.side).filter(u => u.uid !== bearer.uid)
        const target = allies.length > 0
          ? allies.reduce((a, b) => (a.hp / a.hpMax < b.hp / b.hpMax ? a : b))
          : bearer
        const power = Math.max(bearer.stats.atk, bearer.stats.mag)
        const rawShieldHp = Math.max(Math.round(target.hpMax * 0.08), Math.round(power * 0.35))
        const shieldFrac = Math.min(0.18, rawShieldHp / Math.max(1, target.hpMax))
        target.statuses = target.statuses.filter(s => s.name !== "Khiên Bình Minh" && !s.name.startsWith("__aegis_retalia:"))
        target.statuses.push({ id: uid(), kind: "shield", value: shieldFrac, turns: 2, name: "Khiên Bình Minh" })
        target.statuses.push({
          id: uid(),
          kind: "__tracker",
          value: Math.max(1, Math.round(power * 0.50)),
          turns: 2,
          name: `__aegis_retalia:${bearer.uid}`,
        })
        pushLog(log, `🌅 [Khiên Bình Minh] ${bearer.name} ban khiên (${Math.round(shieldFrac * 100)}% HP) cho ${target.name}!`, "status")
      },
      // Phản đòn khi vỡ khiên xử lý trực tiếp trên nạn nhân trong rollDamage & applyHookDamage
    },
  },

  {
    id: "b_prayer_loop",
    name: "Vòng Cầu Nguyện",
    kind: "blessing",
    tier: 2,
    shardCost: 8,
    description: "Mỗi khi kỹ năng vừa hồi xong cooldown (về 0), toàn đội hồi 4% HP (tối đa 2 lần/vòng) và cường hóa kỹ năng đó +25% sức mạnh ở lần tung tiếp theo. Nếu là Tối Thượng vừa hết cooldown, ban thêm khiên 12% HP cho đồng đội yếu nhất.",
    lore: "Lời cầu nguyện chân thành nhất là lời cầu nguyện đúng thời điểm.",
    hooks: {
      // Phát hiện chuyển trạng thái CD > 0 -> 0 trong combat.ts syncCooldownTransitions
      onUltimate({ state, bearer, log }) {
        const hadUltReady = bearer.statuses.some(s => s.name === "__prayer_ready_2")
        if (!hadUltReady) return
        const allies = alive(state, bearer.side)
        const weakest = allies.reduce((a, b) => (a.hp / a.hpMax < b.hp / b.hpMax ? a : b))
        const shieldFrac = Math.min(0.22, Math.max(0.12, (bearer.hpMax * 0.12) / Math.max(1, weakest.hpMax)))
        applyBuff(weakest, "shield", shieldFrac, 2, "Khiên Cầu Nguyện", log, bearer.uid)
        pushLog(log, `🙏 [Tối Thượng Cầu Nguyện] Ban khiên ${Math.round(shieldFrac * 100)}% HP cho ${weakest.name}!`, "status")
      },
    },
  },

  {
    id: "b_memory_of_light",
    name: "Ký Ức Ánh Sáng",
    kind: "blessing",
    tier: 2,
    shardCost: 9,
    description: "Nhận +10% ATK/MAG cơ bản. Khi tướng này chết vĩnh viễn, để lại 'Ký Ức Ánh Sáng' tồn tại 4 vòng: cuối mỗi vòng tấn công kẻ địch ngẫu nhiên gây 115% MAG/ATK sát thương thật và hồi 10% HP cho đồng đội sống sót HP% thấp nhất.",
    lore: "Dù thân xác tan biến, ánh sáng của thiên thần vẫn còn lại chiến đấu.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.10)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.10)
        pushLog(log, `👼 [Ký Ức Ánh Sáng] ${bearer.name} nhận +10% ATK/MAG cơ bản!`, "info")
      },
      onDeath({ state, bearer, log }) {
        if (!state.lightMemories) state.lightMemories = []
        state.lightMemories.push({
          side: bearer.side,
          name: bearer.name,
          mag: Math.round(Math.max(bearer.stats.mag, bearer.stats.atk * 0.85)),
          turns: 4,
        })
        pushLog(log, `👼 [Ký Ức Ánh Sáng] Linh hồn ${bearer.name} lưu lại chiến đấu thêm 4 vòng!`, "info")
      },
    },
  },

  // ── Tier 3 (15) ──────────────────────────────────────────────

  {
    id: "b_celestial_execution",
    name: "Hành Hình Thiên Giới",
    kind: "blessing",
    tier: 3,
    shardCost: 16,
    description: "Nhận +10% ATK/MAG cơ bản. Khi hạ gục kẻ địch, lập tức chém tiếp kẻ địch còn sống ít HP nhất với 115% ATK/MAG sát thương thật. Nếu mục tiêu mới chết tiếp, xích sang kẻ tiếp theo (tối đa 4 lần/hành động).",
    lore: "Phán quyết của thiên đường không có điểm dừng cho đến khi kẻ tà ác cuối cùng sụp đổ.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.10)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.10)
        pushLog(log, `⚔️ [Hành Hình Thiên Giới] ${bearer.name} nhận +10% ATK/MAG cơ bản!`, "info")
      },
      onKill({ state, bearer, log }) {
        if ((bearer as any).__inExecChain) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__execChainTurn === turnKey) return
        ;(bearer as any).__execChainTurn = turnKey
        ;(bearer as any).__inExecChain = true
        try {
          for (let chain = 1; chain <= 4; chain++) {
            const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
            if (enemies.length === 0) break
            const nextTarget = enemies.reduce((a, b) => (a.hp < b.hp ? a : b))
            const strike = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 1.15))
            const dealt = applyHookDamage(state, bearer, nextTarget, strike, log)
            pushLog(log, `⚔️ [Hành Hình Thiên Giới] Xích ${chain}/4! ${bearer.name} chém ${nextTarget.name} -${dealt}!`, "damage", {
              casterUid: bearer.uid,
              targetUid: nextTarget.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
            if (nextTarget.hp > 0) break
            pushLog(log, `💀 ${nextTarget.name} bị tiêu diệt trong chuỗi hành hình!`, "damage")
          }
        } finally {
          ;(bearer as any).__inExecChain = false
        }
      },
    },
  },

  {
    id: "b_seraphim_aura",
    name: "Hào Quang Thánh Thần",
    kind: "blessing",
    tier: 3,
    shardCost: 18,
    description: "Đầu trận: toàn đội nhận +8% ATK và +8% MAG cơ bản. Đầu lượt tướng này: đồng đội hồi 1.5% HP (tăng lên 4% và giảm 12% DEF/RES kẻ địch trong 2 lượt khi bản thân dưới 30% HP).",
    lore: "Khi thánh thần xuất hiện, cả chiến trường rung chuyển trước uy nghi vô biên.",
    hooks: {
      onBattleStart({ state, bearer, log }) {
        for (const ally of alive(state, bearer.side)) {
          ally.stats.atk += Math.round(getInitStat(ally, "atk") * 0.08)
          ally.stats.mag += Math.round(getInitStat(ally, "mag") * 0.08)
        }
        pushLog(log, `✨ [Hào Quang Thánh Thần] Toàn đội nhận +8% ATK và MAG cơ bản!`, "status")
      },
      onTurnStart({ state, bearer, log }) {
        const desperate = bearer.hp / bearer.hpMax < 0.30
        const healPct = desperate ? 0.04 : 0.015
        for (const ally of alive(state, bearer.side)) {
          applyHookHeal(state, ally, Math.round(ally.hpMax * healPct), log)
        }
        if (desperate) {
          for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
            applyDebuff(e, "defDown", 12, 2, "Yếu Điểm Thánh", log, bearer.uid)
            applyDebuff(e, "resDown", 12, 2, "Yếu Kháng Thánh", log, bearer.uid)
          }
          pushLog(log, `🔱 [Hào Quang Khuếch Đại] ${bearer.name} cận tử — hào quang hồi 4% HP và phá 12% phòng thủ địch!`, "status")
        }
      },
    },
  },

  {
    id: "b_time_rewind",
    name: "Hoàn Lưu Thời Gian",
    kind: "blessing",
    tier: 3,
    shardCost: 17,
    description: "Một lần mỗi trận, khi một đồng đội khác sắp chết (kể cả bởi DoT hay Chiến Hỏa) lúc tướng này còn sống, hoàn lưu thời gian hồi sinh đồng đội đó với 40% HP tối đa và xóa debuff.",
    lore: "Thiên thần bậc cao không chấp nhận cái chết là điểm kết.",
    hooks: {
      // Hồi sinh đồng đội xử lý thống nhất trong resolveLethalProtection
    },
  },

  {
    id: "b_sovereign_will",
    name: "Ý Chí Thiên Vương",
    kind: "blessing",
    tier: 3,
    shardCost: 19,
    description: "Cuối mỗi vòng (tối đa 6 vòng): với mỗi đồng đội còn sống khác, tăng +4% ATK/MAG cơ bản; với mỗi kẻ địch còn sống, tăng +5% DEF/RES cơ bản.",
    lore: "Ý chí của thiên vương lớn mạnh theo từng thử thách — không bị khuất phục bởi nghịch cảnh, mà được tôi luyện từ đó.",
    hooks: {
      onRoundEnd({ state, bearer, log }) {
        const stacks = getTracker(bearer, "__sov_will_stacks")
        const cur = stacks?.value ?? 0
        if (cur >= 6) return
        const allies = state.units.filter(u => u.side === bearer.side && u.hp > 0 && u.uid !== bearer.uid).length
        const enemies = state.units.filter(u => u.side !== bearer.side && u.hp > 0).length
        const atkGain = Math.round(getInitStat(bearer, "atk") * 0.04 * allies)
        const magGain = Math.round(getInitStat(bearer, "mag") * 0.04 * allies)
        const defGain = Math.round(getInitStat(bearer, "def") * 0.05 * enemies)
        const resGain = Math.round(getInitStat(bearer, "res") * 0.05 * enemies)
        bearer.stats.atk += atkGain
        bearer.stats.mag += magGain
        bearer.stats.def += defGain
        bearer.stats.res += resGain
        setTracker(bearer, "__sov_will_stacks", cur + 1)
        if (atkGain + magGain + defGain + resGain > 0) {
          pushLog(log, `👑 [Ý Chí Thiên Vương] ${bearer.name} (${cur + 1}/6): +${atkGain} ATK, +${magGain} MAG, +${defGain} DEF!`, "status")
        }
      },
    },
  },

  {
    id: "b_astral_projection",
    name: "Phóng Chiếu Tinh Thần",
    kind: "blessing",
    tier: 3,
    shardCost: 18,
    description: "Nhận +12% ATK/MAG cơ bản. Mỗi khi tung kỹ năng thường, bản sao tinh thần đánh thêm 1 kẻ địch ngẫu nhiên gây 95% MAG/ATK sát thương thật. Nếu là Tối Thượng, bản sao tấn công toàn bộ kẻ địch gây 85% MAG/ATK sát thương thật.",
    lore: "Linh hồn thiên thần không bị giam cầm trong thân xác — nó lan tỏa khắp chiến trường như ánh sáng.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
        pushLog(log, `👻 [Phóng Chiếu Tinh Thần] ${bearer.name} nhận +12% ATK/MAG cơ bản!`, "info")
      },
      onSkillCast({ state, bearer, isUltimate, isEcho, log }) {
        if (isEcho) return
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        if (enemies.length === 0) return
        const power = Math.max(bearer.stats.mag, bearer.stats.atk * 0.85)
        if (isUltimate) {
          const raw = Math.max(1, Math.round(power * 0.85))
          for (const e of enemies) {
            const dealt = applyHookDamage(state, bearer, e, raw, log)
            if (dealt > 0) {
              pushLog(log, `👻 [Phóng Chiếu - Tối Thượng] Bản sao đánh ${e.name} -${dealt}!`, "damage", {
                casterUid: bearer.uid,
                targetUid: e.uid,
                dmgType: "true",
                dmgAmount: dealt,
              })
            }
          }
        } else {
          const target = enemies[Math.floor(Math.random() * enemies.length)]
          const raw = Math.max(1, Math.round(power * 0.95))
          const dealt = applyHookDamage(state, bearer, target, raw, log)
          if (dealt > 0) {
            pushLog(log, `👻 [Phóng Chiếu] Bản sao tinh thần đánh ${target.name} -${dealt}!`, "damage", {
              casterUid: bearer.uid,
              targetUid: target.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
          }
        }
      },
    },
  },

  {
    id: "b_eternal_covenant",
    name: "Giao Ước Vĩnh Cửu",
    kind: "blessing",
    tier: 3,
    shardCost: 20,
    description: "Mỗi khi tướng này tung kỹ năng, các đồng đội bị thương hồi 2.5% HP tối đa. Mỗi khi bất kỳ đồng đội nào (hoặc bản thân) được hồi máu, tướng này nhận +3 năng lượng (tối đa 2 lần/vòng).",
    lore: "Giao ước thiêng liêng không phân biệt khoảng cách — liên kết linh hồn vượt qua thời gian và không gian.",
    hooks: {
      onBattleStart({ bearer, log }) {
        pushLog(log, `⚡ [Giao Ước Vĩnh Cửu] ${bearer.name} lập giao ước sinh mệnh với toàn đội!`, "info")
      },
      onSkillCast({ state, bearer, isEcho, log }) {
        if (isEcho) return
        const injured = alive(state, bearer.side).filter(u => u.hp < u.hpMax)
        let total = 0
        for (const ally of injured) {
          total += applyHookHeal(state, ally, Math.round(ally.hpMax * 0.025), log)
        }
        if (total > 0) {
          pushLog(log, `✨ [Giao Ước Vĩnh Cửu] ${bearer.name} dùng chiêu giúp đồng đội hồi tổng ${total} HP!`, "heal")
        }
      },
      onHeal({ state, bearer, target }) {
        if (!target || target.side !== bearer.side || bearer.hp <= 0) return
        if (bearer.statuses.some(s => s.name === "__ult_locked")) return
        const roundKey = `__cov_e_round_${state.round}`
        const count = (bearer as any)[roundKey] ?? 0
        if (count >= 2) return
        ;(bearer as any)[roundKey] = count + 1
        const gain = bearer.statuses.some(s => s.name === "__void_sovereign_penalty") ? 2 : 3
        bearer.energy = Math.min(bearer.energyMax, bearer.energy + gain)
      },
    },
  },

  {
    id: "b_worldbreaker_light",
    name: "Ánh Sáng Phá Thế",
    kind: "blessing",
    tier: 3,
    shardCost: 19,
    description: "Nhận +10% ATK/MAG cơ bản. Một lần duy nhất khi HP giảm xuống ≤45%, tạo khiên 15% HP, bùng nổ ánh sáng gây 180% ATK/MAG sát thương thật lên toàn bộ kẻ địch, đồng thời nhận +60% xuyên giáp/kháng phép và +25% ATK/MAG trong 3 lượt.",
    lore: "Khi thiên thần đứng ở bờ vực tử vong, ánh sáng trong họ bùng cháy dữ dội nhất.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.10)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.10)
        pushLog(log, `💥 [Ánh Sáng Phá Thế] ${bearer.name} nhận +10% ATK/MAG cơ bản!`, "info")
      },
      onTakeDamage({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        if (getTracker(bearer, "__worldbreaker_used")) return
        if (bearer.hp / bearer.hpMax > 0.45) return
        setTracker(bearer, "__worldbreaker_used", 1)
        applyBuff(bearer, "shield", 0.15, 3, "Khiên Phá Thế", log, bearer.uid)
        const power = Math.max(bearer.stats.atk, bearer.stats.mag)
        const burst = Math.max(1, Math.round(power * 1.80))
        for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
          const dealt = applyHookDamage(state, bearer, e, burst, log)
          if (dealt > 0) {
            pushLog(log, `💥 [Ánh Sáng Phá Thế] ${e.name} chịu ${dealt} sát thương thật!`, "damage", {
              casterUid: bearer.uid,
              targetUid: e.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
          }
        }
        setTracker(bearer, "__armor_pen", 60, 4)
        applyBuff(bearer, "atkUp", 25, 3, "Xuyên Giáp Ánh Sáng", log, bearer.uid)
        pushLog(log, `💥 [Ánh Sáng Phá Thế] ${bearer.name} nhận khiên 15% HP, +60% Xuyên Giáp/Kháng và +25% ATK/MAG trong 3 lượt!`, "status")
      },
    },
  },

  {
    id: "b_fate_weaver",
    name: "Dệt Số Phận",
    kind: "blessing",
    tier: 3,
    shardCost: 19,
    description: "Cuối mỗi vòng: kẻ địch nhanh nhất bị giảm 25% SPD và 25% ATK/MAG trong 2 lượt; đồng đội chậm nhất nhận +25% SPD và +15% ATK/MAG trong 2 lượt.",
    lore: "Số phận không phải thứ cố định — với đôi tay đúng đắn, nó có thể được thêu dệt lại.",
    hooks: {
      onRoundEnd({ state, bearer, log }) {
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        const allies = alive(state, bearer.side)
        if (enemies.length > 0) {
          const fastEnemy = enemies.reduce((a, b) => (a.stats.spd > b.stats.spd ? a : b))
          applyDebuff(fastEnemy, "atkDown", 25, 2, "Vận Mệnh Đảo Lộn", log, bearer.uid)
          applyDebuff(fastEnemy, "spdDown", 25, 2, "Trói Vận Mệnh", log, bearer.uid)
        }
        if (allies.length > 0) {
          const slowAlly = allies.reduce((a, b) => (a.stats.spd < b.stats.spd ? a : b))
          applyBuff(slowAlly, "spdUp", 25, 2, "Dệt Tốc Độ", log, bearer.uid)
          applyBuff(slowAlly, "atkUp", 15, 2, "Dệt Sức Mạnh", log, bearer.uid)
        }
        pushLog(log, `🕸️ [Dệt Số Phận] ${bearer.name} làm chậm địch nhanh nhất (-25% SPD/ATK) và gia tốc đồng đội chậm nhất!`, "status")
      },
    },
  },

  {
    id: "b_phoenix_ascension",
    name: "Thăng Hoa Phượng Hoàng",
    kind: "blessing",
    tier: 3,
    shardCost: 20,
    description: "Lần đầu sắp chết, tái sinh ngay với 35% HP, xóa khống chế, nhận +45% ATK/MAG trong 2 lượt — nhưng bị -25% DEF và không thể nhận hồi máu trong 2 lượt đó.",
    lore: "Tro tàn của thiên thần không bao giờ lạnh — nhưng ngọn lửa tái sinh chỉ cháy một lần.",
    hooks: {
      // Hồi sinh và trạng thái __phoenix_no_heal được xử lý trong resolveLethalProtection
    },
  },

  {
    id: "b_sacred_geometry",
    name: "Hình Học Thần Thánh",
    kind: "blessing",
    tier: 3,
    shardCost: 17,
    description: "Sát thương gây ra tăng 14% cho mỗi đồng đội còn sống khác trong đội (tối đa +56%). Khi một đồng đội chết vĩnh viễn, tướng này mất 7% ATK/MAG cơ bản (tối thiểu còn 65% chỉ số đầu trận).",
    lore: "Thiên thần hiểu rằng sức mạnh thật sự đến từ sự hoàn hảo của đội hình — và mất đi một phần sẽ làm tổn thương toàn bộ.",
    hooks: {
      onBattleStart({ state, bearer, log }) {
        const count = Math.min(4, state.units.filter(u => u.side === bearer.side && u.hp > 0 && u.uid !== bearer.uid).length)
        setTracker(bearer, "__sacred_geo_bonus", count * 14)
        pushLog(log, `📐 [Hình Học Thần Thánh] ${bearer.name} nhận +${count * 14}% sát thương đội hình!`, "info")
      },
      onTurnStart({ state, bearer }) {
        const count = Math.min(4, state.units.filter(u => u.side === bearer.side && u.hp > 0 && u.uid !== bearer.uid).length)
        setTracker(bearer, "__sacred_geo_bonus", count * 14)
      },
      onAllyDeath({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        const count = Math.min(4, state.units.filter(u => u.side === bearer.side && u.hp > 0 && u.uid !== bearer.uid).length)
        setTracker(bearer, "__sacred_geo_bonus", count * 14)
        const initAtk = getInitStat(bearer, "atk")
        const initMag = getInitStat(bearer, "mag")
        const atkLoss = Math.round(initAtk * 0.07)
        const magLoss = Math.round(initMag * 0.07)
        bearer.stats.atk = Math.max(Math.round(initAtk * 0.65), bearer.stats.atk - atkLoss)
        bearer.stats.mag = Math.max(Math.round(initMag * 0.65), bearer.stats.mag - magLoss)
        pushLog(log, `📐 [Hình Học Thần Thánh] Đội hình tan vỡ — sát thương đội hình còn +${count * 14}%, giảm ${atkLoss} ATK/${magLoss} MAG!`, "status")
      },
    },
  },

  {
    id: "b_divine_paradox",
    name: "Nghịch Lý Thần Thánh",
    kind: "blessing",
    tier: 3,
    shardCost: 20,
    description: "Mỗi khi chịu sát thương (tối đa 4 lần/vòng), chuyển hóa thành năng lượng tỉ lệ theo % HP mất đi (4–28 NL). Khi đầy năng lượng và Tối Thượng sẵn sàng, tự động tung Tối Thượng miễn phí không tốn lượt (tối đa 1 lần/vòng).",
    lore: "Điều khiến thiên thần trở nên vô song không phải là bất tử — mà là biến đau thương thành sức mạnh.",
    hooks: {
      onTakeDamage({ state, bearer, dmg, log }) {
        if (bearer.hp <= 0 || !dmg || dmg <= 0) return
        if (bearer.statuses.some(s => s.name === "__ult_locked")) return
        const roundKey = `__paradox_hits_${state.round}`
        const hits = (bearer as any)[roundKey] ?? 0
        if (hits < 4) {
          ;(bearer as any)[roundKey] = hits + 1
          const gain = Math.max(4, Math.min(28, Math.round((dmg / Math.max(1, bearer.hpMax)) * 110)))
          bearer.energy = Math.min(bearer.energyMax, bearer.energy + gain)
          pushLog(log, `⚡ [Nghịch Lý] ${bearer.name} hấp thụ ${gain} năng lượng từ đau thương (${hits + 1}/4)!`, "status")
        }
        // Auto-trigger free Ult if ready and not cast this round
        const ult = bearer.skills[2]
        if (
          ult?.ultimate &&
          bearer.energy >= bearer.energyMax &&
          bearer.cooldowns[2] === 0 &&
          !bearer.statuses.some(s => s.kind === "stun" || s.kind === "silence") &&
          (bearer as any).__paradoxUltRound !== state.round &&
          !(bearer as any).__inParadoxUlt
        ) {
          ;(bearer as any).__paradoxUltRound = state.round
          ;(bearer as any).__inParadoxUlt = true
          try {
            pushLog(log, `⚡🌟 [Nghịch Lý Thần Thánh] ${bearer.name} giải phóng Tối Thượng tức thì không tốn lượt!`, "system")
            _bridge.castSkill?.(state, bearer, 2, null, { isFreeProc: true })
          } finally {
            ;(bearer as any).__inParadoxUlt = false
          }
        }
      },
    },
  },

  {
    id: "b_echo_of_creation",
    name: "Vang Vọng Khai Thiên",
    kind: "blessing",
    tier: 3,
    shardCost: 19,
    description: "Nhận +15% ATK/MAG/DEF cơ bản. Đầu mỗi lượt, giảm 50% hiệu lực của các debuff suy yếu chỉ số (hoặc xóa nếu yếu) và phục hồi 50% chỉ số gốc bị mất. Nếu đang chịu từ 2 debuff/DoT trở lên cùng lúc, lập tức nạp đầy năng lượng Tối Thượng.",
    lore: "Ký ức về hình hài hoàn hảo nhất không bao giờ phai.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.15)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.15)
        bearer.stats.def += Math.round(getInitStat(bearer, "def") * 0.15)
        setTracker(bearer, "__echo_base_atk", bearer.stats.atk)
        setTracker(bearer, "__echo_base_def", bearer.stats.def)
        setTracker(bearer, "__echo_base_spd", bearer.stats.spd)
        setTracker(bearer, "__echo_base_mag", bearer.stats.mag)
        pushLog(log, `🌌 [Vang Vọng Khai Thiên] ${bearer.name} nhận +15% ATK/MAG/DEF cơ bản!`, "info")
      },
      onTurnStart({ bearer, log }) {
        const baseAtk = getTracker(bearer, "__echo_base_atk")?.value ?? getInitStat(bearer, "atk")
        const baseDef = getTracker(bearer, "__echo_base_def")?.value ?? getInitStat(bearer, "def")
        const baseSpd = getTracker(bearer, "__echo_base_spd")?.value ?? getInitStat(bearer, "spd")
        const baseMag = getTracker(bearer, "__echo_base_mag")?.value ?? getInitStat(bearer, "mag")

        const activeDebuffs = bearer.statuses.filter(isDebuffStatus)
        let recovered = 0

        if (bearer.stats.atk < baseAtk) { bearer.stats.atk += Math.round((baseAtk - bearer.stats.atk) * 0.5); recovered++ }
        if (bearer.stats.def < baseDef) { bearer.stats.def += Math.round((baseDef - bearer.stats.def) * 0.5); recovered++ }
        if (bearer.stats.spd < baseSpd) { bearer.stats.spd += Math.round((baseSpd - bearer.stats.spd) * 0.5); recovered++ }
        if (bearer.stats.mag < baseMag) { bearer.stats.mag += Math.round((baseMag - bearer.stats.mag) * 0.5); recovered++ }

        const statDownKinds = new Set(["atkDown", "defDown", "spdDown", "resDown"])
        bearer.statuses = bearer.statuses.filter(s => {
          if (s.name.startsWith("__") || !statDownKinds.has(s.kind)) return true
          if (s.value <= 10) { recovered++; return false }
          s.value = Math.round(s.value * 0.5)
          recovered++
          return true
        })

        const totalPressure = Math.max(activeDebuffs.length, recovered)
        if (totalPressure >= 2 && !bearer.statuses.some(s => s.name === "__ult_locked")) {
          bearer.energy = bearer.energyMax
          pushLog(log, `🌌 [Vang Vọng Khai Thiên] ${bearer.name} hóa giải ${totalPressure} suy yếu — sạc đầy năng lượng Tối Thượng!`, "info")
        } else if (recovered > 0) {
          pushLog(log, `🌌 [Vang Vọng Khai Thiên] ${bearer.name} phục hồi 50% sức mạnh từ ký ức gốc!`, "status")
        }
      },
    },
  },

  {
    id: "b_sovereign_light",
    name: "Hào Quang Chủ Quyền",
    kind: "blessing",
    tier: 3,
    shardCost: 18,
    description: "Đầu trận: mọi kẻ địch có ATK/MAG cao hơn tướng này bị giảm 18%. Mỗi khi tướng này được hồi máu, 60% lượng hồi phục chuyển thành sát thương thật lên kẻ địch HP cao nhất (tối đa 25% HP bản thân/lượt). Nếu trở thành người sống sót cuối cùng của đội, bùng phát 180% ATK/MAG sát thương thật lên toàn địch.",
    lore: "Thánh thần định nghĩa lại quy luật của chiến trường.",
    hooks: {
      onBattleStart({ state, bearer, log }) {
        const myPow = Math.max(bearer.stats.atk, bearer.stats.mag)
        let count = 0
        for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
          if (e.stats.atk > myPow || e.stats.mag > myPow) {
            e.stats.atk = Math.max(1, Math.round(e.stats.atk * 0.82))
            e.stats.mag = Math.max(1, Math.round(e.stats.mag * 0.82))
            count++
          }
        }
        if (count > 0) pushLog(log, `👑 [Chủ Quyền] ${bearer.name} áp đặt! ${count} kẻ địch mạnh hơn bị -18% ATK/MAG!`, "status")
      },
      onHeal({ state, bearer, target, healed, log }) {
        if (!target || target.uid !== bearer.uid || !healed || healed <= 0) return
        const turnKey = `__sov_light_turn_${state.turn}`
        const usedCap = (bearer as any)[turnKey] ?? 0
        const maxTurnDmg = Math.round(bearer.hpMax * 0.25)
        if (usedCap >= maxTurnDmg) return
        const convert = Math.min(maxTurnDmg - usedCap, Math.max(1, Math.round(healed * 0.60)))
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        if (enemies.length === 0) return
        const fattest = enemies.reduce((a, b) => (a.hp > b.hp ? a : b))
        const dealt = applyHookDamage(state, bearer, fattest, convert, log)
        ;(bearer as any)[turnKey] = usedCap + dealt
        if (dealt > 0) {
          pushLog(log, `👑 [Hào Quang Chủ Quyền] Chuyển hóa hồi phục thành ${dealt} sát thương lên ${fattest.name}!`, "damage", {
            casterUid: bearer.uid,
            targetUid: fattest.uid,
            dmgType: "true",
            dmgAmount: dealt,
          })
        }
      },
      onAllyDeath({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        if (getTracker(bearer, "__sovereign_burst_used")) return
        const teamCount = state.units.filter(u => u.side === bearer.side).length
        const alliesAlive = alive(state, bearer.side)
        if (teamCount < 2 || alliesAlive.length !== 1 || alliesAlive[0].uid !== bearer.uid) return
        setTracker(bearer, "__sovereign_burst_used", 1)
        const burst = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 1.80))
        for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
          applyHookDamage(state, bearer, e, burst, log)
        }
        pushLog(log, `👑 [QUANG NĂNG BẤT DIỆT] ${bearer.name} — người cuối cùng — bùng phát ${burst} sát thương thật lên mọi địch!`, "damage")
      },
    },
  },

  {
    id: "b_ouroboros_cycle",
    name: "Vòng Tuần Hoàn Ouroboros",
    kind: "blessing",
    tier: 3,
    shardCost: 20,
    description: "Nhận +15% ATK/MAG cơ bản. Mỗi khi hạ gục kẻ địch (tối đa 5 lần): hồi 35% HP tối đa và nhận +12% ATK/MAG cơ bản (tối đa +60%). Nếu 4 vòng liên tiếp không hạ gục kẻ nào, mất 8% HP hiện tại và giảm 1 tầng cộng dồn.",
    lore: "Rắn cắn đuôi mình — sức mạnh chỉ tồn tại khi không ngừng săn đuổi.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.15)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.15)
        setTracker(bearer, "__ouro_no_kill_rounds", 0)
        setTracker(bearer, "__ouro_stacks", 0)
        pushLog(log, `🐍 [Ouroboros] ${bearer.name} nhận +15% Công/Phép cơ bản!`, "info")
      },
      onKill({ state, bearer, log }) {
        setTracker(bearer, "__ouro_no_kill_rounds", 0)
        const healed = applyHookHeal(state, bearer, Math.round(bearer.hpMax * 0.35), log)
        const st = getTracker(bearer, "__ouro_stacks")
        const cur = st?.value ?? 0
        if (cur < 5) {
          const atkGain = Math.round(getInitStat(bearer, "atk") * 0.12)
          const magGain = Math.round(getInitStat(bearer, "mag") * 0.12)
          bearer.stats.atk += atkGain
          bearer.stats.mag += magGain
          setTracker(bearer, "__ouro_stacks", cur + 1)
          pushLog(log, `🐍 [Ouroboros ${cur + 1}/5] ${bearer.name} hồi ${healed} HP và nhận +12% ATK/MAG cơ bản!`, "heal")
        } else if (healed > 0) {
          pushLog(log, `🐍 [Ouroboros] ${bearer.name} hồi ${healed} Máu!`, "heal")
        }
      },
      onRoundEnd({ bearer, log }) {
        const counter = getTracker(bearer, "__ouro_no_kill_rounds")
        if (!counter) return
        counter.value += 1
        if (counter.value >= 4) {
          counter.value = 0
          const cost = Math.max(1, Math.round(bearer.hp * 0.08))
          bearer.hp = Math.max(1, bearer.hp - cost)
          const st = getTracker(bearer, "__ouro_stacks")
          if (st && st.value > 0) {
            st.value -= 1
            const atkLoss = Math.round(getInitStat(bearer, "atk") * 0.12)
            const magLoss = Math.round(getInitStat(bearer, "mag") * 0.12)
            bearer.stats.atk = Math.max(1, bearer.stats.atk - atkLoss)
            bearer.stats.mag = Math.max(1, bearer.stats.mag - magLoss)
          }
          pushLog(log, `🐍 [Ouroboros Đói Khát] ${bearer.name} 4 vòng không hạ gục — mất ${cost} HP hiện tại!`, "damage", {
            casterUid: bearer.uid,
            targetUid: bearer.uid,
            dmgType: "true",
            dmgAmount: cost,
          })
        }
      },
    },
  },

  {
    id: "b_celestial_debt",
    name: "Nợ Thiên Giới",
    kind: "blessing",
    tier: 3,
    shardCost: 18,
    description: "Đầu trận vay sức mạnh thiên đường: nhận ngay +45% ATK, MAG, DEF cơ bản. Cuối mỗi vòng (trong 6 vòng), trả nợ mất 5% HP hiện tại. Khi trả đủ ở vòng 6, nhận thêm +25% ATK/MAG cơ bản vĩnh viễn.",
    lore: "Thiên đường không tặng không — nhưng kẻ trả nợ đúng hạn sẽ được thưởng hào phóng.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.45)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.45)
        bearer.stats.def += Math.round(getInitStat(bearer, "def") * 0.45)
        setTracker(bearer, "__celestial_debt_paid", 0)
        pushLog(log, `✨ [Nợ Thiên Giới] ${bearer.name} nhận +45% ATK/MAG/DEF cơ bản — trả góp 6 vòng!`, "status")
      },
      onRoundEnd({ bearer, log }) {
        const tracker = getTracker(bearer, "__celestial_debt_paid")
        if (!tracker || tracker.value >= 6) return
        tracker.value += 1
        const payment = Math.max(1, Math.round(bearer.hp * 0.05))
        bearer.hp = Math.max(1, bearer.hp - payment)
        pushLog(log, `✨ [Nợ Thiên Giới] ${bearer.name} trả ${payment} HP (vòng ${tracker.value}/6)`, "damage", {
          casterUid: bearer.uid,
          targetUid: bearer.uid,
          dmgType: "true",
          dmgAmount: payment,
        })
        if (tracker.value >= 6) {
          bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.25)
          bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.25)
          pushLog(log, `✨ [NỢ TRẢ ĐỦ!] Thiên đường thưởng ${bearer.name} +25% ATK/MAG cơ bản vĩnh viễn!`, "status")
        }
      },
    },
  },
]

// ============================================================
// ====================== DEVIL PACTS =========================
// ============================================================

export const PACTS: BlessingPact[] = [

  // ── Tier 1 (5) ──────────────────────────────────────────────

  {
    id: "p_blood_price",
    name: "Giá Máu",
    kind: "pact",
    tier: 1,
    shardCost: 4,
    description: "Tăng +36% ATK/MAG cơ bản, nhưng mỗi lượt hành động gây sát thương (tối đa 1 lần/lượt), tướng này tự mất 2.5% HP hiện tại.",
    curseSuffix: "Mỗi đòn đánh tiêu hao sinh lực của chính mình.",
    lore: "Ác quỷ cho sức mạnh đổi lấy giọt máu — và chúng không bao giờ thỏa mãn.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.36)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.36)
        pushLog(log, `🩸 [Giá Máu] ${bearer.name} nhận +36% ATK/MAG cơ bản đổi lấy sinh lực!`, "status")
      },
      onDealDamage({ state, bearer, log }) {
        const turnKey = state.turn ?? 0
        if ((bearer as any).__bloodPriceTurn === turnKey) return
        ;(bearer as any).__bloodPriceTurn = turnKey
        const cost = Math.max(1, Math.round(bearer.hp * 0.025))
        bearer.hp = Math.max(1, bearer.hp - cost)
        pushLog(log, `🩸 [Giá Máu] ${bearer.name} mất ${cost} Máu từ khế ước!`, "damage", {
          casterUid: bearer.uid,
          targetUid: bearer.uid,
          dmgType: "true",
          dmgAmount: cost,
        })
      },
    },
  },

  {
    id: "p_soul_drain",
    name: "Hút Hồn",
    kind: "pact",
    tier: 1,
    shardCost: 4,
    description: "Mỗi kẻ địch hạ gục giúp hồi 22% HP tối đa của kẻ đó (tối đa 45% HP bản thân). Đổi lại, giảm 3% SPD ban đầu sau mỗi lần giết (không thấp hơn 65% ban đầu).",
    curseSuffix: "Ác quỷ đòi phần của chúng qua tốc độ dần mòn.",
    lore: "Hút cạn linh hồn — và để lại một vết thương trong tâm hồn kẻ hút.",
    hooks: {
      onKill({ state, bearer, target, log }) {
        if (!target) return
        const stealRaw = Math.min(Math.round(bearer.hpMax * 0.45), Math.round(target.hpMax * 0.22))
        const healed = applyHookHeal(state, bearer, stealRaw, log)
        const initSpd = Math.max(10, getInitStat(bearer, "spd"))
        const spdLoss = Math.max(1, Math.round(initSpd * 0.03))
        bearer.stats.spd = Math.max(Math.round(initSpd * 0.65), bearer.stats.spd - spdLoss)
        pushLog(log, `👻 [Hút Hồn] ${bearer.name} hút ${healed} HP từ ${target.name}, mất ${spdLoss} SPD!`, "status")
      },
    },
  },

  {
    id: "p_cursed_blade",
    name: "Lưỡi Nguyền",
    kind: "pact",
    tier: 1,
    shardCost: 4,
    description: "Nhận +10% ATK/MAG cơ bản và mỗi lượt hành động đánh trúng mục tiêu đầu tiên gây 'Băng Hủy' (khóa hoàn toàn hồi máu 1 lượt). Đổi lại, bản thân mất 25% DEF và RES.",
    curseSuffix: "Vết thương của ác quỷ ngăn chặn mọi sự chữa lành.",
    lore: "Con dao nguyền từ địa ngục — cứa vào xác thịt và cả linh hồn.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.10)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.10)
        bearer.stats.def = Math.max(0, Math.round(bearer.stats.def * 0.75))
        bearer.stats.res = Math.max(0, Math.round(bearer.stats.res * 0.75))
        pushLog(log, `🗡️ [Lưỡi Nguyền] ${bearer.name} nhận +10% ATK/MAG và lưỡi khóa hồi máu (-25% DEF/RES)!`, "status")
      },
      onDealDamage({ state, bearer, target, log }) {
        if (!target || target.hp <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__cursedBladeTurn === turnKey) return
        ;(bearer as any).__cursedBladeTurn = turnKey
        const exists = target.statuses.find(s => s.name === "Băng Hủy")
        if (!exists) {
          target.statuses.push({ id: uid(), kind: "defDown", value: 0, turns: 1, name: "Băng Hủy", appliedBy: bearer.uid })
          pushLog(log, `🗡️ [Băng Hủy] ${target.name} bị khóa hoàn toàn hồi máu 1 lượt!`, "status")
        } else {
          exists.turns = Math.max(exists.turns, 1)
        }
      },
    },
  },

  {
    id: "p_reaper_pact",
    name: "Khế Ước Tử Thần",
    kind: "pact",
    tier: 1,
    shardCost: 4,
    description: "Nhận +10% ATK/MAG cơ bản và gây thêm 40% sát thương lên kẻ địch có HP dưới 45%. Đổi lại, bản thân chịu thêm 15% sát thương từ mọi nguồn.",
    curseSuffix: "Ác quỷ tử thần cũng đang dõi theo bạn.",
    lore: "Cái giao kèo với tử thần là con dao hai lưỡi — sắc bén cho cả hai phía.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.10)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.10)
        setTracker(bearer, "__dmg_taken_up", 15)
        pushLog(log, `💀 [Giao Kèo Tử Thần] ${bearer.name} nhận +10% ATK/MAG, +40% kết liễu (<45% HP) nhưng chịu +15% mọi sát thương!`, "status")
      },
      // Tăng sát thương kết liễu & +15% sát thương nhận vào xử lý trong combat.ts rollDamage
    },
  },

  {
    id: "p_envy_mark",
    name: "Dấu Ghen Tuông",
    kind: "pact",
    tier: 1,
    shardCost: 4,
    description: "Đầu trận nhận +22% ATK/MAG cơ bản và khắc Dấu Ghen Tuông lên đồng đội công cao nhất (đồng đội đó -10% ATK/MAG). Khi đồng đội bị đánh dấu chịu đòn, 20% sát thương nhận vào chuyển sang tướng này gánh thay (nếu còn >15% HP).",
    curseSuffix: "Ác quỷ biến lòng ghen tuông thành sức mạnh — và nỗi đau.",
    lore: "Sức mạnh nhìn thấy trong kẻ khác luôn ngọt ngào hơn sức mạnh của chính mình.",
    hooks: {
      onBattleStart({ state, bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.22)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.22)
        const allies = alive(state, bearer.side).filter(u => u.uid !== bearer.uid)
        if (allies.length === 0) return
        const strongest = allies.reduce((a, b) => (a.stats.atk + a.stats.mag > b.stats.atk + b.stats.mag ? a : b))
        setTracker(strongest, `__envy_mark:${bearer.uid}`, 20)
        applyDebuff(strongest, "atkDown", 10, 9999, "Ghen Tuông", log, bearer.uid)
        pushLog(log, `😤 [Dấu Ghen Tuông] ${bearer.name} (+22% ATK/MAG) hút sức mạnh từ ${strongest.name}!`, "status")
      },
    },
  },

  // ── Tier 2 (9) ──────────────────────────────────────────────

  {
    id: "p_demon_feast",
    name: "Bữa Tiệc Ác Quỷ",
    kind: "pact",
    tier: 2,
    shardCost: 7,
    description: "Nhận +18% ATK/MAG cơ bản. Sau mỗi lần hạ gục kẻ địch, nhận ngay 1 lượt hành động thêm (tối đa 2 lượt thêm/vòng). Cuối mỗi vòng mất 4.5% HP hiện tại làm thuế máu.",
    curseSuffix: "Tiệc tùng của ác quỷ luôn có hóa đơn phải trả.",
    lore: "Ác quỷ đãi tiệc bằng máu kẻ thù — và thu phí bằng máu ngươi.",
    hooks: {
      onBattleStart({ bearer }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.18)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.18)
      },
      onKill({ state, bearer, log }) {
        const roundKey = `__feast_round_${state.round}`
        const count = (bearer as any)[roundKey] ?? 0
        if (count >= 2) return
        ;(bearer as any)[roundKey] = count + 1
        setTracker(bearer, "__pending_extra_turn", 1, 2)
        pushLog(log, `😈 [Bữa Tiệc Ác Quỷ] ${bearer.name} say máu — nhận thêm 1 lượt hành động ngay!`, "system")
      },
      onRoundEnd({ bearer, log }) {
        const tax = Math.max(1, Math.round(bearer.hp * 0.045))
        bearer.hp = Math.max(1, bearer.hp - tax)
        pushLog(log, `😈 [Thuế Máu] ${bearer.name} trả ${tax} Máu cho ác quỷ!`, "damage", {
          casterUid: bearer.uid,
          targetUid: bearer.uid,
          dmgType: "true",
          dmgAmount: tax,
        })
      },
    },
  },

  {
    id: "p_void_echo",
    name: "Tiếng Vọng Hư Vô",
    kind: "pact",
    tier: 2,
    shardCost: 7,
    description: "Mỗi khi tung kỹ năng, 50% cơ hội kỹ năng đó vang vọng tung lại ngay lập tức ở 75% sức mạnh (không tốn hồi chiêu/năng lượng). Nhưng 28% cơ hội phản chấn hư vô gây 10% HP tối đa lên bản thân.",
    curseSuffix: "Hư vô không phân biệt bạn hay thù.",
    lore: "Tiếng vọng từ hư vô có thể là đồng minh — hoặc kẻ thù.",
    hooks: {
      // Thực thi trong combat.ts performSkill với cờ isEcho tránh đệ quy
    },
  },

  {
    id: "p_berserker_rage",
    name: "Cuồng Nộ Thú Ác",
    kind: "pact",
    tier: 2,
    shardCost: 8,
    description: "Mỗi lần nhận sát thương, nhận +5% ATK/MAG cơ bản (tối đa 12 tầng = +60%). Nhưng khi tấn công (tối đa 1 lần/lượt hành động), 35% cơ hội vung nhầm đánh 1 đồng đội gây 12% sát thương vừa gây.",
    curseSuffix: "Cuồng nộ không có mắt — bạn bè hay kẻ thù đều là mục tiêu.",
    lore: "Ác quỷ tặng sức mạnh từ cơn đau — nhưng sức mạnh đó mù quáng.",
    hooks: {
      onTakeDamage({ bearer, dmg, log }) {
        if (!dmg || dmg <= 0) return
        const stack = getTracker(bearer, "__berserker_stack")
        const cur = stack?.value ?? 0
        if (cur >= 12) return
        const atkGain = Math.round(getInitStat(bearer, "atk") * 0.05)
        const magGain = Math.round(getInitStat(bearer, "mag") * 0.05)
        bearer.stats.atk += atkGain
        bearer.stats.mag += magGain
        setTracker(bearer, "__berserker_stack", cur + 1)
        pushLog(log, `😤 [Cuồng Nộ] ${bearer.name} +${atkGain} ATK/+${magGain} MAG (${cur + 1}/12)!`, "status")
      },
      onDealDamage({ state, bearer, dmg, log }) {
        if (!dmg || dmg <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__berserkFfTurn === turnKey) return
        ;(bearer as any).__berserkFfTurn = turnKey
        const allies = alive(state, bearer.side).filter(u => u.uid !== bearer.uid)
        if (allies.length === 0 || Math.random() >= 0.35) return
        const victim = allies[Math.floor(Math.random() * allies.length)]
        const friendly = Math.min(Math.round(victim.hpMax * 0.15), Math.max(1, Math.round(dmg * 0.12)))
        applyHookDamage(state, bearer, victim, friendly, log, { canKill: false })
        pushLog(log, `😤 [Cuồng Nộ Mù Quáng] ${bearer.name} vô tình quét trúng ${victim.name} -${friendly}!`, "damage", {
          casterUid: bearer.uid,
          targetUid: victim.uid,
          dmgType: "true",
          dmgAmount: friendly,
        })
      },
    },
  },

  {
    id: "p_death_gamble",
    name: "Canh Bạc Tử Thần",
    kind: "pact",
    tier: 2,
    shardCost: 7,
    description: "Đầu lượt tướng này tung đồng xu: 50% Mặt sấp — +45% ATK/MAG và +15% Tỷ lệ Chí Mạng trong lượt; 50% Mặt ngửa — mất ngay 10% HP tối đa.",
    curseSuffix: "Ác quỷ luôn thắng trong ván cược lâu dài.",
    lore: "Canh bạc với tử thần: đôi khi ngươi thắng — nhưng không bao giờ mãi mãi.",
    hooks: {
      onTurnStart({ bearer, log }) {
        if (Math.random() < 0.50) {
          applyBuff(bearer, "atkUp", 45, 1, "Vận May Ác Quỷ", log, bearer.uid)
          if (!getTracker(bearer, "__gamble_crit_active")) {
            setTracker(bearer, "__gamble_crit_active", 15, 1)
            bearer.stats.crit = Math.min(100, bearer.stats.crit + 15)
          }
          pushLog(log, `🎲 [Canh Bạc] Mặt sấp! ${bearer.name} nhận +45% sát thương & +15% Crit lượt này!`, "status")
        } else {
          const loss = Math.max(1, Math.round(bearer.hpMax * 0.10))
          bearer.hp = Math.max(1, bearer.hp - loss)
          pushLog(log, `🎲 [Canh Bạc] Mặt ngửa! ${bearer.name} mất ${loss} Máu!`, "damage", {
            casterUid: bearer.uid,
            targetUid: bearer.uid,
            dmgType: "true",
            dmgAmount: loss,
          })
        }
      },
      onTurnEnd({ bearer }) {
        const critSt = getTracker(bearer, "__gamble_crit_active")
        if (critSt) {
          bearer.stats.crit = Math.max(0, bearer.stats.crit - critSt.value)
          bearer.statuses = bearer.statuses.filter(s => s.name !== "__gamble_crit_active")
        }
      },
    },
  },

  {
    id: "p_corruption_spread",
    name: "Lan Truyền Tà Ác",
    kind: "pact",
    tier: 2,
    shardCost: 8,
    description: "Nhận +12% ATK/MAG cơ bản. Khi tấn công mục tiêu đang có debuff (tối đa 1 lần/lượt hành động), lây 1 debuff của mục tiêu sang 1 kẻ địch khác (2 lượt). Cuối mỗi vòng, bản thân tự nhiễm 1 debuff nhẹ ngẫu nhiên (1 lượt).",
    curseSuffix: "Tà ác lan truyền không chừa một ai.",
    lore: "Ác quỷ gieo mầm bệnh — và mầm bệnh đó không phân biệt chủ nhân.",
    hooks: {
      onBattleStart({ bearer }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
      },
      onDealDamage({ state, bearer, target, log }) {
        if (!target || target.hp <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__corruptTurn === turnKey) return
        const debuffs = target.statuses.filter(s => !s.name.startsWith("__") && ["atkDown", "defDown", "spdDown", "resDown", "burn", "poison", "bleed"].includes(s.kind))
        if (debuffs.length === 0) return
        const others = alive(state, target.side).filter(u => u.uid !== target.uid)
        if (others.length === 0) return
        ;(bearer as any).__corruptTurn = turnKey
        const spread = debuffs[Math.floor(Math.random() * debuffs.length)]
        const victim = others[Math.floor(Math.random() * others.length)]
        if (spread.kind === "burn" || spread.kind === "poison" || spread.kind === "bleed") {
          applyDot(victim, spread.kind, spread.value, Math.min(2, spread.turns), spread.name, log, bearer.uid)
        } else {
          applyDebuff(victim, spread.kind as "atkDown", spread.value, Math.min(2, spread.turns), spread.name, log, bearer.uid)
        }
        pushLog(log, `🦠 [Lan Truyền Tà Ác] ${spread.name} lây từ ${target.name} sang ${victim.name}!`, "status")
      },
      onRoundEnd({ state, bearer, log }) {
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        const pool = enemies.flatMap(e => e.statuses.filter(s => !s.name.startsWith("__") && ["atkDown", "defDown", "spdDown", "burn", "poison", "bleed"].includes(s.kind)))
        if (pool.length > 0) {
          const picked = pool[Math.floor(Math.random() * pool.length)]
          if (picked.kind === "burn" || picked.kind === "poison" || picked.kind === "bleed") {
            applyDot(bearer, picked.kind, picked.value, 1, `Phản Nhiễm (${picked.name})`, log)
          } else {
            applyDebuff(bearer, picked.kind as "atkDown", Math.min(18, picked.value), 1, `Phản Nhiễm`, log)
          }
        } else {
          applyDebuff(bearer, "defDown", 10, 1, "Phản Nhiễm Tà Ác", log)
        }
      },
    },
  },

  {
    id: "p_chain_of_debt",
    name: "Xích Nợ Ác Quỷ",
    kind: "pact",
    tier: 2,
    shardCost: 7,
    description: "75% sát thương nhận vào được tích thành 'Nợ Máu' (tối đa 120% HP tối đa). Lần tấn công tiếp theo giải phóng Nợ Máu (tối đa 180% ATK/MAG) thành sát thương thật. Cuối vòng, nợ chưa xả bị thu hồi 25% bằng HP.",
    curseSuffix: "Nợ ác quỷ không mất đi — chỉ dồn lại đến khi không thể trả.",
    lore: "Ác quỷ cho bạn vay thời gian — lãi suất là cả mạng sống.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__blood_debt", 0)
      },
      onTakeDamage({ bearer, dmg }) {
        if (!dmg || dmg <= 0) return
        const debt = getTracker(bearer, "__blood_debt")
        if (debt) debt.value = Math.min(Math.round(bearer.hpMax * 1.2), debt.value + Math.round(dmg * 0.75))
      },
      onDealDamage({ state, bearer, target, log }) {
        if (!target || target.hp <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__debtRelTurn === turnKey) return
        const debt = getTracker(bearer, "__blood_debt")
        if (!debt || debt.value <= 0) return
        ;(bearer as any).__debtRelTurn = turnKey
        const cap = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 1.8))
        const bonus = Math.min(cap, Math.round(debt.value))
        debt.value = 0
        const dealt = applyHookDamage(state, bearer, target, bonus, log)
        if (dealt > 0) {
          pushLog(log, `⛓️ [Đòn Nợ Máu] ${bearer.name} giải phóng ${dealt} Nợ Máu lên ${target.name}!`, "damage", {
            casterUid: bearer.uid,
            targetUid: target.uid,
            dmgType: "true",
            dmgAmount: dealt,
          })
        }
      },
      onRoundEnd({ bearer, log }) {
        const debt = getTracker(bearer, "__blood_debt")
        if (!debt || debt.value <= 0) return
        const payment = Math.min(Math.round(bearer.hpMax * 0.25), Math.round(debt.value * 0.25))
        bearer.hp = Math.max(1, bearer.hp - payment)
        debt.value = Math.round(debt.value * 0.50)
        pushLog(log, `⛓️ [Thanh Toán Nợ] ${bearer.name} trả ${payment} HP cho ác quỷ (Nợ còn ${debt.value})!`, "damage", {
          casterUid: bearer.uid,
          targetUid: bearer.uid,
          dmgType: "true",
          dmgAmount: payment,
        })
      },
    },
  },

  {
    id: "p_parasite_king",
    name: "Ký Sinh Vương",
    kind: "pact",
    tier: 2,
    shardCost: 8,
    description: "Đầu trận ký sinh kẻ địch công cao nhất: hấp thụ 25% ATK, MAG, DEF của mục tiêu (tối đa +70% chỉ số bản thân). Mỗi vòng hút thêm 3% ATK/MAG/DEF ký chủ. Khi ký chủ chết, mất 10% HP hiện tại và chuyển ký sinh sang mục tiêu mới.",
    curseSuffix: "Ký sinh không tồn tại được khi ký chủ chết.",
    lore: "Ác quỷ không chiến đấu bằng sức riêng — chúng bám víu vào sức mạnh kẻ khác.",
    hooks: {
      onBattleStart({ state, bearer, log }) {
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        if (enemies.length === 0) return
        const host = enemies.reduce((a, b) => (a.stats.atk + a.stats.mag > b.stats.atk + b.stats.mag ? a : b))
        const addAtk = Math.min(Math.round(getInitStat(bearer, "atk") * 0.70), Math.round(host.stats.atk * 0.25))
        const addMag = Math.min(Math.round(getInitStat(bearer, "mag") * 0.70), Math.round(host.stats.mag * 0.25))
        const addDef = Math.min(Math.round(getInitStat(bearer, "def") * 0.70), Math.round(host.stats.def * 0.25))
        bearer.stats.atk += addAtk
        bearer.stats.mag += addMag
        bearer.stats.def += addDef
        setTracker(bearer, `__parasite:${host.uid}`, 1)
        pushLog(log, `🪱 [Ký Sinh Vương] ${bearer.name} ký sinh ${host.name} (+${addAtk} ATK, +${addMag} MAG, +${addDef} DEF)!`, "status")
      },
      onRoundEnd({ state, bearer, log }) {
        const parasiteStatus = bearer.statuses.find(s => s.name.startsWith("__parasite:"))
        if (!parasiteStatus) return
        const hostUid = parasiteStatus.name.split(":")[1]
        const host = state.units.find(u => u.uid === hostUid)
        if (!host || host.hp <= 0) {
          bearer.statuses = bearer.statuses.filter(s => !s.name.startsWith("__parasite:"))
          const penalty = Math.max(1, Math.round(bearer.hp * 0.10))
          bearer.hp = Math.max(1, bearer.hp - penalty)
          pushLog(log, `🪱 [Ký Chủ Chết!] ${bearer.name} mất ${penalty} Máu!`, "damage", {
            casterUid: bearer.uid,
            targetUid: bearer.uid,
            dmgType: "true",
            dmgAmount: penalty,
          })
          const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
          if (enemies.length > 0) {
            const newHost = enemies.reduce((a, b) => (a.stats.atk + a.stats.mag > b.stats.atk + b.stats.mag ? a : b))
            setTracker(bearer, `__parasite:${newHost.uid}`, 1)
            pushLog(log, `🪱 [Ký Sinh Mới] ${bearer.name} chuyển ký sinh sang ${newHost.name}!`, "info")
          }
          return
        }
        const minAtk = Math.round(getInitStat(host, "atk") * 0.70)
        const minMag = Math.round(getInitStat(host, "mag") * 0.70)
        const minDef = Math.round(getInitStat(host, "def") * 0.70)
        const atkDrain = Math.round(host.stats.atk * 0.03)
        const magDrain = Math.round(host.stats.mag * 0.03)
        const defDrain = Math.round(host.stats.def * 0.03)
        host.stats.atk = Math.max(minAtk, host.stats.atk - atkDrain)
        host.stats.mag = Math.max(minMag, host.stats.mag - magDrain)
        host.stats.def = Math.max(minDef, host.stats.def - defDrain)
        pushLog(log, `🪱 [Hút Tinh Lực] ${host.name} bị rút 3% chỉ số!`, "status")
      },
    },
  },

  {
    id: "p_echo_torment",
    name: "Tiếng Vọng Đau Khổ",
    kind: "pact",
    tier: 2,
    shardCost: 8,
    description: "Nhận +15% ATK/MAG cơ bản. Khi nhận sát thương (tối đa 1 lần/lượt), phản 70% sát thương sang 1 đồng đội khác của kẻ tấn công (tối đa 65% HP bản thân), nhưng bản thân tự mất thêm 2.5% HP hiện tại.",
    curseSuffix: "Đau khổ lan rộng — bạn không phải kẻ chịu đựng một mình.",
    lore: "Ác quỷ dạy rằng: nỗi đau thật sự không đến từ kẻ đánh ngươi — mà từ người đứng bên họ.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.15)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.15)
        pushLog(log, `😰 [Tiếng Vọng Đau Khổ] ${bearer.name} nhận +15% ATK/MAG cơ bản!`, "info")
      },
      onTakeDamage({ state, bearer, attacker, dmg, log }) {
        if (!attacker || !dmg || dmg <= 0) return
        const turnKey = state.turn ?? 0
        const turnStateKey = `__echo_torment_cnt_${turnKey}`
        const cnt = (bearer as any)[turnStateKey] ?? 0
        if (cnt >= 1) return
        const enemyAllies = state.units.filter(u => u.side === attacker.side && u.hp > 0 && u.uid !== attacker.uid)
        if (enemyAllies.length === 0) return
        ;(bearer as any)[turnStateKey] = cnt + 1
        const victim = enemyAllies[Math.floor(Math.random() * enemyAllies.length)]
        const echo = Math.min(Math.round(bearer.hpMax * 0.65), Math.max(1, Math.round(dmg * 0.70)))
        const dealt = applyHookDamage(state, bearer, victim, echo, log)
        const selfCost = Math.max(1, Math.round(bearer.hp * 0.025))
        bearer.hp = Math.max(1, bearer.hp - selfCost)
        pushLog(log, `😰 [Tiếng Vọng Đau Khổ] Đau khổ lan sang ${victim.name} -${dealt}, ${bearer.name} tự mất ${selfCost} HP!`, "damage", {
          casterUid: bearer.uid,
          targetUid: victim.uid,
          dmgType: "true",
          dmgAmount: dealt,
        })
      },
    },
  },

  {
    id: "p_greed_engine",
    name: "Máy Móc Tham Lam",
    kind: "pact",
    tier: 2,
    shardCost: 7,
    description: "Nhận +12% ATK/MAG cơ bản. Mỗi lần hạ gục nhận thêm +8% ATK/MAG cơ bản (tối đa 6 tầng), nhưng HP tối đa giảm 4% gốc. Khi HP tối đa xuống dưới 45% gốc, máy móc nổ tung gây 200% ATK/MAG sát thương thật lên toàn địch rồi tướng này tử trận.",
    curseSuffix: "Máy móc tham lam — càng mạnh càng mau hỏng.",
    lore: "Ác quỷ gắn vào ngươi một guồng máy vô tận: nó nghiền nát kẻ địch, và nghiền nát cả ngươi.",
    hooks: {
      onBattleStart({ bearer }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
        setTracker(bearer, "__greed_base_hp", bearer.hpMax)
        setTracker(bearer, "__greed_stacks", 0)
      },
      onKill({ state, bearer, log }) {
        const baseHp = getTracker(bearer, "__greed_base_hp")?.value ?? bearer.hpMax
        const st = getTracker(bearer, "__greed_stacks")
        const cur = st?.value ?? 0
        if (cur < 6) {
          const atkGain = Math.round(getInitStat(bearer, "atk") * 0.08)
          const magGain = Math.round(getInitStat(bearer, "mag") * 0.08)
          bearer.stats.atk += atkGain
          bearer.stats.mag += magGain
          setTracker(bearer, "__greed_stacks", cur + 1)
        }
        const hpLoss = Math.round(baseHp * 0.04)
        bearer.hpMax = Math.max(1, bearer.hpMax - hpLoss)
        bearer.hp = Math.min(bearer.hp, bearer.hpMax)
        pushLog(log, `⚙️ [Tham Lam ${Math.min(6, cur + 1)}/6] ${bearer.name} +8% ATK/MAG, HP tối đa -${hpLoss}!`, "status")
        if (bearer.hpMax < baseHp * 0.45) {
          const burst = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 2.0))
          for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
            applyHookDamage(state, bearer, e, burst, log)
          }
          pushLog(log, `💥 [MÁY NỔ TUNG!] ${bearer.name} phát nổ — ${burst} sát thương thật lên toàn địch rồi hy sinh!`, "system")
          bearer.hp = 0
          _bridge.syncDeaths?.(state, bearer)
        }
      },
    },
  },

  // ── Tier 3 (16) ──────────────────────────────────────────────

  {
    id: "p_apocalypse_seal",
    name: "Ấn Tận Thế",
    kind: "pact",
    tier: 3,
    shardCost: 16,
    description: "Mỗi 3 vòng, kích hoạt Ấn Tận Thế: toàn bộ kẻ địch mất 26% HP tối đa (tối đa 450% ATK/MAG sát thương thật), đồng thời toàn đội ta cũng mất 8% HP hiện tại.",
    curseSuffix: "Tận thế không phân biệt bạn thù.",
    lore: "Ấn Tận Thế của ác quỷ tối cao hủy diệt tất cả — nhưng bên phục vụ chúng cũng chịu ảnh hưởng.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__apocalypse_round_counter", 0)
      },
      onRoundEnd({ state, bearer, log }) {
        const counter = getTracker(bearer, "__apocalypse_round_counter")
        if (!counter) return
        counter.value += 1
        if (counter.value % 3 === 0) {
          pushLog(log, `🔴 [ẤN TẬN THẾ] ${bearer.name} giải phóng Ấn Tận Thế!`, "system")
          const cap = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 4.5))
          for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
            const raw = Math.min(cap, Math.round(e.hpMax * 0.26))
            const dealt = applyHookDamage(state, bearer, e, raw, log)
            if (dealt > 0) pushLog(log, `🔴 ${e.name} mất ${dealt} từ Ấn Tận Thế!`, "damage", {
              casterUid: bearer.uid,
              targetUid: e.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
          }
          for (const a of alive(state, bearer.side)) {
            const cost = Math.max(1, Math.round(a.hp * 0.08))
            a.hp = Math.max(1, a.hp - cost)
            pushLog(log, `🔴 ${a.name} chịu ${cost} từ phản lực Tận Thế!`, "damage", {
              casterUid: bearer.uid,
              targetUid: a.uid,
              dmgType: "true",
              dmgAmount: cost,
            })
          }
        }
      },
    },
  },

  {
    id: "p_dark_mirror",
    name: "Gương Tối",
    kind: "pact",
    tier: 3,
    shardCost: 15,
    description: "Đầu lượt sao chép 1 buff từ kẻ địch mạnh nhất (tốn 4% HP hiện tại). Khi tướng này chết vĩnh viễn, Gương Tối vỡ nát gây 55% HP tối đa (tối đa 250% ATK/MAG) sát thương thật lên toàn bộ kẻ địch.",
    curseSuffix: "Gương tối phản chiếu sức mạnh — và cái giá là linh hồn.",
    lore: "Ác quỷ tặng gương nhìn thấu sức mạnh kẻ địch — nhưng mỗi lần nhìn, tâm hồn mờ đi một phần.",
    hooks: {
      onTurnStart({ state, bearer, log }) {
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        if (enemies.length === 0) return
        const strongest = enemies.reduce((a, b) => (a.stats.atk + a.stats.mag > b.stats.atk + b.stats.mag ? a : b))
        const buffs = strongest.statuses.filter(s => !s.name.startsWith("__") && ["atkUp", "defUp", "spdUp", "shield", "regen"].includes(s.kind))
        if (buffs.length === 0) return
        const copy = buffs[Math.floor(Math.random() * buffs.length)]
        applyBuff(bearer, copy.kind as "atkUp", copy.value, Math.min(copy.turns, 2), `Gương: ${copy.name}`, log, bearer.uid)
        const cost = Math.max(1, Math.round(bearer.hp * 0.04))
        bearer.hp = Math.max(1, bearer.hp - cost)
        pushLog(log, `🪞 [Gương Tối] ${bearer.name} sao chép [${copy.name}] từ ${strongest.name}, mất ${cost} HP!`, "status")
      },
      onDeath({ state, bearer, log }) {
        const cap = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 2.5))
        const raw = Math.min(cap, Math.max(1, Math.round(bearer.hpMax * 0.55)))
        for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
          const dealt = applyHookDamage(state, bearer, e, raw, log)
          if (dealt > 0) pushLog(log, `🪞💥 [Gương Tối Vỡ Nát] ${e.name} chịu ${dealt} sát thương thật!`, "damage", {
            casterUid: bearer.uid,
            targetUid: e.uid,
            dmgType: "true",
            dmgAmount: dealt,
          })
        }
      },
    },
  },

  {
    id: "p_sin_harvest",
    name: "Thu Hoạch Tội Lỗi",
    kind: "pact",
    tier: 3,
    shardCost: 17,
    description: "Mỗi khi bất kỳ ai nhận sát thương trên chiến trường, tích Tội Lỗi theo % HP mất đi. Đủ 100 Tội Lỗi, kích nổ gây 100% ATK/MAG + 6% HP tối đa địch sát thương thật toàn sân và reset; bản thân mất 4% HP tối đa (tối thiểu còn 50% gốc).",
    curseSuffix: "Tội lỗi của cả hai phía đổ xuống đầu bạn.",
    lore: "Ác quỷ thu hoạch từng giọt đau khổ — và phun trả thành dòng lũ.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__sin_counter", 0)
        setTracker(bearer, "__sin_init_hp", bearer.hpMax)
      },
      onAnyDamage({ state, bearer, anyTarget, dmg, log }) {
        if (!anyTarget || !dmg || dmg <= 0) return
        if ((bearer as any).__inSinBurst) return
        const counter = getTracker(bearer, "__sin_counter")
        if (!counter) return
        const gain = Math.max(3, Math.round((dmg / Math.max(1, anyTarget.hpMax)) * 100))
        counter.value += gain
        if (counter.value >= 100) {
          counter.value = 0
          ;(bearer as any).__inSinBurst = true
          try {
            const power = Math.max(bearer.stats.atk, bearer.stats.mag)
            for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
              const burst = Math.min(Math.round(power * 2.5), Math.max(1, Math.round(power * 1.0 + e.hpMax * 0.06)))
              applyHookDamage(state, bearer, e, burst, log)
            }
            const initHp = getTracker(bearer, "__sin_init_hp")?.value ?? bearer.hpMax
            bearer.hpMax = Math.max(Math.round(initHp * 0.50), Math.round(bearer.hpMax * 0.96))
            bearer.hp = Math.min(bearer.hp, bearer.hpMax)
            pushLog(log, `😈 [Thu Hoạch Tội Lỗi] ${bearer.name} giải phóng 100 Tội Lỗi toàn sân, -4% HP tối đa!`, "damage")
          } finally {
            ;(bearer as any).__inSinBurst = false
          }
        }
      },
    },
  },

  {
    id: "p_hollow_king",
    name: "Vương Rỗng Tuếch",
    kind: "pact",
    tier: 3,
    shardCost: 16,
    description: "Mất toàn bộ DEF và RES (về 0). Đổi lại chuyển 95% DEF vào ATK và 95% RES vào MAG (tối đa +75% ATK/MAG cơ bản). Khi HP dưới 60%, nhận thêm 50% sát thương từ mọi nguồn.",
    curseSuffix: "Vương không cần giáp — nhưng một đòn trúng có thể kết liễu.",
    lore: "Ác quỷ rỗng tuếch không cần bảo vệ — chúng giết trước khi bị giết.",
    hooks: {
      onBattleStart({ bearer, log }) {
        const atkCap = Math.round(getInitStat(bearer, "atk") * 0.75)
        const magCap = Math.round(getInitStat(bearer, "mag") * 0.75)
        const defBonus = Math.min(atkCap, Math.round(bearer.stats.def * 0.95))
        const resBonus = Math.min(magCap, Math.round(bearer.stats.res * 0.95))
        bearer.stats.atk += defBonus
        bearer.stats.mag += resBonus
        bearer.stats.def = 0
        bearer.stats.res = 0
        pushLog(log, `💀 [Vương Rỗng Tuếch] ${bearer.name} bỏ giáp về 0, nhận +${defBonus} ATK +${resBonus} MAG!`, "status")
      },
      // Tăng +50% sát thương nhận khi HP < 60% xử lý trong combat.ts rollDamage
    },
  },

  {
    id: "p_world_eater",
    name: "Kẻ Nuốt Thế Giới",
    kind: "pact",
    tier: 3,
    shardCost: 18,
    description: "Mỗi khi hạ gục kẻ địch (tối đa 4 lần), nuốt 20% ATK, MAG, SPD của kẻ đó (mỗi lần tối đa +35% chỉ số gốc). Nhưng mỗi 3 vòng, mất 12% HP tối đa hiện tại (tối thiểu còn 40% gốc).",
    curseSuffix: "Kẻ nuốt thế giới rốt cuộc cũng bị thế giới nuốt lại.",
    lore: "Ác quỷ tối thượng nuốt cả thần linh — nhưng thứ nuốt vào sẽ gặm nhấm từ bên trong.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__we_kills", 0)
        setTracker(bearer, "__we_init_hp", bearer.hpMax)
      },
      onKill({ bearer, target, log }) {
        if (!target) return
        const kills = getTracker(bearer, "__we_kills")
        if (kills && kills.value >= 4) return
        const atkSteal = Math.min(Math.round(getInitStat(bearer, "atk") * 0.35), Math.round(target.stats.atk * 0.20))
        const magSteal = Math.min(Math.round(getInitStat(bearer, "mag") * 0.35), Math.round(target.stats.mag * 0.20))
        const spdSteal = Math.min(Math.round(getInitStat(bearer, "spd") * 0.35), Math.round(target.stats.spd * 0.20))
        bearer.stats.atk += atkSteal
        bearer.stats.mag += magSteal
        bearer.stats.spd += spdSteal
        setTracker(bearer, "__we_kills", (kills?.value ?? 0) + 1)
        pushLog(log, `🌑 [Kẻ Nuốt Thế Giới] ${bearer.name} nuốt ${target.name}: +${atkSteal} ATK +${magSteal} MAG +${spdSteal} SPD!`, "status")
      },
      onRoundEnd({ bearer, log }) {
        const counter = getTracker(bearer, "__world_eater_rnd")
        const next = (counter?.value ?? 0) + 1
        setTracker(bearer, "__world_eater_rnd", next)
        if (next % 3 === 0) {
          const initHp = getTracker(bearer, "__we_init_hp")?.value ?? bearer.hpMax
          const penalty = Math.round(bearer.hpMax * 0.12)
          bearer.hpMax = Math.max(Math.round(initHp * 0.40), bearer.hpMax - penalty)
          bearer.hp = Math.min(bearer.hp, bearer.hpMax)
          pushLog(log, `🌑 [Kẻ Nuốt Thế Giới] Cơ thể ${bearer.name} rạn nứt — HP tối đa -${penalty}!`, "damage")
        }
      },
    },
  },

  {
    id: "p_cursed_immortal",
    name: "Xác Chết Biết Đi",
    kind: "pact",
    tier: 3,
    shardCost: 17,
    description: "Khóa hoàn toàn khả năng hồi HP từ mọi nguồn. Đổi lại nhận +22% HP tối đa và +15% ATK/MAG cơ bản; mỗi khi HP xuống dưới ngưỡng 75%, 50%, 25% lần đầu: lập tức giáng 150% ATK/MAG sát thương thật lên kẻ địch HP thấp nhất và tăng +15% ATK/MAG cơ bản.",
    curseSuffix: "Không thể chữa lành — chỉ có thể tiếp tục tàn phá cho đến khi ngã xuống.",
    lore: "Ác quỷ cướp đi khả năng chữa lành — đổi lấy cơn thịnh nộ của kẻ biết mình đang chết dần.",
    hooks: {
      onBattleStart({ bearer, log }) {
        const hpBonus = Math.round(bearer.hpMax * 0.22)
        bearer.hpMax += hpBonus
        bearer.hp += hpBonus
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.15)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.15)
        setTracker(bearer, "__walking_dead_active", 1)
        setTracker(bearer, "__walking_dead_thresholds", 0)
        pushLog(log, `💀 [Xác Chết Biết Đi] ${bearer.name} nhận +22% HP tối đa & +15% ATK/MAG, khóa hồi HP — bùng phát tại 75%/50%/25%!`, "info")
      },
      onTakeDamage({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        const thresholds = [0.75, 0.50, 0.25]
        const pct = bearer.hp / bearer.hpMax
        const status = getTracker(bearer, "__walking_dead_thresholds")
        if (!status) return
        for (let i = 0; i < thresholds.length; i++) {
          const bit = 1 << i
          if (pct < thresholds[i] && !(status.value & bit)) {
            status.value |= bit
            bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.15)
            bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.15)
            const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
            if (enemies.length === 0) break
            const target = enemies.reduce((a, b) => (a.hp < b.hp ? a : b))
            const strike = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 1.50))
            const dealt = applyHookDamage(state, bearer, target, strike, log)
            pushLog(log, `💀 [Xác Chết Biết Đi] Ngưỡng ${Math.round(thresholds[i] * 100)}%! ${target.name} -${dealt}, +15% ATK/MAG!`, "damage", {
              casterUid: bearer.uid,
              targetUid: target.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
          }
        }
      },
    },
  },

  {
    id: "p_void_sovereign",
    name: "Chúa Tể Hư Vô",
    kind: "pact",
    tier: 3,
    shardCost: 19,
    description: "Nhận +15% ATK/MAG cơ bản. Khi tung Tối Thượng, xóa sạch mọi buff của toàn bộ kẻ địch và nhận +10% ATK/MAG cơ bản cho mỗi buff đã xóa (tối thiểu +15% nếu có buff, tối đa +80% cả trận). Đổi lại, nạp năng lượng chậm 40% và Tối Thượng +1 lượt hồi chiêu.",
    curseSuffix: "Hư vô hấp thụ tất cả — kể cả thời gian của chính bạn.",
    lore: "Chúa tể hư vô không cần sức mạnh của riêng mình — chúng lấy của người khác.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.15)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.15)
        setTracker(bearer, "__void_sovereign_penalty", 1)
        setTracker(bearer, "__void_atk_gain", 0)
        pushLog(log, `🌌 [Chúa Tể Hư Vô] ${bearer.name} nhận +15% ATK/MAG (-40% tốc độ nạp NL, Ult +1 CD)!`, "info")
      },
      onUltimate({ state, bearer, log }) {
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        let strippedCount = 0
        for (const e of enemies) {
          const buffs = e.statuses.filter(s => !s.name.startsWith("__") && ["atkUp", "defUp", "spdUp", "shield", "regen"].includes(s.kind))
          strippedCount += buffs.length
          e.statuses = e.statuses.filter(s => s.name.startsWith("__") || !["atkUp", "defUp", "spdUp", "shield", "regen"].includes(s.kind))
        }
        if (strippedCount > 0) {
          const tracker = getTracker(bearer, "__void_atk_gain")
          const curPct = tracker?.value ?? 0
          const addPct = Math.min(80 - curPct, Math.max(15, strippedCount * 10))
          if (addPct > 0) {
            bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * (addPct / 100))
            bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * (addPct / 100))
            setTracker(bearer, "__void_atk_gain", curPct + addPct)
          }
          pushLog(log, `🌌 [Chúa Tể Hư Vô] Xóa ${strippedCount} buff địch, nhận +${addPct}% ATK/MAG cơ bản!`, "status")
        } else {
          pushLog(log, `🌌 [Chúa Tể Hư Vô] Quét sạch không gian (địch không có buff để hấp thụ)!`, "info")
        }
      },
    },
  },

  {
    id: "p_death_mirror",
    name: "Gương Tử Thần",
    kind: "pact",
    tier: 3,
    shardCost: 18,
    description: "Nhận +12% ATK/MAG cơ bản. Cuối mỗi vòng, mỗi kẻ địch vừa chết trong vòng (tối đa 2/vòng) kích hoạt linh hồn gây 105% ATK/MAG sát thương thật lên toàn địch còn lại. Nhưng mỗi lần kích hoạt mất 5% HP tối đa (tối thiểu còn 50% gốc).",
    curseSuffix: "Gương tử thần phản chiếu mọi cái chết — kể cả của bạn.",
    lore: "Ác quỷ thu hồn kẻ chết và dùng chúng như vũ khí. Giá phải trả là một phần sinh mệnh của kẻ sử dụng.",
    hooks: {
      onBattleStart({ bearer }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
        setTracker(bearer, "__death_mirror_kills", 0)
        setTracker(bearer, "__dm_init_hp", bearer.hpMax)
      },
      onRoundEnd({ state, bearer, log }) {
        const deadEnemies = state.units.filter(u => u.side !== bearer.side && u.hp <= 0)
        const counter = getTracker(bearer, "__death_mirror_kills")
        const prevKills = counter?.value ?? 0
        const newKills = Math.min(2, deadEnemies.length - prevKills)
        if (counter) counter.value = Math.max(prevKills, deadEnemies.length)
        if (newKills <= 0) return
        const aliveEnemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        const dmg = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 1.05 * newKills))
        for (const e of aliveEnemies) {
          applyHookDamage(state, bearer, e, dmg, log)
        }
        const initHp = getTracker(bearer, "__dm_init_hp")?.value ?? bearer.hpMax
        const hpCost = Math.round(bearer.hpMax * 0.05 * newKills)
        bearer.hpMax = Math.max(Math.round(initHp * 0.50), bearer.hpMax - hpCost)
        bearer.hp = Math.min(bearer.hp, bearer.hpMax)
        pushLog(log, `🪞 [Gương Tử Thần] ${newKills} linh hồn kích nổ ${dmg} sát thương thật toàn địch, -${hpCost} HP tối đa!`, "damage")
      },
    },
  },

  {
    id: "p_hellfire_baptism",
    name: "Lễ Rửa Tội Địa Ngục",
    kind: "pact",
    tier: 3,
    shardCost: 17,
    description: "Đầu trận tự thiêu bởi Lửa Địa Ngục (mất 5% HP/vòng, không thể thanh tẩy). Đổi lại nhận +40% ATK/MAG cơ bản. Cuối mỗi lượt bản thân, tia lửa bắn 1 kẻ địch ngẫu nhiên gây 4% HP tối đa địch (tối đa 85% ATK/MAG).",
    curseSuffix: "Lửa địa ngục thiêu đốt kẻ mang nó trước khi thiêu đốt kẻ thù.",
    lore: "Ác quỷ rửa tội bằng lửa — sức mạnh xuất phát từ ngọn lửa đang ăn mòn chính mình.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.40)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.40)
        applyDot(bearer, "burn", 0.05, 9999, "Lửa Địa Ngục", log)
        pushLog(log, `🔥 [Lễ Rửa Tội] ${bearer.name} nhận +40% ATK/MAG cơ bản và mang Lửa Địa Ngục vĩnh viễn!`, "status")
      },
      onTurnEnd({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        if (enemies.length === 0) return
        const target = enemies[Math.floor(Math.random() * enemies.length)]
        const cap = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 0.85))
        const raw = Math.min(cap, Math.max(1, Math.round(target.hpMax * 0.04)))
        const dealt = applyHookDamage(state, bearer, target, raw, log)
        if (dealt > 0) pushLog(log, `🔥 [Tia Lửa] Lửa địa ngục bắn ${target.name} -${dealt}!`, "damage", {
          casterUid: bearer.uid,
          targetUid: target.uid,
          dmgType: "true",
          dmgAmount: dealt,
        })
      },
    },
  },

  {
    id: "p_soul_usurper",
    name: "Cướp Đoạt Linh Hồn",
    kind: "pact",
    tier: 3,
    shardCost: 20,
    description: "Khi HP dưới 30% lần đầu, cướp linh hồn kẻ địch công cao nhất: hoán đổi ATK, MAG, SPD trong 3 vòng (giới hạn tăng tối đa gấp 2.2 lần gốc) và làm kẻ đó choáng 1 lượt. Khi hết 3 vòng trả chỉ số, bản thân mất 15% HP tối đa.",
    curseSuffix: "Linh hồn bị cướp sẽ đòi lại gấp đôi khi được trả.",
    lore: "Ác quỷ không tạo ra sức mạnh — chúng cướp đoạt nó từ kẻ xứng đáng hơn.",
    hooks: {
      onLowHp({ state, bearer, log }) {
        if (getTracker(bearer, "__usurp_used")) return
        setTracker(bearer, "__usurp_used", 1)
        const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
        if (enemies.length === 0) return
        const target = enemies.reduce((a, b) => (a.stats.atk + a.stats.mag > b.stats.atk + b.stats.mag ? a : b))
        setTracker(bearer, "__usurp_orig_atk", bearer.stats.atk)
        setTracker(bearer, "__usurp_orig_mag", bearer.stats.mag)
        setTracker(bearer, "__usurp_orig_spd", bearer.stats.spd)
        setTracker(bearer, "__usurp_revert_count", 3)

        const [bAtk, bMag, bSpd] = [bearer.stats.atk, bearer.stats.mag, bearer.stats.spd]
        bearer.stats.atk = Math.min(Math.round(bAtk * 2.2), Math.max(bAtk, target.stats.atk))
        bearer.stats.mag = Math.min(Math.round(bMag * 2.2), Math.max(bMag, target.stats.mag))
        bearer.stats.spd = Math.min(Math.round(bSpd * 1.8), Math.max(bSpd, target.stats.spd))
        target.stats.atk = Math.max(1, Math.min(target.stats.atk, bAtk))
        target.stats.mag = Math.max(1, Math.min(target.stats.mag, bMag))
        target.stats.spd = Math.max(60, Math.min(target.stats.spd, bSpd))

        applyDebuff(target, "stun", 1, 1, "Bị Cướp Hồn", log, bearer.uid)
        pushLog(log, `👹 [Cướp Đoạt Linh Hồn] ${bearer.name} hoán đổi chỉ số với ${target.name} (3 vòng)!`, "status")
      },
      onRoundEnd({ bearer, log }) {
        const revert = getTracker(bearer, "__usurp_revert_count")
        if (!revert) return
        revert.value -= 1
        if (revert.value <= 0) {
          const origAtk = getTracker(bearer, "__usurp_orig_atk")?.value ?? bearer.stats.atk
          const origMag = getTracker(bearer, "__usurp_orig_mag")?.value ?? bearer.stats.mag
          const origSpd = getTracker(bearer, "__usurp_orig_spd")?.value ?? bearer.stats.spd
          bearer.stats.atk = origAtk
          bearer.stats.mag = origMag
          bearer.stats.spd = origSpd
          bearer.statuses = bearer.statuses.filter(
            s => !["__usurp_revert_count", "__usurp_orig_atk", "__usurp_orig_mag", "__usurp_orig_spd"].includes(s.name),
          )
          const hpLoss = Math.round(bearer.hpMax * 0.15)
          bearer.hpMax = Math.max(100, bearer.hpMax - hpLoss)
          bearer.hp = Math.min(bearer.hp, bearer.hpMax)
          pushLog(log, `👹 [Cướp Đoạt Linh Hồn] Chỉ số hoàn trả! ${bearer.name} mất ${hpLoss} HP tối đa!`, "damage")
        }
      },
    },
  },

  {
    id: "p_twin_damnation",
    name: "Song Đọa Đày",
    kind: "pact",
    tier: 3,
    shardCost: 19,
    description: "Mỗi lượt hành động đánh địch (tối đa 1 dấu/lượt) gán 1 Dấu Đọa Đày (tối đa 5). Khi tướng này chịu sát thương, kích nổ toàn bộ dấu gây 45% ATK/MAG sát thương thật mỗi dấu, nhưng bản thân mất 2.5% HP tối đa mỗi dấu nổ.",
    curseSuffix: "Đọa đày kẻ thù — và mang chút đọa đày về phần mình.",
    lore: "Ác quỷ trói buộc kẻ thù bằng dây xích nguyền rủa — nhưng dây xích đó cũng buộc vào cổ tay ác quỷ.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__td_init_hp", bearer.hpMax)
      },
      onDealDamage({ state, bearer, target, log }) {
        if (!target || target.hp <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__tdLastTurn === turnKey) return
        ;(bearer as any).__tdLastTurn = turnKey
        const markName = `__twin_damn_${bearer.uid}`
        const st = getTracker(target, markName)
        const cur = st?.value ?? 0
        if (cur < 5) {
          setTracker(target, markName, cur + 1)
          pushLog(log, `⛓️ [Song Đọa Đày] ${target.name} nhận Dấu Đọa Đày (${cur + 1}/5)!`, "status")
        }
      },
      onTakeDamage({ state, bearer, dmg, log }) {
        if (!dmg || dmg <= 0) return
        const markName = `__twin_damn_${bearer.uid}`
        const enemies = state.units.filter(u => u.side !== bearer.side)
        let totalMarks = 0
        const power = Math.max(bearer.stats.atk, bearer.stats.mag)
        for (const e of enemies) {
          const st = getTracker(e, markName)
          if (!st || st.value <= 0) continue
          const marks = st.value
          totalMarks += marks
          e.statuses = e.statuses.filter(s => s.name !== markName)
          if (e.hp > 0) {
            const burst = Math.max(1, Math.round(power * 0.45 * marks))
            const dealt = applyHookDamage(state, bearer, e, burst, log)
            if (dealt > 0) pushLog(log, `⛓️ [Song Đọa Đày] ${marks} dấu nổ trên ${e.name}: -${dealt}!`, "damage", {
              casterUid: bearer.uid,
              targetUid: e.uid,
              dmgType: "true",
              dmgAmount: dealt,
            })
          }
        }
        if (totalMarks > 0) {
          const initHp = getTracker(bearer, "__td_init_hp")?.value ?? bearer.hpMax
          const selfCost = Math.round(bearer.hpMax * 0.025 * totalMarks)
          bearer.hpMax = Math.max(Math.round(initHp * 0.50), bearer.hpMax - selfCost)
          bearer.hp = Math.min(bearer.hp, bearer.hpMax)
          pushLog(log, `⛓️ [Song Đọa Đày] ${bearer.name} chịu phản lực -${selfCost} HP tối đa!`, "damage")
        }
      },
    },
  },

  {
    id: "p_oblivion_pact",
    name: "Khế Ước Quên Lãng",
    kind: "pact",
    tier: 3,
    shardCost: 19,
    description: "Khóa vĩnh viễn chiêu Tối Thượng (kể cả Tự Động Ult). Đổi lại nhận +25% ATK/MAG cơ bản, cooldown 2 kỹ năng thường tối đa 1 lượt và nhận thêm +10 năng lượng cuối mỗi lượt; khi năng lượng đầy 100, tự xả gây 155% ATK/MAG sát thương thật lên tối đa 2 kẻ địch ngẫu nhiên và tăng +12% ATK/MAG cơ bản (tối đa 6 lần).",
    curseSuffix: "Đổi đỉnh cao để trở nên liên tục và không ngừng nghỉ.",
    lore: "Ác quỷ lấy đi quyền tỏa sáng — đổi lấy áp lực không hồi kết.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.25)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.25)
        setTracker(bearer, "__ult_locked", 1)
        setTracker(bearer, "__oblivion_stacks", 0)
        bearer.cooldowns[0] = Math.min(bearer.cooldowns[0], 1)
        bearer.cooldowns[1] = Math.min(bearer.cooldowns[1], 1)
        bearer.cooldowns[2] = 99
        pushLog(log, `🌑 [Giao Kèo Quên Lãng] ${bearer.name} nhận +25% ATK/MAG, khóa Tối Thượng — chiêu thường CD ≤ 1, xả NL đánh 2 địch!`, "status")
      },
      onTurnStart({ state, bearer, log }) {
        bearer.cooldowns[0] = Math.min(bearer.cooldowns[0], 1)
        bearer.cooldowns[1] = Math.min(bearer.cooldowns[1], 1)
        bearer.cooldowns[2] = 99
        if (bearer.energy >= bearer.energyMax) {
          bearer.energy = 0
          const enemies = alive(state, bearer.side === "player" ? "enemy" : "player")
          if (enemies.length > 0) {
            const shuffled = enemies.slice().sort(() => Math.random() - 0.5).slice(0, 2)
            const raw = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 1.55))
            for (const target of shuffled) {
              const dealt = applyHookDamage(state, bearer, target, raw, log)
              pushLog(log, `🌑 [Năng Lượng Xả Cưỡng] ${bearer.name} phóng năng lượng vào ${target.name} -${dealt}!`, "damage", {
                casterUid: bearer.uid,
                targetUid: target.uid,
                dmgType: "true",
                dmgAmount: dealt,
              })
            }
          }
          const st = getTracker(bearer, "__oblivion_stacks")
          const cur = st?.value ?? 0
          if (cur < 6) {
            bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
            bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
            setTracker(bearer, "__oblivion_stacks", cur + 1)
            pushLog(log, `🌑 [Quên Lãng Tích Lũy] ${bearer.name} +12% ATK/MAG cơ bản (${cur + 1}/6)!`, "status")
          }
        }
      },
      onTurnEnd({ bearer }) {
        if (bearer.hp <= 0) return
        bearer.energy = Math.min(bearer.energyMax, bearer.energy + 10)
      },
    },
  },

  {
    id: "p_abyssal_throne",
    name: "Ngai Vàng Vực Thẳm",
    kind: "pact",
    tier: 3,
    shardCost: 18,
    description: "Nhận +12% ATK/MAG cơ bản. Tối đa 2 lần mỗi trận: khi HP về 0 từ bất kỳ nguồn sát thương nào, sống sót với 1 HP và miễn sát thương 1 lượt. Mỗi lần kích hoạt, toàn đồng đội mất 12% HP hiện tại và bản thân mất 6% ATK/MAG (tối thiểu còn 60% gốc).",
    curseSuffix: "Ngai vàng vực thẳm đòi tế phẩm từ đồng đội.",
    lore: "Ác quỷ tối cao bất tử — nhưng đơn độc.",
    hooks: {
      onBattleStart({ bearer, log }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
        pushLog(log, `👑 [Ngai Vàng Vực Thẳm] ${bearer.name} nhận +12% ATK/MAG cơ bản!`, "info")
      },
      // Bảo vệ tử vong được xử lý thống nhất trong resolveLethalProtection
    },
  },

  {
    id: "p_soul_auction",
    name: "Đấu Giá Linh Hồn",
    kind: "pact",
    tier: 3,
    shardCost: 16,
    description: "Cuối mỗi vòng đấu giá 1 chỉ số: 55% nhận +40% chỉ số đó trong 2 lượt; 45% mất vĩnh viễn 7% (tối thiểu còn 65% gốc). Nếu thua đủ 5 lần, tướng này chết ngay và gây 260% ATK/MAG sát thương thật lên toàn địch.",
    curseSuffix: "Mỗi canh bạc với ác quỷ đều có ngày tổng kết.",
    lore: "Ác quỷ mua linh hồn từng mảnh — và ngươi luôn nghĩ mình thắng cho đến khi không còn gì để bán.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__auction_losses", 0)
      },
      onRoundEnd({ state, bearer, log }) {
        const lossTracker = getTracker(bearer, "__auction_losses")
        if (!lossTracker || lossTracker.value >= 5) return
        const statKeys: Array<"atk" | "def" | "spd" | "mag"> = ["atk", "def", "spd", "mag"]
        const chosen = statKeys[Math.floor(Math.random() * statKeys.length)]
        if (Math.random() < 0.55) {
          const kind = chosen === "def" ? "defUp" : chosen === "spd" ? "spdUp" : "atkUp"
          applyBuff(bearer, kind, 40, 2, `Đấu Giá (${chosen.toUpperCase()})`, log, bearer.uid)
          pushLog(log, `🎰 [Đấu Giá THẮNG] ${bearer.name} nhận +40% ${chosen === "atk" || chosen === "mag" ? "ATK/MAG" : chosen.toUpperCase()} (2 lượt)!`, "status")
        } else {
          lossTracker.value += 1
          const floorVal = Math.max(1, Math.round(getInitStat(bearer, chosen) * 0.65))
          bearer.stats[chosen] = Math.max(floorVal, Math.round(bearer.stats[chosen] * 0.93))
          pushLog(log, `🎰 [Đấu Giá THUA] ${bearer.name} mất 7% ${chosen.toUpperCase()} (${lossTracker.value}/5)!`, "damage")
          if (lossTracker.value >= 5) {
            const burst = Math.max(1, Math.round(Math.max(bearer.stats.atk, bearer.stats.mag) * 2.60))
            for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
              applyHookDamage(state, bearer, e, burst, log)
            }
            pushLog(log, `🎰 [THU HỒI HỢP ĐỒNG] Ác quỷ thu hồn ${bearer.name}! Nổ ${burst} sát thương lên toàn địch!`, "system")
            bearer.hp = 0
            _bridge.syncDeaths?.(state, bearer)
          }
        }
      },
    },
  },

  {
    id: "p_last_gambit",
    name: "Canh Bạc Cuối Cùng",
    kind: "pact",
    tier: 3,
    shardCost: 17,
    description: "Nhận +12% ATK/MAG cơ bản. Khi đội có ≥2 tướng lúc đầu trận và chỉ còn tướng này sống sót cuối cùng: reset mọi cooldown, tăng +85% ATK/MAG cơ bản và +45% SPD cơ bản; mỗi đòn rút 6% ATK/MAG mục tiêu (tối thiểu 60% gốc). Mỗi vòng mất 10% HP tối đa.",
    curseSuffix: "Kẻ cuối cùng không có gì để mất — và đó là sức mạnh đáng sợ nhất.",
    lore: "Ác quỷ không thích kẻ chiến đấu một mình — chúng thích xem màn trình diễn tuyệt vọng.",
    hooks: {
      onBattleStart({ state, bearer }) {
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.12)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.12)
        setTracker(bearer, "__lg_team_size", state.units.filter(u => u.side === bearer.side).length)
      },
      onAllyDeath({ state, bearer, log }) {
        if (bearer.hp <= 0) return
        const initTeam = getTracker(bearer, "__lg_team_size")?.value ?? state.units.filter(u => u.side === bearer.side).length
        if (initTeam < 2) return
        const alliesAlive = alive(state, bearer.side)
        if (alliesAlive.length !== 1 || alliesAlive[0].uid !== bearer.uid) return
        if (getTracker(bearer, "__last_gambit_active")) return
        setTracker(bearer, "__last_gambit_active", 1)
        bearer.cooldowns = [0, 0, 0]
        bearer.stats.atk += Math.round(getInitStat(bearer, "atk") * 0.85)
        bearer.stats.mag += Math.round(getInitStat(bearer, "mag") * 0.85)
        bearer.stats.spd += Math.round(getInitStat(bearer, "spd") * 0.45)
        pushLog(log, `🃏 [CANH BẠC CUỐI CÙNG] ${bearer.name} là người cuối cùng! +85% ATK/MAG, +45% SPD, reset kỹ năng!`, "system")
      },
      onDealDamage({ state, bearer, target, log }) {
        if (!getTracker(bearer, "__last_gambit_active")) return
        if (!target || target.hp <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__lgDrainTurn === turnKey) return
        ;(bearer as any).__lgDrainTurn = turnKey
        const minAtk = Math.round(getInitStat(target, "atk") * 0.60)
        const minMag = Math.round(getInitStat(target, "mag") * 0.60)
        const atkLoss = Math.round(target.stats.atk * 0.06)
        const magLoss = Math.round(target.stats.mag * 0.06)
        target.stats.atk = Math.max(minAtk, target.stats.atk - atkLoss)
        target.stats.mag = Math.max(minMag, target.stats.mag - magLoss)
        if (atkLoss + magLoss > 0) {
          pushLog(log, `🃏 [Tuyệt Vọng] ${target.name} mất ${atkLoss} ATK, ${magLoss} MAG!`, "status")
        }
      },
      onRoundEnd({ bearer, log }) {
        if (!getTracker(bearer, "__last_gambit_active")) return
        const decay = Math.round(bearer.hpMax * 0.10)
        bearer.hpMax = Math.max(50, bearer.hpMax - decay)
        bearer.hp = Math.min(bearer.hp, bearer.hpMax)
        pushLog(log, `🃏 [Canh Bạc Tàn Phai] ${bearer.name} mất ${decay} HP tối đa!`, "damage")
      },
    },
  },

  {
    id: "p_spite_engine",
    name: "Guồng Máy Thù Hận",
    kind: "pact",
    tier: 3,
    shardCost: 19,
    description: "Tích +15 Thù Hận mỗi khi nhận debuff và +10 Thù Hận khi bị đánh lúc đang mang debuff (tối đa 1 lần/lượt). Cuối vòng, nếu đủ 50 Thù Hận sẽ kích nổ 125% ATK/MAG + 5% HP tối đa địch sát thương thật toàn địch, reset về 0 và tự nhận 1 debuff nhẹ 2 lượt.",
    curseSuffix: "Thù hận dâng lên và thiêu đốt cả người cảm thấy nó.",
    lore: "Ác quỷ tặng ngươi bình chứa thù hận — không giới hạn dung tích, nhưng cũng không lối thoát.",
    hooks: {
      onBattleStart({ bearer }) {
        setTracker(bearer, "__spite_counter", 0)
      },
      onTakeDamage({ state, bearer, dmg, log }) {
        if (!dmg || dmg <= 0) return
        const turnKey = state.turn ?? 0
        if ((bearer as any).__spiteHitTurn === turnKey) return
        const spite = getTracker(bearer, "__spite_counter")
        if (!spite) return
        if (bearer.statuses.some(isDebuffStatus)) {
          ;(bearer as any).__spiteHitTurn = turnKey
          spite.value += 10
          pushLog(log, `😡 [Thù Hận] ${bearer.name} tích ${spite.value}/50 thù hận!`, "status")
        }
      },
      onRoundEnd({ state, bearer, log }) {
        const spite = getTracker(bearer, "__spite_counter")
        if (!spite || spite.value < 50) return
        spite.value = 0
        const power = Math.max(bearer.stats.atk, bearer.stats.mag)
        for (const e of alive(state, bearer.side === "player" ? "enemy" : "player")) {
          const burst = Math.min(Math.round(power * 2.5), Math.max(1, Math.round(power * 1.25 + e.hpMax * 0.05)))
          applyHookDamage(state, bearer, e, burst, log)
        }
        pushLog(log, `😡 [BÃO THÙ HẬN!] ${bearer.name} giải phóng Bão Thù Hận toàn sân!`, "damage")
        const debuffs: Array<"atkDown" | "defDown" | "spdDown" | "burn"> = ["atkDown", "defDown", "spdDown", "burn"]
        const chosen = debuffs[Math.floor(Math.random() * debuffs.length)]
        if (chosen === "burn") {
          applyDot(bearer, "burn", 0.03, 2, "Tự Trừng Phạt", log)
        } else {
          applyDebuff(bearer, chosen, 20, 2, "Tự Trừng Phạt", log)
        }
      },
    },
  },
]

// ============================================================
// Lookup maps
// ============================================================
export const BLESSINGS_BY_ID: Record<string, BlessingPact> = {}
for (const b of BLESSINGS) BLESSINGS_BY_ID[b.id] = b

export const PACTS_BY_ID: Record<string, BlessingPact> = {}
for (const p of PACTS) PACTS_BY_ID[p.id] = p

export const ALL_BLESSINGS_PACTS: BlessingPact[] = [...BLESSINGS, ...PACTS]
export const ALL_BY_ID: Record<string, BlessingPact> = { ...BLESSINGS_BY_ID, ...PACTS_BY_ID }

// ============================================================
// Shard roll tables
// ============================================================
export type ShardRollResult = {
  blessingShards: number
  pactShards: number
}

// Gem roll: 50 gems → 2-8 shards, mix of blessing + pact
export function rollShardsGems(): ShardRollResult {
  const total = rollCount([
    { n: 2, w: 20 }, { n: 3, w: 30 }, { n: 4, w: 25 }, { n: 5, w: 15 },
    { n: 6, w: 6 }, { n: 7, w: 3 }, { n: 8, w: 1 },
  ])
  return splitShards(total)
}

// Gold roll: 1000 gold → 1-4 shards
export function rollShardsGold(): ShardRollResult {
  const total = rollCount([
    { n: 1, w: 50 }, { n: 2, w: 30 }, { n: 3, w: 15 }, { n: 4, w: 5 },
  ])
  return splitShards(total)
}

function rollCount(table: { n: number; w: number }[]): number {
  const total = table.reduce((s, e) => s + e.w, 0)
  let r = Math.random() * total
  for (const e of table) {
    r -= e.w
    if (r <= 0) return e.n
  }
  return table[table.length - 1].n
}

function splitShards(total: number): ShardRollResult {
  // roughly 60% blessing, 40% pact
  let blessingShards = 0, pactShards = 0
  for (let i = 0; i < total; i++) {
    if (Math.random() < 0.6) blessingShards++
    else pactShards++
  }
  return { blessingShards, pactShards }
}

// ============================================================
// Helper: get all hooks for a given blessingPactId
// ============================================================
export function getBlessingPactHooks(id: string): BlessingPactHooks | null {
  return ALL_BY_ID[id]?.hooks ?? null
}
