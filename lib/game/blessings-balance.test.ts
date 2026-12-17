import test from "node:test"
import assert from "node:assert/strict"

import {
  ALL_BLESSINGS_PACTS,
  ALL_BY_ID,
  BLESSINGS,
  PACTS,
  applyHookDamage,
  applyHookHeal,
  hasAntiHeal,
  isDamageImmune,
  processLightMemories,
} from "./data/blessings"
import { HEROES, HEROES_BY_ID } from "./data/heroes"
import { SKILLS } from "./data/skills"
import {
  _fireHook as fireHook,
  advanceCombatTurn,
  aiChooseAction,
  applyWarFire,
  buildCombatState,
  buildPvpCombatState,
  canCastSkill,
  consumePotionInCombat,
  performBasicAttack,
  performSkill,
  processEndOfTurn,
  resolveLethalProtection,
  syncUnitDeaths,
} from "./engine/combat"
import type {
  BattleUnit,
  CombatState,
  GameState,
  OwnedHero,
  Rarity,
  Stats,
} from "./types"

// ─────────────────────────────────────────────────────────────
// Test Harness Helpers
// ─────────────────────────────────────────────────────────────

function makeOwnedHero(
  templateId: string,
  opts: {
    uid?: string
    level?: number
    blessingPactId?: string
    equipment?: OwnedHero["equipment"]
  } = {},
): OwnedHero {
  return {
    uid: opts.uid ?? `hero_${templateId}_${Math.random().toString(36).slice(2, 7)}`,
    templateId,
    level: opts.level ?? 35,
    xp: 0,
    heroSkillPoints: 0,
    skillLevels: [3, 3, 3],
    equipment: opts.equipment ?? {},
    equipmentInvUid: {},
    blessingPactId: opts.blessingPactId,
  }
}

function makeUnit(opts: {
  uid?: string
  side?: "player" | "enemy"
  row?: "front" | "back"
  name?: string
  templateId?: string
  hp?: number
  hpMax?: number
  atk?: number
  mag?: number
  def?: number
  res?: number
  spd?: number
  crit?: number
  critDmg?: number
  lifesteal?: number
  energy?: number
  blessingPactId?: string
  equipment?: OwnedHero["equipment"]
  itemPassives?: BattleUnit["itemPassives"]
}): BattleUnit {
  const hpMax = opts.hpMax ?? 5000
  const stats: Stats = {
    hp: hpMax,
    atk: opts.atk ?? 400,
    mag: opts.mag ?? 400,
    def: opts.def ?? 120,
    res: opts.res ?? 120,
    spd: opts.spd ?? 120,
    crit: opts.crit ?? 10,
    critDmg: opts.critDmg ?? 150,
    acc: 100,
    eva: 0,
    lifesteal: opts.lifesteal ?? 0,
  }
  const tpl = HEROES_BY_ID[opts.templateId ?? "h_borin"] ?? HEROES[0]
  const u: BattleUnit = {
    uid: opts.uid ?? `u_${Math.random().toString(36).slice(2, 7)}`,
    side: opts.side ?? "player",
    row: opts.row ?? "front",
    templateId: tpl.id,
    name: opts.name ?? tpl.name,
    rarity: tpl.rarity,
    effectiveRarity: tpl.rarity,
    sealTiers: 0,
    range: tpl.range,
    role: tpl.role,
    origins: tpl.origins,
    level: 35,
    hp: opts.hp ?? hpMax,
    hpMax,
    energy: opts.energy ?? 0,
    energyMax: 100,
    stats,
    skills: [
      SKILLS[tpl.skills[0]],
      SKILLS[tpl.skills[1]],
      SKILLS[tpl.skills[2]],
    ],
    skillLevels: [3, 3, 3],
    passiveId: "",
    slotIndex: 0,
    cooldowns: [0, 0, 0],
    statuses: [],
    build: tpl.build,
    synergyText: [],
    itemPassives: opts.itemPassives ?? [],
    equipment: opts.equipment ?? {},
    blessingPactId: opts.blessingPactId,
  }
  ;(u as any).__initStats = { ...u.stats }
  return u
}

function makeState(units: BattleUnit[], round = 1, turn = 1): CombatState {
  const order = units.filter(u => u.hp > 0).map(u => u.uid)
  return {
    stage: 30,
    turn,
    round,
    units,
    order,
    activeUnitIndex: 0,
    log: [],
    ended: null,
    awaitingPlayerInput: false,
    watchMode: false,
    watchSpeed: 1,
    potionLastUsedRound: -99,
    reserveUnits: [],
    enemyReserveUnits: [],
  }
}

function makeGameState(heroes: OwnedHero[], teamRows: ("front" | "back")[], stage = 20): GameState {
  return {
    name: "Tester",
    level: Math.max(1, Math.min(80, stage)),
    xp: 0,
    gold: 10000,
    gems: 500,
    currentStage: stage,
    clearedStage: Math.max(stage, 35),
    heroes,
    team: heroes.map(h => h.uid),
    teamRows,
    reserveTeam: [],
    inventory: [],
    potions: { p_minor: 5, p_major: 2 } as any,
    playerStats: {
      attackBonus: 0,
      magicBonus: 0,
      defenseBonus: 0,
      hpBonus: 0,
      speedBonus: 0,
      critBonus: 0,
      statPoints: 0,
    },
    combat: null,
    battleLog: [],
    unlockedSkins: [],
    skillTree: { nodes: {}, playerSkillPoints: 0 } as any,
    blessingShards: 0,
    pactShards: 0,
    unlockedBlessings: [],
    unlockedPacts: [],
    towerFloor: 1,
    towerHighestFloor: 1,
    towerClearLog: [],
  } as unknown as GameState
}

const verifiedIds = new Set<string>()
function markVerified(id: string) {
  assert.ok(ALL_BY_ID[id], `Unknown blessing/pact ID: ${id}`)
  verifiedIds.add(id)
}

// ─────────────────────────────────────────────────────────────
// PART 1: CONTRACT TESTS FOR ALL 59 BLESSINGS & PACTS
// ─────────────────────────────────────────────────────────────

