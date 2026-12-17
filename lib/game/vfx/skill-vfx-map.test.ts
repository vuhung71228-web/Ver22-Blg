import test from "node:test"
import assert from "node:assert/strict"
import {
  parseCombatLogLine,
  resolveSkillAnimation,
  resolveBasicAttackAnimation,
  getDamageFloatStyle,
} from "./skill-vfx-map"

test("parseCombatLogLine matches burn, bleed, and poison DoT engine log formats", () => {
  const burn = parseCombatLogLine("🔥 Hắc Long -245 (Bỏng ×1.15) [src:u1]")
  assert.deepEqual(burn.dot, {
    target: "Hắc Long",
    amount: 245,
    srcUid: "u1",
    kind: "burn",
  })

  const bleed = parseCombatLogLine("🩸 Kỵ Sĩ -880 (Chảy máu ×1.70 DoT×1.10) [src:u2]")
  assert.deepEqual(bleed.dot, {
    target: "Kỵ Sĩ",
    amount: 880,
    srcUid: "u2",
    kind: "bleed",
  })

  const poison = parseCombatLogLine("☠️ Boss Rừng -410 (Độc×3) [src:u3]")
  assert.deepEqual(poison.dot, {
    target: "Boss Rừng",
    amount: 410,
    srcUid: "u3",
    kind: "poison",
  })

  // Also preserves legacy "mất" phrasing
  const legacyPoison = parseCombatLogLine("☠️ Slime mất 75 (Độc) [src:u9]")
  assert.deepEqual(legacyPoison.dot, {
    target: "Slime",
    amount: 75,
    srcUid: "u9",
    kind: "poison",
  })
})

test("parseCombatLogLine parses damage, crit, miss, heal, and skill lines cleanly", () => {
  assert.deepEqual(parseCombatLogLine("Garen ⚔ Darius -1200 (CRIT!)").dmg, {
    attacker: "Garen",
    target: "Darius",
    amount: 1200,
    isCrit: true,
  })
  assert.deepEqual(parseCombatLogLine("Cung Thủ bị Sát Thủ né tránh!").miss, {
    attacker: "Cung Thủ",
    target: "Sát Thủ",
  })
  assert.deepEqual(parseCombatLogLine("★ Lyra dùng [Mưa Tên]").skill, {
    caster: "Lyra",
    skillName: "Mưa Tên",
  })
  assert.deepEqual(parseCombatLogLine("Seraphina hồi 420 HP cho Arthur").heal, {
    caster: "Seraphina",
    target: "Arthur",
    amount: 420,
    self: false,
  })
  assert.deepEqual(parseCombatLogLine("💚 Arthur hồi 180 HP (Hồi Sinh)").heal, {
    target: "Arthur",
    amount: 180,
    self: true,
  })
  assert.deepEqual(parseCombatLogLine("★L2 Seraphina→Arthur hồi 550HP").heal, {
    caster: "Seraphina",
    target: "Arthur",
    amount: 550,
    self: false,
  })
})

test("resolveSkillAnimation maps beastkin, marksman, pirate, plague, and boss skills to distinct VFX & SFX", () => {
  const feral = resolveSkillAnimation("feralLeap")
  assert.equal(feral.vfx, "bite_fangs")
  assert.equal(feral.sfx, "bite")

  const bleedRake = resolveSkillAnimation("b_bleed_rake")
  assert.equal(bleedRake.vfx, "claw_rake")
  assert.equal(bleedRake.sfx, "claw")
  assert.equal(bleedRake.isBossOrUlt, true)

  const arrow = resolveSkillAnimation("pierceShot")
  assert.equal(arrow.vfx, "arrow_shot")
  assert.equal(arrow.projectile, "arrow")
  assert.equal(arrow.sfx, "bow")

  const cannon = resolveSkillAnimation("broadsideCannon")
  assert.equal(cannon.vfx, "cannon_blast")
  assert.equal(cannon.projectile, "cannon")
  assert.equal(cannon.sfx, "cannon")

  const plague = resolveSkillAnimation("plagueNova_evo")
  assert.equal(plague.vfx, "poison_cloud")
  assert.equal(plague.projectile, "venom")
  assert.equal(plague.isBossOrUlt, true)

  const bossMeteor = resolveSkillAnimation("b_meteor")
  assert.equal(bossMeteor.vfx, "boss_inferno")
  assert.equal(bossMeteor.sfx, "boss_skill")
  assert.equal(bossMeteor.isBossOrUlt, true)
})

