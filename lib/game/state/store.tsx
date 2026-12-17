"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  startTransition,
  useSyncExternalStore,
} from "react"
import { toast } from "sonner"

import {
  buildCombatState,
  buildPvpCombatState,
  advanceCombatTurn,
  canCastSkill,
  consumePotionInCombat,
  performBasicAttack,
  performSkill,
  aiChooseAction,
  resolvePlayerTarget,
  xpToNextLevel,
  playerXpToNextLevel,
  _uid as uid,
  computeHeroStats,
  generateEnemyTeam,
  performRowChange,
  performAIRowChange,
  stepTrainingDummyTurn,
} from "@/lib/game/engine/combat"
import {
  buildTrainingCombatState,
  clearTrainingUnitsInCombat,
  healPlayerTeamInCombat,
  resetDummyDamageInCombat,
  setTrainingHeroLevelInCombat,
  setTrainingPlayerSlotInCombat,
  spawnBotsInCombat,
  spawnDummyInCombat,
  toggleTrainingNoCooldownInCombat,
  toggleTrainingPlayerRowInCombat,
  type TrainingHeroSelection,
} from "@/lib/game/training"
import { HEROES_BY_ID, HEROES_BY_RARITY } from "@/lib/game/data/heroes"
import { ITEMS_BY_ID, pickRandomShopItems, pickPremiumShopItems, getPremiumTier, SHOP_STOCK_COUNT, generateInnate } from "@/lib/game/data/items"
import { PASSIVES, SKILLS, SKILL_EVOLUTION_MAP, SKILL_LEVEL_REQUIREMENTS, checkSkillUnlockCondition } from "@/lib/game/data/skills"
import { DIG_RATES, HERO_GACHA_RATES, HERO_GACHA_RATES_GOLD, RARITY_ORDER, RARITY_LABEL, rarityRank, rollRarity, applyLuckToRates } from "@/lib/game/data/rarity"
import { SKILL_TREE_BY_ID, canLearnNode, computePlayerStatsFromTree, computeSkillTreePassives } from "@/lib/game/data/skill-tree"
import { generateQuestBatch, generateQuestFill, checkObjectiveCompletion, MAX_ACTIVE_QUESTS } from "@/lib/game/data/quests"
import { scoreItemForHero } from "@/lib/game/equip-score"
import { getItemInstancePrice, getItemSellPrice, rollEquipmentInstance } from "@/lib/game/equip-roll"
import type { Quest, QuestState } from "@/lib/game/data/quests"
import {
  ALL_BY_ID as ALL_BLESSINGS_BY_ID,
  BLESSINGS, PACTS,
  rollShardsGems, rollShardsGold,
} from "@/lib/game/data/blessings"
import {
  applyBannerGateToRates,
  DAY_DURATION_MS,
  formatDayCountdown,
  getDayCycleProgress,
  getHeroMaxLevel,
  getTeamSlotUnlockStage,
  getUnlockedShopMaxRarity,
  getUnlockedSummonMaxRarity,
  getUnlockedTeamSlots,
  RARITY_TRAIN_GOLD_MULT,
  RARITY_XP_REQ_MULT,
  resolveHeroProgressionSeal,
  SHOP_GATE_STAGE,
  SUMMON_COST_GEM,
  SUMMON_COST_GOLD,
  SUMMON_GATE_STAGE,
} from "@/lib/game/progression"
import { createPvpSession, fetchPvpSession, pushPvpTurn, subscribePvpSession, type PvpSession } from "@/lib/game/services/pvp-session"
import type {
  BattleRow,
  BattleUnit,
  CombatState,
  EquipSlot,
  GameState,
  ItemTemplate,
  OwnedHero,
  PremiumShopStock,
  Rarity,
  GameEventId,
  ActiveEvent,
  TrainingBotConfig,
  TrainingDummyConfig,
  TrainingRoomConfig,
} from "@/lib/game/types"

export const MAX_HERO_ROSTER = 80

/**
 * Enforces MAX_HERO_ROSTER on loaded saves by removing only duplicate copies
 * starting from the lowest level, while ALWAYS keeping at least 1 original
 * per hero template and protecting heroes in the active team or reserve.
 */
function enforceHeroRosterCap(
  heroes: OwnedHero[],
  team: (string | null)[],
  teamReserve: (string | null)[],
  cap: number = MAX_HERO_ROSTER,
): OwnedHero[] {
  if (heroes.length <= cap) return heroes

  const protectedUids = new Set<string>()
  for (const u of team) if (u) protectedUids.add(u)
  for (const u of teamReserve) if (u) protectedUids.add(u)

  const byTemplate = new Map<string, OwnedHero[]>()
  for (const h of heroes) {
    const list = byTemplate.get(h.templateId)
    if (list) list.push(h)
    else byTemplate.set(h.templateId, [h])
  }

  const removableDupes: OwnedHero[] = []
  for (const list of byTemplate.values()) {
    if (list.length <= 1) continue
    // Best copy first: in team/reserve > higher level > higher xp > more gear
    const sorted = [...list].sort((a, b) => {
      const ap = protectedUids.has(a.uid) ? 1 : 0
      const bp = protectedUids.has(b.uid) ? 1 : 0
      if (ap !== bp) return bp - ap
      if ((a.level ?? 1) !== (b.level ?? 1)) return (b.level ?? 1) - (a.level ?? 1)
      if ((a.xp ?? 0) !== (b.xp ?? 0)) return (b.xp ?? 0) - (a.xp ?? 0)
      const ae = (a.equipment?.weapon ? 1 : 0) + (a.equipment?.armor ? 1 : 0) + (a.equipment?.trinket ? 1 : 0)
      const be = (b.equipment?.weapon ? 1 : 0) + (b.equipment?.armor ? 1 : 0) + (b.equipment?.trinket ? 1 : 0)
      return be - ae
    })
    // Always keep sorted[0] (the original/best copy); only non-protected duplicates can be pruned
    for (let i = 1; i < sorted.length; i++) {
      if (!protectedUids.has(sorted[i].uid)) {
        removableDupes.push(sorted[i])
      }
    }
  }

  // Sort removable duplicates: lowest level FIRST, then lowest xp, then least gear
  removableDupes.sort((a, b) => {
    if ((a.level ?? 1) !== (b.level ?? 1)) return (a.level ?? 1) - (b.level ?? 1)
    if ((a.xp ?? 0) !== (b.xp ?? 0)) return (a.xp ?? 0) - (b.xp ?? 0)
    const ae = (a.equipment?.weapon ? 1 : 0) + (a.equipment?.armor ? 1 : 0) + (a.equipment?.trinket ? 1 : 0)
    const be = (b.equipment?.weapon ? 1 : 0) + (b.equipment?.armor ? 1 : 0) + (b.equipment?.trinket ? 1 : 0)
    return ae - be
  })

  const excessCount = heroes.length - cap
  const toDelete = new Set<string>()
  for (let i = 0; i < removableDupes.length && toDelete.size < excessCount; i++) {
    toDelete.add(removableDupes[i].uid)
  }

  if (toDelete.size === 0) return heroes
  return heroes.filter((h) => !toDelete.has(h.uid))
}

// ============================================================
// Daily Event System
// ============================================================

export const GAME_EVENTS: Record<GameEventId, { name: string; description: string; icon: string; rarity: "uncommon" | "rare" | "epic" }> = {
  blood_moon: {
    name: "Đêm Trăng Máu",
    icon: "🩸🌕",
    rarity: "uncommon",
    description: "Toàn bộ kẻ địch hôm nay +25% ATK, DEF và HP.",
  },
  war_economy: {
    name: "VẬT GIÁ LEO THANG",
    icon: "💣📈",
    rarity: "uncommon",
    description: "Giá cửa hàng & triệu hồi +25%. Tiền phạt khi thua +25%.",
  },
  black_market: {
    name: "Chợ Đen Xuất Hiện",
    icon: "🕵️‍♂️🏪",
    rarity: "rare",
    description: "Hàng hóa cửa hàng giảm giá 15% hôm nay.",
  },
  golden_rain: {
    name: "Mưa Vàng",
    icon: "🌧️🪙",
    rarity: "uncommon",
    description: "Thưởng vàng từ mọi trận chiến +30% hôm nay.",
  },
  gem_surge: {
    name: "Bão Ngọc",
    icon: "💎⚡",
    rarity: "rare",
    description: "Thưởng đá quý từ mọi trận chiến +30% hôm nay.",
  },
  hero_blessing: {
    name: "Phúc Lành Anh Hùng",
    icon: "✨🦸",
    rarity: "uncommon",
    description: "XP anh hùng nhận được +30% hôm nay.",
  },
  ancient_curse: {
    name: "Lời Nguyền Cổ Đại",
    icon: "💀🔮",
    rarity: "epic",
    description: "Kẻ địch +20% ATK. Đội ta -10% DEF. Thưởng vàng khi thắng +15%.",
  },
  double_drop: {
    name: "Rơi Đôi",
    icon: "📦📦",
    rarity: "rare",
    description: "Vật phẩm drop từ chiến đấu x2 hôm nay.",
  },
  training_day: {
    name: "Ngày Huấn Luyện",
    icon: "🏋️⚔️",
    rarity: "uncommon",
    description: "Chi phí huấn luyện anh hùng giảm 50% hôm nay.",
  },
  celestial_gate: {
    name: "Cổng Thiên Giới Mở",
    icon: "🌌🚪",
    rarity: "epic",
    description: "Tỉ lệ ra Huyền Thoại và Thần Thoại khi triệu hồi +30% hôm nay.",
  },
  merchant_caravan: {
    name: "Đoàn Thương Nhân",
    icon: "🐪🛒",
    rarity: "rare",
    description: "Cửa hàng có thêm hàng hóa và giá giảm 10% hôm nay.",
  },
  cursed_moon: {
    name: "Trăng Nguyền",
    icon: "🌑😈",
    rarity: "uncommon",
    description: "Mỗi trận thua mất thêm 20% vàng. Cẩn thận!",
  },
  bounty_hunt: {
    name: "Săn Tiền Thưởng",
    icon: "🏹💰",
    rarity: "uncommon",
    description: "Mỗi trận thắng +25% vàng thưởng hôm nay.",
  },
  exp_festival: {
    name: "Lễ Hội Kinh Nghiệm",
    icon: "🎉📚",
    rarity: "rare",
    description: "Player XP nhận được +30% hôm nay.",
  },
  storm_of_chaos: {
    name: "Bão Hỗn Mang",
    icon: "🌀💥",
    rarity: "epic",
    description: "Kẻ địch mạnh hơn ngẫu nhiên 10–50%. Thưởng vàng & XP +50% nếu thắng.",
  },
}

// Weight: uncommon=40, rare=20, epic=8
const EVENT_WEIGHTS: Record<GameEventId, number> = {
  blood_moon: 40,
  war_economy: 40,
  golden_rain: 40,
  hero_blessing: 40,
  cursed_moon: 40,
  bounty_hunt: 40,
  training_day: 40,
  black_market: 20,
  gem_surge: 20,
  double_drop: 20,
  merchant_caravan: 20,
  exp_festival: 20,
  ancient_curse: 8,
  celestial_gate: 8,
  storm_of_chaos: 8,
}

// Roll events cho 1 ngày mới
// - 30% cơ bản để có ít nhất 1 event
// - Pity: nếu daysSinceLastEvent >= 4 thì đảm bảo có event, reset drought counter
// - Mỗi event sau có 30% tiếp tục (không trùng)
// - Khi có event: daysSinceLastEvent reset về 0; không có: +1
function rollDailyEvents(dayNumber: number, daysSinceLastEvent: number): ActiveEvent[] {
  const allEventIds = Object.keys(GAME_EVENTS) as GameEventId[]
  const available = [...allEventIds]
  const result: ActiveEvent[] = []

  // Pity: 4 ngày không có event → ngày thứ 5 guaranteed
  const guaranteed = daysSinceLastEvent >= 4
  if (!guaranteed && Math.random() > 0.30) return []

  while (available.length > 0) {
    if (result.length > 0 && Math.random() > 0.30) break

    const totalWeight = available.reduce((sum, id) => sum + EVENT_WEIGHTS[id], 0)
    let rand = Math.random() * totalWeight
    let chosen: GameEventId | null = null
    for (const id of available) {
      rand -= EVENT_WEIGHTS[id]
      if (rand <= 0) { chosen = id; break }
    }
    if (!chosen) chosen = available[available.length - 1]

    result.push({ eventId: chosen, dayRolled: dayNumber })
    available.splice(available.indexOf(chosen), 1)
  }

  return result
}

// Helper: kiểm tra event có active không
export function hasEvent(state: GameState, eventId: GameEventId): boolean {
  return (state.activeEvents ?? []).some(e => e.eventId === eventId)
}

// ── Win Streak & Perfect Streak Bonus ───────────────────────────────────
// Mỗi chuỗi thắng liên tiếp → nhân thưởng vàng tăng dần
// Perfect (thắng không mất quân) → thêm gem thưởng
//
// streak 1-2  → +0%   (chưa có bonus)
// streak 3-4  → +25%  gold  + toast
// streak 5-7  → +50%  gold  + 1 gem
// streak 8-11 → +80%  gold  + 2 gem
// streak 12+  → +120% gold  + 3 gem
// perfect x3+ → +1 gem thêm mỗi 3 streak
// ─────────────────────────────────────────────────────────────────────────
// Số lần được phép farm cùng tầng trước khi mất streak
export const STREAK_MAX_SAME_STAGE = 2

// Điều kiện tính streak: phải thắng tầng MỚI (chưa clear), thử thách thực sự
// Điều kiện phá streak:
//   1. THUA TRẬN → streak reset về 0
//   2. Tầng quá dễ (challengeRatio < 0.75) → reset về 0
//   3. Chơi lại tầng đã clear → reset về 0
//   4. Farm cùng tầng quá nhiều lần (> STREAK_MAX_SAME_STAGE) → reset về 0
//
// Mốc thưởng mới (khó hơn, phần thưởng cao hơn):
//   streak 1-4   → +0%   (đang khởi động)
//   streak 5-7   → +30%  gold
//   streak 8-11  → +60%  gold + 1 gem/trận
//   streak 12-17 → +100% gold + 2 gem/trận
//   streak 18+   → +160% gold + 3 gem/trận
//   perfect x5+ → +1 gem thêm mỗi 5 hoàn hảo

export function streakGoldMultiplier(streak: number): number {
  if (streak < 5)  return 1.00
  if (streak < 8)  return 1.30
  if (streak < 12) return 1.60
  if (streak < 18) return 2.00
  return 2.60
}

export function streakGemBonus(streak: number): number {
  if (streak < 8)  return 0
  if (streak < 12) return 1
  if (streak < 18) return 2
  return 3
}

export function streakLabel(streak: number): string {
  if (streak < 5)  return ""
  if (streak < 8)  return "🔥 Đang nóng"
  if (streak < 12) return "🔥🔥 Bùng cháy"
  if (streak < 18) return "🔥🔥🔥 Không thể cản"
  return "💀 Vô Đối"
}

export function perfectGemBonus(perfectStreak: number): number {
  if (perfectStreak < 5) return 0
  return Math.floor(perfectStreak / 5)
}

// Mô tả lý do streak bị phá — hiển thị trong toast/UI
export type StreakBreakReason =
  | "defeat"    // Thua trận
  | "too_easy"  // Tầng quá dễ so với đội hình
  | "replay"    // Chơi lại tầng đã clear
  | "farming"   // Farm cùng tầng quá nhiều lần

// Helper: price multiplier từ war_economy event
export function getEventPriceMultiplier(state: GameState): number {
  if (hasEvent(state, "black_market")) return 0.85   // -30% giá
  if (hasEvent(state, "merchant_caravan")) return 0.90 // -20% giá
  if (hasEvent(state, "war_economy")) return 1.25    // +25% giá
  return 1.0
}

// Helper: gold reward multiplier
export function getGoldRewardMultiplier(state: GameState): number {
  let mult = 1.0
  if (hasEvent(state, "golden_rain")) mult *= 1.3
  if (hasEvent(state, "bounty_hunt")) mult *= 1.25
  if (hasEvent(state, "storm_of_chaos")) mult *= 1.5
  if (hasEvent(state, "ancient_curse")) mult *= 1.15
  return mult
}

// Helper: gem reward multiplier
export function getGemRewardMultiplier(state: GameState): number {
  let mult = 1.0
  if (hasEvent(state, "gem_surge")) mult *= 1.3
  if (hasEvent(state, "storm_of_chaos")) mult *= 1.5
  return mult
}

// Helper: player XP multiplier
export function getPlayerXpMultiplier(state: GameState): number {
  let mult = 1.0
  if (hasEvent(state, "exp_festival")) mult *= 1.3
  if (hasEvent(state, "storm_of_chaos")) mult *= 1.5
  return mult
}

// Helper: hero XP multiplier
export function getHeroXpMultiplier(state: GameState): number {
  let mult = 1.0
  if (hasEvent(state, "hero_blessing")) mult *= 1.3
  return mult
}

// Helper: hero skill points earned for a given level (1 per 5 levels)
function heroSkillPointsForLevel(level: number): number {
  return Math.floor(level / 5)
}

// Helper: train cost multiplier
export function getTrainCostMultiplier(state: GameState): number {
  return hasEvent(state, "training_day") ? 0.5 : 1.0
}

// Helper: lose penalty multiplier (war_economy & cursed_moon)
export function getLosePenaltyMultiplier(state: GameState): number {
  let mult = 1.0
  if (hasEvent(state, "war_economy")) mult *= 1.25
  if (hasEvent(state, "cursed_moon")) mult *= 1.2
  return mult
}

// Helper: gacha luck multiplier (celestial_gate)
export function getGachaLuckMultiplier(state: GameState): number {
  return hasEvent(state, "celestial_gate") ? 1.3 : 1.0
}

// Helper: item drop multiplier (double_drop)
export function getItemDropMultiplier(state: GameState): number {
  return hasEvent(state, "double_drop") ? 2.0 : 1.0
}

// Helper: defeat penalty multiplier
export function getEventPenaltyMultiplier(state: GameState): number {
  return hasEvent(state, "war_economy") ? 1.25 : 1.0
}

// Helper: enemy stat multiplier từ blood_moon + ancient_curse (for UI display only)
// storm_of_chaos random roll is fixed at combat start in buildCombatState, not here
// FIX: previously had Math.random() here — called from multiple places each returning different values
export function getBloodMoonMultiplier(state: GameState): number {
  let mult = 1.0
  if (hasEvent(state, "blood_moon")) mult *= 1.25
  if (hasEvent(state, "ancient_curse")) mult *= 1.20
  if (hasEvent(state, "storm_of_chaos")) mult *= 1.3  // approximate display value (actual is 1.1–1.5 random)
  return mult
}

function rollShopStockItems(
  rawItems: { itemId: string; stock: number }[],
): import("@/lib/game/types").ShopStockItem[] {
  return rawItems.map((it) => {
    const tpl = ITEMS_BY_ID[it.itemId]
    if (!tpl || tpl.kind !== "equip") return it
    const innate = generateInnate(tpl)
    const rolled = rollEquipmentInstance(tpl, innate)
    return {
      ...it,
      ...(innate ? { innate } : {}),
      ...rolled,
    }
  })
}

function appendItemToInventory(
  inventory: GameState["inventory"],
  itemId: string,
  quantity = 1,
  overrides?: {
    innate?: import("@/lib/game/types").ItemInnate
    rolledStats?: Partial<import("@/lib/game/types").Stats>
    rolledStatMult?: Partial<Record<import("@/lib/game/types").StatKey, number>>
    rolledPrice?: number
  },
): GameState["inventory"] {
  const tpl = ITEMS_BY_ID[itemId]
  const qty = Math.max(1, quantity)
  if (tpl?.kind === "equip" || overrides?.innate || overrides?.rolledStats || overrides?.rolledStatMult) {
    const next = [...inventory]
    for (let i = 0; i < qty; i++) {
      const innate = overrides?.innate ?? (tpl?.kind === "equip" ? generateInnate(tpl) : undefined)
      const hasProvidedRoll = !!(overrides?.rolledStats || overrides?.rolledStatMult)
      const rolled =
        tpl?.kind === "equip"
          ? hasProvidedRoll
            ? {
                ...(overrides?.rolledStats ? { rolledStats: overrides.rolledStats } : {}),
                ...(overrides?.rolledStatMult ? { rolledStatMult: overrides.rolledStatMult } : {}),
                rolledPrice:
                  overrides?.rolledPrice ??
                  getItemInstancePrice(tpl, {
                    rolledStats: overrides?.rolledStats,
                    rolledStatMult: overrides?.rolledStatMult,
                    innate,
                  }),
              }
            : rollEquipmentInstance(tpl, innate)
          : {}
      next.push({
        uid: uid(),
        itemId,
        quantity: 1,
        ...(innate ? { innate } : {}),
        ...rolled,
      })
    }
    return next
  }
  const existing = inventory.find((i) => i.itemId === itemId && !i.innate)
  if (existing) {
    return inventory.map((i) =>
      i.uid === existing.uid ? { ...i, quantity: i.quantity + qty } : i,
    )
  }
  return [...inventory, { uid: uid(), itemId, quantity: qty }]
}

function createInitialState(): GameState {
  // Give player a starting hero (a Common warrior) + 5 minor potions + 200 gold + 30 gems
  const starter: OwnedHero = {
    uid: uid(),
    templateId: "h_borin",
    level: 1,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [1, 1, 1],
    equipment: {},
    equipmentInvUid: {},
  }
  const starterMage: OwnedHero = {
    uid: uid(),
    templateId: "h_mirelle",
    level: 1,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [1, 1, 1],
    equipment: {}, equipmentInvUid: {},
  }
  const starterTank: OwnedHero = {
    uid: uid(),
    templateId: "h_otto",
    level: 1,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [1, 1, 1],
    equipment: {}, equipmentInvUid: {},
  }
  return {
    gold: 150,
    gems: 15,
    blessingShards: 0,
    pactShards: 0,
    level: 1,
    xp: 0,
    statPoints: 0,
    skillPoints: 0,
    playerStats: {
      attackBonus: 0,
      defenseBonus: 0,
      hpBonus: 0,
      magicBonus: 0,
      speedBonus: 0,
      critBonus: 0,
    },
    skillTree: { nodes: {} },
    heroes: [starter, starterMage, starterTank],
    inventory: [
      { uid: uid(), itemId: "p_minor", quantity: 3 },
    ],
    team: [starter.uid, starterMage.uid, starterTank.uid, null, null, null],
    teamRows: ["front", "back", "front", "front", "back", "back"] as BattleRow[],
    teamReserve: [null, null, null, null],
    teamReserveRows: ["front", "front", "back", "back"] as BattleRow[],
    highestStage: 1,
    currentStage: 1,
    clearedStage: 0,
    notifications: [],
    combat: null,
    cachedEnemyTeam: null,
    scoutedStage: null,
    totalRolls: 0,
    totalDigs: 0,
    battlesWon: 0,
    raidBattlesUsed: 0,
    raidResetAtBattle: 5,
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
      weapon: { items: rollShopStockItems(pickRandomShopItems("weapon", SHOP_STOCK_COUNT.weapon, 0)), refreshedAt: Date.now(), dayNumber: 1 },
      armor: { items: rollShopStockItems(pickRandomShopItems("armor", SHOP_STOCK_COUNT.armor, 0)), refreshedAt: Date.now(), dayNumber: 1 },
      trinket: { items: rollShopStockItems(pickRandomShopItems("trinket", SHOP_STOCK_COUNT.trinket, 0)), refreshedAt: Date.now(), dayNumber: 1 },
      potion: { items: pickRandomShopItems("potion", SHOP_STOCK_COUNT.potion, 0).map(it => it), refreshedAt: Date.now(), dayNumber: 1 },
    },
    premiumShopStock: undefined,
    activeEvents: [],
    daysSinceLastEvent: 0,
    currentDay: 1,
    dayStartedAt: Date.now(),
    luckBuff: null,
    autoSellRarities: [],
    winStreak: 0,
    perfectStreak: 0,
    streakLastStage: -1,    // tầng cuối cùng được tính streak
    streakSameStageCount: 0, // số lần farm cùng tầng liên tiếp
    gachaPity: { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 },
    battleHistory: [],
  }
}