test("Part 1A: All 29 Blessings execute their exact described mechanics", () => {
  assert.equal(BLESSINGS.length, 29, "Expected 29 Blessings")

  // 1. b_mirror_soul
  {
    markVerified("b_mirror_soul")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 5000, hpMax: 5000, blessingPactId: "b_mirror_soul" })
    const attacker = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, attacker])
    fireHook("onTakeDamage", st, bearer, { attacker, dmg: 1000 })
    assert.equal(attacker.hp, 4850, "b_mirror_soul should reflect 15% at >40% HP")
    bearer.hp = 1500
    fireHook("onTakeDamage", st, bearer, { attacker, dmg: 1000 })
    assert.equal(attacker.hp, 4570, "b_mirror_soul should reflect 28% at <40% HP")
  }

  // 2. b_last_rites
  {
    markVerified("b_last_rites")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 3000, hpMax: 5000, energy: 0, blessingPactId: "b_last_rites" })
    const deadAlly = makeUnit({ uid: "a1", side: "player", hp: 0, hpMax: 5000 })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, deadAlly, enemy])
    syncUnitDeaths(st, enemy)
    assert.equal(bearer.hp, 3600, "b_last_rites should heal 12% HP on permanent ally death")
    assert.equal(bearer.energy, 10, "b_last_rites should grant +10 energy")
    assert.ok(bearer.statuses.some(s => s.kind === "atkUp" && s.value === 15))
  }

  // 3. b_chain_lightning
  {
    markVerified("b_chain_lightning")
    const origRand = Math.random
    Math.random = () => 0.1
    try {
      const bearer = makeUnit({ uid: "b1", side: "player", atk: 500, blessingPactId: "b_chain_lightning" })
      const e1 = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
      const e2 = makeUnit({ uid: "e2", side: "enemy", hp: 5000, hpMax: 5000 })
      const st = makeState([bearer, e1, e2], 1, 7)
      fireHook("onDealDamage", st, bearer, { target: e1, dmg: 1000 })
      assert.equal(e2.hp, 5000 - (450 + 125), "b_chain_lightning should bounce 45% dmg + 25% ATK/MAG")
      // Throttled in same turn
      fireHook("onDealDamage", st, bearer, { target: e1, dmg: 1000 })
      assert.equal(e2.hp, 4425, "b_chain_lightning should trigger max once per turn")
    } finally {
      Math.random = origRand
    }
  }

  // 4. b_sanctified_ground
  {
    markVerified("b_sanctified_ground")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 4000, hpMax: 5000, blessingPactId: "b_sanctified_ground" })
    const allyWeak = makeUnit({ uid: "a1", side: "player", hp: 3000, hpMax: 5000 })
    const allyHealthy = makeUnit({ uid: "a2", side: "player", hp: 4500, hpMax: 5000 })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, allyWeak, allyHealthy, enemy])
    fireHook("onTurnStart", st, bearer)
    assert.equal(bearer.hp, 4175)
    assert.equal(allyWeak.hp, 3175)
    assert.equal(allyHealthy.hp, 4575)
  }

  // 5. b_thorn_grace
  {
    markVerified("b_thorn_grace")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 5000, hpMax: 5000, blessingPactId: "b_thorn_grace" })
    const attacker = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, attacker])
    fireHook("onTurnStart", st, bearer)
    assert.ok(bearer.statuses.some(s => s.kind === "defUp" && s.value === 12))
    fireHook("onTakeDamage", st, bearer, { attacker, dmg: 1000 })
    assert.equal(attacker.hp, 4720, "b_thorn_grace should reflect 28% once then consume thorns")
    fireHook("onTakeDamage", st, bearer, { attacker, dmg: 1000 })
    assert.equal(attacker.hp, 4720)
  }

  // 6. b_echo_strike
  {
    markVerified("b_echo_strike")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 600, energy: 100, blessingPactId: "b_echo_strike" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 20000, hpMax: 20000, def: 50, res: 50 })
    const st = makeState([bearer, enemy])
    performSkill(st, bearer, 2, enemy.uid)
    const echoLogs = st.log.filter(l => l.text.includes("[Vang Vọng]"))
    assert.equal(echoLogs.length, 1, "b_echo_strike should echo Ultimate once without infinite recursion")
    assert.ok(bearer.energy < 20, "b_echo_strike consumes Ult energy cleanly")
  }

  // 7. b_judgment_mark
  {
    markVerified("b_judgment_mark")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 500, blessingPactId: "b_judgment_mark" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 10000, hpMax: 10000 })
    const st = makeState([bearer, enemy], 1, 1)
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 100 })
    // Same turn second hit throttled
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 100 })
    assert.equal(enemy.hp, 10000)
    st.turn = 2
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 100 })
    // Burst = 105% of 500 (525) + 5% of 10000 (500) = 1025
    assert.equal(enemy.hp, 10000 - 1025)
  }

  // 8. b_guardian_angel
  {
    markVerified("b_guardian_angel")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 100, hpMax: 5000, blessingPactId: "b_guardian_angel" })
    bearer.statuses.push({ id: "d1", kind: "atkDown", value: 20, turns: 2, name: "Yếu" })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, enemy])
    bearer.hp = 0
    resolveLethalProtection(st, bearer, enemy)
    assert.equal(bearer.hp, 1500, "b_guardian_angel revives at 30% HP")
    assert.ok(isDamageImmune(bearer), "b_guardian_angel grants 1-turn immunity")
    assert.ok(!bearer.statuses.some(s => s.kind === "atkDown"), "b_guardian_angel cleanses debuffs")
  }

  // 9. b_soul_link
  {
    markVerified("b_soul_link")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 5000, hpMax: 5000, def: 200, res: 200, blessingPactId: "b_soul_link" })
    const weakAlly = makeUnit({ uid: "a1", side: "player", hp: 1500, hpMax: 5000, def: 50, res: 50 })
    const enemy = makeUnit({ uid: "e1", side: "enemy", atk: 800, mag: 800, crit: 0 })
    const st = makeState([bearer, weakAlly, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.def, 230)
    assert.equal(bearer.stats.res, 220)
    performBasicAttack(st, enemy, weakAlly)
    assert.ok(bearer.hp < 5000, "b_soul_link should redirect 30% damage from lowest HP% ally")
  }

  // 10. b_divine_timing
  {
    markVerified("b_divine_timing")
    const bearer = makeUnit({ uid: "b1", side: "player", spd: 100, blessingPactId: "b_divine_timing" })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, enemy], 1, 1)
    fireHook("onBattleStart", st, bearer)
    for (let i = 0; i < 8; i++) {
      st.round = i + 1
      fireHook("onTurnStart", st, bearer)
    }
    // 8 * 12 = 96 -> 196 SPD >= 190 (190% init)
    assert.ok(bearer.stats.spd >= 190)
    assert.ok(bearer.statuses.some(s => s.name === "__pending_extra_turn"), "b_divine_timing queues extra turn at >=190% SPD")
  }

  // 11. b_star_formation
  {
    markVerified("b_star_formation")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 4000, hpMax: 5000, atk: 400, blessingPactId: "b_star_formation" })
    const a1 = makeUnit({ uid: "a1", side: "player", hp: 4000, hpMax: 5000, atk: 400 })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 9000, hpMax: 9000 })
    const st = makeState([bearer, a1, enemy], 1, 1)
    fireHook("onBattleStart", st, bearer)
    fireHook("onAnyDamage", st, bearer, { anyAttacker: a1, anyTarget: enemy, dmg: 500 })
    assert.equal(bearer.hp, 4125, "b_star_formation heals other formation members 2.5%")
    for (let r = 1; r <= 5; r++) {
      fireHook("onRoundEnd", st, bearer)
    }
    assert.equal(bearer.stats.atk, 464, "b_star_formation grants +16% ATK/MAG after round 5 if all survive")
  }

  // 12. b_aegis_of_dawn
  {
    markVerified("b_aegis_of_dawn")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 600, mag: 600, blessingPactId: "b_aegis_of_dawn" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 2000, hpMax: 5000 })
    const attacker = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, ally, attacker])
    fireHook("onRoundEnd", st, bearer)
    assert.ok(ally.statuses.some(s => s.name === "Khiên Bình Minh" && s.kind === "shield"))
    // Break shield via hook damage -> retaliation 50% of 600 = 300
    applyHookDamage(st, attacker, ally, 1200, st.log)
    assert.equal(attacker.hp, 5000 - 300, "Breaking Khiên Bình Minh retaliates 50% ATK/MAG")
  }

  // 13. b_prayer_loop
  {
    markVerified("b_prayer_loop")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 3000, hpMax: 5000, energy: 100, blessingPactId: "b_prayer_loop" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 2000, hpMax: 5000 })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 10000, hpMax: 10000 })
    const st = makeState([bearer, ally, enemy])
    bearer.cooldowns = [1, 0, 1]
    processEndOfTurn(st, bearer)
    assert.ok(ally.hp > 2000, "b_prayer_loop heals team 4% when cooldown finishes")
    assert.ok(bearer.statuses.some(s => s.name === "__prayer_ready_0"))
    assert.ok(bearer.statuses.some(s => s.name === "__prayer_ready_2"))
    performSkill(st, bearer, 2, enemy.uid)
    assert.ok(ally.statuses.some(s => s.name === "Khiên Cầu Nguyện"), "Ult after prayer loop shields weakest ally")
    assert.ok(!bearer.statuses.some(s => s.name === "__prayer_ready_2"))
  }

  // 14. b_memory_of_light
  {
    markVerified("b_memory_of_light")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 0, hpMax: 5000, mag: 1000, blessingPactId: "b_memory_of_light" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 3000, hpMax: 5000 })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, ally, enemy])
    syncUnitDeaths(st, enemy)
    assert.equal(st.lightMemories?.length, 1)
    processLightMemories(st)
    assert.equal(enemy.hp, 5000 - 1150, "Light memory hits enemy for 115% MAG")
    assert.equal(ally.hp, 3500, "Light memory heals lowest HP% ally for 10%")
  }

  // 15. b_celestial_execution
  {
    markVerified("b_celestial_execution")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 1000, blessingPactId: "b_celestial_execution" })
    const e1 = makeUnit({ uid: "e1", side: "enemy", hp: 0, hpMax: 5000 })
    const e2 = makeUnit({ uid: "e2", side: "enemy", hp: 500, hpMax: 5000 })
    const e3 = makeUnit({ uid: "e3", side: "enemy", hp: 2000, hpMax: 5000 })
    const st = makeState([bearer, e1, e2, e3], 1, 1)
    ;(e1 as any).__lastDamagedByUid = bearer.uid
    syncUnitDeaths(st, bearer)
    assert.equal(e2.hp, 0, "b_celestial_execution chains onto lowest HP enemy")
    assert.equal(e3.hp, 850, "b_celestial_execution chains through kills up to 4 times")
  }

  // 16. b_seraphim_aura
  {
    markVerified("b_seraphim_aura")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 1000, hpMax: 5000, atk: 500, mag: 500, blessingPactId: "b_seraphim_aura" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 3000, hpMax: 5000, atk: 400, mag: 400 })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, ally, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(ally.stats.atk, 432)
    fireHook("onTurnStart", st, bearer)
    assert.equal(ally.hp, 3200, "Desperate seraphim aura heals 4%")
    assert.ok(enemy.statuses.some(s => s.kind === "defDown" && s.value === 12))
  }

  // 17. b_time_rewind
  {
    markVerified("b_time_rewind")
    const savior = makeUnit({ uid: "b1", side: "player", hp: 5000, blessingPactId: "b_time_rewind" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 0, hpMax: 5000 })
    ally.statuses.push({ id: "p1", kind: "poison", value: 0.05, turns: 2, name: "Độc" })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([savior, ally, enemy])
    resolveLethalProtection(st, ally, enemy)
    assert.equal(ally.hp, 2000, "b_time_rewind revives teammate at 40% HP")
    assert.ok(!ally.statuses.some(s => s.kind === "poison"))
  }

  // 18. b_sovereign_will
  {
    markVerified("b_sovereign_will")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 500, mag: 500, def: 200, res: 200, blessingPactId: "b_sovereign_will" })
    const a1 = makeUnit({ uid: "a1", side: "player" })
    const e1 = makeUnit({ uid: "e1", side: "enemy" })
    const e2 = makeUnit({ uid: "e2", side: "enemy" })
    const st = makeState([bearer, a1, e1, e2])
    for (let r = 0; r < 8; r++) fireHook("onRoundEnd", st, bearer)
    // Capped at 6 stacks: 6 * 4% * 1 ally = +24% ATK (120); 6 * 5% * 2 enemies = +60% DEF (120)
    assert.equal(bearer.stats.atk, 620)
    assert.equal(bearer.stats.def, 320)
  }

  // 19. b_astral_projection
  {
    markVerified("b_astral_projection")
    const bearer = makeUnit({ uid: "b1", side: "player", mag: 800, blessingPactId: "b_astral_projection" })
    const e1 = makeUnit({ uid: "e1", side: "enemy", hp: 10000, hpMax: 10000 })
    const e2 = makeUnit({ uid: "e2", side: "enemy", hp: 10000, hpMax: 10000 })
    const st = makeState([bearer, e1, e2])
    fireHook("onSkillCast", st, bearer, { isUltimate: true, isEcho: false })
    assert.equal(e1.hp, 10000 - 680, "b_astral_projection ult hits all enemies for 85% MAG")
    assert.equal(e2.hp, 10000 - 680)
  }

  // 20. b_eternal_covenant
  {
    markVerified("b_eternal_covenant")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 4000, hpMax: 5000, energy: 0, blessingPactId: "b_eternal_covenant" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 3000, hpMax: 5000 })
    const st = makeState([bearer, ally])
    fireHook("onSkillCast", st, bearer, { isUltimate: false, isEcho: false })
    assert.equal(ally.hp, 3125, "b_eternal_covenant heals injured allies 2.5% on skill cast")
    assert.ok(bearer.energy >= 3, "b_eternal_covenant gains +3 energy on heal (up to 2/round)")
  }

  // 21. b_worldbreaker_light
  {
    markVerified("b_worldbreaker_light")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 1800, hpMax: 5000, atk: 1000, blessingPactId: "b_worldbreaker_light" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy])
    fireHook("onTakeDamage", st, bearer, { attacker: enemy, dmg: 500 })
    assert.equal(enemy.hp, 5000 - 1800, "b_worldbreaker_light bursts 180% ATK/MAG AoE below 45% HP")
    assert.ok(bearer.statuses.some(s => s.name === "__armor_pen" && s.value === 60))
  }

  // 22. b_fate_weaver
  {
    markVerified("b_fate_weaver")
    const bearer = makeUnit({ uid: "b1", side: "player", spd: 90, blessingPactId: "b_fate_weaver" })
    const fastEnemy = makeUnit({ uid: "e1", side: "enemy", spd: 250 })
    const st = makeState([bearer, fastEnemy])
    fireHook("onRoundEnd", st, bearer)
    assert.ok(bearer.statuses.some(s => s.kind === "spdUp" && s.value === 25))
    assert.ok(fastEnemy.statuses.some(s => s.kind === "atkDown" && s.value === 25))
    assert.ok(fastEnemy.statuses.some(s => s.kind === "spdDown" && s.value === 25))
  }

  // 23. b_phoenix_ascension
  {
    markVerified("b_phoenix_ascension")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 0, hpMax: 5000, blessingPactId: "b_phoenix_ascension" })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, enemy])
    resolveLethalProtection(st, bearer, enemy)
    assert.equal(bearer.hp, 1750, "b_phoenix_ascension revives at 35% HP")
    assert.ok(hasAntiHeal(bearer), "b_phoenix_ascension blocks healing for 2 turns")
    assert.equal(applyHookHeal(st, bearer, 500), 0)
  }

  // 24. b_sacred_geometry
  {
    markVerified("b_sacred_geometry")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 500, blessingPactId: "b_sacred_geometry" })
    const a1 = makeUnit({ uid: "a1", side: "player", hp: 5000 })
    const a2 = makeUnit({ uid: "a2", side: "player", hp: 0 })
    const st = makeState([bearer, a1, a2])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.statuses.find(s => s.name === "__sacred_geo_bonus")?.value, 14)
    fireHook("onAllyDeath", st, bearer)
    assert.equal(bearer.stats.atk, 465, "b_sacred_geometry loses 7% init ATK on ally death")
  }

  // 25. b_divine_paradox
  {
    markVerified("b_divine_paradox")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 4000, hpMax: 5000, energy: 85, blessingPactId: "b_divine_paradox" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 10000, hpMax: 10000 })
    const st = makeState([bearer, enemy])
    fireHook("onTakeDamage", st, bearer, { attacker: enemy, dmg: 1000 })
    // Gained >=15 energy -> reached 100 -> immediately fired free Ult and reset energy (<20 after deal-hit gain)
    assert.ok(bearer.energy < 20, "b_divine_paradox should auto-cast free Ult on reaching 100 energy")
    assert.ok(enemy.hp < 10000)
  }

  // 26. b_echo_of_creation
  {
    markVerified("b_echo_of_creation")
    const bearer = makeUnit({ uid: "b1", side: "player", atk: 500, def: 200, energy: 0, blessingPactId: "b_echo_of_creation" })
    const st = makeState([bearer])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 575, "+15% init ATK upfront")
    bearer.stats.atk = 375
    bearer.statuses.push(
      { id: "d1", kind: "atkDown", value: 20, turns: 2, name: "A" },
      { id: "d2", kind: "defDown", value: 8, turns: 2, name: "B" },
    )
    fireHook("onTurnStart", st, bearer)
    assert.equal(bearer.stats.atk, 475, "Recovers 50% of lost base ATK")
    assert.equal(bearer.energy, 100, "Charges full energy when >=2 debuffs active")
  }

  // 27. b_sovereign_light
  {
    markVerified("b_sovereign_light")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 3000, hpMax: 5000, atk: 400, mag: 400, blessingPactId: "b_sovereign_light" })
    const strongEnemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000, atk: 1000 })
    const st = makeState([bearer, strongEnemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(strongEnemy.stats.atk, 820, "Reduces stronger enemies' ATK by 18%")
    applyHookHeal(st, bearer, 1000)
    assert.equal(strongEnemy.hp, 4400, "Converts 60% heal into true damage")
  }

  // 28. b_ouroboros_cycle
  {
    markVerified("b_ouroboros_cycle")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 3000, hpMax: 5000, atk: 500, mag: 500, blessingPactId: "b_ouroboros_cycle" })
    const st = makeState([bearer])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 575)
    fireHook("onKill", st, bearer)
    assert.equal(bearer.hp, 4750)
    assert.equal(bearer.stats.atk, 635)
    for (let i = 0; i < 4; i++) fireHook("onRoundEnd", st, bearer)
    assert.ok(bearer.hp < 4750, "Ouroboros penalizes 4 kill-less rounds")
    assert.equal(bearer.stats.atk, 575, "Ouroboros loses 1 stack on hunger")
  }

  // 29. b_celestial_debt
  {
    markVerified("b_celestial_debt")
    const bearer = makeUnit({ uid: "b1", side: "player", hp: 5000, hpMax: 5000, atk: 400, mag: 400, def: 200, blessingPactId: "b_celestial_debt" })
    const st = makeState([bearer])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 580)
    assert.equal(bearer.stats.def, 290)
    for (let i = 0; i < 6; i++) fireHook("onRoundEnd", st, bearer)
    assert.equal(bearer.stats.atk, 680, "Completing 6 repayments grants +25% base ATK/MAG")
    assert.ok(bearer.hp < 5000)
  }
})

