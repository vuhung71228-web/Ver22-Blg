import type {
  BattleRow,
  BattleUnit,
  CombatLogEntry,
  CombatState,
  GameState,
  HeroTemplate,
  OwnedHero,
  SkillTreePassives,
  Stats,
  TrainingBotConfig,
  TrainingDummyConfig,
  TrainingRoomConfig,
} from "@/lib/game/types"
import { HEROES, HEROES_BY_ID } from "@/lib/game/data/heroes"
import { computeSkillTreePassives } from "@/lib/game/data/skill-tree"
import type { HeroProgressionContext } from "@/lib/game/progression"
import {
  ENERGY_MAX,
  _fireHook,
  _setStpCache,
  applyAncientCdr,
  applyCrossTeamStartEffects,
  applyStartOfBattleEffects,
  applySynergyToUnit,
  computeSynergies,
  computeTurnOrder,
  effectiveSpd,
  ownedToUnit,
  uid,
} from "@/lib/game/engine/combat"

export const DEFAULT_TRAINING_CONFIG: TrainingRoomConfig = {
  dummy: {
    side: "enemy",
    row: "front",
    hpMax: 50_000,
    def: 100,
    res: 100,
    autoHeal: true,
  },
  bot: {
    heroTemplateId: "random",
  },
  noCooldown: false,
  teamLevelOverride: null,
  slotLevels: {},
}

export const TRAINING_MIN_LEVEL = 1
export const TRAINING_MAX_LEVEL = 200

export type TrainingHeroSelection = {
  ownedUid?: string
  templateId?: string
}

type PlayerSquadSpec = {
  owned: OwnedHero
  row: BattleRow
  slotIndex: number
  sourceOwnedUid?: string
  levelOverride: number | null
  preserveUid?: string
}

function normalizeLevelOverride(level: number | null | undefined): number | null {
  if (level === null || level === undefined || Number.isNaN(Number(level))) return null
  return Math.max(TRAINING_MIN_LEVEL, Math.min(TRAINING_MAX_LEVEL, Math.round(Number(level))))
}