// ============================================================
// Actions
// ============================================================

type Action =
  | { type: "RESET" }
  | { type: "LOAD"; payload: GameState }
  // Currency / progress
  | { type: "ADD_GOLD"; amount: number }
  | { type: "ADD_GEMS"; amount: number }
  | { type: "ADD_PLAYER_XP"; amount: number }
  | { type: "SET_STAGE"; stage: number; fromVictory?: boolean; fromWatch?: boolean }
  // Team
  | { type: "SET_TEAM_SLOT"; slot: number; uid: string | null }
  | { type: "SET_TEAM_ROW"; slot: number; row: BattleRow }
  | { type: "SET_RESERVE_SLOT"; slot: number; uid: string | null }
  | { type: "SET_RESERVE_ROW"; slot: number; row: BattleRow }
  // Heroes
  | { type: "ADD_HERO"; templateId: string }
  | { type: "ADD_HEROES"; templateIds: string[] }
  | { type: "ADD_HERO_XP"; uid: string; amount: number }
  | { type: "TRAIN_HERO"; uid: string; mult: number }
  | { type: "SACRIFICE_HERO"; uid: string }
  | { type: "SACRIFICE_HERO_MULTI"; uids: string[] }
  | { type: "EQUIP_ITEM"; heroUid: string; slot: EquipSlot; itemId: string | null; invUid?: string | null }
  | { type: "ADD_SKILL_POINT_HERO"; uid: string; index: 0 | 1 | 2 }
  // Inventory
  | { type: "ADD_ITEM"; itemId: string; quantity?: number; innate?: import("@/lib/game/types").ItemInnate; rolledStats?: Partial<import("@/lib/game/types").Stats>; rolledStatMult?: Partial<Record<import("@/lib/game/types").StatKey, number>>; rolledPrice?: number }
  | { type: "REMOVE_ITEM"; uid: string; quantity?: number }
  | { type: "SELL_ITEM"; uid: string; quantity?: number }
  | { type: "SELL_ITEMS_BULK"; uids: string[] }
  | { type: "TOGGLE_ITEM_LOCK"; uid: string }
  | { type: "RESTOCK_SHOP"; kind: import("@/lib/game/types").ShopKind }
  | { type: "BUY_SHOP_ITEM"; kind: import("@/lib/game/types").ShopKind; itemIndex: number }
  | { type: "BUY_SHOP_ITEM_NO_GOLD"; kind: import("@/lib/game/types").ShopKind; itemIndex: number }
  | { type: "BUY_PREMIUM_SHOP_ITEM"; itemIndex: number }
  | { type: "RESTOCK_PREMIUM_SHOP" }
  // Skill tree
  | { type: "LEARN_NODE"; nodeId: string }
  // Combat
  | { type: "START_COMBAT" }
  | { type: "START_WATCH_COMBAT" }
  | { type: "START_TRAINING_COMBAT"; teamUids: (string | null)[]; teamRows: BattleRow[]; config: TrainingRoomConfig; spawnInitialBot?: boolean }
  | { type: "START_PVP_COMBAT"; opponentHeroes: OwnedHero[]; opponentStats: GameState["playerStats"]; initialCombat?: CombatState; isPlayer2?: boolean; hasSession?: boolean }
  | { type: "SCOUT_STAGE" }  // generate + cache enemy team for current stage
  | { type: "SET_WATCH_SPEED"; speed: 1 | 2 }
  | { type: "END_COMBAT" }
  | { type: "SET_COMBAT"; state: CombatState | null }
  // Stats
  | { type: "INC_STAT"; key: keyof GameState["playerStats"]; cost?: number; amount?: number }
  // Notifications
  | { type: "PUSH_NOTIFY"; text: string }
  | { type: "INC_DIG" }
  | { type: "INC_BATTLES_WON" }
  | { type: "SYNC_REALTIME_DAY"; now?: number }
  | { type: "INC_RAID_ATTEMPT" }
  // Quests
  | { type: "INIT_QUESTS" }
  | { type: "REFRESH_QUESTS" }
  | { type: "FILL_QUESTS" }
  | { type: "CLAIM_QUEST"; questId: string }
  | { type: "CLAIM_ALL_QUESTS" }
  | { type: "QUEST_ON_BATTLE_WIN"; killedRarities: import("@/lib/game/types").Rarity[]; hadDeaths: boolean; stage?: number }
  | { type: "QUEST_ON_RECRUIT"; count: number }
  | { type: "QUEST_ON_GOLD_EARNED"; amount: number }
  // Blessings & Pacts
  | { type: "ADD_BLESSING_SHARDS"; amount: number }
  | { type: "ADD_PACT_SHARDS"; amount: number }
  | { type: "ROLL_SHARDS_GEMS" }
  | { type: "ROLL_SHARDS_GOLD" }
  | { type: "EQUIP_BLESSING_PACT"; heroUid: string; blessingPactId: string }
  | { type: "UNEQUIP_BLESSING_PACT"; heroUid: string }
  | { type: "RESET_HERO_SKILLS"; uid: string }
  | { type: "EQUIP_HERO_SKILL"; uid: string; slot: 0 | 1 | 2; skillId: string }
  | { type: "RESET_PLAYER_STATS" }
  | { type: "UNLOCK_HERO_SKILL"; uid: string; skillId: string }
  // Tower
  | { type: "TOWER_START_RUN" }
  | { type: "TOWER_START_FLOOR_COMBAT" }
  | { type: "TOWER_HEAL_TEAM" }               // apply 30% heal to all living team members
  | { type: "TOWER_SWAP_HERO"; heroUid: string; slot: number }  // swap bench hero into team
  | { type: "TOWER_CONTINUE" }                // advance to next floor
  | { type: "TOWER_GIVE_UP" }                 // end run, save record
  | { type: "TOWER_SET_POST_VICTORY_STEP"; step: import("@/lib/game/types").TowerPostVictoryChoice }
  | { type: "TOWER_SET_PENDING_SWAP"; heroUid: string | null; slot: number | null }
  | { type: "QUEST_ON_TOWER_FLOOR_CLEAR"; floor: number }
  | { type: "QUEST_ON_RAID_PARTICIPATE" }
  // Batched reward action — applies all combat rewards in a single reducer call (no intermediate re-renders)
  | { type: "BATCH_COMBAT_REWARDS"; combat: CombatState; isTowerCombat: boolean; isWatchMode: boolean }
  // Defeat penalty — lose gold (can go negative), no cap
  | { type: "APPLY_DEFEAT_PENALTY"; goldLoss: number }
  // Battle history
  | { type: "SAVE_BATTLE_RECORD"; record: import("@/lib/game/types").BattleRecord }
  // Luck potions
  | { type: "USE_LUCK_POTION"; uid: string; tier: 1 | 2 | 3 }
  | { type: "SET_LUCK_BUFF_ROLLS"; rollsLeft: number }
  | { type: "SET_AUTO_SELL_RARITIES"; rarities: Rarity[] }
  | { type: "UPDATE_GACHA_PITY"; gem?: { gemSinceLegendary: number; gemSinceMythic: number }; gold?: { goldSinceEpic: number } }
  | {
      type: "SWAP_TEAM_SLOTS"
      fromArea: "main" | "reserve"
      fromSlot: number
      toArea: "main" | "reserve"
      toSlot: number
    }
  | {
      type: "SET_TEAM_FORMATION"
      team: (string | null)[]
      teamRows: BattleRow[]
      teamReserve?: (string | null)[]
      teamReserveRows?: BattleRow[]
    }

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "RESET":
      return createInitialState()
    case "LOAD": {
      const loaded = action.payload
      // Migrate old 5-slot teams to 6 slots
      const migratedTeam = [...(loaded.team ?? [null,null,null,null,null])]
      while (migratedTeam.length < 6) migratedTeam.push(null)
      // Migrate / generate teamRows
      const migratedRows: BattleRow[] = (loaded as any).teamRows
        ? [...(loaded as any).teamRows]
        : migratedTeam.map((uid) => {
            if (!uid) return "back" as BattleRow
            const owned = (loaded.heroes ?? []).find((h: OwnedHero) => h.uid === uid)
            if (!owned) return "back" as BattleRow
            const tpl = HEROES_BY_ID[owned.templateId]
            return (tpl?.range === "melee" ? "front" : "back") as BattleRow
          })
      while (migratedRows.length < 6) migratedRows.push("back")
      return {
        ...loaded,
        team: migratedTeam,
        teamRows: migratedRows,
        clearedStage: loaded.clearedStage ?? (loaded.highestStage > 1 ? loaded.highestStage - 1 : 0),
        blessingShards: loaded.blessingShards ?? 0,
        pactShards: loaded.pactShards ?? 0,
        towerState: loaded.towerState ?? null,
        towerRecord: loaded.towerRecord ?? 0,
        towerClaimedMilestones: loaded.towerClaimedMilestones ?? [],
        questState: loaded.questState ?? {
          active: [], completed: [], lastRefreshed: 0,
          killStreak: 0, noDeathStreak: 0, consecutiveWins: 0,
        },
        activeEvents: (loaded as any).activeEvents ?? [],
        daysSinceLastEvent: (loaded as any).daysSinceLastEvent ?? 0,
        currentDay: (loaded as any).currentDay ?? Math.floor(((loaded as any).battlesWon ?? 0) / 5) + 1,
        dayStartedAt:
          typeof (loaded as any).dayStartedAt === "number" && (loaded as any).dayStartedAt > 0
            ? (loaded as any).dayStartedAt
            : Date.now(),
        luckBuff: (loaded as any).luckBuff ?? null,
        autoSellRarities: (loaded as any).autoSellRarities ?? [],
        winStreak: (loaded as any).winStreak ?? 0,
        perfectStreak: (loaded as any).perfectStreak ?? 0,
        streakLastStage: (loaded as any).streakLastStage ?? -1,
        streakSameStageCount: (loaded as any).streakSameStageCount ?? 0,
        premiumShopStock: (loaded as any).premiumShopStock ?? undefined,
        teamReserve: (loaded as any).teamReserve ?? [null, null, null, null],
        teamReserveRows: (loaded as any).teamReserveRows ?? ["front", "front", "back", "back"],
        gachaPity: (loaded as any).gachaPity ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 },
        battleHistory: (loaded as any).battleHistory ?? [],
        // Migrate: ensure all heroes have heroSkillPoints based on their level,
        // and force-prune lowest-level duplicates down to MAX_HERO_ROSTER (keeping >= 1 original per hero)
        heroes: enforceHeroRosterCap(
          ((loaded as any).heroes ?? []).map((h: any) => ({
            ...h,
            heroSkillPoints: h.heroSkillPoints != null ? h.heroSkillPoints : Math.floor((h.level ?? 1) / 5),
          })),
          migratedTeam,
          (loaded as any).teamReserve ?? [null, null, null, null],
          MAX_HERO_ROSTER,
        ),
        // Migrate: expand stacked equip items into unique uid instances
        inventory: (() => {
          const raw: any[] = (loaded as any).inventory ?? []
          const out: any[] = []
          for (const entry of raw) {
            const tpl = ITEMS_BY_ID[entry.itemId]
            if (tpl?.kind === "equip" && entry.quantity > 1) {
              // Explode stacked equips into individual uid instances
              for (let i = 0; i < entry.quantity; i++) {
                out.push({ uid: entry.uid + "_" + i, itemId: entry.itemId, quantity: 1, ...(entry.innate ? { innate: entry.innate } : {}) })
              }
            } else {
              out.push(entry)
            }
          }
          return out
        })(),
      }
    }
    case "ADD_GOLD":
      return { ...state, gold: Math.max(0, state.gold + action.amount) }
    case "ADD_GEMS":
      return { ...state, gems: Math.max(0, state.gems + action.amount) }
    case "ADD_PLAYER_XP": {
      let xp = state.xp + action.amount
      let level = state.level
      let statPoints = state.statPoints
      let skillPoints = state.skillPoints
      while (xp >= playerXpToNextLevel(level)) {
        xp -= playerXpToNextLevel(level)
        level++
        statPoints += 3
        skillPoints += 1
      }
      // Auto-init premium shop when first reaching level 50
      let premiumShopStock = state.premiumShopStock
      if (!premiumShopStock) {
        const tier = getPremiumTier(level, state.towerRecord ?? 0)
        if (tier) {
          const rawItems = pickPremiumShopItems(tier, 4)
          premiumShopStock = {
            items: rollShopStockItems(rawItems),
            refreshedAt: Date.now(), dayNumber: 1,
          }
        }
      }
      return { ...state, xp, level, statPoints, skillPoints, premiumShopStock }
    }
    case "SET_STAGE": {
      const maxAllowed = (state.clearedStage ?? 0) + 1
      return {
        ...state,
        cachedEnemyTeam: null, // clear cache whenever stage changes so scout re-generates
        currentStage: Math.max(1, Math.min(action.fromVictory ? action.stage : maxAllowed, action.stage)),
        // highestStage: always tracks furthest stage reached
        highestStage: action.fromVictory
          ? Math.max(state.highestStage, action.stage)
          : state.highestStage,
        // clearedStage: only advances when player manually wins (not watch mode)
        clearedStage: (action.fromVictory && !action.fromWatch)
          ? Math.max(state.clearedStage ?? 0, action.stage - 1)
          : (state.clearedStage ?? 0),
      }
    }
    case "SET_TEAM_SLOT": {
      const unlockedSlots = getUnlockedTeamSlots(state.clearedStage ?? 0)
      if (action.slot < 0 || action.slot >= unlockedSlots) return state
      const team = [...state.team]
      while (team.length < 6) team.push(null)
      if (action.uid) {
        for (let i = 0; i < team.length; i++) if (team[i] === action.uid) team[i] = null
      }

      // Level gap check: no hero in team can differ more than 20 levels from any other
      const MAX_LEVEL_GAP = 20
      if (action.uid) {
        const newHero = state.heroes.find(h => h.uid === action.uid)
        if (newHero) {
          const newLevel = newHero.level
          // Remove any existing hero whose level differs more than 20 from the new hero
          for (let i = 0; i < team.length; i++) {
            if (i === action.slot) continue
            if (!team[i]) continue
            const existingHero = state.heroes.find(h => h.uid === team[i])
            if (existingHero && Math.abs(existingHero.level - newLevel) > MAX_LEVEL_GAP) {
              team[i] = null
            }
          }
        }
      }

      team[action.slot] = action.uid
      // Auto-assign row when placing hero
      const teamRows = [...(state.teamRows ?? ["front","back","front","front","back","back"])]
      while (teamRows.length < 6) teamRows.push("back")
      if (action.uid) {
        const owned = state.heroes.find(h => h.uid === action.uid)
        const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
        teamRows[action.slot] = tpl?.range === "melee" ? "front" : teamRows[action.slot]
      }
      return { ...state, team, teamRows }
    }
    case "SET_TEAM_ROW": {
      const teamRows = [...(state.teamRows ?? ["front","back","front","front","back","back"])]
      while (teamRows.length < 6) teamRows.push("back")
      // Melee bắt buộc ở hàng trước
      const heroUid = state.team[action.slot]
      if (heroUid) {
        const owned = state.heroes.find(h => h.uid === heroUid)
        const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
        if (tpl?.range === "melee" && action.row === "back") return state
      }
      teamRows[action.slot] = action.row
      return { ...state, teamRows }
    }
    case "SET_RESERVE_SLOT": {
      const teamReserve = [...(state.teamReserve ?? [null, null, null, null])]
      while (teamReserve.length < 4) teamReserve.push(null)
      // Remove from team or other reserve slot if already placed there
      if (action.uid) {
        for (let i = 0; i < teamReserve.length; i++) if (teamReserve[i] === action.uid) teamReserve[i] = null
      }
      teamReserve[action.slot] = action.uid
      // Auto-assign row: front reserve (0-1) = "front", back reserve (2-3) = "back"
      const teamReserveRows = [...(state.teamReserveRows ?? ["front", "front", "back", "back"])]
      while (teamReserveRows.length < 4) teamReserveRows.push(action.slot < 2 ? "front" : "back")
      if (action.uid) {
        const owned = state.heroes.find(h => h.uid === action.uid)
        const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
        // Melee: force front
        if (tpl?.range === "melee") teamReserveRows[action.slot] = "front"
      }
      return { ...state, teamReserve, teamReserveRows }
    }
    case "SET_RESERVE_ROW": {
      const teamReserveRows = [...(state.teamReserveRows ?? ["front", "front", "back", "back"])]
      while (teamReserveRows.length < 4) teamReserveRows.push("back")
      const heroUid = (state.teamReserve ?? [])[action.slot]
      if (heroUid) {
        const owned = state.heroes.find(h => h.uid === heroUid)
        const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
        if (tpl?.range === "melee" && action.row === "back") return state
      }
      teamReserveRows[action.slot] = action.row
      return { ...state, teamReserveRows }
    }
    case "SWAP_TEAM_SLOTS": {
      const unlockedSlots = getUnlockedTeamSlots(state.clearedStage ?? 0)
      if (action.fromArea === "main" && action.fromSlot >= unlockedSlots) return state
      if (action.toArea === "main" && action.toSlot >= unlockedSlots) return state
      if (action.fromArea === action.toArea && action.fromSlot === action.toSlot) return state

      const team = [...state.team]
      while (team.length < 6) team.push(null)
      const teamRows: BattleRow[] = [...(state.teamRows ?? ["front", "back", "front", "front", "back", "back"])]
      while (teamRows.length < 6) teamRows.push("back")

      const teamReserve = [...(state.teamReserve ?? [null, null, null, null])]
      while (teamReserve.length < 4) teamReserve.push(null)
      const teamReserveRows: BattleRow[] = [...(state.teamReserveRows ?? ["front", "front", "back", "back"])]
      while (teamReserveRows.length < 4) teamReserveRows.push("back")

      const getUid = (area: "main" | "reserve", idx: number) =>
        area === "main" ? (team[idx] ?? null) : (teamReserve[idx] ?? null)
      const setUid = (area: "main" | "reserve", idx: number, val: string | null) => {
        if (area === "main") team[idx] = val
        else teamReserve[idx] = val
      }
      const getRow = (area: "main" | "reserve", idx: number): BattleRow =>
        area === "main" ? (teamRows[idx] ?? "back") : (teamReserveRows[idx] ?? (idx < 2 ? "front" : "back"))
      const setRow = (area: "main" | "reserve", idx: number, r: BattleRow) => {
        if (area === "main") teamRows[idx] = r
        else teamReserveRows[idx] = r
      }

      const fromUid = getUid(action.fromArea, action.fromSlot)
      const toUid = getUid(action.toArea, action.toSlot)
      const fromRow = getRow(action.fromArea, action.fromSlot)
      const toRow = getRow(action.toArea, action.toSlot)

      setUid(action.fromArea, action.fromSlot, toUid)
      setUid(action.toArea, action.toSlot, fromUid)

      // Keep sensible row placement when swapping between slots
      const resolveRowFor = (uid: string | null, preferred: BattleRow, area: "main" | "reserve", idx: number): BattleRow => {
        if (!uid) return area === "reserve" ? (idx < 2 ? "front" : "back") : preferred
        const owned = state.heroes.find(h => h.uid === uid)
        const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
        if (tpl?.range === "melee") return "front"
        return preferred
      }

      setRow(action.toArea, action.toSlot, resolveRowFor(fromUid, fromRow, action.toArea, action.toSlot))
      setRow(action.fromArea, action.fromSlot, resolveRowFor(toUid, toRow, action.fromArea, action.fromSlot))

      // Enforce MAX_LEVEL_GAP = 20 on main team if reserve hero entered main team
      const MAX_LEVEL_GAP = 20
      if (action.fromArea !== action.toArea) {
        const enteredMainUid = action.toArea === "main" ? fromUid : toUid
        const enteredMainSlot = action.toArea === "main" ? action.toSlot : action.fromSlot
        if (enteredMainUid) {
          const enteredHero = state.heroes.find(h => h.uid === enteredMainUid)
          if (enteredHero) {
            for (let i = 0; i < 6; i++) {
              if (i === enteredMainSlot || !team[i]) continue
              const other = state.heroes.find(h => h.uid === team[i])
              if (other && Math.abs(other.level - enteredHero.level) > MAX_LEVEL_GAP) {
                team[i] = null
              }
            }
          }
        }
      }

      return { ...state, team, teamRows, teamReserve, teamReserveRows }
    }
    case "SET_TEAM_FORMATION": {
      const unlockedSlots = getUnlockedTeamSlots(state.clearedStage ?? 0)
      const heroMap = new Map(state.heroes.map(h => [h.uid, h]))
      const used = new Set<string>()
      const team: (string | null)[] = Array(6).fill(null)
      const teamRows: BattleRow[] = Array(6).fill("back")

      for (let i = 0; i < 6; i++) {
        if (i >= unlockedSlots) {
          team[i] = null
          teamRows[i] = "back"
          continue
        }
        const rawUid = action.team[i] ?? null
        const owned = rawUid ? heroMap.get(rawUid) : undefined
        const reqRow: BattleRow = action.teamRows[i] === "front" ? "front" : "back"
        if (owned && !used.has(owned.uid)) {
          used.add(owned.uid)
          team[i] = owned.uid
          const tpl = HEROES_BY_ID[owned.templateId]
          teamRows[i] = tpl?.range === "melee" ? "front" : reqRow
        } else {
          team[i] = null
          teamRows[i] = reqRow
        }
      }

      // Enforce MAX_LEVEL_GAP = 20 using first valid anchor hero
      const MAX_LEVEL_GAP = 20
      const anchor = team.map(id => (id ? heroMap.get(id) : undefined)).find(Boolean)
      if (anchor) {
        for (let i = 0; i < 6; i++) {
          const u = team[i] ? heroMap.get(team[i]!) : undefined
          if (u && Math.abs(u.level - anchor.level) > MAX_LEVEL_GAP) {
            used.delete(u.uid)
            team[i] = null
          }
        }
      }

      const rawReserve = action.teamReserve ?? state.teamReserve ?? [null, null, null, null]
      const rawReserveRows = action.teamReserveRows ?? state.teamReserveRows ?? ["front", "front", "back", "back"]
      const teamReserve: (string | null)[] = Array(4).fill(null)
      const teamReserveRows: BattleRow[] = ["front", "front", "back", "back"]

      for (let i = 0; i < 4; i++) {
        const rawUid = rawReserve[i] ?? null
        const owned = rawUid ? heroMap.get(rawUid) : undefined
        const reqRow: BattleRow = rawReserveRows[i] === "front" ? "front" : "back"
        if (owned && !used.has(owned.uid)) {
          used.add(owned.uid)
          teamReserve[i] = owned.uid
          const tpl = HEROES_BY_ID[owned.templateId]
          teamReserveRows[i] = tpl?.range === "melee" ? "front" : reqRow
        } else {
          teamReserve[i] = null
          teamReserveRows[i] = reqRow
        }
      }

      return { ...state, team, teamRows, teamReserve, teamReserveRows }
    }
    case "ADD_HERO": {
      const tpl = HEROES_BY_ID[action.templateId]
      if (!tpl) return state
      // If already owned: convert to upgrade material? simplest: add as new instance and grant 5 gems
      const existing = state.heroes.find((h) => h.templateId === action.templateId)
      const dupGems = existing ? rarityRank(tpl.rarity) * 2 + 1 : 0
      const newHero: OwnedHero = {
        uid: uid(),
        templateId: action.templateId,
        level: 1,
        xp: 0,
        heroSkillPoints: 0,
        skillLevels: [1, 1, 1],
        equipment: {}, equipmentInvUid: {},
      }
      return {
        ...state,
        heroes: [...state.heroes, newHero],
        gems: state.gems + dupGems,
      }
    }
    case "ADD_HEROES": {
      const autoSellSet = new Set(state.autoSellRarities as Rarity[])
      let goldGain = 0
      let gemGain = 0
      const keptHeroes: typeof state.heroes = []
      for (const tid of action.templateIds) {
        const tpl = HEROES_BY_ID[tid]
        // FIX: skip hero nếu template không tồn tại (tránh giữ lại hero lỗi)
        if (!tpl) continue
        if (autoSellSet.has(tpl.rarity)) {
          // Auto-sell: same payout as SACRIFICE_HERO at level 1
          goldGain += (rarityRank(tpl.rarity) + 1) * 80
          gemGain += rarityRank(tpl.rarity) >= 3 ? rarityRank(tpl.rarity) * 3 : 0
        } else {
          keptHeroes.push({
            uid: uid(),
            templateId: tid,
            level: 1,
            xp: 0,
            heroSkillPoints: 0,
            skillLevels: [1, 1, 1] as [number, number, number],
            equipment: {},
          })
        }
      }
      return {
        ...state,
        heroes: [...state.heroes, ...keptHeroes],
        totalRolls: state.totalRolls + action.templateIds.length,
        gold: state.gold + goldGain,
        gems: state.gems + gemGain,
      }
    }
    case "SET_AUTO_SELL_RARITIES": {
      return { ...state, autoSellRarities: action.rarities }
    }
    case "ADD_HERO_XP": {
      const maxLv = getHeroMaxLevel(state.level, state.clearedStage ?? 0)
      const heroes = state.heroes.map((h) => {
        if (h.uid !== action.uid) return h
        if (h.level >= maxLv) return h
        const tpl = HEROES_BY_ID[h.templateId]
        const rarity = tpl?.rarity
        let xp = h.xp + action.amount
        let level = h.level
        while (level < maxLv && xp >= xpToNextLevel(level, rarity)) {
          xp -= xpToNextLevel(level, rarity)
          level++
        }
        if (level >= maxLv) {
          xp = Math.min(xp, xpToNextLevel(level, rarity) - 1)
        }
        // Grant heroSkillPoints: 1 per 5 levels earned
        const newPoints = heroSkillPointsForLevel(level) - heroSkillPointsForLevel(h.level)
        const heroSkillPoints = (h.heroSkillPoints ?? 0) + Math.max(0, newPoints)
        return { ...h, xp, level, heroSkillPoints }
      })
      return { ...state, heroes }
    }
    case "TRAIN_HERO": {
      // FIX: atomic train — compute XP based on hero's CURRENT level inside reducer
      const hero = state.heroes.find((h) => h.uid === action.uid)
      if (!hero) return state
      const maxLv = getHeroMaxLevel(state.level, state.clearedStage ?? 0)
      if (hero.level >= maxLv) return state
      const tpl = HEROES_BY_ID[hero.templateId]
      const rarity = tpl?.rarity
      const rarityGoldMult = rarity ? (RARITY_TRAIN_GOLD_MULT[rarity] ?? 1) : 1
      const trainXp = hero.level > 80 ? 50 : hero.level > 60 ? 75 : hero.level > 30 ? 150 : 200
      const trainCostMult = getTrainCostMultiplier(state)
      const baseCosts: Record<number, number> = { 1: 100, 10: 1000, 100: 10000 }
      const baseCost = baseCosts[action.mult] ?? action.mult * 100
      const cost = Math.round(baseCost * trainCostMult * rarityGoldMult)
      if (state.gold < cost) return state
      const totalXp = trainXp * action.mult
      const trainedHeroes = state.heroes.map((h) => {
        if (h.uid !== action.uid) return h
        let xp = h.xp + totalXp
        let level = h.level
        while (level < maxLv && xp >= xpToNextLevel(level, rarity)) {
          xp -= xpToNextLevel(level, rarity)
          level++
        }
        if (level >= maxLv) {
          xp = Math.min(xp, xpToNextLevel(level, rarity) - 1)
        }
        const newPts = heroSkillPointsForLevel(level) - heroSkillPointsForLevel(h.level)
        const heroSkillPoints = (h.heroSkillPoints ?? 0) + Math.max(0, newPts)
        return { ...h, xp, level, heroSkillPoints }
      })
      return { ...state, heroes: trainedHeroes, gold: Math.max(0, state.gold - cost) }
    }
    case "SACRIFICE_HERO": {
      const target = state.heroes.find((h) => h.uid === action.uid)
      if (!target) return state
      const tpl = HEROES_BY_ID[target.templateId]
      const goldGain = (rarityRank(tpl.rarity) + 1) * 80 + target.level * 20
      const gemGain = rarityRank(tpl.rarity) >= 3 ? rarityRank(tpl.rarity) * 3 : 0
      const team = state.team.map((u) => (u === action.uid ? null : u))
      const teamReserve = (state.teamReserve ?? []).map(u => u === action.uid ? null : u)
      return {
        ...state,
        heroes: state.heroes.filter((h) => h.uid !== action.uid),
        team,
        teamReserve,
        gold: state.gold + goldGain,
        gems: state.gems + gemGain,
      }
    }
    case "SACRIFICE_HERO_MULTI": {
      // FIX: bulk sell multiple heroes at once
      let totalGold = 0
      let totalGems = 0
      const uidSet = new Set(action.uids)
      for (const h of state.heroes) {
        if (!uidSet.has(h.uid)) continue
        const tpl = HEROES_BY_ID[h.templateId]
        if (!tpl) continue
        totalGold += (rarityRank(tpl.rarity) + 1) * 80 + h.level * 20
        totalGems += rarityRank(tpl.rarity) >= 3 ? rarityRank(tpl.rarity) * 3 : 0
      }
      const team = state.team.map((u) => (u && uidSet.has(u) ? null : u))
      const teamReserve = (state.teamReserve ?? []).map(u => (u && uidSet.has(u) ? null : u))
      return {
        ...state,
        heroes: state.heroes.filter((h) => !uidSet.has(h.uid)),
        team,
        teamReserve,
        gold: state.gold + totalGold,
        gems: state.gems + totalGems,
      }
    }
    case "EQUIP_ITEM": {
      const heroes = state.heroes.map((h) => {
        if (h.uid === action.heroUid) {
          // Equip/unequip on the target hero
          const newEquip = { ...h.equipment }
          const newEquipInvUid = { ...(h.equipmentInvUid ?? {}) }
          if (action.itemId) {
            newEquip[action.slot] = action.itemId
            newEquipInvUid[action.slot] = action.invUid ?? undefined
          } else {
            delete newEquip[action.slot]
            delete newEquipInvUid[action.slot]
          }
          return { ...h, equipment: newEquip, equipmentInvUid: newEquipInvUid }
        }
        // Safety: if another hero has the same invUid equipped, unequip it from them
        if (action.invUid && action.itemId) {
          const otherInvUid = h.equipmentInvUid?.[action.slot]
          if (otherInvUid === action.invUid) {
            const newEquip = { ...h.equipment }
            const newEquipInvUid = { ...(h.equipmentInvUid ?? {}) }
            delete newEquip[action.slot]
            delete newEquipInvUid[action.slot]
            return { ...h, equipment: newEquip, equipmentInvUid: newEquipInvUid }
          }
        }
        return h
      })
      return { ...state, heroes }
    }
    case "ADD_SKILL_POINT_HERO": {
      // Cost: 1 skill point for regular skills (index 0,1), 2 for ultimate (index 2)
      const skillPointCost = action.index === 2 ? 2 : 1
      const heroes = state.heroes.map((h) => {
        if (h.uid !== action.uid) return h
        const tpl = HEROES_BY_ID[h.templateId]
        if (!tpl) return h
        // Check hero has enough skill points
        const availablePoints = h.heroSkillPoints ?? 0
        if (availablePoints < skillPointCost) return h
        // Determine which skill is in this slot
        const loadout = h.equippedSkillIds ?? tpl.skills
        const skillId = loadout[action.index]
        const isBonus = !tpl.skills.includes(skillId as any)
        const reqs = SKILL_LEVEL_REQUIREMENTS[action.index] || [1, 5, 10, 20, 35]
        if (isBonus) {
          const bonusLvls = { ...(h.bonusSkillLevels ?? {}) }
          const currentLvl = bonusLvls[skillId] ?? 1
          if (currentLvl >= 5) return h
          const requiredHeroLevel = reqs[currentLvl]
          if (h.level < requiredHeroLevel) return h
          bonusLvls[skillId] = currentLvl + 1
          return { ...h, heroSkillPoints: availablePoints - skillPointCost, bonusSkillLevels: bonusLvls }
        }
        const lvls = [...h.skillLevels] as [number, number, number]
        const currentLvl = lvls[action.index]
        if (currentLvl >= 5) return h
        const requiredHeroLevel = reqs[currentLvl]
        if (h.level < requiredHeroLevel) return h
        lvls[action.index] = currentLvl + 1
        return { ...h, heroSkillPoints: availablePoints - skillPointCost, skillLevels: lvls }
      })
      return { ...state, heroes }
    }
    case "ADD_ITEM": {
      const qty = action.quantity || 1
      return {
        ...state,
        inventory: appendItemToInventory(state.inventory, action.itemId, qty, {
          innate: action.innate,
          rolledStats: action.rolledStats,
          rolledStatMult: action.rolledStatMult,
          rolledPrice: action.rolledPrice,
        }),
      }
    }
    case "RESTOCK_SHOP": {
      const { kind } = action
      const rawItems = pickRandomShopItems(kind, SHOP_STOCK_COUNT[kind], state.clearedStage ?? 0)
      const itemsWithInnate = rollShopStockItems(rawItems)
      const prevStock = state.shopStock?.[kind]
      return {
        ...state,
        shopStock: {
          ...state.shopStock,
          [kind]: {
            items: itemsWithInnate,
            refreshedAt: Date.now(),
            dayNumber: (prevStock?.dayNumber ?? 0) + 1,
          },
        },
      }
    }
    case "BUY_SHOP_ITEM":
    case "BUY_SHOP_ITEM_NO_GOLD": {
      const { kind, itemIndex } = action
      const stock = state.shopStock?.[kind]
      if (!stock) return state
      const stockItem = stock.items[itemIndex]
      if (!stockItem || stockItem.stock <= 0) return state
      const item = ITEMS_BY_ID[stockItem.itemId]
      if (!item) return state
      const instancePrice = getItemInstancePrice(item, stockItem)
      // For BUY_SHOP_ITEM: deduct gold normally. For BUY_SHOP_ITEM_NO_GOLD: gold already deducted
      if (action.type === "BUY_SHOP_ITEM" && state.gold < instancePrice) return state
      const newItems = stock.items.map((it, idx) =>
        idx === itemIndex ? { ...it, stock: it.stock - 1 } : it
      )
      const newInv: typeof state.inventory[0][] = [...state.inventory]
      if (item.kind === "equip") {
        // Equip items: always unique instance (uid), preserving rolled stats, innate, and dynamic price
        newInv.push({
          uid: uid(),
          itemId: item.id,
          quantity: 1,
          ...(stockItem.innate ? { innate: stockItem.innate } : {}),
          ...(stockItem.rolledStats ? { rolledStats: stockItem.rolledStats } : {}),
          ...(stockItem.rolledStatMult ? { rolledStatMult: stockItem.rolledStatMult } : {}),
          ...(typeof stockItem.rolledPrice === "number" ? { rolledPrice: stockItem.rolledPrice } : {}),
        })
      } else if (stockItem.innate) {
        newInv.push({ uid: uid(), itemId: item.id, quantity: 1, innate: stockItem.innate })
      } else {
        // Potions/consumables: stack by itemId
        const existing = newInv.find((i) => i.itemId === item.id && !i.innate)
        if (existing) {
          const idx = newInv.indexOf(existing)
          newInv[idx] = { ...existing, quantity: existing.quantity + 1 }
        } else {
          newInv.push({ uid: uid(), itemId: item.id, quantity: 1 })
        }
      }
      return {
        ...state,
        gold: action.type === "BUY_SHOP_ITEM" ? state.gold - instancePrice : state.gold,
        inventory: newInv,
        shopStock: {
          ...state.shopStock,
          [kind]: { ...stock, items: newItems },
        },
      }
    }
    case "REMOVE_ITEM": {
      const qty = action.quantity || 1
      const inv = state.inventory
        .map((i) => (i.uid === action.uid ? { ...i, quantity: i.quantity - qty } : i))
        .filter((i) => i.quantity > 0)
      return { ...state, inventory: inv }
    }
    case "BUY_PREMIUM_SHOP_ITEM": {
      const stock = state.premiumShopStock
      if (!stock) return state
      const si = stock.items[action.itemIndex]
      if (!si || si.stock <= 0) return state
      const tpl = ITEMS_BY_ID[si.itemId]
      if (!tpl) return state
      const instancePrice = getItemInstancePrice(tpl, si)
      if (state.gold < instancePrice) return state
      const newItems = stock.items.map((it, idx) =>
        idx === action.itemIndex ? { ...it, stock: it.stock - 1 } : it
      )
      const newInvItem: typeof state.inventory[0] = {
        uid: uid(),
        itemId: tpl.id,
        quantity: 1,
        ...(si.innate ? { innate: si.innate } : {}),
        ...(si.rolledStats ? { rolledStats: si.rolledStats } : {}),
        ...(si.rolledStatMult ? { rolledStatMult: si.rolledStatMult } : {}),
        ...(typeof si.rolledPrice === "number" ? { rolledPrice: si.rolledPrice } : {}),
      }
      return {
        ...state,
        gold: state.gold - instancePrice,
        inventory: [...state.inventory, newInvItem],
        premiumShopStock: { ...stock, items: newItems },
      }
    }
    case "RESTOCK_PREMIUM_SHOP": {
      const tier = getPremiumTier(state.level, state.towerRecord ?? 0)
      if (!tier) return state
      const rawItems = pickPremiumShopItems(tier, 4)
      const prev = state.premiumShopStock
      return {
        ...state,
        premiumShopStock: {
          items: rollShopStockItems(rawItems),
          refreshedAt: Date.now(),
          dayNumber: (prev?.dayNumber ?? 0) + 1,
        },
      }
    }
    case "SELL_ITEM": {
      const item = state.inventory.find((i) => i.uid === action.uid)
      if (!item || item.locked) return state
      const isEquipped = state.heroes.some((h) =>
        Object.values(h.equipmentInvUid ?? {}).includes(item.uid),
      )
      if (isEquipped) return state
      const tpl = ITEMS_BY_ID[item.itemId]
      if (!tpl) return state
      const sellQty = Math.max(1, Math.min(action.quantity ?? 1, item.quantity))
      const price = getItemSellPrice(tpl, item) * sellQty
      return {
        ...state,
        gold: state.gold + price,
        inventory: state.inventory
          .map((i) =>
            i.uid === action.uid ? { ...i, quantity: i.quantity - sellQty } : i,
          )
          .filter((i) => i.quantity > 0),
      }
    }
    case "SELL_ITEMS_BULK": {
      const uidSet = new Set(action.uids)
      if (uidSet.size === 0) return state
      const equippedInvUids = new Set(
        state.heroes.flatMap((h) => Object.values(h.equipmentInvUid ?? {})).filter(Boolean),
      )
      let totalGold = 0
      const nextInventory: typeof state.inventory = []
      for (const item of state.inventory) {
        if (uidSet.has(item.uid) && !item.locked && !equippedInvUids.has(item.uid)) {
          const tpl = ITEMS_BY_ID[item.itemId]
          if (tpl) {
            totalGold += getItemSellPrice(tpl, item) * item.quantity
            continue
          }
        }
        nextInventory.push(item)
      }
      if (totalGold === 0 && nextInventory.length === state.inventory.length) return state
      return {
        ...state,
        gold: state.gold + totalGold,
        inventory: nextInventory,
      }
    }
    case "TOGGLE_ITEM_LOCK": {
      return {
        ...state,
        inventory: state.inventory.map((i) =>
          i.uid === action.uid ? { ...i, locked: !i.locked } : i,
        ),
      }
    }
    case "USE_LUCK_POTION": {
      // action: { uid: string, tier: 1|2|3 }
      const invItem = state.inventory.find((i) => i.uid === action.uid)
      if (!invItem || invItem.quantity <= 0) return state
      const newBuff = { tier: action.tier as 1 | 2 | 3, rollsLeft: 100 }
      return {
        ...state,
        luckBuff: newBuff,
        inventory: state.inventory
          .map((i) => i.uid === action.uid ? { ...i, quantity: i.quantity - 1 } : i)
          .filter((i) => i.quantity > 0),
      }
    }
    case "SET_LUCK_BUFF_ROLLS": {
      if (!state.luckBuff) return state
      const rollsLeft = action.rollsLeft as number
      if (rollsLeft <= 0) return { ...state, luckBuff: null }
      return { ...state, luckBuff: { ...state.luckBuff, rollsLeft } }
    }
    case "UPDATE_GACHA_PITY": {
      const prev = state.gachaPity ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 }
      return {
        ...state,
        gachaPity: {
          gemSinceLegendary: action.gem?.gemSinceLegendary ?? prev.gemSinceLegendary,
          gemSinceMythic: action.gem?.gemSinceMythic ?? prev.gemSinceMythic,
          goldSinceEpic: action.gold?.goldSinceEpic ?? prev.goldSinceEpic,
        },
      }
    }
    case "LEARN_NODE": {
      const node = SKILL_TREE_BY_ID[action.nodeId]
      if (!node) return state
      const cur = state.skillTree.nodes[node.id] || 0
      if (cur >= node.maxRank) return state
      if (state.skillPoints < node.cost) return state
      if (!canLearnNode(node, state.skillTree.nodes)) return state
      const nodes = { ...state.skillTree.nodes, [node.id]: cur + 1 }
      return {
        ...state,
        skillTree: { nodes },
        skillPoints: state.skillPoints - node.cost,
      }
    }
    case "INC_STAT": {
      const count = Math.max(1, Math.min(action.amount ?? action.cost ?? 1, state.statPoints))
      if (state.statPoints < count || count <= 0) return state
      const playerStats = { ...state.playerStats }
      // Each stat point gives a fixed bump
      const stepByKey: Record<keyof GameState["playerStats"], number> = {
        attackBonus: 4,
        magicBonus: 5,
        defenseBonus: 4,
        hpBonus: 30,
        speedBonus: 2,
        critBonus: 1,
      }
      playerStats[action.key] = playerStats[action.key] + stepByKey[action.key] * count
      return {
        ...state,
        statPoints: state.statPoints - count,
        playerStats,
      }
    }
    case "START_COMBAT": {
      // Need at least 1 hero in team
      const filled = state.team.filter((u) => !!u)
      if (filled.length === 0) return state
      const combat = buildCombatState(state)
      return { ...state, combat }
    }
    case "START_PVP_COMBAT": {
      if (action.initialCombat) {
        const cloned = JSON.parse(JSON.stringify(action.initialCombat)) as CombatState
        const isP2 = !!action.isPlayer2
        if (isP2) {
          for (const u of cloned.units) {
            u.side = u.side === "player" ? "enemy" : "player"
          }
          if (cloned.ended === "victory") cloned.ended = "defeat"
          else if (cloned.ended === "defeat") cloned.ended = "victory"
        }
        const activeUid = cloned.order[cloned.activeUnitIndex]
        const activeUnit = cloned.units.find((u) => u.uid === activeUid)
        cloned.awaitingPlayerInput = activeUnit?.side === "player"
        cloned.isPvp = action.hasSession ?? true
        cloned.pvpMyRole = isP2 ? "player2" : "player1"
        return { ...state, combat: cloned }
      }
      const filled = state.team.filter((u) => !!u)
      if (filled.length === 0) return state
      const combat = buildPvpCombatState(state, action.opponentHeroes, action.opponentStats)
      combat.isPvp = action.hasSession ?? false
      combat.pvpMyRole = action.isPlayer2 ? "player2" : "player1"
      return { ...state, combat }
    }
    case "SCOUT_STAGE": {
      // Generate and cache the enemy team for the current stage
      return { ...state, cachedEnemyTeam: generateEnemyTeam(state.currentStage), scoutedStage: state.currentStage }
    }
    case "START_WATCH_COMBAT": {
      const filled = state.team.filter((u) => !!u)
      if (filled.length === 0) return state
      const combat = buildCombatState(state)
      // In watch mode AI also handles player turns — never await input
      combat.watchMode = true
      combat.awaitingPlayerInput = false
      return { ...state, combat }
    }
    case "START_TRAINING_COMBAT": {
      const validIds = action.teamUids.filter((id): id is string => !!id && state.heroes.some(h => h.uid === id))
      if (validIds.length === 0) return state
      const combat = buildTrainingCombatState(state, action.teamUids, action.teamRows, action.config, action.spawnInitialBot ?? true)
      return { ...state, combat }
    }
    case "SET_WATCH_SPEED": {
      if (!state.combat) return state
      return { ...state, combat: { ...state.combat, watchSpeed: action.speed } }
    }
    case "END_COMBAT":
      return { ...state, combat: null }
    case "SET_COMBAT":
      return { ...state, combat: action.state }
    case "PUSH_NOTIFY":
      return { ...state, notifications: [action.text, ...state.notifications].slice(0, 10) }
    case "INC_DIG":
      return { ...state, totalDigs: state.totalDigs + 1 }
    case "INC_BATTLES_WON": {
      return { ...state, battlesWon: state.battlesWon + 1 }
    }
    case "SYNC_REALTIME_DAY": {
      const now = action.now ?? Date.now()
      const startedAt = state.dayStartedAt ?? now
      if (!getDayCycleProgress(startedAt, now).isDue) return state

      const newDay = (state.currentDay ?? 1) + 1
      const kinds: import("@/lib/game/types").ShopKind[] = ["weapon", "armor", "trinket", "potion"]
      const newShopStock = { ...state.shopStock }
      for (const kind of kinds) {
        const rawItems = pickRandomShopItems(kind, SHOP_STOCK_COUNT[kind], state.clearedStage ?? 0)
        const itemsWithInnate = rollShopStockItems(rawItems)
        newShopStock[kind] = { items: itemsWithInnate, refreshedAt: now, dayNumber: newDay }
      }

      let nextPremiumStock = state.premiumShopStock
      const premiumTier = getPremiumTier(state.level, state.towerRecord ?? 0)
      if (nextPremiumStock && premiumTier) {
        const rawPrem = pickPremiumShopItems(premiumTier, 4)
        nextPremiumStock = {
          items: rollShopStockItems(rawPrem),
          refreshedAt: now,
          dayNumber: newDay,
        }
      }

      const newEvents = rollDailyEvents(newDay, state.daysSinceLastEvent ?? 0)
      const lastTreasuryDay = state.stageTreasuryLastResupplyDay ?? 1
      const shouldResupplyTreasury = newDay - lastTreasuryDay >= 3
      let ns: GameState = {
        ...state,
        shopStock: newShopStock,
        premiumShopStock: nextPremiumStock,
        raidBattlesUsed: 0,
        stageTreasuryUsed: shouldResupplyTreasury ? {} : (state.stageTreasuryUsed ?? {}),
        stageTreasuryLastResupplyDay: shouldResupplyTreasury ? newDay : lastTreasuryDay,
        activeEvents: newEvents,
        currentDay: newDay,
        dayStartedAt: now,
        daysSinceLastEvent: newEvents.length > 0 ? 0 : (state.daysSinceLastEvent ?? 0) + 1,
      }
      if (ns.questState) {
        const existingQs = ns.questState
        const filledActive = generateQuestFill(ns, existingQs.active)
        ns = {
          ...ns,
          questState: { ...existingQs, active: filledActive, lastRefreshed: now },
        }
      }
      return ns
    }
    case "INC_RAID_ATTEMPT":
      return { ...state, raidBattlesUsed: (state.raidBattlesUsed ?? 0) + 1 }
    // ============================================================
    // Infinite Tower actions
    // ============================================================
    case "TOWER_START_RUN": {
      const filled = state.team.filter(u => !!u)
      if (filled.length === 0) return state
      const towerState: import("@/lib/game/types").TowerRunState = {
        floor: 1,
        pendingHeal: false,
        pendingSwapHeroUid: null,
        pendingSwapSlot: null,
        postVictoryStep: null,
      }
      return { ...state, towerState }
    }
    case "TOWER_START_FLOOR_COMBAT": {
      if (!state.towerState) return state
      const towerFloor = state.towerState.floor
      const virtualState = { ...state, currentStage: Math.max(1, towerFloor * 2) }
      const combat = buildCombatState(virtualState)
      // Infinite Tower: HP carries over from previous floor — no healing between floors
      combat.log = [{ id: uid(), text: `🗼 Tầng Vô Cực ${towerFloor} bắt đầu! ${combat.units.filter(u => u.side === "enemy").length} kẻ địch.`, kind: "system" as const }]
      combat.stage = towerFloor
      return { ...state, combat }
    }
    case "TOWER_HEAL_TEAM": {
      // FIX: 30% heal between tower floors was never implemented — TOWER_START_FLOOR_COMBAT
      // never read pendingHeal. Feature removed; action is now a no-op kept for compatibility.
      if (!state.towerState) return state
      return { ...state, towerState: { ...state.towerState, pendingHeal: false } }
    }
    case "TOWER_SWAP_HERO": {
      if (!state.towerState) return state
      const { heroUid, slot } = action
      const unlockedSlots = getUnlockedTeamSlots(state.clearedStage ?? 0)
      if (slot < 0 || slot >= unlockedSlots) return state
      // Validate
      const heroExists = state.heroes.find(h => h.uid === heroUid)
      if (!heroExists) return state
      const team = [...state.team]
      // Remove hero from any current slot
      for (let i = 0; i < team.length; i++) if (team[i] === heroUid) team[i] = null
      // Level gap check: remove existing heroes that differ more than 20 levels
      const MAX_LEVEL_GAP = 20
      const newLevel = heroExists.level
      for (let i = 0; i < team.length; i++) {
        if (i === slot || !team[i]) continue
        const existing = state.heroes.find(h => h.uid === team[i])
        if (existing && Math.abs(existing.level - newLevel) > MAX_LEVEL_GAP) {
          team[i] = null
        }
      }
      team[slot] = heroUid
      return { ...state, team, towerState: { ...state.towerState, pendingSwapHeroUid: null, pendingSwapSlot: null } }
    }
    case "TOWER_SET_POST_VICTORY_STEP": {
      if (!state.towerState) return state
      return { ...state, towerState: { ...state.towerState, postVictoryStep: action.step } }
    }
    case "TOWER_SET_PENDING_SWAP": {
      if (!state.towerState) return state
      return { ...state, towerState: { ...state.towerState, pendingSwapHeroUid: action.heroUid, pendingSwapSlot: action.slot } }
    }
    case "TOWER_CONTINUE": {
      if (!state.towerState) return state
      const nextFloor = state.towerState.floor + 1
      const newRecord = Math.max(state.towerRecord ?? 0, state.towerState.floor)
      const towerState: import("@/lib/game/types").TowerRunState = {
        floor: nextFloor,
        pendingHeal: false,
        pendingSwapHeroUid: null,
        pendingSwapSlot: null,
        postVictoryStep: null,
      }
      return { ...state, towerState, towerRecord: newRecord }
    }
    case "TOWER_GIVE_UP": {
      const newRecord = Math.max(state.towerRecord ?? 0, state.towerState?.floor ?? 0)
      return { ...state, towerState: null, towerRecord: newRecord, combat: null }
    }
    case "APPLY_DEFEAT_PENALTY": {
      // Gold can go negative — no floor
      // Reset all streaks on defeat
      const qs = state.questState
      return {
        ...state,
        gold: state.gold - action.goldLoss,
        winStreak: 0,
        perfectStreak: 0,
        streakLastStage: -1,
        streakSameStageCount: 0,
        questState: qs ? { ...qs, killStreak: 0, noDeathStreak: 0, consecutiveWins: 0 } : qs,
      }
    }
    case "SAVE_BATTLE_RECORD": {
      const history = [action.record, ...(state.battleHistory ?? [])].slice(0, 30)
      return { ...state, battleHistory: history }
    }
    case "QUEST_ON_TOWER_FLOOR_CLEAR": {
      const qs = state.questState
      if (!qs) return state
      const updated = qs.active.map(q => {
        if (q.completed) return q
        if (q.objective.type === "tower_clear_floors") {
          return { ...q, objective: { ...q.objective, current: q.objective.current + 1 } }
        }
        if (q.objective.type === "tower_reach_floor") {
          return { ...q, objective: { ...q.objective, current: Math.max(q.objective.current, action.floor) } }
        }
        return q
      })
      return { ...state, questState: { ...qs, active: updated } }
    }
    case "QUEST_ON_RAID_PARTICIPATE": {
      const qs = state.questState
      if (!qs) return state
      const updated = qs.active.map(q => {
        if (q.completed) return q
        if (q.objective.type === "raid_participate") {
          return { ...q, objective: { ...q.objective, current: q.objective.current + 1 } }
        }
        return q
      })
      return { ...state, questState: { ...qs, active: updated } }
    }
    // ============================================================
    // Quest actions
    // ============================================================
    case "INIT_QUESTS":
    case "REFRESH_QUESTS": {
      const existing = state.questState?.active ?? []
      if (action.type === "INIT_QUESTS" && existing.length > 0) return state
      const newQuests = generateQuestBatch(state)
      const qs: QuestState = {
        active: newQuests,
        completed: state.questState?.completed ?? [],
        lastRefreshed: Date.now(),
        killStreak: state.questState?.killStreak ?? 0,
        noDeathStreak: state.questState?.noDeathStreak ?? 0,
        consecutiveWins: state.questState?.consecutiveWins ?? 0,
      }
      return { ...state, questState: qs }
    }
    case "FILL_QUESTS": {
      const qs = state.questState
      if (!qs) return state
      if (qs.active.length >= MAX_ACTIVE_QUESTS) return state
      const filled = generateQuestFill(state, qs.active)
      return { ...state, questState: { ...qs, active: filled, lastRefreshed: Date.now() } }
    }
    case "CLAIM_QUEST": {
      const qs = state.questState
      if (!qs) return state
      const quest = qs.active.find(q => q.id === action.questId)
      if (!quest || !checkObjectiveCompletion(quest.objective, state, qs)) return state
      let ns = { ...state }
      const r = quest.reward
      if (r.gold) ns = { ...ns, gold: ns.gold + r.gold }
      if (r.gems) ns = { ...ns, gems: ns.gems + r.gems }
      if (r.items) {
        let nextInv = ns.inventory
        for (const it of r.items) {
          nextInv = appendItemToInventory(nextInv, it.itemId, it.quantity)
        }
        ns = { ...ns, inventory: nextInv }
      }
      if (r.heroRarity) {
        const pool = HEROES_BY_RARITY[r.heroRarity] || []
        if (pool.length > 0) {
          const tplId = pool[Math.floor(Math.random() * pool.length)].id
          const newHero = { uid: uid(), templateId: tplId, level: 1, xp: 0, heroSkillPoints: 0, skillLevels: [1, 1, 1] as [1,1,1], equipment: {}, equipmentInvUid: {} }
          ns = { ...ns, heroes: [...ns.heroes, newHero] }
        }
      }
      const newActive = qs.active.filter(q => q.id !== action.questId)
      const claimedQuest = { ...quest, completed: true, claimedAt: Date.now() }
      const newCompleted = [claimedQuest, ...(qs.completed ?? [])].slice(0, 50)
      ns = { ...ns, questState: { ...qs, active: newActive, completed: newCompleted } }
      return ns
    }
    case "CLAIM_ALL_QUESTS": {
      const qs = state.questState
      if (!qs) return state
      const claimable = qs.active.filter(
        (q) => !q.completed && checkObjectiveCompletion(q.objective, state, qs),
      )
      if (claimable.length === 0) return state
      let ns = { ...state }
      const claimIds = new Set(claimable.map((q) => q.id))
      const newlyCompleted: Quest[] = []
      for (const quest of claimable) {
        const r = quest.reward
        if (r.gold) ns = { ...ns, gold: ns.gold + r.gold }
        if (r.gems) ns = { ...ns, gems: ns.gems + r.gems }
        if (r.items) {
          let nextInv = ns.inventory
          for (const it of r.items) {
            nextInv = appendItemToInventory(nextInv, it.itemId, it.quantity)
          }
          ns = { ...ns, inventory: nextInv }
        }
        if (r.heroRarity) {
          const pool = HEROES_BY_RARITY[r.heroRarity] || []
          if (pool.length > 0) {
            const tplId = pool[Math.floor(Math.random() * pool.length)].id
            const newHero = {
              uid: uid(),
              templateId: tplId,
              level: 1,
              xp: 0,
              heroSkillPoints: 0,
              skillLevels: [1, 1, 1] as [1, 1, 1],
              equipment: {},
              equipmentInvUid: {},
            }
            ns = { ...ns, heroes: [...ns.heroes, newHero] }
          }
        }
        newlyCompleted.push({ ...quest, completed: true, claimedAt: Date.now() })
      }
      const newActive = qs.active.filter((q) => !claimIds.has(q.id))
      const newCompleted = [...newlyCompleted, ...(qs.completed ?? [])].slice(0, 50)
      return { ...ns, questState: { ...qs, active: newActive, completed: newCompleted } }
    }
    case "QUEST_ON_BATTLE_WIN": {
      const qs = state.questState
      if (!qs) return state
      const killedRarities = action.killedRarities
      const hadDeaths = action.hadDeaths
      // killStreak chỉ tăng nếu tầng là "thử thách thực sự" (địch >= 75% level ta)
      // Tầng quá dễ → reset killStreak về 0
      const teamHeroesKS = state.heroes.filter(h => state.team.includes(h.uid))
      const playerAvgLvKS = teamHeroesKS.length > 0
        ? teamHeroesKS.reduce((s, h) => s + h.level, 0) / teamHeroesKS.length : 1
      const enemyLvKS = Math.max(1, Math.floor((action.stage ?? 1) * 1.3))
      const isChallengeKS = (enemyLvKS / playerAvgLvKS) >= 0.75
      const newKillStreak = isChallengeKS ? (qs.killStreak ?? 0) + 1 : 0
      const newConsecutiveWins = (qs.consecutiveWins ?? 0) + 1
      const newNoDeathStreak = hadDeaths ? 0 : (qs.noDeathStreak ?? 0) + 1
      const totalKills = killedRarities.length
      const updatedActive = qs.active.map(q => {
        if (q.completed) return q
        let obj = { ...q.objective }
        switch (obj.type) {
          case "kill_total":
            obj = { ...obj, current: obj.current + totalKills }; break
          case "kill_streak":
            obj = { ...obj, current: newKillStreak }; break
          case "kill_monster_rarity": {
            const minRank = rarityRank(obj.rarity)
            const matching = killedRarities.filter(r2 => rarityRank(r2) >= minRank).length
            obj = { ...obj, current: obj.current + matching }; break
          }
          case "win_no_deaths":
            obj = hadDeaths ? { ...obj, current: 0 } : { ...obj, current: obj.current + 1 }; break
          case "win_consecutive":
            obj = { ...obj, current: newConsecutiveWins }; break
          default: break
        }
        return { ...q, objective: obj }
      })
      return { ...state, questState: { ...qs, active: updatedActive, killStreak: newKillStreak, noDeathStreak: newNoDeathStreak, consecutiveWins: newConsecutiveWins } }
    }
    case "QUEST_ON_RECRUIT": {
      const qs = state.questState
      if (!qs) return state
      const updatedActive = qs.active.map(q => {
        if (q.completed || q.objective.type !== "recruit_total") return q
        return { ...q, objective: { ...q.objective, current: q.objective.current + action.count } }
      })
      return { ...state, questState: { ...qs, active: updatedActive } }
    }
    case "QUEST_ON_GOLD_EARNED": {
      const qs = state.questState
      if (!qs) return state
      const updatedActive = qs.active.map(q => {
        if (q.completed || q.objective.type !== "collect_gold") return q
        return { ...q, objective: { ...q.objective, current: q.objective.current + action.amount } }
      })
      return { ...state, questState: { ...qs, active: updatedActive } }
    }
    // ============================================================
    // Blessing / Pact
    // ============================================================
    case "ADD_BLESSING_SHARDS":
      return { ...state, blessingShards: (state.blessingShards ?? 0) + action.amount }
    case "ADD_PACT_SHARDS":
      return { ...state, pactShards: (state.pactShards ?? 0) + action.amount }
    case "ROLL_SHARDS_GEMS": {
      const cost = 50
      if (state.gems < cost) return state
      const result = rollShardsGems()
      return {
        ...state,
        gems: state.gems - cost,
        blessingShards: (state.blessingShards ?? 0) + result.blessingShards,
        pactShards: (state.pactShards ?? 0) + result.pactShards,
      }
    }
    case "ROLL_SHARDS_GOLD": {
      const cost = 1000
      if (state.gold < cost) return state
      const result = rollShardsGold()
      return {
        ...state,
        gold: state.gold - cost,
        blessingShards: (state.blessingShards ?? 0) + result.blessingShards,
        pactShards: (state.pactShards ?? 0) + result.pactShards,
      }
    }
    case "EQUIP_BLESSING_PACT": {
      const bp = ALL_BLESSINGS_BY_ID[action.blessingPactId]
      if (!bp) return state
      // Check shard cost
      const shardKey = bp.kind === "blessing" ? "blessingShards" : "pactShards"
      const currentShards = (state[shardKey] ?? 0)
      if (currentShards < bp.shardCost) return state
      // Check uniqueness: no other hero in team can have this same id
      const teamUids = state.team.filter(Boolean) as string[]
      const conflict = state.heroes.find(h =>
        teamUids.includes(h.uid) && h.uid !== action.heroUid && h.blessingPactId === action.blessingPactId
      )
      if (conflict) return state
      // Check: hero can only hold one (blessing or pact)
      const heroes = state.heroes.map(h =>
        h.uid === action.heroUid ? { ...h, blessingPactId: action.blessingPactId } : h
      )
      return {
        ...state,
        heroes,
        [shardKey]: currentShards - bp.shardCost,
      }
    }
    case "UNEQUIP_BLESSING_PACT": {
      const heroes = state.heroes.map(h =>
        h.uid === action.heroUid ? { ...h, blessingPactId: undefined } : h
      )
      return { ...state, heroes }
    }
    case "RESET_HERO_SKILLS": {
      const hero = state.heroes.find((h) => h.uid === action.uid)
      if (!hero) return state
      // Regular skills: index 0,1 cost 1pt each; index 2 (ulti) costs 2pt each
      const basePoints = hero.skillLevels.reduce((sum, lv, idx) => sum + (lv - 1) * (idx === 2 ? 2 : 1), 0)
      const bonusPoints = Object.values(hero.bonusSkillLevels ?? {}).reduce((sum, lv) => sum + (lv - 1), 0)
      const totalSkillPoints = basePoints + bonusPoints
      const cost = 2000 + totalSkillPoints * 500
      if (state.gold < cost) return state
      // Refund all spent points back to hero
      const refundedPoints = heroSkillPointsForLevel(hero.level)
      const heroes = state.heroes.map((h) =>
        h.uid !== action.uid ? h : { ...h, heroSkillPoints: refundedPoints, skillLevels: [1, 1, 1] as [number, number, number], unlockedSkills: [], bonusSkillLevels: {} }
      )
      return { ...state, gold: state.gold - cost, heroes }
    }
    case "RESET_PLAYER_STATS": {
      const s = state.playerStats
      const totalSpent = Math.round(
        s.attackBonus / 4 + s.defenseBonus / 4 + s.hpBonus / 30 +
        s.magicBonus / 5 + s.speedBonus / 2 + s.critBonus
      )
      if (totalSpent <= 0) return state
      const RESET_GOLD_COST = 1000 + totalSpent * 50
      if (state.gold < RESET_GOLD_COST) return state
      return {
        ...state,
        gold: state.gold - RESET_GOLD_COST,
        statPoints: state.statPoints + totalSpent,
        playerStats: { attackBonus: 0, defenseBonus: 0, hpBonus: 0, magicBonus: 0, speedBonus: 0, critBonus: 0 },
      }
    }
    case "UNLOCK_HERO_SKILL": {
      const heroes = state.heroes.map((h) => {
        if (h.uid !== action.uid) return h
        const already = h.unlockedSkills || []
        if (already.includes(action.skillId)) return h
        return { ...h, unlockedSkills: [...already, action.skillId] }
      })
      return { ...state, heroes }
    }
    case "EQUIP_HERO_SKILL": {
      const heroes = state.heroes.map((h) => {
        if (h.uid !== action.uid) return h
        const tpl = HEROES_BY_ID[h.templateId]
        const current: [string, string, string] = h.equippedSkillIds
          ? [...h.equippedSkillIds]
          : [...tpl.skills]
        current[action.slot] = action.skillId
        return { ...h, equippedSkillIds: current as [string, string, string] }
      })
      return { ...state, heroes }
    }
    case "BATCH_COMBAT_REWARDS": {
      // Apply ALL combat rewards in a single state update — eliminates 6-8 intermediate re-renders
      const { combat, isTowerCombat, isWatchMode } = action
      if (combat.ended !== "victory" || !combat.rewards) return state

      let { gold, gems, xp, items } = combat.rewards
      let ns = state

      // Skill tree: gold & xp bonus
      const _stp = computeSkillTreePassives(ns.skillTree?.nodes ?? {})
      if (_stp.goldBonusPct > 0) gold = Math.round(gold * (1 + _stp.goldBonusPct))
      if (_stp.xpBonusPct > 0) xp = Math.round(xp * (1 + _stp.xpBonusPct))

      // Stage Treasury (Ngân Khố Ải) + Distance-based replay reward scaling.
      // First-time clear of a new stage always grants 100% full rewards.
      // Stage 1 allows 15 runs per 3-day resupply cycle; all other stages allow 10.
      const isReplay = !isTowerCombat && combat.stage <= (ns.clearedStage ?? 0)
      if (isReplay || isWatchMode) {
        const maxRuns = combat.stage === 1 ? 15 : 10
        const treasuryMap = { ...(ns.stageTreasuryUsed ?? {}) }
        const usedRuns = treasuryMap[combat.stage] ?? 0

        if (usedRuns >= maxRuns) {
          gold = 0
          gems = 0
          xp = 0
          items = []
          toast.warning(
            `Ngân sách của ải ${combat.stage} đang hết, vui lòng quay lại sau khi người tiếp tế đến.`,
            { duration: 4500 },
          )
        } else {
          const stageGap = Math.max(0, (ns.clearedStage ?? 0) - combat.stage)
          const goldXpMult = stageGap <= 4 ? 0.50 : stageGap <= 8 ? 0.30 : 0.15
          const gemMult = stageGap <= 4 ? 0.50 : stageGap <= 8 ? 0.30 : 0

          gold = Math.floor(gold * goldXpMult)
          xp = Math.floor(xp * goldXpMult)
          gems = gemMult <= 0 ? 0 : Math.floor(gems * gemMult)
          items = [] // no item drops on replay/watch

          const nextUsed = usedRuns + 1
          treasuryMap[combat.stage] = nextUsed
          ns = { ...ns, stageTreasuryUsed: treasuryMap }

          if (nextUsed >= maxRuns) {
            toast.warning(
              `Ngân sách của ải ${combat.stage} đã hết (${maxRuns}/${maxRuns} lượt), vui lòng quay lại sau khi người tiếp tế đến.`,
              { duration: 4500 },
            )
          }
        }
      }

      // Tower: only grant resources at milestone floors (10, 20, 30...) — each only once
      if (isTowerCombat) {
        const floor = ns.towerState?.floor ?? 0
        const isMilestone = floor > 0 && floor % 10 === 0
        const alreadyClaimed = (ns.towerClaimedMilestones ?? []).includes(floor)
        if (!isMilestone || alreadyClaimed) {
          // Non-milestone floor: no gold/gems/items; small XP only
          gold = 0; gems = 0; items = []
          xp = Math.floor(xp / 3)
        } else {
          // Milestone: generous scaling reward, claimable only once
          const tier = Math.floor(floor / 10)
          gold = 500 * tier + 200
          gems = 10 * tier
          xp = xp * 2
          ns = { ...ns, towerClaimedMilestones: [...(ns.towerClaimedMilestones ?? []), floor] }
        }
      }

      // ── Win Streak & Perfect Streak bonuses ─────────────────────────────
      // Điều kiện TÍNH STREAK (phải đáp ứng TẤT CẢ):
      //   1. challengeRatio >= 0.75  → trận thực sự (địch lv >= 75% ta)
      //   2. Không farm cùng tầng quá nhiều lần (streakSameStageCount <= STREAK_MAX_SAME_STAGE)
      //   3. Chơi lại tầng cũ được phép nếu địch vẫn >= 75% level ta
      //
      // Điều kiện PHÁ STREAK:
      //   1. Thua trận (APPLY_DEFEAT_PENALTY → reset)
      //   2. Tầng quá dễ (ratio < 0.75) — kể cả khi replay
      //   3. Farm cùng tầng > STREAK_MAX_SAME_STAGE lần
      // ──────────────────────────────────────────────────────────────────────
      let totalBonusGems = 0
      if (!isWatchMode && !isTowerCombat) {
        const hadDeaths = combat.units.some(u => u.side === "player" && u.hp <= 0)

        // Tính average level đội hình player hiện tại
        const teamHeroes = ns.heroes.filter(h => ns.team.includes(h.uid))
        const playerAvgLevel = teamHeroes.length > 0
          ? teamHeroes.reduce((sum, h) => sum + h.level, 0) / teamHeroes.length
          : 1

        // Địch level theo công thức generateEnemyTeam
        const enemyLevel = Math.max(1, Math.floor(combat.stage * 1.3))

        // Tỉ lệ sức mạnh địch / ta (theo level)
        const challengeRatio = enemyLevel / playerAvgLevel

        // Ngưỡng: địch phải đạt ít nhất 75% level trung bình của ta
        const isChallenge = challengeRatio >= 0.75

        // Kiểm tra farming: cùng tầng liên tiếp quá nhiều lần
        const lastStage   = ns.streakLastStage ?? -1
        const sameCount   = ns.streakSameStageCount ?? 0
        const isSameStage = combat.stage === lastStage
        const newSameCount = isSameStage ? sameCount + 1 : 1
        const isFarming    = newSameCount > STREAK_MAX_SAME_STAGE

        if (!isChallenge) {
          // Tầng quá dễ → reset streak (kể cả replay nếu địch quá yếu)
          if ((ns.winStreak ?? 0) > 0 || (ns.perfectStreak ?? 0) > 0) {
            ns = { ...ns, winStreak: 0, perfectStreak: 0, streakLastStage: combat.stage, streakSameStageCount: newSameCount }
          } else {
            ns = { ...ns, streakLastStage: combat.stage, streakSameStageCount: newSameCount }
          }
        } else if (isFarming) {
          // Farm cùng tầng quá nhiều → reset streak
          if ((ns.winStreak ?? 0) > 0 || (ns.perfectStreak ?? 0) > 0) {
            ns = { ...ns, winStreak: 0, perfectStreak: 0, streakLastStage: combat.stage, streakSameStageCount: newSameCount }
          } else {
            ns = { ...ns, streakLastStage: combat.stage, streakSameStageCount: newSameCount }
          }
        } else {
          // ✅ Trận hợp lệ — tính streak (kể cả replay nếu địch đủ mạnh)
          const newWinStreak  = (ns.winStreak  ?? 0) + 1
          const newPerfStreak = hadDeaths ? 0 : (ns.perfectStreak ?? 0) + 1

          // Gold multiplier from streak — add only to `gold` variable here.
          const mult = streakGoldMultiplier(newWinStreak)
          const streakGoldExtra = mult > 1 ? Math.round(gold * (mult - 1)) : 0
          if (streakGoldExtra > 0) {
            gold += streakGoldExtra
          }

          // Gem bonus từ streak + perfect
          totalBonusGems = streakGemBonus(newWinStreak) + perfectGemBonus(newPerfStreak)
          if (totalBonusGems > 0) {
            ns = { ...ns, gems: ns.gems + totalBonusGems }
          }

          ns = { ...ns, winStreak: newWinStreak, perfectStreak: newPerfStreak, streakLastStage: combat.stage, streakSameStageCount: newSameCount }
        }
      }

      // ── Event multipliers ──────────────────────────────────────────
      const goldMult = getGoldRewardMultiplier(ns)
      const gemMult  = getGemRewardMultiplier(ns)
      const xpMult   = getPlayerXpMultiplier(ns)
      const heroXpMult = getHeroXpMultiplier(ns)
      const dropMult = getItemDropMultiplier(ns)

      if (!isReplay && !isTowerCombat) {
        gold  = Math.round(gold  * goldMult)
        gems  = Math.round(gems  * gemMult)
        xp    = Math.round(xp    * xpMult)
        if (dropMult > 1) items = [...items, ...items] // x2 items
      }

      // Gold & gems
      ns = { ...ns, gold: ns.gold + gold }
      if (gems) ns = { ...ns, gems: ns.gems + gems }
      // Player XP + level up
      let newXp = ns.xp + xp
      let newLevel = ns.level
      let newStatPoints = ns.statPoints
      let newSkillPoints = ns.skillPoints
      while (newXp >= playerXpToNextLevel(newLevel)) {
        newXp -= playerXpToNextLevel(newLevel)
        newLevel++
        newStatPoints += 3
        newSkillPoints += 1
      }
      ns = { ...ns, xp: newXp, level: newLevel, statPoints: newStatPoints, skillPoints: newSkillPoints }

      // Hero XP (với hero_blessing multiplier)
      const nextClearedStage = !isTowerCombat && !isWatchMode
        ? Math.max(ns.clearedStage, combat.stage)
        : ns.clearedStage
      const maxHeroLv = getHeroMaxLevel(newLevel, nextClearedStage)
      const heroXpGain = Math.round(xp * heroXpMult)
      const updatedHeroes = ns.heroes.map(h => {
        if (!ns.team.includes(h.uid)) return h
        if (h.level >= maxHeroLv) return h
        const tpl = HEROES_BY_ID[h.templateId]
        const rarity = tpl?.rarity
        let hXp = h.xp + heroXpGain
        let hLv = h.level
        const prevHLv = h.level
        while (hLv < maxHeroLv && hXp >= xpToNextLevel(hLv, rarity)) {
          hXp -= xpToNextLevel(hLv, rarity)
          hLv++
        }
        if (hLv >= maxHeroLv) {
          hXp = Math.min(hXp, xpToNextLevel(hLv, rarity) - 1)
        }
        const combatPts = heroSkillPointsForLevel(hLv) - heroSkillPointsForLevel(prevHLv)
        const updatedSkillPts = (h.heroSkillPoints ?? 0) + Math.max(0, combatPts)
        return { ...h, xp: hXp, level: hLv, heroSkillPoints: updatedSkillPts }
      })
      ns = { ...ns, heroes: updatedHeroes }

      // Inventory items (roll equipment instances cleanly with unique uids)
      if (items.length > 0) {
        let newInventory = ns.inventory
        for (const { itemId, quantity } of items) {
          newInventory = appendItemToInventory(newInventory, itemId, quantity)
        }
        ns = { ...ns, inventory: newInventory }
      }

      // Stage advancement or tower
      if (!isTowerCombat) {
        const nextStage = combat.stage + 1
        ns = {
          ...ns,
          // Watch mode: don't push currentStage past what player has manually cleared
          currentStage: isWatchMode ? ns.currentStage : nextStage,
          highestStage: Math.max(ns.highestStage, nextStage),
          // clearedStage: only update when player manually wins (not watch mode)
          clearedStage: isWatchMode ? ns.clearedStage : Math.max(ns.clearedStage, combat.stage),
          // Clear cached enemy team so the next stage generates fresh enemies
          cachedEnemyTeam: null,
          // Reset scoutedStage — player won, so re-scout is now unlocked for next stage
          scoutedStage: null,
          // Snapshot exact granted rewards onto combat so Victory modal matches ledger & true replay state
          combat: ns.combat
            ? {
                ...ns.combat,
                appliedRewards: {
                  gold,
                  gems: gems + totalBonusGems,
                  xp,
                  items,
                  isHalved: isReplay || isWatchMode,
                },
              }
            : ns.combat,
        }
      } else {
        // Infinite Tower: skip post-victory UI — auto-advance to next floor immediately
        if (ns.towerState) {
          const nextFloor = ns.towerState.floor + 1
          const newRecord = Math.max(ns.towerRecord ?? 0, ns.towerState.floor)
          ns = {
            ...ns,
            towerRecord: newRecord,
            towerState: {
              ...ns.towerState,
              floor: nextFloor,
              pendingHeal: false,
              pendingSwapHeroUid: null,
              pendingSwapSlot: null,
              postVictoryStep: null,
            },
            combat: null,
          }
        }
      }

      // Increment career battlesWon (in-game day now advances every 10 real-time minutes)
      ns = { ...ns, battlesWon: ns.battlesWon + 1 }

      // Quest: battle win tracking
      const qs = ns.questState
      if (qs) {
        const killedRarities = combat.units.filter(u => u.side === "enemy" && u.hp <= 0).map(u => u.rarity)
        const hadDeaths = combat.units.some(u => u.side === "player" && u.hp <= 0)
        // killStreak chỉ tăng nếu tầng là thử thách thực sự (địch >= 75% level ta)
        // Tầng quá dễ hoặc chơi lại tầng đã clear → reset về 0
        const teamHeroesKS2 = ns.heroes.filter(h => ns.team.includes(h.uid))
        const playerAvgLvKS2 = teamHeroesKS2.length > 0
          ? teamHeroesKS2.reduce((s, h) => s + h.level, 0) / teamHeroesKS2.length : 1
        const enemyLvKS2 = Math.max(1, Math.floor(combat.stage * 1.3))
        const isChallengeKS2 = (enemyLvKS2 / playerAvgLvKS2) >= 0.75
        // Chơi lại tầng cũ được phép tính streak nếu địch vẫn tương đương (>= 75% level ta)
        const newKillStreak = isChallengeKS2 ? (qs.killStreak ?? 0) + 1 : 0
        const newConsecutiveWins = (qs.consecutiveWins ?? 0) + 1
        const newNoDeathStreak = hadDeaths ? 0 : (qs.noDeathStreak ?? 0) + 1
        const totalKills = killedRarities.length
        const questActive = qs.active.map(q => {
          if (q.completed) return q
          let obj = { ...q.objective }
          switch (obj.type) {
            case "kill_total": obj = { ...obj, current: obj.current + totalKills }; break
            case "kill_streak": obj = { ...obj, current: newKillStreak }; break
            case "kill_monster_rarity": {
              const minRank = rarityRank(obj.rarity)
              const matching = killedRarities.filter(r2 => rarityRank(r2) >= minRank).length
              obj = { ...obj, current: obj.current + matching }; break
            }
            case "win_no_deaths": obj = hadDeaths ? { ...obj, current: 0 } : { ...obj, current: obj.current + 1 }; break
            case "win_consecutive": obj = { ...obj, current: newConsecutiveWins }; break
            case "collect_gold": obj = { ...obj, current: obj.current + gold }; break
            default: break
          }
          return { ...q, objective: obj }
        })
        ns = { ...ns, questState: { ...qs, active: questActive, killStreak: newKillStreak, noDeathStreak: newNoDeathStreak, consecutiveWins: newConsecutiveWins } }
      }

      return ns
    }
  }
  return state
}

