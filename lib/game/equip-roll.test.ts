import assert from "node:assert/strict"
import test from "node:test"
import { HEROES_BY_ID } from "./data/heroes"
import { ITEMS, ITEMS_BY_ID, generateInnate } from "./data/items"
import {
  EQUIP_ROLL_MAX,
  EQUIP_ROLL_MIN,
  computeEquipmentPrice,
  getEffectiveItemStats,
  getItemInstancePrice,
  getItemSellPrice,
  rollEquipmentInstance,
} from "./equip-roll"
import { computeHeroStats, ownedToUnit } from "./engine/combat"
import { scoreItemForHero } from "./equip-score"
import type { InventoryItem, OwnedHero, Rarity, StatKey, Stats } from "./types"

function pearsonR(xs: number[], ys: number[]): number {
  const n = xs.length
  const meanX = xs.reduce((a, b) => a + b, 0) / n
  const meanY = ys.reduce((a, b) => a + b, 0) / n
  let num = 0
  let denX = 0
  let denY = 0
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX
    const dy = ys[i] - meanY
    num += dx * dy
    denX += dx * dx
    denY += dy * dy
  }
  return num / Math.sqrt(denX * denY)
}

test("rollEquipmentInstance preserves exact stat keys and stays within bounded range for all equip items", () => {
  const equipItems = ITEMS.filter((it) => it.kind === "equip")
  assert.ok(equipItems.length > 50, "Expected equip catalog")

  for (const item of equipItems) {
    const expectedStatKeys = Object.keys(item.stats ?? {}).filter(
      (k) => (item.stats?.[k as StatKey] ?? 0) !== 0,
    ).sort()
    const expectedMultKeys = Object.keys(item.statMult ?? {}).filter(
      (k) => (item.statMult?.[k as StatKey] ?? 0) !== 0,
    ).sort()

    for (let trial = 0; trial < 5; trial++) {
      const innate = generateInnate(item)
      const rolled = rollEquipmentInstance(item, innate)

      const gotStatKeys = Object.keys(rolled.rolledStats ?? {}).sort()
      const gotMultKeys = Object.keys(rolled.rolledStatMult ?? {}).sort()
      assert.deepEqual(gotStatKeys, expectedStatKeys, `stats keys mismatch for ${item.id}`)
      assert.deepEqual(gotMultKeys, expectedMultKeys, `statMult keys mismatch for ${item.id}`)

      for (const k of expectedStatKeys) {
        const base = item.stats![k as StatKey]!
        const val = rolled.rolledStats![k as StatKey]!
        const minExp = base > 0 ? Math.max(1, Math.floor(base * EQUIP_ROLL_MIN)) : Math.floor(base * EQUIP_ROLL_MAX)
        const maxExp = base > 0 ? Math.ceil(base * EQUIP_ROLL_MAX) : Math.ceil(base * EQUIP_ROLL_MIN)
        assert.ok(val >= minExp && val <= maxExp, `${item.id}.${k}: ${val} outside [${minExp}, ${maxExp}]`)
      }

      for (const k of expectedMultKeys) {
        const base = item.statMult![k as StatKey]!
        const val = rolled.rolledStatMult![k as StatKey]!
        const steps = Math.round(val * 100)
        assert.ok(Math.abs(val - steps / 100) < 1e-9, `${item.id}.statMult.${k}: ${val} not quantized to 0.01`)
        const minExp = Math.max(0.01, Math.round(base * EQUIP_ROLL_MIN * 100) / 100 - 0.01)
        const maxExp = Math.round(base * EQUIP_ROLL_MAX * 100) / 100 + 0.01
        assert.ok(val >= minExp && val <= maxExp, `${item.id}.statMult.${k}: ${val} outside [${minExp}, ${maxExp}]`)
      }

      assert.ok(typeof rolled.rolledPrice === "number" && rolled.rolledPrice > 0)
      const sell = getItemSellPrice(item, { ...rolled, innate })
      assert.ok(sell < rolled.rolledPrice, `sell (${sell}) must stay < buy (${rolled.rolledPrice})`)
    }
  }

  // Non-equip items should not roll
  const potion = ITEMS_BY_ID["p_minor"]
  assert.deepEqual(rollEquipmentInstance(potion), {})
})

