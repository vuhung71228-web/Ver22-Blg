import test from "node:test"
import assert from "node:assert/strict"
import { HEROES, HEROES_BY_ID } from "./data/heroes"
import { ITEMS, ITEMS_BY_ID, pickRandomShopItems, SHOP_STOCK_COUNT } from "./data/items"
import { DIG_RATES, HERO_GACHA_RATES, RARITY_ORDER } from "./data/rarity"
import { SKILL_TREE, computeSkillTreePassives } from "./data/skill-tree"
import { buildCombatState, computeEnemyTeamPower, computeHeroStats, computeSynergies, generateEnemyTeam, performSkill, syncUnitDeaths, xpToNextLevel } from "./engine/combat"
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
import type { GameState, OwnedHero } from "./types"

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

test("Equipment stats apply at full 100% effectiveness without suppression", () => {
  const mythicWeapon = ITEMS.find((i) => i.kind === "equip" && i.slot === "weapon" && i.rarity === "mythic" && (i.stats?.crit || i.stats?.atk || i.stats?.spd))
  assert.ok(mythicWeapon, "Expected a mythic weapon with flat stats in ITEMS")
  assert.equal(resolveEquipmentSuppression(mythicWeapon!.rarity, "common"), 1)
  assert.equal(resolveEquipmentSuppression("primordial", "common"), 1)
  assert.equal(resolveEquipmentSuppression("rare", "rare"), 1)

  const ctxEarly = { clearedStage: 0, accountLevel: 1 }
  const celBare = makeHero(celestialTpl.id, { level: 1, skillLevels: [1, 1, 1] })
  const celArmed = makeHero(celestialTpl.id, { level: 1, skillLevels: [1, 1, 1], equipment: { weapon: mythicWeapon!.id } })

  const bareEarly = computeHeroStats(celBare, celestialTpl, undefined, ctxEarly)
  const armedEarly = computeHeroStats(celArmed, celestialTpl, undefined, ctxEarly)

  // Secondary flat stats (like crit/critDmg/spd/lifesteal) are unaffected by hero base scaling and receive 100% full roll
  for (const key of ["crit", "critDmg", "spd", "lifesteal"] as const) {
    const flatVal: number = mythicWeapon!.stats?.[key] ?? 0
    if (flatVal > 0) {
      assert.equal(
        armedEarly[key] - bareEarly[key],
        flatVal,
        `Expected unsuppressed ${key} bonus (${flatVal}), got ${armedEarly[key] - bareEarly[key]}`,
      )
    }
  }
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

test("Shop stock slots are trimmed and all equipment rarities are unlocked from stage 0", () => {
  assert.deepEqual(SHOP_STOCK_COUNT, { weapon: 4, armor: 4, trinket: 4, potion: 6 })
  assert.equal(getUnlockedShopMaxRarity(0), "primordial")
  assert.equal(getUnlockedShopMaxRarity(6), "primordial")
  assert.equal(getUnlockedShopMaxRarity(100), "primordial")

  for (let i = 0; i < 10; i++) {
    const stock0 = pickRandomShopItems("weapon", SHOP_STOCK_COUNT.weapon, 0)
    assert.equal(stock0.length, 4)
    for (const entry of stock0) {
      const item = ITEMS_BY_ID[entry.itemId]
      assert.ok(item)
      assert.equal(item.kind, "equip")
      assert.equal(item.slot, "weapon")
    }
  }

  const potion0 = pickRandomShopItems("potion", SHOP_STOCK_COUNT.potion, 0)
  assert.equal(potion0.length, 6)
  for (const entry of potion0) {
    const item = ITEMS_BY_ID[entry.itemId]
    assert.ok(item)
    assert.equal(item.kind, "potion")
  }
})

test("Equipment 9-tier gold pricing keeps steep gaps so stacking lower-tier items beats 1 higher-tier item", () => {
  const avgPrices: number[] = []
  for (const rarity of RARITY_ORDER) {
    const equips = ITEMS.filter((i) => i.kind === "equip" && i.rarity === rarity)
    assert.ok(equips.length > 0, `Missing equip items for ${rarity}`)
    const avg = equips.reduce((s, i) => s + i.basePrice, 0) / equips.length
    avgPrices.push(avg)
  }

  for (let i = 1; i < avgPrices.length; i++) {
    const ratio = avgPrices[i] / avgPrices[i - 1]
    assert.ok(
      ratio >= 2.5,
      `Expected price step ${RARITY_ORDER[i - 1]} -> ${RARITY_ORDER[i]} >= 2.5x, got ${ratio.toFixed(2)}x`,
    )
  }
  // Common -> Rare gap must be wide enough for multiple common purchases before upgrading
  assert.ok(avgPrices[1] / avgPrices[0] >= 5.0, `Expected Rare/Common price ratio >= 5.0x, got ${(avgPrices[1] / avgPrices[0]).toFixed(2)}x`)
})

test("300-stage enemy progression grows continuously without extreme 5-stage cliff spikes", () => {
  const sampleMeanPower = (stage: number, trials = 24) => {
    let total = 0
    for (let t = 0; t < trials; t++) {
      total += computeEnemyTeamPower(generateEnemyTeam(stage))
    }
    return total / trials
  }

  const p1 = sampleMeanPower(1)
  const p20 = sampleMeanPower(20)
  const p60 = sampleMeanPower(60)
  const p120 = sampleMeanPower(120)
  const p200 = sampleMeanPower(200)
  const p300 = sampleMeanPower(300)

  assert.ok(p20 > p1 * 1.5, `S20 (${p20.toFixed(0)}) should clearly exceed S1 (${p1.toFixed(0)})`)
  assert.ok(p60 > p20 * 1.5, `S60 (${p60.toFixed(0)}) should clearly exceed S20 (${p20.toFixed(0)})`)
  assert.ok(p120 > p60 * 1.4, `S120 (${p120.toFixed(0)}) should clearly exceed S60 (${p60.toFixed(0)})`)
  assert.ok(p200 > p120 * 1.4, `S200 (${p200.toFixed(0)}) should clearly exceed S120 (${p120.toFixed(0)})`)
  assert.ok(p300 > p200 * 1.3, `S300 (${p300.toFixed(0)}) should clearly exceed S200 (${p200.toFixed(0)})`)

  // Hero level cap supports full 300-stage campaign
  assert.equal(getHeroMaxLevel(200, 300), 300)
})

test("Stage scaling does not inflate enemy or reserve SPD at high stages", () => {
  const playerHero = makeHero(rareTpl.id, { level: 50, skillLevels: [3, 3, 3] })
  // Non-storm hero without gear or blessings so expected SPD equals hero base SPD
  const fixedEnemyTpl = HEROES.find((h) => !(h.origins ?? []).includes("storm") && h.role === "warrior")!
  const cachedEnemy = [makeHero(fixedEnemyTpl.id, { uid: "e_fixed_1", level: 270 })]
  const baseExpected = computeHeroStats(cachedEnemy[0], fixedEnemyTpl)

  const stubState = {
    gold: 0,
    gems: 0,
    blessingShards: 0,
    pactShards: 0,
    level: 200,
    xp: 0,
    statPoints: 0,
    skillPoints: 0,
    playerStats: { attackBonus: 0, defenseBonus: 0, hpBonus: 0, magicBonus: 0, speedBonus: 0, critBonus: 0 },
    skillTree: { nodes: {} },
    heroes: [playerHero],
    inventory: [],
    team: [playerHero.uid, null, null, null, null, null],
    teamRows: ["front", "front", "back", "back", "back", "back"],
    teamReserve: [null, null, null, null],
    teamReserveRows: ["front", "front", "back", "back"],
    highestStage: 300,
    currentStage: 300,
    clearedStage: 299,
    notifications: [],
    combat: null,
    cachedEnemyTeam: cachedEnemy,
    scoutedStage: 300,
    totalRolls: 0,
    totalDigs: 0,
    battlesWon: 0,
    raidBattlesUsed: 0,
    raidResetAtBattle: 5,
    towerState: null,
    towerRecord: 0,
    towerClaimedMilestones: [],
    questState: { active: [], completed: [], lastRefreshed: 0, killStreak: 0, noDeathStreak: 0, consecutiveWins: 0 },
    shopStock: {
      weapon: { items: [], refreshedAt: 0, dayNumber: 1 },
      armor: { items: [], refreshedAt: 0, dayNumber: 1 },
      trinket: { items: [], refreshedAt: 0, dayNumber: 1 },
      potion: { items: [], refreshedAt: 0, dayNumber: 1 },
    },
    activeEvents: [],
    daysSinceLastEvent: 0,
    currentDay: 1,
    dayStartedAt: Date.now(),
    luckBuff: null,
    autoSellRarities: [],
    gachaPity: { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 },
    battleHistory: [],
  } as unknown as GameState

  const cs = buildCombatState(stubState)
  const mainEnemy = cs.units.find((u) => u.side === "enemy")!
  // Core stats scale strongly (+415% at S300 * 1.65), while SPD remains unscaled by enemyPctBonus
  assert.ok(mainEnemy.stats.atk > baseExpected.atk * 4, "Enemy ATK must still scale with stage")
  assert.equal(mainEnemy.stats.spd, baseExpected.spd, "Main enemy SPD must not receive stage % bonus")

  // Verify generated Stage 300 enemies (main + reserve) also stay at realistic unscaled SPD
  const csGenerated = buildCombatState({ ...stubState, cachedEnemyTeam: null })
  const maxGeneratedSpd = Math.max(
    ...csGenerated.units.filter((u) => u.side === "enemy").map((u) => u.stats.spd),
    ...csGenerated.enemyReserveUnits.map((u) => u.stats.spd),
  )
  assert.ok(maxGeneratedSpd < 280, `Expected unscaled S300 enemy max SPD < 280, got ${maxGeneratedSpd}`)
})

test("Skill tree HP and enemy stage HP are preserved when Origin/Role synergies are active", () => {
  // Pick 2 warriors for player (activates Warrior synergy) and 2 warriors for enemy (activates Warrior synergy)
  const warriors = HEROES.filter((h) => h.role === "warrior")
  assert.ok(warriors.length >= 3, "Need at least 3 warrior templates")
  const p1 = makeHero(warriors[0].id, { uid: "p1", level: 100, skillLevels: [3, 3, 3] })
  const p2 = makeHero(warriors[1].id, { uid: "p2", level: 100, skillLevels: [3, 3, 3] })
  const pRes = makeHero(warriors[2].id, { uid: "p_res", level: 100, skillLevels: [3, 3, 3] })
  assert.ok(computeSynergies([warriors[0], warriors[1]]).length > 0, "Player warriors should trigger synergy")

  const e1 = makeHero(warriors[0].id, { uid: "e1", level: 270 })
  const e2 = makeHero(warriors[1].id, { uid: "e2", level: 270 })
  assert.ok(computeSynergies([warriors[0], warriors[1]]).length > 0, "Enemy warriors should trigger synergy")

  const fullNodes: Record<string, number> = {}
  for (const n of SKILL_TREE) fullNodes[n.id] = n.maxRank

  const baseStub = {
    gold: 0,
    gems: 0,
    blessingShards: 0,
    pactShards: 0,
    level: 200,
    xp: 0,
    statPoints: 0,
    skillPoints: 0,
    playerStats: { attackBonus: 0, defenseBonus: 0, hpBonus: 0, magicBonus: 0, speedBonus: 0, critBonus: 0 },
    skillTree: { nodes: {} },
    heroes: [p1, p2, pRes],
    inventory: [],
    team: [p1.uid, p2.uid, null, null, null, null],
    teamRows: ["front", "front", "back", "back", "back", "back"],
    teamReserve: [pRes.uid, null, null, null],
    teamReserveRows: ["front", "front", "back", "back"],
    highestStage: 300,
    currentStage: 300,
    clearedStage: 299,
    notifications: [],
    combat: null,
    cachedEnemyTeam: [e1, e2],
    scoutedStage: 300,
    totalRolls: 0,
    totalDigs: 0,
    battlesWon: 0,
    raidBattlesUsed: 0,
    raidResetAtBattle: 5,
    towerState: null,
    towerRecord: 0,
    towerClaimedMilestones: [],
    questState: { active: [], completed: [], lastRefreshed: 0, killStreak: 0, noDeathStreak: 0, consecutiveWins: 0 },
    shopStock: {
      weapon: { items: [], refreshedAt: 0, dayNumber: 1 },
      armor: { items: [], refreshedAt: 0, dayNumber: 1 },
      trinket: { items: [], refreshedAt: 0, dayNumber: 1 },
      potion: { items: [], refreshedAt: 0, dayNumber: 1 },
    },
    activeEvents: [],
    daysSinceLastEvent: 0,
    currentDay: 1,
    dayStartedAt: Date.now(),
    luckBuff: null,
    autoSellRarities: [],
    gachaPity: { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 },
    battleHistory: [],
  } as unknown as GameState

  const csNoTree = buildCombatState(baseStub)
  const csWithTree = buildCombatState({ ...baseStub, skillTree: { nodes: fullNodes } })

  const pNoTree = csNoTree.units.find((u) => u.side === "player")!
  const pWithTree = csWithTree.units.find((u) => u.side === "player")!
  const resNoTree = csNoTree.reserveUnits[0]!
  const resWithTree = csWithTree.reserveUnits[0]!

  // Max tree grants +513% HP (6.13x before synergy) -> with additive synergy still > 4.5x
  assert.ok(pWithTree.hpMax > pNoTree.hpMax * 4.5, `Expected Skill Tree HP with active synergy > 4.5x (${pWithTree.hpMax} vs ${pNoTree.hpMax})`)
  assert.equal(pWithTree.hpMax, pWithTree.stats.hp, "Player hpMax must stay synced with stats.hp")
  assert.ok(resWithTree.hpMax > resNoTree.hpMax * 4.5, `Expected reserve Skill Tree HP with active synergy > 4.5x (${resWithTree.hpMax} vs ${resNoTree.hpMax})`)

  // Stage 300 enemyPctBonus is +415% (5.15x) — verify enemy keeps stage HP even with active Warrior synergy
  const eUnit = csWithTree.units.find((u) => u.side === "enemy")!
  const eBase = computeHeroStats(e1, warriors[0])
  assert.ok(eUnit.hpMax > eBase.hp * 4.5, `Expected S300 enemy HP (${eUnit.hpMax}) to keep +415% stage scaling over base (${eBase.hp})`)
  assert.equal(eUnit.hpMax, eUnit.stats.hp, "Enemy hpMax must stay synced with stats.hp")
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

test("Skill tree main branches share 64-pt parity and stay within combat engine caps", () => {
  const mainBranches = [
    "berserker", "paladin", "elementalist", "chronomancer",
    "phantom", "druid", "warlock", "commander",
  ] as const

  for (const branch of mainBranches) {
    const nodes = SKILL_TREE.filter((n) => n.branch === branch)
    const totalPts = nodes.reduce((s, n) => s + n.maxRank * n.cost, 0)
    assert.equal(totalPts, 64, `Expected ${branch} to cost 64 pts, got ${totalPts}`)

    const rankMap: Record<string, number> = {}
    for (const n of nodes) rankMap[n.id] = n.maxRank
    const p = computeSkillTreePassives(rankMap)
    assert.ok(p.startEnergyBonus <= 100, `${branch} startEnergyBonus (${p.startEnergyBonus}) must not exceed ENERGY_MAX=100`)
    assert.ok(p.ultimateCdReduce <= 4, `${branch} ultimateCdReduce (${p.ultimateCdReduce}) must stay within cooldown limits`)
    assert.ok(p.evaBonus <= 60, `${branch} evaBonus (${p.evaBonus}) must leave room below 70% cap`)
    assert.ok(p.tankRetaliatePct <= 80, `${branch} tankRetaliatePct (${p.tankRetaliatePct}) must stay below 100%`)
    assert.ok(p.allyDeathAtkMax <= 6, `${branch} allyDeathAtkMax (${p.allyDeathAtkMax}) must not inflate stacks`)
  }

  // Full maxed tree caps check
  const allMax: Record<string, number> = {}
  for (const n of SKILL_TREE) allMax[n.id] = n.maxRank
  const fullP = computeSkillTreePassives(allMax)
  assert.ok(fullP.evaBonus < 70, `Max tree evaBonus (${fullP.evaBonus}) must remain < 70% cap`)
  assert.ok(fullP.tankRetaliatePct <= 100, `Max tree tankRetaliatePct (${fullP.tankRetaliatePct}) must be <= 100%`)
  assert.equal(fullP.allyDeathAtkMax, 6, "allyDeathAtkMax must stay capped at 6 stacks across nodes")
  assert.equal(fullP.ultimateCdReduce, 3, "ultimateCdReduce across tree must equal 3 turns")
})

test("Skill tree itemSynergyBonus, % allyDeathAtkBonus, and ultimateCdReduce are active in combat", () => {
  const equipWeapon = ITEMS.find((i) => i.kind === "equip" && i.slot === "weapon" && (i.stats?.atk ?? 0) > 0)!
  const mages = HEROES.filter((h) => h.role === "mage" && h.id !== rareTpl.id)
  const p1 = makeHero(rareTpl.id, { uid: "p_carry", level: 100, skillLevels: [4, 4, 4], equipment: { weapon: equipWeapon.id } })
  const p2 = makeHero(mages[0].id, { uid: "p_ally", level: 100, skillLevels: [4, 4, 4] })
  const enemy = makeHero(rareTpl.id, { uid: "e1", level: 100 })

  const bareHero = makeHero(rareTpl.id, { uid: "p_bare", level: 100, skillLevels: [4, 4, 4] })
  const bareStats = computeHeroStats(bareHero, rareTpl)
  const armedStatsNoSyn = computeHeroStats(p1, rareTpl, undefined, undefined, 0)
  const armedStatsWithSyn = computeHeroStats(p1, rareTpl, undefined, undefined, 0.20)
  const gearGainBase = armedStatsNoSyn.atk - bareStats.atk
  const gearGainBoosted = armedStatsWithSyn.atk - bareStats.atk
  assert.ok(gearGainBoosted > gearGainBase * 1.15, `Expected +20% itemSynergyBonus to boost gear ATK gain (${gearGainBoosted} vs ${gearGainBase})`)

  // Test % allyDeathAtkBonus and ultimateCdReduce in actual combat state
  const stubState = {
    gold: 0, gems: 0, blessingShards: 0, pactShards: 0, level: 150, xp: 0,
    statPoints: 0, skillPoints: 0,
    playerStats: { attackBonus: 0, defenseBonus: 0, hpBonus: 0, magicBonus: 0, speedBonus: 0, critBonus: 0 },
    skillTree: { nodes: { nexus: 1, ber_war_cry: 3, chr_rewind: 1, chr_timestop: 1 } }, // +3% ATK/allyDeath (max 6), -2 CD
    heroes: [p1, p2],
    inventory: [],
    team: [p1.uid, p2.uid, null, null, null, null],
    teamRows: ["front", "back", "back", "back", "back", "back"],
    teamReserve: [null, null, null, null],
    teamReserveRows: ["front", "front", "back", "back"],
    highestStage: 100, currentStage: 100, clearedStage: 99,
    notifications: [], combat: null, cachedEnemyTeam: [enemy], scoutedStage: 100,
    totalRolls: 0, totalDigs: 0, battlesWon: 0, raidBattlesUsed: 0, raidResetAtBattle: 5,
    towerState: null, towerRecord: 0, towerClaimedMilestones: [],
    questState: { active: [], completed: [], lastRefreshed: 0, killStreak: 0, noDeathStreak: 0, consecutiveWins: 0 },
    shopStock: {
      weapon: { items: [], refreshedAt: 0, dayNumber: 1 },
      armor: { items: [], refreshedAt: 0, dayNumber: 1 },
      trinket: { items: [], refreshedAt: 0, dayNumber: 1 },
      potion: { items: [], refreshedAt: 0, dayNumber: 1 },
    },
    activeEvents: [], daysSinceLastEvent: 0, currentDay: 1, dayStartedAt: Date.now(),
    luckBuff: null, autoSellRarities: [],
    gachaPity: { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 },
    battleHistory: [],
  } as unknown as GameState

  const cs = buildCombatState(stubState)
  const carry = cs.units.find((u) => u.side === "player" && u.templateId === rareTpl.id)!
  const ally = cs.units.find((u) => u.side === "player" && u.templateId === mages[0].id)!
  const tgt = cs.units.find((u) => u.side === "enemy")!
  const initAtk = carry.stats.atk

  // Simulate ally dying -> carry gains +3% of initial ATK (not tiny flat +20)
  ally.hp = 0
  syncUnitDeaths(cs, tgt)
  const atkDelta = carry.stats.atk - initAtk
  assert.ok(atkDelta >= Math.floor(initAtk * 0.025), `Expected % allyDeathAtkBonus gain ~3% of ${initAtk}, got +${atkDelta}`)

  // Simulate casting ultimate (cooldown > 2) -> ultimateCdReduce (2) reduces assigned cooldown by 2 (floored at 1)
  const ultIdx = 2
  const baseUltCd = carry.skills[ultIdx].cooldown
  carry.energy = carry.energyMax
  performSkill(cs, carry, ultIdx, tgt.uid)
  if (baseUltCd > 0) {
    assert.equal(carry.cooldowns[ultIdx], Math.max(1, baseUltCd - 2), `Expected ultimate CD reduced from ${baseUltCd} by 2`)
  }
})