// ============================================================
// Provider
// ============================================================

type GameActions = {
  dispatch: React.Dispatch<Action>
  // Convenience operations (mutate state via dispatch + side-effects)
  rollHero: (count: 1 | 10) => void
  rollHeroGold: (count: 1 | 10) => void
  digArtifact: (count?: 1 | 10 | 100) => void
  buyItem: (itemId: string) => void
  buyShopItem: (kind: import("@/lib/game/types").ShopKind, itemIndex: number) => void
  restockShop: (kind: import("@/lib/game/types").ShopKind) => void
  buyPremiumShopItem: (itemIndex: number) => void
  restockPremiumShop: () => void
  sellItem: (uid: string, quantity?: number) => void
  sellItemsBulk: (uids: string[]) => void
  toggleItemLock: (uid: string) => void
  useLuckPotion: (uid: string, tier: 1 | 2 | 3) => void
  setAutoSellRarities: (rarities: Rarity[]) => void
  equipBest: (heroUid: string) => void
  startCombat: () => void
  startWatchCombat: () => void // AI controls both sides
  startTrainingCombat: (teamUids: (string | null)[], teamRows: BattleRow[], config: TrainingRoomConfig, spawnInitialBot?: boolean) => void
  trainingSpawnDummy: (dummyConfig: TrainingDummyConfig) => void
  trainingSpawnBot: (botConfig: TrainingBotConfig) => void
  trainingHealPlayerTeam: () => void
  trainingResetDummyStats: () => void
  trainingClearUnits: (target: "dummies" | "bots" | "all") => void
  trainingSetHeroSlot: (slotIndex: number, selection: TrainingHeroSelection | null) => void
  trainingToggleHeroRow: (slotIndex: number) => void
  trainingSetHeroLevel: (target: { unitUid: string } | "all", level: number | null) => void
  trainingToggleNoCooldown: () => void
  startPvpCombat: (
    opponentHeroes: OwnedHero[],
    opponentStats: GameState["playerStats"],
    sessionId?: string,
    opponentUsername?: string,
    myUsername?: string,
    isPlayer2?: boolean,
    initialCombat?: CombatState,
  ) => void
  setTeamRow: (slot: number, row: BattleRow) => void
  setReserveSlot: (slot: number, uid: string | null) => void
  setReserveRow: (slot: number, row: BattleRow) => void
  // Combat actions
  combatChooseSkill: (skillIndex: 0 | 1 | 2, targetUid: string | null) => void
  combatBasicAttack: (targetUid: string) => void
  combatUsePotion: (inventoryItemUid: string, targetUid: string) => void
  combatFlee: () => void
  combatSkipTurn: () => void
  combatChangeRow: (unitUid: string) => void
  // Misc
  resetGame: (opts?: { silent?: boolean }) => void
  resetHeroSkills: (uid: string) => void
  resetPlayerStats: () => void
  unlockHeroSkill: (uid: string, skillId: string) => void
  claimAllQuests: () => void
  // Blessings & Pacts
  rollShardsWithGems: () => void
  rollShardsWithGold: () => void
  equipBlessingPact: (heroUid: string, blessingPactId: string) => void
  unequipBlessingPact: (heroUid: string) => void
  // Tower
  towerStartRun: () => void
  towerStartFloorCombat: () => void
  towerGiveUp: () => void
  towerContinue: () => void
}