test("dynamic pricing reflects stat trade-offs accurately and correlates strongly with real hero score", () => {
  const dragonfang = ITEMS_BY_ID["w_dragonfang"] // stats: { crit: 7, lifesteal: 5 }, statMult: { atk: 0.28 }
  assert.ok(dragonfang)

  const bothHigh = computeEquipmentPrice(dragonfang, { crit: 8, lifesteal: 6 }, { atk: 0.34 })
  const atkHighLsLow = computeEquipmentPrice(dragonfang, { crit: 7, lifesteal: 4 }, { atk: 0.34 })
  const templatePrice = computeEquipmentPrice(dragonfang)
  const atkLowLsHigh = computeEquipmentPrice(dragonfang, { crit: 6, lifesteal: 6 }, { atk: 0.22 })
  const bothLow = computeEquipmentPrice(dragonfang, { crit: 6, lifesteal: 4 }, { atk: 0.22 })

  assert.equal(templatePrice, dragonfang.basePrice)
  assert.ok(bothHigh > templatePrice && templatePrice > bothLow)
  assert.ok(atkHighLsLow > atkLowLsHigh, `Expected high-ATK roll (${atkHighLsLow}) > low-ATK roll (${atkLowLsHigh})`)

  const withInnate = computeEquipmentPrice(
    dragonfang,
    { crit: 7, lifesteal: 5 },
    { atk: 0.28 },
    { stat: "atk", value: 0.1, label: "% ATK Gốc", isPct: true },
  )
  assert.ok(withInnate > templatePrice, "Innate bonus must raise equipment gold value")

  // Verify strong positive correlation between dynamic price and real hero score on identical template
  const tierLevels: Array<{ itemId: string; level: number; slot: "weapon" | "armor" | "trinket"; heroId: string }> = [
    { itemId: "w_steelblade", level: 5, slot: "weapon", heroId: "h_calix" },
    { itemId: "w_dragonfang", level: 25, slot: "weapon", heroId: "h_calix" },
    { itemId: "w_sunblade", level: 50, slot: "weapon", heroId: "h_calix" },
    { itemId: "a_obsidianplate", level: 100, slot: "armor", heroId: "h_otto" },
    { itemId: "w_starforge", level: 100, slot: "weapon", heroId: "h_calix" },
  ]

  for (const cfg of tierLevels) {
    const heroTpl = HEROES_BY_ID[cfg.heroId] ?? HEROES_BY_ID["h_borin"]
    const item = ITEMS_BY_ID[cfg.itemId]
    assert.ok(heroTpl && item)
    const prices: number[] = []
    const scores: number[] = []
    const baseHero: OwnedHero = {
      uid: "h_test",
      templateId: heroTpl.id,
      level: cfg.level,
      xp: 0,
      heroSkillPoints: 0,
      skillLevels: [3, 3, 3],
      equipment: {},
      equipmentInvUid: {},
    }

    for (let i = 0; i < 40; i++) {
      const rolled = rollEquipmentInstance(item)
      const inv: InventoryItem = {
        uid: `inv_${i}`,
        itemId: item.id,
        quantity: 1,
        ...rolled,
      }
      const heroScore = scoreItemForHero(baseHero, heroTpl, [inv], cfg.slot, item.id, inv.uid)
      prices.push(rolled.rolledPrice!)
      scores.push(heroScore)
    }

    const r = pearsonR(prices, scores)
    assert.ok(r > 0.85, `Expected strong positive correlation (r > 0.85) for ${cfg.itemId} at Lv.${cfg.level}, got r=${r.toFixed(3)}`)
  }
})

test("computeHeroStats and ownedToUnit apply per-instance rolledStats, rolledStatMult, and innate identically", () => {
  const heroTpl = HEROES_BY_ID["h_borin"]
  const weapon = ITEMS_BY_ID["w_shortsword"]
  assert.ok(heroTpl && weapon)

  const invHigh: InventoryItem = {
    uid: "inv_high",
    itemId: weapon.id,
    quantity: 1,
    rolledStats: { atk: 12, crit: 5, critDmg: 10 },
    rolledStatMult: { atk: 0.1 },
    rolledPrice: computeEquipmentPrice(weapon, { atk: 12, crit: 5, critDmg: 10 }, { atk: 0.1 }),
    innate: { stat: "atk", value: 15, label: "ATK", isPct: false },
  }
  const invLow: InventoryItem = {
    uid: "inv_low",
    itemId: weapon.id,
    quantity: 1,
    rolledStats: { atk: 8, crit: 3, critDmg: 6 },
    rolledStatMult: { atk: 0.06 },
    rolledPrice: computeEquipmentPrice(weapon, { atk: 8, crit: 3, critDmg: 6 }, { atk: 0.06 }),
  }
  const invLegacy: InventoryItem = {
    uid: "inv_legacy",
    itemId: weapon.id,
    quantity: 1,
  }

  const ownedHigh: OwnedHero = {
    uid: "u_1",
    templateId: heroTpl.id,
    level: 10,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [1, 1, 1],
    equipment: { weapon: weapon.id },
    equipmentInvUid: { weapon: invHigh.uid },
  }
  const ownedLow: OwnedHero = {
    ...ownedHigh,
    equipmentInvUid: { weapon: invLow.uid },
  }
  const ownedLegacy: OwnedHero = {
    ...ownedHigh,
    equipmentInvUid: { weapon: invLegacy.uid },
  }

  const inventory = [invHigh, invLow, invLegacy]
  const statsHigh = computeHeroStats(ownedHigh, heroTpl, inventory)
  const statsLow = computeHeroStats(ownedLow, heroTpl, inventory)
  const statsLegacy = computeHeroStats(ownedLegacy, heroTpl, inventory)

  assert.ok(statsHigh.atk > statsLegacy.atk && statsLegacy.atk > statsLow.atk)
  assert.ok(statsHigh.crit > statsLegacy.crit && statsLegacy.crit > statsLow.crit)

  // Combat unit stats must match computeHeroStats 1:1 (with empty player bonuses & no synergy/progression)
  const unitHigh = ownedToUnit(ownedHigh, "player", {}, undefined, inventory)
  const unitLow = ownedToUnit(ownedLow, "player", {}, undefined, inventory)
  assert.equal(unitHigh.stats.atk, statsHigh.atk)
  assert.equal(unitHigh.stats.crit, statsHigh.crit)
  assert.equal(unitLow.stats.atk, statsLow.atk)

  // Legacy unrolled item falls back cleanly to template stats and basePrice
  const effLegacy = getEffectiveItemStats(weapon, invLegacy)
  assert.deepEqual(effLegacy.stats, weapon.stats)
  assert.deepEqual(effLegacy.statMult, weapon.statMult)
  assert.equal(getItemInstancePrice(weapon, invLegacy), weapon.basePrice)
  assert.equal(getItemSellPrice(weapon, invLegacy), Math.round(weapon.basePrice * 0.4))

  // Suppressed/unowned edge check: stats object keys remain valid finite numbers
  for (const key of Object.keys(statsHigh) as Array<keyof Stats>) {
    assert.ok(Number.isFinite(statsHigh[key]))
  }
})