test("resolveBasicAttackAnimation differentiates beastkin, marksman, mage, pirate, and melee basic attacks", () => {
  const beast = resolveBasicAttackAnimation({ origins: ["beastkin"], role: "warrior", range: "melee", isBoss: false })
  assert.equal(beast.vfx, "bite_fangs")
  assert.equal(beast.sfx, "bite")

  const ranger = resolveBasicAttackAnimation({ origins: ["forest"], role: "marksman", range: "ranged", isBoss: false })
  assert.equal(ranger.projectile, "arrow")
  assert.equal(ranger.sfx, "bow")

  const pirate = resolveBasicAttackAnimation({ origins: ["pirate"], role: "marksman", range: "ranged", isBoss: false })
  assert.equal(pirate.projectile, "cannon")
  assert.equal(pirate.sfx, "cannon")

  const knight = resolveBasicAttackAnimation({ origins: ["imperial"], role: "warrior", range: "melee", isBoss: false })
  assert.equal(knight.vfx, "attack")
  assert.equal(knight.sfx, "slash")
})

test("every hero in HEROES resolves a distinct per-hero ultimate cutscene ID and valid ult SFX", async () => {
  const { HEROES } = await import("../data/heroes")
  const validUltSfx = new Set([
    "ult_thunder", "ult_eclipse", "ult_ice", "ult_dragon", "ult_inferno",
    "ult_fortress", "ult_starfall", "ult_divine", "ult_railgun", "ult_singularity",
    "ult_blade", "ult_naval", "ult_tsunami", "ult_nature", "ult_plague",
    "ult_reaper", "ult_cosmic", "ult_beast",
    "ult_arrow", "ult_sniper", "ult_sanctuary", "ult_prism", "ult_shadow", "ult_tempest", "ult_axe",
  ])
  const seenIds = new Set<string>()
  for (const hero of HEROES) {
    const ultSkillId = hero.skills[2]
    const spec = resolveSkillAnimation(ultSkillId, {
      templateId: hero.id,
      origins: hero.origins,
      role: hero.role,
      range: hero.range,
      isBoss: false,
    })
    assert.equal(spec.isUlt, true, `${hero.id} slot-3 skill ${ultSkillId} should resolve as ult`)
    assert.equal(spec.heroUltId, hero.id, `${hero.id} should map to unique heroUltId`)
    assert.ok(spec.cutInLayout, `${hero.id} should have a cutInLayout`)
    assert.ok(spec.sfx.startsWith("ult_") && validUltSfx.has(spec.sfx), `${hero.id} ult sfx "${spec.sfx}" must be a valid ult_* SoundName`)
    seenIds.add(spec.heroUltId!)
  }
  assert.equal(seenIds.size, HEROES.length)

  const { HEROES_BY_ID } = await import("../data/heroes")
  const expectUltSfx = (heroId: string, expectedSfx: string) => {
    const h = HEROES_BY_ID[heroId]
    assert.ok(h, `missing hero ${heroId}`)
    assert.equal(
      resolveSkillAnimation(h.skills[2], { templateId: h.id, origins: h.origins, role: h.role, range: h.range, isBoss: false }).sfx,
      expectedSfx,
    )
  }
  expectUltSfx("h_borin", "ult_axe")
  expectUltSfx("h_lyrra", "ult_arrow")
  expectUltSfx("h_ember", "ult_sniper")
  expectUltSfx("h_priestess", "ult_sanctuary")
  expectUltSfx("h_spectra", "ult_prism")
  expectUltSfx("h_lynx", "ult_shadow")
  expectUltSfx("h_mirage", "ult_tempest")

  // Shared skill ID in slot 1/2 must NOT trigger ult on another hero
  const kaelChain = resolveSkillAnimation("chainLightning", {
    templateId: "h_kael",
    origins: ["human", "elemental"],
    role: "warrior",
    range: "melee",
    isBoss: false,
  })
  assert.equal(kaelChain.isUlt, undefined)

  // But Mirelle's slot-3 chainLightning DOES trigger her signature ult
  const mirelleChain = resolveSkillAnimation("chainLightning", {
    templateId: "h_mirelle",
    origins: ["human"],
    role: "mage",
    range: "ranged",
    isBoss: false,
  })
  assert.equal(mirelleChain.isUlt, true)
  assert.equal(mirelleChain.heroUltId, "h_mirelle")
})