// Legacy combined type for backward compatibility
type GameContextValue = { state: GameState } & GameActions

// ============================================================
// localStorage key management — per-user to prevent cross-account data bleed
// ============================================================
const BASE_STORAGE_KEY = "aetheria-save-v1"
let _currentStorageKey = BASE_STORAGE_KEY

export function setStorageUsername(username: string | null) {
  _currentStorageKey = username
    ? `${BASE_STORAGE_KEY}:${username.trim().toLowerCase()}`
    : BASE_STORAGE_KEY
}

export function getStorageKey() { return _currentStorageKey }

// Split into two contexts: state changes frequently, actions never change after mount
const GameStateContext = createContext<GameState | null>(null)
interface _GameStore { subscribe: (cb: () => void) => () => void; getSnapshot: () => GameState }
const GameStoreContext = createContext<_GameStore | null>(null)
const GameActionsContext = createContext<GameActions | null>(null)

// Legacy combined context — kept for backward compat with useGame()
const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined as unknown as GameState, createInitialState)

  // ── useSyncExternalStore subscriber infra ─────────────────────────
  const _subsRef = useRef<Set<() => void>>(new Set())
  const _stateRef = useRef<GameState>(state)
  _stateRef.current = state
  const _subscribe = useCallback((cb: () => void) => {
    _subsRef.current.add(cb); return () => { _subsRef.current.delete(cb) }
  }, [])
  const _getSnapshot = useCallback((): GameState => _stateRef.current, [])
  useEffect(() => { _subsRef.current.forEach(cb => cb()) }, [state])

  // ── AI Web Worker infra ────────────────────────────────────────────
  const _aiWorkerRef = useRef<Worker | null>(null)
  const _aiWorkerIdRef = useRef(0)
  const _aiCbsRef = useRef<Map<number, (a: ReturnType<typeof aiChooseAction>) => void>>(new Map())
  useEffect(() => {
    try {
      const w = new Worker(new URL('../engine/ai.worker.ts', import.meta.url), { type: 'module' })
      w.onmessage = (e: MessageEvent<{ id: number; action: ReturnType<typeof aiChooseAction> }>) => {
        const cb = _aiCbsRef.current.get(e.data.id)
        if (cb) { cb(e.data.action); _aiCbsRef.current.delete(e.data.id) }
      }
      w.onerror = () => { _aiWorkerRef.current = null }
      _aiWorkerRef.current = w
    } catch { _aiWorkerRef.current = null }
    return () => { _aiWorkerRef.current?.terminate(); _aiWorkerRef.current = null }
  }, [])
  const _aiAsync = useCallback(
    (combat: CombatState, unit: BattleUnit): Promise<ReturnType<typeof aiChooseAction>> => {
      const w = _aiWorkerRef.current
      if (!w) return Promise.resolve(aiChooseAction(combat, unit))
      return new Promise(resolve => {
        const id = ++_aiWorkerIdRef.current
        _aiCbsRef.current.set(id, resolve)
        const leanCombat: CombatState = {
          ...combat,
          log: [],
          reserveUnits: [],
          enemyReserveUnits: [],
        }
        w.postMessage({ id, combat: leanCombat, unit })
        setTimeout(() => {
          if (_aiCbsRef.current.has(id)) { _aiCbsRef.current.delete(id); resolve(aiChooseAction(combat, unit)) }
        }, 500)
      })
    }, []
  )
  const loadedRef = useRef(false)

  // Load from localStorage once on mount
  // Note: getStorageKey() returns the correct per-user key because
  // use-cloud-save calls setStorageUsername() synchronously before this effect fires
  // (child effects fire before parent effects in React)
  useEffect(() => {
    if (loadedRef.current) return
    loadedRef.current = true
    try {
      const raw = window.localStorage.getItem(getStorageKey())
      if (raw) {
        const parsed = JSON.parse(raw) as GameState
        if (parsed && parsed.heroes && parsed.team) {
          dispatch({ type: "LOAD", payload: parsed })
        }
      }
    } catch { /* ignore */ }
    setTimeout(() => dispatch({ type: "INIT_QUESTS" }), 50)
  }, [])

  // Real-time 10-minute day cycle ticker
  useEffect(() => {
    const checkAndAdvanceDay = () => {
      const st = _stateRef.current
      const now = Date.now()
      if (getDayCycleProgress(st.dayStartedAt ?? now, now).isDue) {
        const nextDay = (st.currentDay ?? 1) + 1
        dispatch({ type: "SYNC_REALTIME_DAY", now })
        if (!st.combat) {
          const lastTreasuryDay = st.stageTreasuryLastResupplyDay ?? 1
          const resupplied = nextDay - lastTreasuryDay >= 3
          toast.info(
            resupplied
              ? `🌅 Ngày ${nextDay} bắt đầu! Cửa hàng, Raid, Sự Kiện & Ngân Khố Ải đã được tiếp tế.`
              : `🌅 Ngày ${nextDay} bắt đầu! Cửa hàng, Raid & Sự Kiện đã làm mới.`,
            { duration: 4000 },
          )
        }
      }
    }
    checkAndAdvanceDay()
    const id = window.setInterval(checkAndAdvanceDay, 1000)
    return () => window.clearInterval(id)
  }, [state.dayStartedAt])

  // Persist on change — debounced 2s, skip when only transient combat state changed
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const persistFingerprintRef = useRef("")
  const prevSaveStateRef = useRef<GameState | null>(null)
  useEffect(() => {
    const prev = prevSaveStateRef.current
    if (prev && isPersistentStateEqual(prev, state)) return
    prevSaveStateRef.current = state
    let heroSummary = ""
    for (let i = 0; i < state.heroes.length; i++) {
      const h = state.heroes[i]
      const skLevels = (h.skillLevels ?? []).join(",")
      const bonusLevels = h.bonusSkillLevels
        ? Object.keys(h.bonusSkillLevels).sort().map(k => `${k}:${h.bonusSkillLevels![k]}`).join(",")
        : ""
      heroSummary += [
        h.uid,
        h.level,
        h.xp,
        h.heroSkillPoints ?? 0,
        h.blessingPactId ?? "",
        skLevels,
        bonusLevels,
        (h.unlockedSkills ?? []).join(","),
        (h.equippedSkillIds ?? []).join(","),
        h.equipment.weapon ?? "",
        h.equipment.armor ?? "",
        h.equipment.trinket ?? "",
        h.equipmentInvUid?.weapon ?? "",
        h.equipmentInvUid?.armor ?? "",
        h.equipmentInvUid?.trinket ?? "",
      ].join(":") + ";"
    }
    let invHash = ""
    for (let i = 0; i < state.inventory.length; i++) {
      const it = state.inventory[i]
      invHash += `${it.uid}:${it.itemId}:${it.quantity}:${it.locked ? 1 : 0}:${it.innate?.stat ?? ""}:${it.innate?.value ?? 0}:${it.innate?.isPct ? 1 : 0};`
    }
    const questHash = state.questState
      ? JSON.stringify({
          a: state.questState.active,
          c: state.questState.completed,
          ks: state.questState.killStreak,
          nd: state.questState.noDeathStreak,
          cw: state.questState.consecutiveWins,
        })
      : ""
    const skillNodesHash = state.skillTree?.nodes
      ? Object.keys(state.skillTree.nodes).sort().map(k => `${k}:${state.skillTree.nodes[k]}`).join(",")
      : ""
    const statsHash = state.playerStats
      ? `${state.playerStats.attackBonus},${state.playerStats.defenseBonus},${state.playerStats.hpBonus},${state.playerStats.magicBonus},${state.playerStats.speedBonus},${state.playerStats.critBonus}`
      : ""
    const towerHash = state.towerState
      ? `${state.towerState.floor}:${state.towerState.postVictoryStep ?? ""}:${state.towerState.pendingHeal ? 1 : 0}:${state.towerState.pendingSwapHeroUid ?? ""}:${state.towerState.pendingSwapSlot ?? ""}`
      : "null"
    const eventsHash = (state.activeEvents ?? []).map(e => `${e.eventId}:${e.dayRolled}`).join(",")
    const pityHash = state.gachaPity
      ? `${state.gachaPity.gemSinceLegendary},${state.gachaPity.gemSinceMythic},${state.gachaPity.goldSinceEpic}`
      : ""
    const luckHash = state.luckBuff ? `${state.luckBuff.tier}:${state.luckBuff.rollsLeft}` : "0"
    const shopHash = state.shopStock
      ? `w${state.shopStock.weapon?.items?.length ?? 0}d${state.shopStock.weapon?.dayNumber ?? 0}|a${state.shopStock.armor?.items?.length ?? 0}|t${state.shopStock.trinket?.items?.length ?? 0}|p${state.shopStock.potion?.items?.length ?? 0}|pr${state.premiumShopStock?.items?.length ?? 0}`
      : ""
    const fingerprint = [
      state.gold,
      state.gems,
      state.blessingShards ?? 0,
      state.pactShards ?? 0,
      state.level,
      state.xp,
      state.statPoints,
      state.skillPoints,
      statsHash,
      skillNodesHash,
      state.heroes.length,
      heroSummary,
      invHash,
      state.team.join(","),
      (state.teamRows ?? []).join(","),
      (state.teamReserve ?? []).join(","),
      (state.teamReserveRows ?? []).join(","),
      state.highestStage,
      state.currentStage,
      state.clearedStage,
      state.scoutedStage ?? "",
      state.totalRolls,
      state.totalDigs,
      state.battlesWon,
      state.raidBattlesUsed ?? 0,
      state.raidResetAtBattle ?? 5,
      towerHash,
      state.towerRecord ?? 0,
      (state.towerClaimedMilestones ?? []).join(","),
      questHash,
      shopHash,
      eventsHash,
      state.daysSinceLastEvent ?? 0,
      state.currentDay ?? 1,
      state.dayStartedAt ?? 0,
      luckHash,
      (state.autoSellRarities ?? []).join(","),
      pityHash,
      state.winStreak ?? 0,
      state.perfectStreak ?? 0,
      state.streakLastStage ?? -1,
      state.streakSameStageCount ?? 0,
      state.battleHistory?.length ?? 0,
      state.battleHistory?.[0]?.id ?? "",
    ].join("|")
    if (fingerprint === persistFingerprintRef.current) return
    persistFingerprintRef.current = fingerprint

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    let idleId: number | null = null
    const flushSave = () => {
      try {
        // Don't persist active combat or cached enemy team — both are transient
        const { combat: _combat, cachedEnemyTeam: _cache, ...persistable } = state
        window.localStorage.setItem(getStorageKey(), JSON.stringify(persistable))
      } catch {
        // ignore quota errors
      }
    }
    saveTimerRef.current = setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        idleId = (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(flushSave, { timeout: 1500 })
      } else {
        flushSave()
      }
    }, 2000)
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
      if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
        (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId)
      }
    }
  }, [state])

  // ============================================================
  // Operations
  // ============================================================

  const rollHero = useCallback(
    (count: 1 | 10) => {
      // Gem banner: x1=50, x10=450
      const baseCost = count === 1 ? SUMMON_COST_GEM.single : SUMMON_COST_GEM.ten
      const priceMult = getEventPriceMultiplier(state)
      const cost = Math.round(baseCost * priceMult)
      if (state.heroes.length + count > MAX_HERO_ROSTER) {
        toast.error(`Kho tướng đã đầy (${state.heroes.length}/${MAX_HERO_ROSTER}). Hãy giải tán bớt tướng trước khi triệu hồi!`)
        return
      }
      if (state.gems < cost) {
        toast.error("Không đủ Đá Quý.")
        return
      }
      dispatch({ type: "ADD_GEMS", amount: -cost })
      const ids: string[] = []
      const baseLuckMult = state.luckBuff ? [1, 1.25, 1.50, 1.75][state.luckBuff.tier] : 1
      const celestialMult = getGachaLuckMultiplier(state)
      const luckMult = baseLuckMult * celestialMult
      const baseRates = luckMult > 1 ? applyLuckToRates(HERO_GACHA_RATES, luckMult) : HERO_GACHA_RATES
      const maxSummonRarity = getUnlockedSummonMaxRarity(state.clearedStage ?? 0)
      const maxSummonRank = rarityRank(maxSummonRarity)
      const canRollMythic = maxSummonRank >= rarityRank("mythic")
      const gatedRates = applyBannerGateToRates(baseRates, maxSummonRarity)

      // Pity — đúng tỉ lệ: legendary 0.5% → expected 200 → hard pity 200 (soft 150)
      //                      mythic 0.05% → expected 2000 → hard pity 2000 (soft 1500)
      // Soft pity legendary: pull 150→199, +1%/pull  → pull 150=1%, pull 200=guaranteed
      // Soft pity mythic:    pull 1500→1999, +0.1%/pull → pull 1500=0.1%, pull 2000=guaranteed
      let { gemSinceLegendary, gemSinceMythic } = (state.gachaPity ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 })

      for (let i = 0; i < count; i++) {
        gemSinceLegendary++
        if (canRollMythic) gemSinceMythic++
        let rarity = rollRarity(gatedRates) as Rarity

        // Hard pity
        if (canRollMythic && gemSinceMythic >= 2000 && rarityRank(rarity) < rarityRank("mythic" as Rarity)) {
          rarity = "mythic"
        } else if (gemSinceLegendary >= 200 && rarityRank(rarity) < rarityRank("legendary" as Rarity)) {
          rarity = "legendary"
        }
        // Soft pity legendary: pull 150→199, +1%/pull
        else if (gemSinceLegendary >= 150 && rarityRank(rarity) < rarityRank("legendary" as Rarity)) {
          const softBoost = (gemSinceLegendary - 149) * 0.01
          if (Math.random() < Math.min(softBoost, 1)) rarity = "legendary"
        }
        // Soft pity mythic: pull 1500→1999, +0.1%/pull
        else if (canRollMythic && gemSinceMythic >= 1500 && rarityRank(rarity) < rarityRank("mythic" as Rarity)) {
          const softBoost = (gemSinceMythic - 1499) * 0.001
          if (Math.random() < Math.min(softBoost, 1)) rarity = "mythic"
        }

        // Multi-pull safety: pull cuối đảm bảo epic+
        if (count === 10 && i === count - 1 && rarityRank(rarity) < 2) rarity = "epic"

        // Gate safety clamp
        if (rarityRank(rarity) > maxSummonRank) {
          rarity = maxSummonRarity
        }

        // Reset pity khi đạt milestone
        if (rarityRank(rarity) >= rarityRank("mythic" as Rarity)) {
          gemSinceMythic = 0; gemSinceLegendary = 0
        } else if (rarityRank(rarity) >= rarityRank("legendary" as Rarity)) {
          gemSinceLegendary = 0
        }

        const pool = HEROES_BY_RARITY[rarity] || []
        const tpl = pool[Math.floor(Math.random() * pool.length)]
        if (tpl) ids.push(tpl.id)
      }

      dispatch({ type: "UPDATE_GACHA_PITY", gem: { gemSinceLegendary, gemSinceMythic } })
      if (state.luckBuff) {
        const newRollsLeft = state.luckBuff.rollsLeft - count
        dispatch({ type: "SET_LUCK_BUFF_ROLLS", rollsLeft: Math.max(0, newRollsLeft) })
      }
      dispatch({ type: "ADD_HEROES", templateIds: ids })
      dispatch({ type: "QUEST_ON_RECRUIT", count: ids.length })
    },
    [state.gems, state.heroes.length, state.activeEvents, state.luckBuff, state.gachaPity, state.clearedStage],
  )

  const rollHeroGold = useCallback(
    (count: 1 | 10) => {
      // Gold banner: x1=1000g, x10=9000g
      const baseCost = count === 1 ? SUMMON_COST_GOLD.single : SUMMON_COST_GOLD.ten
      const priceMult = getEventPriceMultiplier(state)
      const cost = Math.round(baseCost * priceMult)
      if (state.heroes.length + count > MAX_HERO_ROSTER) {
        toast.error(`Kho tướng đã đầy (${state.heroes.length}/${MAX_HERO_ROSTER}). Hãy giải tán bớt tướng trước khi triệu hồi!`)
        return
      }
      if (state.gold < cost) {
        toast.error("Không đủ vàng.")
        return
      }
      dispatch({ type: "ADD_GOLD", amount: -cost })
      const ids: string[] = []
      const baseLuckMult = state.luckBuff ? [1, 1.25, 1.50, 1.75][state.luckBuff.tier] : 1
      const celestialMult = getGachaLuckMultiplier(state)
      const luckMult = baseLuckMult * celestialMult
      const rates = luckMult > 1 ? applyLuckToRates(HERO_GACHA_RATES_GOLD, luckMult) : HERO_GACHA_RATES_GOLD

      // Epic 7% → hard pity 50, soft pity 35→50 (+7%/pull)
      let { goldSinceEpic } = (state.gachaPity ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 })

      for (let i = 0; i < count; i++) {
        goldSinceEpic++
        let rarity = rollRarity(rates) as Rarity

        // Hard pity pull 50 → đảm bảo epic
        if (goldSinceEpic >= 50 && rarityRank(rarity) < 2) {
          rarity = "epic"
        }
        // Soft pity pull 35→49, +7% mỗi pull
        else if (goldSinceEpic >= 35 && rarityRank(rarity) < 2) {
          const softBoost = (goldSinceEpic - 34) * 0.07
          if (Math.random() < Math.min(softBoost, 1)) rarity = "epic"
        }

        // Multi-pull safety: pull cuối đảm bảo hiếm+
        if (count === 10 && i === count - 1 && rarityRank(rarity) < 1) rarity = "rare"

        if (rarityRank(rarity) >= 2) goldSinceEpic = 0

        const pool = HEROES_BY_RARITY[rarity] || []
        const tpl = pool[Math.floor(Math.random() * pool.length)]
        if (tpl) ids.push(tpl.id)
      }

      dispatch({ type: "UPDATE_GACHA_PITY", gold: { goldSinceEpic } })
      if (state.luckBuff) {
        const newRollsLeft = state.luckBuff.rollsLeft - count
        dispatch({ type: "SET_LUCK_BUFF_ROLLS", rollsLeft: Math.max(0, newRollsLeft) })
      }
      dispatch({ type: "ADD_HEROES", templateIds: ids })
      dispatch({ type: "QUEST_ON_RECRUIT", count: ids.length })
    },
    [state.gold, state.heroes.length, state.activeEvents, state.luckBuff, state.gachaPity],
  )

  const digArtifact = useCallback(
    (count: 1 | 10 | 100 = 1) => {
    const cost = 60
    const totalCost = cost * count
    if (state.gold < totalCost) {
      toast.error(`Cần ${totalCost} vàng để đào x${count}.`)
      return
    }
    dispatch({ type: "ADD_GOLD", amount: -totalCost })
    const maxDigRarity = getUnlockedSummonMaxRarity(state.clearedStage ?? 0)
    const gatedDigRates = applyBannerGateToRates(DIG_RATES, maxDigRarity)

    if (count === 1) {
      dispatch({ type: "INC_DIG" })
      const result = rollRarity(gatedDigRates)
      if (result === "nothing") {
        dispatch({ type: "PUSH_NOTIFY", text: "Đào trúng đất đá. Không có gì." })
        toast("Không tìm thấy gì có giá trị...", { icon: "🪨" })
        return
      }
      const artifacts = Object.values(ITEMS_BY_ID).filter(
        (i) => i.kind === "artifact" && i.rarity === result,
      )
      const drop = artifacts[Math.floor(Math.random() * artifacts.length)]
      if (drop) {
        dispatch({ type: "ADD_ITEM", itemId: drop.id, quantity: 1 })
        toast.success(`Đào được ${drop.name}!`, {
          description: `${RARITY_LABEL[drop.rarity]} — ${drop.description}`,
        })
      }
    } else {
      // Batch dig: run count times, accumulate results
      const results: Record<string, number> = {}
      let nothingCount = 0
      for (let i = 0; i < count; i++) {
        dispatch({ type: "INC_DIG" })
        const result = rollRarity(gatedDigRates)
        if (result === "nothing") {
          nothingCount++
          continue
        }
        const artifacts = Object.values(ITEMS_BY_ID).filter(
          (i) => i.kind === "artifact" && i.rarity === result,
        )
        const drop = artifacts[Math.floor(Math.random() * artifacts.length)]
        if (drop) {
          results[drop.id] = (results[drop.id] || 0) + 1
        }
      }
      // Dispatch all items found
      for (const [itemId, qty] of Object.entries(results)) {
        dispatch({ type: "ADD_ITEM", itemId, quantity: qty })
      }
      const foundCount = Object.values(results).reduce((a, b) => a + b, 0)
      if (foundCount === 0) {
        toast(`Đào x${count}: Không tìm thấy gì!`, { icon: "🪨" })
      } else {
        const summary = Object.entries(results)
          .map(([id, q]) => `${ITEMS_BY_ID[id]?.name ?? id} ×${q}`)
          .join(", ")
        toast.success(`Đào x${count}: ${foundCount} cổ vật! (${nothingCount} lần trượt)`, {
          description: summary,
        })
      }
    }
  }, [state.gold, state.clearedStage])

  const buyItem = useCallback(
    (itemId: string) => {
      const item = ITEMS_BY_ID[itemId]
      if (!item) return
      const priceMult = getEventPriceMultiplier(state)
      const finalPrice = Math.round(getItemInstancePrice(item) * priceMult)
      if (state.gold < finalPrice) {
        toast.error("Không đủ vàng.")
        return
      }
      dispatch({ type: "ADD_GOLD", amount: -finalPrice })
      dispatch({ type: "ADD_ITEM", itemId, quantity: 1 })
      toast.success(`Mua thành công ${item.name}.`)
    },
    [state.gold, state.activeEvents],
  )

  const buyShopItem = useCallback(
    (kind: import("@/lib/game/types").ShopKind, itemIndex: number) => {
      const stock = state.shopStock?.[kind]
      if (!stock) return
      const si = stock.items[itemIndex]
      if (!si || si.stock <= 0) { toast.error("Hết hàng."); return }
      const item = ITEMS_BY_ID[si.itemId]
      if (!item) return
      const priceMult = getEventPriceMultiplier(state)
      const finalPrice = Math.round(getItemInstancePrice(item, si) * priceMult)
      if (state.gold < finalPrice) { toast.error("Không đủ vàng."); return }
      // Deduct the event-adjusted dynamic price directly
      dispatch({ type: "ADD_GOLD", amount: -finalPrice })
      dispatch({ type: "BUY_SHOP_ITEM_NO_GOLD", kind, itemIndex })
      toast.success(`Mua thành công ${item.name}.`)
    },
    [state.gold, state.shopStock, state.activeEvents],
  )

  const restockShop = useCallback(
    (kind: import("@/lib/game/types").ShopKind) => {
      dispatch({ type: "RESTOCK_SHOP", kind })
      toast.success("Cửa hàng đã được restocked!")
    },
    [],
  )

  const buyPremiumShopItem = useCallback((itemIndex: number) => {
    const stock = state.premiumShopStock
    if (!stock) return
    const si = stock.items[itemIndex]
    if (!si || si.stock <= 0) { toast.error("Hết hàng."); return }
    const tpl = ITEMS_BY_ID[si.itemId]
    if (!tpl) return
    const instancePrice = getItemInstancePrice(tpl, si)
    if (state.gold < instancePrice) { toast.error("Không đủ vàng!"); return }
    dispatch({ type: "BUY_PREMIUM_SHOP_ITEM", itemIndex })
    toast.success(`✨ Mua thành công: ${tpl.name}`)
  }, [state.premiumShopStock, state.gold])

  const restockPremiumShop = useCallback(() => {
    dispatch({ type: "RESTOCK_PREMIUM_SHOP" })
    toast.success("🌟 Cửa Hàng Huyền Bảo đã được làm mới!")
  }, [])

  const sellItem = useCallback((uid: string, quantity = 1) => {
    const inv = state.inventory.find((i) => i.uid === uid)
    if (!inv) return
    if (inv.locked) {
      toast.error("Vật phẩm đang được khóa, hãy mở khóa trước khi bán.")
      return
    }
    const wornBy = state.heroes.find((h) =>
      Object.values(h.equipmentInvUid ?? {}).includes(inv.uid),
    )
    if (wornBy) {
      const heroName = HEROES_BY_ID[wornBy.templateId]?.name ?? "một anh hùng"
      toast.error(`Đang được ${heroName} trang bị — hãy tháo trước khi bán.`)
      return
    }
    const it = ITEMS_BY_ID[inv.itemId]
    const sellQty = Math.max(1, Math.min(quantity, inv.quantity))
    const gain = it ? getItemSellPrice(it, inv) * sellQty : 0
    dispatch({ type: "SELL_ITEM", uid, quantity: sellQty })
    toast.success(`Đã bán ${it?.name}${sellQty > 1 ? ` ×${sellQty}` : ""} (+${gain.toLocaleString()}🪙)`)
  }, [state.inventory, state.heroes])

  const sellItemsBulk = useCallback((uids: string[]) => {
    if (uids.length === 0) return
    const equippedInvUids = new Set(
      state.heroes.flatMap((h) => Object.values(h.equipmentInvUid ?? {})).filter(Boolean),
    )
    const uidSet = new Set(uids)
    let count = 0
    let goldGain = 0
    for (const inv of state.inventory) {
      if (!uidSet.has(inv.uid) || inv.locked || equippedInvUids.has(inv.uid)) continue
      const it = ITEMS_BY_ID[inv.itemId]
      if (!it) continue
      count += inv.quantity
      goldGain += getItemSellPrice(it, inv) * inv.quantity
    }
    if (count === 0) {
      toast.error("Không có vật phẩm hợp lệ để bán (đồ đang khóa hoặc đang mặc được giữ lại).")
      return
    }
    dispatch({ type: "SELL_ITEMS_BULK", uids })
    toast.success(`Đã bán ${count} vật phẩm (+${goldGain.toLocaleString()}🪙)`)
  }, [state.inventory, state.heroes])

  const toggleItemLock = useCallback((uid: string) => {
    const inv = state.inventory.find((i) => i.uid === uid)
    if (!inv) return
    const it = ITEMS_BY_ID[inv.itemId]
    dispatch({ type: "TOGGLE_ITEM_LOCK", uid })
    toast.success(inv.locked ? `Đã mở khóa ${it?.name ?? "vật phẩm"}.` : `Đã khóa ${it?.name ?? "vật phẩm"} (tránh bán nhầm).`)
  }, [state.inventory])

  const useLuckPotion = useCallback((uid: string, tier: 1 | 2 | 3) => {
    const inv = state.inventory.find((i) => i.uid === uid)
    if (!inv || inv.quantity <= 0) return
    const labelMap = { 1: "Nhỏ (+25%)", 2: "Vừa (+50%)", 3: "Lớn (+75%)" }
    dispatch({ type: "USE_LUCK_POTION", uid, tier })
    toast.success(`✨ Thuốc May Mắn ${labelMap[tier]} đã kích hoạt! 100 lần roll tiếp theo được buff.`)
  }, [state.inventory])

  const setAutoSellRarities = useCallback((rarities: Rarity[]) => {
    dispatch({ type: "SET_AUTO_SELL_RARITIES", rarities })
  }, [])

  const equipBest = useCallback((heroUid: string) => {
    const owned = state.heroes.find((h) => h.uid === heroUid)
    if (!owned) return
    const tpl = HEROES_BY_ID[owned.templateId]
    if (!tpl) return

    // Collect inventory uids already used by OTHER heroes
    const usedInvUids = new Set(
      state.heroes
        .filter((h) => h.uid !== heroUid)
        .flatMap((h) => Object.values(h.equipmentInvUid ?? {}))
        .filter(Boolean)
    )
    const usedLegacyItemIds = new Set(
      state.heroes
        .filter((h) => h.uid !== heroUid)
        .flatMap((h) =>
          (["weapon", "armor", "trinket"] as const)
            .map((s) => (!h.equipmentInvUid?.[s] ? h.equipment?.[s] : undefined))
            .filter(Boolean),
        )
    )

    const progression = { clearedStage: state.clearedStage ?? 0, accountLevel: state.level ?? 1 }
    const slots: EquipSlot[] = ["weapon", "armor", "trinket"]
    let upgradedCount = 0

    for (const slot of slots) {
      const curItemId = owned.equipment?.[slot] ?? null
      const curInvUid = owned.equipmentInvUid?.[slot] ?? null
      const curScore = curItemId
        ? scoreItemForHero(owned, tpl, state.inventory, slot, curItemId, curInvUid, progression)
        : -1

      const candidateEntries = state.inventory.filter((i) => {
        const it = ITEMS_BY_ID[i.itemId]
        return (
          it &&
          it.kind === "equip" &&
          it.slot === slot &&
          !usedInvUids.has(i.uid) &&
          !(!i.innate && !i.rolledStats && !i.rolledStatMult && usedLegacyItemIds.has(i.itemId))
        )
      })
      if (candidateEntries.length === 0) continue

      const scored = candidateEntries
        .map((entry) => ({
          entry,
          score: scoreItemForHero(owned, tpl, state.inventory, slot, entry.itemId, entry.uid, progression),
        }))
        .sort((a, b) => b.score - a.score)

      const top = scored[0]
      if (!top) continue
      // Never replace current item with a weaker or identical copy
      if (curInvUid === top.entry.uid) continue
      if (curItemId && top.score <= curScore) continue

      dispatch({
        type: "EQUIP_ITEM",
        heroUid,
        slot,
        itemId: top.entry.itemId,
        invUid: top.entry.uid,
      })
      upgradedCount++
    }

    if (upgradedCount > 0) {
      toast.success(`Đã trang bị ${upgradedCount} món tối ưu nhất cho ${tpl.name}.`)
    } else {
      toast.info(`${tpl.name} đã mặc trang bị tốt nhất hiện có.`)
    }
  }, [state.heroes, state.inventory, state.clearedStage, state.level])

  const startCombat = useCallback(() => {
    const filled = state.team.filter((u) => !!u)
    if (filled.length === 0) {
      toast.error("Hãy chọn ít nhất 1 anh hùng vào đội.")
      return
    }
    const teamRows = state.teamRows ?? []
    const hasFront = state.team.some((u, i) => !!u && teamRows[i] === "front")
    if (!hasFront) {
      toast.error("Đội hình phải có ít nhất 1 tướng ở hàng trước!")
      return
    }
    dispatch({ type: "START_COMBAT" })
  }, [state.team, state.teamRows])

  const startWatchCombat = useCallback(() => {
    const filled = state.team.filter((u) => !!u)
    if (filled.length === 0) {
      toast.error("Hãy chọn ít nhất 1 anh hùng vào đội.")
      return
    }
    const teamRows = state.teamRows ?? []
    const hasFront = state.team.some((u, i) => !!u && teamRows[i] === "front")
    if (!hasFront) {
      toast.error("Đội hình phải có ít nhất 1 tướng ở hàng trước!")
      return
    }
    dispatch({ type: "START_WATCH_COMBAT" })
  }, [state.team, state.teamRows])

  const startTrainingCombat = useCallback((
    teamUids: (string | null)[],
    teamRows: BattleRow[],
    config: TrainingRoomConfig,
    spawnInitialBot = true,
  ) => {
    const valid = teamUids.filter(id => !!id && state.heroes.some(h => h.uid === id))
    if (valid.length === 0) {
      toast.error("Hãy chọn ít nhất 1 tướng trước khi vào Phòng Tập.")
      return
    }
    dispatch({ type: "START_TRAINING_COMBAT", teamUids, teamRows, config, spawnInitialBot })
  }, [state.heroes])
  // Flip combat state perspective: swap "player" and "enemy" unit sides (and victory/defeat)
  // Used so player2 always sees themselves as "player" side
  const flipCombatPerspective = useCallback((cs: import("@/lib/game/types").CombatState): import("@/lib/game/types").CombatState => {
    const flipped = JSON.parse(JSON.stringify(cs)) as import("@/lib/game/types").CombatState
    for (const u of flipped.units) {
      u.side = u.side === "player" ? "enemy" : "player"
    }
    if (flipped.lightMemories) {
      flipped.lightMemories = flipped.lightMemories.map((m) => ({
        ...m,
        side: m.side === "player" ? "enemy" : "player",
      }))
    }
    if (flipped.ended === "victory") flipped.ended = "defeat"
    else if (flipped.ended === "defeat") flipped.ended = "victory"
    // awaitingPlayerInput: true if currently active unit is now on player side
    const activeUid = flipped.order[flipped.activeUnitIndex]
    const activeUnit = flipped.units.find(u => u.uid === activeUid)
    flipped.awaitingPlayerInput = activeUnit?.side === "player"
    return flipped
  }, [])

  // PvP session refs — track active session without causing re-renders
  const pvpSessionIdRef = useRef<string | null>(null)
  const pvpOpponentRef = useRef<string | null>(null)
  const pvpMyUsernameRef = useRef<string | null>(null)
  const pvpUnsubRef = useRef<(() => void) | null>(null)
  const finishCombatRewardsRef = useRef<(combat: CombatState) => void>(() => {})

  const applyRemotePvpSession = useCallback((session: PvpSession) => {
    if (!pvpSessionIdRef.current || session.id !== pvpSessionIdRef.current) return
    const remoteEnded = !!session.combat_state?.ended
    if (session.turn_owner !== pvpMyUsernameRef.current && !remoteEnded) return

    const myRole = pvpMyUsernameRef.current === session.player1 ? "player1" : "player2"
    let nextState: CombatState = {
      ...session.combat_state,
      isPvp: true,
      pvpMyRole: myRole,
    }
    if (myRole === "player2") {
      nextState = flipCombatPerspective(nextState)
      nextState.isPvp = true
      nextState.pvpMyRole = "player2"
    } else {
      const activeUid = nextState.order[nextState.activeUnitIndex]
      const activeUnit = nextState.units.find(u => u.uid === activeUid)
      nextState.awaitingPlayerInput = !nextState.ended && activeUnit?.side === "player"
    }

    const cur = combatRef.current
    if (
      cur &&
      cur.turn === nextState.turn &&
      cur.round === nextState.round &&
      cur.ended === nextState.ended &&
      cur.awaitingPlayerInput === nextState.awaitingPlayerInput &&
      cur.log.length === nextState.log.length
    ) {
      return
    }

    dispatch({ type: "SET_COMBAT", state: nextState })

    if (nextState.ended) {
      pvpSessionIdRef.current = null
      if (pvpUnsubRef.current) { pvpUnsubRef.current(); pvpUnsubRef.current = null }
      if (!cur?.ended) {
        finishCombatRewardsRef.current(nextState)
      }
    }
  }, [flipCombatPerspective])

  const startPvpCombat = useCallback((
    opponentHeroes: OwnedHero[],
    opponentStats: GameState["playerStats"],
    sessionId?: string,
    opponentUsername?: string,
    myUsername?: string,
    isPlayer2?: boolean,
    initialCombat?: CombatState,
  ) => {
    const filled = state.team.filter((u) => !!u)
    if (filled.length === 0) {
      toast.error("Hãy chọn ít nhất 1 anh hùng vào đội trước khi PvP.")
      return
    }
    const teamRows = state.teamRows ?? []
    const hasFront = state.team.some((u, i) => !!u && teamRows[i] === "front")
    if (!hasFront) {
      toast.error("Đội hình phải có ít nhất 1 tướng ở hàng trước!")
      return
    }

    // Store session info for turn sync
    pvpSessionIdRef.current = sessionId ?? null
    pvpOpponentRef.current = opponentUsername ?? null
    pvpMyUsernameRef.current = myUsername ?? null

    // Unsubscribe from any previous session
    if (pvpUnsubRef.current) { pvpUnsubRef.current(); pvpUnsubRef.current = null }

    // Subscribe realtime if we have a session
    if (sessionId) {
      pvpUnsubRef.current = subscribePvpSession(sessionId, applyRemotePvpSession)
    }

    dispatch({
      type: "START_PVP_COMBAT",
      opponentHeroes,
      opponentStats,
      initialCombat,
      isPlayer2,
      hasSession: !!sessionId,
    })
  }, [state.team, state.teamRows, applyRemotePvpSession])

  // ============================================================
  // Combat actions — drives the player turn, then advances AI
  // ============================================================

  const combatRef = useRef(state.combat)
  useEffect(() => { combatRef.current = state.combat }, [state.combat])

  const advanceTurn = useCallback((next: CombatState) => {
    return advanceCombatTurn(next)
  }, [])

  // After applying an action, advance turn & schedule AI step if needed
  // Shared clone helper — avoids repeating the same deep-clone inline everywhere.
  // Only clones units array + unit statuses/cooldowns; log is spread-cloned once.
  const cloneCombat = useCallback((cs: CombatState): CombatState => ({
    ...cs,
    units: cs.units.map((u) => ({
      ...u,
      statuses: u.statuses.slice(),
      cooldowns: u.cooldowns.slice() as [number, number, number],
      itemPassives: u.itemPassives, // immutable ref, no clone needed
    })),
    log: cs.log, // append-only — share the reference; combat.ts always pushes
    order: cs.order.slice(),
    lightMemories: cs.lightMemories ? cs.lightMemories.map((m) => ({ ...m })) : undefined,
    reserveUnits: (cs.reserveUnits ?? []).map((u) => ({
      ...u,
      statuses: u.statuses.slice(),
      cooldowns: u.cooldowns.slice() as [number, number, number],
      itemPassives: u.itemPassives,
    })),
    enemyReserveUnits: (cs.enemyReserveUnits ?? []).map((u) => ({
      ...u,
      statuses: u.statuses.slice(),
      cooldowns: u.cooldowns.slice() as [number, number, number],
      itemPassives: u.itemPassives,
    })),
  }), [])

  const stepAI = useCallback(
    (combat: CombatState, precomputedAction?: ReturnType<typeof aiChooseAction>) => {
      let next = cloneCombat(combat)
      if (next.isPvp || next.ended !== null) return next

      const cur = next.units.find((u) => u.uid === next.order[next.activeUnitIndex]) ?? null
      // Execute strictly ONE AI unit per step so every bot plays its own staggered turn cleanly.
      // Watch mode: AI drives both sides. Normal mode: enemy side only. Training dummy: auto-heals if enabled.
      if (cur && cur.isDummy) {
        stepTrainingDummyTurn(next, cur)
        next = advanceTurn(next)
      } else if (cur && (cur.side === "enemy" || next.watchMode)) {
        const action = precomputedAction ?? aiChooseAction(next, cur)
        if (action.kind === "skill") {
          performSkill(next, cur, action.skillIndex, action.targetUid)
        } else if (action.kind === "rowChange") {
          performAIRowChange(next, cur)
        } else {
          const target = action.targetUid
            ? next.units.find((u) => u.uid === action.targetUid)
            : undefined
          if (target) performBasicAttack(next, cur, target)
        }
        next = advanceTurn(next)
        if (next.watchMode && !next.ended) next.awaitingPlayerInput = false
      }
      return next
    },
    [advanceTurn, cloneCombat],
  )
  const finishCombatRewards = useCallback(
    (combat: CombatState) => {
      if (combat.isTraining) return
      const isTowerCombat = !!state.towerState
      const isPvpCombat = !!combat.isPvp

      // ── Build & save battle record ──────────────────────────────────────
      if (combat.ended && combat.ended !== "fled" || combat.ended === "fled") {
        const playerUnits = combat.units.filter(u => u.side === "player")
        const enemyUnits  = combat.units.filter(u => u.side === "enemy")

        const toSnap = (u: typeof playerUnits[0]): import("@/lib/game/types").BattleHeroSnapshot => ({
          templateId: u.templateId ?? u.id,
          name:       u.name,
          rarity:     u.rarity,
          role:       u.role,
          level:      u.level ?? 1,
          hpMax:      u.hpMax,
          hpFinal:    Math.max(0, u.hp),
          dead:       u.hp <= 0,
        })

        // Death order — units that died, sorted by order they appear in log
        const deadPlayers = playerUnits.filter(u => u.hp <= 0).map(u => u.templateId ?? u.id)
        const deadEnemies  = enemyUnits.filter(u => u.hp <= 0).map(u => u.name)

        // Killed-by analysis: scan log backwards for "X bị tiêu diệt" near last damage from enemy
        const killedBy: Record<string, string> = {}
        const logTexts = combat.log.map(l => l.text)
        for (const pu of playerUnits.filter(u => u.hp <= 0)) {
          const heroName = pu.name
          // Find last log entry mentioning this hero dying
          const idx = [...logTexts].reverse().findIndex(t => t.includes(heroName) && (t.includes("tiêu diệt") || t.includes("chết") || t.includes("tử vong") || t.includes("bị hạ")))
          if (idx >= 0) {
            const lineIdx = logTexts.length - 1 - idx
            // Look up to 5 lines before for attacker
            const context = logTexts.slice(Math.max(0, lineIdx - 5), lineIdx + 1).join(" ")
            const enemyMatch = enemyUnits.find(e => context.includes(e.name))
            if (enemyMatch) killedBy[pu.templateId ?? pu.id] = enemyMatch.name
          }
        }

        // Defeat reason analysis
        const defeatReasons: string[] = []
        if (combat.ended === "defeat") {
          const deadCount = playerUnits.filter(u => u.hp <= 0).length
          const totalCount = playerUnits.length
          if (deadCount === totalCount) defeatReasons.push("Toàn bộ đội hình bị tiêu diệt")

          // Speed difference
          const playerAvgSpd = playerUnits.reduce((s,u) => s + (u.stats?.spd ?? 0), 0) / Math.max(1, playerUnits.length)
          const enemyAvgSpd  = enemyUnits.reduce((s,u)  => s + (u.stats?.spd ?? 0), 0) / Math.max(1, enemyUnits.length)
          if (enemyAvgSpd > playerAvgSpd * 1.25) defeatReasons.push(`Địch nhanh hơn đáng kể (SPD ${Math.round(enemyAvgSpd)} vs ${Math.round(playerAvgSpd)})`)

          // HP difference
          const playerAvgHp = playerUnits.reduce((s,u) => s + u.hpMax, 0) / Math.max(1, playerUnits.length)
          const enemyAvgHp  = enemyUnits.reduce((s,u)  => s + u.hpMax, 0) / Math.max(1, enemyUnits.length)
          if (enemyAvgHp > playerAvgHp * 1.4) defeatReasons.push(`Địch có HP lớn hơn nhiều (${Math.round(enemyAvgHp)} vs ${Math.round(playerAvgHp)})`)

          // Rounds lasted
          if (combat.round <= 3) defeatReasons.push(`Thua nhanh chỉ sau ${combat.round} vòng — đội hình quá yếu so với địch`)
          else if (combat.round >= 12) defeatReasons.push(`Trận kéo dài ${combat.round} vòng — sát thương không đủ để hạ địch`)

          // Heroes that fell early
          const earlyDeaths = Object.entries(killedBy)
          if (earlyDeaths.length > 0) {
            defeatReasons.push(`Anh hùng bị hạ: ${earlyDeaths.map(([tid, by]) => {
              const pu = playerUnits.find(u => (u.templateId ?? u.id) === tid)
              return `${pu?.name ?? tid} (bởi ${by})`
            }).join(", ")}`)
          }

          if (defeatReasons.length === 0) defeatReasons.push("Sức mạnh tổng thể của địch vượt trội")
        }

        // Synergies active this battle
        const synergiesUsed: string[] = []
        for (const u of playerUnits) {
          if (u.synergyText) synergiesUsed.push(...u.synergyText)
        }
        const uniqueSynergies = [...new Set(synergiesUsed)]

        const fleeEventMult = getLosePenaltyMultiplier(state)
        const goldDelta = isPvpCombat ? 0
          : combat.ended === "victory" && combat.rewards
          ? combat.rewards.gold
          : combat.ended === "defeat" && !isTowerCombat
            ? -(50 + combat.stage * 10)
          : combat.ended === "fled" && !isTowerCombat
            ? -Math.round((50 + combat.stage * 10) * 0.75 * fleeEventMult)
          : combat.ended === "fled" && isTowerCombat
            ? -Math.round((30 + (state.towerState?.floor ?? 1) * 15) * fleeEventMult)
            : 0

        const record: import("@/lib/game/types").BattleRecord = {
          id:       Math.random().toString(36).slice(2),
          timestamp: Date.now(),
          result:   combat.ended ?? "fled",
          stage:    combat.stage,
          isTower:  isTowerCombat,
          towerFloor: isTowerCombat ? (state.towerState?.floor ?? 0) : undefined,
          isPvp:    isPvpCombat,
          rounds:   combat.round,
          goldDelta,
          gemsEarned: !isPvpCombat && combat.ended === "victory" && combat.rewards ? combat.rewards.gems : 0,
          playerTeam:    playerUnits.map(toSnap),
          enemyTeam:     enemyUnits.map(toSnap),
          log:           combat.log.slice(-80), // last 80 entries
          deathOrder:    deadPlayers,
          killedBy,
          synergiesUsed: uniqueSynergies,
          defeatReasons,
        }
        dispatch({ type: "SAVE_BATTLE_RECORD", record })
      }
      // ── End battle record ───────────────────────────────────────────────

      if (isPvpCombat) {
        pvpSessionIdRef.current = null
        if (pvpUnsubRef.current) { pvpUnsubRef.current(); pvpUnsubRef.current = null }
        if (combat.ended === "victory") {
          toast.success("🏆 Chiến thắng trận PvP!")
        } else if (combat.ended === "defeat") {
          toast.error("💀 Thất bại trong trận PvP!")
        }
        return
      }

      if (combat.ended === "victory" && combat.rewards) {
        // Single atomic dispatch — no intermediate re-renders between reward steps
        const isWatchMode = !!combat.watchMode
        dispatch({ type: "BATCH_COMBAT_REWARDS", combat, isTowerCombat, isWatchMode })

        // Win streak milestone toasts — chỉ hiện khi trận là "thử thách thực sự"
        if (!isWatchMode && !isTowerCombat) {
          const hadDeaths = combat.units.some(u => u.side === "player" && u.hp <= 0)

          // Tính challenge ratio giống reducer
          const teamHeroes = state.heroes.filter(h => state.team.includes(h.uid))
          const playerAvgLevel = teamHeroes.length > 0
            ? teamHeroes.reduce((sum, h) => sum + h.level, 0) / teamHeroes.length
            : 1
          const enemyLevel = Math.max(1, Math.floor(combat.stage * 1.3))
          const challengeRatio = enemyLevel / playerAvgLevel
          const isChallenge = challengeRatio >= 0.75
          const isReplayStage = combat.stage <= (state.clearedStage ?? 0)

          // Kiểm tra farming (giống reducer)
          const lastStage = state.streakLastStage ?? -1
          const sameCount = state.streakSameStageCount ?? 0
          const isSameStageCheck = combat.stage === lastStage
          const newSameCountCheck = isSameStageCheck ? sameCount + 1 : 1
          const isFarmingCheck = newSameCountCheck > STREAK_MAX_SAME_STAGE

          if (!isChallenge && (state.winStreak ?? 0) > 0) {
            // Streak bị reset do tầng quá dễ
            toast.error(`💔 Chuỗi thắng mất! Tầng ${combat.stage} quá dễ (địch lv${Math.round(enemyLevel)} / ta lv${Math.round(playerAvgLevel)} — ${Math.round(challengeRatio*100)}%)`, { duration: 4000 })
          } else if (isChallenge && isFarmingCheck && (state.winStreak ?? 0) > 0) {
            // Streak bị reset do farm cùng tầng quá nhiều
            toast.error(`💔 Chuỗi thắng mất! Đã farm tầng ${combat.stage} quá ${STREAK_MAX_SAME_STAGE} lần liên tiếp.`, { duration: 4000 })
          } else if (isChallenge && !isFarmingCheck) {
            const newStreak  = (state.winStreak ?? 0) + 1
            const newPerfect = hadDeaths ? 0 : (state.perfectStreak ?? 0) + 1

            if (newStreak === 5)  toast.success("🔥 Đang nóng ×5 — vàng tăng 30%!", { duration: 3000 })
            if (newStreak === 8)  toast.success("🔥🔥 Bùng cháy ×8 — vàng tăng 60% + 1💎/trận!", { duration: 3500 })
            if (newStreak === 12) toast.success("🔥🔥🔥 Không thể cản ×12 — vàng ×2.0 + 2💎/trận!", { duration: 4000 })
            if (newStreak === 18) toast.success("💀 VÔ ĐỐI ×18 — vàng ×2.6 + 3💎/trận!", { duration: 5000 })

            if (!hadDeaths && newPerfect === 5) toast.success("⭐ Hoàn Hảo ×5 — nhận +1💎 thêm mỗi trận!", { duration: 3500 })
            if (!hadDeaths && newPerfect % 5 === 0 && newPerfect > 5) toast.success(`⭐ Hoàn Hảo ×${newPerfect} — +${Math.floor(newPerfect/5)}💎 mỗi trận!`, { duration: 3000 })
            if (hadDeaths && (state.perfectStreak ?? 0) >= 5) toast.warning("💔 Chuỗi hoàn hảo kết thúc! (có quân tử trận)", { duration: 2500 })

            // Cảnh báo sắp mất streak do farming
            if (isSameStageCheck && newSameCountCheck === STREAK_MAX_SAME_STAGE && (state.winStreak ?? 0) >= 1) {
              toast.warning(`⚠️ Cảnh báo: Lần cuối được farm tầng ${combat.stage}! Farm thêm sẽ mất chuỗi.`, { duration: 4000 })
            }
          }
        }
      } else if (combat.ended === "defeat" && isTowerCombat) {
        // Tower defeat: save record and end run
        dispatch({ type: "TOWER_GIVE_UP" })
        const floor = state.towerState?.floor ?? 0
        toast.error(`Đội hình bị tiêu diệt tại Tầng ${floor} 💀`)
      } else if (combat.ended === "defeat" && !isTowerCombat) {
        // Normal battle defeat: lose gold equal to the stage (can go negative, no cap)
        const basePenalty = 50 + combat.stage * 10
        const penaltyMult = getEventPenaltyMultiplier(state)
        const penalty = Math.round(basePenalty * penaltyMult)
        dispatch({ type: "APPLY_DEFEAT_PENALTY", goldLoss: penalty })
        const warNote = penaltyMult > 1 ? " (📈+25% do chiến tranh)" : ""
        toast.error(`Thất bại! Mất ${penalty.toLocaleString()}🪙 vàng!${warNote}`)
      }
      // NOTE: "fled" + isTowerCombat is handled directly inside combatFlee()
      // (TOWER_GIVE_UP + APPLY_DEFEAT_PENALTY already dispatched there — do not duplicate here)
    },
    [state.towerState, state.battlesWon, state.currentDay, state.activeEvents, state.winStreak, state.perfectStreak, state.heroes, state.team, state.clearedStage],
  )

  useEffect(() => {
    finishCombatRewardsRef.current = finishCombatRewards
  }, [finishCombatRewards])

  // PvP polling fallback in case Supabase Realtime drops or is not enabled on pvp_sessions
  useEffect(() => {
    if (!state.combat?.isPvp || state.combat.ended) return
    const sid = pvpSessionIdRef.current
    if (!sid) return
    const timer = setInterval(() => {
      if (!pvpSessionIdRef.current || combatRef.current?.ended) return
      fetchPvpSession(sid).then((sess) => {
        if (sess) applyRemotePvpSession(sess)
      }).catch(() => {})
    }, 1600)
    return () => clearInterval(timer)
  }, [state.combat?.isPvp, state.combat?.ended, state.combat?.awaitingPlayerInput, applyRemotePvpSession])

  // Run AI step one unit at a time when:
  // 1. Normal: enemy turn (awaitingPlayerInput = false)
  // 2. WatchMode: any turn (AI drives both sides)
  // PvP: never auto-step — opponent controls their own side via Supabase sync
  useEffect(() => {
    if (!state.combat || state.combat.ended) return
    if (state.combat.isPvp) return // PvP: no AI, opponent acts via realtime sync
    if (state.combat.isTraining && !state.combat.units.some(u => u.side === "player" && !u.isDummy && u.hp > 0)) {
      return
    }
    const shouldStep = state.combat.watchMode
      ? true
      : !state.combat.awaitingPlayerInput
    if (!shouldStep) return
    const normalFast = typeof window !== "undefined" && window.localStorage.getItem("aetheria-combat-speed") === "2"
    const baseDelay = state.combat.watchMode
      ? (state.combat.watchSpeed === 2 ? 320 : 820)
      : (normalFast ? 360 : 780)
    const holdUntil = typeof window !== "undefined" ? ((window as any).__aetheriaUltHoldUntilMs ?? 0) : 0
    const ultWait = Math.max(0, holdUntil - Date.now())
    const delay = baseDelay + ultWait

    let cancelled = false
    const timer = setTimeout(async () => {
      const current = combatRef.current
      if (!current || current.ended || current.isPvp) return
      if (!current.watchMode && current.awaitingPlayerInput) return
      if (current.isTraining && !current.units.some(u => u.side === "player" && !u.isDummy && u.hp > 0)) return
      const cur = current.units.find(u => u.uid === current.order[current.activeUnitIndex])
      let precomputedAction: ReturnType<typeof aiChooseAction> | undefined
      if (cur && !cur.isDummy && (cur.side === "enemy" || current.watchMode)) {
        try { precomputedAction = await _aiAsync(current, cur) } catch { /* ignore — stepAI below handles it */ }
      }
      if (cancelled) return
      const latest = combatRef.current
      if (!latest || latest.ended || latest.isPvp) return
      if (!latest.watchMode && latest.awaitingPlayerInput) return
      const next = stepAI(latest, precomputedAction)
      if (next.watchMode && !next.ended) next.awaitingPlayerInput = false
      requestAnimationFrame(() => {
        if (cancelled) return
        startTransition(() => {
          dispatch({ type: "SET_COMBAT", state: next })
          if (next.ended) finishCombatRewards(next)
        })
      })
    }, delay)
    return () => { cancelled = true; clearTimeout(timer) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.combat?.awaitingPlayerInput, state.combat?.activeUnitIndex, state.combat?.turn, state.combat?.round, state.combat?.watchMode])

  const combatChooseSkill = useCallback(
    (skillIndex: 0 | 1 | 2, targetUid: string | null) => {
      const combat = combatRef.current
      if (!combat || combat.ended || !combat.awaitingPlayerInput) return
      const cur = combat.units.find((u) => u.uid === combat.order[combat.activeUnitIndex])
      if (!cur || cur.side !== "player") return
      const freeCd = Boolean(combat.isTraining && combat.trainingConfig?.noCooldown)
      const can = canCastSkill(cur, skillIndex, { noCooldown: freeCd })
      if (!can.ok) {
        toast.warning(can.reason ?? "Không thể dùng kỹ năng.")
        return
      }
      let next: CombatState = cloneCombat(combat)
      const liveCur = next.units.find((u) => u.uid === cur.uid)!
      // Resolve row intercept for player single-target skills
      const resolvedTarget = targetUid ? resolvePlayerTarget(targetUid, liveCur.role, next.units) : targetUid
      performSkill(next, liveCur, skillIndex, resolvedTarget)
      next = advanceTurn(next)
      dispatch({ type: "SET_COMBAT", state: next })
      // PvP sync: push our move to opponent when turn passes or battle ends
      if (pvpSessionIdRef.current && pvpOpponentRef.current && (next.ended || !next.awaitingPlayerInput)) {
        const _sid = pvpSessionIdRef.current
        const _opp = pvpOpponentRef.current
        // Always store in player1 POV — player2 must flip before pushing
        const stateToStore = next.pvpMyRole === "player2" ? flipCombatPerspective(next) : next
        pushPvpTurn(_sid, _opp, stateToStore).catch(() => {})
      }
      if (next.ended) finishCombatRewards(next)
    },
    [advanceTurn, finishCombatRewards, flipCombatPerspective, cloneCombat],
  )

  const combatBasicAttack = useCallback(
    (targetUid: string) => {
      const combat = combatRef.current
      if (!combat || combat.ended || !combat.awaitingPlayerInput) return
      const cur = combat.units.find((u) => u.uid === combat.order[combat.activeUnitIndex])
      if (!cur || cur.side !== "player") return
      let next: CombatState = cloneCombat(combat)
      const liveCur = next.units.find((u) => u.uid === cur.uid)!
      // Resolve row intercept for player basic attacks
      const resolvedTargetUid = resolvePlayerTarget(targetUid, liveCur.role, next.units)
      const target = next.units.find((u) => u.uid === resolvedTargetUid)
      if (!target) return
      performBasicAttack(next, liveCur, target)
      next = advanceTurn(next)
      dispatch({ type: "SET_COMBAT", state: next })
      // PvP sync: push our move to opponent when turn passes or battle ends
      if (pvpSessionIdRef.current && pvpOpponentRef.current && (next.ended || !next.awaitingPlayerInput)) {
        const _sid = pvpSessionIdRef.current
        const _opp = pvpOpponentRef.current
        const stateToStore = next.pvpMyRole === "player2" ? flipCombatPerspective(next) : next
        pushPvpTurn(_sid, _opp, stateToStore).catch(() => {})
      }
      if (next.ended) finishCombatRewards(next)
    },
    [advanceTurn, finishCombatRewards, flipCombatPerspective, cloneCombat],
  )

  const combatUsePotion = useCallback(
    (inventoryItemUid: string, targetUid: string) => {
      const combat = combatRef.current
      if (!combat || combat.ended || !combat.awaitingPlayerInput) return
      let next: CombatState = cloneCombat(combat)
      const result = consumePotionInCombat(next, inventoryItemUid, targetUid, state.inventory)
      if (!result.ok) {
        toast.error(result.reason ?? "Không thể dùng bình thuốc.")
        return
      }
      dispatch({ type: "REMOVE_ITEM", uid: inventoryItemUid, quantity: 1 })
      // FIX: Do NOT call advanceTurn — using a potion does NOT consume the player's turn.
      // The player can still act normally after using a potion.
      // potionLastUsedRound is already updated inside consumePotionInCombat.
      dispatch({ type: "SET_COMBAT", state: next })
      toast.success("Đã dùng thuốc!")
    },
    [state.inventory],
  )

  const combatFlee = useCallback(() => {
    const combat = combatRef.current
    if (!combat) return
    if (combat.isTraining) {
      dispatch({ type: "END_COMBAT" })
      toast.info("Đã rời Phòng Tập.")
      return
    }
    if (combat.isPvp) {
      const sid = pvpSessionIdRef.current
      const opp = pvpOpponentRef.current ?? ""
      const oppState = cloneCombat(combat)
      oppState.ended = "defeat"
      oppState.awaitingPlayerInput = false
      oppState.log.push({ id: uid(), text: "🏳 Đối thủ đã đầu hàng!", kind: "victory" })
      const stateToStore = combat.pvpMyRole === "player2" ? flipCombatPerspective(oppState) : oppState

      const localNext: CombatState = {
        ...combat,
        ended: "fled",
        log: [...combat.log, { id: uid(), text: "🏳 Bạn đã đầu hàng trận PvP.", kind: "info" }],
      }
      dispatch({ type: "SET_COMBAT", state: localNext })
      finishCombatRewards(localNext)

      if (sid) {
        pushPvpTurn(sid, opp, stateToStore).catch(() => {})
      }
      toast.info("🏳 Bạn đã đầu hàng trận PvP.")
      return
    }

    const isTowerCombat = !!state.towerState  // towerState !== null means we're in a tower run
    const next = { ...combat, ended: "fled" as const }
    next.log.push({ id: uid(), text: "🏃 Bạn đã bỏ chạy khỏi trận đấu.", kind: "info" })
    dispatch({ type: "SET_COMBAT", state: next })
    // Save battle record for fled outcome (same as victory/defeat)
    finishCombatRewards(next)

    if (isTowerCombat) {
      // Tower flee: end the run (same as defeat), THEN penalize gold based on floor
      dispatch({ type: "TOWER_GIVE_UP" })
      const floor = state.towerState?.floor ?? 1
      // Flee penalty scales with tower floor: base 30 + floor * 15
      const eventMult = getLosePenaltyMultiplier(state)
      const losePenalty = Math.round((30 + floor * 15) * eventMult)
      dispatch({ type: "APPLY_DEFEAT_PENALTY", goldLoss: losePenalty })
      const warNote = eventMult > 1 ? " (tăng do sự kiện)" : ""
      toast.warning(`Bạn đã bỏ chạy khỏi Tầng ${floor}. -${losePenalty}🪙${warNote}`)
    } else {
      // Normal battle flee: penalty scales with stage, same formula as defeat (50 + stage*10)
      // but slightly less than full defeat to reward attempting vs giving up instantly
      const stage = combat.stage ?? state.currentStage ?? 1
      const eventMult = getLosePenaltyMultiplier(state)
      // Flee = 75% of defeat penalty: (50 + stage*10) * 0.75
      const losePenalty = Math.round((50 + stage * 10) * 0.75 * eventMult)
      dispatch({ type: "APPLY_DEFEAT_PENALTY", goldLoss: losePenalty })
      const warNote = eventMult > 1 ? " (tăng do sự kiện)" : ""
      toast.warning(`Bạn đã bỏ chạy (Tầng ${stage}). -${losePenalty}🪙${warNote}`)
    }
  }, [state.gold, state.questState, state.activeEvents, state.towerState, state.currentStage, finishCombatRewards, cloneCombat, flipCombatPerspective])

  const combatSkipTurn = useCallback(() => {
    const combat = combatRef.current
    if (!combat || combat.ended || !combat.awaitingPlayerInput) return
    const cur = combat.units.find((u) => u.uid === combat.order[combat.activeUnitIndex])
    if (!cur || cur.side !== "player") return
    let next: CombatState = cloneCombat(combat)
    const liveCur = next.units.find((u) => u.uid === cur.uid)!
    next.log.push({ id: uid(), text: `${liveCur.name} bỏ qua lượt.`, kind: "info" })
    next = advanceTurn(next)
    dispatch({ type: "SET_COMBAT", state: next })
    // PvP sync: push our move to opponent when turn passes or battle ends
    if (pvpSessionIdRef.current && pvpOpponentRef.current && (next.ended || !next.awaitingPlayerInput)) {
      const _sid = pvpSessionIdRef.current
      const _opp = pvpOpponentRef.current
      const stateToStore = next.pvpMyRole === "player2" ? flipCombatPerspective(next) : next
      pushPvpTurn(_sid, _opp, stateToStore).catch(() => {})
    }
    if (next.ended) finishCombatRewards(next)
  }, [advanceTurn, finishCombatRewards, cloneCombat, flipCombatPerspective])

  const combatChangeRow = useCallback((unitUid: string) => {
    const combat = combatRef.current
    if (!combat || combat.ended || !combat.awaitingPlayerInput) return
    const cur = combat.units.find((u) => u.uid === combat.order[combat.activeUnitIndex])
    if (!cur || cur.side !== "player") return
    // Only the active unit can change row
    if (cur.uid !== unitUid) {
      toast.warning("Chỉ có thể đổi hàng tướng đang đến lượt!")
      return
    }
    let next: CombatState = cloneCombat(combat)
    const liveCur = next.units.find((u) => u.uid === unitUid)!
    const result = performRowChange(next, unitUid)
    if (!result.ok) {
      toast.warning(result.reason ?? "Không thể đổi hàng!")
      return
    }
    next = advanceTurn(next)
    dispatch({ type: "SET_COMBAT", state: next })
    if (pvpSessionIdRef.current && pvpOpponentRef.current && (next.ended || !next.awaitingPlayerInput)) {
      const _sid = pvpSessionIdRef.current
      const _opp = pvpOpponentRef.current
      const stateToStore = next.pvpMyRole === "player2" ? flipCombatPerspective(next) : next
      pushPvpTurn(_sid, _opp, stateToStore).catch(() => {})
    }
    if (next.ended) finishCombatRewards(next)
  }, [advanceTurn, finishCombatRewards, cloneCombat, flipCombatPerspective])

  const trainingSpawnDummy = useCallback((dummyConfig: TrainingDummyConfig) => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    const spawned = spawnDummyInCombat(next, dummyConfig)
    dispatch({ type: "SET_COMBAT", state: next })
    toast.success(`Đã triệu hồi ${spawned.name}!`)
  }, [cloneCombat])

  const trainingSpawnBot = useCallback((botConfig: TrainingBotConfig) => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    const bots = spawnBotsInCombat(next, botConfig)
    dispatch({ type: "SET_COMBAT", state: next })
    toast.success(`Đã triệu hồi ${bots.length} bot chiến đấu cân bằng!`)
  }, [cloneCombat])

  const trainingHealPlayerTeam = useCallback(() => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    healPlayerTeamInCombat(next)
    dispatch({ type: "SET_COMBAT", state: next })
    toast.success("Đã hồi đầy 100% HP cho đội hình!")
  }, [cloneCombat])

  const trainingResetDummyStats = useCallback(() => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    resetDummyDamageInCombat(next)
    dispatch({ type: "SET_COMBAT", state: next })
    toast.info("Đã đặt lại bộ đếm sát thương bù nhìn.")
  }, [cloneCombat])

  const trainingClearUnits = useCallback((target: "dummies" | "bots" | "all") => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    const removed = clearTrainingUnitsInCombat(next, target)
    dispatch({ type: "SET_COMBAT", state: next })
    if (removed > 0) {
      toast.info(
        target === "dummies"
          ? `Đã xóa ${removed} bù nhìn.`
          : target === "bots"
            ? `Đã xóa ${removed} bot chiến đấu.`
            : `Đã dọn ${removed} mục tiêu tập.`,
      )
    }
  }, [cloneCombat])

  const trainingSetHeroSlot = useCallback((slotIndex: number, selection: TrainingHeroSelection | null) => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    const res = setTrainingPlayerSlotInCombat(next, _stateRef.current, slotIndex, selection)
    if (!res.ok) {
      if (selection === null) toast.warning("Cần giữ ít nhất 1 tướng trong phòng tập.")
      return
    }
    dispatch({ type: "SET_COMBAT", state: next })
  }, [cloneCombat])

  const trainingToggleHeroRow = useCallback((slotIndex: number) => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    if (!toggleTrainingPlayerRowInCombat(next, slotIndex)) return
    dispatch({ type: "SET_COMBAT", state: next })
  }, [cloneCombat])

  const trainingSetHeroLevel = useCallback((target: { unitUid: string } | "all", level: number | null) => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    const res = setTrainingHeroLevelInCombat(next, _stateRef.current, target, level)
    if (!res.ok) return
    dispatch({ type: "SET_COMBAT", state: next })
  }, [cloneCombat])

  const trainingToggleNoCooldown = useCallback(() => {
    const combat = combatRef.current
    if (!combat || !combat.isTraining || combat.ended) return
    const next = cloneCombat(combat)
    toggleTrainingNoCooldownInCombat(next)
    dispatch({ type: "SET_COMBAT", state: next })
  }, [cloneCombat])

  const resetGame = useCallback((opts?: { silent?: boolean }) => {
    if (typeof window !== "undefined") window.localStorage.removeItem(getStorageKey())
    dispatch({ type: "RESET" })
    if (!opts?.silent) toast.success("Đã reset game.")
  }, [])

  const resetHeroSkills = useCallback((uid: string) => {
    const hero = state.heroes.find((h) => h.uid === uid)
    if (!hero) return
    const basePoints = hero.skillLevels.reduce((sum, lv, idx) => sum + (lv - 1) * (idx === 2 ? 2 : 1), 0)
    const bonusPoints = Object.values(hero.bonusSkillLevels ?? {}).reduce((sum, lv) => sum + (lv - 1), 0)
    const totalSpent = basePoints + bonusPoints
    const cost = 2000 + totalSpent * 500
    if (state.gold < cost) { toast.error(`Không đủ vàng. Cần ${cost.toLocaleString()}🪙`); return }
    dispatch({ type: "RESET_HERO_SKILLS", uid })
    const refunded = Math.floor(hero.level / 5)
    toast.success(`Đã reset điểm kỹ năng (-${cost.toLocaleString()}🪙). Hoàn lại ${refunded} điểm kỹ năng.`)
  }, [state.heroes, state.gold])

  const resetPlayerStats = useCallback(() => {
    const s = state.playerStats
    const totalSpent = Math.round(
      s.attackBonus / 4 + s.defenseBonus / 4 + s.hpBonus / 30 +
      s.magicBonus / 5 + s.speedBonus / 2 + s.critBonus
    )
    if (totalSpent <= 0) {
      toast.info("Chưa có điểm chỉ số nào đã cộng để tẩy.")
      return
    }
    const GOLD_COST = 1000 + totalSpent * 50
    if (state.gold < GOLD_COST) { toast.error(`Không đủ vàng. Cần ${GOLD_COST.toLocaleString()}🪙`); return }
    dispatch({ type: "RESET_PLAYER_STATS" })
    toast.success(`Đã reset chỉ số (-${GOLD_COST.toLocaleString()}🪙). Hoàn lại ${totalSpent} điểm chỉ số.`)
  }, [state.playerStats, state.gold])

  const unlockHeroSkill = useCallback((uid: string, skillId: string) => {
    dispatch({ type: "UNLOCK_HERO_SKILL", uid, skillId })
  }, [])

  const claimAllQuests = useCallback(() => {
    const qs = state.questState
    if (!qs) return
    const count = qs.active.filter(
      (q) => !q.completed && checkObjectiveCompletion(q.objective, state, qs),
    ).length
    if (count === 0) return
    dispatch({ type: "CLAIM_ALL_QUESTS" })
    toast.success(`Đã nhận thưởng ${count} ủy thác hoàn thành!`)
  }, [state])

  const setTeamRow = useCallback((slot: number, row: BattleRow) => {
    dispatch({ type: "SET_TEAM_ROW", slot, row })
  }, [])

  const setReserveSlot = useCallback((slot: number, uid: string | null) => {
    dispatch({ type: "SET_RESERVE_SLOT", slot, uid })
  }, [])

  const setReserveRow = useCallback((slot: number, row: BattleRow) => {
    dispatch({ type: "SET_RESERVE_ROW", slot, row })
  }, [])

  const rollShardsWithGems = useCallback(() => {
    if (state.gems < 50) { toast.error("Cần 50 💎 để tung cầu phúc!"); return }
    dispatch({ type: "ROLL_SHARDS_GEMS" })
    // Luck bonus: +1/+2/+3 bonus shards based on tier
    if (state.luckBuff && state.luckBuff.rollsLeft > 0) {
      const bonusShards = state.luckBuff.tier // tier 1→+1, tier 2→+2, tier 3→+3
      // Split bonus evenly between blessing and pact
      dispatch({ type: "ADD_BLESSING_SHARDS", amount: Math.ceil(bonusShards / 2) })
      dispatch({ type: "ADD_PACT_SHARDS", amount: Math.floor(bonusShards / 2) })
      const newRollsLeft = state.luckBuff.rollsLeft - 1
      dispatch({ type: "SET_LUCK_BUFF_ROLLS", rollsLeft: Math.max(0, newRollsLeft) })
    }
    toast.success("Tung cầu phúc thành công!")
  }, [state.gems, state.luckBuff])

  const rollShardsWithGold = useCallback(() => {
    if (state.gold < 1000) { toast.error("Cần 1000 🪙 để tung cầu phúc!"); return }
    dispatch({ type: "ROLL_SHARDS_GOLD" })
    // Luck bonus shards
    if (state.luckBuff && state.luckBuff.rollsLeft > 0) {
      const bonusShards = state.luckBuff.tier
      dispatch({ type: "ADD_BLESSING_SHARDS", amount: Math.ceil(bonusShards / 2) })
      dispatch({ type: "ADD_PACT_SHARDS", amount: Math.floor(bonusShards / 2) })
      const newRollsLeft = state.luckBuff.rollsLeft - 1
      dispatch({ type: "SET_LUCK_BUFF_ROLLS", rollsLeft: Math.max(0, newRollsLeft) })
    }
    toast.success("Tung cầu phúc thành công!")
  }, [state.gold, state.luckBuff])

  const equipBlessingPact = useCallback((heroUid: string, blessingPactId: string) => {
    const bp = ALL_BLESSINGS_BY_ID[blessingPactId]
    if (!bp) return
    const shardKey = bp.kind === "blessing" ? "blessingShards" : "pactShards"
    const currentShards = (state[shardKey] ?? 0)
    if (currentShards < bp.shardCost) {
      toast.error(`Cần ${bp.shardCost} ${bp.kind === "blessing" ? "Mảnh Thiên Thần" : "Mảnh Ác Quỷ"}!`)
      return
    }
    // Check team uniqueness
    const teamUids = state.team.filter(Boolean) as string[]
    const conflict = state.heroes.find(h =>
      teamUids.includes(h.uid) && h.uid !== heroUid && h.blessingPactId === blessingPactId
    )
    if (conflict) {
      toast.error(`Không thể trang bị ${bp.name} cho 2 tướng trong đội!`)
      return
    }
    dispatch({ type: "EQUIP_BLESSING_PACT", heroUid, blessingPactId })
    toast.success(`${bp.name} đã được trang bị!`)
  }, [state.heroes, state.team, state.blessingShards, state.pactShards])

  const unequipBlessingPact = useCallback((heroUid: string) => {
    dispatch({ type: "UNEQUIP_BLESSING_PACT", heroUid })
    toast.success("Đã gỡ nội tại!")
  }, [])

  const towerStartRun = useCallback(() => {
    const filled = state.team.filter(u => !!u)
    if (filled.length === 0) {
      toast.error("Hãy chọn ít nhất 1 anh hùng vào đội.")
      return
    }
    dispatch({ type: "TOWER_START_RUN" })
  }, [state.team])

  const towerStartFloorCombat = useCallback(() => {
    dispatch({ type: "TOWER_START_FLOOR_COMBAT" })
  }, [])

  const towerGiveUp = useCallback(() => {
    const floor = state.towerState?.floor ?? 0
    const record = Math.max(state.towerRecord ?? 0, floor)
    dispatch({ type: "TOWER_GIVE_UP" })
    if (floor > 0) {
      dispatch({ type: "QUEST_ON_TOWER_FLOOR_CLEAR", floor })
    }
    toast.info(`Đã bỏ cuộc tại tầng ${floor}. Kỷ lục: Tầng ${record} 🗼`)
  }, [state.towerState, state.towerRecord])

  const towerContinue = useCallback(() => {
    const floor = state.towerState?.floor ?? 0
    dispatch({ type: "QUEST_ON_TOWER_FLOOR_CLEAR", floor })
    dispatch({ type: "TOWER_CONTINUE" })
  }, [state.towerState])

  // Stable actions object — only recreates when the action callbacks themselves change
  // (which happens infrequently, not on every state tick)
  const actions = useMemo(() => ({
    dispatch,
    rollHero,
    rollHeroGold,
    digArtifact,
    buyItem,
    buyShopItem,
    restockShop,
    buyPremiumShopItem,
    restockPremiumShop,
    sellItem,
    sellItemsBulk,
    toggleItemLock,
    useLuckPotion,
    setAutoSellRarities,
    equipBest,
    startCombat,
    startPvpCombat,
    startWatchCombat,
    startTrainingCombat,
    trainingSpawnDummy,
    trainingSpawnBot,
    trainingHealPlayerTeam,
    trainingResetDummyStats,
    trainingClearUnits,
    trainingSetHeroSlot,
    trainingToggleHeroRow,
    trainingSetHeroLevel,
    trainingToggleNoCooldown,
    setTeamRow,
    combatChooseSkill,
    combatBasicAttack,
    combatUsePotion,
    combatFlee,
    combatSkipTurn,
    combatChangeRow,
    resetGame,
    resetHeroSkills,
    resetPlayerStats,
    unlockHeroSkill,
    claimAllQuests,
    rollShardsWithGems,
    rollShardsWithGold,
    equipBlessingPact,
    unequipBlessingPact,
    towerStartRun,
    towerStartFloorCombat,
    towerGiveUp,
    towerContinue,
    setReserveSlot,
    setReserveRow,
  }), [
    rollHero, rollHeroGold, digArtifact, buyItem, buyShopItem, restockShop, buyPremiumShopItem, restockPremiumShop,
    sellItem, sellItemsBulk, toggleItemLock, useLuckPotion, setAutoSellRarities, equipBest, startCombat, startPvpCombat, startWatchCombat,
    startTrainingCombat, trainingSpawnDummy, trainingSpawnBot, trainingHealPlayerTeam, trainingResetDummyStats, trainingClearUnits,
    trainingSetHeroSlot, trainingToggleHeroRow, trainingSetHeroLevel, trainingToggleNoCooldown,
    setTeamRow, setReserveSlot, setReserveRow, combatChooseSkill,
    combatBasicAttack, combatUsePotion, combatFlee, combatSkipTurn, combatChangeRow, resetGame, resetHeroSkills,
    resetPlayerStats, unlockHeroSkill, claimAllQuests, rollShardsWithGems, rollShardsWithGold,
    equipBlessingPact, unequipBlessingPact, towerStartRun, towerStartFloorCombat,
    towerGiveUp, towerContinue,
  ])

  // Combined value for legacy useGame() — recreates on every state change (unavoidable for compat)
  const value = useMemo<GameContextValue>(
    () => ({ state, ...actions }),
    [state, actions],
  )

  const storeCtxValue = useMemo<_GameStore>(
    () => ({ subscribe: _subscribe, getSnapshot: _getSnapshot }),
    [_subscribe, _getSnapshot],
  )

  // Split providers: ActionsContext & StoreContext are STABLE (zero re-renders from combat ticks)
  // StateContext updates every state change for legacy useGame() compat only
  return (
    <GameStoreContext.Provider value={storeCtxValue}>
    <GameActionsContext.Provider value={actions}>
      <GameStateContext.Provider value={state}>
        <GameContext.Provider value={value}>{children}</GameContext.Provider>
      </GameStateContext.Provider>
    </GameActionsContext.Provider>
    </GameStoreContext.Provider>
  )
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error("useGame must be used within GameProvider")
  return ctx
}

