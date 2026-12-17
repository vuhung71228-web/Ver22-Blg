import { HEROES } from "@/lib/game/data/heroes"
import { ITEMS_BY_ID, SHOP_STOCK_COUNT, generateInnate, pickRandomShopItems } from "@/lib/game/data/items"
import { rollEquipmentInstance } from "@/lib/game/equip-roll"
import type { BattleRow, GameState, InventoryItem, OwnedHero } from "@/lib/game/types"

export const ULT_SHOWCASE_TEAM_IDS = [
  "h_yggdra",
  "h_aetherion",
  "h_morwen",
  "h_aurion",
  "h_calix",
  "h_mirage",
] as const

export const ULT_SHOWCASE_EXTRA_IDS = [
  "h_nemesis_plague",
  "h_ksan",
  "h_xara",
  "h_spectra",
  "h_typhon",
  "h_morgath",
] as const

export const ULT_SHOWCASE_HERO_IDS = HEROES.map(h => h.id)

export function createUltTestAccountState(): GameState {
  const now = Date.now()
  let seq = 1
  const nextUid = (prefix: string) => `${prefix}_test_${now}_${seq++}`

  const inventory: InventoryItem[] = [
    { uid: nextUid("inv"), itemId: "p_medium_mana", quantity: 99 },
    { uid: nextUid("inv"), itemId: "p_medium", quantity: 50 },
    { uid: nextUid("inv"), itemId: "p_rage", quantity: 30 },
    { uid: nextUid("inv"), itemId: "p_haste", quantity: 30 },
  ]

  const heroes: OwnedHero[] = HEROES.map((template, idx) => {
    const heroUid = nextUid("hero")
    // Give every hero a mana-regen trinket so Ultimates charge fast during testing
    const trinketId = idx % 2 === 0 ? "t_voidcrown" : "t_stormcrown"
    const trinketUid = nextUid("eq")
    const armorId = template.role === "tank" || template.role === "warrior" ? "a_mirrorplate" : "a_phantom_wrap"
    const armorUid = nextUid("eq")

    const trinketTpl = ITEMS_BY_ID[trinketId]
    if (trinketTpl) {
      inventory.push({ uid: trinketUid, itemId: trinketId, quantity: 1, ...rollEquipmentInstance(trinketTpl) })
    }
    const armorTpl = ITEMS_BY_ID[armorId]
    if (armorTpl) {
      inventory.push({ uid: armorUid, itemId: armorId, quantity: 1, ...rollEquipmentInstance(armorTpl) })
    }

    return {
      uid: heroUid,
      templateId: template.id,
      level: 25,
      xp: 0,
      heroSkillPoints: 2,
      skillLevels: [3, 3, 3],
      equipment: {
        ...(ITEMS_BY_ID[armorId] ? { armor: armorId } : {}),
        ...(ITEMS_BY_ID[trinketId] ? { trinket: trinketId } : {}),
      },
      equipmentInvUid: {
        ...(ITEMS_BY_ID[armorId] ? { armor: armorUid } : {}),
        ...(ITEMS_BY_ID[trinketId] ? { trinket: trinketUid } : {}),
      },
    }
  })

  const byTemplate = new Map(heroes.map(h => [h.templateId, h]))

  // Active 6-hero squad showcases the new Batch 3 Ulti sheets immediately
  const team = ULT_SHOWCASE_TEAM_IDS
    .map(id => byTemplate.get(id)?.uid)
    .filter((uid): uid is string => !!uid)
  const teamRows: BattleRow[] = ["front", "front", "front", "back", "back", "back"]

  // Reserve slots hold Batch 2 16-frame heroes ready to swap in immediately
  const teamReserve = ULT_SHOWCASE_EXTRA_IDS
    .slice(0, 4)
    .map(id => byTemplate.get(id)?.uid ?? null)
  const teamReserveRows: BattleRow[] = ["front", "front", "back", "back"]

  return {
    gold: 1_000_000,
    gems: 15_000,
    blessingShards: 500,
    pactShards: 500,
    level: 25,
    xp: 0,
    statPoints: 20,
    skillPoints: 15,
    playerStats: {
      attackBonus: 4,
      defenseBonus: 3,
      hpBonus: 4,
      magicBonus: 4,
      speedBonus: 4,
      critBonus: 3,
    },
    skillTree: { nodes: {} },
    heroes,
    inventory,
    team,
    teamRows,
    teamReserve,
    teamReserveRows,
    highestStage: 15,
    currentStage: 10,
    clearedStage: 9,
    notifications: [
      `Đã nạp Acc Test (Sở hữu toàn bộ ${HEROES.length} Tướng · 36 Ulti vẽ tay 16 khung hình)!`,
    ],
    combat: null,
    cachedEnemyTeam: null,
    scoutedStage: null,
    totalRolls: 0,
    totalDigs: 0,
    battlesWon: 25,
    raidBattlesUsed: 0,
    raidResetAtBattle: 15,
    towerState: null,
    towerRecord: 0,
    towerClaimedMilestones: [],
    questState: {
      active: [],
      completed: [],
      lastRefreshed: 0,
      killStreak: 0,
      noDeathStreak: 0,
      consecutiveWins: 0,
    },
    shopStock: {
      weapon: {
        items: pickRandomShopItems("weapon", SHOP_STOCK_COUNT.weapon).map(it => {
          const tpl = ITEMS_BY_ID[it.itemId]
          const innate = tpl ? generateInnate(tpl) : undefined
          return { ...it, ...(innate ? { innate } : {}), ...(tpl ? rollEquipmentInstance(tpl, innate) : {}) }
        }),
        refreshedAt: now,
        dayNumber: 1,
      },
      armor: {
        items: pickRandomShopItems("armor", SHOP_STOCK_COUNT.armor).map(it => {
          const tpl = ITEMS_BY_ID[it.itemId]
          const innate = tpl ? generateInnate(tpl) : undefined
          return { ...it, ...(innate ? { innate } : {}), ...(tpl ? rollEquipmentInstance(tpl, innate) : {}) }
        }),
        refreshedAt: now,
        dayNumber: 1,
      },
      trinket: {
        items: pickRandomShopItems("trinket", SHOP_STOCK_COUNT.trinket).map(it => {
          const tpl = ITEMS_BY_ID[it.itemId]
          const innate = tpl ? generateInnate(tpl) : undefined
          return { ...it, ...(innate ? { innate } : {}), ...(tpl ? rollEquipmentInstance(tpl, innate) : {}) }
        }),
        refreshedAt: now,
        dayNumber: 1,
      },
      potion: {
        items: pickRandomShopItems("potion", SHOP_STOCK_COUNT.potion),
        refreshedAt: now,
        dayNumber: 1,
      },
    },
    premiumShopStock: undefined,
    activeEvents: [],
    daysSinceLastEvent: 0,
    currentDay: 1,
    luckBuff: null,
    autoSellRarities: [],
    winStreak: 0,
    perfectStreak: 0,
    streakLastStage: -1,
    streakSameStageCount: 0,
    gachaPity: { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 },
    battleHistory: [],
  }
}
