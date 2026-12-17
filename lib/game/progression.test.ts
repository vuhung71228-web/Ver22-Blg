import test from "node:test"
import assert from "node:assert/strict"
import { HEROES, HEROES_BY_ID } from "./data/heroes"
import { ITEMS, ITEMS_BY_ID, pickRandomShopItems, SHOP_STOCK_COUNT } from "./data/items"
import { DIG_RATES, HERO_GACHA_RATES, rarityRank } from "./data/rarity"
import { computeHeroStats, xpToNextLevel } from "./engine/combat"
import {
  applyBannerGateToRates,
  getHeroMaxLevel,
  getTeamSlotUnlockStage,
  getUnlockedShopMaxRarity,
  getUnlockedSummonMaxRarity,
  getUnlockedTeamSlots,
  RARITY_TRAIN_GOLD_MULT,
  resolveEquipmentSuppression,
  resolveHeroProgressionSeal,
  ROLE_SECONDARY_BASE,
  SECONDARY_STAT_KEYS,
  SUMMON_COST_GEM,
  SUMMON_COST_GOLD,
} from "./progression"
import type { OwnedHero } from "./types"

function makeHero(templateId: string, overrides: Partial<OwnedHero> = {}): OwnedHero {
  return {
    uid: `test_${templateId}`,
    templateId,
    level: 1,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [1, 1, 1],
    equipment: {},
    equipmentInvUid: {},
    ...overrides,
  }
}

const rareTpl = HEROES.find((h) => h.rarity === "rare")!
const epicTpl = HEROES.find((h) => h.rarity === "epic")!
const legendaryTpl = HEROES.find((h) => h.rarity === "legendary")!
const mythicTpl = HEROES.find((h) => h.rarity === "mythic")!
const celestialTpl = HEROES.find((h) => h.rarity === "celestial")!

test("Lv.1 Celestial and Mythic heroes are sealed to Rare at Stage 0", () => {
  const earlyCtx = { clearedStage: 0, accountLevel: 1 }
  const cel = makeHero(celestialTpl.id, { level: 1 })
  const myth = makeHero(mythicTpl.id, { level: 1 })
  const rare = makeHero(rareTpl.id, { level: 1 })

  const celSeal = resolveHeroProgressionSeal(cel, "celestial", earlyCtx)
  const mythSeal = resolveHeroProgressionSeal(myth, "mythic", earlyCtx)
  const rareSeal = resolveHeroProgressionSeal(rare, "rare", earlyCtx)

  assert.equal(celSeal.isSealed, true)
  assert.equal(celSeal.effectiveRarity, "rare")
  assert.equal(mythSeal.isSealed, true)
  assert.equal(mythSeal.effectiveRarity, "rare")
  assert.equal(rareSeal.isSealed, false)
  assert.equal(rareSeal.effectiveRarity, "rare")

  const rareStats = computeHeroStats(rare, rareTpl, undefined, earlyCtx)
  const celSealedStats = computeHeroStats(cel, celestialTpl, undefined, earlyCtx)
  const celUnsealedStats = computeHeroStats(cel, celestialTpl)

  // Sealed Lv.1 Celestial matches Rare tier (1.25x / 3.25x ≈ 0.385 of unsealed) instead of full unsealed Celestial
  assert.ok(celSealedStats.hp < celUnsealedStats.hp * 0.45, `Expected sealed HP (${celSealedStats.hp}) < 45% of unsealed (${celUnsealedStats.hp})`)
  assert.ok(celSealedStats.hp <= rareStats.hp * 1.6, `Expected sealed Celestial HP (${celSealedStats.hp}) near Rare (${rareStats.hp})`)
  assert.ok(celSealedStats.spd <= 140, `Expected sealed SPD (${celSealedStats.spd}) restrained`)
})

