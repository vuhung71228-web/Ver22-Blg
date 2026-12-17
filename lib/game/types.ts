// ============================================================
// Core game type definitions
// ============================================================

export type Rarity =
  | "common"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic"
  | "celestial"
  | "transcendent"
  | "divine"
  | "primordial"

export type StatKey =
  | "hp"
  | "atk" // physical attack
  | "mag" // magic power
  | "def" // physical defense
  | "res" // magic resistance
  | "spd" // speed (turn order + attack speed)
  | "crit" // crit chance %
  | "critDmg" // crit damage multiplier %
  | "acc" // accuracy %
  | "eva" // evasion %
  | "lifesteal" // %

export type Stats = Record<StatKey, number>

/** Core stats allowed to scale on hero level-up (excludes spd, crit, critDmg, acc, eva, lifesteal) */
export type CoreStatKey = "hp" | "atk" | "mag" | "def" | "res"

export type Range = "melee" | "ranged"

export type DamageType = "physical" | "magic" | "true"

export type Role =
  | "warrior"
  | "assassin"
  | "mage"
  | "marksman"
  | "tank"
  | "support"

export type Origin =
  | "human"
  | "beastkin"
  | "cyber"
  | "ancient"
  | "elemental"
  | "undead"
  | "dragon"
  | "demon"
  | "celestial"
  | "outlaw"
  | "phantom"
  | "plague"
  | "storm"
  | "pirate"
  | "merfolk"
  | "navy"

export type Trait = Role | Origin

export type SkillTargeting = "enemy" | "all-enemies" | "self" | "ally" | "all-allies"

export type StatusEffect = {
  id: string
  name: string
  kind:
    | "burn" // dmg over time (magic)
    | "poison" // dmg over time (true)
    | "bleed" // dmg over time (physical)
    | "stun" // skip turn
    | "shield" // absorbs dmg
    | "taunt" // forces enemies to target this unit (70% chance)
    | "atkUp"
    | "atkDown"
    | "defUp"
    | "defDown"
    | "spdUp"
    | "spdDown"
    | "regen"
    | "warFire"  // Chiến Hỏa — battlefield pressure debuff (amplifies dmg, reduces healing)
    | "resDown"  // giảm RES
    | "silence"  // khóa kỹ năng active
    | "__tracker" // internal stack counter — never affects combat calculations
  value: number // amount/percent
  turns: number
  appliedBy?: string // uid of caster — used to attribute DoT damage in stats panel
  dmgType?: DamageType
}

export type SkillEffect = {
  // Damage component (optional)
  damage?: {
    scale: number // multiplier of stat
    stat: "atk" | "mag" | "hp" | "def"
    type: DamageType
    hits?: number
  }
  // Healing
  heal?: { scale: number; stat: "atk" | "mag" | "hp" }
  // Apply status to target (or self)
  status?: Omit<StatusEffect, "id"> & { target?: SkillTargeting }
  // Energy gain (for fun)
  cooldownReductionAll?: number
}

// Condition to unlock a bonus skill slot on a hero
export type SkillUnlockCondition =
  | { type: "twoSkillsMaxLevel" }                    // Any 2 skills at lv5
  | { type: "heroLevel"; level: number }              // Hero reaches level N
  | { type: "allSkillsLevel"; level: number }         // All 3 skills at level N
  | { type: "battlesWon"; count: number }             // X battles won (game-wide)
  | { type: "skillCombo"; skillIds: string[] }        // Specific skills at lv >= 3

export type Skill = {
  id: string
  name: string
  description: string
  cooldown: number // turns
  targeting: SkillTargeting
  effects: SkillEffect[]
  ultimate?: boolean
  // For combo: required skills (by id) that must be already learned to learn this
  comboRequires?: string[]
  // Tag used in skill tree dependencies
  tier?: 1 | 2 | 3
  // Evolution: skill evolves when reaching max level (5)
  evolvesTo?: string
  // Special skill marker
  special?: boolean
  // If set, this skill slot is locked until condition met
  unlockCondition?: SkillUnlockCondition
}

