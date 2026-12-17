"use client"

import { cn } from "@/lib/utils"
import type { Skill } from "@/lib/game/types"
import {
  Anchor,
  Biohazard,
  Bomb,
  ChevronsUp,
  Cpu,
  Crosshair,
  Droplets,
  EyeOff,
  Feather,
  Flag,
  Flame,
  FlaskConical,
  Ghost,
  HeartPulse,
  Orbit,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Swords,
  TrendingDown,
  Waves,
  Wind,
  Zap,
  Crown,
} from "lucide-react"

interface SkillStyle {
  gradient: string
  border: string
  glow: string
  iconColor: string
  Icon: React.ElementType
}

const TRANSFORM_IDS = new Set([
  "overclock",
  "cyberOverdrive",
  "dragonScaleMoult",
  "berserkerRage",
  "undyingDance",
  "mirrorRealm",
  "infiniteMirror",
  "infiniteLoop",
  "florenImmunity",
  "ksanInovar",
])

const EVASION_IDS = new Set([
  "smokeBomb",
  "inkCloud",
  "phantomStep",
  "nightmareStep",
  "phaseKill",
  "demonFlicker",
  "cyberGhost",
  "phantomEcho",
  "mirrorKill",
  "deepCurrentDash",
  "pirateKingDive",
])

const RESURRECT_IDS = new Set([
  "resurrection",
  "dawnRebirth",
  "worldTreeBloom",
  "tidalResurgence",
  "groupHeal_evo",
  "divineAscension",
])

const CANNON_BOMB_IDS = new Set([
  "cannonBlast",
  "broadsideCannon",
  "fullBroadside",
  "siegeBombardment",
  "maelstromBomb",
  "vortexCannon",
  "depthChargeStrike",
  "powderKeg",
  "scatterBomb",
])

const ANCHOR_IDS = new Set([
  "anchorSmash",
  "grapplingHook",
  "navalRamming",
])

const OCEAN_IDS = new Set([
  "tidalStrike",
  "tsunamiRoar",
  "seaSerpentSummon",
  "abyssalSong",
])

const ARCHERY_IDS = new Set([
  "pierceShot",
  "pierceShot_evo",
  "rapidFire",
  "rapidFire_evo",
  "volley",
  "trueShot",
  "constellationArrow",
  "windArrow",
  "phantomArrow",
  "deadEyeShot",
  "galeShot",
  "stormBarrage",
  "hurricaneBarrage",
  "starfall",
  "starfall_evo",
  "starRain",
])

const FROST_IDS = new Set([
  "iceLance",
  "glacialTrap",
  "frozenField",
  "iceAge",
  "glacialPrison",
  "absoluteZero",
])

const LIGHTNING_IDS = new Set([
  "chainLightning",
  "stormjudgment",
  "thunderCyclone",
  "thunderOath",
  "stormKing",
  "stormSong",
])

const FIRE_IDS = new Set([
  "fireball",
  "fireball_evo",
  "dragonBreath",
  "dragonBreath_evo",
  "dragonSummon",
  "infernalCore",
  "meteor",
  "tempestBlast",
])

const SOUL_DEATH_IDS = new Set([
  "soulDrain",
  "soulDrain_evo",
  "soulHarvest",
  "soulRend",
  "soulSever",
  "abyssalHarvest",
  "executioner",
  "executioner_evo",
  "graveTide",
  "finalEclipse",
  "voidEclipse",
])

const CYBER_COSMIC_IDS = new Set([
  "cyberRailgun",
  "droneSalvo",
  "cosmicShatter",
  "singularityCollapse",
  "voidRift",
  "voidPulse",
])

const WIND_QUAKE_IDS = new Set([
  "galeSlash",
  "cycloneStrike",
  "whirlwind",
  "phantomTempest",
  "earthquake",
])

const HOLY_ARCANE_IDS = new Set([
  "judgment",
  "divineStrike",
  "arcaneBolt",
  "arcaneNova",
])

const DEFENSE_STANCE_IDS = new Set([
  "immovableStance",
  "thunderMantle",
  "ksanThethy",
  "ksanBucTuongPhongHo",
  "scaleArmorBuff",
  "ironDiscipline",
  "navalBlockade",
  "disciplinedStrike",
  "shieldBash",
  "shieldBash_evo",
  "ksanAnhHungKhien",
])

