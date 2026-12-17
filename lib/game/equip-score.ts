import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { rarityRank } from "@/lib/game/data/rarity"
import { computeHeroStats } from "@/lib/game/engine/combat"
import type { HeroProgressionContext } from "@/lib/game/progression"
import type {
  EquipSlot,
  HeroTemplate,
  InventoryItem,
  OwnedHero,
  StatKey,
  Stats,
} from "@/lib/game/types"

export type StatDiffEntry = {
  key: StatKey
  label: string
  delta: number
  isPct: boolean
}

const STAT_META: Array<{ key: StatKey; label: string; isPct: boolean }> = [
  { key: "hp", label: "Máu", isPct: false },
  { key: "atk", label: "Công", isPct: false },
  { key: "mag", label: "Phép", isPct: false },
  { key: "def", label: "Giáp", isPct: false },
  { key: "res", label: "Kháng", isPct: false },
  { key: "spd", label: "Tốc", isPct: false },
  { key: "crit", label: "Chí mạng", isPct: true },
  { key: "critDmg", label: "ST CM", isPct: true },
  { key: "acc", label: "Chính xác", isPct: true },
  { key: "eva", label: "Né", isPct: true },
  { key: "lifesteal", label: "Hút máu", isPct: true },
]

/**
 * Role/build-aware stat weights used when scoring equipment for a specific hero.
 */
export function getHeroRoleWeights(tpl: HeroTemplate): Record<StatKey, number> {
  const base: Record<StatKey, number> = {
    hp: 0.22,
    atk: 0.25,
    mag: 0.25,
    def: 0.9,
    res: 0.9,
    spd: 2.2,
    crit: 8,
    critDmg: 1.5,
    acc: 2.5,
    eva: 3.0,
    lifesteal: 6.5,
  }

  switch (tpl.role) {
    case "tank":
      return {
        ...base,
        hp: 0.48,
        def: 2.4,
        res: 2.2,
        atk: 0.45,
        mag: 0.35,
        spd: 1.6,
        crit: 2.5,
        critDmg: 0.5,
        eva: 4.0,
        lifesteal: 4.0,
      }
    case "mage":
      return {
        ...base,
        mag: 2.35,
        atk: 0.1,
        hp: 0.24,
        def: 0.8,
        res: 1.15,
        spd: 2.6,
        crit: 10,
        critDmg: 2.1,
        acc: 3.5,
      }
    case "support":
      return {
        ...base,
        mag: 1.85,
        hp: 0.36,
        def: 1.3,
        res: 1.5,
        atk: 0.1,
        spd: 3.0,
        crit: 4.0,
        critDmg: 0.8,
        lifesteal: 2.5,
      }
    case "assassin":
      return {
        ...base,
        atk: 2.3,
        mag: 0.2,
        spd: 3.1,
        crit: 13,
        critDmg: 2.5,
        lifesteal: 8.5,
        eva: 4.2,
        hp: 0.18,
      }
    case "marksman":
      return {
        ...base,
        atk: 2.35,
        mag: 0.1,
        spd: 2.7,
        crit: 13.5,
        critDmg: 2.6,
        acc: 4.5,
        lifesteal: 8.0,
        hp: 0.18,
      }
    case "warrior":
    default:
      return {
        ...base,
        atk: 2.1,
        mag: 0.15,
        hp: 0.32,
        def: 1.35,
        res: 1.15,
        spd: 2.2,
        crit: 10,
        critDmg: 1.9,
        lifesteal: 9.0,
      }
  }
}

export function computeHeroStatsWithSlot(
  owned: OwnedHero,
  tpl: HeroTemplate,
  inventory: InventoryItem[],
  slot: EquipSlot,
  itemId: string | null,
  invUid?: string | null,
  progression?: HeroProgressionContext,
): Stats {
  const nextEquipment = { ...owned.equipment }
  const nextEquipmentInvUid = { ...(owned.equipmentInvUid ?? {}) }

  if (itemId) {
    nextEquipment[slot] = itemId
    if (invUid) nextEquipmentInvUid[slot] = invUid
    else delete nextEquipmentInvUid[slot]
  } else {
    delete nextEquipment[slot]
    delete nextEquipmentInvUid[slot]
  }

  const hypothetical: OwnedHero = {
    ...owned,
    equipment: nextEquipment,
    equipmentInvUid: nextEquipmentInvUid,
  }

  return computeHeroStats(hypothetical, tpl, inventory, progression)
}

/**
 * Computes exact stat differences when swapping `slot` from current item to `candidateItemId`.
 */
export function computeSlotStatDiff(
  owned: OwnedHero,
  tpl: HeroTemplate,
  inventory: InventoryItem[],
  slot: EquipSlot,
  candidateItemId: string,
  candidateInvUid?: string | null,
  progression?: HeroProgressionContext,
): StatDiffEntry[] {
  const currentStats = computeHeroStats(owned, tpl, inventory, progression)
  const nextStats = computeHeroStatsWithSlot(
    owned,
    tpl,
    inventory,
    slot,
    candidateItemId,
    candidateInvUid,
    progression,
  )

  const diffs: StatDiffEntry[] = []
  for (const meta of STAT_META) {
    const delta = Math.round((nextStats[meta.key] ?? 0) - (currentStats[meta.key] ?? 0))
    if (delta !== 0) {
      diffs.push({
        key: meta.key,
        label: meta.label,
        delta,
        isPct: meta.isPct,
      })
    }
  }
  return diffs
}

/**
 * Scores how strong a specific item in `slot` is for `owned` hero,
 * accounting for hero role/stats, rarity tier, innate, and item passive.
 */
