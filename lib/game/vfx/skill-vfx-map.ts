import type { VfxEvent } from "@/hooks/use-vfx"
import type { SoundName } from "@/hooks/use-sound"
import type { BattleUnit } from "@/lib/game/types"

import { SKILLS } from "@/lib/game/data/skills"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import {
  type UltCutsceneKind,
  type CutInLayout,
  type UltFreezeStyle,
  getHeroUltProfile,
  resolveUltFreezeStyle,
} from "@/lib/game/vfx/ult-cutscenes"

export type { UltCutsceneKind, CutInLayout, UltFreezeStyle }

export type ProjectileKind =
  | "arrow"
  | "fireball"
  | "frost"
  | "lightning"
  | "venom"
  | "shadow"
  | "holy"
  | "cannon"
  | "blade_wave"
  | "claw_slash"

export interface SkillAnimSpec {
  vfx: VfxEvent
  projectile: ProjectileKind | null
  sfx: SoundName
  isBossOrUlt: boolean
  isUlt?: boolean
  ultTheme?: UltCutsceneKind
  freezeStyle?: UltFreezeStyle
  heroUltId?: string
  cutInLayout?: CutInLayout
  secondaryColor?: string
  ultSubtitle?: string
  tintColor: string
  badgeLabel: string
}

export interface ParsedCombatLog {
  dmg?: { attacker: string; target: string; amount: number; isCrit: boolean }
  dmgType?: "physical" | "magic" | "true"
  miss?: { attacker: string; target: string }
  dot?: { target: string; amount: number; srcUid: string; kind: "burn" | "bleed" | "poison" }
  heal?: { caster?: string; target: string; amount: number; self: boolean }
  skill?: { caster: string; skillName: string }
  shieldBlock?: { target: string }
  shieldBreak?: { target: string }
  shieldGain?: { target: string }
  stun?: { target: string }
  buff?: { target: string }
  debuff?: { target: string }
  death?: { target: string }
}

export type DamageFloatVariant = "normal" | "crit_physical" | "crit_magic" | "crit_true"

export function getDamageFloatStyle(
  amount: number,
  dmgType: "physical" | "magic" | "true",
  isCrit: boolean,
): { text: string; color: string; variant: DamageFloatVariant; shockwaveColor: string } {
  const formatted = amount.toLocaleString()
  if (dmgType === "true") {
    return {
      text: formatted,
      color: "#ffffff",
      variant: isCrit ? "crit_true" : "normal",
      shockwaveColor: "#ffffff",
    }
  }
  if (dmgType === "magic") {
    const color = isCrit ? "#e066ff" : "#a855f7"
    return {
      text: formatted,
      color,
      variant: isCrit ? "crit_magic" : "normal",
      shockwaveColor: color,
    }
  }
  const color = isCrit ? "#ff941a" : "#ef4444"
  return {
    text: formatted,
    color,
    variant: isCrit ? "crit_physical" : "normal",
    shockwaveColor: color,
  }
}

// Fixed regexes (NOTE: engine emits "🔥 Name -123 (Bỏng) [src:uid]" — support both "-123" and legacy "mất 123", plus optional \uFE0F emoji variation selector)
export const RX_DMG          = /^(.+?)\s+(⚔|✦|✯)\uFE0F?\s+(.+?)\s+-(\d+)(\s+\(CRIT!\))?/u
export const RX_MISS         = /^(.+?)\s+bị\s+(.+?)\s+né tránh!/u
export const RX_DOT          = /^([🔥🩸☠])\uFE0F?\s*(.+?)\s+(?:mất\s+|-)?(\d+)\s+\(.+?\)\s*(?:\[src:([^\]]*)\])?/u
export const RX_HEAL_TRANSFER = /^(.+?)\s+hồi\s+(\d+)\s+HP\s+cho\s+(.+)$/u
export const RX_HEAL_TAG     = /^[^\s]+\s+(.+?)→(.+?)\s+hồi\s+(\d+)\s*HP/u
export const RX_HEAL_SELF    = /^(?:[💚✨🌿💊💤])\uFE0F?\s*(.+?)(?:\s+(?:Lãng Khách Bất Diệt|nghỉ ngơi|dùng\s+.+?))?\s*(?:—\s*)?(?:được hồi|hồi(?:\s+phục)?)\s+(\d+)\s*HP/u
export const RX_DEATH        = /^(?:💀|⚰|☠)\uFE0F?\s*(.+?)\s+(?:đã ngã xuống|bị tiêu diệt|gục ngã)/u
export const RX_SKILL        = /^★\s+(.+?)\s+dùng\s+\[(.+?)\]/u
export const RX_SHIELD_BREAK = /^🛡\uFE0F?\s*Khiên của\s+(.+?)\s+bị phá vỡ!/u
export const RX_SHIELD_BLOCK = /^🛡\uFE0F?\s*(.+?)\s+(?:chặn|giảm)\s+\d+\s+sát thương/u
export const RX_SHIELD_GAIN  = /^🛡\uFE0F?\s*(.+?)\s+(?:nhận lá chắn|tạo khiên|khiên)/iu
export const RX_STUN         = /^⚡\uFE0F?\s*(.+?)\s+bị choáng/u
export const RX_BUFF         = /^(?:⬆|✨|🛡|⚔)\uFE0F?\s*(.+?)\s+tăng/u
export const RX_DEBUFF       = /^(?:⬇|🔥|🩸|☠|💀)\uFE0F?\s*(.+?)\s+(?:giảm|bị yếu|bị phá)/u