const STAT_BUFF_IDS = new Set([
  "blessing",
  "packHowl",
  "undeadArmy",
  "divineWrath",
  "dragonRoar",
  "feralLeap",
  "bloodFrenzy",
  "ancestralRage",
])

const COMMAND_FLAG_IDS = new Set([
  "admiralCommand",
  "blackFlag",
])

const DEBUFF_CURSE_IDS = new Set([
  "deathMark",
  "deathMark_evo",
  "soulChain",
  "ancientDragonRoar",
  "oblivionPulse",
  "ksanChanBoDe",
])

export function resolveSkillStyle(skill?: Partial<Skill> | null, isPassive = false): SkillStyle {
  if (isPassive) {
    return {
      gradient: "from-amber-500/35 via-amber-900/60 to-[#141724]",
      border: "border-amber-400/70",
      glow: "shadow-[0_0_12px_rgba(245,158,11,0.35)]",
      iconColor: "text-amber-300",
      Icon: Crown,
    }
  }

  const id = skill?.id ?? ""
  const nameAndDesc = `${skill?.name ?? ""} ${skill?.description ?? ""}`.toLowerCase()
  const effects = (skill?.effects ?? []) as Array<Record<string, any>>

  const statusKinds = effects
    .map(e => e?.status?.kind as string | undefined)
    .filter((k): k is string => Boolean(k))

  const hasDamage = effects.some(e => !!e.damage)
  const hasHeal = effects.some(e => !!e.heal) || statusKinds.includes("regen")
  const hasShield = effects.some(e => !!e.shield) || statusKinds.includes("shield")
  const hasCleanse = effects.some(e => !!e.cleanse) || id === "cleanse" || statusKinds.includes("cleanse")
  const hasResurrect = effects.some(e => !!e.resurrect) || RESURRECT_IDS.has(id) || /hồi sinh|hồi sống|phục sinh|tái tạo/.test(nameAndDesc)
  const hasTaunt = statusKinds.includes("taunt")
  const hasDefUp = statusKinds.includes("defUp")
  const hasEvaUp = statusKinds.includes("evaUp")
  const hasAtkOrSpdUp = statusKinds.includes("atkUp") || statusKinds.includes("spdUp") || statusKinds.includes("critUp")
  const hasStun = effects.some(e => !!e.stun) || statusKinds.includes("stun")
  const hasPoison = statusKinds.includes("poison") || effects.some(e => e?.dot?.kind === "poison")
  const hasBleed = statusKinds.includes("bleed") || effects.some(e => e?.dot?.kind === "bleed")
  const hasBurn = statusKinds.includes("burn") || effects.some(e => e?.dot?.kind === "burn")
  const hasStatDebuff = statusKinds.some(k => ["atkDown", "defDown", "resDown", "spdDown", "silence"].includes(k)) || effects.some(e => !!e.debuff)
  const hasBuff = effects.some(e => !!e.buff) || hasAtkOrSpdUp
  const dmgType = effects.find(e => e.damage)?.damage?.type as string | undefined

  // 1. Form-switch / Transform / Overdrive / Mode-shift
  if (
    TRANSFORM_IDS.has(id) ||
    /chuyển dạng|hóa kiếm|lột xác|quá tải|vòng lặp|biến hình/.test(nameAndDesc)
  ) {
    return {
      gradient: "from-fuchsia-500/40 via-amber-900/60 to-[#141724]",
      border: "border-fuchsia-400/75",
      glow: "shadow-[0_0_14px_rgba(217,70,239,0.35)]",
      iconColor: "text-amber-200",
      Icon: RefreshCw,
    }
  }

  // 2. Evasion / Dodge / Smoke / Stealth
  if (id === "smokeBomb" || id === "inkCloud") {
    return {
      gradient: "from-slate-500/40 via-teal-950/75 to-[#141724]",
      border: "border-teal-400/65",
      glow: "shadow-[0_0_12px_rgba(45,212,191,0.28)]",
      iconColor: "text-teal-200",
      Icon: EyeOff,
    }
  }
  if (id === "cyberGhost") {
    return {
      gradient: "from-violet-500/40 via-cyan-950/75 to-[#141724]",
      border: "border-violet-400/75",
      glow: "shadow-[0_0_12px_rgba(167,139,250,0.35)]",
      iconColor: "text-cyan-200",
      Icon: Ghost,
    }
  }
  if (hasEvaUp || EVASION_IDS.has(id) || /\bné\b|né tránh|ảo ảnh|bước ma/.test(nameAndDesc)) {
    return {
      gradient: "from-teal-500/40 via-emerald-950/75 to-[#141724]",
      border: "border-teal-300/75",
      glow: "shadow-[0_0_12px_rgba(45,212,191,0.34)]",
      iconColor: "text-teal-200",
      Icon: Feather,
    }
  }

  // 3. Resurrection & Rebirth
  if (hasResurrect) {
    return {
      gradient: "from-emerald-400/40 via-amber-900/55 to-[#141724]",
      border: "border-emerald-300/80",
      glow: "shadow-[0_0_14px_rgba(52,211,153,0.40)]",
      iconColor: "text-amber-200",
      Icon: Sunrise,
    }
  }

  // 4. Cleanse
  if (hasCleanse) {
    return {
      gradient: "from-cyan-400/35 via-emerald-950/75 to-[#141724]",
      border: "border-cyan-300/70",
      glow: "shadow-[0_0_12px_rgba(34,211,238,0.32)]",
      iconColor: "text-cyan-200",
      Icon: Droplets,
    }
  }

  // 5. Taunt / Tank Aggro
  if (hasTaunt) {
    return {
      gradient: "from-amber-500/40 via-blue-950/75 to-[#141724]",
      border: "border-amber-400/75",
      glow: "shadow-[0_0_12px_rgba(245,158,11,0.34)]",
      iconColor: "text-amber-200",
      Icon: ShieldAlert,
    }
  }

  // 6. Shield Barrier (dedicated shield / barrier / mirror skills)
  if (hasShield && (!hasDamage || id === "primordalCoil" || id === "ironNest" || id === "tombCurse")) {
    return {
      gradient: "from-sky-500/40 via-blue-950/80 to-[#141724]",
      border: "border-sky-400/75",
      glow: "shadow-[0_0_12px_rgba(56,189,248,0.34)]",
      iconColor: "text-sky-300",
      Icon: ShieldPlus,
    }
  }

  // 7. Defense Buff / Armor Stance / Shield Bash
  if (DEFENSE_STANCE_IDS.has(id) || (hasDefUp && !hasDamage)) {
    return {
      gradient: "from-blue-500/40 via-indigo-950/80 to-[#141724]",
      border: "border-blue-400/75",
      glow: "shadow-[0_0_12px_rgba(96,165,250,0.34)]",
      iconColor: "text-blue-200",
      Icon: ShieldCheck,
    }
  }

  // 8. Pure / Primary Healing & Regen
  if (hasHeal && (!hasDamage || id === "apotheosisPlague" || id === "moonlightSurge")) {
    return {
      gradient: "from-emerald-500/40 via-emerald-950/80 to-[#141724]",
      border: "border-emerald-400/75",
      glow: "shadow-[0_0_12px_rgba(16,185,129,0.34)]",
      iconColor: "text-emerald-300",
      Icon: HeartPulse,
    }
  }

  // 9. Command Flag / War Banner
  if (COMMAND_FLAG_IDS.has(id)) {
    return {
      gradient: "from-amber-500/40 via-rose-950/70 to-[#141724]",
      border: "border-amber-400/75",
      glow: "shadow-[0_0_12px_rgba(245,158,11,0.34)]",
      iconColor: "text-amber-300",
      Icon: Flag,
    }
  }

  // 10. Stat Buff / War Cry
  if (STAT_BUFF_IDS.has(id) || (hasBuff && !hasDamage)) {
    return {
      gradient: "from-amber-500/35 via-orange-950/75 to-[#141724]",
      border: "border-amber-400/70",
      glow: "shadow-[0_0_12px_rgba(245,158,11,0.32)]",
      iconColor: "text-amber-300",
      Icon: ChevronsUp,
    }
  }

  // 11. Armor Break / Fortress Breaker
  if (id === "fortressBreaker") {
    return {
      gradient: "from-orange-600/40 via-stone-900/80 to-[#141724]",
      border: "border-orange-400/70",
      glow: "shadow-[0_0_12px_rgba(249,115,22,0.32)]",
      iconColor: "text-orange-300",
      Icon: ShieldOff,
    }
  }

  // 12. Debuff / Curse / Seal
  if (DEBUFF_CURSE_IDS.has(id) || (hasStatDebuff && !hasDamage)) {
    return {
      gradient: "from-purple-500/40 via-slate-900/80 to-[#141724]",
      border: "border-purple-400/70",
      glow: "shadow-[0_0_12px_rgba(168,85,247,0.32)]",
      iconColor: "text-purple-300",
      Icon: TrendingDown,
    }
  }

  // 13. Specialized Attack Themes
  if (ANCHOR_IDS.has(id)) {
    return {
      gradient: "from-cyan-500/35 via-slate-900/80 to-[#141724]",
      border: "border-cyan-400/70",
      glow: "shadow-[0_0_12px_rgba(34,211,238,0.32)]",
      iconColor: "text-cyan-300",
      Icon: Anchor,
    }
  }

  if (CANNON_BOMB_IDS.has(id)) {
    return {
      gradient: "from-amber-600/40 via-stone-900/85 to-[#141724]",
      border: "border-amber-400/75",
      glow: "shadow-[0_0_12px_rgba(245,158,11,0.32)]",
      iconColor: "text-amber-300",
      Icon: Bomb,
    }
  }

  if (OCEAN_IDS.has(id)) {
    return {
      gradient: "from-teal-500/40 via-blue-950/80 to-[#141724]",
      border: "border-teal-400/70",
      glow: "shadow-[0_0_12px_rgba(20,184,166,0.34)]",
      iconColor: "text-teal-300",
      Icon: Waves,
    }
  }

  if (FROST_IDS.has(id)) {
    return {
      gradient: "from-cyan-400/40 via-sky-950/80 to-[#141724]",
      border: "border-cyan-300/75",
      glow: "shadow-[0_0_12px_rgba(103,232,249,0.34)]",
      iconColor: "text-cyan-200",
      Icon: Snowflake,
    }
  }

  if (LIGHTNING_IDS.has(id) || hasStun) {
    return {
      gradient: "from-yellow-400/40 via-amber-950/80 to-[#141724]",
      border: "border-yellow-400/75",
      glow: "shadow-[0_0_12px_rgba(250,204,21,0.34)]",
      iconColor: "text-yellow-300",
      Icon: Zap,
    }
  }

  if (id === "nanotechStrike") {
    return {
      gradient: "from-lime-500/35 via-cyan-950/80 to-[#141724]",
      border: "border-lime-400/70",
      glow: "shadow-[0_0_12px_rgba(163,230,53,0.32)]",
      iconColor: "text-lime-300",
      Icon: FlaskConical,
    }
  }

  if (hasPoison) {
    return {
      gradient: "from-lime-500/35 via-emerald-950/80 to-[#141724]",
      border: "border-lime-400/70",
      glow: "shadow-[0_0_12px_rgba(132,204,22,0.32)]",
      iconColor: "text-lime-300",
      Icon: Biohazard,
    }
  }

  if (FIRE_IDS.has(id) || hasBurn) {
    return {
      gradient: "from-orange-500/45 via-red-950/80 to-[#141724]",
      border: "border-orange-400/75",
      glow: "shadow-[0_0_14px_rgba(249,115,22,0.36)]",
      iconColor: "text-orange-300",
      Icon: Flame,
    }
  }

  if (ARCHERY_IDS.has(id)) {
    return {
      gradient: "from-emerald-500/35 via-teal-950/80 to-[#141724]",
      border: "border-emerald-400/70",
      glow: "shadow-[0_0_12px_rgba(52,211,153,0.30)]",
      iconColor: "text-emerald-300",
      Icon: Crosshair,
    }
  }

  if (SOUL_DEATH_IDS.has(id)) {
    return {
      gradient: "from-rose-500/40 via-purple-950/80 to-[#141724]",
      border: "border-rose-400/70",
      glow: "shadow-[0_0_12px_rgba(244,63,94,0.34)]",
      iconColor: "text-rose-300",
      Icon: Skull,
    }
  }

  if (CYBER_COSMIC_IDS.has(id)) {
    return {
      gradient: "from-indigo-500/40 via-cyan-950/80 to-[#141724]",
      border: "border-cyan-400/75",
      glow: "shadow-[0_0_12px_rgba(34,211,238,0.34)]",
      iconColor: "text-cyan-200",
      Icon: id.includes("cyber") || id === "droneSalvo" ? Cpu : Orbit,
    }
  }

  if (WIND_QUAKE_IDS.has(id)) {
    return {
      gradient: "from-teal-500/35 via-slate-900/80 to-[#141724]",
      border: "border-teal-400/65",
      glow: "shadow-[0_0_10px_rgba(45,212,191,0.28)]",
      iconColor: "text-teal-300",
      Icon: Wind,
    }
  }

  if (HOLY_ARCANE_IDS.has(id) || dmgType === "magic") {
    return {
      gradient: "from-indigo-500/40 via-violet-950/80 to-[#141724]",
      border: "border-indigo-400/70",
      glow: "shadow-[0_0_12px_rgba(129,140,248,0.32)]",
      iconColor: "text-indigo-200",
      Icon: id === "judgment" || id === "divineStrike" ? Sun : Sparkles,
    }
  }

  if (hasBleed) {
    return {
      gradient: "from-rose-600/40 via-red-950/85 to-[#141724]",
      border: "border-rose-400/75",
      glow: "shadow-[0_0_12px_rgba(244,63,94,0.34)]",
      iconColor: "text-rose-300",
      Icon: Swords,
    }
  }

  if (dmgType === "true") {
    return {
      gradient: "from-cyan-400/35 via-slate-900/80 to-[#141724]",
      border: "border-cyan-300/70",
      glow: "shadow-[0_0_12px_rgba(34,211,238,0.34)]",
      iconColor: "text-cyan-200",
      Icon: Crosshair,
    }
  }

  if (skill?.cooldown && skill.cooldown <= 1) {
    return {
      gradient: "from-amber-500/35 via-slate-900/80 to-[#141724]",
      border: "border-amber-400/60",
      glow: "",
      iconColor: "text-amber-300",
      Icon: Swords,
    }
  }

  return {
    gradient: "from-orange-500/35 via-amber-950/70 to-[#141724]",
    border: "border-orange-400/65",
    glow: "shadow-[0_0_10px_rgba(249,115,22,0.28)]",
    iconColor: "text-orange-300",
    Icon: Swords,
  }
}