test("Hero progression seal unlocks step-by-step across campaign milestones", () => {
  const cel = makeHero(celestialTpl.id, { level: 1, skillLevels: [1, 1, 1] })

  // Epic milestone: stage 8, acc 5, hero 8, skillSum 3
  assert.equal(
    resolveHeroProgressionSeal({ ...cel, level: 8 }, "celestial", { clearedStage: 8, accountLevel: 5 }).effectiveRarity,
    "epic",
  )

  // Legendary milestone: stage 20, acc 12, hero 20, skillSum 6
  assert.equal(
    resolveHeroProgressionSeal({ ...cel, level: 20, skillLevels: [2, 2, 2] }, "celestial", { clearedStage: 20, accountLevel: 12 }).effectiveRarity,
    "legendary",
  )

  // Mythic milestone: stage 40, acc 22, hero 35, skillSum 9
  assert.equal(
    resolveHeroProgressionSeal({ ...cel, level: 35, skillLevels: [3, 3, 3] }, "celestial", { clearedStage: 40, accountLevel: 22 }).effectiveRarity,
    "mythic",
  )

  // Missing skill investment blocks full Celestial unseal even at stage 65
  const underSkilled = resolveHeroProgressionSeal(
    { ...cel, level: 55, skillLevels: [3, 3, 3] },
    "celestial",
    { clearedStage: 65, accountLevel: 35 },
  )
  assert.equal(underSkilled.effectiveRarity, "mythic")
  assert.equal(underSkilled.isSealed, true)

  // Full Celestial unseal when all 4 pillars meet milestone
  const fullUnsealed = resolveHeroProgressionSeal(
    { ...cel, level: 55, skillLevels: [4, 4, 4] },
    "celestial",
    { clearedStage: 65, accountLevel: 35 },
  )
  assert.equal(fullUnsealed.effectiveRarity, "celestial")
  assert.equal(fullUnsealed.isSealed, false)
})

test("Omitting progression context leaves enemies and uncontextualized lookups unsealed", () => {
  const cel = makeHero(celestialTpl.id, { level: 25 })
  const seal = resolveHeroProgressionSeal(cel, "celestial")
  assert.equal(seal.isSealed, false)
  assert.equal(seal.effectiveRarity, "celestial")
})

test("Level caps, rarity XP requirements, and training gold costs scale with progression", () => {
  assert.equal(getHeroMaxLevel(1, 0), 10)
  assert.ok(getHeroMaxLevel(12, 20) >= 60)

  assert.ok(xpToNextLevel(10, "celestial") > xpToNextLevel(10, "common") * 2)
  assert.ok(RARITY_TRAIN_GOLD_MULT.celestial >= 4)
  assert.ok(RARITY_TRAIN_GOLD_MULT.legendary > RARITY_TRAIN_GOLD_MULT.epic)
})

test("Astral Gate blocks Mythic/Celestial before stages 10 and 25 while preserving rate sum", () => {
  assert.equal(getUnlockedSummonMaxRarity(0), "legendary")
  assert.equal(getUnlockedSummonMaxRarity(9), "legendary")
  assert.equal(getUnlockedSummonMaxRarity(10), "mythic")
  assert.equal(getUnlockedSummonMaxRarity(24), "mythic")
  assert.equal(getUnlockedSummonMaxRarity(25), "primordial")

  const stage0Rates = applyBannerGateToRates(HERO_GACHA_RATES, getUnlockedSummonMaxRarity(0))
  assert.equal(stage0Rates.mythic, 0)
  assert.equal(stage0Rates.celestial, 0)
  assert.ok(stage0Rates.epic > HERO_GACHA_RATES.epic)
  const sumHero = Object.values(stage0Rates).reduce((a, b) => a + b, 0)
  assert.ok(Math.abs(sumHero - Object.values(HERO_GACHA_RATES).reduce((a, b) => a + b, 0)) < 1e-9)

  const stage0Dig = applyBannerGateToRates(DIG_RATES, getUnlockedSummonMaxRarity(0))
  assert.equal(stage0Dig.mythic, 0)
  assert.equal(stage0Dig.celestial, 0)
  assert.equal(stage0Dig.primordial, 0)
  const sumDig = Object.values(stage0Dig).reduce((a, b) => a + b, 0)
  assert.ok(Math.abs(sumDig - Object.values(DIG_RATES).reduce((a, b) => a + b, 0)) < 1e-9)
})

