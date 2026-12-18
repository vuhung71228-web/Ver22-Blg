import {
  computeNormalizedCoreStat,
  type CoreStatKey,
} from "@/lib/game/data/balance-scaling"
import type {
  ItemInnate,
  ItemTemplate,
  Rarity,
  StatKey,
  Stats,
} from "@/lib/game/types"

export const EQUIP_ROLL_MIN = 0.8
export const EQUIP_ROLL_MAX = 1.2

const REP_LEVEL_BY_RARITY: Record<Rarity, number> = {
  common: 5,
  rare: 15,
  epic: 25,
  legendary: 40,
  mythic: 55,
  celestial: 75,
  transcendent: 95,
  divine: 120,
  primordial: 150,
}

const REP_CORE_BASE_BY_RARITY: Record<Rarity, Record<CoreStatKey, number>> = (() => {
  const out = {} as Record<Rarity, Record<CoreStatKey, number>>
  const rarities: Rarity[] = [
    "common",
    "rare",
    "epic",
    "legendary",
    "mythic",
    "celestial",
    "transcendent",
    "divine",
    "primordial",
  ]
  for (const r of rarities) {
    const lvl = REP_LEVEL_BY_RARITY[r]
    out[r] = {
      hp: computeNormalizedCoreStat("warrior", "hp", lvl, r, 100, 1),
      atk: computeNormalizedCoreStat("warrior", "atk", lvl, r, 100, 1),
      mag: computeNormalizedCoreStat("mage", "mag", lvl, r, 100, 1),
      def: computeNormalizedCoreStat("warrior", "def", lvl, r, 100, 1),
      res: computeNormalizedCoreStat("support", "res", lvl, r, 100, 1),
    }
  }
  return out
})()

const CORE_WEIGHT: Record<CoreStatKey, number> = {
  atk: 1.0,
  mag: 1.0,
  hp: 1.15,
  def: 0.65,
  res: 0.6,
}

const SECONDARY_VALUE_PER_POINT: Record<Exclude<StatKey, CoreStatKey>, number> = {
  crit: 0.014,
  critDmg: 0.0055,
  spd: 0.012,
  lifesteal: 0.013,
  eva: 0.011,
  acc: 0.006,
}

const CORE_KEYS = new Set<StatKey>(["hp", "atk", "mag", "def", "res"])

export function getStatCombatValue(
  stats: Partial<Stats> | undefined,
  statMult: Partial<Record<StatKey, number>> | undefined,
  rarity: Rarity,
): number {
  const refCore = REP_CORE_BASE_BY_RARITY[rarity] ?? REP_CORE_BASE_BY_RARITY.common
  let total = 0

  if (stats) {
    for (const [k, raw] of Object.entries(stats)) {
      if (typeof raw !== "number" || raw === 0) continue
      const key = k as StatKey
      if (CORE_KEYS.has(key)) {
        const ck = key as CoreStatKey
        const equivPct = raw / Math.max(1, refCore[ck])
        total += equivPct * CORE_WEIGHT[ck]
      } else {
        const sk = key as Exclude<StatKey, CoreStatKey>
        total += raw * (SECONDARY_VALUE_PER_POINT[sk] ?? 0.008)
      }
    }
  }

  if (statMult) {
    for (const [k, raw] of Object.entries(statMult)) {
      if (typeof raw !== "number" || raw === 0) continue
      const key = k as StatKey
      if (CORE_KEYS.has(key)) {
        const ck = key as CoreStatKey
        total += raw * CORE_WEIGHT[ck]
      } else if (key === "spd") {
        // statMult on spd multiplies base ~100 SPD
        total += raw * 100 * SECONDARY_VALUE_PER_POINT.spd
      } else {
        // % of base secondary stat (roughly ~15-20 baseline)
        const sk = key as Exclude<StatKey, CoreStatKey>
        total += raw * 20 * (SECONDARY_VALUE_PER_POINT[sk] ?? 0.008)
      }
    }
  }

  return Math.max(0, total)
}

function getPassiveValueShare(item: ItemTemplate): number {
  if (!item.passive) return 0
  switch (item.passive.kind) {
    case "phoenixCore":
    case "autoUlt":
    case "chainLightning":
    case "stormStrike":
    case "frenzySword":
    case "armorBreak":
    case "soulDrain":
    case "timeWarp":
    case "echoStrike":
    case "bloodPact":
    case "cursedBlade":
      return 0.24
    case "execute":
    case "deathMark":
    case "mirrorShield":
    case "manaShield":
    case "counterstrike":
    case "scalingPerTurn":
    case "lifeLink":
    case "bounty":
    case "statAmplify":
      return 0.18
    default:
      return 0.12
  }
}

export function roundDynamicPrice(price: number): number {
  if (!Number.isFinite(price) || price <= 0) return 10
  if (price >= 1000000) return Math.max(10, Math.round(price / 5000) * 5000)
  if (price >= 100000) return Math.max(10, Math.round(price / 500) * 500)
  if (price >= 10000) return Math.max(10, Math.round(price / 100) * 100)
  if (price >= 1000) return Math.max(10, Math.round(price / 25) * 25)
  return Math.max(10, Math.round(price / 5) * 5)
}