export type Passive = {
  id: string
  name: string
  description: string
  // Applied at start of battle
  modifier?: Partial<Stats>
  // Bonus described in text only (engine handles by id)
  signatureId?: string
}

export type HeroTemplate = {
  id: string
  name: string
  title: string
  rarity: Rarity
  range: Range
  role: Role
  origins: Origin[] // 0..2 origins (plus role gives 1..3 traits)
  baseStats: Stats
  growth: Partial<Pick<Stats, CoreStatKey>> // per level (hp, atk, mag, def, res only)
  skills: [string, string, string] // ids in skills DB; index 2 is ultimate
  bonusSkills?: { skillId: string; unlockCondition: SkillUnlockCondition }[] // Extra unlockable skills
  passive: string // id
  build: "tank" | "attack-speed" | "carry" | "burst" | "bruiser" | "support"
  /** Nội tại thứ tự — kích hoạt khi đi ngay trước/sau tướng có chất phù hợp */
  orderInnate?: OrderInnate
  flavor: string
  avatarUrl?: string  // path to custom avatar image in /public/
}

export type OwnedHero = {
  uid: string
  templateId: string
  level: number
  xp: number
  // Skill points available to spend on skills (1 per 5 hero levels)
  heroSkillPoints: number
  // Skill levels (1-5 per skill)
  skillLevels: [number, number, number]
  // Unlocked extra skills (4th, 5th slot via conditions)
  unlockedSkills?: string[]
  // Equipped skill loadout: 3 skill IDs the hero uses in combat.
  // If undefined, falls back to tpl.skills (default). Index 2 = ultimate slot.
  equippedSkillIds?: [string, string, string]
  // Skill levels for bonus/extra skills (keyed by skillId)
  bonusSkillLevels?: Record<string, number>
  // Equipped item uids by slot
  equipment: Partial<Record<EquipSlot, string>>
  // Inventory uid of equipped item (tracks which specific copy)
  equipmentInvUid: Partial<Record<EquipSlot, string>>
  // Blessing or Pact innate (id from blessings.ts)
  blessingPactId?: string
}

// ============================================================
// Items
// ============================================================

export type EquipSlot = "weapon" | "armor" | "trinket"

export type ItemKind = "equip" | "potion" | "artifact" | "material"

export type ItemPassive =
  | {
      kind: "onHit"
      status: "burn" | "poison" | "bleed" | "stun" | "silence" | "defDown" | "atkDown" | "spdDown"
      chance: number // 0..1
      value: number
      turns: number
      name: string
      description: string
    }
  | { kind: "thorns"; pct: number; description: string }
  | { kind: "regen"; pct: number; description: string }
  | { kind: "execute"; threshold: number; bonus: number; description: string }
  | { kind: "battleStart"; effect: "shield" | "regen" | "atkUp" | "defUp"; value: number; turns: number; description: string }
  | { kind: "manaRegen"; amount: number; description: string }
  | { kind: "potionRestore"; energy?: number; healPct?: number; description: string }
  | { kind: "armorBreak"; pct: number; chance: number; description: string }
  | { kind: "counterstrike"; pct: number; chance: number; description: string }
  | { kind: "scalingPerTurn"; stat: "atk" | "mag" | "def" | "spd" | "crit"; amountPerTurn: number; maxStacks: number; description: string }
  | { kind: "lifeLink"; pct: number; description: string }
  | { kind: "mirrorShield"; reflectMag: number; reflectPhys: number; description: string }  // reflects both dmg types %
  | { kind: "bounty"; goldPerKill: number; statBonus: "atk" | "mag" | "spd" | "crit" | "hp"; bonusPerKill: number; maxKills?: number; description: string } // snowball: gold+stat per kill
  | { kind: "manaShield"; dmgToEnergy: number; maxPct: number; description: string } // converts % dmg to energy instead
  | { kind: "chainLightning"; targets: number; dmgPct: number; stunChance: number; description: string }
  // ── New unique passives ────────────────────────────────────────────────
  | { kind: "autoUlt"; energyPerTurn: number; description: string }
  | { kind: "frenzySword"; spdPerHit: number; description: string }
  | { kind: "soulDrain"; stealPct: number; energySteal?: number; statSteal?: string; description: string }
  | { kind: "deathMark"; threshold: number; dmgAmp: number; description: string }
  | { kind: "stormStrike"; chainChance: number; dmgDecay: number; description: string }
  | { kind: "bloodPact"; hpCostPct: number; dmgBonus: number; description: string }
  | { kind: "timeWarp"; cdFlatReduction: number; description: string }
  | { kind: "cursedBlade"; selfDmgPct: number; dmgMult: number; description: string }
  | { kind: "echoStrike"; echoPct: number; echoDelay: number; description: string }
  | { kind: "phoenixCore"; revivePct: number; description: string }
  | { kind: "statAmplify"; baseStat: StatKey; targetStat: StatKey; pct: number; description: string }