test("flagship and starter sprite-sheet ultimate configs map to valid heroes and regular grids", async () => {
  const { ULT_SPRITE_SHEETS } = await import("./ult-sprites")
  const { HEROES, HEROES_BY_ID } = await import("../data/heroes")
  const { createUltTestAccountState } = await import("../state/test-account")
  const fs = await import("node:fs")
  const path = await import("node:path")
  const keys = Object.keys(ULT_SPRITE_SHEETS)
  assert.equal(keys.length, 42)
  for (const heroId of keys) {
    const spec = ULT_SPRITE_SHEETS[heroId]
    assert.ok(HEROES_BY_ID[heroId], `${heroId} must exist in HEROES_BY_ID`)
    assert.equal(spec.cols * spec.rows, spec.totalFrames)
    assert.ok(spec.src.startsWith("/vfx/ult-sheets/") && spec.src.endsWith(".webp"))
    const diskPath = path.resolve(process.cwd(), "public", spec.src.replace(/^\//, ""))
    assert.equal(fs.existsSync(diskPath), true, `missing ult sprite sheet ${diskPath}`)
  }

  for (const standardizedId of [
    "h_lyrra",
    "h_ozric", "h_nyx", "h_vex", "h_silvanir", "h_velka", "h_yggdra",
    "h_riven", "h_aetherion", "h_calix", "h_aurion", "h_zerathus", "h_tianlong",
    "h_xara", "h_spectra", "h_typhon", "h_nemesis_plague", "h_mirage", "h_ksan",
    "h_thalas", "h_ravi", "h_ember", "h_priestess", "h_morgath", "h_kazumi",
    "h_pirateking_darios", "h_admiral_vayne", "h_raijin", "h_wraithblade", "h_wyrmcaller", "h_deepstrike",
  ]) {
    const spec = ULT_SPRITE_SHEETS[standardizedId]
    assert.equal(spec.cols, 4, `${standardizedId} must use 4x4 grid`)
    assert.equal(spec.rows, 4, `${standardizedId} must use 4x4 grid`)
    assert.equal(spec.totalFrames, 16, `${standardizedId} must have 16 frames`)
  }

  const testSave = createUltTestAccountState()
  assert.equal(testSave.heroes.length, HEROES.length)
  assert.equal(new Set(testSave.heroes.map(h => h.templateId)).size, HEROES.length)
  assert.equal(testSave.team.filter(Boolean).length, 6)
  for (const h of testSave.heroes) {
    assert.ok(h.equipment.trinket, `${h.templateId} in test account should have mana-regen trinket`)
  }
})

test("AoE ultimates preserve distinct per-healer motifs, strict aspect ratios, and bridge projectile placement", async () => {
  const {
    ULT_SPRITE_SHEETS,
    resolveUltMotif,
    computeFormationBounds,
    computeUltSpritePlacement,
  } = await import("./ult-sprites")

  // Healers & buffers retain individual signature motifs instead of forcing every ally AoE into oval beams
  assert.equal(resolveUltMotif("h_priestess", "divine_ascension", "all-allies"), "overhead_oval_sanctuary")
  assert.equal(resolveUltMotif("h_yggdra", "world_tree_bloom", "all-allies"), "ground_erupt_horizon")
  assert.equal(resolveUltMotif("h_aurion", "divine_ascension", "all-allies"), "overhead_sky_drop")
  assert.equal(resolveUltMotif("h_seraphine", "divine_ascension", "all-allies"), "overhead_sky_drop")
  assert.equal(resolveUltMotif("h_tianlong", "dragon_ascension", "all-allies"), "caster_beam_sweep")
  assert.equal(resolveUltMotif("h_nemesis_plague", "plague_apocalypse", "all-allies"), "ground_erupt_horizon")

  assert.equal(resolveUltMotif("h_lyrra", "starfall_constellation", "all-enemies"), "caster_overhead_volley")
  assert.equal(resolveUltMotif("h_ember", "starfall_constellation", "enemy"), "caster_overhead_volley")
  assert.equal(resolveUltMotif("h_silvanir", "starfall_constellation", "enemy"), "caster_overhead_volley")
  assert.equal(resolveUltMotif("h_morgath", "plague_apocalypse", "all-enemies"), "ground_erupt_horizon")
  assert.equal(resolveUltMotif("h_thalas", "dragon_ascension", "all-enemies"), "overhead_sky_drop")
  assert.equal(resolveUltMotif("h_pirateking_darios", "leviathan_tsunami", "all-enemies"), "overhead_sky_drop")
  assert.equal(resolveUltMotif("h_admiral_vayne", "naval_broadside", "all-enemies"), "caster_overhead_volley")

  // Panoramic projectile archers & naval siege use 16:9 bridge anchor (100% frame-based from caster to target)
  assert.equal(ULT_SPRITE_SHEETS.h_lyrra.anchor, "bridge")
  assert.equal(ULT_SPRITE_SHEETS.h_ember.anchor, "bridge")
  assert.equal(ULT_SPRITE_SHEETS.h_silvanir.anchor, "bridge")
  assert.equal(ULT_SPRITE_SHEETS.h_admiral_vayne.anchor, "bridge")

  // Crisp translucency + luminous additive glowPass across healers, mages, tanks, & fighters
  const translucentCount = Object.values(ULT_SPRITE_SHEETS).filter(
    s => (s.alphaScale ?? 1) < 1 && (s.glowPass ?? 0) > 0,
  ).length
  assert.ok(translucentCount >= 30, `expected >= 30 translucent+glowPass sheets, got ${translucentCount}`)
  assert.ok((ULT_SPRITE_SHEETS.h_priestess.alphaScale ?? 1) <= 0.85)
  assert.ok((ULT_SPRITE_SHEETS.h_priestess.glowPass ?? 0) >= 0.30)
  assert.equal(ULT_SPRITE_SHEETS.h_aurion.blendMode, "source-over")
  assert.ok((ULT_SPRITE_SHEETS.h_aurion.glowPass ?? 0) >= 0.30)
  assert.equal(ULT_SPRITE_SHEETS.h_calix.blendMode, "source-over")
  assert.ok((ULT_SPRITE_SHEETS.h_ozric.alphaScale ?? 1) <= 0.85)

  const alliedBounds = computeFormationBounds(
    [{ x: 180, y: 120 }, { x: 260, y: 210 }, { x: 210, y: 310 }],
    "player",
    "all-allies",
    1000,
    500,
  )
  assert.equal(alliedBounds.isTeamAoe, true)
  assert.ok(alliedBounds.fw >= 320, "all-allies formation bounds should span full allied side")

  const enemyBounds = computeFormationBounds(
    [{ x: 740, y: 120 }, { x: 820, y: 250 }, { x: 760, y: 380 }],
    "player",
    "all-enemies",
    1000,
    500,
  )

  // Verify uniform scaling strictly locks sprite aspect ratio (zero stretching!) and scales generously across 1:1, 4:3, and 16:9 sheets
  const priestessRect = computeUltSpritePlacement({
    spec: ULT_SPRITE_SHEETS.h_priestess,
    motif: "overhead_oval_sanctuary",
    form: alliedBounds,
    sw: 284,
    sh: 212,
    cx: 220,
    cy: 250,
    tx: 220,
    ty: 250,
    dir: 1,
    cssW: 1000,
    cssH: 500,
    minDim: 500,
  })
  assert.ok(Math.abs(priestessRect.drawW / priestessRect.drawH - 284 / 212) < 1e-6)
  assert.ok(priestessRect.drawW >= 500, "AoE sanctuary sheet should span boldly across the squad")

  const thalasRect = computeUltSpritePlacement({
    spec: ULT_SPRITE_SHEETS.h_thalas,
    motif: "overhead_sky_drop",
    form: enemyBounds,
    sw: 242,
    sh: 242,
    cx: 220,
    cy: 250,
    tx: 760,
    ty: 250,
    dir: 1,
    cssW: 1000,
    cssH: 500,
    minDim: 500,
  })
  assert.ok(Math.abs(thalasRect.drawW / thalasRect.drawH - 1) < 1e-6, "1:1 AoE sheet must remain 1:1 without stretching")
  assert.ok(thalasRect.drawW >= 390, "AoE impact sheet should be boldly scaled across formation")

  const lyrraRect = computeUltSpritePlacement({
    spec: ULT_SPRITE_SHEETS.h_lyrra,
    motif: "caster_overhead_volley",
    form: enemyBounds,
    sw: 326,
    sh: 182,
    cx: 220,
    cy: 250,
    tx: 760,
    ty: 250,
    dir: 1,
    cssW: 1000,
    cssH: 500,
    minDim: 500,
  })
  assert.ok(Math.abs(lyrraRect.drawW / lyrraRect.drawH - 326 / 182) < 1e-6, "16:9 bridge sheet must lock aspect")
  assert.ok(lyrraRect.drawW >= 650, "bridge arrow sheet should span generously between caster and target formation")

  const singleTargetBounds = computeFormationBounds(
    [{ x: 740, y: 240 }],
    "player",
    "enemy",
    1000,
    500,
  )
  assert.equal(singleTargetBounds.isTeamAoe, false)
  const singleRect = computeUltSpritePlacement({
    spec: ULT_SPRITE_SHEETS.h_nyx,
    motif: "predator_dash_slash",
    form: singleTargetBounds,
    sw: 242,
    sh: 242,
    cx: 220,
    cy: 250,
    tx: 740,
    ty: 240,
    dir: 1,
    cssW: 1000,
    cssH: 500,
    minDim: 500,
  })
  assert.ok(singleRect.drawW >= 280, "single-target sheet should be crisp and substantially visible")
})

test("Celestial heroes configure distinct full-map domain expansions, ambient particles, and longer ult timing", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const { HEROES } = await import("../data/heroes")
  const {
    CELESTIAL_DOMAINS,
    isCelestialRarityHero,
    resolveCelestialDomain,
    getCelestialUltTiming,
  } = await import("./celestial-domains")

  const celestialHeroes = HEROES.filter(h => h.rarity === "celestial")
  assert.equal(celestialHeroes.length, 7)

  const seenAmbient = new Set<string>()
  for (const hero of celestialHeroes) {
    assert.equal(isCelestialRarityHero(hero.id), true)
    const spec = resolveCelestialDomain(hero.id, hero.rarity)
    assert.ok(spec, `${hero.id} must resolve a Celestial domain spec`)
    assert.equal(spec, CELESTIAL_DOMAINS[hero.id])
    assert.ok(spec.particleColors.length >= 2)
    assert.ok(spec.particleCount >= 28)
    seenAmbient.add(spec.ambientKind)
    const diskPath = path.resolve(process.cwd(), "public", spec.bgSrc.replace(/^\//, ""))
    assert.equal(fs.existsSync(diskPath), true, `missing domain backdrop asset ${diskPath}`)
  }
  assert.equal(seenAmbient.size, 7, "all 7 Celestial heroes have unique full-screen ambient particle motifs")
  assert.equal(CELESTIAL_DOMAINS.h_yggdra.ambientKind, "world_tree_leaves")

  // Non-celestial heroes do NOT trigger Celestial domains
  for (const nonCelId of ["h_priestess", "h_lyrra", "h_orin", "h_riven"]) {
    assert.equal(isCelestialRarityHero(nonCelId), false)
    assert.equal(resolveCelestialDomain(nonCelId), null)
  }

  // Celestial ults run slower and longer than standard ults at both x1 and x2
  const normal1x = getCelestialUltTiming(false, false, false)
  const cel1x = getCelestialUltTiming(false, false, true)
  assert.ok(cel1x.freezeMs > normal1x.freezeMs)
  assert.ok(cel1x.cutsceneDurMs > normal1x.cutsceneDurMs)
  assert.ok(cel1x.holdMs > normal1x.holdMs)
  assert.ok(cel1x.domainSustainMs >= cel1x.cutsceneDurMs)

  const normal2x = getCelestialUltTiming(true, false, false)
  const cel2x = getCelestialUltTiming(true, false, true)
  assert.ok(cel2x.cutsceneDurMs > normal2x.cutsceneDurMs)
  assert.ok(cel2x.holdMs > normal2x.holdMs)
})

test("getDamageFloatStyle and parseCombatLogLine distinguish physical (red), magic (purple), true (white), and suppress true-damage crits", () => {
  const phys = parseCombatLogLine("Garen ⚔ Darius -850")
  assert.equal(phys.dmgType, "physical")
  assert.equal(phys.dmg?.isCrit, false)
  assert.deepEqual(getDamageFloatStyle(850, "physical", false), {
    text: "850",
    color: "#ef4444",
    variant: "normal",
    shockwaveColor: "#ef4444",
  })

  const physCrit = parseCombatLogLine("Garen ⚔ Darius -1500 (CRIT!)")
  assert.equal(physCrit.dmgType, "physical")
  assert.equal(physCrit.dmg?.isCrit, true)
  assert.deepEqual(getDamageFloatStyle(1500, "physical", true), {
    text: "1,500",
    color: "#ff941a",
    variant: "crit_physical",
    shockwaveColor: "#ff941a",
  })

  const mag = parseCombatLogLine("Lux ✦ Darius -920")
  assert.equal(mag.dmgType, "magic")
  assert.equal(mag.dmg?.isCrit, false)
  assert.deepEqual(getDamageFloatStyle(920, "magic", false), {
    text: "920",
    color: "#a855f7",
    variant: "normal",
    shockwaveColor: "#a855f7",
  })

  const magCrit = parseCombatLogLine("Lux ✦ Darius -1800 (CRIT!)")
  assert.equal(magCrit.dmgType, "magic")
  assert.equal(magCrit.dmg?.isCrit, true)
  assert.deepEqual(getDamageFloatStyle(1800, "magic", true), {
    text: "1,800",
    color: "#e066ff",
    variant: "crit_magic",
    shockwaveColor: "#e066ff",
  })

  const trueDmg = parseCombatLogLine("Ksan ✯ Darius -1100 (CRIT!)")
  assert.equal(trueDmg.dmgType, "true")
  assert.equal(trueDmg.dmg?.isCrit, false)
  assert.deepEqual(getDamageFloatStyle(1100, "true", false), {
    text: "1,100",
    color: "#ffffff",
    variant: "normal",
    shockwaveColor: "#ffffff",
  })
  assert.deepEqual(getDamageFloatStyle(1100, "true", true), {
    text: "1,100",
    color: "#ffffff",
    variant: "crit_true",
    shockwaveColor: "#ffffff",
  })

  assert.equal(parseCombatLogLine("🔥 A -100 (Bỏng) [src:u1]").dmgType, "magic")
  assert.equal(parseCombatLogLine("🩸 A -100 (Chảy máu) [src:u1]").dmgType, "physical")
  assert.equal(parseCombatLogLine("☠️ A -100 (Độc×1) [src:u1]").dmgType, "true")
})

test("combat engine enforces that true damage never crits even at 100% crit rate while physical and magic can crit", async () => {
  const { buildCombatState, performBasicAttack, performSkill } = await import("../engine/combat")
  const { createUltTestAccountState } = await import("../state/test-account")

  const save = createUltTestAccountState()
  const ksanHero = save.heroes.find(h => h.templateId === "h_ksan")!
  const mageHero = save.heroes.find(h => h.templateId === "h_priestess" || h.templateId === "h_mirelle")!
  save.team = [ksanHero.uid, mageHero.uid, null, null, null, null]

  const state = buildCombatState(save)
  const ksanUnit = state.units.find(u => u.side === "player" && u.templateId === "h_ksan")!
  const mageUnit = state.units.find(u => u.side === "player" && u.templateId === mageHero.templateId)!
  const enemy = state.units.find(u => u.side === "enemy" && u.hp > 0)!

  for (const u of [ksanUnit, mageUnit]) {
    u.stats.crit = 100
    u.stats.critDmg = 180
    u.stats.acc = 999
    u.isResting = false
    u.energy = 100
    u.cooldowns = [0, 0, 0]
  }
  enemy.stats.dodge = 0
  enemy.stats.hp = 500000
  enemy.hp = 500000
  enemy.hpMax = 500000

  // Physical basic attack crits with dmgType === "physical"
  const logBeforePhys = state.log.length
  performBasicAttack(state, ksanUnit, enemy)
  const physDmgLog = state.log.slice(logBeforePhys).find(e => e.kind === "damage" && e.casterUid === ksanUnit.uid)
  assert.ok(physDmgLog, "physical basic attack must produce a damage log")
  assert.equal(physDmgLog.dmgType, "physical")
  assert.equal(physDmgLog.isCrit, true)

  // Magic basic attack crits with dmgType === "magic"
  const logBeforeMag = state.log.length
  performBasicAttack(state, mageUnit, enemy)
  const magDmgLog = state.log.slice(logBeforeMag).find(e => e.kind === "damage" && e.casterUid === mageUnit.uid)
  assert.ok(magDmgLog, "magic basic attack must produce a damage log")
  assert.equal(magDmgLog.dmgType, "magic")
  assert.equal(magDmgLog.isCrit, true)

  // True damage skill (e.g. a hero with native true damage + ksanDapVoNitro) must never crit
  const { SKILLS } = await import("../data/skills")
  const { HEROES_BY_ID } = await import("../data/heroes")
  const trueHero = save.heroes.find(h =>
    HEROES_BY_ID[h.templateId]?.skills.some(sid => SKILLS[sid]?.effects.some(e => e.damage?.type === "true")),
  )!
  const trueState = buildCombatState({ ...save, team: [trueHero.uid, null, null, null, null, null] })
  const trueUnit = trueState.units.find(u => u.side === "player")!
  const trueEnemy = trueState.units.find(u => u.side === "enemy" && u.hp > 0)!
  trueUnit.stats.crit = 100
  trueUnit.stats.critDmg = 180
  trueUnit.stats.acc = 999
  trueUnit.energy = 100
  trueUnit.cooldowns = [0, 0, 0]
  trueEnemy.stats.dodge = 0
  trueEnemy.stats.hp = 500000
  trueEnemy.hp = 500000
  trueEnemy.hpMax = 500000

  const nativeTrueIdx = trueUnit.skills.findIndex(s => s?.effects.some(e => e.damage?.type === "true")) as 0 | 1 | 2
  assert.ok(nativeTrueIdx >= 0)
  const logBeforeNativeTrue = trueState.log.length
  performSkill(trueState, trueUnit, nativeTrueIdx, trueEnemy.uid)
  const nativeTrueLogs = trueState.log.slice(logBeforeNativeTrue).filter(e => e.kind === "damage" && e.dmgType === "true")
  assert.ok(nativeTrueLogs.length > 0, "native true damage skill must emit dmgType === 'true' log")
  const mainNativeTrue = nativeTrueLogs.filter(e => e.text.includes("✯"))
  assert.ok(mainNativeTrue.length > 0)
  for (const entry of nativeTrueLogs) {
    assert.notEqual(entry.isCrit, true)
    assert.ok(!entry.text.includes("(CRIT!)"))
  }
  for (const entry of mainNativeTrue) assert.equal(entry.isCrit, false)

  ksanUnit.skills[0] = SKILLS.ksanDapVoNitro
  const logBeforeTrue = state.log.length
  performSkill(state, ksanUnit, 0, enemy.uid)
  const skillLogs = state.log.slice(logBeforeTrue)
  const trueLogs = skillLogs.filter(e => e.kind === "damage" && e.dmgType === "true")
  const mainTrueLogs = trueLogs.filter(e => e.text.includes("✯"))
  assert.ok(mainTrueLogs.length > 0, "ksanDapVoNitro must emit dmgType === 'true' log")
  for (const entry of trueLogs) {
    assert.notEqual(entry.isCrit, true)
    assert.ok(!entry.text.includes("(CRIT!)"))
    assert.ok(!entry.text.includes("NITRO CHÍ MẠNG"))
  }
  for (const entry of mainTrueLogs) assert.equal(entry.isCrit, false)
})