test("Part 1B: All 30 Pacts execute their exact described mechanics", () => {
  assert.equal(PACTS.length, 30, "Expected 30 Pacts")

  // 30. p_blood_price
  {
    markVerified("p_blood_price")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_blood_price" })
    const st = makeState([bearer], 1, 3)
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 680)
    fireHook("onDealDamage", st, bearer, { dmg: 500 })
    assert.equal(bearer.hp, 4875, "p_blood_price costs 2.5% current HP once per turn")
  }

  // 31. p_soul_drain
  {
    markVerified("p_soul_drain")
    const bearer = makeUnit({ uid: "p1", hp: 3000, hpMax: 5000, spd: 100, blessingPactId: "p_soul_drain" })
    const deadEnemy = makeUnit({ uid: "e1", side: "enemy", hp: 0, hpMax: 5000 })
    const st = makeState([bearer, deadEnemy])
    fireHook("onKill", st, bearer, { target: deadEnemy })
    assert.equal(bearer.hp, 4100)
    assert.equal(bearer.stats.spd, 97)
  }

  // 32. p_cursed_blade
  {
    markVerified("p_cursed_blade")
    const bearer = makeUnit({ uid: "p1", atk: 500, def: 200, res: 200, blessingPactId: "p_cursed_blade" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 3000, hpMax: 5000 })
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 550)
    assert.equal(bearer.stats.def, 150)
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 200 })
    assert.ok(hasAntiHeal(enemy))
    assert.equal(applyHookHeal(st, enemy, 500), 0)
  }

  // 33. p_reaper_pact
  {
    markVerified("p_reaper_pact")
    const origRand = Math.random
    Math.random = () => 0.5
    try {
      const bearer = makeUnit({ uid: "p1", atk: 600, crit: 0, blessingPactId: "p_reaper_pact" })
      const lowEnemy = makeUnit({ uid: "e1", side: "enemy", hp: 1000, hpMax: 5000, def: 100 })
      const highEnemy = makeUnit({ uid: "e2", side: "enemy", hp: 4500, hpMax: 5000, def: 100 })
      const plain = makeUnit({ uid: "p2", atk: 600, crit: 0 })
      const st = makeState([bearer, plain, lowEnemy, highEnemy])
      fireHook("onBattleStart", st, bearer)
      assert.equal(bearer.statuses.find(s => s.name === "__dmg_taken_up")?.value, 15)
      const hpLowBefore = lowEnemy.hp
      performBasicAttack(st, bearer, lowEnemy)
      const dmgWithReaper = hpLowBefore - lowEnemy.hp
      const hpHighBefore = highEnemy.hp
      performBasicAttack(st, plain, highEnemy)
      const dmgPlain = hpHighBefore - highEnemy.hp
      assert.ok(dmgWithReaper > dmgPlain * 1.25, `p_reaper_pact should amplify <45% HP damage by ~40% (got ${dmgWithReaper} vs ${dmgPlain})`)
    } finally {
      Math.random = origRand
    }
  }

  // 34. p_envy_mark
  {
    markVerified("p_envy_mark")
    const bearer = makeUnit({ uid: "p1", atk: 400, hp: 5000, hpMax: 5000, blessingPactId: "p_envy_mark" })
    const carry = makeUnit({ uid: "a1", atk: 800, hp: 5000, hpMax: 5000 })
    const enemy = makeUnit({ uid: "e1", side: "enemy", atk: 700, crit: 0 })
    const st = makeState([bearer, carry, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 488)
    assert.ok(carry.statuses.some(s => s.name === "Ghen Tuông" && s.value === 10))
    performBasicAttack(st, enemy, carry)
    assert.ok(bearer.hp < 5000, "p_envy_mark transfers 20% of marked ally's damage taken to bearer")
  }

  // 35. p_demon_feast
  {
    markVerified("p_demon_feast")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_demon_feast" })
    const st = makeState([bearer])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 590)
    fireHook("onKill", st, bearer)
    assert.ok(bearer.statuses.some(s => s.name === "__pending_extra_turn"))
    fireHook("onRoundEnd", st, bearer)
    assert.equal(bearer.hp, 4775, "p_demon_feast charges 4.5% current HP blood tax per round")
  }

  // 36. p_void_echo
  {
    markVerified("p_void_echo")
    const origRand = Math.random
    Math.random = () => 0.1 // triggers 50% echo AND 28% backfire
    try {
      const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 600, blessingPactId: "p_void_echo" })
      const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 20000, hpMax: 20000 })
      const st = makeState([bearer, enemy])
      performSkill(st, bearer, 0, enemy.uid)
      assert.ok(bearer.hp <= 4500, "p_void_echo backfires for 10% hpMax when <0.28 roll")
      assert.ok(st.log.some(l => l.text.includes("[Vang Vọng]")), "p_void_echo casts echo skill once")
    } finally {
      Math.random = origRand
    }
  }

  // 37. p_berserker_rage
  {
    markVerified("p_berserker_rage")
    const origRand = Math.random
    Math.random = () => 0.1 // triggers 35% friendly-fire
    try {
      const bearer = makeUnit({ uid: "p1", atk: 500, blessingPactId: "p_berserker_rage" })
      const ally = makeUnit({ uid: "a1", hp: 5000, hpMax: 5000 })
      const st = makeState([bearer, ally], 1, 2)
      fireHook("onTakeDamage", st, bearer, { dmg: 200 })
      assert.equal(bearer.stats.atk, 525)
      fireHook("onDealDamage", st, bearer, { dmg: 1000 })
      assert.equal(ally.hp, 4880, "p_berserker_rage hits ally for 12% dmg on friendly fire")
    } finally {
      Math.random = origRand
    }
  }

  // 38. p_death_gamble
  {
    markVerified("p_death_gamble")
    const origRand = Math.random
    try {
      const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, crit: 20, blessingPactId: "p_death_gamble" })
      const st = makeState([bearer])
      Math.random = () => 0.2 // heads/win
      fireHook("onTurnStart", st, bearer)
      assert.equal(bearer.stats.crit, 35)
      fireHook("onTurnEnd", st, bearer)
      assert.equal(bearer.stats.crit, 20, "Crit bonus clears at turn end")
      Math.random = () => 0.9 // lose
      fireHook("onTurnStart", st, bearer)
      assert.equal(bearer.hp, 4500)
    } finally {
      Math.random = origRand
    }
  }

  // 39. p_corruption_spread
  {
    markVerified("p_corruption_spread")
    const bearer = makeUnit({ uid: "p1", atk: 500, blessingPactId: "p_corruption_spread" })
    const e1 = makeUnit({ uid: "e1", side: "enemy" })
    e1.statuses.push({ id: "b1", kind: "burn", value: 0.04, turns: 3, name: "Cháy" })
    const e2 = makeUnit({ uid: "e2", side: "enemy" })
    const st = makeState([bearer, e1, e2], 1, 4)
    fireHook("onDealDamage", st, bearer, { target: e1, dmg: 300 })
    assert.ok(e2.statuses.some(s => s.kind === "burn"), "p_corruption_spread propagates debuff to another enemy")
    fireHook("onRoundEnd", st, bearer)
    assert.ok(bearer.statuses.some(s => !s.name.startsWith("__")), "p_corruption_spread self-infects at round end")
  }

  // 40. p_chain_of_debt
  {
    markVerified("p_chain_of_debt")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_chain_of_debt" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy], 1, 5)
    fireHook("onBattleStart", st, bearer)
    fireHook("onTakeDamage", st, bearer, { dmg: 1000 })
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 200 })
    assert.equal(enemy.hp, 4250, "p_chain_of_debt releases 75% stored damage as true dmg")
  }

  // 41. p_parasite_king
  {
    markVerified("p_parasite_king")
    const bearer = makeUnit({ uid: "p1", atk: 500, hp: 5000, hpMax: 5000, blessingPactId: "p_parasite_king" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", atk: 1000, mag: 400, def: 200 })
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 750)
    fireHook("onRoundEnd", st, bearer)
    assert.equal(enemy.stats.atk, 970, "p_parasite_king drains 3% from host per round")
  }

  // 42. p_echo_torment
  {
    markVerified("p_echo_torment")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_echo_torment" })
    const e1 = makeUnit({ uid: "e1", side: "enemy", hp: 5000 })
    const e2 = makeUnit({ uid: "e2", side: "enemy", hp: 5000 })
    const st = makeState([bearer, e1, e2])
    fireHook("onTakeDamage", st, bearer, { attacker: e1, dmg: 1000 })
    assert.equal(e2.hp, 4300, "p_echo_torment splashes 70% to enemy teammate")
    assert.equal(bearer.hp, 4875, "p_echo_torment costs 2.5% current HP")
  }

  // 43. p_greed_engine
  {
    markVerified("p_greed_engine")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_greed_engine" })
    const e1 = makeUnit({ uid: "e1", side: "enemy", hp: 5000 })
    const st = makeState([bearer, e1])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 560)
    fireHook("onKill", st, bearer)
    assert.equal(bearer.stats.atk, 600)
    assert.equal(bearer.hpMax, 4800)
  }

  // 44. p_apocalypse_seal
  {
    markVerified("p_apocalypse_seal")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_apocalypse_seal" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    for (let i = 0; i < 3; i++) fireHook("onRoundEnd", st, bearer)
    assert.equal(enemy.hp, 5000 - 1300, "p_apocalypse_seal hits enemies for 26% hpMax at round 3")
    assert.equal(bearer.hp, 4600, "p_apocalypse_seal hits allies for 8% current HP")
  }

  // 45. p_dark_mirror
  {
    markVerified("p_dark_mirror")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 800, blessingPactId: "p_dark_mirror" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    enemy.statuses.push({ id: "b1", kind: "atkUp", value: 30, turns: 3, name: "Hào Quang" })
    const st = makeState([bearer, enemy])
    fireHook("onTurnStart", st, bearer)
    assert.ok(bearer.statuses.some(s => s.kind === "atkUp"))
    assert.equal(bearer.hp, 4800)
    bearer.hp = 0
    syncUnitDeaths(st, enemy)
    assert.equal(enemy.hp, 5000 - 2000, "p_dark_mirror shatters on death up to 250% ATK/MAG cap (2000)")
  }

  // 46. p_sin_harvest
  {
    markVerified("p_sin_harvest")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_sin_harvest" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    fireHook("onAnyDamage", st, bearer, { anyTarget: enemy, dmg: 2500 })
    fireHook("onAnyDamage", st, bearer, { anyTarget: enemy, dmg: 2500 })
    // 50 + 50 = 100 Sin -> burst = 100%*500 + 6%*5000 = 800
    assert.equal(enemy.hp, 4200)
    assert.equal(bearer.hpMax, 4800)
  }

  // 47. p_hollow_king
  {
    markVerified("p_hollow_king")
    const bearer = makeUnit({ uid: "p1", atk: 500, mag: 500, def: 200, res: 200, blessingPactId: "p_hollow_king" })
    const st = makeState([bearer])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.def, 0)
    assert.equal(bearer.stats.res, 0)
    assert.equal(bearer.stats.atk, 690)
    assert.equal(bearer.stats.mag, 690)
  }

  // 48. p_world_eater
  {
    markVerified("p_world_eater")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, mag: 500, spd: 100, blessingPactId: "p_world_eater" })
    const victim = makeUnit({ uid: "e1", side: "enemy", atk: 500, mag: 500, spd: 100 })
    const st = makeState([bearer, victim])
    fireHook("onBattleStart", st, bearer)
    fireHook("onKill", st, bearer, { target: victim })
    assert.equal(bearer.stats.atk, 600)
    assert.equal(bearer.stats.spd, 120)
    for (let i = 0; i < 3; i++) fireHook("onRoundEnd", st, bearer)
    assert.equal(bearer.hpMax, 4400)
  }

  // 49. p_cursed_immortal
  {
    markVerified("p_cursed_immortal")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_cursed_immortal" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.hpMax, 6100)
    assert.equal(bearer.stats.atk, 575)
    assert.ok(hasAntiHeal(bearer))
    assert.equal(applyHookHeal(st, bearer, 500), 0)
    bearer.hp = 4000 // < 75% of 6100 (4575)
    fireHook("onTakeDamage", st, bearer, { attacker: enemy, dmg: 1000 })
    assert.equal(bearer.stats.atk, 650)
    assert.ok(enemy.hp < 5000)
  }

  // 50. p_void_sovereign
  {
    markVerified("p_void_sovereign")
    const bearer = makeUnit({ uid: "p1", atk: 500, energy: 0, blessingPactId: "p_void_sovereign" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 10000, hpMax: 10000 })
    enemy.statuses.push(
      { id: "s1", kind: "atkUp", value: 20, turns: 3, name: "Buff1" },
      { id: "s2", kind: "defUp", value: 20, turns: 3, name: "Buff2" },
    )
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 575)
    bearer.energy = 100
    performSkill(st, bearer, 2, enemy.uid)
    assert.equal(enemy.statuses.filter(s => s.kind === "atkUp" || s.kind === "defUp").length, 0)
    assert.ok(bearer.stats.atk > 575, "p_void_sovereign gains ATK/MAG for stripped buffs")
    assert.equal(bearer.cooldowns[2], bearer.skills[2].cooldown + 1, "p_void_sovereign adds +1 Ult CD")
  }

  // 51. p_death_mirror
  {
    markVerified("p_death_mirror")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_death_mirror" })
    const eDead = makeUnit({ uid: "e1", side: "enemy", hp: 0 })
    const eAlive = makeUnit({ uid: "e2", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, eDead, eAlive])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 560)
    fireHook("onRoundEnd", st, bearer)
    // 1.05 * 560 = 588
    assert.equal(eAlive.hp, 5000 - 588)
    assert.equal(bearer.hpMax, 4750)
  }

  // 52. p_hellfire_baptism
  {
    markVerified("p_hellfire_baptism")
    const bearer = makeUnit({ uid: "p1", atk: 500, blessingPactId: "p_hellfire_baptism" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 700)
    assert.ok(bearer.statuses.some(s => s.name === "Lửa Địa Ngục"))
    fireHook("onTurnEnd", st, bearer)
    assert.equal(enemy.hp, 4800, "p_hellfire_baptism shoots spark at turn end")
  }

  // 53. p_soul_usurper
  {
    markVerified("p_soul_usurper")
    const bearer = makeUnit({ uid: "p1", hp: 1000, hpMax: 5000, atk: 300, mag: 300, spd: 100, blessingPactId: "p_soul_usurper" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", atk: 900, mag: 900, spd: 200 })
    const st = makeState([bearer, enemy])
    fireHook("onLowHp", st, bearer)
    assert.equal(bearer.stats.atk, 660, "Capped at 2.2x original stats")
    assert.ok(enemy.statuses.some(s => s.kind === "stun"))
    for (let i = 0; i < 3; i++) fireHook("onRoundEnd", st, bearer)
    assert.equal(bearer.stats.atk, 300, "Reverts stats after 3 rounds")
    assert.equal(bearer.hpMax, 4250, "Pays 15% hpMax on revert")
  }

  // 54. p_twin_damnation
  {
    markVerified("p_twin_damnation")
    const bearer = makeUnit({ uid: "p1", hp: 5000, hpMax: 5000, atk: 500, blessingPactId: "p_twin_damnation" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy], 1, 1)
    fireHook("onBattleStart", st, bearer)
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 100 })
    st.turn = 2
    fireHook("onDealDamage", st, bearer, { target: enemy, dmg: 100 })
    fireHook("onTakeDamage", st, bearer, { attacker: enemy, dmg: 100 })
    // 2 marks * 45% * 500 = 450 true dmg
    assert.equal(enemy.hp, 4550)
    assert.equal(bearer.hpMax, 4750, "Pays 2.5% hpMax per detonated mark")
  }

  // 55. p_oblivion_pact
  {
    markVerified("p_oblivion_pact")
    const bearer = makeUnit({ uid: "p1", atk: 500, energy: 100, blessingPactId: "p_oblivion_pact" })
    const e1 = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const e2 = makeUnit({ uid: "e2", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, e1, e2])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 625)
    assert.equal(canCastSkill(bearer, 2).ok, false, "p_oblivion_pact locks Ultimate")
    fireHook("onTurnStart", st, bearer)
    assert.equal(bearer.energy, 0)
    // 155% of 625 = 969 true damage to up to 2 enemies
    assert.equal(e1.hp, 5000 - 969, "Full energy discharges 155% ATK/MAG true dmg to enemy 1")
    assert.equal(e2.hp, 5000 - 969, "Full energy discharges 155% ATK/MAG true dmg to enemy 2")
    assert.equal(bearer.stats.atk, 685, "Energy discharge permanently raises ATK/MAG +12% init (60)")
  }

  // 56. p_abyssal_throne
  {
    markVerified("p_abyssal_throne")
    const bearer = makeUnit({ uid: "p1", hp: 0, hpMax: 5000, atk: 500, blessingPactId: "p_abyssal_throne" })
    const ally = makeUnit({ uid: "a1", side: "player", hp: 5000, hpMax: 5000 })
    const enemy = makeUnit({ uid: "e1", side: "enemy" })
    const st = makeState([bearer, ally, enemy])
    resolveLethalProtection(st, bearer, enemy)
    assert.equal(bearer.hp, 1)
    assert.ok(isDamageImmune(bearer))
    assert.equal(ally.hp, 4400, "Allies lose 12% current HP on trigger")
    assert.equal(bearer.stats.atk, 470, "Bearer loses 6% ATK/MAG on trigger")
  }

  // 57. p_soul_auction
  {
    markVerified("p_soul_auction")
    const origRand = Math.random
    try {
      const bearer = makeUnit({ uid: "p1", atk: 500, hp: 5000, blessingPactId: "p_soul_auction" })
      const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
      const st = makeState([bearer, enemy])
      fireHook("onBattleStart", st, bearer)
      Math.random = () => 0.1 // win
      fireHook("onRoundEnd", st, bearer)
      assert.ok(bearer.statuses.some(s => s.kind === "atkUp" && s.value === 40))
      Math.random = () => 0.9 // lose 5 times
      for (let i = 0; i < 5; i++) {
        if (bearer.hp > 0) fireHook("onRoundEnd", st, bearer)
      }
      assert.equal(bearer.hp, 0, "5 auction losses execute bearer")
      assert.ok(enemy.hp < 5000, "Auction execution bursts 260% ATK/MAG AoE")
    } finally {
      Math.random = origRand
    }
  }

  // 58. p_last_gambit
  {
    markVerified("p_last_gambit")
    const bearer = makeUnit({ uid: "p1", atk: 500, spd: 100, blessingPactId: "p_last_gambit" })
    bearer.cooldowns = [2, 2, 3]
    const deadAlly = makeUnit({ uid: "a1", side: "player", hp: 0 })
    const enemy = makeUnit({ uid: "e1", side: "enemy", atk: 400 })
    const st = makeState([bearer, deadAlly, enemy])
    fireHook("onBattleStart", st, bearer)
    assert.equal(bearer.stats.atk, 560)
    fireHook("onAllyDeath", st, bearer)
    assert.deepEqual(bearer.cooldowns, [0, 0, 0])
    assert.equal(bearer.stats.atk, 985)
    assert.equal(bearer.stats.spd, 145)
  }

  // 59. p_spite_engine
  {
    markVerified("p_spite_engine")
    const bearer = makeUnit({ uid: "p1", atk: 600, blessingPactId: "p_spite_engine" })
    const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
    const st = makeState([bearer, enemy], 1, 1)
    fireHook("onBattleStart", st, bearer)
    // applyStatus via skill/hook adds +15 spite per debuff -> use skill-like flow or check direct spite
    bearer.statuses.push({ id: "d1", kind: "atkDown", value: 15, turns: 2, name: "Suy" })
    // Simulate 5 hits with different turns (10 each -> 50 spite)
    for (let t = 1; t <= 5; t++) {
      st.turn = t
      fireHook("onTakeDamage", st, bearer, { attacker: enemy, dmg: 100 })
    }
    fireHook("onRoundEnd", st, bearer)
    assert.ok(enemy.hp < 5000, "p_spite_engine detonates at 50 spite on round end")
    assert.ok(bearer.statuses.some(s => s.name === "Tự Trừng Phạt"))
  }

  assert.equal(
    verifiedIds.size,
    ALL_BLESSINGS_PACTS.length,
    `Expected all ${ALL_BLESSINGS_PACTS.length} blessings/pacts verified, got ${verifiedIds.size}`,
  )
})