// Random innate bonus for purple+ gear
export type ItemInnate = {
  stat: StatKey
  value: number
  label: string
  isPct?: boolean // if true, value is fraction of base stat (e.g. 0.15 = +15% of base ATK)
}

export type ItemTemplate = {
  id: string
  name: string
  kind: ItemKind
  rarity: Rarity
  slot?: EquipSlot
  stats?: Partial<Stats>
  statMult?: Partial<Record<StatKey, number>> // % of hero base stat added as bonus
  // For potions
  potion?: {
    heal?: number // flat
    healPct?: number // % of max hp
    energy?: number // restore energy
    cleanse?: boolean
    buff?: Omit<StatusEffect, "id">
  }
  // Equipment passive ability
  passive?: ItemPassive
  // Random innate (rolled when stocked in shop)
  innate?: ItemInnate
  description: string
  basePrice: number
}

export type InventoryItem = {
  uid: string
  itemId: string
  quantity: number
  innate?: ItemInnate // preserved innate from shop
  rolledStats?: Partial<Stats> // per-instance rolled flat stats (±20%)
  rolledStatMult?: Partial<Record<StatKey, number>> // per-instance rolled % base stats (±20%, quantized 1%)
  rolledPrice?: number // fair dynamic gold value based on rolled stats + innate
  locked?: boolean    // protected from quick/bulk sell
}

// ============================================================
// Combat
// ============================================================

export type BattleSide = "player" | "enemy"

/** Hàng trận: front = hàng trước, back = hàng sau */
export type BattleRow = "front" | "back"

export type BattleUnit = {
  uid: string
  side: BattleSide
  row: BattleRow
  templateId: string
  name: string
  rarity: Rarity
  effectiveRarity?: Rarity
  sealTiers?: number
  range: Range
  role: Role
  origins: Origin[]
  level: number
  hpMax: number
  hp: number
  energy: number // 0..energyMax. Used to gate ultimate (skill index 2)
  energyMax: number
  stats: Stats
  skills: Skill[]
  skillLevels: [number, number, number]
  passiveId: string
  cooldowns: [number, number, number] // current cooldown (0 = ready)
  statuses: StatusEffect[]
  build: HeroTemplate["build"]
  // Synergy bonuses applied
  synergyText: string[]
  // Passives from equipped items
  itemPassives: ItemPassive[]
  // Equipped item ids (for display)
  equipment: Partial<Record<"weapon" | "armor" | "trinket", string>>
  // Blessing or Pact innate id
  blessingPactId?: string
  // Track one-shot triggers
  lowHpTriggered?: boolean
  // Order innate id — copied from template for quick lookup in combat
  orderInnateId?: string
  slotIndex: number  // vị trí slot trong đội (0 = trái nhất)
  // Ksan dual-form: unit resting between form transitions
  isResting?: boolean
  // Boss flag for stage/raid bosses
  isBoss?: boolean
  // Training Room dummy flags & cumulative damage tracker
  isDummy?: boolean
  dummyAutoHeal?: boolean
  damageTakenTotal?: number
  // Training Room sandbox source tracking (never mutates saved GameState)
  sourceOwnedUid?: string
  trainingLevelOverride?: number | null
}