export function parseCombatLogLine(text: string): ParsedCombatLog {
  const mDmg = RX_DMG.exec(text)
  if (mDmg) {
    const sym = mDmg[2]
    const dmgType: "physical" | "magic" | "true" =
      sym === "✦" ? "magic" : sym === "✯" ? "true" : "physical"
    const isCrit = dmgType === "true" ? false : !!mDmg[5]
    return {
      dmg: {
        attacker: mDmg[1].trim(),
        target: mDmg[3].trim(),
        amount: parseInt(mDmg[4], 10),
        isCrit,
      },
      dmgType,
    }
  }
  const mMiss = RX_MISS.exec(text)
  if (mMiss) return { miss: { attacker: mMiss[1].trim(), target: mMiss[2].trim() } }

  const mDot = RX_DOT.exec(text)
  if (mDot) {
    const icon = mDot[1]
    const kind = icon === "🔥" ? "burn" : icon === "🩸" ? "bleed" : "poison"
    const dmgType: "physical" | "magic" | "true" =
      kind === "burn" ? "magic" : kind === "bleed" ? "physical" : "true"
    return {
      dot: {
        target: mDot[2].trim(),
        amount: parseInt(mDot[3], 10),
        srcUid: mDot[4] ?? "",
        kind,
      },
      dmgType,
    }
  }

  const mHealTransfer = RX_HEAL_TRANSFER.exec(text)
  if (mHealTransfer) {
    return {
      heal: {
        caster: mHealTransfer[1].trim(),
        target: mHealTransfer[3].trim(),
        amount: parseInt(mHealTransfer[2], 10),
        self: false,
      },
    }
  }

  const mHealTag = RX_HEAL_TAG.exec(text)
  if (mHealTag) {
    return {
      heal: {
        caster: mHealTag[1].trim(),
        target: mHealTag[2].trim(),
        amount: parseInt(mHealTag[3], 10),
        self: false,
      },
    }
  }

  const mHealSelf = RX_HEAL_SELF.exec(text)
  if (mHealSelf) {
    return {
      heal: {
        target: mHealSelf[1].trim(),
        amount: parseInt(mHealSelf[2], 10),
        self: true,
      },
    }
  }

  const mSkill = RX_SKILL.exec(text)
  if (mSkill) return { skill: { caster: mSkill[1].trim(), skillName: mSkill[2].trim() } }

  const mSBreak = RX_SHIELD_BREAK.exec(text)
  if (mSBreak) return { shieldBreak: { target: mSBreak[1].trim() } }

  const mSBlock = RX_SHIELD_BLOCK.exec(text)
  if (mSBlock) return { shieldBlock: { target: mSBlock[1].trim() } }

  const mSGain = RX_SHIELD_GAIN.exec(text)
  if (mSGain) return { shieldGain: { target: mSGain[1].trim() } }

  const mStun = RX_STUN.exec(text)
  if (mStun) return { stun: { target: mStun[1].trim() } }

  const mDeath = RX_DEATH.exec(text)
  if (mDeath) return { death: { target: mDeath[1].trim() } }

  const mBuff = RX_BUFF.exec(text)
  if (mBuff) return { buff: { target: mBuff[1].trim() } }

  const mDebuff = RX_DEBUFF.exec(text)
  if (mDebuff) return { debuff: { target: mDebuff[1].trim() } }

  return {}
}

interface UltProfile {
  theme: UltCutsceneKind
  sfx: SoundName
  subtitle: string
  tintColor?: string
  badgeLabel?: string
}

