"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { ROLE_LABEL } from "@/lib/game/data/factions"
import { useGameSelector, useGameActions, computeHeroStats, resolveHeroProgressionSeal } from "@/lib/game/state/store"
import type { HeroProgressionContext } from "@/lib/game/progression"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { PASSIVES, SKILLS, SKILL_EVOLUTION_MAP } from "@/lib/game/data/skills"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { RARITY_STAT_MULT } from "@/lib/game/data/rarity"
import {
  performSkill,
  performBasicAttack,
  performAIRowChange,
  processEndOfTurn,
  onUnitTurnStart,
  aiChooseAction,
  applyWarFire,
  _fireHook,
  syncUnitDeaths,
  syncCooldownTransitions,
  resolveLethalProtection,
  warFireStage,
  warFireDmgPct,
  warFireHealReduction,
  WAR_FIRE_START_ROUND,
  WAR_FIRE_MAX_STAGE,
} from "@/lib/game/engine/combat"
import { processLightMemories } from "@/lib/game/data/blessings"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import {
  Skull, Sword, Shield, Zap, Sparkles, Heart, Crosshair,
  Star, Swords, Users, Flame, Snowflake, EyeOff, Droplets,
  Bug, Play, Pause, RotateCcw, Info,
} from "lucide-react"
import { BossPortrait } from "@/components/game/boss-portrait"
import { RealmBanner } from "@/components/game/realm-banner"
import { INDIE_ART, IndieCornerOrnaments, IndieEmptyVignette } from "@/components/game/indie-art"
import { resolveHeroAvatarSrc, getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound, useMusicPlayer, type SoundName } from "@/hooks/use-sound"
import { resolveSkillAnimation, parseCombatLogLine } from "@/lib/game/vfx/skill-vfx-map"
import type {
  BattleUnit, CombatState, CombatLogEntry,
  OwnedHero, Stats, ItemPassive, Skill, SkillEffect, BattleRow,
} from "@/lib/game/types"

// ─────────────────────────────────────────────────────────────
// BOSS SKILL & PASSIVE POOLS
// ─────────────────────────────────────────────────────────────

// Each BossSkillDef maps to a real Skill object the engine can execute
interface BossSkillDef {
  id: string
  name: string
  description: string
  cooldown: number
  targeting: Skill["targeting"]
  effects: SkillEffect[]
  tags: string[]      // for display / theming
  element?: string
}

interface BossPassiveDef {
  id: string
  name: string
  description: string
  // Stat modifiers applied at unit build time
  modifier?: Partial<Stats>
  // Special engine behaviour handled in raid tick
  signatureId?: string
}

// ── Skill pool (boss can draw from these) ─────────────────────
const BOSS_SKILL_POOL: BossSkillDef[] = [
  // ── Basic attacks ──
  { id:"b_smash",       name:"Nghiền Nát",         description:"Giáng đòn vật lý 140% Công lên 1 mục tiêu.",          cooldown:0, targeting:"enemy",       effects:[{damage:{scale:1.4,stat:"atk",type:"physical"}}],                                                                          tags:["physical","single"] },
  { id:"b_cleave",      name:"Chém Vòng Cung",      description:"Chém toàn bộ đội hình địch 80% Công.",                 cooldown:2, targeting:"all-enemies", effects:[{damage:{scale:0.8,stat:"atk",type:"physical"}}],                                                                          tags:["physical","aoe"] },
  { id:"b_void_bolt",   name:"Tia Hư Không",        description:"Phóng tia phép 130% Phép lên 1 mục tiêu.",             cooldown:0, targeting:"enemy",       effects:[{damage:{scale:1.3,stat:"mag",type:"magic"}}],                                                                             tags:["magic","single"] },
  { id:"b_nova",        name:"Bùng Nổ Phép Thuật",  description:"Nổ phép khắp chiến trường 75% Phép.",                  cooldown:3, targeting:"all-enemies", effects:[{damage:{scale:0.75,stat:"mag",type:"magic"}}],                                                                            tags:["magic","aoe"] },

  // ── Debuff ──
  { id:"b_terrify",     name:"Khiến Khiếp Sợ",      description:"Giảm 30% Công toàn bộ anh hùng trong 3 lượt.",         cooldown:3, targeting:"all-enemies", effects:[{status:{kind:"atkDown",value:30,turns:3,name:"Sợ Hãi",target:"all-enemies"}}],                                           tags:["debuff","aoe"] },
  { id:"b_weaken",      name:"Làm Yếu",             description:"Giảm 25% Giáp của 1 mục tiêu trong 3 lượt.",           cooldown:2, targeting:"enemy",       effects:[{status:{kind:"defDown",value:25,turns:3,name:"Yếu Đuối"}}],                                                              tags:["debuff","single"] },
  { id:"b_slow",        name:"Trì Hoãn",            description:"Giảm 40% Tốc độ toàn bộ anh hùng trong 2 lượt.",       cooldown:4, targeting:"all-enemies", effects:[{status:{kind:"spdDown",value:40,turns:2,name:"Chậm Lại",target:"all-enemies"}}],                                        tags:["debuff","aoe"] },
  { id:"b_stun_strike", name:"Đòn Choáng",          description:"100% Công + choáng 1 lượt (60%).",                     cooldown:3, targeting:"enemy",       effects:[{damage:{scale:1.0,stat:"atk",type:"physical"}},{status:{kind:"stun",value:1,turns:1,name:"Choáng"}}],                    tags:["physical","stun","single"] },
  { id:"b_blind_wave",  name:"Màn Sương Mù",        description:"Phủ mù lên toàn địch trong 2 lượt + 60% Phép.",        cooldown:4, targeting:"all-enemies", effects:[{damage:{scale:0.6,stat:"mag",type:"magic"}},{status:{kind:"spdDown",value:20,turns:2,name:"Mù Quáng",target:"all-enemies"}}], tags:["magic","debuff","aoe"] },

  // ── DoT ──
  { id:"b_ignite",      name:"Thiêu Đốt",           description:"Đốt cháy toàn địch 3 lượt + 60% Công.",                cooldown:3, targeting:"all-enemies", effects:[{damage:{scale:0.6,stat:"atk",type:"physical"}},{status:{kind:"burn",value:0.12,turns:3,name:"Bỏng Lửa",target:"all-enemies"}}], tags:["fire","dot","aoe"] },
  { id:"b_poison_mist", name:"Sương Độc",           description:"Đầu độc toàn địch trong 4 lượt.",                      cooldown:4, targeting:"all-enemies", effects:[{status:{kind:"poison",value:0.1,turns:4,name:"Độc",target:"all-enemies"}}],                                              tags:["poison","dot","aoe"] },
  { id:"b_bleed_rake",  name:"Cào Xé",              description:"Gây chảy máu 3 lượt + 110% Công.",                     cooldown:2, targeting:"enemy",       effects:[{damage:{scale:1.1,stat:"atk",type:"physical"}},{status:{kind:"bleed",value:0.15,turns:3,name:"Chảy Máu"}}],             tags:["physical","dot","single"] },

  // ── Self-buff ──
  { id:"b_enrage",      name:"Cuồng Nộ",            description:"Tăng 40% Công bản thân trong 3 lượt.",                 cooldown:5, targeting:"self",        effects:[{status:{kind:"atkUp",value:40,turns:3,name:"Cuồng Nộ"}}],                                                                tags:["buff","self"] },
  { id:"b_iron_skin",   name:"Da Thép",              description:"Tăng 50% Giáp bản thân và tạo khiên 20% Máu.",         cooldown:5, targeting:"self",        effects:[{status:{kind:"defUp",value:50,turns:3,name:"Da Thép"}},{status:{kind:"shield",value:0.20,turns:3,name:"Khiên Thép"}}],  tags:["buff","self","tank"] },
  { id:"b_berserk",     name:"Điên Cuồng",          description:"Tăng 50% Tốc độ + 30% Công trong 2 lượt.",             cooldown:6, targeting:"self",        effects:[{status:{kind:"spdUp",value:50,turns:2,name:"Điên Cuồng"}},{status:{kind:"atkUp",value:30,turns:2,name:"Điên Cuồng 2"}}], tags:["buff","self"] },

  // ── Heavy hitters ──
  { id:"b_meteor",      name:"Thiên Thạch Rơi",     description:"Tuyệt kỹ phép 200% Phép lên toàn địch.",               cooldown:6, targeting:"all-enemies", effects:[{damage:{scale:2.0,stat:"mag",type:"magic"}}],                                                                            tags:["magic","aoe","heavy"] },
  { id:"b_execute",     name:"Phán Quyết Tử Vong",  description:"250% Công lên 1 mục tiêu. Sát thương chuẩn.",          cooldown:6, targeting:"enemy",       effects:[{damage:{scale:2.5,stat:"atk",type:"true"}}],                                                                             tags:["true","single","heavy"] },
  { id:"b_earthquake",  name:"Địa Chấn",            description:"120% Công lên toàn địch + giảm 20% Giáp 2 lượt.",      cooldown:5, targeting:"all-enemies", effects:[{damage:{scale:1.2,stat:"atk",type:"physical"}},{status:{kind:"defDown",value:20,turns:2,name:"Nứt Giáp",target:"all-enemies"}}], tags:["physical","aoe","debuff"] },
  { id:"b_soul_drain",  name:"Hút Hồn",             description:"160% Phép + hồi 30% sát thương gây ra.",               cooldown:4, targeting:"enemy",       effects:[{damage:{scale:1.6,stat:"mag",type:"magic"}}],                                                                            tags:["magic","single","lifesteal"] },
  { id:"b_void_rift",   name:"Vết Nứt Hư Không",   description:"80% Công chuẩn lên toàn địch + choáng ngẫu nhiên.",    cooldown:5, targeting:"all-enemies", effects:[{damage:{scale:0.8,stat:"atk",type:"true"}},{status:{kind:"stun",value:1,turns:1,name:"Chấn Động"}}],                    tags:["true","aoe","stun"] },

  // ── Multi-hit ──
  { id:"b_barrage",     name:"Hỏa Lực Liên Hoàn",  description:"4 đòn liên tiếp mỗi đòn 50% Công.",                    cooldown:4, targeting:"enemy",       effects:[{damage:{scale:0.5,stat:"atk",type:"physical",hits:4}}],                                                                  tags:["physical","multi","single"] },
  { id:"b_storm_slash", name:"Kiếm Bão Tố",         description:"3 đòn phép mỗi đòn 55% Phép.",                         cooldown:3, targeting:"enemy",       effects:[{damage:{scale:0.55,stat:"mag",type:"magic",hits:3}}],                                                                    tags:["magic","multi","single"] },
]

// ── Passive pool ──────────────────────────────────────────────
const BOSS_PASSIVE_POOL: BossPassiveDef[] = [
  { id:"p_wrath",       name:"Cuồng Nộ Bất Tử",     description:"Công tăng 20% khi Máu dưới 50%.",                signatureId:"boss_rage" },
  { id:"p_regen",       name:"Hồi Sinh Bóng Tối",   description:"Hồi 3% Máu tối đa mỗi lượt.",                    signatureId:"boss_regen" },
  { id:"p_armor",       name:"Vảy Thép",             description:"Giáp tăng thêm 30%.",                            modifier:{def:0.30} },
  { id:"p_swift",       name:"Tốc Biến",             description:"Tốc độ tăng 25%.",                               modifier:{spd:0.25} },
  { id:"p_thorns",      name:"Gai Độc",              description:"Phản 15% sát thương nhận về.",                   signatureId:"boss_thorns" },
  { id:"p_crit",        name:"Mắt Thần",             description:"Tỉ lệ chí mạng +20%, ST chí mạng +50%.",         modifier:{crit:20,critDmg:50} },
  { id:"p_lifesteal",   name:"Hút Máu",              description:"Hút 20% sát thương gây ra.",                     modifier:{lifesteal:20} },
  { id:"p_aoe_mastery", name:"Bá Chủ Vùng Rộng",    description:"Sát thương diện rộng tăng 30%.",                 signatureId:"boss_aoe_bonus" },
  { id:"p_undying",     name:"Bất Tử Lần 1",        description:"Lần đầu Máu về 0: sống sót với 1 Máu.",          signatureId:"boss_undying" },
  { id:"p_enrage_low",  name:"Phẫn Nộ Cuối Cùng",   description:"Dưới 30% Máu: hành động 2 lần/lượt.",            signatureId:"boss_double_turn" },
  { id:"p_magic_armor", name:"Kháng Phép",           description:"Kháng phép tăng 40%.",                           modifier:{res:0.40} },
  { id:"p_berserker",   name:"Chiến Binh Điên",      description:"Mỗi lượt Công tăng thêm 5% (tối đa 50%).",       signatureId:"boss_scaling" },
  { id:"p_execute",     name:"Hành Quyết",           description:"Sát thương tăng 50% lên mục tiêu dưới 25% Máu.", signatureId:"boss_execute_bonus" },
  { id:"p_phase_shift", name:"Chuyển Dịch Giai Đoạn", description:"Mỗi lần chuyển giai đoạn: hồi 15% Máu tối đa.", signatureId:"boss_phase_heal" },
  { id:"p_immunity",    name:"Miễn Dịch",            description:"Miễn nhiễm choáng và làm chậm.",                 signatureId:"boss_cc_immune" },
]