export type TrainingDummyConfig = {
  side: BattleSide
  row: BattleRow
  hpMax: number
  def: number
  res: number
  autoHeal: boolean
}

export type TrainingBotConfig = {
  heroTemplateId: string // "random" or HeroTemplate["id"]
}

export type TrainingRoomConfig = {
  dummy: TrainingDummyConfig
  bot: TrainingBotConfig
  noCooldown?: boolean
  teamLevelOverride?: number | null
  slotLevels?: Record<number, number>
}

export type CombatActionKind = "skill" | "potion" | "flee" | "basic"

export type CombatLogEntry = {
  id: string
  text: string
  kind?: "info" | "damage" | "heal" | "status" | "system" | "victory" | "defeat"
  skillId?: string    // skill id khi dùng skill
  casterUid?: string  // uid của unit thực hiện
  targetUid?: string  // uid của target chính
  dmgType?: DamageType
  dmgAmount?: number
  isCrit?: boolean
}

export type CombatState = {
  stage: number
  turn: number
  units: BattleUnit[]
  order: string[] // unit uids sorted by speed for current round
  activeUnitIndex: number
  round: number
  log: CombatLogEntry[]
  ended: "victory" | "defeat" | "fled" | null
  rewards?: {
    gold: number
    gems: number
    xp: number
    items: { itemId: string; quantity: number }[]
  }
  appliedRewards?: {
    gold: number
    gems: number
    xp: number
    items: { itemId: string; quantity: number }[]
    isHalved: boolean
  }
  awaitingPlayerInput: boolean
  watchMode: boolean // true = AI controls player side too (spectate mode)
  watchSpeed: 1 | 2  // 1 = normal, 2 = double speed (watch mode only)
  potionLastUsedRound: number // FIX: tracks last round a potion was used; allows 1 use per 2 rounds
  isPvp?: boolean       // true = real PvP session, AI never auto-steps enemy side
  pvpMyRole?: "player1" | "player2" // which role this client plays
  isTraining?: boolean  // true = Training Room sandbox mode (never ends on wipe, no rewards/log)
  trainingConfig?: TrainingRoomConfig
  /**
   * Hàng dự bị chờ vào sân. Khi tướng chính thức chết, tướng dự bị tương ứng sẽ được thêm vào units.
   * Mảng thu hẹp dần khi tướng được gọi vào.
   */
  reserveUnits: BattleUnit[]  // player reserve units waiting to enter
  enemyReserveUnits: BattleUnit[]  // enemy reserve units waiting to enter
  /** Ký ức ánh sáng tồn tại độc lập sau khi chủ nhân tử trận */
  lightMemories?: Array<{ side: BattleSide; name: string; mag: number; turns: number }>
}

// ============================================================
// Player + Save
// ============================================================

export type PlayerStats = {
  attackBonus: number
  defenseBonus: number
  hpBonus: number
  magicBonus: number
  speedBonus: number
  critBonus: number
}

/**
 * Passive effects computed from the skill tree.
 * Consumed by combat engine — separate from flat stat bonuses.
 */
export type SkillTreePassives = {
  atkPct: number
  magPct: number
  defPct: number
  hpPct: number
  critDmgBonus: number
  lifeStealBonus: number
  evaBonus: number
  executeDmgBonus: number
  firstHitBonus: number
  onKillHealPct: number
  critChainBonus: number
  startEnergyBonus: number
  ultimateCdReduce: number
  allyDeathAtkBonus: number
  allyDeathAtkMax: number
  goldBonusPct: number
  xpBonusPct: number
  spellbladeBonus: number
  tankRetaliatePct: number
  retaliateDmgPct: number
  // Extended fields — 8-branch skill tree
  dotDmgBonus: number
  burnBonus: number
  bleedBonus: number
  poisonBonus: number
  regenPct: number
  shieldPct: number
  teamAtkPct: number
  teamMagPct: number
  teamHpPct: number
  itemSynergyBonus: number
  trueStrikePct: number
}