test("Over-tier equipment stats are suppressed when hero effective rarity is lower", () => {
  const celWeapon = ITEMS.find((i) => i.kind === "equip" && i.slot === "weapon" && rarityRank(i.rarity) >= rarityRank("mythic"))
  assert.ok(celWeapon, "Expected a mythic+ weapon in ITEMS")
  assert.ok(resolveEquipmentSuppression(celWeapon!.rarity, "rare") < 0.5)
  assert.equal(resolveEquipmentSuppression("rare", "rare"), 1)

  const ctxEarly = { clearedStage: 0, accountLevel: 1 }
  const ctxLate = { clearedStage: 70, accountLevel: 40 }
  const celBare = makeHero(celestialTpl.id, { level: 50, skillLevels: [4, 4, 4] })
  const celArmed = makeHero(celestialTpl.id, { level: 50, skillLevels: [4, 4, 4], equipment: { weapon: celWeapon!.id } })

  const bareEarly = computeHeroStats(celBare, celestialTpl, undefined, ctxEarly)
  const armedEarly = computeHeroStats(celArmed, celestialTpl, undefined, ctxEarly)
  const bareLate = computeHeroStats(celBare, celestialTpl, undefined, ctxLate)
  const armedLate = computeHeroStats(celArmed, celestialTpl, undefined, ctxLate)

  const gainEarly = (armedEarly.atk - bareEarly.atk) + (armedEarly.mag - bareEarly.mag) + (armedEarly.hp - bareEarly.hp)
  const gainLate = (armedLate.atk - bareLate.atk) + (armedLate.mag - bareLate.mag) + (armedLate.hp - bareLate.hp)
  assert.ok(gainEarly < gainLate, `Expected early over-tier weapon gain (${gainEarly}) < late unsealed gain (${gainLate})`)
})

test("Team slots unlock progressively across campaign milestones", () => {
  assert.equal(getUnlockedTeamSlots(0), 3)
  assert.equal(getUnlockedTeamSlots(2), 3)
  assert.equal(getUnlockedTeamSlots(3), 4)
  assert.equal(getUnlockedTeamSlots(5), 4)
  assert.equal(getUnlockedTeamSlots(6), 5)
  assert.equal(getUnlockedTeamSlots(14), 5)
  assert.equal(getUnlockedTeamSlots(15), 6)
  assert.equal(getTeamSlotUnlockStage(3), 3)
  assert.equal(getTeamSlotUnlockStage(4), 6)
  assert.equal(getTeamSlotUnlockStage(5), 15)
})

test("Shop stock slots are trimmed and normal shop rarity respects stage gate", () => {
  assert.deepEqual(SHOP_STOCK_COUNT, { weapon: 4, armor: 4, trinket: 4, potion: 6 })
  assert.equal(getUnlockedShopMaxRarity(0), "rare")
  assert.equal(getUnlockedShopMaxRarity(6), "epic")
  assert.equal(getUnlockedShopMaxRarity(18), "legendary")
  assert.equal(getUnlockedShopMaxRarity(35), "mythic")
  assert.equal(getUnlockedShopMaxRarity(55), "primordial")

  for (let i = 0; i < 10; i++) {
    const stock0 = pickRandomShopItems("weapon", SHOP_STOCK_COUNT.weapon, 0)
    assert.equal(stock0.length, 4)
    for (const entry of stock0) {
      const item = ITEMS_BY_ID[entry.itemId]
      assert.ok(item)
      assert.ok(rarityRank(item.rarity) <= rarityRank("rare"), `Unexpected rarity ${item.rarity} at stage 0`)
    }
  }

  const potion0 = pickRandomShopItems("potion", SHOP_STOCK_COUNT.potion, 0)
  assert.equal(potion0.length, 6)
  for (const entry of potion0) {
    const item = ITEMS_BY_ID[entry.itemId]
    assert.ok(item)
    assert.ok(rarityRank(item.rarity) <= rarityRank("rare"), `Unexpected potion rarity ${item.rarity} at stage 0`)
  }
})

test("Summon costs reflect anti-snowball early tuning", () => {
  assert.deepEqual(SUMMON_COST_GEM, { single: 50, ten: 450 })
  assert.deepEqual(SUMMON_COST_GOLD, { single: 1000, ten: 9000 })
})