// ─────────────────────────────────────────────────────────────
// PART 2: EDGE-CASE, EXPLOIT & STRESS TESTS
// ─────────────────────────────────────────────────────────────

test("Part 2: High-SPD multi-hit exploit holds per-turn throttles cleanly", () => {
  const carry = makeUnit({
    uid: "carry",
    side: "player",
    spd: 340,
    atk: 600,
    hp: 5000,
    hpMax: 5000,
    blessingPactId: "p_blood_price",
    itemPassives: [{ kind: "frenzySword", maxStacks: 5, spdPerHit: 10 } as any],
  })
  const enemy = makeUnit({ uid: "e1", side: "enemy", hp: 50000, hpMax: 50000, def: 100 })
  const st = makeState([carry, enemy], 1, 10)
  fireHook("onBattleStart", st, carry)
  performBasicAttack(st, carry, enemy)
  // Even with multiple SPD hits in one turn, p_blood_price MUST deduct 2.5% current HP (125 HP) only ONCE
  assert.equal(carry.hp, 4875, "High-SPD multi-hit basic attack must trigger p_blood_price only once per turn")
})

test("Part 2: Stacked revives + DoT + WarFire + autoUlt + Oblivion edge cases", () => {
  // Stacked revives: phoenixCore -> b_guardian_angel -> b_time_rewind
  const hero = makeUnit({
    uid: "h1",
    side: "player",
    hp: 100,
    hpMax: 4000,
    blessingPactId: "b_guardian_angel",
    itemPassives: [{ kind: "phoenixCore", revivePct: 0.25 } as any],
  })
  const timeMage = makeUnit({ uid: "t1", side: "player", hp: 4000, hpMax: 4000, blessingPactId: "b_time_rewind" })
  const killer = makeUnit({ uid: "e1", side: "enemy", hp: 5000, hpMax: 5000 })
  const st = makeState([hero, timeMage, killer], 12, 1)

  // 1st death -> phoenixCore (25% = 1000 HP)
  hero.hp = 0
  syncUnitDeaths(st, killer)
  assert.equal(hero.hp, 1000, "1st death should trigger phoenixCore")

  // 2nd death via WarFire -> b_guardian_angel (30% = 1200 HP)
  hero.hp = 10
  applyWarFire(st)
  assert.equal(hero.hp, 1200, "2nd death via WarFire should trigger b_guardian_angel")
  assert.ok(!(hero as any).__deathHandled)

  // Clear immunity then 3rd death via Burn DoT -> b_time_rewind from ally (40% = 1600 HP)
  hero.statuses = hero.statuses.filter(s => s.name !== "Thiên Thần Hộ Mệnh")
  hero.statuses.push({ id: "dot1", kind: "burn", value: 9999, turns: 1, name: "Bỏng nặng" })
  processEndOfTurn(st, hero)
  assert.equal(hero.hp, 1600, "3rd death via DoT should trigger ally b_time_rewind")

  // 4th death -> permanent death
  hero.hp = 0
  syncUnitDeaths(st, killer)
  assert.equal(hero.hp, 0)
  assert.equal((hero as any).__deathHandled, true)

  // Oblivion Pact + autoUlt: Ult blocked even with autoUlt itemPassive
  const obHero = makeUnit({
    uid: "ob",
    side: "player",
    energy: 100,
    blessingPactId: "p_oblivion_pact",
    itemPassives: [{ kind: "autoUlt" } as any],
  })
  const e2 = makeUnit({ uid: "e2", side: "enemy", hp: 5000, hpMax: 5000 })
  const st2 = makeState([obHero, e2])
  fireHook("onBattleStart", st2, obHero)
  processEndOfTurn(st2, obHero)
  assert.ok(!st2.log.some(l => l.text.includes("Tự Động Ulti")), "autoUlt must not fire under __ult_locked")
  assert.equal(obHero.energy, 100, "Energy stays full so onTurnStart discharges Oblivion Pact")

  // Anti-heal blocks combat potion heal
  const cursed = makeUnit({ uid: "c1", side: "player", hp: 2000, hpMax: 5000, blessingPactId: "p_cursed_immortal" })
  const st3 = makeState([cursed])
  fireHook("onBattleStart", st3, cursed)
  const hpAfterStart = cursed.hp
  const inv = [{ uid: "inv_pot1", itemId: "p_major", qty: 1 }] as any
  consumePotionInCombat(st3, "inv_pot1", cursed.uid, inv)
  assert.equal(cursed.hp, hpAfterStart, "Anti-heal blocks combat potions cleanly")
})