// ─────────────────────────────────────────────────────────────
// GENERATED BOSS TYPE
// ─────────────────────────────────────────────────────────────
interface BossPhase {
  phaseNumber: number
  hpThreshold: number
  description: string
  auraColor: string
}

interface GeneratedBoss {
  name: string
  title: string
  lore: string
  element: string
  rarity: "Normal" | "Elite" | "Legendary" | "Mythic"
  floor: number
  baseStats: { hp: number; atk: number; def: number; spd: number; critRate: number; critDmg: number }
  phases: BossPhase[]
  skillIds: string[]         // ids from BOSS_SKILL_POOL
  passiveIds: string[]       // ids from BOSS_PASSIVE_POOL
  spawnSize: 1 | 2
  lore_skills: string        // how AI themed the skill set
}

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────
const FLOOR_MULT = (f: number) => 1 + (f - 1) * 0.18
const ENERGY_MAX = 100

const STATUS_META: Record<string, { color: string; icon: React.FC<{ className?: string }>; label: string }> = {
  stun:    { color:"text-[#e2b154]", icon:Zap,       label:"Choáng" },
  blind:   { color:"text-[#7ab6e8]", icon:EyeOff,    label:"Mù" },
  poison:  { color:"text-[#6ec89a]", icon:Bug,       label:"Độc" },
  burn:    { color:"text-[#e8a87c]", icon:Flame,     label:"Cháy" },
  freeze:  { color:"text-[#7ab6e8]", icon:Snowflake, label:"Băng" },
  bleed:   { color:"text-[#e05d4e]", icon:Droplets,  label:"Chảy Máu" },
  curse:   { color:"text-[#e05d4e]", icon:Skull,     label:"Nguyền" },
  defDown: { color:"text-[#e05d4e]", icon:Shield,    label:"Giảm Giáp" },
  atkDown: { color:"text-[#e8a87c]", icon:Sword,     label:"Giảm Công" },
  spdDown: { color:"text-[#7ab6e8]", icon:Snowflake, label:"Chậm" },
  atkUp:   { color:"text-[#e8a87c]", icon:Sword,     label:"Tăng Công" },
  defUp:   { color:"text-[#7ab6e8]", icon:Shield,    label:"Tăng Giáp" },
  spdUp:   { color:"text-[#6ec89a]", icon:Zap,       label:"Tăng Tốc" },
  regen:   { color:"text-[#6ec89a]", icon:Heart,     label:"Hồi Máu" },
  shield:  { color:"text-[#7ab6e8]", icon:Shield,    label:"Khiên" },
}

const BOSS_RARITY_STYLE: Record<string, { badge: string; text: string }> = {
  Normal:    { badge:"bg-[#f2ebd8]/12 text-[#d7cfc0] border-[#f2ebd8]/30", text:"text-[#f2ebd8]" },
  Elite:     { badge:"bg-[#7ab6e8]/18 text-[#9fd0f5] border-[#7ab6e8]/45", text:"text-[#7ab6e8]" },
  Legendary: { badge:"bg-[#e2b154]/18 text-[#f8de7e] border-[#e2b154]/45", text:"text-[#e2b154]" },
  Mythic:    { badge:"bg-[#e05d4e]/20 text-[#f29f95] border-[#e05d4e]/45", text:"text-[#e05d4e]" },
}

const BOSS_RARITY_LABEL: Record<string, string> = {
  Normal: "Thường",
  Elite: "Tinh Anh",
  Legendary: "Huyền Thoại",
  Mythic: "Thần Thoại",
}

const BOSS_ELEMENT_LABEL: Record<string, string> = {
  fire: "Lửa",
  ice: "Băng",
  lightning: "Sấm",
  shadow: "Bóng Tối",
  poison: "Độc",
  holy: "Thánh Quang",
  chaos: "Hỗn Mang",
}

const BOSS_SKILL_TAG_LABEL: Record<string, string> = {
  physical: "Vật lý",
  magic: "Phép thuật",
  true: "Sát thương chuẩn",
  single: "1 mục tiêu",
  aoe: "Toàn địch",
  debuff: "Làm yếu",
  buff: "Tăng cường",
  self: "Bản thân",
  tank: "Phòng thủ",
  stun: "Choáng",
  dot: "ST theo lượt",
  fire: "Lửa",
  poison: "Độc",
  heavy: "Uy lực",
  lifesteal: "Hút máu",
  multi: "Liên hoàn",
}

const ELEMENT_EMOJI: Record<string, string> = {
  fire:"🔥", ice:"❄️", lightning:"⚡", shadow:"🌑", poison:"☠️", holy:"✨", chaos:"🌀",
}

const ROLE_ICON: Record<string, React.FC<{ className?: string }>> = {
  warrior:Sword, assassin:Zap, mage:Sparkles, marksman:Crosshair, tank:Shield, support:Heart,
}

const LOG_COLOR: Record<string, string> = {
  damage:"text-[#f29f95]", heal:"text-[#6ec89a]", status:"text-[#e8a87c]",
  info:"text-[#7ab6e8]", system:"text-[#e2b154]", victory:"text-[#f8de7e]", defeat:"text-[#e05d4e]",
}

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────
const ruid = () => Math.random().toString(36).slice(2, 9)

function emptyStats(): Stats {
  return { hp:0,atk:0,mag:0,def:0,res:0,spd:0,crit:0,critDmg:0,acc:0,eva:0,lifesteal:0 }
}
function addStats(a: Stats, b: Partial<Stats>): Stats {
  const out = { ...a }
  for (const k in b) { const key=k as keyof Stats; out[key]=(out[key]||0)+(b[key]||0) }
  return out
}
function multiplyStatsByPct(base: Stats, pct: Partial<Stats>): Stats {
  const out = { ...base }
  for (const k in pct) {
    const key=k as keyof Stats; const mult=pct[key]||0
    if (["crit","critDmg","acc","eva","lifesteal"].includes(key)) out[key]=(out[key]||0)+mult
    else out[key]=Math.round((out[key]||0)*(1+mult))
  }
  return out
}

function buildPlayerUnit(
  owned: OwnedHero,
  playerBonuses: Partial<Stats> = {},
  progression?: HeroProgressionContext,
  inventory?: import("@/lib/game/types").InventoryItem[],
): BattleUnit {
  const tpl = HEROES_BY_ID[owned.templateId]
  if (!tpl) throw new Error("Unknown template")
  const seal = resolveHeroProgressionSeal(owned, tpl.rarity, progression)
  let stats = computeHeroStats(owned, tpl, inventory, progression)
  stats = addStats(stats, playerBonuses)
  const itemPassives: ItemPassive[] = []
  for (const slot of ["weapon", "armor", "trinket"] as const) {
    const itemId = owned.equipment[slot]; if (!itemId) continue
    const item = ITEMS_BY_ID[itemId]; if (item?.passive) itemPassives.push(item.passive)
  }
  const hpMax = stats.hp
  return {
    uid: ruid(), side: "player", templateId: tpl.id, name: tpl.name,
    rarity: tpl.rarity, effectiveRarity: seal.effectiveRarity, sealTiers: seal.sealTiers,
    range: tpl.range, role: tpl.role, origins: tpl.origins,
    level: owned.level, hp: hpMax, hpMax, energy: 0, energyMax: ENERGY_MAX, stats,
    row: tpl.range === "melee" ? "front" : "back",
    skills: tpl.skills.map((sid, i) => {
      const lvl = owned.skillLevels[i]
      const evoId = SKILL_EVOLUTION_MAP[sid]
      const useId = lvl >= 5 && evoId ? evoId : sid
      return SKILLS[useId] ?? SKILLS[sid]
    }),
    skillLevels: [...owned.skillLevels] as [number, number, number],
    passiveId: tpl.passive, orderInnateId: tpl.orderInnate?.id, slotIndex: 0,
    blessingPactId: owned.blessingPactId,
    cooldowns: [0, 0, 0], statuses: [],
    build: tpl.build, synergyText: [], itemPassives,
    equipment: { ...owned.equipment },
  }
}

function buildBossUnit(boss: GeneratedBoss): BattleUnit {
  const skillDefs = boss.skillIds.map(id=>BOSS_SKILL_POOL.find(s=>s.id===id)).filter(Boolean) as BossSkillDef[]
  while (skillDefs.length < 3) skillDefs.push(BOSS_SKILL_POOL[0])
  const skills3 = skillDefs.slice(0,3).map(def=>({
    id:def.id, name:def.name, description:def.description,
    cooldown:def.cooldown, targeting:def.targeting,
    effects:def.effects, tier:1 as const,
  })) as [Skill,Skill,Skill]

  // Apply passive modifiers
  let stats: Stats = {
    hp:boss.baseStats.hp, atk:boss.baseStats.atk, mag:Math.floor(boss.baseStats.atk*0.85),
    def:boss.baseStats.def, res:Math.floor(boss.baseStats.def*0.7),
    spd:boss.baseStats.spd, crit:Math.round(boss.baseStats.critRate*100),
    critDmg:Math.round(boss.baseStats.critDmg*100),
    acc:100, eva:5, lifesteal:0,
  }
  for (const pid of boss.passiveIds) {
    const p=BOSS_PASSIVE_POOL.find(x=>x.id===pid)
    if (p?.modifier) stats=multiplyStatsByPct(stats,p.modifier)
  }

  return {
    uid:"boss-"+ruid(), side:"enemy", templateId:"boss", name:boss.name,
    rarity:"mythic" as any, range:"melee", role:"warrior", origins:[],
    level:boss.floor, hp:stats.hp, hpMax:stats.hp, energy:0, energyMax:ENERGY_MAX, stats,
    row: "front" as BattleRow,
    skills:skills3, skillLevels:[1,1,1], passiveId:"",
    cooldowns:[0,0,0], statuses:[],
    build:"bruiser", synergyText:[], itemPassives:[],
    equipment: {}, slotIndex: 0, isBoss: true,
  }
}

// ─────────────────────────────────────────────────────────────
// AI GENERATOR
// ─────────────────────────────────────────────────────────────
function pickRandom<T>(arr: T[], n: number): T[] {
  const shuffled=[...arr].sort(()=>Math.random()-0.5)
  return shuffled.slice(0,n)
}