export type PlayerSkillTree = {
  // Skill node ids -> levels
  nodes: Record<string, number>
}

export type GameState = {
  // Currencies
  gold: number
  gems: number
  blessingShards: number
  pactShards: number
  // Account
  level: number
  xp: number
  statPoints: number
  skillPoints: number
  playerStats: PlayerStats
  skillTree: PlayerSkillTree
  // Heroes & Items
  heroes: OwnedHero[]
  inventory: InventoryItem[]
  team: (string | null)[] // length 6; uids of OwnedHero; slot 4/5/6 mở khóa ở clearedStage >= 3/6/15
  /** Hàng trận cho từng slot: "front" | "back". Tướng melee bắt buộc hàng trước. */
  teamRows: BattleRow[]
  /**
   * Hàng dự bị: tối đa 4 slot (index 0-1 = dự bị hàng trước, index 2-3 = dự bị hàng sau).
   * Tướng dự bị vào sân thay thế khi tướng chính thức ở hàng tương ứng chết.
   */
  teamReserve: (string | null)[]  // length 4
  teamReserveRows: BattleRow[]    // "front" = dự bị hàng trước, "back" = dự bị hàng sau
  // Progress
  highestStage: number   // highest stage ever reached (currentStage + 1 after win)
  currentStage: number
  clearedStage: number   // highest stage manually cleared (watch mode unlocks up to this)
  // Logs
  notifications: string[]
  // Combat
  combat: CombatState | null
  cachedEnemyTeam: OwnedHero[] | null // enemy team generated for current stage (shared by scout + combat)
  scoutedStage: number | null          // stage that was most recently scouted (null = never scouted)
  // Stats
  totalRolls: number
  totalDigs: number
  battlesWon: number
  // Raid boss daily limit (5 raids per "day" = 5 combat battles)
  raidBattlesUsed: number   // how many raid attempts used in current day
  raidResetAtBattle: number // battlesWon value when next raid day resets
  // Infinite Tower
  towerState: TowerRunState | null  // null = not in a run
  towerRecord: number               // highest floor ever reached
  towerClaimedMilestones: number[]  // floors that have already been claimed (10, 20, 30...)
  // Quests
  questState: import("@/lib/game/data/quests").QuestState
  // Shop restock
  shopStock: ShopStock
  // Premium shop (unlocks at level 50)
  premiumShopStock?: PremiumShopStock
  // Daily Events
  activeEvents: ActiveEvent[]
  daysSinceLastEvent: number   // đếm số ngày liên tiếp không có event (pity)
  currentDay: number  // day counter (1-indexed, advances on 10-minute real-time day cycle)
  stageTreasuryUsed?: Record<number, number>  // per-stage treasury runs consumed in current resupply cycle (15 for stage 1, 10 for others)
  stageTreasuryLastResupplyDay?: number       // in-game day when Stage Treasury was last resupplied (every 3 days)
  // Luck buff from potions
  luckBuff: {
    tier: 1 | 2 | 3   // 1=small(+25%), 2=medium(+50%), 3=large(+75%)
    rollsLeft: number  // decrements on each roll (hero gacha + blessing/pact); expires at 0
  } | null
  // Auto-sell: rarities to instantly sell when a new hero is rolled
  autoSellRarities: Rarity[]
  // Pity counters for gacha banners
  gachaPity: {
    gemSinceLegendary: number   // hard pity at 200 → guaranteed legendary
    gemSinceMythic: number      // hard pity at 600 → guaranteed mythic
    goldSinceEpic: number       // hard pity at 30 → guaranteed epic
  }
  // Streak tracking
  winStreak?: number
  perfectStreak?: number
  streakLastStage?: number
  streakSameStageCount?: number
  // Battle history — last 30 battles
  battleHistory: BattleRecord[]
}