test("Part 2: PvP buildPvpCombatState & Long-fight numeric bounds hold", () => {
  const p1 = [makeOwnedHero("h_kael", { blessingPactId: "b_sovereign_will" }), makeOwnedHero("h_ozric", { blessingPactId: "b_memory_of_light" })]
  const p2 = [makeOwnedHero("h_morgath", { blessingPactId: "p_berserker_rage" }), makeOwnedHero("h_vex", { blessingPactId: "p_world_eater" })]
  const emptyStats = { attackBonus: 0, magicBonus: 0, defenseBonus: 0, hpBonus: 0, speedBonus: 0, critBonus: 0, statPoints: 0 }
  let cs = buildPvpCombatState(makeGameState(p1, ["front", "back"], 35), p2, emptyStats, ["front", "back"])

  let steps = 0
  while (!cs.ended && steps < 220) {
    const actor = cs.units.find(u => u.uid === cs.order[cs.activeUnitIndex])
    if (actor && actor.hp > 0) {
      const act = aiChooseAction(cs, actor)
      if (act.kind === "skill") performSkill(cs, actor, act.skillIndex, act.targetUid)
      else if (act.kind === "basic" && act.targetUid) {
        const t = cs.units.find(u => u.uid === act.targetUid && u.hp > 0)
        if (t) performBasicAttack(cs, actor, t)
      }
    }
    cs = advanceCombatTurn(cs)
    steps++
    for (const u of cs.units) {
      assert.ok(Number.isFinite(u.hp) && Number.isFinite(u.stats.atk) && Number.isFinite(u.stats.spd), "Stats/HP must stay finite")
    }
  }
  assert.ok(cs.round <= 40, `Fight should resolve within finite rounds (ended at round ${cs.round}, ended=${cs.ended})`)
})