function buildTrainingPlayerSquad(
  state: GameState,
  entries: PlayerSquadSpec[],
  noCooldown: boolean,
  logTarget: CombatLogEntry[],
) {
  const ordered = entries.slice().sort((a, b) => a.slotIndex - b.slotIndex)
  const playerTemplates = ordered.map(e => HEROES_BY_ID[e.owned.templateId]).filter(Boolean)
  const playerSyn = computeSynergies(playerTemplates)

  const playerBonuses: Partial<Stats> = {
    atk: state.playerStats.attackBonus,
    mag: state.playerStats.magicBonus,
    def: state.playerStats.defenseBonus,
    hp: state.playerStats.hpBonus,
    spd: state.playerStats.speedBonus,
    crit: state.playerStats.critBonus,
  }

  const stp: SkillTreePassives = computeSkillTreePassives(state.skillTree?.nodes ?? {})
  _setStpCache(stp)

  const progression: HeroProgressionContext = {
    clearedStage: state.clearedStage ?? 0,
    accountLevel: state.level ?? 1,
  }

  const playerUnits = ordered
    .map((entry) => {
      const tpl = HEROES_BY_ID[entry.owned.templateId]
      const lvlOverride = normalizeLevelOverride(entry.levelOverride)
      const heroInput: OwnedHero = lvlOverride !== null
        ? { ...entry.owned, level: lvlOverride }
        : entry.owned
      // Omit progression seal cap when user explicitly tests a custom level in Training Room
      const progCtx = lvlOverride !== null ? undefined : progression
      const built = ownedToUnit(heroInput, "player", playerBonuses, progCtx, state.inventory)
      const row: BattleRow = tpl?.range === "melee" ? "front" : entry.row
      const u: BattleUnit = {
        ...built,
        uid: entry.preserveUid ?? `train_${uid()}`,
        row,
        slotIndex: entry.slotIndex,
        sourceOwnedUid: entry.sourceOwnedUid,
        trainingLevelOverride: lvlOverride,
      }
      const totalAtkPct = stp.atkPct + (stp.teamAtkPct ?? 0)
      const totalMagPct = stp.magPct + (stp.teamMagPct ?? 0)
      const totalHpPct  = stp.hpPct  + (stp.teamHpPct  ?? 0)
      u.stats = {
        ...u.stats,
        atk:       Math.round(u.stats.atk  * (1 + totalAtkPct)),
        mag:       Math.round(u.stats.mag  * (1 + totalMagPct)),
        def:       Math.round(u.stats.def  * (1 + stp.defPct)),
        res:       Math.round(u.stats.res  * (1 + stp.defPct * 0.5)),
        critDmg:   u.stats.critDmg + stp.critDmgBonus,
        lifesteal: u.stats.lifesteal + stp.lifeStealBonus,
        eva:       u.stats.eva + stp.evaBonus,
      }
      u.hpMax = Math.round(u.hpMax * (1 + totalHpPct))
      u.hp = u.hpMax
      if (stp.spellbladeBonus > 0) {
        u.stats.atk = Math.round(u.stats.atk + u.stats.mag * stp.spellbladeBonus)
      }
      if (stp.startEnergyBonus > 0) {
        u.energy = Math.min(u.energyMax, u.energy + stp.startEnergyBonus)
      }
      if ((stp.shieldPct ?? 0) > 0) {
        u.statuses.push({ id: uid(), name: "Khiên Kỹ Năng", kind: "shield", value: stp.shieldPct, turns: 999 })
      }
      if ((stp.regenPct ?? 0) > 0) {
        u.statuses.push({ id: uid(), name: "Tái Sinh Kỹ Năng", kind: "regen", value: stp.regenPct, turns: 999 })
      }
      return u
    })
    .map((u) => applySynergyToUnit(u, playerSyn))

  for (const u of playerUnits) {
    applyStartOfBattleEffects(u)
  }

  applyAncientCdr(playerUnits, playerSyn, logTarget)
  if (stp.ultimateCdReduce > 0) {
    for (const u of playerUnits) {
      u.cooldowns = u.cooldowns.map(cd => Math.max(0, cd - stp.ultimateCdReduce)) as [number, number, number]
    }
  }

  for (const u of playerUnits) {
    if (noCooldown) {
      u.cooldowns = [0, 0, 0]
      u.energy = u.energyMax
    }
    ;(u as any).__initStats = { ...u.stats }
  }

  return { playerUnits, playerSyn }
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

function unitOffenseScore(u: BattleUnit): number {
  const baseOff = Math.max(u.stats.atk, u.stats.mag, 1)
  const critChance = clamp(u.stats.crit ?? 0, 0, 100) / 100
  const critBonus = Math.max(0, (u.stats.critDmg ?? 150) - 100) / 100
  return baseOff * (1 + critChance * critBonus)
}

export type BotCalibrationSummary = {
  botCount: number
  targetTotalHp: number
  targetAvgDef: number
  targetAvgRes: number
  targetAvgSpd: number
  targetAvgLevel: number
}

export function estimateBotCalibration(playerUnits: BattleUnit[]): BotCalibrationSummary {
  const realPlayers = playerUnits.filter(u => u.side === "player" && !u.isDummy)
  const count = clamp(realPlayers.length, 1, 6)
  if (realPlayers.length === 0) {
    return {
      botCount: 1,
      targetTotalHp: 2000,
      targetAvgDef: 60,
      targetAvgRes: 60,
      targetAvgSpd: 105,
      targetAvgLevel: 1,
    }
  }
  const n = realPlayers.length
  const totalHp = realPlayers.reduce((s, u) => s + Math.max(1, u.hpMax), 0)
  const avgDef = realPlayers.reduce((s, u) => s + Math.max(0, u.stats.def), 0) / n
  const avgRes = realPlayers.reduce((s, u) => s + Math.max(0, u.stats.res), 0) / n
  const avgSpd = realPlayers.reduce((s, u) => s + Math.max(1, u.stats.spd), 0) / n
  const avgLvl = Math.max(1, Math.round(realPlayers.reduce((s, u) => s + (u.level || 1), 0) / n))
  return {
    botCount: count,
    targetTotalHp: totalHp,
    targetAvgDef: Math.round(avgDef),
    targetAvgRes: Math.round(avgRes),
    targetAvgSpd: Math.round(avgSpd),
    targetAvgLevel: avgLvl,
  }
}

export function createTrainingDummyUnit(
  config: TrainingDummyConfig,
  existingUnits: BattleUnit[],
): BattleUnit {
  const sideUnits = existingUnits.filter(u => u.side === config.side)
  const existingDummiesOnSide = sideUnits.filter(u => u.isDummy).length
  const hpMax = Math.max(100, Math.round(config.hpMax || 50_000))
  const def = Math.max(0, Math.round(config.def ?? 0))
  const res = Math.max(0, Math.round(config.res ?? 0))
  const prefix = config.side === "enemy" ? "Bù Nhìn Địch" : "Bù Nhìn Đồng Minh"
  const name = `${prefix} #${existingDummiesOnSide + 1}`

  const unit: BattleUnit = {
    uid: `dummy_${uid()}`,
    side: config.side,
    row: config.row,
    templateId: "__training_dummy__",
    name,
    rarity: "common",
    range: config.row === "front" ? "melee" : "ranged",
    // Use warrior instead of tank so dummies never trigger Tank Intercept on other units
    role: "warrior",
    origins: [],
    level: 1,
    hpMax,
    hp: hpMax,
    energy: 0,
    energyMax: ENERGY_MAX,
    stats: {
      hp: hpMax,
      atk: 0,
      mag: 0,
      def,
      res,
      spd: 85,
      crit: 0,
      critDmg: 150,
      acc: 100,
      eva: 0,
      lifesteal: 0,
    },
    skills: [],
    skillLevels: [1, 1, 1],
    passiveId: "",
    cooldowns: [0, 0, 0],
    statuses: [],
    build: "bruiser",
    synergyText: [],
    itemPassives: [],
    equipment: {},
    slotIndex: sideUnits.length,
    isDummy: true,
    dummyAutoHeal: !!config.autoHeal,
    damageTakenTotal: 0,
  }
  ;(unit as any).__initStats = { ...unit.stats }
  return unit
}

function pickRandomTemplate(pool: HeroTemplate[], usedIds: Set<string>): HeroTemplate {
  const unused = pool.filter(h => !usedIds.has(h.id))
  const src = unused.length > 0 ? unused : pool.length > 0 ? pool : HEROES
  return src[Math.floor(Math.random() * src.length)]
}

/**
 * Generates an enemy combat bot squad whose hero count and combat stats are
 * automatically calibrated to match the player's actual squad strength.
 */
export function buildTrainingBotUnits(
  playerUnits: BattleUnit[],
  botConfig: TrainingBotConfig,
): BattleUnit[] {
  const realPlayers = playerUnits.filter(u => u.side === "player" && !u.isDummy)
  const playerCount = clamp(realPlayers.length || 1, 1, 6)

  // Determine how many front vs back bots to summon to match a balanced squad
  const playerFrontCount = realPlayers.filter(u => u.row === "front").length
  const desiredFrontCount = playerCount === 1
    ? 1
    : clamp(playerFrontCount || Math.ceil(playerCount * 0.45), 1, Math.min(3, playerCount))

  const chosen: Array<{ tpl: HeroTemplate; row: BattleRow }> = []
  const usedIds = new Set<string>()

  const explicitTpl = botConfig.heroTemplateId && botConfig.heroTemplateId !== "random"
    ? HEROES_BY_ID[botConfig.heroTemplateId]
    : undefined

  let frontAssigned = 0
  if (explicitTpl) {
    const row: BattleRow = playerCount === 1 || explicitTpl.range === "melee" ? "front" : "back"
    if (row === "front") frontAssigned++
    chosen.push({ tpl: explicitTpl, row })
    usedIds.add(explicitTpl.id)
  }

  const meleePool = HEROES.filter(h => h.range === "melee" || h.role === "tank" || h.role === "warrior")
  const rangedPool = HEROES.filter(h => h.range === "ranged" || h.role === "mage" || h.role === "marksman" || h.role === "support")

  while (chosen.length < playerCount) {
    const needFront = frontAssigned < desiredFrontCount
    const pool = needFront ? meleePool : rangedPool
    const tpl = pickRandomTemplate(pool, usedIds)
    usedIds.add(tpl.id)
    const row: BattleRow = needFront ? "front" : "back"
    if (row === "front") frontAssigned++
    chosen.push({ tpl, row })
  }

  // Ensure at least 1 bot occupies front row so targeting behaves cleanly
  if (!chosen.some(c => c.row === "front") && chosen.length > 0) {
    chosen[0].row = "front"
  }

  const avgLevel = realPlayers.length > 0
    ? clamp(Math.round(realPlayers.reduce((s, u) => s + (u.level || 1), 0) / realPlayers.length), 1, 200)
    : 1
  const avgSkillLevel = realPlayers.length > 0
    ? clamp(
        Math.round(
          realPlayers.reduce(
            (s, u) => s + (u.skillLevels[0] + u.skillLevels[1] + u.skillLevels[2]) / 3,
            0,
          ) / realPlayers.length,
        ),
        1,
        5,
      )
    : 1

  const botOwned: OwnedHero[] = chosen.map((c, idx) => ({
    uid: `bot_${uid()}_${idx}`,
    templateId: c.tpl.id,
    level: avgLevel,
    xp: 0,
    heroSkillPoints: 0,
    equipment: {},
    equipmentInvUid: {},
    skillLevels: [avgSkillLevel, avgSkillLevel, avgSkillLevel],
  }))

  const botSyn = computeSynergies(chosen.map(c => c.tpl))
  const botUnits = botOwned
    .map((o, idx) => {
      const unit = { ...ownedToUnit(o, "enemy"), row: chosen[idx].row, slotIndex: idx }
      return applySynergyToUnit(unit, botSyn)
    })

  // Calibrate bot squad stats to match total & average strength of the player squad
  if (realPlayers.length > 0 && botUnits.length > 0) {
    const playerTotalHp = realPlayers.reduce((s, u) => s + Math.max(1, u.hpMax), 0)
    const playerTotalOffense = realPlayers.reduce((s, u) => s + unitOffenseScore(u), 0)
    const playerAvgDef = realPlayers.reduce((s, u) => s + Math.max(1, u.stats.def), 0) / realPlayers.length
    const playerAvgRes = realPlayers.reduce((s, u) => s + Math.max(1, u.stats.res), 0) / realPlayers.length
    const playerAvgSpd = realPlayers.reduce((s, u) => s + Math.max(1, u.stats.spd), 0) / realPlayers.length
    const playerAvgCrit = realPlayers.reduce((s, u) => s + (u.stats.crit ?? 0), 0) / realPlayers.length
    const playerAvgCritDmg = realPlayers.reduce((s, u) => s + (u.stats.critDmg ?? 150), 0) / realPlayers.length

    const botTotalHp = botUnits.reduce((s, u) => s + Math.max(1, u.hpMax), 0)
    const botTotalOffense = botUnits.reduce((s, u) => s + unitOffenseScore(u), 0)
    const botAvgDef = botUnits.reduce((s, u) => s + Math.max(1, u.stats.def), 0) / botUnits.length
    const botAvgRes = botUnits.reduce((s, u) => s + Math.max(1, u.stats.res), 0) / botUnits.length
    const botAvgSpd = botUnits.reduce((s, u) => s + Math.max(1, u.stats.spd), 0) / botUnits.length

    const hpScale = clamp(playerTotalHp / Math.max(1, botTotalHp), 0.25, 16)
    const offScale = clamp(playerTotalOffense / Math.max(1, botTotalOffense), 0.25, 16)
    const defScale = clamp(playerAvgDef / Math.max(1, botAvgDef), 0.35, 8)
    const resScale = clamp(playerAvgRes / Math.max(1, botAvgRes), 0.35, 8)
    const spdScale = clamp(playerAvgSpd / Math.max(1, botAvgSpd), 0.65, 2.2)

    for (const b of botUnits) {
      b.stats = {
        ...b.stats,
        hp: Math.max(100, Math.round(b.stats.hp * hpScale)),
        atk: Math.max(1, Math.round(b.stats.atk * offScale)),
        mag: Math.max(1, Math.round(b.stats.mag * offScale)),
        def: Math.max(0, Math.round(b.stats.def * defScale)),
        res: Math.max(0, Math.round(b.stats.res * resScale)),
        spd: clamp(Math.round(b.stats.spd * spdScale), 50, 450),
        crit: clamp(Math.round((b.stats.crit + playerAvgCrit) / 2), 0, 85),
        critDmg: clamp(Math.round((b.stats.critDmg + playerAvgCritDmg) / 2), 130, 320),
      }
      b.hpMax = b.stats.hp
      b.hp = b.hpMax
      ;(b as any).__baseStats = { ...b.stats }
      ;(b as any).__initStats = { ...b.stats }
      applyStartOfBattleEffects(b)
    }
    applyAncientCdr(botUnits, botSyn, [])
  } else {
    for (const b of botUnits) {
      ;(b as any).__initStats = { ...b.stats }
      applyStartOfBattleEffects(b)
    }
  }

  return botUnits
}

export function buildTrainingCombatState(
  state: GameState,
  teamUids: (string | null)[],
  teamRows: BattleRow[],
  config: TrainingRoomConfig,
  spawnInitialBot = true,
): CombatState {
  const noCooldown = Boolean(config.noCooldown)
  const teamLvlOverride = normalizeLevelOverride(config.teamLevelOverride)
  const slotLevels: Record<number, number> = {}
  if (config.slotLevels) {
    for (const [k, v] of Object.entries(config.slotLevels)) {
      const n = normalizeLevelOverride(v)
      if (n !== null) slotLevels[Number(k)] = n
    }
  }

  const squadSpecs: PlayerSquadSpec[] = []
  teamUids.forEach((id, i) => {
    if (!id) return
    const owned = state.heroes.find(h => h.uid === id)
    if (!owned) return
    const tpl = HEROES_BY_ID[owned.templateId]
    const rawRow = teamRows[i] ?? (tpl?.range === "melee" ? "front" : "back")
    const row: BattleRow = tpl?.range === "melee" ? "front" : rawRow
    const levelOverride = slotLevels[i] ?? teamLvlOverride
    squadSpecs.push({
      owned,
      row,
      slotIndex: i,
      sourceOwnedUid: owned.uid,
      levelOverride,
    })
  })

  const initialLog: CombatLogEntry[] = []
  const { playerUnits, playerSyn } = buildTrainingPlayerSquad(state, squadSpecs, noCooldown, initialLog)

  const enemyUnits = spawnInitialBot
    ? buildTrainingBotUnits(playerUnits, config.bot)
    : []

  const botTemplates = enemyUnits.map(u => HEROES_BY_ID[u.templateId]).filter(Boolean)
  const enemySyn = computeSynergies(botTemplates)
  applyCrossTeamStartEffects(playerUnits, enemyUnits, playerSyn, enemySyn)

  const all = [...playerUnits, ...enemyUnits]
  for (const u of all) {
    ;(u as any).__initStats = { ...u.stats }
  }
  const order = computeTurnOrder(all)
  initialLog.unshift({
    id: uid(),
    text: `🎯 Phòng Tập bắt đầu! ${playerUnits.length} tướng ta${enemyUnits.length > 0 ? ` · ${enemyUnits.length} bot chiến đấu cân bằng` : ""}${noCooldown ? " · Không hồi chiêu" : ""}.`,
    kind: "system",
  })

  const firstInOrder = all.find(u => u.uid === order[0])
  const cs: CombatState = {
    stage: 0,
    turn: 0,
    units: all,
    order,
    activeUnitIndex: 0,
    round: 1,
    log: initialLog,
    ended: null,
    awaitingPlayerInput: !!firstInOrder && firstInOrder.side === "player" && !firstInOrder.isDummy,
    watchMode: false,
    watchSpeed: 1,
    potionLastUsedRound: -99,
    isTraining: true,
    trainingConfig: {
      dummy: { ...config.dummy },
      bot: { ...config.bot },
      noCooldown,
      teamLevelOverride: teamLvlOverride,
      slotLevels,
    },
    reserveUnits: [],
    enemyReserveUnits: [],
  }

  for (const u of all) {
    _fireHook("onBattleStart", cs, u)
  }
  if (noCooldown) {
    for (const u of playerUnits) {
      u.cooldowns = [0, 0, 0]
      u.energy = u.energyMax
    }
  }

  return cs
}

export function spawnDummyInCombat(next: CombatState, dummyCfg: TrainingDummyConfig): BattleUnit {
  const dummy = createTrainingDummyUnit(dummyCfg, next.units)
  next.units.push(dummy)
  // Insert dummy into current round order after active unit
  const insertAt = Math.min(next.activeUnitIndex + 1, next.order.length)
  next.order.splice(insertAt, 0, dummy.uid)
  if (next.trainingConfig) {
    next.trainingConfig = { ...next.trainingConfig, dummy: { ...dummyCfg } }
  }
  next.log.push({
    id: uid(),
    text: `🎯 Triệu hồi ${dummy.name} (${dummy.hpMax.toLocaleString()} HP · DEF ${dummy.stats.def} · RES ${dummy.stats.res}${dummy.dummyAutoHeal ? " · Tự hồi máu" : ""}).`,
    kind: "system",
  })
  return dummy
}

export function spawnBotsInCombat(next: CombatState, botCfg: TrainingBotConfig): BattleUnit[] {
  const activeUid = next.order[next.activeUnitIndex]
  // Keep all player units & all enemy dummies; replace existing non-dummy enemy bots
  const keptUnits = next.units.filter(u => !(u.side === "enemy" && !u.isDummy))
  const playerBaseline = keptUnits.filter(u => u.side === "player" && !u.isDummy)
  const newBots = buildTrainingBotUnits(playerBaseline, botCfg)

  next.units = [...keptUnits, ...newBots]
  const aliveOrder = next.units
    .filter(u => u.hp > 0)
    .slice()
    .sort((a, b) => effectiveSpd(b) - effectiveSpd(a))
    .map(u => u.uid)
  next.order = aliveOrder

  const keptActiveIdx = activeUid ? next.order.indexOf(activeUid) : -1
  next.activeUnitIndex = keptActiveIdx >= 0 ? keptActiveIdx : 0

  const currentActor = next.units.find(u => u.uid === next.order[next.activeUnitIndex])
  next.awaitingPlayerInput = !!currentActor && currentActor.side === "player" && !currentActor.isDummy && currentActor.hp > 0

  if (next.trainingConfig) {
    next.trainingConfig = { ...next.trainingConfig, bot: { ...botCfg } }
  }
  for (const b of newBots) {
    _fireHook("onBattleStart", next, b)
  }
  next.log.push({
    id: uid(),
    text: `🤖 Triệu hồi ${newBots.length} bot chiến đấu cân bằng lực chiến.`,
    kind: "system",
  })
  return newBots
}

export function healPlayerTeamInCombat(next: CombatState): number {
  let count = 0
  const activeUid = next.order[next.activeUnitIndex]
  for (const u of next.units) {
    if (u.side !== "player" || u.isDummy) continue
    const wasDead = u.hp <= 0
    u.hp = u.hpMax
    ;(u as any).__deathHandled = false
    u.statuses = u.statuses.filter(s =>
      s.kind === "__tracker" || !["burn", "bleed", "poison", "stun", "silence", "defDown", "atkDown", "spdDown", "antiHeal", "freeze", "warFire"].includes(s.kind),
    )
    if (next.trainingConfig?.noCooldown) {
      u.cooldowns = [0, 0, 0]
      u.energy = u.energyMax
    }
    if (wasDead && !next.order.includes(u.uid)) {
      next.order.push(u.uid)
    }
    count++
  }

  // Ensure active unit points to a valid alive hero (prefer player hero if team was previously wiped)
  let cur = activeUid ? next.units.find(u => u.uid === activeUid && u.hp > 0) : undefined
  if (!cur) {
    next.order = next.units
      .filter(u => u.hp > 0)
      .slice()
      .sort((a, b) => effectiveSpd(b) - effectiveSpd(a))
      .map(u => u.uid)
    const firstPlayerIdx = next.order.findIndex(id => {
      const unit = next.units.find(u => u.uid === id)
      return unit && unit.side === "player" && !unit.isDummy && unit.hp > 0
    })
    next.activeUnitIndex = firstPlayerIdx >= 0 ? firstPlayerIdx : 0
    cur = next.units.find(u => u.uid === next.order[next.activeUnitIndex])
  }
  next.awaitingPlayerInput = !!cur && cur.side === "player" && !cur.isDummy && cur.hp > 0

  next.log.push({
    id: uid(),
    text: `💚 Hồi đầy toàn bộ HP cho ${count} tướng đội hình!`,
    kind: "heal",
  })
  return count
}

export function resetDummyDamageInCombat(next: CombatState): void {
  for (const u of next.units) {
    if (u.isDummy) u.damageTakenTotal = 0
  }
}

export function clearTrainingUnitsInCombat(
  next: CombatState,
  target: "dummies" | "bots" | "all",
): number {
  const activeUid = next.order[next.activeUnitIndex]
  const before = next.units.length
  next.units = next.units.filter(u => {
    if (u.side === "player" && !u.isDummy) return true
    if (target === "dummies") return !u.isDummy
    if (target === "bots") return !(u.side === "enemy" && !u.isDummy)
    return false
  })
  const removed = before - next.units.length
  const remainingUids = new Set(next.units.map(u => u.uid))
  next.order = next.order.filter(id => remainingUids.has(id))
  if (next.order.length === 0) {
    next.order = next.units.filter(u => u.hp > 0).map(u => u.uid)
    next.activeUnitIndex = 0
  } else {
    const idx = activeUid ? next.order.indexOf(activeUid) : -1
    if (idx >= 0) next.activeUnitIndex = idx
    else next.activeUnitIndex = Math.min(next.activeUnitIndex, next.order.length - 1)
  }
  const cur = next.units.find(u => u.uid === next.order[next.activeUnitIndex])
  next.awaitingPlayerInput = !!cur && cur.side === "player" && !cur.isDummy && cur.hp > 0
  return removed
}

function makeSandboxOwnedHero(templateId: string, baseLevel: number): OwnedHero {
  return {
    uid: `trial_${templateId}`,
    templateId,
    level: clamp(Math.round(baseLevel || 1), TRAINING_MIN_LEVEL, TRAINING_MAX_LEVEL),
    xp: 0,
    heroSkillPoints: 0,
    equipment: {},
    equipmentInvUid: {},
    skillLevels: [1, 1, 1],
  }
}

function unitToSquadSpec(unit: BattleUnit, state: GameState): PlayerSquadSpec {
  const matchedOwned = unit.sourceOwnedUid
    ? state.heroes.find(h => h.uid === unit.sourceOwnedUid)
    : undefined
  const owned: OwnedHero = matchedOwned ?? {
    uid: `trial_${unit.templateId}`,
    templateId: unit.templateId,
    level: unit.level || 1,
    xp: 0,
    heroSkillPoints: 0,
    equipment: { ...unit.equipment },
    equipmentInvUid: {},
    skillLevels: [...unit.skillLevels] as [number, number, number],
    blessingPactId: unit.blessingPactId,
  }
  return {
    owned,
    row: unit.row,
    slotIndex: unit.slotIndex,
    sourceOwnedUid: matchedOwned?.uid,
    levelOverride: unit.trainingLevelOverride ?? null,
    preserveUid: unit.uid,
  }
}

function replacePlayerSquadInCombat(
  next: CombatState,
  state: GameState,
  specs: PlayerSquadSpec[],
  preferredSlot?: number,
): BattleUnit[] {
  const activeUnit = next.units.find(u => u.uid === next.order[next.activeUnitIndex])
  const activeUid = activeUnit?.uid
  const activeSlot = activeUnit && activeUnit.side === "player" && !activeUnit.isDummy ? activeUnit.slotIndex : preferredSlot
  const noCooldown = Boolean(next.trainingConfig?.noCooldown)

  const keptOthers = next.units.filter(u => !(u.side === "player" && !u.isDummy))
  const { playerUnits } = buildTrainingPlayerSquad(state, specs, noCooldown, [])

  next.units = [...playerUnits, ...keptOthers]
  for (const u of playerUnits) {
    _fireHook("onBattleStart", next, u)
  }
  if (noCooldown) {
    for (const u of playerUnits) {
      u.cooldowns = [0, 0, 0]
      u.energy = u.energyMax
    }
  }

  next.order = next.units
    .filter(u => u.hp > 0)
    .slice()
    .sort((a, b) => effectiveSpd(b) - effectiveSpd(a))
    .map(u => u.uid)

  let nextIdx = activeUid ? next.order.indexOf(activeUid) : -1
  if (nextIdx < 0 && activeSlot !== undefined) {
    const slotReplacement = playerUnits.find(u => u.slotIndex === activeSlot && u.hp > 0)
    if (slotReplacement) nextIdx = next.order.indexOf(slotReplacement.uid)
  }
  if (nextIdx < 0) {
    nextIdx = next.order.findIndex(id => {
      const unit = next.units.find(u => u.uid === id)
      return unit && unit.side === "player" && !unit.isDummy && unit.hp > 0
    })
  }
  next.activeUnitIndex = nextIdx >= 0 ? nextIdx : 0
  const cur = next.units.find(u => u.uid === next.order[next.activeUnitIndex])
  next.awaitingPlayerInput = !!cur && cur.side === "player" && !cur.isDummy && cur.hp > 0
  return playerUnits
}

export function setTrainingPlayerSlotInCombat(
  next: CombatState,
  state: GameState,
  slotIndex: number,
  selection: TrainingHeroSelection | null,
): { ok: boolean; label?: string } {
  const safeSlot = clamp(Math.round(slotIndex), 0, 5)
  const currentPlayers = next.units
    .filter(u => u.side === "player" && !u.isDummy)
    .sort((a, b) => a.slotIndex - b.slotIndex)
  const specsBySlot = new Map<number, PlayerSquadSpec>()
  for (const u of currentPlayers) {
    specsBySlot.set(u.slotIndex, unitToSquadSpec(u, state))
  }

  if (selection === null) {
    if (!specsBySlot.has(safeSlot) || specsBySlot.size <= 1) return { ok: false }
    const removed = specsBySlot.get(safeSlot)!
    specsBySlot.delete(safeSlot)
    const cfg = next.trainingConfig ?? { ...DEFAULT_TRAINING_CONFIG }
    const nextSlotLevels = { ...(cfg.slotLevels ?? {}) }
    delete nextSlotLevels[safeSlot]
    next.trainingConfig = { ...cfg, slotLevels: nextSlotLevels }
    replacePlayerSquadInCombat(next, state, Array.from(specsBySlot.values()))
    const tplName = HEROES_BY_ID[removed.owned.templateId]?.name ?? "tướng"
    next.log.push({ id: uid(), text: `🔄 Đã gỡ ${tplName} khỏi vị trí #${safeSlot + 1}.`, kind: "system" })
    return { ok: true, label: tplName }
  }

  const existing = specsBySlot.get(safeSlot)
  const avgLevel = currentPlayers.length > 0
    ? Math.round(currentPlayers.reduce((sum, u) => sum + (u.level || 1), 0) / currentPlayers.length)
    : Math.max(1, state.level || 1)
  const cfg = next.trainingConfig ?? { ...DEFAULT_TRAINING_CONFIG }
  const defaultLvlOverride = existing?.levelOverride ?? cfg.slotLevels?.[safeSlot] ?? cfg.teamLevelOverride ?? null

  if (selection.ownedUid) {
    const owned = state.heroes.find(h => h.uid === selection.ownedUid)
    if (!owned) return { ok: false }
    const tpl = HEROES_BY_ID[owned.templateId]
    if (!tpl) return { ok: false }

    // If this owned hero is already in another slot, swap cleanly
    let dupSlot: number | undefined
    for (const [s, spec] of specsBySlot.entries()) {
      if (s !== safeSlot && spec.sourceOwnedUid === owned.uid) {
        dupSlot = s
        break
      }
    }
    if (dupSlot !== undefined) {
      const dupSpec = specsBySlot.get(dupSlot)!
      specsBySlot.set(safeSlot, { ...dupSpec, slotIndex: safeSlot })
      if (existing) {
        specsBySlot.set(dupSlot, { ...existing, slotIndex: dupSlot })
      } else {
        specsBySlot.delete(dupSlot)
      }
    } else {
      const row: BattleRow = tpl.range === "melee" ? "front" : (existing?.row ?? "back")
      specsBySlot.set(safeSlot, {
        owned,
        row,
        slotIndex: safeSlot,
        sourceOwnedUid: owned.uid,
        levelOverride: defaultLvlOverride,
      })
    }
    replacePlayerSquadInCombat(next, state, Array.from(specsBySlot.values()), safeSlot)
    next.log.push({ id: uid(), text: `🔄 Đã đưa ${tpl.name} vào vị trí #${safeSlot + 1}.`, kind: "system" })
    return { ok: true, label: tpl.name }
  }

  if (selection.templateId) {
    const tpl = HEROES_BY_ID[selection.templateId]
    if (!tpl) return { ok: false }
    const trialOwned = makeSandboxOwnedHero(tpl.id, avgLevel)
    const row: BattleRow = tpl.range === "melee" ? "front" : (existing?.row ?? "back")
    specsBySlot.set(safeSlot, {
      owned: trialOwned,
      row,
      slotIndex: safeSlot,
      sourceOwnedUid: undefined,
      levelOverride: defaultLvlOverride ?? avgLevel,
    })
    replacePlayerSquadInCombat(next, state, Array.from(specsBySlot.values()), safeSlot)
    next.log.push({ id: uid(), text: `🔄 Đã chọn thử ${tpl.name} ở vị trí #${safeSlot + 1}.`, kind: "system" })
    return { ok: true, label: tpl.name }
  }

  return { ok: false }
}

export function toggleTrainingPlayerRowInCombat(next: CombatState, slotIndex: number): boolean {
  const safeSlot = clamp(Math.round(slotIndex), 0, 5)
  const target = next.units.find(u => u.side === "player" && !u.isDummy && u.slotIndex === safeSlot)
  if (!target || target.range === "melee") return false
  target.row = target.row === "front" ? "back" : "front"
  target.isResting = false
  return true
}

export function setTrainingHeroLevelInCombat(
  next: CombatState,
  state: GameState,
  target: { unitUid: string } | "all",
  level: number | null,
): { ok: boolean; normalized: number | null } {
  const normalized = normalizeLevelOverride(level)
  const currentPlayers = next.units
    .filter(u => u.side === "player" && !u.isDummy)
    .sort((a, b) => a.slotIndex - b.slotIndex)
  if (currentPlayers.length === 0) return { ok: false, normalized }

  const cfg = next.trainingConfig ?? { ...DEFAULT_TRAINING_CONFIG }
  const nextSlotLevels = { ...(cfg.slotLevels ?? {}) }
  let nextTeamOverride = cfg.teamLevelOverride ?? null

  const specs = currentPlayers.map(u => {
    const spec = unitToSquadSpec(u, state)
    if (target === "all") {
      spec.levelOverride = normalized
    } else if (u.uid === target.unitUid) {
      spec.levelOverride = normalized
      if (normalized === null) delete nextSlotLevels[u.slotIndex]
      else nextSlotLevels[u.slotIndex] = normalized
    }
    return spec
  })

  if (target === "all") {
    nextTeamOverride = normalized
    for (const k of Object.keys(nextSlotLevels)) delete nextSlotLevels[Number(k)]
  }

  next.trainingConfig = {
    ...cfg,
    teamLevelOverride: nextTeamOverride,
    slotLevels: nextSlotLevels,
  }

  replacePlayerSquadInCombat(next, state, specs)
  next.log.push({
    id: uid(),
    text: target === "all"
      ? (normalized === null ? "🎚 Đã đặt toàn đội về cấp gốc." : `🎚 Đã đặt cấp toàn đội thành Lv.${normalized}.`)
      : (() => {
          const hero = currentPlayers.find(u => u.uid === target.unitUid)
          const name = hero?.name ?? "Tướng"
          return normalized === null ? `🎚 Đã đặt ${name} về cấp gốc.` : `🎚 Đã đặt ${name} thành Lv.${normalized}.`
        })(),
    kind: "system",
  })
  return { ok: true, normalized }
}

export function toggleTrainingNoCooldownInCombat(next: CombatState): boolean {
  const cfg = next.trainingConfig ?? { ...DEFAULT_TRAINING_CONFIG }
  const enabled = !Boolean(cfg.noCooldown)
  next.trainingConfig = { ...cfg, noCooldown: enabled }
  if (enabled) {
    for (const u of next.units) {
      if (u.side === "player" && !u.isDummy) {
        u.cooldowns = [0, 0, 0]
        u.energy = u.energyMax
      }
    }
  }
  next.log.push({
    id: uid(),
    text: enabled
      ? "∞ Đã bật Tắt Hồi Chiêu (kỹ năng 0 CD & Tối Thượng không tốn năng lượng)."
      : "⏳ Đã tắt chế độ Không Hồi Chiêu.",
    kind: "system",
  })
  return enabled
}