// ============================================================
// Battle History
// ============================================================

export type BattleHeroSnapshot = {
  templateId: string
  name: string
  rarity: string
  role: string
  level: number
  hpMax: number
  hpFinal: number      // HP at battle end (0 = dead)
  dead: boolean
}

export type BattleRecord = {
  id: string
  timestamp: number
  result: "victory" | "defeat" | "fled"
  stage: number
  isTower: boolean
  towerFloor?: number
  isPvp: boolean
  rounds: number
  goldDelta: number    // positive = earned, negative = lost
  gemsEarned: number
  // Team snapshots
  playerTeam: BattleHeroSnapshot[]
  enemyTeam: BattleHeroSnapshot[]
  // Combat log (full text for replay)
  log: { id: string; text: string; kind?: string }[]
  // Analysis hints — auto-generated
  deathOrder: string[]     // templateIds of player heroes that died, in order
  killedBy: Record<string, string>  // heroTemplateId → "killed by <enemy name>"
  synergiesUsed: string[]  // trait names active this battle
  defeatReasons: string[]  // human-readable strings explaining why the player lost
}

// ============================================================
// Daily Events
// ============================================================

export type GameEventId =
  | "blood_moon"        // Đêm Trăng Máu: kẻ địch +25% def, hp, damage
  | "war_economy"       // Chiến tranh: giá cả +25%, tiền phạt thua +25%
  | "black_market"      // Chợ Đen: hàng hoá giảm giá 30%
  | "golden_rain"       // Mưa Vàng: thưởng vàng x2
  | "gem_surge"         // Bão Ngọc: thưởng đá quý x2
  | "hero_blessing"     // Phúc Lành Anh Hùng: XP anh hùng x2
  | "ancient_curse"     // Lời Nguyền Cổ Đại: kẻ địch +50% ATK, ta -20% DEF
  | "double_drop"       // Rơi Đôi: vật phẩm drop x2
  | "training_day"      // Ngày Huấn Luyện: chi phí train -50%
  | "celestial_gate"    // Cổng Thiên Giới: tỉ lệ gacha Legendary/Mythic x2
  | "merchant_caravan"  // Đoàn Thương Nhân: shop có 2x hàng, giá -20%
  | "cursed_moon"       // Trăng Nguyền: mỗi trận thua mất thêm 50% vàng
  | "bounty_hunt"       // Săn Tiền Thưởng: mỗi trận thắng +50% vàng
  | "exp_festival"      // Lễ Hội Kinh Nghiệm: player XP x2
  | "storm_of_chaos"    // Bão Hỗn Mang: kẻ địch random buff mạnh, thưởng x3

export type GameEvent = {
  id: GameEventId
  name: string
  description: string
  icon: string
  rarity: "uncommon" | "rare" | "epic"
}

export type ActiveEvent = {
  eventId: GameEventId
  dayRolled: number   // ngày nào roll được
}

export type ShopKind = "weapon" | "armor" | "trinket" | "potion"

export type ShopStockItem = {
  itemId: string
  stock: number
  innate?: ItemInnate // rolled innate for purple+ items
  rolledStats?: Partial<Stats> // per-instance rolled flat stats (±20%)
  rolledStatMult?: Partial<Record<StatKey, number>> // per-instance rolled % base stats (±20%, quantized 1%)
  rolledPrice?: number // fair dynamic gold value based on rolled stats + innate
}

export type ShopStock = Record<
  ShopKind,
  {
    items: ShopStockItem[]
    refreshedAt: number // ms timestamp
    dayNumber: number // which shop day (1 day = 5 battles)
  }
>

export type PremiumShopStock = {
  items: ShopStockItem[]
  refreshedAt: number
  dayNumber: number
}
export type SynergyTier = {
  count: number
  description: string
  modifiers: Partial<Stats>
  // Optional: signature bonus id processed by engine (e.g., "thorns", "execute")
  bonusId?: string
}

export type SynergyDefinition = {
  trait: Trait
  name: string
  description: string
  tiers: SynergyTier[]
}