// ─────────────────────────────────────────────────────────────
// PART 3: MONTE CARLO BALANCE SIMULATION (EARLY / MID / LATE)
// ─────────────────────────────────────────────────────────────

function runSingleMirrorBattle(
  blessingPactId: string | undefined,
  level: number,
  seed: number,
  swapSides: boolean,
): { win: boolean; rounds: number } {
  // Deterministic PRNG per simulation seed for reproducible diagnostics
  const origRand = Math.random
  let s = (seed * 2654435761 + 1013904223) >>> 0
  Math.random = () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
  try {
    // Diverse 4v4 mirror team: warrior (front), tank (front), mage (back), support (back)
    const teamTpls = ["h_kael", "h_morgath", "h_ozric", "h_seraphine"]
    const testTeam = teamTpls.map((id, idx) =>
      makeOwnedHero(id, {
        uid: `test_${idx}`,
        level,
        blessingPactId: idx === 0 ? blessingPactId : undefined,
      }),
    )
    const ctrlTeam = teamTpls.map((id, idx) =>
      makeOwnedHero(id, {
        uid: `ctrl_${idx}`,
        level,
      }),
    )
    const p1 = swapSides ? ctrlTeam : testTeam
    const p2 = swapSides ? testTeam : ctrlTeam
    const emptyStats = { attackBonus: 0, magicBonus: 0, defenseBonus: 0, hpBonus: 0, speedBonus: 0, critBonus: 0, statPoints: 0 }
    let cs = buildPvpCombatState(
      makeGameState(p1, ["front", "front", "back", "back"], Math.max(5, level)),
      p2,
      emptyStats,
      ["front", "front", "back", "back"],
    )
    let guard = 0
    while (!cs.ended && guard < 260) {
      const actor = cs.units.find(u => u.uid === cs.order[cs.activeUnitIndex])
      if (actor && actor.hp > 0) {
        const act = aiChooseAction(cs, actor)
        if (act.kind === "skill") performSkill(cs, actor, act.skillIndex, act.targetUid)
        else if (act.kind === "basic" && act.targetUid) {
          const tgt = cs.units.find(u => u.uid === act.targetUid && u.hp > 0)
          if (tgt) performBasicAttack(cs, actor, tgt)
        }
      }
      cs = advanceCombatTurn(cs)
      guard++
    }
    const testWon = swapSides ? cs.ended === "defeat" : cs.ended === "victory"
    return { win: testWon, rounds: cs.round }
  } finally {
    Math.random = origRand
  }
}