// Weight skills by floor/element/rarity — called locally, no AI needed for skill selection
function pickBossSkills(floor: number, element: string, rarity: string): string[] {
  // Skill counts by rarity
  const count = rarity==="Mythic"?4:rarity==="Legendary"?4:rarity==="Elite"?3:3

  // Basic attack (always 1)
  const basicPool = element==="fire"||element==="lightning"||element==="holy"
    ? BOSS_SKILL_POOL.filter(s=>s.tags.includes("magic")&&s.tags.includes("single"))
    : BOSS_SKILL_POOL.filter(s=>s.tags.includes("physical")&&s.tags.includes("single"))
  const basic = pickRandom(basicPool,1)

  // AoE (always 1)
  const aoePool = floor>=5
    ? BOSS_SKILL_POOL.filter(s=>s.tags.includes("aoe"))
    : BOSS_SKILL_POOL.filter(s=>s.tags.includes("aoe")&&!s.tags.includes("heavy"))
  const aoe = pickRandom(aoePool.filter(s=>!basic.find(b=>b.id===s.id)),1)

  // Special / heavy (1 for all, 2 for Legendary+)
  const specialPool = BOSS_SKILL_POOL.filter(s=>
    !basic.find(b=>b.id===s.id)&&!aoe.find(a=>a.id===s.id)&&
    (s.tags.includes("heavy")||s.tags.includes("debuff")||s.tags.includes("dot")||s.tags.includes("stun"))
  )
  const specialCount = (rarity==="Mythic"||rarity==="Legendary") ? 2 : 1
  const special = pickRandom(specialPool, specialCount)

  return [...basic,...aoe,...special].slice(0,count).map(s=>s.id)
}

function pickBossPassives(floor: number, rarity: string, skillIds: string[]): string[] {
  const count = rarity==="Mythic"?3:rarity==="Legendary"?2:rarity==="Elite"?2:1

  // Thematic picks based on skills
  const hasAoe    = skillIds.some(id=>BOSS_SKILL_POOL.find(s=>s.id===id)?.tags.includes("aoe"))
  const hasDot    = skillIds.some(id=>BOSS_SKILL_POOL.find(s=>s.id===id)?.tags.includes("dot"))
  const hasMagic  = skillIds.some(id=>BOSS_SKILL_POOL.find(s=>s.id===id)?.tags.includes("magic"))
  const hasHeavy  = skillIds.some(id=>BOSS_SKILL_POOL.find(s=>s.id===id)?.tags.includes("heavy"))

  const preferred: string[] = []
  if (hasAoe)   preferred.push("p_aoe_mastery")
  if (hasDot)   preferred.push("p_regen")
  if (hasMagic) preferred.push("p_magic_armor","p_crit")
  if (hasHeavy) preferred.push("p_execute","p_wrath")
  if (floor>=30) preferred.push("p_undying")
  if (floor>=20) preferred.push("p_phase_shift")
  if (floor>=15) preferred.push("p_berserker","p_enrage_low")

  const pool = BOSS_PASSIVE_POOL.filter(p=>
    preferred.includes(p.id)||Math.random()<0.4
  )
  return pickRandom(pool.length>=count?pool:BOSS_PASSIVE_POOL,count).map(p=>p.id)
}

async function generateBoss(floor: number): Promise<GeneratedBoss> {
  const rarity = floor>=50?"Mythic":floor>=30?"Legendary":floor>=15?"Elite":"Normal"
  const hp  = Math.floor((8000+floor*600)*FLOOR_MULT(floor))
  const atk = Math.floor((280+floor*18)*FLOOR_MULT(floor))
  const def = Math.floor((80+floor*6)*FLOOR_MULT(floor))
  const elements = ["fire","ice","lightning","shadow","poison","holy","chaos"]

  // Pick skills/passives locally (deterministic, no AI needed)
  const element = elements[Math.floor(Math.random()*elements.length)]
  const skillIds   = pickBossSkills(floor,element,rarity)
  const passiveIds = pickBossPassives(floor,rarity,skillIds)

  // Only call AI for name/lore/flavour (fast, small response)
  const skillNames  = skillIds.map(id=>BOSS_SKILL_POOL.find(s=>s.id===id)?.name).filter(Boolean).join(", ")
  const passiveNames= passiveIds.map(id=>BOSS_PASSIVE_POOL.find(p=>p.id===id)?.name).filter(Boolean).join(", ")

  const prompt=`You are a game designer. Create a raid boss for floor ${floor} of a dark fantasy tower.
Element: "${element}", Rarity: "${rarity}".
The boss has these skills: ${skillNames}.
Passives: ${passiveNames}.

Return ONLY valid JSON (no markdown):
{
  "name": "Boss name (Vietnamese or dark fantasy)",
  "title": "Short menacing subtitle",
  "lore": "1-2 sentence dark lore in Vietnamese matching the element and skills",
  "lore_skills": "1 sentence describing the combat style based on skills (Vietnamese)"
}`

  const baseStats = { hp, atk, def, spd:70+floor, critRate:Math.min(0.4,0.1+floor*0.003), critDmg:Math.min(4,1.8+floor*0.02) }
  const phases: BossPhase[] = [
    { phaseNumber:1, hpThreshold:1.0, description:"Thức tỉnh...", auraColor:"#e05d4e" },
    ...(floor>=10?[{ phaseNumber:2, hpThreshold:0.6, description:"Điên cuồng khi còn 60% Máu!", auraColor:"#e2b154" }]:[]),
    ...(floor>=25?[{ phaseNumber:3, hpThreshold:0.3, description:"Hình dạng hủy diệt cuối cùng!", auraColor:"#e8a87c" }]:[]),
  ]

  const ELEMENT_FLAVOUR: Record<string, { names: string[]; titles: string[]; lore: string; style: string }> = {
    fire: {
      names: ["Hỏa Ngục Ma Vương Ignis", "Viêm Long Bá Chủ Pyros", "Lãnh Chúa Tro Tàn Vulcan", "Xích Hỏa Quỷ Thần Cinder"],
      titles: ["Chúa Tể Dung Nham Tầng " + floor, "Kẻ Thiêu Rụi Thành Aetheria", "Ngọn Lửa Bất Diệt"],
      lore: "Sinh ra từ lõi núi lửa vực thẳm, mỗi hơi thở của nó biến sắt thép thành tro bụi.",
      style: `Kết hợp ${skillNames} để thiêu đốt toàn đội và dồn sát thương cực đại.`,
    },
    ice: {
      names: ["Băng Đế Vĩnh Cửu Boreas", "Sương Mù Cổ Thần Glacius", "Nữ Hoàng Tuyết Lạnh Freya", "Hàn Băng Cự Thú Kryon"],
      titles: ["Kẻ Đóng Băng Thời Gian · Tầng " + floor, "Chủ Nhân Tuyết Vực Vô Tận", "Ác Mộng Mùa Đông"],
      lore: "Ngủ yên dưới lớp băng ngàn năm, nó thức tỉnh để nhấn chìm thế giới trong giá rét.",
      style: `Tận dụng ${skillNames} làm chậm nhịp đánh và bóp nghẹt hàng trước.`,
    },
    lightning: {
      names: ["Lôi Đế Thiên Phạt Raijin", "Cuồng Phong Lôi Thú Voltar", "Thần Sấm Hủy Diệt Tempest", "Thiên Lôi Phán Quan Zeph"],
      titles: ["Búa Sét Trên Đỉnh Tháp · Tầng " + floor, "Lưỡi Dao Ánh Chớp", "Cơn Thịnh Nộ Bầu Trời"],
      lore: "Tụ hội tinh hoa sấm sét tầng cao, tốc độ ra đòn nhanh hơn cả ánh chớp.",
      style: `Liên hoàn ${skillNames} áp đảo tốc độ và xuyên phá tuyến sau.`,
    },
    shadow: {
      names: ["Tử Thần Bóng Tối Erebus", "Vua Vực Thẳm Malakor", "Bóng Ma Hư Vô Nyxar", "Quỷ Vương Đêm Trường Moros"],
      titles: ["Kẻ Canh Giữ Bóng Đêm · Tầng " + floor, "Linh Hồn Đọa Đày", "Chúa Tể Màn Đêm"],
      lore: "Hình thành từ nỗi sợ hãi nguyên sơ, nó ẩn mình trong bóng tối để tung đòn kết liễu.",
      style: `Triển khai ${skillNames} làm suy yếu giáp địch trước khi hành quyết.`,
    },
    poison: {
      names: ["Độc Xà Cổ Đế Vespera", "Chúa Tể Đầm Lầy Miasma", "Thợ Săn Dịch Bệnh Nox", "Ma Thụ Huyết Độc Sylvan"],
      titles: ["Hơi Thở Chết Chóc · Tầng " + floor, "Nguồn Cơn Dịch Hạch", "Kẻ Đầu Độc Thánh Địa"],
      lore: "Mọi giọt máu và hơi sương quanh nó đều mang kịch độc ăn mòn sinh lực.",
      style: `Dùng ${skillNames} phủ độc diện rộng và bào mòn đội hình theo từng hiệp.`,
    },
    holy: {
      names: ["Thiên Sứ Sa Ngã Seraphiel", "Phán Quan Ánh Sáng Aureon", "Kỵ Sĩ Thánh Đế Solaris", "Vệ Thần Hoàng Kim Aegis"],
      titles: ["Ánh Sáng Phán Xét · Tầng " + floor, "Ngọn Giáo Thánh Điện", "Ý Chí Bất Khuất"],
      lore: "Từng là hộ vệ thánh điện tối cao, nay thử thách mọi anh hùng bằng ánh sáng phán quyết.",
      style: `Vận dụng ${skillNames} vừa phòng thủ kiên cố vừa trừng phạt kẻ xâm nhập.`,
    },
    chaos: {
      names: ["Hỗn Mang Nguyên Thần Azath", "Quái Thú Tinh Vân Khaos", "Kẻ Xé Rách Không Gian Rift", "Đế Vương Dị Giới Voidrex"],
      titles: ["Thực Thể Ngoài Vũ Trụ · Tầng " + floor, "Cơn Bão Hư Không", "Kẻ Hủy Diệt Thực Tại"],
      lore: "Vượt qua ranh giới không gian và thời gian, sức mạnh hỗn mang của nó không thể đoán trước.",
      style: `Xoay tua ${skillNames} gây sát thương chuẩn bất ngờ và đảo lộn cục diện.`,
    },
  }
  const pool = ELEMENT_FLAVOUR[element] ?? ELEMENT_FLAVOUR.shadow
  const name = pool.names[(floor + skillIds.length) % pool.names.length]
  const title = pool.titles[floor % pool.titles.length]

  return {
    name,
    title,
    lore: pool.lore,
    lore_skills: pool.style,
    element,
    rarity: rarity as GeneratedBoss["rarity"],
    floor,
    baseStats,
    phases,
    skillIds,
    passiveIds,
    spawnSize: floor >= 20 ? 2 : 1,
  }
}

// ─────────────────────────────────────────────────────────────
// COMBAT ENGINE TICK
// ─────────────────────────────────────────────────────────────
function computeTurnOrder(units: BattleUnit[]): string[] {
  return units.filter(u=>u.hp>0).sort((a,b)=>{
    const sa=a.stats.spd,sb=b.stats.spd
    if (sb===sa) return a.side==="player"?-1:1
    return sb-sa
  }).map(u=>u.uid)
}

