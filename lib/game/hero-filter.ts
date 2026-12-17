import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { ORIGIN_LABEL, ROLE_LABEL } from "@/lib/game/data/factions"
import { RARITY_LABEL, rarityRank } from "@/lib/game/data/rarity"
import { computeHeroStats } from "@/lib/game/engine/combat"
import type { HeroProgressionContext } from "@/lib/game/progression"
import type {
  EquipSlot,
  HeroTemplate,
  InventoryItem,
  Origin,
  OwnedHero,
  Range,
  Rarity,
  Role,
} from "@/lib/game/types"

export type HeroSortBy = "rarity" | "equip" | "level" | "origin" | "power"
export type SortDir = "desc" | "asc"
export type HeroEquipFilter = "all" | "equipped" | "full" | "unequipped"

export interface HeroFilterState {
  query: string
  role: Role | "all"
  origin: Origin | "all"
  rarity: Rarity | "all"
  range: Range | "all"
  equip: HeroEquipFilter
  sortBy: HeroSortBy
  sortDir: SortDir
}

export const DEFAULT_HERO_FILTER: HeroFilterState = {
  query: "",
  role: "all",
  origin: "all",
  rarity: "all",
  range: "all",
  equip: "all",
  sortBy: "rarity",
  sortDir: "desc",
}

export const HERO_ROLE_CHIP_LABEL: Record<Role, string> = {
  warrior: "Đấu Sĩ",
  tank: "Vệ Binh",
  marksman: "Xạ Thủ",
  mage: "Pháp Sư",
  assassin: "Sát Thủ",
  support: "Trợ Thủ",
}

export const HERO_ROLE_FILTER_ORDER: Role[] = [
  "warrior",
  "tank",
  "marksman",
  "mage",
  "assassin",
  "support",
]

export const HERO_SORT_OPTIONS: Array<{ value: HeroSortBy; label: string }> = [
  { value: "rarity", label: "Độ hiếm" },
  { value: "equip", label: "Trang bị" },
  { value: "level", label: "Cấp độ" },
  { value: "origin", label: "Hệ tộc" },
  { value: "power", label: "Lực chiến" },
]

const ROLE_SEARCH_ALIASES: Record<Role, string> = {
  warrior: "dau si chien binh warrior",
  tank: "do don ve binh ho ve tank",
  marksman: "xa thu cung thu marksman archer",
  mage: "phap su phap thuat mage",
  assassin: "sat thu assassin",
  support: "tro thu ho tro buff support",
}

const EQUIP_SLOTS: EquipSlot[] = ["weapon", "armor", "trinket"]

export function normalizeVi(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
}

export function getHeroEquipCount(hero: OwnedHero): number {
  let count = 0
  for (const slot of EQUIP_SLOTS) {
    if (hero.equipment?.[slot]) count++
  }
  return count
}

export function getHeroEquipScore(hero: OwnedHero, inventory?: InventoryItem[]): number {
  let score = 0
  for (let idx = 0; idx < EQUIP_SLOTS.length; idx++) {
    const slot = EQUIP_SLOTS[idx]
    const itemId = hero.equipment?.[slot]
    if (!itemId) continue
    const item = ITEMS_BY_ID[itemId]
    const rScore = item ? (rarityRank(item.rarity) + 1) * 100 : 50
    const invUid = hero.equipmentInvUid?.[slot]
    const hasInnate = !!(
      item?.innate ||
      (inventory && invUid && inventory.find((i) => i.uid === invUid)?.innate)
    )
    const slotWeight = slot === "weapon" ? 4 : slot === "trinket" ? 2 : 1
    score += rScore + (hasInnate ? 15 : 0) + slotWeight
  }
  return score
}

export function getHeroPowerScore(
  hero: OwnedHero,
  inventory?: InventoryItem[],
  tplOverride?: HeroTemplate,
  progression?: HeroProgressionContext,
): number {
  const tpl = tplOverride ?? HEROES_BY_ID[hero.templateId]
  if (!tpl) return 0
  const st = computeHeroStats(hero, tpl, inventory, progression)
  return Math.round(
    st.hp * 0.22 +
      Math.max(st.atk, st.mag) * 1.55 +
      Math.min(st.atk, st.mag) * 0.35 +
      (st.def + st.res) * 1.15 +
      st.spd * 1.6 +
      st.crit * 8 +
      (st.critDmg - 150) * 1.2,
  )
}