test("Base secondary stats depend strictly on role rather than hero rarity", () => {
  for (const h of HEROES) {
    const expected = ROLE_SECONDARY_BASE[h.role]
    for (const k of SECONDARY_STAT_KEYS) {
      assert.equal(
        h.baseStats[k],
        expected[k],
        `Hero ${h.id} (${h.rarity} ${h.role}) expected baseStats.${k}=${expected[k]}, got ${h.baseStats[k]}`,
      )
    }
  }

  // Exact clean role baselines
  assert.deepEqual(ROLE_SECONDARY_BASE.tank,     { spd: 80,  crit: 0,  critDmg: 150, acc: 100, eva: 0, lifesteal: 0 })
  assert.deepEqual(ROLE_SECONDARY_BASE.support,  { spd: 80,  crit: 0,  critDmg: 150, acc: 100, eva: 0, lifesteal: 0 })
  assert.deepEqual(ROLE_SECONDARY_BASE.mage,     { spd: 90,  crit: 0,  critDmg: 150, acc: 100, eva: 0, lifesteal: 0 })
  assert.deepEqual(ROLE_SECONDARY_BASE.warrior,  { spd: 100, crit: 0,  critDmg: 150, acc: 100, eva: 0, lifesteal: 0 })
  assert.deepEqual(ROLE_SECONDARY_BASE.marksman, { spd: 110, crit: 10, critDmg: 150, acc: 100, eva: 0, lifesteal: 0 })
  assert.deepEqual(ROLE_SECONDARY_BASE.assassin, { spd: 120, crit: 5,  critDmg: 200, acc: 100, eva: 0, lifesteal: 0 })

  // Roles remain ordered on speed: tank = support < mage < warrior < marksman < assassin
  assert.equal(ROLE_SECONDARY_BASE.tank.spd, ROLE_SECONDARY_BASE.support.spd)
  assert.ok(ROLE_SECONDARY_BASE.mage.spd > ROLE_SECONDARY_BASE.support.spd)
  assert.ok(ROLE_SECONDARY_BASE.warrior.spd > ROLE_SECONDARY_BASE.mage.spd)
  assert.ok(ROLE_SECONDARY_BASE.marksman.spd > ROLE_SECONDARY_BASE.warrior.spd)
  assert.ok(ROLE_SECONDARY_BASE.assassin.spd > ROLE_SECONDARY_BASE.marksman.spd)

  // Crit specializations: marksman 10%, assassin 5% (200% critDmg), others 0% (150% critDmg)
  assert.ok(ROLE_SECONDARY_BASE.marksman.crit > ROLE_SECONDARY_BASE.assassin.crit)
  assert.ok(ROLE_SECONDARY_BASE.assassin.crit > ROLE_SECONDARY_BASE.tank.crit)
  assert.ok(ROLE_SECONDARY_BASE.assassin.critDmg > ROLE_SECONDARY_BASE.marksman.critDmg)

  // Higher-rarity heroes still dominate core offensive/defensive stats, while sealed assassins keep assassin spd
  const zara = computeHeroStats(makeHero("h_zara", { level: 1 }), HEROES_BY_ID.h_zara)
  const morwenEarly = computeHeroStats(
    makeHero("h_morwen", { level: 1 }),
    HEROES_BY_ID.h_morwen,
    undefined,
    { clearedStage: 0, accountLevel: 1 },
  )
  const morwenLate = computeHeroStats(makeHero("h_morwen", { level: 50, skillLevels: [4, 4, 4] }), HEROES_BY_ID.h_morwen)
  assert.equal(morwenEarly.spd, ROLE_SECONDARY_BASE.assassin.spd)
  assert.equal(morwenLate.spd, ROLE_SECONDARY_BASE.assassin.spd)
  assert.equal(morwenLate.crit, ROLE_SECONDARY_BASE.assassin.crit)
  assert.equal(morwenLate.critDmg, ROLE_SECONDARY_BASE.assassin.critDmg)
  assert.equal(morwenLate.acc, 100)
  assert.equal(morwenLate.lifesteal, 20) // only from Morwen's eternalDarkness passive
  assert.ok(morwenLate.atk > zara.atk * 5, "Higher-rarity core ATK must remain far higher")

  // Passive specialty side stats remain active (Mirage eva/spd, Capitão ghost eva)
  const mirage = computeHeroStats(makeHero("h_mirage", { level: 50, skillLevels: [4, 4, 4] }), HEROES_BY_ID.h_mirage)
  assert.equal(mirage.eva, 45)
  assert.equal(mirage.spd, Math.round(ROLE_SECONDARY_BASE.assassin.spd * 1.35))
  assert.equal(mirage.crit, ROLE_SECONDARY_BASE.assassin.crit)
  assert.equal(mirage.critDmg, ROLE_SECONDARY_BASE.assassin.critDmg)

  const ghostCap = computeHeroStats(makeHero("h_ghostcaptain", { level: 20 }), HEROES_BY_ID.h_ghostcaptain)
  assert.equal(ghostCap.eva, 18)
})