// Boss passive signatures handled in tick
function applyBossPassiveSignatures(
  boss: GeneratedBoss, bossUnit: BattleUnit,
  cs: CombatState, prevHp: number,
) {
  const playerUnits = cs.units.filter(u=>u.side==="player"&&u.hp>0)

  for (const pid of boss.passiveIds) {
    const p=BOSS_PASSIVE_POOL.find(x=>x.id===pid)
    if (!p?.signatureId) continue
    switch (p.signatureId) {

      // ── boss_rage: ATK +20% khi HP < 50% ──────────────────────
      case "boss_rage": {
        if (bossUnit.hp/bossUnit.hpMax<0.5 && !bossUnit.statuses.some(s=>s.kind==="atkUp"&&s.name==="Cuồng Nộ Thụ Động")) {
          bossUnit.statuses.push({id:ruid(),kind:"atkUp",value:20,turns:9999,name:"Cuồng Nộ Thụ Động"})
          cs.log.push({id:ruid(),text:`🔥 ${bossUnit.name} kích hoạt Cuồng Nộ — Công tăng 20%!`,kind:"status"})
        }
        break
      }

      // ── boss_regen: hồi 3% MaxHP mỗi lượt ────────────────────
      case "boss_regen": {
        if (bossUnit.hp>0&&!bossUnit.statuses.some(s=>s.name==="Hồi Sinh Tối Thượng")) {
          bossUnit.statuses.push({id:ruid(),kind:"regen",value:0.03,turns:9999,name:"Hồi Sinh Tối Thượng"})
        }
        break
      }

      // ── boss_thorns: phản 15% sát thương nhận về ─────────────
      // Được xử lý: mỗi lượt kiểm tra nếu boss bị đánh (HP giảm), phản tổng 15% lên kẻ tấn công cuối
      case "boss_thorns": {
        if (bossUnit.hp>0 && prevHp>bossUnit.hp) {
          const dmgTaken = prevHp - bossUnit.hp
          const reflected = Math.max(1, Math.round(dmgTaken*0.15))
          // Phản lên hero có HP cao nhất (proxy cho "kẻ vừa tấn công")
          const target = playerUnits.reduce((a,b)=>a.hp>b.hp?a:b, playerUnits[0])
          if (target) {
            target.hp = Math.max(0, target.hp - reflected)
            ;(target as any).__lastDamagedByUid = bossUnit.uid
            cs.log.push({id:ruid(),text:`🌵 ${bossUnit.name} Gai Độc phản ${reflected.toLocaleString()} sát thương lên ${target.name}!`,kind:"damage"})
            if (target.hp <= 0) {
              resolveLethalProtection(cs, target, bossUnit)
            }
          }
        }
        break
      }

      // ── boss_phase_heal: hồi 15% MaxHP khi chuyển phase ──────
      case "boss_phase_heal": {
        const ratio=bossUnit.hp/bossUnit.hpMax
        const prev=prevHp/bossUnit.hpMax
        for (const ph of boss.phases) {
          if (prev>ph.hpThreshold&&ratio<=ph.hpThreshold&&ph.phaseNumber>1) {
            const heal=Math.floor(bossUnit.hpMax*0.15)
            bossUnit.hp=Math.min(bossUnit.hpMax,bossUnit.hp+heal)
            cs.log.push({id:ruid(),text:`💉 ${bossUnit.name} CHUYỂN DẠNG — hồi ${heal.toLocaleString()} Máu!`,kind:"heal"})
          }
        }
        break
      }

      // ── boss_scaling: ATK tăng 5%/lượt (max 50%) ─────────────
      case "boss_scaling": {
        if (!bossUnit.statuses.some(s=>s.name==="__bscaling")) {
          bossUnit.statuses.push({id:ruid(),kind:"atkUp",value:1,turns:9999,name:"__bscaling"})
        } else {
          const stack=bossUnit.statuses.find(s=>s.name==="__bscaling")!
          if (stack.value<10) { // max 10 stacks = 50% ATK
            stack.value++
            bossUnit.stats.atk=Math.round(bossUnit.stats.atk*1.05)
            cs.log.push({id:ruid(),text:`📈 ${bossUnit.name} Chiến Binh Điên: Công tích lũy ×${stack.value} (+${stack.value*5}%)`,kind:"status"})
          }
        }
        break
      }

      // ── boss_undying: lần đầu HP về 0 → sống sót 1 HP ────────
      case "boss_undying": {
        if (bossUnit.hp<=0 && !bossUnit.statuses.some(s=>s.name==="__undying_used")) {
          bossUnit.hp = 1
          bossUnit.statuses.push({id:ruid(),kind:"atkUp",value:0,turns:9999,name:"__undying_used"}) // flag dùng rồi
          cs.log.push({id:ruid(),text:`💀 ${bossUnit.name} BẤT TỬ! Sống sót với 1 Máu — Nội tại Bất Tử kích hoạt!`,kind:"system"})
        }
        break
      }

      // ── boss_double_turn: hành động 2 lần/lượt khi <30% HP ───
      case "boss_double_turn": {
        if (
          bossUnit.hp/bossUnit.hpMax < 0.3 &&
          !bossUnit.statuses.some(s=>s.name==="__dturn_active")
        ) {
          bossUnit.statuses.push({id:ruid(),kind:"spdUp",value:100,turns:9999,name:"__dturn_active"})
          bossUnit.stats.spd = Math.round(bossUnit.stats.spd * 2)
          cs.log.push({id:ruid(),text:`⚡ ${bossUnit.name} PHẪN NỘ CUỐI CÙNG — Tốc độ ×2, hành động 2 lần/lượt!`,kind:"system"})
        }
        break
      }

      // ── boss_aoe_bonus: sát thương AoE +30% ──────────────────
      // Được đánh dấu bằng status ẩn để rollDamage biết (xử lý qua stat atk/mag tăng 30% lên boss)
      case "boss_aoe_bonus": {
        if (!bossUnit.statuses.some(s=>s.name==="__aoe_bonus")) {
          bossUnit.statuses.push({id:ruid(),kind:"atkUp",value:30,turns:9999,name:"__aoe_bonus"})
          // Tăng thực tế atk + mag 30% để AoE mạnh hơn
          bossUnit.stats.atk = Math.round(bossUnit.stats.atk * 1.30)
          bossUnit.stats.mag = Math.round((bossUnit.stats.mag??0) * 1.30)
          cs.log.push({id:ruid(),text:`🌊 ${bossUnit.name} Bá Chủ Vùng Rộng — Công & Phép tăng 30%!`,kind:"status"})
        }
        break
      }

      // ── boss_execute_bonus: +50% sát thương lên mục tiêu <25% HP ──
      // Implement bằng cách boost ATK khi kẻ địch HP thấp — áp mỗi lượt qua status ẩn
      case "boss_execute_bonus": {
        const hasLowHpTarget = playerUnits.some(u=>u.hp/u.hpMax<0.25)
        const exStatus = bossUnit.statuses.find(s=>s.name==="__exec_bonus")
        if (hasLowHpTarget && !exStatus) {
          bossUnit.statuses.push({id:ruid(),kind:"atkUp",value:50,turns:2,name:"__exec_bonus"})
          bossUnit.stats.atk = Math.round(bossUnit.stats.atk * 1.50)
          cs.log.push({id:ruid(),text:`☠️ ${bossUnit.name} Hành Quyết — mục tiêu máu thấp! Công +50% trong 2 lượt!`,kind:"status"})
        } else if (!hasLowHpTarget && exStatus) {
          // Reset khi không còn mục tiêu máu thấp
          bossUnit.stats.atk = Math.round(bossUnit.stats.atk / 1.50)
          bossUnit.statuses = bossUnit.statuses.filter(s=>s.name!=="__exec_bonus")
        }
        break
      }

      // ── boss_cc_immune: miễn choáng và chậm ─────────────────
      case "boss_cc_immune": {
        // Xóa stun/spdDown mỗi lượt nếu boss có passive này
        const ccKinds = ["stun","spdDown","freeze"]
        const removed = bossUnit.statuses.filter(s=>ccKinds.includes(s.kind))
        if (removed.length>0) {
          bossUnit.statuses = bossUnit.statuses.filter(s=>!ccKinds.includes(s.kind))
          cs.log.push({id:ruid(),text:`🛡️ ${bossUnit.name} Miễn Dịch — loại bỏ ${removed.map(s=>s.name).join(", ")}!`,kind:"status"})
        }
        break
      }
    }
  }
}

function runOneTick(cs: CombatState, boss: GeneratedBoss): {
  newState: CombatState; outcome:"continue"|"win"|"lose"
} {
  if (cs.order.length===0) {
    return { newState:{...cs,order:computeTurnOrder(cs.units)}, outcome:"continue" }
  }

  const activeUid=cs.order[cs.activeUnitIndex%cs.order.length]
  const actor=cs.units.find(u=>u.uid===activeUid)

  if (!actor||actor.hp<=0) {
    const newOrder=computeTurnOrder(cs.units)
    return { newState:{...cs,order:newOrder,activeUnitIndex:0}, outcome:"continue" }
  }

  const prevBossHp = cs.units.find(u=>u.side==="enemy")?.hp ?? 0
  // onTurnStart blessing/pact hooks fire cleanly; clear __inExtraTurn right after
  onUnitTurnStart(actor, cs)
  ;(actor as any).__inExtraTurn = false

  if (actor.hp > 0) {
    // FIX: Stun — tick manually (same as advanceCombatTurn).
    const stunned=actor.statuses.some(s=>s.kind==="stun")
    if (stunned) {
      cs.log.push({id:ruid(),text:`💫 ${actor.name} bị choáng, mất lượt!`,kind:"status"})
      actor.statuses = actor.statuses
        .map(s => s.kind === "stun" ? { ...s, turns: s.turns - 1 } : s)
        .filter(s => s.turns > 0)
      const prevCds = [...actor.cooldowns] as [number, number, number]
      actor.cooldowns = actor.cooldowns.map(cd => Math.max(0, cd - 1)) as [number, number, number]
      syncCooldownTransitions(cs, actor, prevCds)
    } else {
      const action = aiChooseAction(cs, actor)
      if (action.kind === "skill") {
        performSkill(cs, actor, action.skillIndex, action.targetUid)
      } else if (action.kind === "rowChange") {
        performAIRowChange(cs, actor)
      } else {
        const target = cs.units.find(u => u.uid === action.targetUid && u.hp > 0)
        if (target) performBasicAttack(cs, actor, target)
      }
    }
  }

  // Apply boss passives — include hp<=0 so boss_undying can revive boss BEFORE death sync & outcome check
  const bossUnit=cs.units.find(u=>u.side==="enemy")
  if (bossUnit) {
    applyBossPassiveSignatures(boss,bossUnit,cs,prevBossHp)

    // Phase transition log (only if alive)
    if (bossUnit.hp>0) {
      const ratio=bossUnit.hp/bossUnit.hpMax
      const curPhase=boss.phases.filter(p=>ratio<=p.hpThreshold).pop()
      const prevPhase=boss.phases.filter(p=>prevBossHp/bossUnit.hpMax<=p.hpThreshold).pop()
      if (curPhase&&curPhase.phaseNumber!==(prevPhase?.phaseNumber??1)&&curPhase.phaseNumber>1) {
        cs.log.push({id:ruid(),text:`⚡ ${bossUnit.name} CHUYỂN DẠNG → Giai đoạn ${curPhase.phaseNumber}! ${curPhase.description}`,kind:"system"})
      }
    }
  }

  // Sync unit deaths (fires onDeath / onAllyDeath / onKill after boss_undying had a chance to save boss)
  syncUnitDeaths(cs, actor)

  // Check immediate win/lose before extra-turn or round transition
  {
    const playerAliveNow = cs.units.some(u => u.side === "player" && u.hp > 0)
    const bossAliveNow   = cs.units.some(u => u.side === "enemy" && u.hp > 0)
    if (!bossAliveNow)   return { newState: { ...cs, turn: cs.turn + 1 }, outcome: "win" }
    if (!playerAliveNow) return { newState: { ...cs, turn: cs.turn + 1 }, outcome: "lose" }
  }

  // Extra-turn check (b_divine_timing & p_demon_feast), capped at 2 extra turns per unit per round
  if (actor.hp > 0) {
    const pendingExtra = actor.statuses.find(s => s.name === "__pending_extra_turn")
    const extraRoundKey = `__extra_turns_r${cs.round}`
    const extraCount = (actor as any)[extraRoundKey] ?? 0
    if (pendingExtra && extraCount < 2) {
      actor.statuses = actor.statuses.filter(s => s.name !== "__pending_extra_turn")
      ;(actor as any)[extraRoundKey] = extraCount + 1
      processEndOfTurn(cs, actor)
      syncUnitDeaths(cs, actor)
      const pAlive = cs.units.some(u => u.side === "player" && u.hp > 0)
      const bAlive = cs.units.some(u => u.side === "enemy" && u.hp > 0)
      if (!bAlive) return { newState: { ...cs, turn: cs.turn + 1 }, outcome: "win" }
      if (!pAlive) return { newState: { ...cs, turn: cs.turn + 1 }, outcome: "lose" }
      if (actor.hp > 0) {
        ;(actor as any).__inExtraTurn = true
        return {
          newState: { ...cs, turn: cs.turn + 1 },
          outcome: "continue",
        }
      }
    }
  }

  // Advance turn index
  let nextIdx=cs.activeUnitIndex+1
  let newOrder=cs.order
  if (nextIdx>=cs.order.length) {
    // End of round — processEndOfTurn for all alive units
    for (const u of cs.units) {
      if (u.hp > 0) processEndOfTurn(cs, u)
    }
    cs.round++
    // Round-end hooks (Blessing/Pact + Light Memories + WarFire)
    for (const u of cs.units.filter(u2 => u2.hp > 0)) {
      _fireHook("onRoundEnd", cs, u)
    }
    syncUnitDeaths(cs)
    processLightMemories(cs)
    applyWarFire(cs)
    syncUnitDeaths(cs)

    newOrder=computeTurnOrder(cs.units)
    nextIdx=0
    cs.log.push({id:ruid(),text:`── Hiệp ${cs.round} ──`,kind:"system"})
  }
  const newCs:CombatState={...cs,order:newOrder,activeUnitIndex:nextIdx,turn:cs.turn+1}

  const playerAlive=newCs.units.some(u=>u.side==="player"&&u.hp>0)
  const bossAlive  =newCs.units.some(u=>u.side==="enemy"&&u.hp>0)
  if (!bossAlive)   return {newState:newCs,outcome:"win"}
  if (!playerAlive) return {newState:newCs,outcome:"lose"}
  return {newState:newCs,outcome:"continue"}
}