/**
 * Actions-only hook — NEVER causes re-renders from state changes.
 * Use this in components that only dispatch actions and don't read state.
 */
export function useGameActions(): GameActions {
  const ctx = useContext(GameActionsContext)
  if (!ctx) throw new Error("useGameActions must be used within GameProvider")
  return ctx
}

/**
 * Selector hook — subscribes only to the slice of state returned by `selector`.
 * Components using this won't re-render when unrelated parts of state change.
 * e.g. useGameSelector(s => s.gold) — only re-renders when gold changes.
 *
 * Uses Object.is comparison by default. Pass a custom `isEqual` for deep comparison.
 */
/**
 * PERF: useSyncExternalStore — chỉ re-render component khi selected slice thay đổi.
 * Cũ (useContext): mọi consumer re-render khi BẤT KỲ field nào trong state thay đổi.
 * Mới: mỗi component chỉ re-render khi đúng slice của nó thay đổi.
 */
export function useGameSelector<T>(
  selector: (state: GameState) => T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const store = useContext(GameStoreContext)
  if (!store) throw new Error("useGameSelector must be used within GameProvider")
  const selectorRef = useRef(selector)
  const isEqualRef = useRef(isEqual)
  selectorRef.current = selector
  isEqualRef.current = isEqual
  const lastSliceRef = useRef<{ has: boolean; value: T }>({ has: false, value: undefined as T })

  const getSlice = useCallback((): T => {
    const st = store.getSnapshot()
    const next = selectorRef.current(st)
    if (lastSliceRef.current.has && isEqualRef.current(lastSliceRef.current.value, next)) {
      return lastSliceRef.current.value
    }
    lastSliceRef.current = { has: true, value: next }
    return next
  }, [store])

  return useSyncExternalStore(
    store.subscribe,
    getSlice,
    getSlice,
  )
}