export function computeEquipmentPrice(
  item: ItemTemplate,
  rolledStats?: Partial<Stats>,
  rolledStatMult?: Partial<Record<StatKey, number>>,
  innate?: ItemInnate,
): number {
  if (item.kind !== "equip") return item.basePrice
  if (!rolledStats && !rolledStatMult && !innate) return item.basePrice

  const effStats = rolledStats ?? item.stats
  const effMult = rolledStatMult ?? item.statMult

  const baseStatVal = getStatCombatValue(item.stats, item.statMult, item.rarity)
  const rolledStatVal = getStatCombatValue(effStats, effMult, item.rarity)
  const statRatio = baseStatVal > 0 ? rolledStatVal / baseStatVal : 1

  const passiveShare = getPassiveValueShare(item)
  const statPortion = (1 - passiveShare) * statRatio + passiveShare

  let innateBonus = 0
  if (innate && innate.value > 0) {
    const innateStats = innate.isPct ? undefined : ({ [innate.stat]: innate.value } as Partial<Stats>)
    const innateMult = innate.isPct
      ? ({ [innate.stat]: innate.value } as Partial<Record<StatKey, number>>)
      : undefined
    const innateVal = getStatCombatValue(innateStats, innateMult, item.rarity)
    const denom = Math.max(0.18, baseStatVal)
    innateBonus = Math.min(0.28, Math.max(0.02, (innateVal / denom) * 0.85))
  }

  const totalMult = Math.max(0.78, Math.min(1.45, statPortion + innateBonus))
  if (Math.abs(totalMult - 1) < 1e-9 && !innate) return item.basePrice
  return roundDynamicPrice(item.basePrice * totalMult)
}

export type RolledEquipmentData = {
  rolledStats?: Partial<Stats>
  rolledStatMult?: Partial<Record<StatKey, number>>
  rolledPrice?: number
}

export function rollEquipmentInstance(
  item: ItemTemplate,
  innate?: ItemInnate,
): RolledEquipmentData {
  if (item.kind !== "equip") return {}

  let rolledStats: Partial<Stats> | undefined
  if (item.stats) {
    const next: Partial<Stats> = {}
    let hasKey = false
    for (const [k, v] of Object.entries(item.stats)) {
      if (typeof v !== "number" || v === 0) continue
      const factor = EQUIP_ROLL_MIN + Math.random() * (EQUIP_ROLL_MAX - EQUIP_ROLL_MIN)
      const scaled = Math.round(v * factor)
      next[k as StatKey] = v > 0 ? Math.max(1, scaled) : Math.min(-1, scaled)
      hasKey = true
    }
    if (hasKey) rolledStats = next
  }

  let rolledStatMult: Partial<Record<StatKey, number>> | undefined
  if (item.statMult) {
    const next: Partial<Record<StatKey, number>> = {}
    let hasKey = false
    for (const [k, v] of Object.entries(item.statMult)) {
      if (typeof v !== "number" || v === 0) continue
      const factor = EQUIP_ROLL_MIN + Math.random() * (EQUIP_ROLL_MAX - EQUIP_ROLL_MIN)
      const quantized = Math.round(v * factor * 100) / 100
      next[k as StatKey] = v > 0 ? Math.max(0.01, quantized) : Math.min(-0.01, quantized)
      hasKey = true
    }
    if (hasKey) rolledStatMult = next
  }

  const rolledPrice = computeEquipmentPrice(item, rolledStats, rolledStatMult, innate)
  return {
    ...(rolledStats ? { rolledStats } : {}),
    ...(rolledStatMult ? { rolledStatMult } : {}),
    rolledPrice,
  }
}

export function getEffectiveItemStats(
  item: ItemTemplate,
  instance?: {
    rolledStats?: Partial<Stats>
    rolledStatMult?: Partial<Record<StatKey, number>>
  } | null,
): {
  stats: Partial<Stats> | undefined
  statMult: Partial<Record<StatKey, number>> | undefined
} {
  return {
    stats: instance?.rolledStats ?? item.stats,
    statMult: instance?.rolledStatMult ?? item.statMult,
  }
}

export function getItemInstancePrice(
  item: ItemTemplate,
  instance?: {
    rolledStats?: Partial<Stats>
    rolledStatMult?: Partial<Record<StatKey, number>>
    rolledPrice?: number
    innate?: ItemInnate
  } | null,
): number {
  if (item.kind !== "equip") return item.basePrice
  if (typeof instance?.rolledPrice === "number" && Number.isFinite(instance.rolledPrice) && instance.rolledPrice > 0) {
    return instance.rolledPrice
  }
  if (instance?.rolledStats || instance?.rolledStatMult || instance?.innate) {
    return computeEquipmentPrice(
      item,
      instance.rolledStats,
      instance.rolledStatMult,
      instance.innate,
    )
  }
  return item.basePrice
}

export function getItemSellPrice(
  item: ItemTemplate,
  instance?: {
    rolledStats?: Partial<Stats>
    rolledStatMult?: Partial<Record<StatKey, number>>
    rolledPrice?: number
    innate?: ItemInnate
  } | null,
): number {
  return Math.round(getItemInstancePrice(item, instance) * 0.4)
}