export function SkillEmblem({
  skill,
  isPassive = false,
  size = "md",
  className,
}: {
  skill?: Partial<Skill> | null
  isPassive?: boolean
  size?: "sm" | "md" | "lg"
  className?: string
}) {
  const { gradient, border, glow, iconColor, Icon } = resolveSkillStyle(skill, isPassive)
  const isUltimate = !isPassive && !!skill?.ultimate
  const sizeCls =
    size === "sm" ? "size-9 rounded-lg" :
    size === "lg" ? "size-12 rounded-xl" :
    "size-11 rounded-lg"
  const iconSizeCls =
    size === "sm" ? "size-4" :
    size === "lg" ? "size-6" :
    "size-5"

  return (
    <div
      className={cn(
        "relative shrink-0 border flex items-center justify-center overflow-hidden bg-gradient-to-br",
        sizeCls,
        gradient,
        isUltimate ? "border-amber-300/85 ring-1 ring-amber-400/45 shadow-[0_0_14px_rgba(244,188,70,0.40)]" : cn(border, glow),
        className,
      )}
    >
      {/* Top specular highlight */}
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/15 to-transparent pointer-events-none" />
      <div className="absolute inset-0.5 rounded-[inherit] border border-white/10 pointer-events-none" />
      <Icon className={cn(iconSizeCls, iconColor, "relative z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]")} />
      {isUltimate && (
        <span
          aria-hidden
          className="absolute top-0.5 right-0.5 z-20 flex items-center justify-center rounded-full bg-[#141724]/85 p-[1px]"
        >
          <Star className="size-2 fill-amber-300 text-amber-300" />
        </span>
      )}
    </div>
  )
}