export function scoreItemForHero(
  owned: OwnedHero,
  tpl: HeroTemplate,
  inventory: InventoryItem[],
  slot: EquipSlot,
  itemId: string,
  invUid?: string | null,
  progression?: HeroProgressionContext,
): number {
  const item = ITEMS_BY_ID[itemId]
  if (!item) return 0

  const baseNoSlot = computeHeroStatsWithSlot(owned, tpl, inventory, slot, null, null, progression)
  const withItem = computeHeroStatsWithSlot(owned, tpl, inventory, slot, itemId, invUid, progression)
  const weights = getHeroRoleWeights(tpl)

  let statScore = 0
  const capFor = (k: StatKey): number | null => {
    if (k === "crit") return 100
    if (k === "critDmg") return 260
    if (k === "eva") return 70
    return null
  }
  for (const meta of STAT_META) {
    const cap = capFor(meta.key)
    const before = cap !== null ? Math.min(cap, baseNoSlot[meta.key] ?? 0) : (baseNoSlot[meta.key] ?? 0)
    const after = cap !== null ? Math.min(cap, withItem[meta.key] ?? 0) : (withItem[meta.key] ?? 0)
    const delta = after - before
    statScore += delta * weights[meta.key]
  }

  // Value unique equipment passives & rarity tier proportionally to the hero's combat scale.
  // Note: statAmplify is already included in computeHeroStats -> statScore, so weight it 0 here.
  const heroScale = Math.max(
    120,
    (baseNoSlot.hp ?? 0) * weights.hp * 0.25 +
      (baseNoSlot.atk ?? 0) * weights.atk +
      (baseNoSlot.mag ?? 0) * weights.mag +
      ((baseNoSlot.def ?? 0) * weights.def + (baseNoSlot.res ?? 0) * weights.res) * 0.35,
  )

  let passiveWeight = 0
  if (item.passive) {
    switch (item.passive.kind) {
      case "statAmplify":
        passiveWeight = 0
        break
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
        passiveWeight = 0.18
        break
      case "execute":
      case "deathMark":
      case "mirrorShield":
      case "manaShield":
      case "counterstrike":
      case "scalingPerTurn":
      case "lifeLink":
        passiveWeight = 0.13
        break
      default:
        passiveWeight = 0.08
        break
    }
  }

  // Gate passive value when the item's raw stats are off-role for this hero
  const relevance = Math.min(1, Math.max(0, statScore) / (heroScale * 0.12))
  const tierFactor = 1 + rarityRank(item.rarity) * 0.04
  const passiveBonus = heroScale * passiveWeight * tierFactor * relevance
  const rarityBonus = heroScale * (rarityRank(item.rarity) + 1) * 0.012 * relevance

  return Math.round(statScore + passiveBonus + rarityBonus)
}

export type EquippedOwnerInfo = {
  heroUid: string
  heroName: string
  slot: EquipSlot
}

/**
 * Maps inventory item UID -> hero currently wearing it.
 */
export function getEquippedInventoryMap(heroes: OwnedHero[]): Map<string, EquippedOwnerInfo> {
  const map = new Map<string, EquippedOwnerInfo>()
  for (const h of heroes) {
    const tpl = HEROES_BY_ID[h.templateId]
    const heroName = tpl?.name ?? "Anh hùng"
    for (const slot of ["weapon", "armor", "trinket"] as const) {
      const invUid = h.equipmentInvUid?.[slot]
      if (invUid) {
        map.set(invUid, { heroUid: h.uid, heroName, slot })
      }
    }
  }
  return map
}

/**
 * Returns whether the hero has either an empty slot with an available bag item,
 * or a strictly better item waiting unused in the bag.
 */
export function getHeroGearStatus(
  hero: OwnedHero,
  allHeroes: OwnedHero[],
  inventory: InventoryItem[],
  progression?: HeroProgressionContext,
): { emptySlotsWithBag: number; betterUpgrades: number } {
  const tpl = HEROES_BY_ID[hero.templateId]
  if (!tpl) return { emptySlotsWithBag: 0, betterUpgrades: 0 }

  const usedInvUids = new Set<string>()
  const usedLegacyItemIds = new Set<string>()
  for (const other of allHeroes) {
    if (other.uid === hero.uid) continue
    for (const slot of ["weapon", "armor", "trinket"] as const) {
      const u = other.equipmentInvUid?.[slot]
      if (u) usedInvUids.add(u)
      const id = other.equipment?.[slot]
      if (id && !u) usedLegacyItemIds.add(id)
    }
  }

  let emptySlotsWithBag = 0
  let betterUpgrades = 0

  for (const slot of ["weapon", "armor", "trinket"] as const) {
    const curItemId = hero.equipment?.[slot] ?? null
    const curInvUid = hero.equipmentInvUid?.[slot] ?? null
    const curScore = curItemId
      ? scoreItemForHero(hero, tpl, inventory, slot, curItemId, curInvUid, progression)
      : 0

    const candidates = inventory.filter((inv) => {
      const it = ITEMS_BY_ID[inv.itemId]
      if (!it || it.kind !== "equip" || it.slot !== slot) return false
      if (usedInvUids.has(inv.uid)) return false
      if (!inv.innate && !inv.rolledStats && !inv.rolledStatMult && usedLegacyItemIds.has(inv.itemId)) return false
      if (curInvUid && inv.uid === curInvUid) return false
      return true
    })

    if (candidates.length === 0) continue

    if (!curItemId) {
      emptySlotsWithBag++
      continue
    }

    const bestScore = candidates.reduce((max, c) => {
      const s = scoreItemForHero(hero, tpl, inventory, slot, c.itemId, c.uid, progression)
      return s > max ? s : max
    }, -Infinity)

    if (bestScore > curScore + 2) {
      betterUpgrades++
    }
  }

  return { emptySlotsWithBag, betterUpgrades }
}