test("Part 3: Monte Carlo balance simulation across all 59 Blessings & Pacts", () => {
  const STAGES = [
    { label: "Early(Lv10)", level: 10 },
    { label: "Mid(Lv35)", level: 35 },
    { label: "Late(Lv65)", level: 65 },
  ]
  const TRIALS_PER_STAGE = 24 // 12 first-mover + 12 second-mover per stage = 72 battles per entry

  const baselineWins = STAGES.reduce((acc, st, si) => {
    let w = 0
    for (let i = 0; i < TRIALS_PER_STAGE; i++) {
      if (runSingleMirrorBattle(undefined, st.level, 10000 + si * 100 + i, i % 2 === 1).win) w++
    }
    return acc + w
  }, 0)
  const baselineRate = (baselineWins / (STAGES.length * TRIALS_PER_STAGE)) * 100

  type Row = { id: string; name: string; kind: string; tier: number; winPct: number; early: number; mid: number; late: number; avgRounds: number }
  const rows: Row[] = []

  for (let idx = 0; idx < ALL_BLESSINGS_PACTS.length; idx++) {
    const bp = ALL_BLESSINGS_PACTS[idx]
    let totalWins = 0
    let totalRounds = 0
    const stageRates: number[] = []
    for (let si = 0; si < STAGES.length; si++) {
      let sw = 0
      for (let t = 0; t < TRIALS_PER_STAGE; t++) {
        const res = runSingleMirrorBattle(bp.id, STAGES[si].level, (idx + 1) * 1000 + si * 100 + t, t % 2 === 1)
        if (res.win) sw++
        totalRounds += res.rounds
      }
      totalWins += sw
      stageRates.push(Math.round((sw / TRIALS_PER_STAGE) * 100))
    }
    const winPct = Math.round((totalWins / (STAGES.length * TRIALS_PER_STAGE)) * 1000) / 10
    rows.push({
      id: bp.id,
      name: bp.name,
      kind: bp.kind,
      tier: bp.tier,
      winPct,
      early: stageRates[0],
      mid: stageRates[1],
      late: stageRates[2],
      avgRounds: Math.round((totalRounds / (STAGES.length * TRIALS_PER_STAGE)) * 10) / 10,
    })
  }

  console.log(`\n=== MONTE CARLO BALANCE REPORT (Baseline 0-BP Fair Mirror: ${baselineRate.toFixed(1)}%) ===`)
  for (const kind of ["blessing", "pact"] as const) {
    for (const tier of [1, 2, 3] as const) {
      const sub = rows.filter(r => r.kind === kind && r.tier === tier).sort((a, b) => b.winPct - a.winPct)
      const avg = sub.reduce((s, r) => s + r.winPct, 0) / sub.length
      console.log(`\n[${kind.toUpperCase()} TIER ${tier}] Mean Win Rate: ${avg.toFixed(1)}%`)
      for (const r of sub) {
        console.log(
          `  ${r.id.padEnd(24)} ${r.winPct.toFixed(1).padStart(5)}% (E:${String(r.early).padStart(3)}% M:${String(r.mid).padStart(3)}% L:${String(r.late).padStart(3)}%) avgR=${r.avgRounds}`,
        )
      }
    }
  }

  // Verify tier progression monotonicity & absence of extreme outliers
  for (const kind of ["blessing", "pact"] as const) {
    const t1 = rows.filter(r => r.kind === kind && r.tier === 1).reduce((s, r) => s + r.winPct, 0) / 5
    const t2 = rows.filter(r => r.kind === kind && r.tier === 2).reduce((s, r) => s + r.winPct, 0) / 9
    const t3 = rows.filter(r => r.kind === kind && r.tier === 3).reduce((s, r) => s + r.winPct, 0) / (kind === "blessing" ? 15 : 16)
    console.log(`\n[${kind.toUpperCase()} TIER MEANS] T1=${t1.toFixed(1)}% | T2=${t2.toFixed(1)}% | T3=${t3.toFixed(1)}%`)
    assert.ok(t1 >= 52, `${kind} T1 mean (${t1.toFixed(1)}%) too weak vs baseline`)
    assert.ok(t2 > t1, `${kind} T2 (${t2.toFixed(1)}%) should outperform T1 (${t1.toFixed(1)}%)`)
    assert.ok(t3 > t2, `${kind} T3 (${t3.toFixed(1)}%) should outperform T2 (${t2.toFixed(1)}%)`)
  }

  // Ensure no single Blessing/Pact is completely broken (>= 92%) or self-sabotaging (< 42%)
  for (const r of rows) {
    assert.ok(r.winPct <= 92, `Outlier overpowered entry: ${r.id} (${r.winPct}%)`)
    assert.ok(r.winPct >= 42, `Outlier underpowered/self-grief entry: ${r.id} (${r.winPct}%)`)
  }

  // Sanity check buildCombatState also initializes __initStats cleanly
  const gs = makeGameState([makeOwnedHero("h_kael", { blessingPactId: "b_sovereign_will" })], ["front"], 10)
  const campaignCs = buildCombatState(gs)
  const playerHero = campaignCs.units.find(u => u.side === "player")!
  assert.ok((playerHero as any).__initStats, "Campaign buildCombatState must initialize __initStats")
})