export function hasActiveHeroFilter(filter: HeroFilterState): boolean {
  return (
    filter.query.trim().length > 0 ||
    filter.role !== "all" ||
    filter.origin !== "all" ||
    filter.rarity !== "all" ||
    filter.range !== "all" ||
    filter.equip !== "all"
  )
}

export function filterAndSortHeroes(
  heroes: OwnedHero[],
  filter: HeroFilterState,
  inventory?: InventoryItem[],
  progression?: HeroProgressionContext,
): OwnedHero[] {
  const normQuery = normalizeVi(filter.query)

  const filtered = heroes.filter((hero) => {
    const tpl = HEROES_BY_ID[hero.templateId]
    if (!tpl) return false

    if (filter.role !== "all" && tpl.role !== filter.role) return false
    if (filter.origin !== "all" && !tpl.origins.includes(filter.origin)) return false
    if (filter.rarity !== "all" && tpl.rarity !== filter.rarity) return false
    if (filter.range !== "all" && tpl.range !== filter.range) return false

    if (filter.equip !== "all") {
      const count = getHeroEquipCount(hero)
      if (filter.equip === "equipped" && count === 0) return false
      if (filter.equip === "full" && count < 3) return false
      if (filter.equip === "unequipped" && count > 0) return false
    }

    if (normQuery) {
      const originText = tpl.origins.map((o) => ORIGIN_LABEL[o] ?? o).join(" ")
      const equipText = EQUIP_SLOTS.map((s) => {
        const id = hero.equipment?.[s]
        return id ? (ITEMS_BY_ID[id]?.name ?? "") : ""
      }).join(" ")
      const haystack = normalizeVi(
        `${tpl.name} ${tpl.title} ${ROLE_LABEL[tpl.role]} ${ROLE_SEARCH_ALIASES[tpl.role]} ${originText} ${RARITY_LABEL[tpl.rarity]} ${equipText}`,
      )
      if (!haystack.includes(normQuery)) return false
    }

    return true
  })

  const dir = filter.sortDir === "asc" ? 1 : -1

  // Precompute sort metrics once per hero so comparisons stay O(n log n) with minimal work
  const meta = new Map<
    string,
    {
      rarityVal: number
      equipScore: number
      equipCount: number
      level: number
      originKey: string
      power: number
      name: string
    }
  >()

  for (const h of filtered) {
    const tpl = HEROES_BY_ID[h.templateId]
    if (!tpl) continue
    const primaryOrigin = tpl.origins[0] ? (ORIGIN_LABEL[tpl.origins[0]] ?? tpl.origins[0]) : "zzz"
    const secondaryOrigin = tpl.origins[1] ? (ORIGIN_LABEL[tpl.origins[1]] ?? tpl.origins[1]) : ""
    meta.set(h.uid, {
      rarityVal: rarityRank(tpl.rarity),
      equipScore: filter.sortBy === "equip" ? getHeroEquipScore(h, inventory) : 0,
      equipCount: filter.sortBy === "equip" ? getHeroEquipCount(h) : 0,
      level: h.level,
      originKey: normalizeVi(`${primaryOrigin}|${secondaryOrigin}|${ROLE_LABEL[tpl.role]}`),
      power: filter.sortBy === "power" ? getHeroPowerScore(h, inventory, tpl, progression) : 0,
      name: tpl.name,
    })
  }

  return [...filtered].sort((a, b) => {
    const ma = meta.get(a.uid)
    const mb = meta.get(b.uid)
    if (!ma || !mb) return 0

    let cmp = 0
    switch (filter.sortBy) {
      case "rarity":
        cmp = (ma.rarityVal - mb.rarityVal) * dir
        break
      case "equip":
        cmp = (ma.equipScore - mb.equipScore) * dir
        if (cmp === 0) cmp = (ma.equipCount - mb.equipCount) * dir
        break
      case "level":
        cmp = (ma.level - mb.level) * dir
        break
      case "origin":
        cmp = ma.originKey.localeCompare(mb.originKey, "vi") * dir
        break
      case "power":
        cmp = (ma.power - mb.power) * dir
        break
    }

    if (cmp !== 0) return cmp
    // Deterministic fallback tie-breakers (always highest rarity -> highest level -> name)
    if (ma.rarityVal !== mb.rarityVal) return mb.rarityVal - ma.rarityVal
    if (ma.level !== mb.level) return mb.level - ma.level
    return ma.name.localeCompare(mb.name, "vi")
  })
}