test("MOBA-style level growth preserves role identity and controls rarity power gap", () => {
  const powerOf = (s: ReturnType<typeof computeHeroStats>) =>
    s.hp / 10 + (s.atk + s.mag) * 1.8 + (s.def + s.res) * 1.4

  // 1. Controlled rarity power gap at Lv.40 (no gear): Celestial must stay <= 4.0x Common (was ~44x)
  const commonLv40 = HEROES.filter((h) => h.rarity === "common").map((h) => powerOf(computeHeroStats(makeHero(h.id, { level: 40 }), h)))
  const celLv40 = HEROES.filter((h) => h.rarity === "celestial").map((h) => powerOf(computeHeroStats(makeHero(h.id, { level: 40 }), h)))
  const avgCommon = commonLv40.reduce((a, b) => a + b, 0) / commonLv40.length
  const avgCel = celLv40.reduce((a, b) => a + b, 0) / celLv40.length
  const gap = avgCel / avgCommon
  assert.ok(gap >= 2.5 && gap <= 4.0, `Expected Celestial/Common power ratio in [2.5, 4.0], got ${gap.toFixed(2)}`)

  // 2. Role identity preserved from Lv.1 -> Lv.100
  const avgRatioByRole = (role: string, key: "hp" | "atk" | "mag" | "def") => {
    const hs = HEROES.filter((h) => h.role === role)
    const vals = hs
      .map((h) => {
        const s1 = computeHeroStats(makeHero(h.id, { level: 1 }), h)[key]
        const s100 = computeHeroStats(makeHero(h.id, { level: 100 }), h)[key]
        return s1 > 0 ? s100 / s1 : null
      })
      .filter((v): v is number => v !== null)
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }

  // Tank must grow HP and DEF faster than ATK (no more Tank ATK exceeding HP/DEF!)
  assert.ok(avgRatioByRole("tank", "hp") > avgRatioByRole("tank", "atk"))
  assert.ok(avgRatioByRole("tank", "def") > avgRatioByRole("tank", "atk"))
  assert.ok(avgRatioByRole("tank", "atk") < avgRatioByRole("tank", "hp") * 0.6)

  // Damage carries grow offense faster than HP
  assert.ok(avgRatioByRole("assassin", "atk") > avgRatioByRole("assassin", "hp"))
  assert.ok(avgRatioByRole("marksman", "atk") > avgRatioByRole("marksman", "hp"))
  assert.ok(avgRatioByRole("mage", "mag") > avgRatioByRole("mage", "hp"))

  // 3. Uniform rarity growth (no rarity double-dipping on level-up)
  const hpGrowthByRarity = (["common", "rare", "epic", "legendary", "mythic", "celestial"] as const).map((rarity) => {
    const hs = HEROES.filter((h) => h.rarity === rarity)
    return hs.reduce((s, h) => {
      const s1 = computeHeroStats(makeHero(h.id, { level: 1 }), h).hp
      const s100 = computeHeroStats(makeHero(h.id, { level: 100 }), h).hp
      return s + s100 / s1
    }, 0) / hs.length
  })
  const spread = Math.max(...hpGrowthByRarity) - Math.min(...hpGrowthByRarity)
  const avgHpGrowth = hpGrowthByRarity.reduce((a, b) => a + b, 0) / hpGrowthByRarity.length
  assert.ok(spread / avgHpGrowth < 0.15, `Expected uniform HP growth spread < 15% across rarities, got ${((spread / avgHpGrowth) * 100).toFixed(1)}%`)
})