// ============================================================
// Infinite Tower
// ============================================================

export type TowerPostVictoryChoice = "choose_hero" | "confirm_continue" | null

export type TowerRunState = {
  floor: number             // current floor being fought (1-indexed)
  // Snapshot of team HP % after each battle (used to apply 30% heal)
  pendingHeal: boolean      // true = waiting for post-victory heal+swap UI
  // Which hero uid from bench the player wants to swap in (optional)
  pendingSwapHeroUid: string | null
  // Which slot in team they're swapping into
  pendingSwapSlot: number | null
  // Post-victory step: "choose_hero" | "confirm_continue" | null
  postVictoryStep: TowerPostVictoryChoice
}

// ============================================================
// ORDER INNATE v3 — Cơ Chế Độc Đáo (không chỉ cộng chỉ số)
// ============================================================

/** Ai nhận hiệu ứng */
export type OITarget =
  | "self" | "triggerUnit" | "allAllies" | "allEnemies"
  | "leftNeighbor" | "rightNeighbor" | "sameRow" | "frontRow" | "backRow"

/** Hiệu ứng áp dụng */
export type OIEffectKind =
  // ── Buff/debuff cơ bản (dùng ít) ─────────────────────────
  | { kind: "atkUp";       pct: number; turns: number }
  | { kind: "defUp";       pct: number; turns: number }
  | { kind: "spdUp";       pct: number; turns: number }
  | { kind: "critUp";      pct: number; turns: number }
  | { kind: "atkDown";     pct: number; turns: number }
  | { kind: "defDown";     pct: number; turns: number }
  | { kind: "spdDown";     pct: number; turns: number }
  | { kind: "shield";      pct: number; turns: number }
  | { kind: "healPct";     pct: number }
  | { kind: "energyGain";  amount: number }
  | { kind: "applyStatus"; status: StatusEffect["kind"]; value: number; turns: number }
  // ── Cơ chế độc đáo ────────────────────────────────────────
  | { kind: "reduceCooldown"; amount: number }
  | { kind: "shareEnergy";    amount: number }
  | { kind: "hpToEnergy";     hpPct: number; energyAmt: number }
  | { kind: "regenOnRow";     pct: number; turns: number }
  | { kind: "tauntSelf";      turns: number }
  | { kind: "resetSkill";     slot?: number }
  | { kind: "stackRegen";     pctPerAlly: number; turns: number }
  | { kind: "echoEnergy";     amount: number }
  | { kind: "transferShield"; pct: number }
  | { kind: "multi";          effects: OIEffectKind[] }

export type OIEffect = OIEffectKind & { target: OITarget }

/** Điều kiện kích hoạt */
export type OICondition =
  | { type: "afterTrait";   trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "beforeTrait";  trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "afterRole";    role: Role;   side: "ally" | "enemy" | "any" }
  | { type: "beforeRole";   role: Role;   side: "ally" | "enemy" | "any" }
  | { type: "fromLeft";     n: number }
  | { type: "fromRight";    n: number }
  | { type: "slotLte";      slot: number }
  | { type: "slotGte";      slot: number }
  | { type: "inRow";        row: BattleRow }
  | { type: "withinDistance"; distance: number; trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "exactDistance";  distance: number; trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "leftIs";       trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "rightIs";      trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "flankedBy";    trait: Trait; side: "ally" | "enemy" | "any" }
  | { type: "allyCountInRow";  row: BattleRow; count: number; op: ">=" | "<=" | "==" }
  | { type: "enemyCountInRow"; row: BattleRow; count: number; op: ">=" | "<=" | "==" }
  | { type: "and";          conditions: OICondition[] }
  | { type: "or";           conditions: OICondition[] }

export type OrderInnate = {
  id: string
  name: string
  description: string
  when: "turnStart"
  condition: OICondition
  effect: OIEffect
}

// Legacy aliases
export type OrderInnateEffect = OIEffect
export type OrderInnateTrigger = OICondition