// ─────────────────────────────────────────────────────────────
// UI COMPONENTS
// ─────────────────────────────────────────────────────────────
function HpBar({ current,max,colorAuto=false,color="bg-green-500" }:
  { current:number;max:number;colorAuto?:boolean;color?:string }) {
  const pct=Math.max(0,(current/max)*100)
  const auto=pct>60?"bg-green-500":pct>30?"bg-yellow-500":"bg-red-500"
  return (
    <div className="w-full h-2 bg-secondary/40 rounded-full overflow-hidden">
      <div className={cn("h-full rounded-full transition-all duration-300",colorAuto?auto:color)} style={{width:`${pct}%`}}/>
    </div>
  )
}

function EnergyBar({ current,max }:{current:number;max:number}) {
  return (
    <div className="w-full h-1 bg-secondary/30 rounded-full overflow-hidden mt-0.5">
      <div className="h-full bg-blue-400 rounded-full transition-all duration-300" style={{width:`${(current/max)*100}%`}}/>
    </div>
  )
}

function StatusPip({ status }:{ status:{kind:string;turns:number;name:string} }) {
  const meta=STATUS_META[status.kind]; if(!meta) return null
  const Icon=meta.icon
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[10px] px-1 py-0.5 rounded border border-current/30 bg-current/10",meta.color)}>
      <Icon className="size-2.5"/>{meta.label}({status.turns})
    </span>
  )
}