const ULTIMATE_PROFILES: Record<string, UltProfile> = {
  // Thunder / Tempest
  thunderOath:       { theme: "thunder_oath", sfx: "ult_thunder", subtitle: "LỜI THỀ THIÊN LÔI", tintColor: "#fde047", badgeLabel: "ULTIMATE · LÔI" },
  stormjudgment:     { theme: "thunder_oath", sfx: "ult_thunder", subtitle: "PHÁN QUYẾT BÃO TỐ", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · BÃO" },
  thunderCyclone:    { theme: "thunder_oath", sfx: "ult_thunder", subtitle: "CUỒNG PHONG SẤM SÉT", tintColor: "#facc15", badgeLabel: "ULTIMATE · LÔI" },
  stormKing:         { theme: "thunder_oath", sfx: "ult_thunder", subtitle: "VƯƠNG QUYỀN BÃO GIÔNG", tintColor: "#fde047", badgeLabel: "ULTIMATE · LÔI" },
  stormSong:         { theme: "thunder_oath", sfx: "ult_thunder", subtitle: "KHÚC CA LÔI ĐÌNH", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · LÔI" },
  phantomTempest:    { theme: "thunder_oath", sfx: "ult_tempest", subtitle: "ẢO ẢNH CUỒNG PHONG", tintColor: "#818cf8", badgeLabel: "ULTIMATE · PHONG" },

  // Void / Eclipse
  finalEclipse:      { theme: "void_eclipse", sfx: "ult_eclipse", subtitle: "NHẬT THỰC TẬN THẾ", tintColor: "#c026d3", badgeLabel: "ULTIMATE · ÁM" },
  voidEclipse:       { theme: "void_eclipse", sfx: "ult_eclipse", subtitle: "NHẬT THỰC HƯ VÔ", tintColor: "#a855f7", badgeLabel: "ULTIMATE · HƯ VÔ" },
  voidPulse:         { theme: "void_eclipse", sfx: "ult_eclipse", subtitle: "XUNG ĐỘNG HƯ KHÔNG", tintColor: "#9333ea", badgeLabel: "ULTIMATE · HƯ VÔ" },
  oblivionPulse:     { theme: "void_eclipse", sfx: "ult_eclipse", subtitle: "SÓNG QUÊN LÃNG", tintColor: "#7e22ce", badgeLabel: "ULTIMATE · HƯ VÔ" },

  // Ice / Glacial
  glacialPrison:     { theme: "glacial_prison", sfx: "ult_ice", subtitle: "NGỤC TÙ BĂNG VĨNH CỬU", tintColor: "#7dd3fc", badgeLabel: "ULTIMATE · BĂNG" },
  iceAge:            { theme: "glacial_prison", sfx: "ult_ice", subtitle: "KỶ BĂNG HÀ", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · BĂNG" },
  absoluteZero:      { theme: "glacial_prison", sfx: "ult_ice", subtitle: "ĐỘ KHÔNG TUYỆT ĐỐI", tintColor: "#bae6fd", badgeLabel: "ULTIMATE · BĂNG" },

  // Dragon / Inferno
  dragonRoar:        { theme: "dragon_ascension", sfx: "ult_dragon", subtitle: "LONG HỐNG THIÊN ĐỊA", tintColor: "#ef4444", badgeLabel: "ULTIMATE · LONG" },
  ancientDragonRoar: { theme: "dragon_ascension", sfx: "ult_dragon", subtitle: "THÁI CỔ LONG HỐNG", tintColor: "#f97316", badgeLabel: "ULTIMATE · LONG" },
  dragonSlayer:      { theme: "dragon_ascension", sfx: "ult_dragon", subtitle: "ĐỒ LONG TRẢM", tintColor: "#dc2626", badgeLabel: "ULTIMATE · LONG" },
  dragonSummon:      { theme: "dragon_ascension", sfx: "ult_dragon", subtitle: "TRIỆU HỒI CỰ LONG", tintColor: "#f59e0b", badgeLabel: "ULTIMATE · LONG" },
  infernalCore:      { theme: "dragon_ascension", sfx: "ult_inferno", subtitle: "HẠT NHÂN ĐỊA NGỤC", tintColor: "#fb7185", badgeLabel: "ULTIMATE · HỎA" },
  tempestBlast:      { theme: "dragon_ascension", sfx: "ult_inferno", subtitle: "OANH TẠC BÃO LỬA", tintColor: "#f97316", badgeLabel: "ULTIMATE · HỎA" },

  // Starfall / Marksman Constellation
  starfall:          { theme: "starfall_constellation", sfx: "ult_starfall", subtitle: "MƯA SAO BĂNG", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · TINH" },
  constellationArrow:{ theme: "starfall_constellation", sfx: "ult_arrow", subtitle: "MŨI TÊN CHÒM SAO", tintColor: "#67e8f9", badgeLabel: "ULTIMATE · TIỄN" },
  volley:            { theme: "starfall_constellation", sfx: "ult_arrow", subtitle: "BÃO TIỄN PHỦ TRỜI", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · TIỄN" },
  trueShot:          { theme: "starfall_constellation", sfx: "ult_sniper", subtitle: "NHẤT TIỄN XUYÊN TÂM", tintColor: "#7dd3fc", badgeLabel: "ULTIMATE · XẠ" },
  deadEyeShot:       { theme: "starfall_constellation", sfx: "ult_sniper", subtitle: "TỬ NHÃN XẠ KÍCH", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · XẠ" },
  phantomArrow:      { theme: "starfall_constellation", sfx: "ult_arrow", subtitle: "MA TIỄN VÔ HÌNH", tintColor: "#a5b4fc", badgeLabel: "ULTIMATE · TIỄN" },
  hurricaneBarrage:  { theme: "starfall_constellation", sfx: "ult_arrow", subtitle: "CUỒNG PHONG LOẠN TIỄN", tintColor: "#22d3ee", badgeLabel: "ULTIMATE · TIỄN" },

  // Divine / Holy
  divineAscension:   { theme: "divine_ascension", sfx: "ult_divine", subtitle: "THẦN THÁNH THĂNG THIÊN", tintColor: "#fde047", badgeLabel: "ULTIMATE · THÁNH" },
  dawnRebirth:       { theme: "divine_ascension", sfx: "ult_divine", subtitle: "BÌNH MINH TÁI SINH", tintColor: "#fef08a", badgeLabel: "ULTIMATE · THÁNH" },
  judgment:          { theme: "divine_ascension", sfx: "ult_divine", subtitle: "THIÊN PHẠT TỐI THƯỢNG", tintColor: "#facc15", badgeLabel: "ULTIMATE · THÁNH" },
  divineWrath:       { theme: "divine_ascension", sfx: "ult_divine", subtitle: "CUỒNG NỘ THẦN QUANG", tintColor: "#fde047", badgeLabel: "ULTIMATE · THÁNH" },
  divineStrike:      { theme: "divine_ascension", sfx: "ult_divine", subtitle: "THÁNH QUANG TRẢM", tintColor: "#fbbf24", badgeLabel: "ULTIMATE · THÁNH" },
  resurrection:      { theme: "divine_ascension", sfx: "ult_divine", subtitle: "PHỤC SINH TỐI THƯỢNG", tintColor: "#fef08a", badgeLabel: "ULTIMATE · THÁNH" },
  florenImmunity:    { theme: "divine_ascension", sfx: "ult_divine", subtitle: "THÁNH VỆ BẤT DIỆT", tintColor: "#fde047", badgeLabel: "ULTIMATE · THÁNH" },

  // Cyber / Railgun / Mirror
  cyberRailgun:      { theme: "orbital_railgun", sfx: "ult_railgun", subtitle: "PHÁO QUANG TỬ QUỸ ĐẠO", tintColor: "#22d3ee", badgeLabel: "ULTIMATE · CYBER" },
  droneSalvo:        { theme: "orbital_railgun", sfx: "ult_railgun", subtitle: "LOẠT ĐẠN DRONE VỆ TINH", tintColor: "#06b6d4", badgeLabel: "ULTIMATE · CYBER" },
  overclock:         { theme: "orbital_railgun", sfx: "ult_railgun", subtitle: "QUÁ XUNG TỐI ĐA", tintColor: "#22d3ee", badgeLabel: "ULTIMATE · CYBER" },
  cyberGhost:        { theme: "orbital_railgun", sfx: "ult_railgun", subtitle: "BÓNG MA MẠNG LƯỚI", tintColor: "#67e8f9", badgeLabel: "ULTIMATE · CYBER" },
  mirrorRealm:       { theme: "orbital_railgun", sfx: "ult_prism", subtitle: "KÍNH GIỚI PHẢN CHIẾU", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · ẢO KÍNH" },
  infiniteMirror:    { theme: "orbital_railgun", sfx: "ult_prism", subtitle: "VÔ TẬN KÍNH ĐOẠN", tintColor: "#67e8f9", badgeLabel: "ULTIMATE · ẢO KÍNH" },

  // Time / Singularity
  infiniteLoop:      { theme: "time_singularity", sfx: "ult_singularity", subtitle: "VÒNG LẶP THỜI KHÔNG", tintColor: "#2dd4bf", badgeLabel: "ULTIMATE · THỜI" },
  singularityCollapse:{ theme: "time_singularity", sfx: "ult_singularity", subtitle: "SỤP ĐỔ KỲ DỊ", tintColor: "#a855f7", badgeLabel: "ULTIMATE · KỲ DỊ" },
  primordalCoil:     { theme: "time_singularity", sfx: "ult_singularity", subtitle: "VÒNG XOÁY NGUYÊN SƠ", tintColor: "#c084fc", badgeLabel: "ULTIMATE · THỜI" },
  primordialCoil:    { theme: "time_singularity", sfx: "ult_singularity", subtitle: "VÒNG XOÁY NGUYÊN SƠ", tintColor: "#c084fc", badgeLabel: "ULTIMATE · THỜI" },

  // Infinite Blade / Katana / Assassin
  infiniteBlade:     { theme: "infinite_blade", sfx: "ult_blade", subtitle: "VẠN KIẾM QUY TÔNG", tintColor: "#fbbf24", badgeLabel: "ULTIMATE · KIẾM" },
  rainDeath:         { theme: "infinite_blade", sfx: "ult_blade", subtitle: "CƠN MƯA TỬ THẦN", tintColor: "#f43f5e", badgeLabel: "ULTIMATE · KIẾM" },
  demonFlicker:      { theme: "infinite_blade", sfx: "ult_shadow", subtitle: "QUỶ ẢNH TÀN SÁT", tintColor: "#e879f9", badgeLabel: "ULTIMATE · ÁM" },
  whirlwind:         { theme: "infinite_blade", sfx: "ult_blade", subtitle: "CUỒNG PHONG VẠN TRẢM", tintColor: "#fbbf24", badgeLabel: "ULTIMATE · KIẾM" },
  phaseKill:         { theme: "infinite_blade", sfx: "ult_shadow", subtitle: "XUYÊN KHÔNG ĐOẠT MỆNH", tintColor: "#c084fc", badgeLabel: "ULTIMATE · ÁM" },

  // Naval / Pirate Broadside
  fullBroadside:     { theme: "naval_broadside", sfx: "ult_naval", subtitle: "KHAI HỎA TOÀN MẠN", tintColor: "#fb923c", badgeLabel: "ULTIMATE · HẠM ĐỘI" },
  siegeBombardment:  { theme: "naval_broadside", sfx: "ult_naval", subtitle: "PHÁO KÍCH VÂY HÃM", tintColor: "#f97316", badgeLabel: "ULTIMATE · PHÁO" },
  admiralCommand:    { theme: "naval_broadside", sfx: "ult_naval", subtitle: "HIỆU LỆNH ĐÔ ĐỐC", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · HẢI QUÂN" },
  maelstromBomb:     { theme: "naval_broadside", sfx: "ult_naval", subtitle: "ĐẠI PHÁO XOÁY NƯỚC", tintColor: "#fb923c", badgeLabel: "ULTIMATE · HẢI TẶC" },
  vortexCannon:      { theme: "naval_broadside", sfx: "ult_naval", subtitle: "PHÁO XOÁY HẢI VỰC", tintColor: "#f59e0b", badgeLabel: "ULTIMATE · PHÁO" },
  plunderAll:        { theme: "naval_broadside", sfx: "ult_naval", subtitle: "CƯỚP ĐOẠT TẤT CẢ", tintColor: "#fbbf24", badgeLabel: "ULTIMATE · HẢI TẶC" },
  blackFlag:         { theme: "naval_broadside", sfx: "ult_naval", subtitle: "CỜ ĐEN TỬ CHIẾN", tintColor: "#f43f5e", badgeLabel: "ULTIMATE · HẢI TẶC" },
  pirateKingDive:    { theme: "naval_broadside", sfx: "ult_naval", subtitle: "HẢI TẶC VƯƠNG OANH KÍCH", tintColor: "#f59e0b", badgeLabel: "ULTIMATE · HẢI TẶC" },
  navalRamming:      { theme: "naval_broadside", sfx: "ult_naval", subtitle: "CHIẾN HẠM XUNG PHONG", tintColor: "#f59e0b", badgeLabel: "ULTIMATE · HẢI QUÂN" },

  // Tsunami / Merfolk
  tsunamiRoar:       { theme: "leviathan_tsunami", sfx: "ult_tsunami", subtitle: "SÓNG THẦN GẦM THÉT", tintColor: "#06b6d4", badgeLabel: "ULTIMATE · HẢI TRIỀU" },
  seaSerpentSummon:  { theme: "leviathan_tsunami", sfx: "ult_tsunami", subtitle: "TRIỆU HỒI THỦY QUÁI", tintColor: "#22d3ee", badgeLabel: "ULTIMATE · HẢI TRIỀU" },
  tidalResurgence:   { theme: "leviathan_tsunami", sfx: "ult_tsunami", subtitle: "HẢI TRIỀU TÁI SINH", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · HẢI TRIỀU" },
  depthChargeStrike: { theme: "leviathan_tsunami", sfx: "ult_tsunami", subtitle: "THỦY LÔI HẢI VỰC", tintColor: "#0ea5e9", badgeLabel: "ULTIMATE · HẢI TRIỀU" },

  // World Tree / Moonlight Nature
  worldTreeBloom:    { theme: "world_tree_bloom", sfx: "ult_nature", subtitle: "THẾ GIỚI THỤ KHAI HOA", tintColor: "#4ade80", badgeLabel: "ULTIMATE · TỰ NHIÊN" },
  moonlightSurge:    { theme: "world_tree_bloom", sfx: "ult_sanctuary", subtitle: "NGUYỆT QUANG DÂNG TRÀO", tintColor: "#86efac", badgeLabel: "ULTIMATE · NGUYỆT" },

  // Plague / Curse
  pestilenceField:   { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "VÙNG DỊCH HẠCH CHẾT", tintColor: "#22c55e", badgeLabel: "ULTIMATE · DỊCH" },
  pandemicWave:      { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "SÓNG ĐẠI DỊCH", tintColor: "#84cc16", badgeLabel: "ULTIMATE · DỊCH" },
  plagueNova:        { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "ĐỘC BỘC PHÁT", tintColor: "#22c55e", badgeLabel: "ULTIMATE · DỊCH" },
  plagueExplosion:   { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "BÙNG NỔ ĐỘC TỐ", tintColor: "#4ade80", badgeLabel: "ULTIMATE · DỊCH" },
  apotheosisPlague:  { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "DỊCH THẦN GIÁNG LÂM", tintColor: "#a3e635", badgeLabel: "ULTIMATE · DỊCH" },
  infestationBurst:  { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "TRÙNG ĐỘC BỘC PHÁT", tintColor: "#22c55e", badgeLabel: "ULTIMATE · DỊCH" },
  doomCurse:         { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "NGUYỀN RỦA DIỆT VONG", tintColor: "#a855f7", badgeLabel: "ULTIMATE · NGUYỀN" },
  tombCurse:         { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "LỜI NGUYỀN CỔ MỘ", tintColor: "#c084fc", badgeLabel: "ULTIMATE · NGUYỀN" },
  graveTide:         { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "TRIỀU CƯỜNG NGHĨA ĐỊA", tintColor: "#9333ea", badgeLabel: "ULTIMATE · VONG" },
  graveyardMiasma:   { theme: "plague_apocalypse", sfx: "ult_plague", subtitle: "CHƯỚNG KHÍ NGHĨA ĐỊA", tintColor: "#9333ea", badgeLabel: "ULTIMATE · TỬ KHÍ" },
  spiritRequiem:     { theme: "divine_ascension", sfx: "ult_sanctuary", subtitle: "HỒN CA TĨNH LẶNG", tintColor: "#a5b4fc", badgeLabel: "ULTIMATE · LINH HỒN" },

  // Reaper / Soul
  abyssalHarvest:    { theme: "abyssal_scythe", sfx: "ult_reaper", subtitle: "LIỄM HỒN VỰC THẲM", tintColor: "#e11d48", badgeLabel: "ULTIMATE · TỬ THẦN" },
  undyingDance:      { theme: "abyssal_scythe", sfx: "ult_reaper", subtitle: "VŨ ĐIỆU BẤT TỬ", tintColor: "#f43f5e", badgeLabel: "ULTIMATE · HUYẾT" },
  soulRend:          { theme: "abyssal_scythe", sfx: "ult_reaper", subtitle: "XÉ NÁT LINH HỒN", tintColor: "#c084fc", badgeLabel: "ULTIMATE · HỒN" },
  soulSever:         { theme: "abyssal_scythe", sfx: "ult_reaper", subtitle: "TRẢM ĐOẠN LINH HỒN", tintColor: "#e879f9", badgeLabel: "ULTIMATE · HỒN" },

  // Cosmic Shatter
  cosmicShatter:     { theme: "cosmic_shatter", sfx: "ult_cosmic", subtitle: "VỠ VỤN VŨ TRỤ", tintColor: "#e879f9", badgeLabel: "ULTIMATE · VŨ TRỤ" },
  stormEclipse:      { theme: "cosmic_shatter", sfx: "ult_cosmic", subtitle: "NHẬT THỰC BÃO TỐ", tintColor: "#a855f7", badgeLabel: "ULTIMATE · TINH VÂN" },

  // Beast Roar / Claw / Frenzy
  berserkerRage:     { theme: "crimson_frenzy", sfx: "ult_beast", subtitle: "CUỒNG NỘ CHIẾN THẦN", tintColor: "#ef4444", badgeLabel: "ULTIMATE · CUỒNG" },
  tigerPounce:       { theme: "crimson_frenzy", sfx: "ult_beast", subtitle: "MÃNH HỔ VỒ MỒI", tintColor: "#f97316", badgeLabel: "ULTIMATE · THÚ" },
  ancestralRage:     { theme: "crimson_frenzy", sfx: "ult_beast", subtitle: "CƠN THỊNH NỘ TỔ TIÊN", tintColor: "#ef4444", badgeLabel: "ULTIMATE · THÚ" },

  // Vanguard Fortress / Seismic Slam / Shield
  fortressBreaker:   { theme: "crimson_frenzy", sfx: "ult_fortress", subtitle: "PHÁ VỠ PHÁO ĐÀI", tintColor: "#fbbf24", badgeLabel: "ULTIMATE · ĐỊA" },
  taunt:             { theme: "crimson_frenzy", sfx: "ult_fortress", subtitle: "CHIẾN HỐNG KHIÊU KHÍCH", tintColor: "#38bdf8", badgeLabel: "ULTIMATE · HỘ VỆ" },
  ksanKhienThanh:    { theme: "crimson_frenzy", sfx: "ult_fortress", subtitle: "KHIÊN THÁNH BẤT BẠI", tintColor: "#fbbf24", badgeLabel: "ULTIMATE · KHIÊN" },
  ironNest:          { theme: "crimson_frenzy", sfx: "ult_fortress", subtitle: "TỔ SẮT BẤT KHẢ XÂM", tintColor: "#94a3b8", badgeLabel: "ULTIMATE · THIẾT" },
}

type SkillCasterHint = Pick<BattleUnit, "origins" | "role" | "range" | "isBoss"> & {
  templateId?: string
}

function finalizeSpec(
  skillId: string,
  baseId: string,
  spec: SkillAnimSpec,
  caster?: SkillCasterHint,
): SkillAnimSpec {
  const ultProfile = ULTIMATE_PROFILES[baseId]
  const skillData = SKILLS[skillId] ?? SKILLS[baseId]
  const heroTemplate = caster?.templateId ? HEROES_BY_ID[caster.templateId] : undefined
  const isHeroSlot3Ult = !!heroTemplate && heroTemplate.skills?.[2] === baseId
  const isTrueUlt = !baseId.startsWith("b_") && (!!skillData?.ultimate || !!ultProfile || isHeroSlot3Ult)
  if (!isTrueUlt) return spec

  const heroUlt = !caster?.isBoss ? getHeroUltProfile(caster?.templateId) : undefined

  const fallbackTheme: UltCutsceneKind =
    spec.vfx === "thunder" ? "thunder_oath"
      : spec.vfx === "ice_shatter" ? "glacial_prison"
      : spec.vfx === "dragon_roar" ? "dragon_ascension"
      : spec.vfx === "fire_nova" ? "dragon_ascension"
      : spec.vfx === "holy_light" || spec.vfx === "resurrection" ? "divine_ascension"
      : spec.vfx === "poison_cloud" ? "plague_apocalypse"
      : spec.vfx === "cyber_blast" ? "orbital_railgun"
      : spec.vfx === "time_warp" ? "time_singularity"
      : spec.vfx === "cannon_blast" ? "naval_broadside"
      : spec.vfx === "arrow_volley" || spec.vfx === "arrow_shot" ? "starfall_constellation"
      : spec.vfx === "void_rift" || spec.vfx === "soul_drain" ? "void_eclipse"
      : spec.vfx === "bite_fangs" || spec.vfx === "claw_rake" ? "crimson_frenzy"
      : "infinite_blade"

  const fallbackSfx: SoundName =
    spec.vfx === "thunder" ? "ult_thunder"
      : spec.vfx === "ice_shatter" ? "ult_ice"
      : spec.vfx === "dragon_roar" ? "ult_dragon"
      : spec.vfx === "fire_nova" ? "ult_inferno"
      : spec.vfx === "holy_light" || spec.vfx === "resurrection" ? "ult_divine"
      : spec.vfx === "poison_cloud" ? "ult_plague"
      : spec.vfx === "cyber_blast" ? "ult_railgun"
      : spec.vfx === "time_warp" ? "ult_singularity"
      : spec.vfx === "cannon_blast" ? "ult_naval"
      : spec.vfx === "arrow_volley" || spec.vfx === "arrow_shot" ? "ult_arrow"
      : spec.vfx === "void_rift" || spec.vfx === "soul_drain" ? "ult_eclipse"
      : spec.vfx === "shadow_step" ? "ult_shadow"
      : spec.vfx === "bite_fangs" || spec.vfx === "claw_rake" ? "ult_beast"
      : spec.vfx === "earth_quake" ? "ult_fortress"
      : "ult_blade"

  const prof: UltProfile = ultProfile ?? {
    theme: heroUlt?.fallbackTheme ?? fallbackTheme,
    sfx: heroUlt?.sfx ?? fallbackSfx,
    subtitle: heroUlt?.subtitle ?? "TUYỆT KỸ TỐI THƯỢNG",
  }

  // If this is the hero's primary signature ultimate (or no distinct bonus-ult subtitle), use hero's bespoke title & palette
  const useHeroSignatureCopy = !!heroUlt && (isHeroSlot3Ult || !ultProfile)

  const resolvedTheme = heroUlt?.fallbackTheme ?? prof.theme
  return {
    ...spec,
    sfx: heroUlt?.sfx ?? prof.sfx,
    isBossOrUlt: true,
    isUlt: true,
    ultTheme: resolvedTheme,
    freezeStyle: resolveUltFreezeStyle(resolvedTheme, heroUlt?.heroId),
    heroUltId: heroUlt?.heroId,
    cutInLayout: heroUlt?.cutInLayout,
    secondaryColor: heroUlt?.secondaryColor,
    ultSubtitle: useHeroSignatureCopy ? heroUlt.subtitle : prof.subtitle,
    tintColor: heroUlt?.primaryColor ?? prof.tintColor ?? spec.tintColor,
    badgeLabel: heroUlt?.badgeLabel ?? prof.badgeLabel ?? spec.badgeLabel,
  }
}

// ── Skill ID -> VFX + Projectile + Sound mapping ─────────────────────────────
export function resolveSkillAnimation(
  skillId: string,
  caster?: SkillCasterHint,
): SkillAnimSpec {
  const baseId = skillId.replace(/_evo$/, "")
  const isEvo = skillId.endsWith("_evo")
  const isBoss = !!caster?.isBoss
  const fin = (spec: SkillAnimSpec) => finalizeSpec(skillId, baseId, spec, caster)

  // 1. Boss skills (Raid Boss + Boss stages)
  switch (baseId) {
    case "b_meteor":
    case "b_ignite":
      return { vfx: "boss_inferno", projectile: "fireball", sfx: "boss_skill", isBossOrUlt: true, ultTheme: "dragon_ascension", tintColor: "#f97316", badgeLabel: "THIÊN HỎA" }
    case "b_void_bolt":
    case "b_void_rift":
    case "b_nova":
    case "b_terrify":
      return { vfx: "boss_abyss", projectile: "shadow", sfx: "boss_skill", isBossOrUlt: true, ultTheme: "void_eclipse", tintColor: "#c026d3", badgeLabel: "HƯ KHÔNG" }
    case "b_slow":
    case "b_blind_wave":
      return { vfx: "boss_frost", projectile: "frost", sfx: "skill_ice", isBossOrUlt: true, ultTheme: "glacial_prison", tintColor: "#38bdf8", badgeLabel: "BĂNG HÀ" }
    case "b_storm_slash":
    case "b_stun_strike":
      return { vfx: "boss_storm", projectile: "lightning", sfx: "skill_lightning", isBossOrUlt: true, ultTheme: "thunder_oath", tintColor: "#fde047", badgeLabel: "LÔI ĐÌNH" }
    case "b_poison_mist":
      return { vfx: "boss_plague", projectile: "venom", sfx: "skill_dark", isBossOrUlt: true, ultTheme: "plague_apocalypse", tintColor: "#4ade80", badgeLabel: "DỊCH ĐỘC" }
    case "b_execute":
    case "b_cleave":
    case "b_bleed_rake":
      return {
        vfx: baseId === "b_bleed_rake" ? "claw_rake" : "boss_reaper",
        projectile: baseId === "b_bleed_rake" ? "claw_slash" : "blade_wave",
        sfx: baseId === "b_bleed_rake" ? "claw" : "boss_skill",
        isBossOrUlt: true,
        ultTheme: "abyssal_scythe",
        tintColor: "#e11d48",
        badgeLabel: "TỬ THẦN",
      }
    case "b_soul_drain":
      return { vfx: "soul_drain", projectile: "shadow", sfx: "skill_dark", isBossOrUlt: true, ultTheme: "abyssal_scythe", tintColor: "#a855f7", badgeLabel: "HÚT HỒN" }
    case "b_earthquake":
    case "b_smash":
    case "b_barrage":
      return {
        vfx: baseId === "b_earthquake" ? "earth_quake" : "slash_heavy",
        projectile: baseId === "b_barrage" ? "cannon" : "blade_wave",
        sfx: "boss_skill",
        isBossOrUlt: baseId !== "b_smash",
        ultTheme: baseId === "b_barrage" ? "naval_broadside" : "crimson_frenzy",
        tintColor: "#f59e0b",
        badgeLabel: "CUỒNG NỘ",
      }
    case "b_enrage":
    case "b_iron_skin":
    case "b_berserk":
    case "b_weaken":
      return { vfx: baseId === "b_weaken" ? "debuff" : "buff", projectile: null, sfx: baseId === "b_weaken" ? "debuff" : "boss_skill", isBossOrUlt: true, ultTheme: "crimson_frenzy", tintColor: "#fbbf24", badgeLabel: "UY ÁP BOSS" }
  }

  // 2. Beastkin / Feral Bite & Claw skills
  switch (baseId) {
    case "feralLeap":
    case "tigerPounce":
    case "ancestralRage":
      return fin({ vfx: "bite_fangs", projectile: "claw_slash", sfx: "bite", isBossOrUlt: baseId === "ancestralRage" || isEvo, tintColor: "#ef4444", badgeLabel: "THÚ TÍNH" })
    case "woundDeepen":
    case "packHowl":
    case "berserkerRage":
    case "bloodFrenzy":
      return fin({ vfx: "claw_rake", projectile: "claw_slash", sfx: "claw", isBossOrUlt: baseId === "bloodFrenzy" || isEvo, tintColor: "#f97316", badgeLabel: "CUỒNG TRẢO" })
    case "bleedSlash":
      return fin({ vfx: "bleed_splash", projectile: "blade_wave", sfx: "slash", isBossOrUlt: isEvo, tintColor: "#e11d48", badgeLabel: "HUYẾT TRẢM" })
  }

  // 3. Marksman / Bow / Arrow projectile skills
  switch (baseId) {
    case "pierceShot":
    case "trueShot":
    case "windArrow":
    case "phantomArrow":
    case "deadEyeShot":
      return fin({ vfx: "arrow_shot", projectile: "arrow", sfx: "bow", isBossOrUlt: isEvo, tintColor: "#38bdf8", badgeLabel: "XUYÊN TIỄN" })
    case "volley":
    case "rapidFire":
    case "galeShot":
    case "constellationArrow":
    case "starfall":
    case "stormBarrage":
    case "hurricaneBarrage":
    case "starRain":
      return fin({ vfx: "arrow_volley", projectile: "arrow", sfx: "bow", isBossOrUlt: baseId === "starfall" || baseId === "constellationArrow" || baseId === "hurricaneBarrage" || isEvo, tintColor: "#22d3ee", badgeLabel: "MƯA TÊN" })
  }

  // 4. Pirate / Navy Cannon & Cutlass skills
  switch (baseId) {
    case "cannonBlast":
    case "broadsideCannon":
    case "fullBroadside":
    case "siegeBombardment":
    case "powderKeg":
    case "scatterBomb":
    case "maelstromBomb":
    case "depthChargeStrike":
    case "vortexCannon":
    case "grapeShot":
    case "armorPiercingShell":
    case "ricochetSlug":
      return fin({ vfx: "cannon_blast", projectile: "cannon", sfx: "cannon", isBossOrUlt: baseId === "fullBroadside" || baseId === "siegeBombardment" || baseId === "maelstromBomb" || isEvo, tintColor: "#fb923c", badgeLabel: "PHÁO KÍCH" })
    case "cutlassSlash":
    case "plunderAll":
    case "pirateKingDive":
    case "disciplinedStrike":
    case "anchorSmash":
    case "navalRamming":
      return fin({ vfx: "slash_heavy", projectile: "blade_wave", sfx: "slash", isBossOrUlt: baseId === "pirateKingDive" || baseId === "navalRamming" || isEvo, tintColor: "#f59e0b", badgeLabel: "HẢI CHIẾN" })
    case "blackFlag":
    case "admiralCommand":
    case "ironDiscipline":
    case "navalBlockade":
    case "coralBarrier":
    case "scaleArmorBuff":
      return fin({ vfx: "shield_gain", projectile: null, sfx: "shield_block", isBossOrUlt: baseId === "admiralCommand", tintColor: "#38bdf8", badgeLabel: "CHIẾN LỆNH" })
  }

  // 5. Merfolk / Water / Frost skills
  switch (baseId) {
    case "tidalStrike":
    case "riptideCleaver":
    case "deepCurrentDash":
    case "tsunamiRoar":
    case "seaSerpentSummon":
    case "tidalResurgence":
    case "abyssalSong":
    case "inkCloud":
      return fin({ vfx: "ice_shatter", projectile: "frost", sfx: "skill_ice", isBossOrUlt: baseId === "tsunamiRoar" || baseId === "seaSerpentSummon" || isEvo, tintColor: "#06b6d4", badgeLabel: "HẢI TRIỀU" })
    case "iceLance":
    case "iceAge":
    case "glacialTrap":
    case "frozenField":
    case "glacialPrison":
    case "absoluteZero":
      return fin({ vfx: "ice_shatter", projectile: "frost", sfx: "skill_ice", isBossOrUlt: baseId === "iceAge" || baseId === "absoluteZero" || baseId === "glacialPrison" || isEvo, tintColor: "#7dd3fc", badgeLabel: "BĂNG GIÁ" })
  }

  // 6. Fire / Dragon skills
  switch (baseId) {
    case "fireball":
    case "infernalCore":
    case "arcaneNova":
    case "arcaneBolt":
    case "meteor":
    case "tempestBlast":
      return fin({ vfx: "fire_nova", projectile: "fireball", sfx: "skill_fire", isBossOrUlt: baseId === "meteor" || baseId === "tempestBlast" || isEvo, tintColor: "#f97316", badgeLabel: "HỎA DIỆM" })
    case "dragonRoar":
    case "dragonBreath":
    case "ancientDragonRoar":
    case "dragonSlayer":
    case "dragonSummon":
    case "dragonScaleMoult":
      return fin({ vfx: "dragon_roar", projectile: "fireball", sfx: "skill_fire", isBossOrUlt: true, tintColor: "#ef4444", badgeLabel: "LONG TỘC" })
  }

  // 7. Storm / Lightning skills
  switch (baseId) {
    case "chainLightning":
    case "thunderOath":
    case "thunderMantle":
    case "stormjudgment":
    case "stormEclipse":
    case "thunderCyclone":
    case "cycloneStrike":
    case "galeSlash":
    case "stormKing":
    case "stormSong":
    case "phantomTempest":
      return fin({ vfx: "thunder", projectile: "lightning", sfx: "skill_lightning", isBossOrUlt: baseId === "thunderOath" || baseId === "stormEclipse" || baseId === "stormKing" || isEvo, tintColor: "#fde047", badgeLabel: "THIÊN LÔI" })
  }

  // 8. Plague / Poison skills
  switch (baseId) {
    case "poisonDart":
    case "plagueCloud":
    case "plaguePulse":
    case "plagueNova":
    case "pestilenceField":
    case "pandemicWave":
    case "venomBlade":
    case "plagueExplosion":
    case "apotheosisPlague":
    case "infestationBurst":
    case "blightDetonation":
    case "necroticPulse":
    case "graveyardMiasma":
      return fin({ vfx: "poison_cloud", projectile: "venom", sfx: "dot_poison", isBossOrUlt: baseId === "plagueNova" || baseId === "apotheosisPlague" || baseId === "graveyardMiasma" || isEvo, tintColor: "#22c55e", badgeLabel: "ĐỘC DƯỢC" })
  }

  // 9. Void / Shadow / Soul Drain skills
  switch (baseId) {
    case "voidRift":
    case "voidPulse":
    case "finalEclipse":
    case "voidEclipse":
    case "oblivionPulse":
    case "singularityCollapse":
    case "soulRend":
    case "abyssalHarvest":
    case "doomCurse":
    case "tombCurse":
    case "nightmareStep":
    case "graveTide":
    case "undeadArmy":
    case "demonFlicker":
    case "primordalCoil":
    case "primordialCoil":
      return fin({ vfx: "void_rift", projectile: "shadow", sfx: "skill_dark", isBossOrUlt: true, tintColor: "#a855f7", badgeLabel: "HƯ VÔ" })
    case "soulDrain":
    case "soulSiphon":
    case "soulChain":
    case "soulHarvest":
    case "deathMark":
    case "soulSever":
    case "spiritRequiem":
      return fin({ vfx: "soul_drain", projectile: "shadow", sfx: "skill_dark", isBossOrUlt: baseId === "spiritRequiem" || isEvo, tintColor: "#c084fc", badgeLabel: "ĐOẠT HỒN" })
    case "shadowStrike":
    case "phantomStep":
    case "phantomShroud":
    case "phantomEcho":
    case "smokeBomb":
    case "outlawAmbush":
    case "phaseKill":
    case "mirrorKill":
      return fin({ vfx: "shadow_step", projectile: "blade_wave", sfx: "slash", isBossOrUlt: baseId === "phaseKill" || isEvo, tintColor: "#8b5cf6", badgeLabel: "ÁM SÁT" })
  }

  // 10. Sword / Physical Slash / Tank / Ksan / Floren
  switch (baseId) {
    case "slash":
    case "doubleStrike":
    case "whirlwind":
    case "executioner":
    case "bladeDance":
    case "infiniteBlade":
    case "rainDeath":
    case "undyingDance":
    case "cosmicShatter":
    case "florenJab":
    case "florenSlash":
    case "ksanInovar":
    case "ksanChanBoDe":
    case "ksanDapVoNitro":
    case "grapplingHook":
      return fin({
        vfx: baseId === "bladeDance" || baseId === "doubleStrike" || baseId === "rainDeath" ? "multi_hit" : "slash_heavy",
        projectile: "blade_wave",
        sfx: isBoss ? "boss_skill" : "slash",
        isBossOrUlt: baseId === "executioner" || baseId === "infiniteBlade" || baseId === "ksanDapVoNitro" || isEvo,
        tintColor: "#fbbf24",
        badgeLabel: "KIẾM KHÍ",
      })
    case "shieldBash":
    case "ironBulwark":
    case "taunt":
    case "fortressBreaker":
    case "immovableStance":
    case "ksanThethy":
    case "ksanAnhHungKhien":
    case "ksanBucTuongPhongHo":
    case "ksanKhienThanh":
    case "ironNest":
      return fin({
        vfx: baseId === "shieldBash" || baseId === "fortressBreaker" ? "earth_quake" : "shield_gain",
        projectile: null,
        sfx: "shield_block",
        isBossOrUlt: baseId === "ksanKhienThanh" || isEvo,
        tintColor: "#38bdf8",
        badgeLabel: "HỘ VỆ",
      })
    case "earthquake":
      return fin({ vfx: "earth_quake", projectile: null, sfx: "attack_heavy", isBossOrUlt: true, tintColor: "#d97706", badgeLabel: "ĐỊA CHẤN" })
  }

  // 11. Cyber / Tech / Time
  switch (baseId) {
    case "cyberRailgun":
    case "cyberOverdrive":
    case "nanotechStrike":
    case "overclock":
    case "manaShatter":
    case "spellMirror":
    case "mirrorRealm":
    case "droneSalvo":
    case "cyberGhost":
    case "infiniteMirror":
      return fin({ vfx: "cyber_blast", projectile: "lightning", sfx: "skill_lightning", isBossOrUlt: baseId === "cyberRailgun" || baseId === "mirrorRealm" || isEvo, tintColor: "#22d3ee", badgeLabel: "QUANG LASER" })
    case "infiniteLoop":
      return fin({ vfx: "time_warp", projectile: "holy", sfx: "skill", isBossOrUlt: true, tintColor: "#2dd4bf", badgeLabel: "THỜI KHÔNG" })
  }

  // 12. Holy / Heal / Support
  switch (baseId) {
    case "heal":
    case "groupHeal":
      return fin({ vfx: "heal", projectile: null, sfx: "heal", isBossOrUlt: isEvo, tintColor: "#4ade80", badgeLabel: "HỒI PHỤC" })
    case "resurrection":
    case "worldTreeBloom":
    case "dawnRebirth":
    case "florenImmunity":
      return fin({ vfx: "resurrection", projectile: "holy", sfx: "skill_holy", isBossOrUlt: true, tintColor: "#fde047", badgeLabel: "THẦN THÁNH" })
    case "judgment":
    case "divineWrath":
    case "divineAscension":
    case "divineStrike":
    case "holyBarrier":
    case "prayerShield":
    case "moonlightSurge":
    case "blessing":
    case "cleanse":
      return fin({ vfx: "holy_light", projectile: "holy", sfx: "skill_holy", isBossOrUlt: baseId === "judgment" || baseId === "divineWrath" || baseId === "divineAscension" || isEvo, tintColor: "#fef08a", badgeLabel: "ÁNH SÁNG" })
  }

  // Fallback uses caster origins / role so every skill still looks appropriate
  return fin(resolveBasicAttackAnimation(caster))
}

export function resolveBasicAttackAnimation(
  attacker?: Pick<BattleUnit, "origins" | "role" | "range" | "isBoss">,
): SkillAnimSpec {
  const origins = attacker?.origins ?? []
  const role = attacker?.role ?? "warrior"
  const range = attacker?.range ?? "melee"

  if (origins.includes("beastkin")) {
    return {
      vfx: role === "assassin" ? "claw_rake" : "bite_fangs",
      projectile: "claw_slash",
      sfx: role === "assassin" ? "claw" : "bite",
      isBossOrUlt: false,
      tintColor: "#ef4444",
      badgeLabel: "CẮN XÉ",
    }
  }
  if ((origins.includes("pirate") || origins.includes("navy")) && range === "ranged") {
    return {
      vfx: "cannon_blast",
      projectile: "cannon",
      sfx: "cannon",
      isBossOrUlt: false,
      tintColor: "#fb923c",
      badgeLabel: "PHÁO KÍCH",
    }
  }
  if (role === "marksman" || (range === "ranged" && role !== "mage" && role !== "support")) {
    return {
      vfx: "arrow_shot",
      projectile: "arrow",
      sfx: "bow",
      isBossOrUlt: false,
      tintColor: "#38bdf8",
      badgeLabel: "BẮN TÊN",
    }
  }
  if (role === "mage" || role === "support") {
    const isShadow = origins.includes("demon") || origins.includes("phantom") || origins.includes("undead") || origins.includes("void")
    const isPlague = origins.includes("plague")
    return {
      vfx: isPlague ? "poison_cloud" : isShadow ? "skill_dark" : "skill",
      projectile: isPlague ? "venom" : isShadow ? "shadow" : role === "support" ? "holy" : "fireball",
      sfx: isShadow ? "skill_dark" : role === "support" ? "skill_holy" : "skill",
      isBossOrUlt: false,
      tintColor: isPlague ? "#4ade80" : isShadow ? "#a855f7" : "#38bdf8",
      badgeLabel: "MA PHÁP",
    }
  }
  if (attacker?.isBoss) {
    return {
      vfx: "claw_rake",
      projectile: "blade_wave",
      sfx: "attack_heavy",
      isBossOrUlt: false,
      tintColor: "#f43f5e",
      badgeLabel: "TRỌNG KÍCH",
    }
  }
  return {
    vfx: "attack",
    projectile: null,
    sfx: "slash",
    isBossOrUlt: false,
    tintColor: "#fbbf24",
    badgeLabel: "CHÉM",
  }
}