function isPersistentStateEqual(a: GameState, b: GameState): boolean {
  if (a === b) return true
  const keys = Object.keys(a) as Array<keyof GameState>
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]
    if (k === "combat" || k === "cachedEnemyTeam") continue
    if (!Object.is(a[k], b[k])) return false
  }
  return true
}

// Re-export utilities used by UI
export { computeHeroStats, xpToNextLevel, playerXpToNextLevel }
export { RARITY_ORDER, RARITY_LABEL }
export { BLESSINGS, PACTS, ALL_BLESSINGS_BY_ID }
export {
  applyBannerGateToRates,
  DAY_DURATION_MS,
  formatDayCountdown,
  getDayCycleProgress,
  getHeroMaxLevel,
  getTeamSlotUnlockStage,
  getUnlockedShopMaxRarity,
  getUnlockedSummonMaxRarity,
  getUnlockedTeamSlots,
  RARITY_TRAIN_GOLD_MULT,
  RARITY_XP_REQ_MULT,
  resolveHeroProgressionSeal,
  SHOP_GATE_STAGE,
  SUMMON_COST_GEM,
  SUMMON_COST_GOLD,
  SUMMON_GATE_STAGE,
}

/** Live 1-second hook for the 10-minute real-time day cycle (Sun-to-Moon bar & countdowns). */
export function useDayClock() {
  const currentDay = useGameSelector(s => s.currentDay ?? 1)
  const dayStartedAt = useGameSelector(s => s.dayStartedAt ?? Date.now())
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [dayStartedAt])

  const { elapsedMs, remainingMs, progress, isDue } = getDayCycleProgress(dayStartedAt, now)
  const countdown = formatDayCountdown(remainingMs)
  return {
    currentDay,
    dayStartedAt,
    elapsedMs,
    remainingMs,
    progress,
    isDue,
    countdown,
  }
}

/** Full persistent state — ignores transient combat ticks so Header/CloudSave don't re-render in battle. */
export function usePersistableState(): GameState {
  return useGameSelector(s => s, isPersistentStateEqual)
}

/** Full state — dùng cho cloud save. Prefer useGameSelector cho từng field. */
export function useGameState(): GameState {
  const ctx = useContext(GameStateContext)
  if (!ctx) throw new Error("useGameState must be used within GameProvider")
  return ctx
}

/** Dispatch LOAD action để restore save từ cloud. */
export function useLoadSave() {
  const ctx = useContext(GameActionsContext)
  if (!ctx) throw new Error("useLoadSave must be used within GameProvider")
  return (saveData: GameState) => {
    ctx.dispatch({ type: "LOAD", payload: saveData })
    // Re-init quests after cloud load so quest objectives reflect restored state
    setTimeout(() => ctx.dispatch({ type: "INIT_QUESTS" }), 50)
  }
}