function SkillBadge({ def,cd }:{def:BossSkillDef;cd:number}) {
  const typeIcon = def.tags.includes("aoe")?<Zap className="size-3"/>:
                   def.tags.includes("heavy")?<Star className="size-3"/>:
                   def.tags.includes("dot")?<Droplets className="size-3"/>:
                   def.tags.includes("debuff")?<EyeOff className="size-3"/>:
                   def.tags.includes("buff")?<Sparkles className="size-3"/>:
                   <Sword className="size-3"/>
  return (
    <div className="group relative">
      <div className={cn("inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded border",
        cd>0?"border-border/30 bg-background/30 text-muted-foreground":"border-border bg-card/60 text-foreground")}>
        {typeIcon}{def.name}{cd>0&&<span className="text-[#e05d4e] ml-0.5">({cd})</span>}
      </div>
      <div className="pointer-events-none absolute bottom-full left-0 mb-1 z-50 w-56 rounded-lg border border-border bg-popover p-2 text-[10px] shadow-xl opacity-0 group-hover:opacity-100 transition-opacity">
        <p className="font-bold mb-0.5">{def.name}</p>
        <p className="text-muted-foreground mb-1">{def.description}</p>
        <div className="flex flex-wrap gap-1">
          {def.tags.map(t=>(
            <span key={t} className="px-1 rounded bg-secondary/50 text-muted-foreground">
              {BOSS_SKILL_TAG_LABEL[t] ?? t}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function PassiveBadge({ def }:{def:BossPassiveDef}) {
  return (
    <div className="group relative inline-block">
      <span className="text-xs text-[#e8a87c] cursor-help">
        <span className="font-bold">✦ {def.name}</span>
        <span className="text-muted-foreground ml-1 hidden sm:inline">— {def.description}</span>
      </span>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────
// REWARD CALCULATION
// ─────────────────────────────────────────────────────────────
interface RaidReward {
  gold: number
  gems: number
  playerXp: number
  heroXp: number   // per hero
  bonusReason?: string  // speed/flawless bonus description
}

function calcRaidReward(boss: GeneratedBoss, turnCount: number, aliveHeroes: number, totalHeroes: number): RaidReward {
  const f = boss.floor
  const rarityMult = { Normal: 1, Elite: 2.2, Legendary: 5, Mythic: 12 }[boss.rarity] ?? 1

  // Base rewards scale with floor and rarity
  const baseGold   = Math.round((300 + f * 80)  * rarityMult)
  const baseGems   = Math.round((3   + f * 0.6) * rarityMult)
  const baseXp     = Math.round((200 + f * 60)  * rarityMult)
  const baseHeroXp = Math.round((150 + f * 40)  * rarityMult)

  // Speed bonus: under (floor * 3 + 20) turns
  const speedThreshold = f * 3 + 20
  const isSpeedKill = turnCount <= speedThreshold
  const speedMult = isSpeedKill ? 1.5 : 1

  // Flawless bonus: ALL heroes survived (không ai chết)
  const isFlawless = aliveHeroes >= totalHeroes && totalHeroes > 0
  const flawlessMult = isFlawless ? 1.3 : 1

  const totalMult = speedMult * flawlessMult

  const reasons: string[] = []
  if (isSpeedKill) reasons.push(`⚡ Tốc Chiến ×1.5 (≤${speedThreshold} lượt)`)
  if (isFlawless)  reasons.push(`🛡️ Không Thương Vong ×1.3 (cả đội sống sót)`)

  return {
    gold:    Math.round(baseGold   * totalMult),
    gems:    Math.round(baseGems   * totalMult),
    playerXp:Math.round(baseXp     * totalMult),
    heroXp:  Math.round(baseHeroXp * totalMult),
    bonusReason: reasons.length ? reasons.join("  ") : undefined,
  }
}

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────
export function RaidTab() {
  const heroes = useGameSelector(s => s.heroes)
  const inventory = useGameSelector(s => s.inventory)
  const team = useGameSelector(s => s.team)
  const playerStats = useGameSelector(s => s.playerStats)
  const highestStage = useGameSelector(s => s.highestStage)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)
  const raidBattlesUsed = useGameSelector(s => s.raidBattlesUsed ?? 0)
  const raidResetAtBattle = useGameSelector(s => s.raidResetAtBattle ?? 5)
  const battlesWon = useGameSelector(s => s.battlesWon)
  const { dispatch } = useGameActions()

  // ── Daily raid limit: 1 raid per day (5 combat battles) ──
  const RAIDS_PER_DAY = 1
  const canRaid = raidBattlesUsed < RAIDS_PER_DAY
  // Battles remaining until next reset
  const battlesUntilReset = Math.max(0, raidResetAtBattle - battlesWon)

  // ── Tầng tiến triển: highestFloor = tầng cao nhất đã mở khoá ──
  const [highestFloor,setHighestFloor] = useState(Math.max(1,highestStage))
  const [floor,setFloor]               = useState(Math.max(1,highestStage))
  const [boss,setBoss]                 = useState<GeneratedBoss|null>(null)
  const [isGenerating,setIsGenerating] = useState(false)
  const [selectedUids,setSelectedUids] = useState<string[]>([])

  const csRef    = useRef<CombatState|null>(null)
  const bossRef  = useRef<GeneratedBoss|null>(null)
  const runRef   = useRef(false)
  const logRef   = useRef<HTMLDivElement>(null)
  const floorRef = useRef(floor)
  floorRef.current = floor
  const prevRaidLogLenRef = useRef(0)
  const bossSkillBadgeTimerRef = useRef<ReturnType<typeof setTimeout>|null>(null)

  const { playSound } = useSound()
  const { startMusic } = useMusicPlayer()

  const [snap,setSnap]         = useState<CombatState|null>(null)
  const [isRunning,setIsRunning] = useState(false)
  const [result,setResult]     = useState<"win"|"lose"|null>(null)
  const [raidReward,setRaidReward] = useState<RaidReward|null>(null)
  const [turnCount,setTurnCount] = useState(0)
  const [bossAnim,setBossAnim]   = useState<"idle"|"hit"|"attack">("idle")
  const [activeBossSkillBadge,setActiveBossSkillBadge] = useState<string|null>(null)
  const prevBossHpRef = useRef<number|null>(null)
  const [logs,setLogs]         = useState<CombatLogEntry[]>([
    {id:"0",text:"Chọn tầng và nhấn Triệu Hồi Thủ Lĩnh để bắt đầu Đột Kích!"}
  ])

  useEffect(()=>{if(logRef.current)logRef.current.scrollTop=logRef.current.scrollHeight},[logs])

  useEffect(()=>{
    if(isRunning&&!result){
      startMusic("raid")
    }else{
      startMusic("tower")
    }
    return ()=>{ startMusic("tower") }
  },[isRunning,result,startMusic])

  useEffect(()=>{
    return ()=>{
      if(bossSkillBadgeTimerRef.current) clearTimeout(bossSkillBadgeTimerRef.current)
    }
  },[])

  useEffect(()=>{
    const bUnit = snap?.units.find(u=>u.side==="enemy")
    if(!bUnit){ prevBossHpRef.current=null; return }
    if(prevBossHpRef.current !== null && bUnit.hp < prevBossHpRef.current){
      setBossAnim("hit")
      const t = setTimeout(()=>setBossAnim("idle"), 360)
      prevBossHpRef.current = bUnit.hp
      return ()=>clearTimeout(t)
    }
    prevBossHpRef.current = bUnit.hp
  },[snap, turnCount])

  const syncSnap=useCallback(()=>{
    if(!csRef.current) return
    const cs=csRef.current
    // Shallow clone with units spread — no need for deep status/cooldown clone for display
    setSnap({
      ...cs,
      units:cs.units.map(u=>({...u})),
      log:cs.log,
    })
  },[])

  // ── Generate (có thể truyền targetFloor để generate tầng cụ thể) ──
  const handleGenerate=async(targetFloor?: number)=>{
    const f = targetFloor ?? floor
    setFloor(f)
    setIsGenerating(true)
    runRef.current=false; setIsRunning(false); setResult(null); setRaidReward(null); setTurnCount(0)
    setActiveBossSkillBadge(null); prevRaidLogLenRef.current=0
    csRef.current=null; bossRef.current=null; setSnap(null)
    setLogs([{id:ruid(),text:`🔮 Đang triệu hồi Thủ Lĩnh tầng ${f}...`}])

    const generated=await generateBoss(f)
    bossRef.current=generated; setBoss(generated)
    playSound("boss_appear")

    const teamUids=(team.filter(Boolean) as string[]).slice(0,4)
    setSelectedUids(teamUids)
    setIsGenerating(false)

    const skillNames=generated.skillIds.map(id=>BOSS_SKILL_POOL.find(s=>s.id===id)?.name).filter(Boolean).join(", ")
    const passiveNames=generated.passiveIds.map(id=>BOSS_PASSIVE_POOL.find(p=>p.id===id)?.name).filter(Boolean).join(", ")
    setLogs([
      {id:ruid(),text:`💀 ${generated.name} xuất hiện! [${BOSS_RARITY_LABEL[generated.rarity] ?? generated.rarity}] Tầng ${f}`},
      {id:ruid(),text:`📖 ${generated.lore}`},
      {id:ruid(),text:`⚔️ Phong cách: ${generated.lore_skills}`},
      {id:ruid(),text:`🗡️ Kỹ năng: ${skillNames}`},
      {id:ruid(),text:`✦ Nội tại: ${passiveNames}`},
      ...(generated.phases.length>1?[{id:ruid(),text:`⚠️ Thủ Lĩnh có ${generated.phases.length} giai đoạn biến dạng!`}]:[]),
      ...(generated.spawnSize===2?[{id:ruid(),text:`📐 Thủ Lĩnh khổng lồ — chiếm 2 ô trận địa!`}]:[]),
    ])
  }

  // ── Start battle ──
  const startBattle=useCallback(()=>{
    const b=bossRef.current; if(!b||selectedUids.length===0) return
    if (!canRaid) return  // blocked by daily limit
    const playerBonuses: Partial<Stats>={
      atk:playerStats.attackBonus, mag:playerStats.magicBonus,
      def:playerStats.defenseBonus, hp:playerStats.hpBonus,
      spd:playerStats.speedBonus, crit:playerStats.critBonus,
    }
    const progression = { clearedStage, accountLevel }
    const playerUnits: BattleUnit[]=selectedUids.flatMap(uid=>{
      const owned=heroes.find(h=>h.uid===uid); if(!owned) return []
      try { return [buildPlayerUnit(owned, playerBonuses, progression, inventory)] } catch { return [] }
    })
    const bossUnit=buildBossUnit(b)
    const all=[...playerUnits,bossUnit]
    const order=computeTurnOrder(all)
    const initLog: CombatLogEntry[]=[
      {id:ruid(),text:`⚔️ ĐỘT KÍCH BẮT ĐẦU! ${playerUnits.map(u=>u.name).join(", ")} đối đầu ${b.name}`,kind:"system"},
    ]
    csRef.current={
      stage: b.floor,
      turn: 0,
      units: all,
      order,
      activeUnitIndex: 0,
      round: 1,
      log: initLog,
      ended: null,
      awaitingPlayerInput: false,
      watchMode: false,
      watchSpeed: 1,
      potionLastUsedRound: -99,
      reserveUnits: [],
      enemyReserveUnits: [],
    }
    for (const u of all) {
      ;(u as any).__initStats = { ...u.stats }
      _fireHook("onBattleStart", csRef.current, u)
    }
    prevRaidLogLenRef.current = initLog.length
    setActiveBossSkillBadge(null)
    syncSnap(); setLogs(initLog); setTurnCount(0); setResult(null); setRaidReward(null)
    playSound("raid_gong")
    dispatch({ type: "INC_RAID_ATTEMPT" })
    dispatch({ type: "QUEST_ON_RAID_PARTICIPATE" })
    runRef.current=true; setIsRunning(true)
  },[canRaid,selectedUids,heroes,inventory,playerStats,clearedStage,accountLevel,syncSnap,dispatch,playSound])

  // ── Loop ──
  useEffect(()=>{
    if(!isRunning||result) return
    const id=setInterval(()=>{
      if(!runRef.current||!csRef.current||!bossRef.current) return
      const {newState,outcome}=runOneTick(csRef.current,bossRef.current)
      csRef.current=newState; syncSnap()
      setTurnCount(t=>t+1)

      const added = newState.log.slice(prevRaidLogLenRef.current)
      prevRaidLogLenRef.current = newState.log.length

      if (added.length > 0) {
        setLogs(prev => {
          const seen = new Set(prev.map(x => x.id))
          const unique = added.filter(x => !x.id || !seen.has(x.id))
          return unique.length ? [...prev.slice(-110), ...unique] : prev
        })

        const bUnit = newState.units.find(u => u.side === "enemy")
        let tickSound: SoundName | null = null
        let bossUsedSkillName: string | null = null

        for (const entry of added) {
          if (entry.skillId) {
            const caster = newState.units.find(u => u.uid === entry.casterUid)
            const profile = resolveSkillAnimation(entry.skillId, caster)
            if (bUnit && entry.casterUid === bUnit.uid) {
              tickSound = profile.sfx ?? "boss_skill"
              bossUsedSkillName =
                BOSS_SKILL_POOL.find(s => s.id === entry.skillId)?.name ??
                bUnit.skills.find(s => s.id === entry.skillId)?.name ??
                null
              break
            } else {
              tickSound = profile.sfx ?? "skill"
            }
          }
          const parsed = parseCombatLogLine(entry.text)
          if (parsed.dmg) {
            if (parsed.dmg.isCrit) tickSound = "crit"
            else if (!tickSound) tickSound = "attack"
          } else if (parsed.dot && !tickSound) {
            tickSound =
              parsed.dot.kind === "burn" ? "dot_burn" :
              parsed.dot.kind === "bleed" ? "dot_bleed" :
              "dot_poison"
          } else if (parsed.heal && !tickSound) {
            tickSound = "heal"
          }
        }

        if (bossUsedSkillName) {
          setBossAnim("attack")
          setActiveBossSkillBadge(bossUsedSkillName)
          if (bossSkillBadgeTimerRef.current) clearTimeout(bossSkillBadgeTimerRef.current)
          bossSkillBadgeTimerRef.current = setTimeout(() => {
            setBossAnim("idle")
            setActiveBossSkillBadge(null)
          }, 880)
        }
        if (tickSound && outcome === "continue") {
          playSound(tickSound)
        }
      }

      if(outcome!=="continue"){
        runRef.current=false; setIsRunning(false); setResult(outcome)
        playSound(outcome === "win" ? "victory" : "defeat")
        if (outcome === "win" && bossRef.current) {
          const playerUnitsInBattle = newState.units.filter(u => u.side === "player")
          const aliveCount = playerUnitsInBattle.filter(u => u.hp > 0).length
          const totalCount = playerUnitsInBattle.length
          const tc = newState.turn
          const reward = calcRaidReward(bossRef.current, tc, aliveCount, totalCount)
          setRaidReward(reward)
          dispatch({ type: "ADD_GOLD", amount: reward.gold })
          if (reward.gems > 0) dispatch({ type: "ADD_GEMS", amount: reward.gems })
          dispatch({ type: "ADD_PLAYER_XP", amount: reward.playerXp })
          // Mở khoá tầng tiếp theo khi thắng
          const nextFloor = (bossRef.current?.floor ?? floorRef.current) + 1
          setHighestFloor(h => Math.max(h, nextFloor))
          setFloor(nextFloor)
          const heroUids = playerUnitsInBattle.map(u =>
            heroes.find(h => h.templateId === u.templateId)?.uid
          ).filter(Boolean) as string[]
          for (const uid of heroUids) {
            dispatch({ type: "ADD_HERO_XP", uid, amount: reward.heroXp })
          }
        }
      }
    },900)
    return ()=>clearInterval(id)
  },[isRunning,result,syncSnap,dispatch,heroes,playSound])

  // ─── RENDER ───
  const bossUnit  = snap?.units.find(u=>u.side==="enemy")
  const heroUnits = snap?.units.filter(u=>u.side==="player")??[]
  const bossHpPct = bossUnit?(bossUnit.hp/bossUnit.hpMax)*100:100
  const bossHpCol = bossHpPct>60?"bg-green-500":bossHpPct>30?"bg-yellow-500":"bg-red-500"

  const currentPhase = boss&&bossUnit
    ? [...boss.phases].reverse().find(p=>bossUnit.hp/bossUnit.hpMax<=p.hpThreshold) ?? boss.phases[0]
    : boss?.phases[0]

  const bossCooldowns = bossUnit?.cooldowns??[0,0,0]
  const rs = boss?BOSS_RARITY_STYLE[boss.rarity]:BOSS_RARITY_STYLE.Normal

  // resolved skill/passive defs for display
  const bossSkillDefs  = boss?.skillIds.map(id=>BOSS_SKILL_POOL.find(s=>s.id===id)).filter(Boolean) as BossSkillDef[] ?? []
  const bossPassiveDefs= boss?.passiveIds.map(id=>BOSS_PASSIVE_POOL.find(p=>p.id===id)).filter(Boolean) as BossPassiveDef[] ?? []
  const raidWf = warFireStage(snap?.round ?? 1)

  return (
    <div className="tab-workspace">
      <style>{`@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}`}</style>

      {/* REALM BANNER + COMPACT FLOOR SELECTOR */}
      <RealmBanner
        theme="raid"
        compact
        title="Đột Kích Thủ Lĩnh — Thánh Địa Hủy Diệt"
        subtitle={`Mở: Tầng ${highestFloor} · ${
          canRaid
            ? `Còn ${RAIDS_PER_DAY - raidBattlesUsed}/${RAIDS_PER_DAY} lượt hôm nay${battlesUntilReset > 0 ? ` (làm mới sau ${battlesUntilReset} trận)` : ""}`
            : `Hết lượt hôm nay · ${battlesUntilReset > 0 ? `Làm mới sau ${battlesUntilReset} trận` : "Làm mới ở trận kế"}`
        }`}
        icon={<Skull className="size-4" />}
        right={
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#141724]/90 border border-[#c79a4b]/35 text-xs">
              <span className="text-[#b9b4aa]">Đang chọn:</span>
              <span className={cn("font-display font-black text-sm tabular-nums",
                floor>=50?"text-rarity-mythic":floor>=30?"text-rarity-legendary":floor>=15?"text-[#7ab6e8]":"text-[#e2b154]"
              )}>Tầng {floor}</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#d7cfc0]">
                · {floor>=50?"Thần Thoại":floor>=30?"Huyền Thoại":floor>=15?"Tinh Anh":"Thường"}
              </span>
            </div>
            <Button onClick={()=>handleGenerate()} disabled={isGenerating||isRunning||!canRaid} size="sm" className="btn-crimson font-sans font-semibold h-8 px-3 text-xs whitespace-nowrap">
              <Sparkles className="size-3.5 mr-1.5"/>
              {isGenerating?"Đang triệu hồi...":!canRaid?"Hết lượt hôm nay":"Triệu Hồi Thủ Lĩnh"}
            </Button>
          </div>
        }
      >
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <span className="text-[10px] text-[#b9b4aa] uppercase tracking-wider shrink-0 mr-1">Tầng:</span>
          {Array.from({length: highestFloor}, (_, i) => i + 1).slice(-18).map(f => (
            <button key={f} type="button"
              onClick={() => { playSound("ui_click"); setFloor(f) }}
              disabled={isRunning}
              className={cn(
                "h-6 min-w-[26px] px-1.5 rounded-md text-[11px] font-bold border transition-colors cursor-pointer shrink-0 tabular-nums",
                floor === f
                  ? "bg-[#c94a3f] text-white border-[#e2b154] shadow-[0_0_10px_rgba(201,74,63,0.45)]"
                  : f === highestFloor
                    ? "border-[#e2b154]/60 text-[#e2b154] bg-[#e2b154]/15 hover:bg-[#e2b154]/25"
                    : "border-[#c79a4b]/25 bg-[#121522]/85 text-[#d7cfc0] hover:border-[#c94a3f]/60 hover:text-white",
                f>=50?"text-rarity-mythic":f>=30?"text-rarity-legendary":f>=15?"text-[#7ab6e8]":""
              )}
            >{f}</button>
          ))}
          {highestFloor > 18 && (
            <span className="text-[10px] text-[#9f998d] shrink-0 pl-1">…(18 tầng gần nhất)</span>
          )}
        </div>
      </RealmBanner>

      {/* MAIN BODY */}
      {!boss && !isGenerating && (
        <div className="flex-1 min-h-0 flex items-center justify-center p-2">
          <div className="w-full max-w-xl">
            <IndieEmptyVignette
              variant="sword"
              title="Thánh Địa Hủy Diệt"
              action={
                <Button onClick={()=>handleGenerate()} disabled={isGenerating||!canRaid} size="sm" className="btn-crimson font-sans font-semibold">
                  <Sparkles className="size-3.5 mr-1.5"/>
                  {!canRaid?"Hết lượt hôm nay":"Triệu Hồi Thủ Lĩnh"}
                </Button>
              }
            />
          </div>
        </div>
      )}

      {isGenerating && !boss && (
        <div className="flex-1 min-h-0 flex flex-col items-center justify-center rounded-2xl border border-[#c79a4b]/30 bg-[#141724]/85 p-6 text-center gap-2">
          <Sparkles className="size-10 text-[#e2b154] animate-spin" />
          <p className="font-display text-base text-[#f4ecd8]">Đang triệu hồi Thủ Lĩnh Tầng {floor}...</p>
        </div>
      )}

      {boss && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
          {/* LEFT: HORIZONTAL 2D RAID DIORAMA + CONTROLS + PARTY LIVE + RESULT */}
          <div className="md:col-span-7 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">

            {/* HORIZONTAL 2D RAID DIORAMA */}
            <Card className="indie-parchment-panel relative overflow-hidden shrink-0 border-[#c79a4b]/45" style={{borderColor:currentPhase?.auraColor+"88"}}>
              <IndieCornerOrnaments tone="crimson" />
              <CardContent className="p-3.5 space-y-3">
                {/* 2D Left-vs-Right Confrontation Stage */}
                <div
                  className={cn(
                    "relative overflow-hidden rounded-xl border border-[#c79a4b]/35 bg-[#121522] p-3 transition-all duration-500",
                    raidWf > 0 && "raid-warfire-active",
                  )}
                >
                  <img
                    src={INDIE_ART.spireCitadel}
                    alt=""
                    referrerPolicy="no-referrer"
                    className={cn(
                      "pointer-events-none absolute inset-0 h-full w-full object-cover transition-all duration-500",
                      raidWf > 0 ? "opacity-45 sepia-[0.5] saturate-150" : "opacity-35",
                    )}
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 transition-all duration-500"
                    style={{
                      background: raidWf > 0
                        ? "linear-gradient(180deg, rgba(124,45,18,0.52) 0%, rgba(234,88,12,0.34) 60%, rgba(194,65,12,0.68) 100%)"
                        : "linear-gradient(90deg, rgba(16,18,28,0.92) 0%, rgba(16,18,28,0.62) 50%, rgba(16,18,28,0.92) 100%)",
                    }}
                  />
                  {raidWf > 0 && (
                    <div
                      aria-hidden
                      className="warfire-floor-blaze pointer-events-none absolute inset-x-0 bottom-0 h-16"
                    />
                  )}

                  <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 items-center gap-3">
                    {/* Left: Ally Raiders */}
                    <div className="sm:col-span-5 flex flex-col gap-1.5">
                      <span className="text-[10px] font-sans font-bold uppercase tracking-[0.14em] text-[#6ec89a]">
                        Đội Đột Kích ({heroUnits.length > 0 ? heroUnits.filter(u=>u.hp>0).length : selectedUids.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {(heroUnits.length > 0 ? heroUnits : selectedUids.map(uid => heroes.find(h => h.uid === uid)).filter(Boolean)).map((entry: any) => {
                          const tplId = entry.templateId
                          const tpl = HEROES_BY_ID[tplId]
                          const name = entry.name ?? tpl?.name ?? "?"
                          const hp = entry.hp
                          const hpMax = entry.hpMax
                          const dead = typeof hp === "number" && hp <= 0
                          const src = resolveHeroAvatarSrc(tplId)
                          return (
                            <div
                              key={entry.uid}
                              className={cn(
                                "w-[62px] rounded-lg border border-[#c79a4b]/35 bg-[#141724]/92 p-1 text-center transition-opacity",
                                dead && "opacity-40 grayscale"
                              )}
                            >
                              <div className="mx-auto size-9 rounded-md overflow-hidden border border-[#c79a4b]/40 bg-[#0d1018]">
                                {src ? (
                                  <img src={src} alt={name} referrerPolicy="no-referrer" className={getHeroAvatarImgClass(tplId)} />
                                ) : (
                                  <Users className="size-4 m-2.5 text-[#b9b4aa]" />
                                )}
                              </div>
                              <p className="mt-0.5 text-[10px] font-sans font-bold truncate text-[#f4ecd8]">
                                {name.split(" ")[0]}
                              </p>
                              {typeof hp === "number" && typeof hpMax === "number" ? (
                                <div className="w-full h-1 bg-[#0b0d14] rounded-full overflow-hidden mt-0.5">
                                  <div
                                    className="h-full bg-[#6ec89a] transition-all"
                                    style={{ width: `${Math.max(0, (hp / hpMax) * 100)}%` }}
                                  />
                                </div>
                              ) : null}
                            </div>
                          )
                        })}
                        {selectedUids.length === 0 && heroUnits.length === 0 && (
                          <span className="text-[11px] text-[#b9b4aa]">Chưa chọn tướng bên phải</span>
                        )}
                      </div>
                    </div>

                    {/* Center: VS Crest */}
                    <div className="sm:col-span-2 flex flex-col items-center justify-center gap-1 py-1">
                      <div className="size-10 rounded-full border border-[#e2b154]/60 bg-[#181b2a]/95 flex items-center justify-center shadow-[0_0_16px_rgba(226,177,84,0.22)]">
                        <Swords className="size-4.5 text-[#e2b154]" />
                      </div>
                      <span className="font-sans text-[10px] font-bold tracking-[0.18em] text-[#e2b154]">ĐỐI ĐẦU</span>
                      {activeBossSkillBadge && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[#e0715b]/70 bg-[#2a151b]/95 px-1.5 py-0.5 text-[10px] font-bold text-[#f8f1e0] text-center">
                          <Zap className="size-2.5 text-[#e2b154] shrink-0" />
                          {activeBossSkillBadge}
                        </span>
                      )}
                    </div>

                    {/* Right: Boss Portrait & Bar */}
                    <div className="sm:col-span-5 flex flex-col items-center lg:items-end gap-1.5 min-w-0">
                      <div className="flex flex-col-reverse lg:flex-row items-center lg:items-end gap-2 w-full lg:justify-end min-w-0">
                        <div className="w-full lg:w-auto lg:flex-1 min-w-0 text-center lg:text-right">
                          <div className="flex items-center justify-center lg:justify-end gap-1.5 flex-wrap">
                            <h2 className={cn("font-display font-black text-sm sm:text-base truncate", rs.text)}>
                              {boss.name}
                            </h2>
                            <Badge className={cn("text-[10px] h-4.5 px-1.5 shrink-0", rs.badge)}>
                              {BOSS_RARITY_LABEL[boss.rarity] ?? boss.rarity}
                            </Badge>
                          </div>
                          <p className="text-[10px] text-[#c7c0b2] italic truncate">{boss.title}</p>
                          <p className="text-[10px] text-[#b9b4aa] mt-0.5">
                            {ELEMENT_EMOJI[boss.element]} {BOSS_ELEMENT_LABEL[boss.element] ?? boss.element} · Tầng {boss.floor}
                            {boss.spawnSize===2 && " · 2 ô"}
                          </p>
                        </div>
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <BossPortrait
                            name={boss.name}
                            element={boss.element}
                            rarity={boss.rarity}
                            spawnSize={boss.spawnSize}
                            auraColor={currentPhase?.auraColor}
                            phaseNumber={currentPhase?.phaseNumber ?? 1}
                            isHit={bossAnim === "hit"}
                            isAttacking={bossAnim === "attack"}
                          />
                          {boss.phases.length>1&&(
                            <div className="flex gap-1">
                              {boss.phases.map((p,i)=>{
                                const cur=boss.phases.indexOf(currentPhase??boss.phases[0])
                                return <div key={i} className="w-4 h-1.5 rounded-full transition-all duration-500"
                                  style={{background:i<=cur?p.auraColor:"#374151"}} title={`Giai đoạn ${p.phaseNumber}: ${p.description}`}/>
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="w-full space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-mono font-bold tabular-nums" style={{color:currentPhase?.auraColor}}>
                            {(bossUnit?.hp??boss.baseStats.hp).toLocaleString()} / {boss.baseStats.hp.toLocaleString()} Máu
                          </span>
                          <span className="text-[#c7c0b2] tabular-nums">{Math.round(bossHpPct)}%</span>
                        </div>
                        <div className="w-full h-2.5 bg-[#0d0f18] border border-[#c79a4b]/25 rounded-full overflow-hidden">
                          <div className={cn("h-full rounded-full transition-all duration-300",bossHpCol)} style={{width:`${bossHpPct}%`}}/>
                        </div>
                        {bossUnit&&<EnergyBar current={bossUnit.energy} max={bossUnit.energyMax}/>}
                      </div>
                      {(bossUnit?.statuses??[]).length>0&&(
                        <div className="flex flex-wrap justify-end gap-1">
                          {bossUnit!.statuses.filter(s=>!s.name.startsWith("__")).map((s,i)=><StatusPip key={i} status={s}/>)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 text-[10px]">
                  {([
                    ["Công",boss.baseStats.atk.toLocaleString()],
                    ["Giáp",boss.baseStats.def.toLocaleString()],
                    ["Tốc độ",boss.baseStats.spd],
                    ["Chí mạng",`${Math.round(boss.baseStats.critRate*100)}%`],
                    ["ST CM",`${boss.baseStats.critDmg.toFixed(1)}x`],
                    ["Kích cỡ",boss.spawnSize===2?"2 ô":"1 ô"],
                  ] as [string,string|number][]).map(([label,val])=>(
                    <div key={label} className="flex flex-col items-center px-1.5 py-1 rounded bg-background/50 border border-border/50">
                      <span className="text-muted-foreground text-[10px]">{label}</span>
                      <span className="font-mono font-bold tabular-nums">{val}</span>
                    </div>
                  ))}
                </div>

                {/* Skills & Passives compact grid */}
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider mb-1">
                      Kỹ Năng Thủ Lĩnh <span className="text-[10px] normal-case font-normal">(di chuột xem)</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {bossSkillDefs.map((def,i)=>(
                        <SkillBadge key={def.id} def={def} cd={bossCooldowns[i]??0}/>
                      ))}
                    </div>
                  </div>
                  {bossPassiveDefs.length>0&&(
                    <div className="text-frame-prose p-2.5">
                      <p className="text-[10px] text-[#e8a87c] font-sans font-bold uppercase tracking-wider mb-1">Nội Tại Thủ Lĩnh</p>
                      <div className="space-y-1">
                        {bossPassiveDefs.map(def=>(
                          <div key={def.id} className="text-[11px] leading-relaxed">
                            <span className="font-bold text-[#e8a87c]">✦ {def.name}:</span>
                            <span className="text-[#dfd6c3] ml-1">{def.description}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Phases */}
                {boss.phases.length>1&&(
                  <div className="text-frame-prose p-2.5 space-y-1">
                    {boss.phases.map((p,i)=>{
                      const cur=boss.phases.indexOf(currentPhase??boss.phases[0])
                      return (
                        <div key={i} className={cn("flex items-center gap-2 text-[11px]",i===cur?"font-bold text-[#f8f1e0]":"text-[#b9b4aa]")}>
                          <div className="w-2 h-2 rounded-full shrink-0" style={{background:p.auraColor}}/>
                          <span>Giai đoạn {p.phaseNumber} ({Math.round(p.hpThreshold*100)}%):</span>
                          <span className="truncate">{p.description}</span>
                          {i===cur&&<span className="text-[10px] text-[#e2b154] font-bold ml-auto shrink-0">ĐANG KÍCH HOẠT</span>}
                        </div>
                      )
                    })}
                  </div>
                )}

                {/* Lore */}
                <div className="text-frame-lore px-3 py-2 text-[11px] text-[#dfd6c3] italic leading-relaxed">
                  {boss.lore} <span className="text-[#8cc7f3] not-italic font-medium">· {boss.lore_skills}</span>
                </div>
              </CardContent>
            </Card>

            {/* CONTROLS */}
            <div className="flex items-center gap-2 flex-wrap shrink-0 px-0.5">
              {!isRunning&&!result&&(
                <Button size="sm" onClick={startBattle} disabled={selectedUids.length===0||!canRaid} className="btn-gold font-sans font-semibold gap-1.5 h-8">
                  <Play className="size-3.5"/>{canRaid?"Bắt Đầu Đột Kích":"Hết lượt hôm nay"}
                </Button>
              )}
              {isRunning&&(
                <Button size="sm" variant="outline" onClick={()=>{playSound("ui_click");runRef.current=false;setIsRunning(false)}} className="gap-1.5 h-8">
                  <Pause className="size-3.5"/>Tạm Dừng
                </Button>
              )}
              {!isRunning&&!result&&turnCount>0&&(
                <Button size="sm" variant="outline" onClick={()=>{playSound("ui_click");runRef.current=true;setIsRunning(true)}} className="gap-1.5 h-8">
                  <Play className="size-3.5"/>Tiếp Tục
                </Button>
              )}
              {result&&(
                <Button size="sm"
                  onClick={()=>handleGenerate(result==="win" ? floor : boss?.floor)}
                  variant={result==="win"?"default":"destructive"} className="font-sans font-semibold gap-1.5 h-8">
                  <RotateCcw className="size-3.5"/>
                  {result==="win"?`Tầng ${floor} — Triệu Hồi Mới`:"Thử Lại Tầng Này"}
                </Button>
              )}
              {(isRunning||turnCount>0)&&(
                <span className="flex items-center gap-1.5 text-xs text-[#c7c0b2] tabular-nums">
                  {isRunning && <Swords className="size-3.5 text-[#e2b154]" />}
                  Lượt {turnCount} · Hiệp {snap?.round??1}
                </span>
              )}
              {(isRunning||turnCount>0)&&(()=>{
                const round = snap?.round??1
                const stage = warFireStage(round)
                const roundsLeft = WAR_FIRE_START_ROUND - round
                if (stage > 0) return (
                  <span className="text-[10px] font-bold bg-[#e05d4e]/20 text-[#f29f95] border border-[#e05d4e]/45 rounded-md px-2 py-0.5">
                    Chiến Hỏa Bậc {stage}/{WAR_FIRE_MAX_STAGE} · -{Math.round(warFireDmgPct(stage)*100)}% Máu · Hồi máu -{Math.round(warFireHealReduction(stage)*100)}%
                  </span>
                )
                if (roundsLeft<=3&&roundsLeft>0) return (
                  <span className="text-[10px] bg-[#e8a87c]/18 text-[#e8a87c] border border-[#e8a87c]/40 rounded-md px-2 py-0.5">
                    Chiến Hỏa sau {roundsLeft} hiệp
                  </span>
                )
                return null
              })()}
            </div>

            {/* HERO LIVE CARDS */}
            {heroUnits.length>0&&(
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 shrink-0">
                {heroUnits.map(u=>{
                  const dead=u.hp<=0
                  const Icon=ROLE_ICON[u.role]??Sword
                  const portraitSrc = resolveHeroAvatarSrc(u.templateId)
                  return (
                    <Card key={u.uid} className={cn("p-2 space-y-1 transition-opacity",dead&&"opacity-40")}>
                      <div className="flex items-center gap-2">
                        <div className="size-8 rounded-lg bg-[#081024] border border-[#e2b154]/40 overflow-hidden flex items-center justify-center shrink-0">
                          {portraitSrc ? (
                            <img
                              src={portraitSrc}
                              alt={u.name}
                              referrerPolicy="no-referrer"
                              className={getHeroAvatarImgClass(u.templateId)}
                            />
                          ) : (
                            <Icon className="size-4 text-muted-foreground"/>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-sans font-bold truncate">{u.name}</p>
                          <p className="text-[10px] text-muted-foreground">{dead?"Đã ngã":ROLE_LABEL[u.role] ?? u.role}</p>
                        </div>
                      </div>
                      <HpBar current={u.hp} max={u.hpMax} colorAuto/>
                      <p className="text-[10px] text-muted-foreground tabular-nums">{u.hp.toLocaleString()}/{u.hpMax.toLocaleString()}</p>
                      <EnergyBar current={u.energy} max={u.energyMax}/>
                      <div className="flex gap-1">
                        {u.skills.map((sk,i)=>sk&&(
                          <div key={i} title={`${sk.name}${u.cooldowns[i]>0?` (${u.cooldowns[i]} lượt hồi)`:""}`}
                            className={cn("flex-1 h-1.5 rounded-full text-center",u.cooldowns[i]>0?"bg-secondary/50":"bg-primary/60")}/>
                        ))}
                      </div>
                      {u.statuses.filter(s=>!s.name.startsWith("__")).length>0&&(
                        <div className="flex flex-wrap gap-0.5">
                          {u.statuses.filter(s=>!s.name.startsWith("__")).slice(0,3).map((s,i)=><StatusPip key={i} status={s}/>)}
                        </div>
                      )}
                    </Card>
                  )
                })}
              </div>
            )}

            {/* RESULT */}
            {result&&(
              <Card className={cn("border-2 overflow-hidden shrink-0",result==="win"?"border-[#e2b154]/60 bg-[#e2b154]/5":"border-[#e05d4e]/60 bg-[#e05d4e]/5")}>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <p className={cn("font-fantasy font-black text-xl",result==="win"?"text-[#f8de7e]":"text-[#e05d4e]")}>
                        {result==="win"?"🏆 CHIẾN THẮNG!":"💔 THẤT BẠI!"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {result==="win"
                          ?`Tiêu diệt ${boss?.name} sau ${snap?.turn??turnCount} lượt! Tầng ${floor} đã mở.`
                          :"Tất cả anh hùng đã ngã xuống. Hãy tăng cường đội hình và thử lại!"}
                      </p>
                    </div>
                  </div>

                  {result==="win"&&raidReward&&(
                    <div className="rounded-xl border border-[#e2b154]/30 bg-[#e2b154]/5 p-3 space-y-2.5">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="flex items-center justify-center gap-2 rounded-lg bg-background/50 border border-[#e2b154]/20 py-2 px-2">
                          <span className="text-lg">🪙</span>
                          <div>
                            <div className="font-bold text-[#f8de7e] text-xs tabular-nums">+{raidReward.gold.toLocaleString()}</div>
                            <div className="text-[10px] text-muted-foreground">Vàng</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-center gap-2 rounded-lg bg-background/50 border border-[#7ab6e8]/25 py-2 px-2">
                          <span className="text-lg">💎</span>
                          <div>
                            <div className="font-bold text-[#7ab6e8] text-xs tabular-nums">+{raidReward.gems}</div>
                            <div className="text-[10px] text-muted-foreground">Đá Quý</div>
                          </div>
                        </div>
                        <div className="flex items-center justify-center gap-2 rounded-lg bg-background/50 border border-[#6ec89a]/25 py-2 px-2">
                          <span className="text-lg">✨</span>
                          <div>
                            <div className="font-bold text-[#6ec89a] text-xs tabular-nums">+{raidReward.playerXp.toLocaleString()}</div>
                            <div className="text-[10px] text-muted-foreground">KN Chỉ Huy</div>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 items-center text-[10px]">
                        <span className="text-muted-foreground">KN Tướng (+{raidReward.heroXp.toLocaleString()}):</span>
                        {snap?.units.filter(u=>u.side==="player").map(u=>(
                          <span key={u.uid} className={cn(
                            "px-1.5 py-0.5 rounded border",
                            u.hp>0?"bg-[#6ec89a]/10 border-[#6ec89a]/35 text-[#6ec89a]":"bg-white/5 border-white/10 text-muted-foreground line-through"
                          )}>
                            {u.name}
                          </span>
                        ))}
                      </div>
                      {raidReward.bonusReason&&(
                        <p className="text-[10px] text-primary">Thưởng thêm: {raidReward.bonusReason}</p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* RIGHT: HERO SELECTION + COMBAT LOG + MECHANICS */}
          <div className="md:col-span-5 flex flex-col gap-2.5 lg:min-h-0">
            <Card className="ornate-border flex flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden">
              <CardHeader className="py-2 px-3 shrink-0 border-b border-white/5">
                <CardTitle className="text-xs sm:text-sm font-fantasy flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Users className="size-4 text-amber-300"/>Chọn Anh Hùng ({selectedUids.length}/4)
                  </span>
                  <span className="text-[10px] font-normal text-muted-foreground">Tối đa 4 tướng</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2.5 max-h-[260px] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto grid grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-1 xl:grid-cols-2 gap-1.5 content-start">
                {heroes.length===0&&(
                  <p className="text-xs text-muted-foreground col-span-full">Chưa có anh hùng nào.</p>
                )}
                {heroes.map(owned=>{
                  const tpl=HEROES_BY_ID[owned.templateId]; if(!tpl) return null
                  const sel=selectedUids.includes(owned.uid)
                  const Icon=ROLE_ICON[tpl.role]??Sword
                  const live=heroUnits.find(u=>u.templateId===tpl.id)
                  const dead=live?live.hp<=0:false
                  const portraitSrc = resolveHeroAvatarSrc(tpl.id)
                  return (
                    <button key={owned.uid} type="button"
                      disabled={isRunning||dead}
                      onClick={()=>{
                        if(isRunning) return
                        playSound("ui_click")
                        setSelectedUids(prev=>prev.includes(owned.uid)
                          ?prev.filter(u=>u!==owned.uid)
                          :prev.length<4?[...prev,owned.uid]:prev)
                      }}
                      className={cn("w-full text-left rounded-lg border p-2 transition-colors cursor-pointer",
                        dead?"opacity-40 cursor-not-allowed border-border/30 bg-background/20":
                        sel?"border-amber-400/80 bg-amber-500/12":"border-border/70 bg-card/60 hover:border-primary/50")}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <div className="size-7 rounded bg-background/60 border border-border overflow-hidden flex items-center justify-center shrink-0">
                          {portraitSrc ? (
                            <img src={portraitSrc} alt={tpl.name} referrerPolicy="no-referrer" className={getHeroAvatarImgClass(tpl.id)} />
                          ) : (
                            <Icon className="size-3.5 text-muted-foreground"/>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{tpl.name}</p>
                          <p className="text-[10px] text-muted-foreground">{dead?"Đã ngã":`Cấp ${owned.level} · ${ROLE_LABEL[tpl.role] ?? tpl.role}`}</p>
                        </div>
                      </div>
                      {live?(
                        <>
                          <HpBar current={live.hp} max={live.hpMax} colorAuto/>
                          <p className="text-[10px] text-muted-foreground mt-0.5 tabular-nums">{live.hp.toLocaleString()}/{live.hpMax.toLocaleString()}</p>
                        </>
                      ):(
                        <div className="flex gap-1 flex-wrap mt-1">
                          {tpl.skills.slice(0,3).map(sid=>{
                            const sk=SKILLS[sid]; if(!sk) return null
                            return <span key={sid} className="text-[10px] px-1 rounded border border-border/40 text-muted-foreground">{sk.name.slice(0,6)}</span>
                          })}
                        </div>
                      )}
                    </button>
                  )
                })}
              </CardContent>
            </Card>

            {/* BATTLE LOG */}
            <Card className="shrink-0 overflow-hidden">
              <CardHeader className="py-2 px-3 border-b border-white/5">
                <CardTitle className="text-xs font-fantasy flex items-center gap-2">
                  <Swords className="size-3.5 text-[#e05d4e]"/>Nhật Ký Chiến Đấu
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2.5">
                <div ref={logRef} className="h-36 overflow-y-auto space-y-0.5 text-[11px] font-mono">
                  {logs.map((l,i)=>(
                    <p key={`${l.id??"log"}-${i}`} className={cn("border-b border-border/20 py-0.5 leading-snug",LOG_COLOR[l.kind??""]??"text-muted-foreground")}>
                      {l.text.replace(/\s*\[src:[^\]]*\]/g, "")}
                    </p>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Collapsible Boss Pool Info */}
            <details className="shrink-0 rounded-xl border border-border/50 bg-card/60 px-3 py-2 text-[10px] text-muted-foreground">
              <summary className="cursor-pointer font-sans font-semibold text-foreground flex items-center gap-1.5">
                <Info className="size-3.5 text-[#7ab6e8]"/>
                Kho Kỹ Năng ({BOSS_SKILL_POOL.length} chiêu · {BOSS_PASSIVE_POOL.length} nội tại) & Cơ Chế
              </summary>
              <div className="pt-1.5 space-y-0.5 leading-snug">
                <p>• Xanh = sẵn sàng · Đỏ = đang hồi chiêu · Di chuột vào kỹ năng để xem chi tiết</p>
                <p>• Tầng 20+ Thủ Lĩnh chiếm 2 ô · Chỉ số tăng ~18%/tầng</p>
              </div>
            </details>
          </div>
        </div>
      )}
    </div>
  )
}
