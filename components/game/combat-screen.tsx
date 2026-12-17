"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useCallback, memo, startTransition, forwardRef, useImperativeHandle, type CSSProperties } from "react"
import { useGame, useGameSelector, useGameActions, getUnlockedTeamSlots, getTeamSlotUnlockStage } from "@/lib/game/state/store"
import { canCastSkill, warFireStage, warFireDmgPct, warFireHealReduction, WAR_FIRE_START_ROUND, WAR_FIRE_MAX_STAGE } from "@/lib/game/engine/combat"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { RARITY_BG_CLASS, RARITY_LABEL, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useAvatar } from "@/hooks/use-avatar"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound, useMusicPlayer } from "@/hooks/use-sound"
import { getGameSettings, useGameSettings } from "@/lib/game/settings"
import { SettingsModal } from "@/components/game/settings-modal"
import { FpsBadge } from "@/components/game/fps-badge"
import type { VfxEvent } from "@/hooks/use-vfx"
import { preloadAvatars } from "@/lib/game/avatar/avatar-cache"
import { preloadUltSpriteSheets } from "@/lib/game/vfx/ult-sprites"
import {
  resolveCelestialDomain,
  isCelestialRarityHero,
  getCelestialUltTiming,
  preloadCelestialDomainBackdrops,
  type CelestialDomainSpec,
} from "@/lib/game/vfx/celestial-domains"
import {
  CelestialDomainBackdrop,
  CelestialImpactFrameBurst,
  CelestialAmbientCanvas,
} from "@/components/game/celestial-domain-overlay"
import { CombatArenaCanvas, type CombatArenaCanvasHandle } from "@/components/game/combat-arena-canvas"
import { MobaHpBar } from "@/components/game/moba-hp-bar"
import {
  parseCombatLogLine,
  resolveSkillAnimation,
  resolveBasicAttackAnimation,
  getDamageFloatStyle,
  type SkillAnimSpec,
  type ProjectileKind,
  type UltCutsceneKind,
  type CutInLayout,
} from "@/lib/game/vfx/skill-vfx-map"
import {
  Sword, Shield, Sparkles, Crosshair, Heart, Zap,
  FlaskConical, X, Wind, Swords, ChevronRight,
  AlertTriangle, Star, ChevronDown, Settings,
  BarChart2, ScrollText, Eye, Info, Dna,
  ArrowUp, ArrowDown, Crown, Skull, Target, HeartHandshake,
  Flame, Snowflake, Sun, Moon, Anchor, Waves, Leaf, Clock, Orbit,
} from "lucide-react"
import { TrainingToolbar } from "@/components/game/training-toolbar"
import { PASSIVES, SKILLS } from "@/lib/game/data/skills"
import { ALL_BY_ID as ALL_BLESSINGS_BY_ID } from "@/lib/game/data/blessings"
import { ORIGIN_LABEL, ROLE_LABEL as FACTION_ROLE_LABEL } from "@/lib/game/data/factions"
import { SkillEmblem } from "@/components/game/skill-emblem"
import { ItemArtwork } from "@/components/game/item-artwork"
import { ItemDetailPanel } from "@/components/game/item-detail-panel"
import { INDIE_ART } from "@/components/game/indie-art"
import type { BattleUnit, Rarity, Skill } from "@/lib/game/types"

const ROLE_ICON = {
  warrior: Sword, assassin: Zap, mage: Sparkles,
  marksman: Crosshair, tank: Shield, support: Heart,
}
const ROLE_LABEL: Record<string, string> = {
  warrior: "Đấu Sĩ", assassin: "Sát Thủ", mage: "Pháp Sư",
  marksman: "Xạ Thủ", tank: "Vệ Binh", support: "Trợ Thủ",
}

function hpFillClass(pct: number): string {
  if (pct > 0.6) return "hp-fill-high"
  if (pct > 0.3) return "hp-fill-mid"
  return "hp-fill-low"
}
// ── Status effect descriptions for tooltip popup ─────────────────────────────
const STATUS_DESCRIPTIONS: Record<string, { name: string; icon: string; desc: string; type: "buff" | "debuff" | "neutral" }> = {
  burn:    { name: "Bỏng",        icon: "🔥", desc: "Mất HP phép thuật mỗi lượt. Không cộng dồn. Giảm 40% hồi máu nhận vào; mạnh hơn khi HP mục tiêu cao.", type: "debuff" },
  poison:  { name: "Độc",         icon: "☠",  desc: "Gây sát thương chuẩn mỗi lượt. Có thể cộng dồn, mỗi tầng tăng 30% sát thương.", type: "debuff" },
  bleed:   { name: "Chảy Máu",   icon: "🩸", desc: "Gây sát thương vật lý xuyên giáp mỗi lượt. Không cộng dồn, tăng dần +25% mỗi lượt.", type: "debuff" },
  stun:    { name: "Choáng",      icon: "💫", desc: "Bị bỏ qua lượt, không thể hành động.", type: "debuff" },
  shield:  { name: "Khiên",       icon: "🛡", desc: "Hấp thụ sát thương nhận vào theo % HP tối đa.", type: "buff" },
  taunt:   { name: "Khiêu Khích", icon: "📣", desc: "70% cơ hội buộc kẻ địch tấn công vào đơn vị này.", type: "buff" },
  regen:   { name: "Hồi Phục",    icon: "💚", desc: "Hồi HP mỗi lượt dựa trên % HP tối đa.", type: "buff" },
  atkUp:   { name: "Tăng Công",   icon: "⬆", desc: "Tăng sát thương vật lý và phép thuật gây ra.", type: "buff" },
  atkDown: { name: "Giảm Công",   icon: "⬇", desc: "Giảm sát thương vật lý và phép thuật gây ra.", type: "debuff" },
  defUp:   { name: "Tăng Giáp",   icon: "🔰", desc: "Tăng giáp phòng thủ, giảm sát thương vật lý nhận vào.", type: "buff" },
  defDown: { name: "Giảm Giáp",   icon: "⚠", desc: "Giảm giáp phòng thủ, tăng sát thương vật lý nhận vào.", type: "debuff" },
  spdUp:   { name: "Tăng Tốc",    icon: "💨", desc: "Tăng tốc độ hành động và cơ hội ra đòn sớm hơn.", type: "buff" },
  spdDown: { name: "Giảm Tốc",    icon: "🐢", desc: "Giảm tốc độ hành động, chậm thứ tự ra đòn.", type: "debuff" },
  warFire: { name: "Chiến Hỏa",   icon: "⚔️🔥", desc: "Lửa chiến trường leo thang! Gây sát thương chuẩn mỗi vòng và giảm hiệu quả hồi máu. Không thể xóa bỏ.", type: "debuff" },
}

const STATUS_COLOR: Record<string, string> = {
  burn: "bg-[#e05d4e]/20 border-[#e05d4e]/50 text-[#f2a096]",
  poison: "bg-[#78cca1]/20 border-[#78cca1]/50 text-[#9ae0bc]",
  bleed: "bg-[#e05d4e]/22 border-[#e05d4e]/55 text-[#f4b0a8]",
  stun: "bg-[#e2b154]/20 border-[#e2b154]/50 text-[#f8de7e]",
  shield: "bg-[#7ab6e8]/20 border-[#7ab6e8]/50 text-[#a8d0ee]",
  taunt: "bg-[#e8a87c]/20 border-[#e8a87c]/55 text-[#f4c6a4]",
  regen: "bg-[#78cca1]/20 border-[#78cca1]/50 text-[#9ae0bc]",
  atkUp: "bg-[#e8a87c]/20 border-[#e8a87c]/50 text-[#f4c6a4]",
  atkDown: "bg-[#e05d4e]/20 border-[#e05d4e]/50 text-[#f2a096]",
  defUp: "bg-[#7ab6e8]/20 border-[#7ab6e8]/50 text-[#a8d0ee]",
  defDown: "bg-[#e05d4e]/20 border-[#e05d4e]/50 text-[#f2a096]",
  spdUp: "bg-[#e2b154]/20 border-[#e2b154]/50 text-[#f8de7e]",
  spdDown: "bg-slate-500/20 border-slate-500/50 text-slate-300",
  warFire: "bg-[#e05d4e]/30 border-[#e05d4e]/75 text-[#fde2dc] status-warfire",
}
const STATUS_ICON: Record<string, string> = {
  burn: "🔥", poison: "☠", bleed: "🩸", stun: "💫",
  shield: "🛡", taunt: "📣", regen: "💚", atkUp: "⬆", atkDown: "⬇",
  defUp: "🔰", defDown: "⚠", spdUp: "💨", spdDown: "🐢",
  warFire: "⚔️🔥",
}
function hpBarColor(pct: number): string {
  if (pct > 0.6) return "bg-emerald-500"
  if (pct > 0.3) return "bg-amber-500"
  return "bg-rose-500"
}

function fmtShortNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}k`
  return n.toLocaleString()
}

// ── Damage Stats ─────────────────────────────────────────────────────────────
interface DmgStat { uid: string; name: string; side: "player" | "enemy"; dmg: number; heal: number; taken: number; rarity: string }

const DamageStatsPanel = memo(function DamageStatsPanel({ units, dmgMap }: {
  units: BattleUnit[]
  dmgMap: Record<string, { dmg: number; heal: number; taken: number }>
}) {
  const stats: DmgStat[] = units.map(u => ({
    uid: u.uid,
    name: u.name.split(" ")[0],
    side: u.side as "player" | "enemy",
    dmg: dmgMap[u.uid]?.dmg ?? 0,
    heal: dmgMap[u.uid]?.heal ?? 0,
    taken: dmgMap[u.uid]?.taken ?? 0,
    rarity: u.rarity,
  }))

  const playerStats = stats.filter(s => s.side === "player").sort((a, b) => b.dmg - a.dmg)
  const enemyStats  = stats.filter(s => s.side === "enemy").sort((a, b) => b.dmg - a.dmg)
  const maxDmg = Math.max(...stats.map(s => s.dmg), 1)
  const maxTaken = Math.max(...stats.map(s => s.taken), 1)

  const Row = ({ s }: { s: DmgStat }) => (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between gap-1">
        <span className={cn("text-[10px] font-sans font-bold truncate max-w-[82px]", RARITY_TEXT_CLASS[s.rarity as Rarity])}>
          {s.name}
        </span>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {s.heal > 0 && (
            <span className="text-[10px] text-[#78cca1] font-mono">+{s.heal.toLocaleString()}💚</span>
          )}
          {s.taken > 0 && (
            <span className="text-[10px] text-[#7ab6e8] font-mono">↙{s.taken.toLocaleString()}🛡</span>
          )}
          <span className={cn("text-[10px] font-mono font-bold", s.side === "player" ? "text-[#e8a87c]" : "text-[#e05d4e]")}>
            {s.dmg.toLocaleString()}⚔
          </span>
        </div>
      </div>
      {/* Dealt bar */}
      <div className="h-1 bg-muted/40 rounded-full overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-[width] duration-300", s.side === "player" ? "bg-[#e8a87c]" : "bg-[#e05d4e]")}
          style={{ width: `${(s.dmg / maxDmg) * 100}%` }}
        />
      </div>
      {/* Taken bar */}
      {s.taken > 0 && (
        <div className="h-0.5 bg-muted/30 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-[#7ab6e8]/75 transition-[width] duration-300"
            style={{ width: `${(s.taken / maxTaken) * 100}%` }}
          />
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-2.5 px-2.5 py-2">
      {/* Legend */}
      <div className="flex items-center gap-3 text-[10px] text-muted-foreground border-b border-border/30 pb-1.5">
        <span className="flex items-center gap-0.5"><span className="inline-block w-2 h-1 rounded bg-[#e8a87c] mr-0.5"/>⚔ Gây ra</span>
        <span className="flex items-center gap-0.5"><span className="inline-block w-2 h-0.5 rounded bg-[#7ab6e8]/75 mr-0.5"/>🛡 Nhận vào</span>
        <span className="flex items-center gap-0.5 text-[#78cca1]">💚 Hồi máu</span>
      </div>
      {/* Player team */}
      <div>
        <p className="text-[10px] uppercase tracking-wider text-[#f8de7e]/80 font-sans font-bold mb-1.5 flex items-center gap-1">
          <Shield className="size-3" />Đồng minh
        </p>
        <div className="space-y-1.5">
          {playerStats.map(s => <Row key={s.uid} s={s} />)}
          {playerStats.length === 0 && <p className="text-[10px] text-muted-foreground italic">–</p>}
        </div>
      </div>
      {/* Enemy team */}
      <div>
        <p className="text-[10px] uppercase tracking-wider text-[#e05d4e]/85 font-sans font-bold mb-1.5 flex items-center gap-1">
          <Sword className="size-3" />Kẻ địch
        </p>
        <div className="space-y-1.5">
          {enemyStats.map(s => <Row key={s.uid} s={s} />)}
          {enemyStats.length === 0 && <p className="text-[10px] text-muted-foreground italic">–</p>}
        </div>
      </div>
    </div>
  )
})

// ── Turn Order Preview (Portrait Timeline) ───────────────────────────────────
const TurnOrderChip = memo(function TurnOrderChip({ unit, isActive }: { unit: BattleUnit; isActive: boolean }) {
  const Icon = ROLE_ICON[unit.role] || Sword
  const tpl = !unit.isDummy ? HEROES_BY_ID[unit.templateId] : undefined
  const avatarSrc = useAvatar(tpl ? {
    templateId: unit.templateId, name: unit.name, role: unit.role,
    rarity: unit.rarity, origins: unit.origins, isEnemy: unit.side === "enemy", flavor: tpl.flavor,
  } : null)
  const isUltReady = unit.energy >= unit.energyMax
  const dead = unit.hp <= 0

  return (
    <div className={cn(
      "turn-order-chip flex items-center gap-1 pl-0.5 pr-1.5 sm:pl-1 sm:pr-2 py-0.5 rounded-lg border flex-shrink-0 transition-transform duration-200",
      isActive
        ? "turn-order-chip--active scale-[1.04]"
        : unit.side === "enemy"
          ? "turn-order-chip--enemy"
          : "turn-order-chip--ally",
      dead && "opacity-30 grayscale",
    )}>
      {isActive && <ChevronRight className="size-2.5 sm:size-3 text-amber-300 -mr-0.5 shrink-0" />}
      {!unit.isDummy && (
        <div className={cn(
          "size-4 sm:size-5 rounded-full overflow-hidden border grid place-items-center shrink-0 bg-[#10131e] shadow-inner",
          isActive ? "border-amber-300 ring-1 ring-amber-300/45" : unit.side === "enemy" ? "border-rose-400/60" : "border-sky-400/60",
        )}>
          {avatarSrc
            ? <img src={avatarSrc} alt={unit.name} referrerPolicy="no-referrer" className={getHeroAvatarImgClass(unit.templateId)} />
            : <Icon className={cn("size-2.5", RARITY_TEXT_CLASS[unit.rarity])} />
          }
        </div>
      )}
      {unit.isDummy && (
        <Target className={cn("size-3 shrink-0 ml-0.5", unit.side === "enemy" ? "text-rose-300" : "text-sky-300")} />
      )}
      <span className={cn(
        "font-sans text-[10px] font-bold tracking-tight whitespace-nowrap max-w-[78px] sm:max-w-[96px] truncate",
        isActive ? "text-amber-100" : unit.side === "enemy" ? "text-rose-100" : "text-slate-100",
      )}>
        {unit.isBoss && "👑 "}
        {unit.name}
      </span>
      {isUltReady && !dead && !unit.isDummy && <span className="text-[9px] text-[#f8de7e] leading-none drop-shadow">★</span>}
    </div>
  )
})

const TurnOrderBar = memo(function TurnOrderBar({ combat }: { combat: NonNullable<ReturnType<typeof useGame>["state"]["combat"]> }) {
  const upcoming = useMemo(() => {
    const seen = new Map<string, number>()
    return combat.order
      .slice(combat.activeUnitIndex, combat.activeUnitIndex + 8)
      .map(uid => combat.units.find(u => u.uid === uid))
      .filter((u): u is BattleUnit => !!u)
      .map(u => {
        const occ = seen.get(u.uid) ?? 0
        seen.set(u.uid, occ + 1)
        return { unit: u, chipKey: `${u.uid}#${occ}` }
      })
  }, [combat.order, combat.activeUnitIndex, combat.units])

  return (
    <div className="turn-order-bar flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 [@media(max-height:540px)]:py-0.5 overflow-x-auto flex-shrink-0">
      <span className="text-[9.5px] sm:text-[10px] uppercase tracking-wider text-amber-300/90 mr-0.5 sm:mr-1 flex-shrink-0 font-sans font-bold px-1.5 py-0.5 rounded bg-[#1d2236]/80 border border-[#c79a4b]/30">
        Lượt
      </span>
      {upcoming.map(({ unit, chipKey }, i) => (
        <TurnOrderChip key={chipKey} unit={unit} isActive={i === 0} />
      ))}
    </div>
  )
})

// ── Enemy Inspect Modal ──────────────────────────────────────────────────────
const STAT_LABELS: Record<string, { label: string; icon: string; color: string }> = {
  atk:      { label: "Công vật lý",  icon: "⚔",  color: "text-[#e8a87c]" },
  mag:      { label: "Công phép",    icon: "✦",  color: "text-[#7ab6e8]" },
  def:      { label: "Giáp",         icon: "🛡",  color: "text-[#78cca1]" },
  res:      { label: "Kháng phép",   icon: "🔰",  color: "text-[#7ab6e8]" },
  spd:      { label: "Tốc độ",       icon: "💨",  color: "text-[#f2ebd8]" },
  crit:     { label: "Chí mạng",     icon: "💥",  color: "text-[#f8de7e]" },
  critDmg:  { label: "ST chí mạng",  icon: "🎯",  color: "text-[#e8a87c]" },
  acc:      { label: "Chính xác",    icon: "🏹",  color: "text-[#f2ebd8]" },
  eva:      { label: "Né tránh",     icon: "🌬",  color: "text-[#78cca1]" },
  lifesteal:{ label: "Hút máu",      icon: "🩸",  color: "text-[#e05d4e]" },
}

function HeroInspectModal({ unit, onClose }: { unit: BattleUnit; onClose: () => void }) {
  const { play: playSound } = useSound()
  const tpl = !unit.isDummy ? HEROES_BY_ID[unit.templateId] : undefined
  const Icon = ROLE_ICON[unit.role] || Sword
  const isEnemy = unit.side === "enemy"
  const avatarSrc = useAvatar(tpl ? {
    templateId: unit.templateId, name: unit.name, role: unit.role,
    rarity: unit.rarity, origins: unit.origins, isEnemy, flavor: tpl.flavor,
  } : null)
  const [tab, setTab] = useState<"stats" | "skills" | "equip">("stats")
  const [statusPopup, setStatusPopup] = useState<{ kind: string; name: string; value: number; turns: number } | null>(null)

  const passive = unit.passiveId ? PASSIVES[unit.passiveId] : null
  const blessing = unit.blessingPactId ? ALL_BLESSINGS_BY_ID[unit.blessingPactId] : null

  const shieldStatuses = unit.statuses.filter(s => s.kind === "shield" && s.value > 0)
  const totalShieldPct = shieldStatuses.reduce((acc, s) => acc + s.value, 0)
  const shieldHp = Math.round(unit.hpMax * totalShieldPct)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={cn(
          "relative w-full max-w-sm sm:max-w-md max-h-[92dvh] flex flex-col rounded-2xl border-2 bg-card/95 shadow-2xl overflow-hidden",
          RARITY_BG_CLASS[unit.rarity],
        )}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-3 sm:p-4 border-b border-border/60 shrink-0">
          {!unit.isDummy && (
            <div className={cn("size-12 sm:size-14 rounded-xl border-2 overflow-hidden flex-shrink-0 bg-background/60", RARITY_BG_CLASS[unit.rarity])}>
              {avatarSrc
                ? <img src={avatarSrc} alt={unit.name} className={getHeroAvatarImgClass(unit.templateId)} />
                : <Icon className={cn("size-6 m-auto mt-3 sm:mt-4", RARITY_TEXT_CLASS[unit.rarity])} />
              }
            </div>
          )}
          <div className="flex-1 min-w-0 pr-6">
            <p className={cn("font-fantasy text-base font-bold leading-tight flex items-center gap-1.5", RARITY_TEXT_CLASS[unit.rarity])}>
              {unit.isDummy && <Target className={cn("size-4 shrink-0", isEnemy ? "text-rose-400" : "text-sky-400")} />}
              <span className="truncate">{unit.name}</span>
            </p>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              {unit.isDummy ? (
                <span className="text-[10px] text-slate-300">
                  Mục tiêu tập luyện · {unit.side === "enemy" ? "Phía địch" : "Phía đồng minh"} · {unit.row === "front" ? "Hàng trước" : "Hàng sau"}
                </span>
              ) : (
                <>
                  <span className={cn("text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border", RARITY_TEXT_CLASS[unit.rarity], "border-current/30 bg-current/10")}>
                    {RARITY_LABEL[unit.rarity] || unit.rarity}
                  </span>
                  <span className="text-[10.5px] text-muted-foreground">{FACTION_ROLE_LABEL[unit.role] || ROLE_LABEL[unit.role]} · Cấp {unit.level}</span>
                  {unit.origins.map(o => (
                    <span key={o} className="text-[10px] bg-muted/60 text-muted-foreground px-1.5 rounded">{ORIGIN_LABEL[o] || o}</span>
                  ))}
                </>
              )}
            </div>
            {/* HP bar */}
            <div className="mt-1.5">
              <MobaHpBar
                unitUid={unit.uid}
                hp={unit.hp}
                hpMax={unit.hpMax}
                shieldHp={shieldHp}
                isPlayer={unit.side === "player"}
                isBoss={unit.isBoss}
              />
              <p className="text-[10px] font-mono tabular-nums text-muted-foreground mt-0.5">
                {unit.hp.toLocaleString()} / {unit.hpMax.toLocaleString()} HP
                {shieldHp > 0 && <span className="text-sky-400 ml-1">🛡 {shieldHp.toLocaleString()}</span>}
              </p>
            </div>
          </div>
          <button onClick={() => { playSound("ui_click"); onClose() }} className="absolute top-3 right-3 p-1 rounded-md hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors">
            <X className="size-4" />
          </button>
        </div>

        {/* Tabs */}
        {!unit.isDummy && (
          <div className="flex border-b border-border/60 shrink-0">
            {(["stats", "skills", "equip"] as const).map(t => (
              <button key={t} onClick={() => { playSound("ui_click"); setTab(t) }}
                className={cn(
                  "flex-1 py-1.5 sm:py-2 text-[11px] font-sans font-bold uppercase tracking-wider transition-colors",
                  tab === t ? "bg-primary/15 text-primary border-b-2 border-primary" : "text-muted-foreground hover:text-foreground",
                )}>
                {t === "stats" ? "📊 Chỉ số" : t === "skills" ? "✦ Kỹ năng" : "🎒 Trang bị"}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="overflow-y-auto flex-1 min-h-0 p-3 space-y-2">

          {/* ── Stats Tab ── */}
          {tab === "stats" && (
            <div className="space-y-2">
              {unit.isDummy && (
                <div className="rounded-xl border border-amber-400/45 bg-amber-500/12 px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-amber-100">Tổng sát thương đã nhận</span>
                    <span className="text-base font-bold font-mono tabular-nums text-amber-300">
                      {(unit.damageTakenTotal ?? 0).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
                    <span>Tự động hồi máu</span>
                    <span className={cn("font-semibold", unit.dummyAutoHeal ? "text-emerald-300" : "text-rose-300")}>
                      {unit.dummyAutoHeal ? "Bật (Tự hồi đầy HP)" : "Tắt"}
                    </span>
                  </div>
                </div>
              )}

              {/* Core stats grid */}
              <div className="grid grid-cols-2 gap-1.5">
                {(["atk","mag","def","res","spd","crit","critDmg","acc","eva","lifesteal"] as const).map(key => {
                  const val = unit.stats[key]
                  if (val === undefined || (!unit.isDummy && val === 0)) return null
                  if (unit.isDummy && !["def", "res"].includes(key)) return null
                  const s = STAT_LABELS[key]
                  return (
                    <div key={key} className="flex items-center justify-between bg-muted/30 rounded-lg px-2.5 py-1.5 border border-border/40">
                      <span className="text-[10.5px] text-muted-foreground flex items-center gap-1">
                        <span>{s.icon}</span>{s.label}
                      </span>
                      <span className={cn("text-[11px] font-bold font-mono tabular-nums", s.color)}>
                        {["crit","critDmg","acc","eva","lifesteal"].includes(key)
                          ? `${val}%`
                          : val.toLocaleString()}
                      </span>
                    </div>
                  )
                })}
              </div>

              {/* Energy */}
              {!unit.isDummy && (
                <div className="flex items-center justify-between bg-muted/30 rounded-lg px-2.5 py-1.5 border border-border/40">
                  <span className="text-[10.5px] text-muted-foreground">⚡ Năng lượng</span>
                  <span className="text-[11px] font-bold font-mono text-[#7ab6e8]">{unit.energy}/{unit.energyMax}</span>
                </div>
              )}

              {/* Synergy / traits */}
              {unit.synergyText.length > 0 && (
                <div className="text-frame-azure p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#8cc7f3] font-sans font-bold mb-1.5 flex items-center gap-1">
                    <Dna className="size-3" />Tộc hệ đang hoạt động
                  </p>
                  <div className="space-y-0.5">
                    {unit.synergyText.map((t, i) => (
                      <p key={i} className="text-[11px] text-[#dfd6c3] leading-snug">• {t}</p>
                    ))}
                  </div>
                </div>
              )}

              {/* Passive */}
              {passive && (
                <div className="text-frame-violet p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#9cd0f5] font-sans font-bold mb-1 flex items-center gap-1">
                    <Star className="size-3" />Nội tại
                  </p>
                  <p className="text-[11.5px] font-semibold text-[#e6f3fc]">{passive.name}</p>
                  <p className="text-[11px] text-[#dfd6c3] mt-0.5 leading-relaxed">{passive.description}</p>
                </div>
              )}

              {/* Blessing/Pact */}
              {blessing && (
                <div className={cn("p-2.5", blessing.kind === "blessing" ? "text-frame-lore" : "text-frame-crimson")}>
                  <p className={cn("text-[10px] uppercase tracking-wider font-sans font-bold mb-1 flex items-center gap-1", blessing.kind === "blessing" ? "text-[#e8cf97]" : "text-[#f29f95]")}>
                    {blessing.kind === "blessing" ? "🌟 Chúc Phúc" : "🔮 Khế Ước"}
                  </p>
                  <p className={cn("text-[11.5px] font-semibold", blessing.kind === "blessing" ? "text-[#f8de7e]" : "text-[#f6b1a8]")}>{blessing.name}</p>
                  <p className="text-[11px] text-[#dfd6c3] mt-0.5 leading-relaxed">{blessing.description}</p>
                </div>
              )}

              {/* Active statuses */}
              {unit.statuses.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-sans font-bold">Trạng thái hiện tại</p>
                  <p className="text-[10px] text-muted-foreground/75 italic">Bấm vào biểu tượng để xem chi tiết</p>
                  <div className="flex flex-wrap gap-1">
                    {unit.statuses.filter(s => !s.kind.startsWith("__")).map(s => (
                      <button
                        key={s.id}
                        onClick={() => { playSound("ui_click"); setStatusPopup({ kind: s.kind, name: s.name, value: s.value, turns: s.turns }) }}
                        className={cn("text-[10px] px-1.5 py-0.5 rounded border flex items-center gap-0.5 hover:scale-105 transition-transform cursor-pointer", STATUS_COLOR[s.kind] || "bg-muted border-muted-foreground/30 text-muted-foreground")}
                      >
                        {STATUS_ICON[s.kind]}{s.name} <span className="opacity-70">({s.turns < 9990 ? `${s.turns} lượt` : "∞"})</span>
                        <Info className="size-2.5 opacity-60 ml-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Skills Tab ── */}
          {tab === "skills" && (
            <div className="space-y-2">
              {unit.skills.map((skill, i) => {
                const cd = unit.cooldowns[i]
                const isUlt = skill.ultimate === true
                const lv = unit.skillLevels[i] ?? 1
                return (
                  <div key={skill.id} className={cn(
                    "rounded-xl border p-3 flex items-start gap-2.5 shadow-[inset_0_1px_0_rgba(248,238,214,0.06)]",
                    isUlt ? "border-[#e2b154]/45 bg-[#e2b154]/10" : "border-[#c79a4b]/28 bg-[#151824]/90",
                  )}>
                    <SkillEmblem skill={skill} size="sm" />
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        {isUlt && <Star className="size-3 text-[#f8de7e] flex-shrink-0" />}
                        <p className={cn("font-fantasy text-xs font-bold flex-1 truncate", isUlt ? "text-[#f8de7e]" : RARITY_TEXT_CLASS[unit.rarity])}>{skill.name}</p>
                        <span className="text-[10px] bg-[#10131e] border border-[#c79a4b]/25 text-[#d7cfc0] px-1.5 py-0.5 rounded font-mono">Cấp {lv}</span>
                        {cd > 0
                          ? <span className="text-[10px] text-amber-300 bg-amber-500/12 border border-amber-500/35 px-1.5 rounded">⏳ {cd} lượt</span>
                          : <span className="text-[10px] text-emerald-300">✓</span>
                        }
                      </div>
                      <div className={cn(isUlt ? "text-frame-lore" : "text-frame-prose", "px-2.5 py-1.5")}>
                        <p className="text-[11px] text-[#dfd6c3] leading-relaxed">{skill.description}</p>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] bg-[#10131e] border border-[#c79a4b]/20 px-1.5 py-0.5 rounded text-[#cfc7b8]">{skill.targeting === "all-enemies" ? "Toàn địch" : skill.targeting === "all-allies" ? "Toàn đồng minh" : skill.targeting === "self" ? "Bản thân" : skill.targeting === "enemy" ? "1 địch" : "1 đồng minh"}</span>
                        {skill.cooldown > 0 && <span className="text-[10px] bg-[#10131e] border border-[#c79a4b]/20 px-1.5 py-0.5 rounded text-[#cfc7b8]">Hồi chiêu: {skill.cooldown} lượt</span>}
                        {isUlt && <span className="text-[10px] bg-[#e2b154]/18 text-[#f8de7e] px-1.5 py-0.5 rounded border border-[#e2b154]/40">★ Chiêu Cuối</span>}
                      </div>
                    </div>
                  </div>
                )
              })}
              {unit.skills.length === 0 && (
                <p className="text-xs text-muted-foreground italic text-center py-4">Không có kỹ năng</p>
              )}
            </div>
          )}

          {/* ── Equipment Tab ── */}
          {tab === "equip" && (
            <div className="space-y-2">
              {(["weapon","armor","trinket"] as const).map(slot => {
                const itemId = unit.equipment[slot]
                const item = itemId ? ITEMS_BY_ID[itemId] : null
                const slotEmoji = slot === "weapon" ? "⚔" : slot === "armor" ? "🛡" : "💍"
                const slotName = slot === "weapon" ? "Vũ Khí" : slot === "armor" ? "Giáp" : "Trang Sức"
                if (!item) {
                  return (
                    <div key={slot} className="flex items-center gap-3 rounded-lg border border-border/30 bg-muted/10 px-3 py-2.5 opacity-50">
                      <span className="text-lg">{slotEmoji}</span>
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-sans font-semibold">{slotName}</p>
                        <p className="text-[10.5px] text-muted-foreground italic">Trống</p>
                      </div>
                    </div>
                  )
                }
                return (
                  <div key={slot} className={cn("item-card-frame rounded-xl border-2 p-3 space-y-2", RARITY_BG_CLASS[item.rarity])}>
                    <div className="flex items-center gap-2.5">
                      <ItemArtwork item={item} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] uppercase tracking-wider text-[#b9b4aa] font-sans font-semibold">{slotName}</p>
                        <p className={cn("font-fantasy text-xs font-bold leading-tight", RARITY_TEXT_CLASS[item.rarity])}>{item.name}</p>
                      </div>
                      <span className={cn("text-[10px] px-1.5 py-0.5 rounded border font-sans font-bold uppercase border-current/30 bg-current/10 flex-shrink-0", RARITY_TEXT_CLASS[item.rarity])}>
                        {RARITY_LABEL[item.rarity] || item.rarity}
                      </span>
                    </div>
                    <ItemDetailPanel item={item} />
                  </div>
                )
              })}

              {/* Item passives summary */}
              {unit.itemPassives.length > 0 && (
                <div className="text-frame-lore p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-[#e8cf97] font-sans font-bold mb-1.5">Hiệu ứng trang bị</p>
                  {unit.itemPassives.map((ip, i) => (
                    <p key={i} className="text-[11px] text-[#dfd6c3] leading-snug">• {ip.description}</p>
                  ))}
                </div>
              )}

              {Object.values(unit.equipment).filter(Boolean).length === 0 && (
                <p className="text-xs text-muted-foreground italic text-center py-4">Kẻ địch không có trang bị</p>
              )}
            </div>
          )}
        </div>
      </div>
      {statusPopup && (
        <StatusTooltipModal status={statusPopup} onClose={() => setStatusPopup(null)} />
      )}
    </div>
  )
}

// ── Status Tooltip Modal ─────────────────────────────────────────────────────
function StatusTooltipModal({ status, onClose }: {
  status: { kind: string; name: string; value: number; turns: number }
  onClose: () => void
}) {
  const { play: playSound } = useSound()
  const info = STATUS_DESCRIPTIONS[status.kind]
  const isBuff = info?.type === "buff"
  const isDebuff = info?.type === "debuff"

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={cn(
          "relative w-full max-w-xs rounded-2xl border-2 bg-card/95 shadow-2xl p-4 space-y-3",
          isBuff ? "border-emerald-500/50" : isDebuff ? "border-rose-500/50" : "border-border",
        )}
        onClick={e => e.stopPropagation()}
      >
        <button onClick={() => { playSound("ui_click"); onClose() }} className="absolute top-3 right-3 p-1 rounded-md hover:bg-muted/60 text-muted-foreground">
          <X className="size-4" />
        </button>
        <div className="flex items-center gap-3">
          <span className="text-3xl">{info?.icon || "❓"}</span>
          <div>
            <p className={cn("font-fantasy text-base font-bold", isBuff ? "text-emerald-300" : isDebuff ? "text-rose-300" : "text-foreground")}>
              {info?.name || status.name}
            </p>
            <span className={cn(
              "text-[10px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded border",
              isBuff ? "text-emerald-400 border-emerald-500/40 bg-emerald-500/10" : isDebuff ? "text-rose-400 border-rose-500/40 bg-rose-500/10" : "text-muted-foreground border-border",
            )}>
              {isBuff ? "Có lợi" : isDebuff ? "Bất lợi" : "Trạng thái"}
            </span>
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          {info?.desc || "Hiệu ứng trạng thái đặc biệt."}
        </p>
        <div className="flex gap-3 bg-muted/30 rounded-lg p-2.5 border border-border/40">
          {status.turns < 9990 && (
            <div className="text-center">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Còn lại</p>
              <p className="text-sm font-bold font-mono text-amber-400">{status.turns} lượt</p>
            </div>
          )}
          {status.value > 0 && status.kind !== "stun" && (
            <div className="text-center">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Giá trị</p>
              <p className="text-sm font-bold font-mono text-primary">
                {status.kind === "shield" ? `${Math.round(status.value * 100)}%` : status.value.toLocaleString()}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Unit Card (2D Indie Battle Token) ────────────────────────────────────────
function statusesVisuallyEqual(a: BattleUnit["statuses"], b: BattleUnit["statuses"]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  let aShield = 0, bShield = 0
  let aVis = 0, bVis = 0
  let aVisKey = "", bVisKey = ""
  let aFlags = 0, bFlags = 0
  const flagBit = (k: string): number => {
    if (k === "taunt") return 1
    if (k === "burn") return 2
    if (k === "bleed") return 4
    if (k === "stun") return 8
    if (k === "poison") return 16
    if (k === "shield") return 32
    if (k === "regen") return 64
    if (k.endsWith("Up")) return 128
    if (k.endsWith("Down")) return 256
    return 0
  }
  for (let i = 0; i < a.length; i++) {
    const sa = a[i]
    const sb = b[i]
    if (sa.kind === "shield" && sa.value > 0) aShield += sa.value
    if (sb.kind === "shield" && sb.value > 0) bShield += sb.value
    aFlags |= flagBit(sa.kind)
    bFlags |= flagBit(sb.kind)
    if (!sa.kind.startsWith("__")) {
      if (aVis < 2) aVisKey += `${sa.id}:${sa.kind}:${sa.turns}|`
      aVis++
    }
    if (!sb.kind.startsWith("__")) {
      if (bVis < 2) bVisKey += `${sb.id}:${sb.kind}:${sb.turns}|`
      bVis++
    }
  }
  return aShield === bShield && aFlags === bFlags && aVis === bVis && aVisKey === bVisKey
}

function unitCardPropsEqual(
  prev: {
    unit: BattleUnit; active: boolean; isPlayer?: boolean; clickable?: boolean; targetHighlight?: "enemy" | "ally"
    onInspect?: (unit: BattleUnit) => void; onStatusClick?: (s: { kind: string; name: string; value: number; turns: number }) => void
    turnOrderIndex?: number; ultRole?: "caster" | "target" | "dimmed"; ultPhase?: "freeze" | "flash" | "impact"; ultColor?: string
  },
  next: typeof prev
) {
  if (prev.active !== next.active) return false
  if (prev.clickable !== next.clickable) return false
  if (prev.targetHighlight !== next.targetHighlight) return false
  if (prev.turnOrderIndex !== next.turnOrderIndex) return false
  if (prev.ultRole !== next.ultRole) return false
  if (next.ultRole && next.ultRole !== "target" && prev.ultPhase !== next.ultPhase) return false
  if (next.ultRole === "caster" && prev.ultColor !== next.ultColor) return false
  const pu = prev.unit, nu = next.unit
  return (
    pu.templateId === nu.templateId &&
    pu.name === nu.name &&
    pu.level === nu.level &&
    pu.hp === nu.hp &&
    pu.hpMax === nu.hpMax &&
    pu.energy === nu.energy &&
    pu.row === nu.row &&
    pu.isResting === nu.isResting &&
    pu.isBoss === nu.isBoss &&
    pu.isDummy === nu.isDummy &&
    pu.dummyAutoHeal === nu.dummyAutoHeal &&
    pu.damageTakenTotal === nu.damageTakenTotal &&
    pu.stats.atk === nu.stats.atk &&
    pu.stats.mag === nu.stats.mag &&
    pu.stats.def === nu.stats.def &&
    pu.stats.res === nu.stats.res &&
    pu.cooldowns[0] === nu.cooldowns[0] &&
    pu.cooldowns[1] === nu.cooldowns[1] &&
    pu.cooldowns[2] === nu.cooldowns[2] &&
    statusesVisuallyEqual(pu.statuses, nu.statuses)
  )
}

const UnitCard = memo(function UnitCard({
  unit, active, isPlayer, clickable, targetHighlight, onClick, onInspect, onStatusClick, onVfxReady, cardRef,
  turnOrderIndex, ultRole, ultPhase, ultColor,
}: {
  unit: BattleUnit; active: boolean; isPlayer?: boolean
  clickable?: boolean; targetHighlight?: "enemy" | "ally"; onClick?: () => void
  onInspect?: (unit: BattleUnit) => void
  onStatusClick?: (status: { kind: string; name: string; value: number; turns: number }) => void
  onVfxReady?: (uid: string, trigger: (e: VfxEvent) => void) => void
  cardRef?: (uid: string, el: HTMLElement | null) => void
  turnOrderIndex?: number
  ultRole?: "caster" | "target" | "dimmed"
  ultPhase?: "freeze" | "flash" | "impact"
  ultColor?: string
}) {
  const Icon = ROLE_ICON[unit.role] || Sword
  const dead = unit.hp <= 0
  const hpPct = unit.hpMax > 0 ? Math.max(0, Math.min(100, (unit.hp / unit.hpMax) * 100)) : 0
  const energyPct = Math.max(0, Math.min(100, (unit.energy / unit.energyMax) * 100))
  const isUltReady = unit.energy >= unit.energyMax

  const [unitImgError, setUnitImgError] = useState(false)
  const [dyingHold, setDyingHold] = useState(false)
  const prevHp = useRef(unit.hp)
  const prevUnitUidRef = useRef(unit.uid)
  const prevActive = useRef(active)
  const vfxTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lungeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dyingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const vfxRafRef = useRef<number | null>(null)
  const lungeWrapRef = useRef<HTMLDivElement>(null)
  const cardBtnRef = useRef<HTMLButtonElement>(null)
  const vfxOverlayRef = useRef<HTMLDivElement>(null)
  const deathOverlayRef = useRef<HTMLDivElement>(null)
  const lungeAltRef = useRef(false)
  const activeLungeClassRef = useRef<string>("")
  const activeVfxClassRef = useRef<string>("")
  const activeOverlayClassRef = useRef<string>("")

  const setCardElementRef = useCallback((el: HTMLDivElement | null) => {
    cardRef?.(unit.uid, el)
  }, [cardRef, unit.uid])

  useEffect(() => {
    return () => {
      if (vfxTimerRef.current) clearTimeout(vfxTimerRef.current)
      if (lungeTimerRef.current) clearTimeout(lungeTimerRef.current)
      if (dyingTimerRef.current) clearTimeout(dyingTimerRef.current)
      if (vfxRafRef.current !== null) cancelAnimationFrame(vfxRafRef.current)
    }
  }, [])

  const triggerCssReaction = useCallback((event: VfxEvent) => {
    const cardClass: Record<string, string> = {
      attack:       "hit-shake",
      crit:         "crit-slam",
      skill:        "skill-glow",
      skill_dark:   "debuff-corrupt",
      heal:         "heal-pulse",
      heal_self:    "heal-pulse",
      miss:         "miss-dodge",
      death:        "",
      shield_hit:   "shield-hit",
      shield_gain:  "shield-gain",
      buff:         "buff-shimmer",
      debuff:       "debuff-corrupt",
      stun:         "stun-wobble",
      victory:      "victory-bounce",
      dot_burn:     "dot-tick",
      dot_poison:   "dot-tick",
      dot_bleed:    "dot-tick",
      fire_nova:    "hit-shake",
      ice_shatter:  "hit-shake",
      thunder:      "crit-slam",
      void_rift:    "debuff-corrupt",
      holy_light:   "buff-shimmer",
      slash_heavy:  "crit-slam",
      multi_hit:    "hit-shake",
      soul_drain:   "debuff-corrupt",
      earth_quake:  "hit-shake",
      arrow_volley: "hit-shake",
      arrow_shot:   "hit-shake",
      poison_cloud: "debuff-corrupt",
      resurrection: "heal-pulse",
      dragon_roar:  "crit-slam",
      shadow_step:  "debuff-corrupt",
      time_warp:    "skill-glow",
      cyber_blast:  "skill-glow",
      bite_fangs:   "crit-slam",
      claw_rake:    "hit-shake",
      bleed_splash: "hit-shake",
      cannon_blast: "crit-slam",
      boss_inferno: "crit-slam",
      boss_abyss:   "crit-slam",
      boss_frost:   "hit-shake",
      boss_storm:   "crit-slam",
      boss_plague:  "debuff-corrupt",
      boss_reaper:  "crit-slam",
    }
    const overlayClass: Record<string, string> = {
      crit:         "crit-flash",
      skill:        "skill-flash",
      skill_dark:   "dark-skill-flash",
      heal:         "heal-flash",
      heal_self:    "heal-flash",
      attack:       "hit-flash",
      bite_fangs:   "crit-flash",
      claw_rake:    "hit-flash",
      bleed_splash: "hit-flash",
      cannon_blast: "crit-flash",
      boss_inferno: "crit-flash",
      boss_abyss:   "dark-skill-flash",
      boss_frost:   "skill-flash",
      boss_storm:   "crit-flash",
      boss_plague:  "dark-skill-flash",
      boss_reaper:  "crit-flash",
      thunder:      "crit-flash",
      dragon_roar:  "crit-flash",
      void_rift:    "dark-skill-flash",
    }
    const cc = cardClass[event] ?? ""
    const oc = overlayClass[event] ?? ""
    if (!cc && !oc) return

    const btn = cardBtnRef.current
    const ov = vfxOverlayRef.current
    if (btn && activeVfxClassRef.current) {
      btn.classList.remove(activeVfxClassRef.current)
      activeVfxClassRef.current = ""
    }
    if (ov) {
      if (activeOverlayClassRef.current) {
        ov.classList.remove(activeOverlayClassRef.current)
        activeOverlayClassRef.current = ""
      }
      ov.classList.add("hidden")
    }
    if (vfxRafRef.current !== null) cancelAnimationFrame(vfxRafRef.current)
    vfxRafRef.current = requestAnimationFrame(() => {
      vfxRafRef.current = null
      if (cc && cardBtnRef.current) {
        cardBtnRef.current.classList.add(cc)
        activeVfxClassRef.current = cc
      }
      if (oc && vfxOverlayRef.current) {
        vfxOverlayRef.current.classList.remove("hidden")
        vfxOverlayRef.current.classList.add(oc)
        activeOverlayClassRef.current = oc
      }
    })
    if (vfxTimerRef.current) clearTimeout(vfxTimerRef.current)
    vfxTimerRef.current = setTimeout(() => {
      if (cardBtnRef.current && activeVfxClassRef.current) {
        cardBtnRef.current.classList.remove(activeVfxClassRef.current)
        activeVfxClassRef.current = ""
      }
      if (vfxOverlayRef.current) {
        if (activeOverlayClassRef.current) {
          vfxOverlayRef.current.classList.remove(activeOverlayClassRef.current)
          activeOverlayClassRef.current = ""
        }
        vfxOverlayRef.current.classList.add("hidden")
      }
    }, 560)
  }, [])

  useEffect(() => {
    onVfxReady?.(unit.uid, triggerCssReaction)
  }, [unit.uid, triggerCssReaction, onVfxReady])

  useEffect(() => {
    if (prevUnitUidRef.current !== unit.uid) {
      prevUnitUidRef.current = unit.uid
      prevHp.current = unit.hp
      if (dyingTimerRef.current) {
        clearTimeout(dyingTimerRef.current)
        dyingTimerRef.current = null
      }
      setDyingHold(false)
      const el = deathOverlayRef.current
      if (el) {
        el.classList.remove("death-fade")
        el.classList.add("hidden")
      }
      return
    }

    const el = deathOverlayRef.current
    if (unit.hp <= 0 && prevHp.current > 0) {
      if (el) {
        el.classList.remove("hidden", "death-fade")
        requestAnimationFrame(() => el.classList.add("death-fade"))
      }
      if (dyingTimerRef.current) clearTimeout(dyingTimerRef.current)
      setDyingHold(true)
      dyingTimerRef.current = setTimeout(() => {
        dyingTimerRef.current = null
        setDyingHold(false)
      }, 1220)
    } else if (unit.hp > 0 && prevHp.current <= 0) {
      if (el) {
        el.classList.remove("death-fade")
        el.classList.add("hidden")
      }
      if (dyingTimerRef.current) {
        clearTimeout(dyingTimerRef.current)
        dyingTimerRef.current = null
      }
      setDyingHold(false)
    }
    prevHp.current = unit.hp
  }, [unit.hp, unit.uid])

  useEffect(() => {
    if (active && !prevActive.current && unit.hp > 0) {
      const wrap = lungeWrapRef.current
      if (wrap) {
        if (activeLungeClassRef.current) {
          wrap.classList.remove(activeLungeClassRef.current)
        }
        lungeAltRef.current = !lungeAltRef.current
        const nextCls = isPlayer
          ? (lungeAltRef.current ? "attack-lunge" : "attack-lunge-b")
          : (lungeAltRef.current ? "attack-lunge-left" : "attack-lunge-left-b")
        wrap.classList.add(nextCls)
        activeLungeClassRef.current = nextCls
        if (lungeTimerRef.current) clearTimeout(lungeTimerRef.current)
        lungeTimerRef.current = setTimeout(() => {
          if (lungeWrapRef.current && activeLungeClassRef.current) {
            lungeWrapRef.current.classList.remove(activeLungeClassRef.current)
            activeLungeClassRef.current = ""
          }
        }, 460)
      }
    }
    prevActive.current = active
  }, [active, isPlayer, unit.hp])

  const statusKinds = unit.statuses.map(s => s.kind)
  const dotAuraClass = statusKinds.includes("bleed")
    ? "unit-dot-bleed"
    : statusKinds.includes("burn")
      ? "unit-dot-burn"
      : statusKinds.includes("poison")
        ? "unit-dot-poison"
        : ""

  const statusGlowClass = (() => {
    if (!statusKinds.length) return ""
    if (statusKinds.includes("taunt"))  return "status-taunt"
    if (statusKinds.includes("burn"))   return "status-burn"
    if (statusKinds.includes("bleed"))  return "status-bleed"
    if (statusKinds.includes("stun"))   return "status-stun"
    if (statusKinds.includes("poison")) return "status-poison"
    if (statusKinds.includes("shield")) return "status-shield"
    if (statusKinds.includes("regen"))  return "status-regen"
    if (statusKinds.some(k => k.endsWith("Up")))   return "status-buff"
    if (statusKinds.some(k => k.endsWith("Down"))) return "status-debuff"
    return ""
  })()

  const tpl = !unit.isDummy ? HEROES_BY_ID[unit.templateId] : undefined
  const avatarSrc = useAvatar(tpl ? {
    templateId: unit.templateId,
    name: unit.name,
    role: unit.role,
    rarity: unit.rarity,
    origins: unit.origins,
    isEnemy: !isPlayer,
    flavor: tpl.flavor,
  } : null)

  const shieldStatuses = unit.statuses.filter(s => s.kind === "shield" && s.value > 0)
  const totalShieldPct = shieldStatuses.reduce((acc, s) => acc + s.value, 0)
  const shieldHp = Math.round(unit.hpMax * totalShieldPct)
  const shieldBarPct = Math.min(totalShieldPct * 100, 100)
  const visibleStatuses = unit.statuses.filter(s => !s.kind.startsWith("__"))

  return (
    <div
      ref={setCardElementRef}
      data-unit-uid={unit.uid}
      data-side={unit.side}
      className={cn(
        "relative flex flex-col",
        ultRole === "caster"
          ? cn(
              "ult-spotlight-caster",
              ultPhase === "flash"
                ? "ult-spotlight-caster--flash"
                : ultPhase === "impact"
                  ? "ult-spotlight-caster--impact"
                  : "ult-spotlight-caster--freeze",
            )
          : ultRole === "target"
            ? "ult-spotlight-target z-[28]"
            : ultRole === "dimmed"
              ? cn("ult-unit-dimmed z-[10]", ultPhase === "impact" && "ult-unit-dimmed--impact")
              : "z-[10]",
        unit.isBoss
          ? "w-[82px] min-[420px]:w-[102px] sm:w-[168px] md:w-[190px] lg:w-[214px] [@media(max-height:540px)]:!w-[122px]"
          : "w-[70px] min-[420px]:w-[82px] sm:w-[132px] md:w-[146px] lg:w-[164px] [@media(max-height:540px)]:!w-[98px]",
      )}
    >
      <div ref={lungeWrapRef} className="h-full">
        <button
          ref={cardBtnRef}
          type="button"
          onClick={clickable ? onClick : (onInspect && !dead ? () => onInspect(unit) : onClick)}
          disabled={dead || (!clickable && !onInspect)}
          style={ultRole === "caster" && ultColor ? {
            boxShadow: ultPhase === "flash"
              ? `0 0 36px #ffffffd9, 0 0 26px ${ultColor}e6`
              : `0 0 28px ${ultColor}c4, 0 0 10px #ffffff90`,
            borderColor: ultPhase === "flash" ? "#ffffff" : ultColor,
          } : undefined}
          className={cn(
            "relative rounded-xl border p-1 sm:p-1.5 text-left unit-card w-full h-full flex flex-col justify-between",
            !isPlayer && (unit.isBoss ? "unit-card-boss" : "unit-card-enemy"),
            "transition-[transform,opacity,filter] duration-300",
            RARITY_BG_CLASS[unit.rarity],
            active && "active-unit-glow ring-2 ring-[#e2b154]/95",
            !active && statusGlowClass,
            !dead && dotAuraClass,
            clickable && !dead && [
              "cursor-pointer",
              targetHighlight === "enemy" && "border-[#e05d4e]/90 hover:border-[#f28f84] hover:scale-[1.03] ring-2 ring-[#e05d4e]/75",
              targetHighlight === "ally" && "border-[#7ab6e8]/90 hover:border-[#a8d0ee] hover:scale-[1.03] ring-2 ring-[#7ab6e8]/75",
            ],
            !clickable && onInspect && !dead && isPlayer && "cursor-pointer hover:border-[#e2b154]/75 hover:scale-[1.015]",
            !clickable && onInspect && !dead && !isPlayer && "cursor-pointer hover:border-[#e05d4e]/75 hover:scale-[1.015]",
            dead && "pointer-events-none",
            dead && !dyingHold && "opacity-30 grayscale",
          )}
        >
          {ultRole === "caster" && (ultPhase === "flash" || ultPhase === "impact") && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden z-30">
              <div
                className="ult-caster-glint-streak absolute -inset-y-4 w-14"
                style={{
                  background: `linear-gradient(90deg, transparent, #fffffffa, ${ultColor ?? "#fde047"}b8, transparent)`,
                }}
              />
              <div
                className="ult-caster-glint-star absolute top-1.5 right-1.5 size-5 rounded-full"
                style={{
                  background: `radial-gradient(circle, #ffffff 18%, ${ultColor ?? "#fde047"} 58%, transparent 78%)`,
                  boxShadow: `0 0 18px #ffffff, 0 0 28px ${ultColor ?? "#fde047"}`,
                }}
              />
            </div>
          )}
          <div
            ref={deathOverlayRef}
            aria-hidden="true"
            className="hidden absolute inset-0 rounded-xl pointer-events-none z-20"
            style={{ background: "transparent" }}
          />
          <div
            ref={vfxOverlayRef}
            aria-hidden="true"
            className="hidden absolute inset-0 rounded-xl pointer-events-none z-25"
          />

          {/* Non-overlapping top crest badges */}
          <div className="pointer-events-none absolute -top-2 [@media(max-height:540px)]:-top-1.5 inset-x-1 flex items-center justify-between gap-0.5 z-20">
            <div className="flex items-center gap-0.5">
              {unit.isBoss && !dead ? (
                <span className="inline-flex items-center gap-0.5 text-[6.5px] sm:text-[7.5px] font-black bg-gradient-to-r from-[#b91c1c] via-[#dc2626] to-[#d97706] text-amber-50 px-1 sm:px-1.5 py-0.2 rounded-md border border-amber-300/75 shadow-[0_2px_8px_rgba(220,38,38,0.65)]">
                  <Crown className="size-2 sm:size-2.5 text-amber-200" />BOSS
                </span>
              ) : !active && !dead && turnOrderIndex !== undefined && turnOrderIndex > 0 ? (
                <span className={cn(
                  "min-w-[14px] h-[14px] sm:min-w-[16px] sm:h-[16px] [@media(max-height:540px)]:!min-w-[12px] [@media(max-height:540px)]:!h-[12px] flex items-center justify-center",
                  "text-[7px] sm:text-[8.5px] [@media(max-height:540px)]:!text-[6.5px] font-bold font-combat-num rounded-md border px-0.5 sm:px-1 shadow-sm",
                  isPlayer
                    ? "bg-[#1a5f94] border-sky-300/80 text-sky-50"
                    : "bg-[#9e2632] border-rose-300/70 text-rose-50",
                )}>
                  #{turnOrderIndex}
                </span>
              ) : null}
            </div>

            {active && (
              <span className="text-[6.5px] sm:text-[7.5px] font-black bg-gradient-to-r from-[#fde047] via-[#f59e0b] to-[#fde047] text-slate-950 px-1.5 sm:px-2 py-0.2 rounded-md border border-amber-100/80 font-combat-title tracking-wide whitespace-nowrap shadow-sm">
                ▶ LƯỢT
              </span>
            )}

            <div className="flex items-center gap-0.5">
              {unit.isResting && !dead && (
                <span className="hidden sm:inline-flex [@media(max-height:540px)]:!hidden text-[6.5px] bg-emerald-800/95 border border-emerald-400/50 text-emerald-100 px-1 py-0.2 rounded-md shadow-sm">
                  💤
                </span>
              )}
              {isUltReady && !dead && !unit.isDummy && (
                <span className="text-[7px] sm:text-[8.5px] bg-gradient-to-r from-[#c79a4b] via-[#e2b154] to-[#f8de7e] text-[#14110b] px-1 sm:px-1.5 py-0.2 rounded-md border border-[#f8de7e]/85 font-black shadow-[0_2px_10px_rgba(226,177,84,0.55)]">
                  ★CUỐI
                </span>
              )}
            </div>
          </div>

          {/* Ornate Engraved Hero Nameplate Ribbon */}
          <div className={cn(
            "unit-nameplate relative flex items-center justify-between gap-1 rounded-md px-1 sm:px-1.5 py-0.5 mt-0.5 mb-1 [@media(max-height:540px)]:mt-0 [@media(max-height:540px)]:mb-0.5 overflow-hidden",
            unit.isBoss
              ? "unit-nameplate--boss"
              : isPlayer
                ? "unit-nameplate--ally"
                : "unit-nameplate--enemy",
            active && "unit-nameplate--active",
          )}>
            <span
              aria-hidden="true"
              className={cn(
                "w-[2.5px] self-stretch rounded-full shrink-0",
                unit.isBoss ? "bg-amber-300" : isPlayer ? "bg-sky-300" : "bg-rose-400",
              )}
            />
            <p className={cn(
              "font-combat-title text-[8.5px] sm:text-[10.5px] [@media(max-height:540px)]:!text-[8.5px] font-extrabold leading-tight truncate flex-1 min-w-0",
              RARITY_TEXT_CLASS[unit.rarity],
            )}>
              {unit.name}
            </p>
            <span className={cn(
              "hidden sm:inline-flex [@media(max-height:540px)]:!hidden text-[6.5px] px-1 py-0.2 rounded font-bold tracking-wider shrink-0 border",
              unit.row === "front"
                ? "text-amber-200 border-amber-400/45 bg-amber-500/15"
                : "text-sky-200 border-sky-400/45 bg-sky-500/15",
            )}>
              {unit.row === "front" ? "TRC" : "SAU"}
            </span>
          </div>

          {/* Body: For Dummies (no avatar) show compact stats strip; for Heroes show Portrait + Stats */}
          {unit.isDummy ? (
            <div className="rounded-md border border-white/10 bg-[#0d1220]/75 px-1.5 py-1 mb-1 [@media(max-height:540px)]:mb-0.5 space-y-0.5">
              <div className="flex items-center justify-between gap-1 text-[8px] sm:text-[9.5px] font-combat-num tabular-nums text-slate-200 leading-none">
                <span>Giáp {unit.stats.def.toLocaleString()}</span>
                <span className="text-[#7ab6e8]">Kháng {unit.stats.res.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between gap-1 text-[7px] sm:text-[8px] leading-none pt-0.5">
                <span className={unit.dummyAutoHeal ? "text-emerald-300 font-semibold" : "text-slate-400"}>
                  {unit.dummyAutoHeal ? "Tự hồi HP" : "Không tự hồi"}
                </span>
                <span className="font-combat-num tabular-nums text-slate-300">{Math.round(hpPct)}%</span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-1.5 [@media(max-height:540px)]:gap-1 mb-1 [@media(max-height:540px)]:mb-0.5">
              <div className="relative shrink-0">
                <div className={cn(
                  "unit-card-avatar unit-avatar-socket rounded-lg border-2 bg-[#0f121d] flex-shrink-0 overflow-hidden grid place-items-center relative",
                  unit.isBoss ? "size-8 sm:size-11 border-amber-300/80" : "size-7 sm:size-9",
                  RARITY_BG_CLASS[unit.rarity],
                  active && "ring-1 ring-amber-300",
                  ultRole === "caster" && ultPhase === "flash" && "ult-avatar-slam",
                )}>
                  {avatarSrc && !unitImgError ? (
                    <img
                      src={avatarSrc}
                      alt={unit.name}
                      referrerPolicy="no-referrer"
                      onError={() => setUnitImgError(true)}
                      className={getHeroAvatarImgClass(unit.templateId)}
                    />
                  ) : (
                    <Icon className={cn("size-3.5 sm:size-4", RARITY_TEXT_CLASS[unit.rarity])} />
                  )}
                </div>
                <span
                  aria-hidden="true"
                  className={cn(
                    "unit-role-seal absolute -bottom-0.5 -right-0.5 size-3.5 sm:size-4 rounded-full border grid place-items-center",
                    unit.isBoss
                      ? "bg-[#3a1219] border-amber-300/80 text-amber-200"
                      : isPlayer
                        ? "bg-[#142236] border-sky-300/70 text-sky-200"
                        : "bg-[#2c151d] border-rose-300/70 text-rose-200",
                  )}
                >
                  <Icon className="size-2 sm:size-2.5" />
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="hidden sm:flex [@media(max-height:540px)]:!hidden items-center justify-between gap-1">
                  <p className="text-[9px] font-semibold text-slate-200/90 leading-none truncate">
                    {ROLE_LABEL[unit.role] || unit.role}
                  </p>
                  <span className="text-[8.5px] font-bold text-amber-200/90 bg-[#121625]/90 border border-[#c79a4b]/30 rounded px-1 py-0.2 font-combat-num leading-none shrink-0">
                    Cấp {unit.level}
                  </span>
                </div>
                <div className="flex sm:hidden [@media(max-height:540px)]:!flex items-center justify-between text-[8px] font-combat-num text-slate-200 leading-none">
                  <span className="truncate font-semibold">{fmtShortNum(unit.hp)}</span>
                  {shieldHp > 0 && <span className="text-sky-300 font-bold">🛡</span>}
                </div>
                <div className="hidden sm:flex [@media(max-height:540px)]:!hidden items-center justify-between text-[8.5px] font-combat-num text-slate-300/90 leading-none mt-1">
                  <span>{Math.round(hpPct)}% HP</span>
                  <span className={cn("font-bold", isUltReady ? "text-[#f8de7e]" : "text-[#7ab6e8]/90")}>
                    ⚡{unit.energy}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* HP + LoL Delayed Yellow Damage Trail + Segments + Shield Bar */}
          <div className="unit-hp-wrap mb-0.5 sm:mb-1 [@media(max-height:760px)]:!mb-0.5">
            <MobaHpBar
              unitUid={unit.uid}
              hp={unit.hp}
              hpMax={unit.hpMax}
              shieldHp={shieldHp}
              isPlayer={!!isPlayer}
              isBoss={!!unit.isBoss}
              className="mb-0.5 [@media(max-height:760px)]:!mb-0"
            />
            <div className="hidden sm:flex [@media(max-height:540px)]:!hidden items-center justify-between text-[8.5px] font-combat-num tabular-nums text-slate-200/90 leading-none">
              <span>{unit.hp.toLocaleString()}/{unit.hpMax.toLocaleString()}</span>
              {shieldHp > 0 && (
                <span className="text-sky-300 font-bold">🛡{shieldHp.toLocaleString()}</span>
              )}
            </div>
          </div>

          {/* Dummies show Total Damage Taken on their info frame; Heroes show Energy bar */}
          {unit.isDummy ? (
            <div className="rounded-md border border-amber-400/35 bg-slate-950/85 px-1.5 py-0.5 sm:py-1 flex items-center justify-between gap-1 text-[8px] sm:text-[9.5px] font-combat-num tabular-nums mb-0.5">
              <span className="text-amber-200/85 truncate">Tổng ST</span>
              <span className="font-bold text-amber-300 shrink-0">{(unit.damageTakenTotal ?? 0).toLocaleString()}</span>
            </div>
          ) : (
            <div className="unit-energy-wrap mb-0.5 sm:mb-1 [@media(max-height:760px)]:!mb-0.5">
              <div className="h-1 bg-slate-950/95 border border-[#7ab6e8]/30 rounded-full overflow-hidden">
                <div className={cn("h-full rounded-full transition-[width] duration-200", isUltReady ? "energy-bar-fill" : "bg-[#7ab6e8]/80")} style={{ width: `${energyPct}%` }} />
              </div>
            </div>
          )}

          {/* Status badges (<span role="button"> — never nested <button>) */}
          {visibleStatuses.length > 0 && (
            <div className="relative z-10 flex flex-wrap gap-0.5 items-center">
              {visibleStatuses.slice(0, 2).map((s) => (
                <span
                  key={s.id}
                  role="button"
                  tabIndex={clickable ? -1 : 0}
                  title={`${s.name} (${s.turns < 9990 ? s.turns + "t" : "∞"}) — Bấm để xem`}
                  onClick={(e) => {
                    if (clickable) return
                    e.stopPropagation()
                    onStatusClick?.({ kind: s.kind, name: s.name, value: s.value, turns: s.turns })
                  }}
                  onKeyDown={(e) => {
                    if (clickable) return
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      e.stopPropagation()
                      onStatusClick?.({ kind: s.kind, name: s.name, value: s.value, turns: s.turns })
                    }
                  }}
                  className={cn("inline-flex items-center text-[6.5px] sm:text-[7px] [@media(max-height:540px)]:!text-[6.5px] px-0.5 sm:px-1 [@media(max-height:540px)]:!px-0.5 rounded border cursor-pointer hover:scale-105 transition-transform leading-tight", STATUS_COLOR[s.kind] || "bg-muted border-muted-foreground/30 text-muted-foreground")}
                >
                  <span>{STATUS_ICON[s.kind]}</span>
                  <span className="hidden sm:inline [@media(max-height:540px)]:!hidden ml-0.5">{s.name.slice(0, 4)}</span>
                </span>
              ))}
              {visibleStatuses.length > 2 && (
                <span className="text-[6.5px] sm:text-[7px] text-slate-400 font-combat-num">+{visibleStatuses.length - 2}</span>
              )}
            </div>
          )}

          {/* Equipment mini icons (desktop/tablet) */}
          {Object.values(unit.equipment).filter(Boolean).length > 0 && (
            <div className="unit-equip-row hidden sm:flex [@media(max-height:540px)]:!hidden flex-wrap gap-0.5 mt-1 [@media(max-height:760px)]:mt-0.5">
              {(["weapon", "armor", "trinket"] as const).map(slot => {
                const itemId = unit.equipment[slot]
                if (!itemId) return null
                const item = ITEMS_BY_ID[itemId]
                if (!item) return null
                const slotIcon = slot === "weapon" ? "⚔" : slot === "armor" ? "🛡" : "💍"
                const rarityColors: Record<string, string> = {
                  common: "text-gray-400", rare: "text-blue-400", epic: "text-purple-400",
                  legendary: "text-yellow-400", mythic: "text-red-400", celestial: "text-cyan-400",
                  transcendent: "text-pink-400", divine: "text-amber-300", primordial: "text-rose-500",
                }
                return (
                  <span key={slot}
                    title={`${item.name}\n${item.description}${item.passive ? `\n✦ ${item.passive.description}` : ""}`}
                    className={cn("text-[8px] px-1 rounded border border-current/30 bg-current/5 cursor-help", rarityColors[item.rarity] || "text-gray-400")}>
                    {slotIcon}
                  </span>
                )
              })}
            </div>
          )}
        </button>
      </div>
    </div>
  )
}, unitCardPropsEqual)

// ── Skill Button (Tactical Dock) ─────────────────────────────────────────────
const SkillButton = memo(function SkillButton({ skill, index, unit, selected, noCooldown, onSelect }: {
  skill: Skill; index: 0 | 1 | 2; unit: BattleUnit; selected: boolean; noCooldown?: boolean; onSelect: () => void
}) {
  const cd = unit.cooldowns[index]
  const isUlt = skill.ultimate === true
  const check = canCastSkill(unit, index, { noCooldown })
  const canCast = check.ok
  const ultReadyVisual = isUlt && (noCooldown || unit.energy >= 100)
  const isAOE = ["all-enemies", "all-allies", "self"].includes(skill.targeting)
  const dmgType = skill.effects.find(e => e.damage)?.damage?.type
  const [pressing, setPressing] = useState(false)

  const handleClick = useCallback(() => {
    if (!canCast) return
    setPressing(true)
    setTimeout(() => setPressing(false), 180)
    onSelect()
  }, [canCast, onSelect])

  return (
    <Button
      variant={selected ? "default" : isUlt ? "outline" : "secondary"}
      className={cn(
        "skill-btn h-auto py-1 px-1.5 sm:py-1.5 sm:px-2.5 [@media(max-height:540px)]:!py-1 [@media(max-height:540px)]:!px-2 flex flex-col items-start gap-0.5 relative overflow-hidden text-left rounded-xl",
        isUlt && "skill-btn-ult",
        ultReadyVisual && "skill-btn-ult-ready border-[#e2b154]",
        selected && "!border-amber-300 ring-2 ring-amber-400/80 scale-[1.02]",
        !canCast && "opacity-45 cursor-not-allowed",
        pressing && "btn-press",
      )}
      disabled={!canCast}
      onClick={handleClick}
    >
      {isUlt && (
        <div className="absolute bottom-0 left-0 h-1 rounded-b transition-all duration-500"
          style={{ width: `${noCooldown ? 100 : unit.energy}%`, background: ultReadyVisual ? "#f8de7e" : "#7ab6e8" }} />
      )}
      {selected && <div className="absolute inset-0 bg-amber-400/10 pointer-events-none rounded-xl" />}
      <div className="flex items-center gap-1 sm:gap-2 w-full">
        <SkillEmblem skill={skill} size="sm" className="!size-5 sm:!size-7 [@media(max-height:540px)]:!size-5 rounded-md sm:rounded-lg shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-0.5 sm:gap-1 w-full">
            {isUlt && <Star className="size-2.5 sm:size-3 text-[#f8de7e] shrink-0" />}
            <span className={cn("font-combat-title text-[10px] sm:text-[11px] font-bold truncate", isUlt ? "text-[#f8de7e]" : "text-slate-100")}>{skill.name}</span>
            {dmgType && (
              <span className={cn(
                "ml-auto hidden sm:inline [@media(max-height:540px)]:!hidden text-[9px] font-bold shrink-0",
                dmgType === "magic" ? "text-[#7ab6e8]" : dmgType === "true" ? "text-[#f5eedc]" : "text-[#e8a87c]",
              )}>
                {dmgType === "magic" ? "✦ Phép" : dmgType === "true" ? "✯ Chuẩn" : "⚔ Vật lý"}
              </span>
            )}
            {isAOE && <span className={cn(dmgType ? "ml-1" : "ml-auto", "hidden sm:inline [@media(max-height:540px)]:!hidden text-[8.5px] font-bold bg-[#7ab6e8]/18 text-[#9cd0f5] border border-[#7ab6e8]/35 px-1 rounded shrink-0")}>Toàn bộ</span>}
          </div>
          <span className={cn("text-[9px] sm:text-[10px] font-combat-num block leading-none mt-0.5 truncate", canCast ? (noCooldown ? "text-[#f8de7e]" : "text-emerald-300") : "text-slate-400")}>
            {noCooldown
              ? (isUlt ? "★ ∞ SẴN SÀNG" : "∞ Sẵn sàng")
              : cd > 0 ? `⏳ ${cd} lượt` : isUlt ? (unit.energy >= 100 ? "★ SẴN SÀNG" : `⚡ ${unit.energy}/100`) : "✓ Sẵn sàng"}
          </span>
        </div>
      </div>
      <span className="hidden md:line-clamp-1 [@media(max-height:540px)]:!hidden text-[10px] text-slate-300/85 text-left leading-snug">{skill.description}</span>
    </Button>
  )
})

const ActiveHeroMiniBadge = memo(function ActiveHeroMiniBadge({ unit }: { unit: BattleUnit }) {
  const Icon = ROLE_ICON[unit.role] || Sword
  const tpl = !unit.isDummy ? HEROES_BY_ID[unit.templateId] : undefined
  const avatarSrc = useAvatar(tpl ? {
    templateId: unit.templateId, name: unit.name, role: unit.role,
    rarity: unit.rarity, origins: unit.origins, isEnemy: unit.side === "enemy", flavor: tpl.flavor,
  } : null)
  const hpPct = unit.hpMax > 0 ? Math.max(0, Math.min(100, (unit.hp / unit.hpMax) * 100)) : 0
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
      {!unit.isDummy && (
        <div className={cn("unit-avatar-socket size-7 sm:size-8 rounded-lg border-2 overflow-hidden shrink-0 grid place-items-center bg-[#0f121d]", RARITY_BG_CLASS[unit.rarity])}>
          {avatarSrc
            ? <img src={avatarSrc} alt={unit.name} referrerPolicy="no-referrer" className={getHeroAvatarImgClass(unit.templateId)} />
            : <Icon className={cn("size-3.5 sm:size-4", RARITY_TEXT_CLASS[unit.rarity])} />
          }
        </div>
      )}
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <span className={cn("font-combat-title text-[11px] sm:text-xs font-bold truncate", RARITY_TEXT_CLASS[unit.rarity])}>
            {unit.name}
          </span>
          <span className="hidden sm:inline text-[9.5px] px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-400/35 text-amber-200 shrink-0">
            {ROLE_LABEL[unit.role] || unit.role}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[9.5px] sm:text-[10px] font-combat-num text-slate-300 leading-none mt-0.5">
          <span>❤ {fmtShortNum(unit.hp)} ({Math.round(hpPct)}%)</span>
          <span className="text-[#7ab6e8]">⚡ {unit.energy}/{unit.energyMax}</span>
        </div>
      </div>
    </div>
  )
})

// ── Action Panel (Tactical Command Dock) ─────────────────────────────────────
const ActionPanel = memo(function ActionPanel({
  activeUnit, selectedSkill, setSelectedSkill, selectedPotionUid, setSelectedPotionUid, fireAOEorSelf, awaiting, onSkipTurn, onChangeRow, combat,
}: {
  activeUnit: BattleUnit | undefined
  selectedSkill: 0 | 1 | 2 | "basic" | "potion" | null
  setSelectedSkill: (v: 0 | 1 | 2 | "basic" | "potion" | null) => void
  selectedPotionUid: string | null
  setSelectedPotionUid: (v: string | null) => void
  fireAOEorSelf: (idx: 0 | 1 | 2) => void
  awaiting: boolean
  onSkipTurn: () => void
  onChangeRow: (unitUid: string) => void
  combat: NonNullable<ReturnType<typeof useGame>["state"]["combat"]>
}) {
  const inventory = useGameSelector(s => s.inventory)
  const { play: playSound } = useSound()
  const [showPotionPicker, setShowPotionPicker] = useState(false)

  const potions = inventory
    .map((i) => ({ inv: i, item: ITEMS_BY_ID[i.itemId] }))
    .filter((x): x is typeof x & { item: NonNullable<typeof x.item> } => !!x.item && x.item.kind === "potion")
  const noCooldown = Boolean(combat.isTraining && combat.trainingConfig?.noCooldown)
  const potionCount = potions.reduce((a, p) => a + p.inv.quantity, 0)
  const potionCdRoundsLeft = Math.max(0, 2 - (combat.round - (combat.potionLastUsedRound ?? -99)))
  const potionOnCd = !noCooldown && potionCdRoundsLeft > 0

  if (!activeUnit) return null
  const isPlayerTurn = activeUnit.side === "player" && awaiting

  const requiresTarget = (sk: Skill) => sk.targeting === "enemy" || sk.targeting === "ally"

  const handleSkillClick = (idx: 0 | 1 | 2) => {
    const sk = activeUnit.skills[idx]
    if (!sk) return
    playSound("ui_click")
    if (requiresTarget(sk)) { setSelectedSkill(selectedSkill === idx ? null : idx) }
    else { fireAOEorSelf(idx) }
  }

  const targetHint = (() => {
    if (selectedSkill === "basic") return "⚔ Chọn 1 kẻ địch để tấn công..."
    if (selectedSkill === "potion" && selectedPotionUid) return "🧪 Chọn 1 đồng minh để dùng thuốc..."
    if (typeof selectedSkill === "number") {
      const sk = activeUnit.skills[selectedSkill]
      if (!sk) return null
      return sk.targeting === "ally" ? `💙 Chọn đồng minh để dùng "${sk.name}"...` : `🎯 Chọn kẻ địch để dùng "${sk.name}"...`
    }
    return null
  })()

  return (
    <div className="combat-action-dock rounded-xl sm:rounded-2xl border border-[#c79a4b]/35 p-1.5 sm:p-2.5 space-y-1 sm:space-y-1.5 [@media(max-height:540px)]:!space-y-1">
      <div className="flex items-center justify-between gap-2">
        <ActiveHeroMiniBadge unit={activeUnit} />
        <div className="flex items-center gap-1.5 shrink-0">
          {!isPlayerTurn && (
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-combat-title text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-lg px-2 py-0.5 sm:py-1">
              <Sparkles className="size-3 animate-spin" />
              Lượt địch...
            </span>
          )}
          {isPlayerTurn && targetHint && (
            <div className="flex items-center gap-1 text-[9.5px] sm:text-[11px] text-amber-200 bg-amber-500/15 border border-amber-400/35 rounded-lg px-2 py-0.5 sm:py-1 max-w-[165px] sm:max-w-xs truncate">
              <AlertTriangle className="size-3 shrink-0 text-amber-300" />
              <span className="truncate">{targetHint}</span>
            </div>
          )}
          {selectedSkill !== null && (
            <Button size="sm" variant="ghost" className="h-6 sm:h-7 px-1.5 sm:px-2 text-[10px] text-slate-300 hover:text-white"
              onClick={() => { playSound("ui_click"); setSelectedSkill(null); setSelectedPotionUid(null); setShowPotionPicker(false) }}>
              <X className="size-3 mr-0.5" />Hủy
            </Button>
          )}
        </div>
      </div>

      {isPlayerTurn && (
        <>
          <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
            {activeUnit.skills.map((skill, i) => !skill ? null : (
              <SkillButton key={skill.id} skill={skill} index={i as 0 | 1 | 2}
                unit={activeUnit} selected={selectedSkill === i} noCooldown={noCooldown} onSelect={() => handleSkillClick(i as 0 | 1 | 2)} />
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
            <Button variant="outline" size="sm"
              className={cn("gap-1 text-[11px] sm:text-xs h-9 [@media(max-height:540px)]:h-[34px] px-1.5 font-semibold border-[#c79a4b]/35 bg-[#181d2e]/90 hover:border-amber-400/70 hover:text-amber-200", selectedSkill === "basic" && "border-amber-300 bg-amber-500/20 text-amber-100 ring-1 ring-amber-400/50",
                activeUnit.isResting && activeUnit.range === "melee" && "opacity-40 cursor-not-allowed")}
              title={activeUnit.isResting && activeUnit.range === "melee" ? "Đang nghỉ ngơi — không thể tấn công thường" : undefined}
              onClick={() => {
                if (activeUnit.isResting && activeUnit.range === "melee") return
                playSound("ui_click")
                setSelectedSkill(selectedSkill === "basic" ? null : "basic")
              }}>
              {(activeUnit.role === "mage" || activeUnit.role === "support")
                ? <Sparkles className="size-3 sm:size-3.5 text-purple-400" />
                : <Swords className="size-3 sm:size-3.5 text-red-400" />}
              Đánh
            </Button>
            <Button variant="outline" size="sm"
              className={cn(
                "gap-1 text-[11px] sm:text-xs h-9 [@media(max-height:540px)]:h-[34px] px-1 font-semibold border-[#c79a4b]/35 bg-[#181d2e]/90",
                activeUnit.row === "back"
                  ? "border-emerald-500/60 text-emerald-300 hover:bg-emerald-500/15"
                  : "hover:border-sky-400/60 hover:text-sky-200",
                activeUnit.isResting && "border-emerald-500/60 text-emerald-300"
              )}
              title={activeUnit.row === "front"
                ? "Lui về hàng sau (tướng cận chiến sẽ nghỉ ngơi, hồi 4% HP/lượt)"
                : "Tiến lên hàng trước (kết thúc nghỉ ngơi)"}
              onClick={() => { playSound("ui_click"); onChangeRow(activeUnit.uid); setSelectedSkill(null) }}>
              {activeUnit.row === "front"
                ? <><ArrowDown className="size-3 sm:size-3.5 shrink-0" /><span className="truncate">Lui sau{activeUnit.range === "melee" ? " 💤" : ""}</span></>
                : <><ArrowUp className="size-3 sm:size-3.5 shrink-0" /><span className="truncate">Tiến lên</span></>
              }
            </Button>
            <Button variant="outline" size="sm"
              className={cn("gap-1 text-[11px] sm:text-xs h-9 [@media(max-height:540px)]:h-[34px] px-1.5 font-combat-num font-semibold border-[#c79a4b]/35 bg-[#181d2e]/90 hover:border-emerald-400/60", showPotionPicker && "border-amber-300 bg-amber-500/20 text-amber-100",
                potionOnCd && "opacity-60 border-orange-500/40")}
              disabled={potionCount === 0 || potionOnCd}
              title={potionOnCd ? `Hồi chiêu — ${potionCdRoundsLeft} vòng nữa` : "Dùng thuốc (1 lần/2 vòng, không mất lượt)"}
              onClick={() => { playSound("ui_click"); setShowPotionPicker(v => !v); if (selectedSkill !== "potion") setSelectedSkill(null) }}>
              <FlaskConical className="size-3 sm:size-3.5" />
              {potionOnCd ? `${potionCdRoundsLeft}v` : `${potionCount}`}
            </Button>
            <Button variant="outline" size="sm"
              className="gap-1 text-[11px] sm:text-xs h-9 [@media(max-height:540px)]:h-[34px] px-1.5 border-[#c79a4b]/30 bg-[#181d2e]/90 text-slate-300 hover:text-amber-200 hover:border-amber-400/60"
              onClick={() => { playSound("ui_click"); onSkipTurn(); setSelectedSkill(null) }}>
              <Wind className="size-3 sm:size-3.5" /><span className="truncate">Bỏ qua</span>
            </Button>
          </div>

          {showPotionPicker && potions.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 border-t border-white/10 max-h-28 overflow-y-auto">
              {potions.map(({ inv, item }) => (
                <Button key={inv.uid} size="sm" variant={selectedPotionUid === inv.uid ? "default" : "outline"}
                  className="h-auto py-1 px-2 flex flex-col items-start gap-0.5 text-left"
                  onClick={() => { playSound("ui_click"); setSelectedPotionUid(inv.uid); setSelectedSkill("potion"); setShowPotionPicker(false) }}>
                  <span className={cn("font-combat-title text-[10px] font-bold truncate w-full", RARITY_TEXT_CLASS[item.rarity])}>{item.name}</span>
                  <span className="text-[9px] font-combat-num opacity-75">×{inv.quantity}</span>
                </Button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
})

// ── Side Panel (Log + Stats — Slide-over drawer on mobile, inline on lg+) ────
type SidePanelTab = "log" | "stats"

const CombatLogItem = memo(function CombatLogItem({
  entry,
}: {
  entry: NonNullable<ReturnType<typeof useGame>["state"]["combat"]>["log"][number]
}) {
  const cleanText = useMemo(() => entry.text.replace(/\s*\[src:[^\]]*\]/g, ""), [entry.text])
  return (
    <p
      className={cn(
        "leading-relaxed py-0.5 border-b border-border/20",
        entry.kind === "damage" && "text-[#e8a87c]",
        entry.kind === "heal" && "text-[#78cca1]",
        entry.kind === "status" && "text-[#7ab6e8]",
        entry.kind === "victory" && "text-[#f8de7e] font-bold",
        entry.kind === "defeat" && "text-[#e05d4e] font-bold",
        entry.kind === "system" && "text-primary/85 font-semibold",
        (!entry.kind || entry.kind === "info") && "text-muted-foreground",
      )}
    >
      {cleanText}
    </p>
  )
})

const SidePanel = memo(function SidePanel({
  combat,
  logRef,
  dmgMap,
  isOpen,
  tab,
  onTabChange,
  onToggle,
}: {
  combat: NonNullable<ReturnType<typeof useGame>["state"]["combat"]>
  logRef: React.RefObject<HTMLDivElement | null>
  dmgMap: Record<string, { dmg: number; heal: number; taken: number }>
  isOpen: boolean
  tab: SidePanelTab
  onTabChange: (tab: SidePanelTab) => void
  onToggle: () => void
}) {
  const { play: playSound } = useSound()
  const lastLogCount = combat.log.length
  const visibleLogs = useMemo(
    () => (combat.log.length > 45 ? combat.log.slice(-45) : combat.log),
    [combat.log],
  )

  if (!isOpen) return null

  return (
    <>
      {/* Mobile / tablet backdrop */}
      <div
        className="fixed inset-0 z-55 bg-black/55 lg:hidden"
        onClick={onToggle}
        aria-hidden="true"
      />
      <aside className={cn(
        "fixed inset-y-0 right-0 z-60 w-[min(86vw,300px)] bg-[#131724]/98 border-l border-[#c79a4b]/40 shadow-2xl flex flex-col",
        "lg:static lg:z-auto lg:w-64 lg:bg-card/45 lg:border-l lg:border-border lg:shadow-none lg:flex-shrink-0",
      )}>
        <div className="flex items-center justify-between px-2.5 py-2 border-b border-border flex-shrink-0 min-h-[38px]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => { playSound("ui_click"); onTabChange("log") }}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-sans font-bold uppercase tracking-wider transition-colors",
                tab === "log" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <ScrollText className="size-3" />
              Nhật ký
              {lastLogCount > 0 && (
                <span className="ml-0.5 text-[10px] bg-primary/20 text-primary px-1 rounded">{lastLogCount}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => { playSound("ui_click"); onTabChange("stats") }}
              className={cn(
                "flex items-center gap-1 px-2 py-1 rounded text-[10.5px] font-sans font-bold uppercase tracking-wider transition-colors",
                tab === "stats" ? "bg-primary/20 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <BarChart2 className="size-3" />
              Sát thương
            </button>
          </div>
          <button
            type="button"
            onClick={() => { playSound("ui_click"); onToggle() }}
            className="p-1 rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
            title="Đóng bảng"
          >
            <X className="size-4" />
          </button>
        </div>

        {tab === "log" && (
          <div ref={logRef} className="flex-1 overflow-y-auto p-2.5 space-y-0.5 text-[10px] font-mono min-h-0">
            {visibleLogs.map((l) => (
              <CombatLogItem key={l.id} entry={l} />
            ))}
          </div>
        )}

        {tab === "stats" && (
          <div className="flex-1 overflow-y-auto min-h-0">
            <DamageStatsPanel units={combat.units} dmgMap={dmgMap} />
          </div>
        )}
      </aside>
    </>
  )
})

interface CutInBannerData {
  id: number
  unitName: string
  skillName: string
  badge: string
  subtitle?: string
  color: string
  secondaryColor?: string
  isBoss: boolean
  isUlt: boolean
  ultTheme?: UltCutsceneKind
  heroUltId?: string
  cutInLayout?: CutInLayout
  casterSide: "player" | "enemy"
  avatarSrc?: string
  unitTemplateId?: string
  durMs?: number
}

interface CombatOverlaysHandle {
  showCutIn: (data: CutInBannerData | null, clearAfterMs?: number) => void
  showBossFlash: (color: string | null, clearAfterMs?: number) => void
  clearAll: () => void
}

const CombatTransientOverlays = memo(forwardRef<CombatOverlaysHandle>(function CombatTransientOverlays(_props, ref) {
  const [cutIn, setCutIn] = useState<CutInBannerData | null>(null)
  const [bossFlashColor, setBossFlashColor] = useState<string | null>(null)
  const cutInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (cutInTimerRef.current) clearTimeout(cutInTimerRef.current)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    }
  }, [])

  useImperativeHandle(ref, () => ({
    showCutIn: (data, clearAfterMs) => {
      if (cutInTimerRef.current) clearTimeout(cutInTimerRef.current)
      setCutIn(data)
      if (data && clearAfterMs && clearAfterMs > 0) {
        cutInTimerRef.current = setTimeout(() => setCutIn(null), clearAfterMs)
      }
    },
    showBossFlash: (color, clearAfterMs) => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      setBossFlashColor(color)
      if (color && clearAfterMs && clearAfterMs > 0) {
        flashTimerRef.current = setTimeout(() => setBossFlashColor(null), clearAfterMs)
      }
    },
    clearAll: () => {
      if (cutInTimerRef.current) clearTimeout(cutInTimerRef.current)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      setCutIn(null)
      setBossFlashColor(null)
    },
  }), [])

  return (
    <>
      {bossFlashColor && (
        <div
          aria-hidden="true"
          className="boss-flash-overlay pointer-events-none absolute inset-0 z-30"
          style={{ background: `radial-gradient(circle at 50% 45%, ${bossFlashColor}35, transparent 70%)` }}
        />
      )}

      {cutIn && cutIn.isUlt ? (
        <div
          key={cutIn.id}
          aria-live="polite"
          className="ult-skill-callout pointer-events-none absolute top-2 sm:top-3 left-1/2 z-40 max-w-[88%]"
          style={{ animationDuration: `${cutIn.durMs ?? 1500}ms` }}
        >
          <div
            className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1 rounded-full border bg-[#060914]/95 shadow-lg"
            style={{
              borderColor: cutIn.color,
              boxShadow: `0 0 18px ${cutIn.color}55`,
            }}
          >
            <span
              className="text-[8px] sm:text-[9px] font-black px-1.5 py-0.2 rounded text-slate-950 uppercase tracking-wider shrink-0"
              style={{ background: cutIn.color }}
            >
              {cutIn.badge}
            </span>
            <span className="font-combat-title text-[11px] sm:text-xs font-black text-white truncate">
              {cutIn.skillName}
            </span>
          </div>
        </div>
      ) : cutIn ? (
        <div
          key={cutIn.id}
          aria-live="polite"
          className="boss-cutin-banner pointer-events-none absolute top-2 sm:top-3 left-1/2 -translate-x-1/2 z-40 max-w-[94%] sm:max-w-lg"
        >
          <div
            className="flex items-center gap-2 sm:gap-3 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border-2 shadow-2xl overflow-hidden relative"
            style={{
              background: cutIn.isBoss
                ? "linear-gradient(125deg, rgba(84,12,28,0.96), rgba(20,8,30,0.96))"
                : "linear-gradient(125deg, rgba(16,32,70,0.96), rgba(10,16,38,0.96))",
              borderColor: cutIn.color,
            }}
          >
            {cutIn.avatarSrc && (
              <div className="size-8 sm:size-10 rounded-lg overflow-hidden border-2 shrink-0" style={{ borderColor: cutIn.color }}>
                <img src={cutIn.avatarSrc} alt={cutIn.unitName} className={getHeroAvatarImgClass(cutIn.unitTemplateId)} />
              </div>
            )}
            <span
              className="text-[8px] sm:text-[9px] font-black px-1.5 sm:px-2 py-0.5 rounded text-slate-950 uppercase tracking-wider shrink-0"
              style={{ background: cutIn.color }}
            >
              {cutIn.badge}
            </span>
            <div className="min-w-0">
              <p className="font-combat-title text-[11px] sm:text-sm font-black text-white truncate">
                {cutIn.unitName} · {cutIn.skillName}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}))

// ── Main Combat Screen ───────────────────────────────────────────────────────
export function CombatScreen() {
  const {
    dispatch, combatChooseSkill, combatBasicAttack, combatUsePotion, combatFlee,
    combatSkipTurn, combatChangeRow, towerContinue, towerGiveUp,
    trainingSpawnDummy, trainingSpawnBot, trainingHealPlayerTeam, trainingResetDummyStats, trainingClearUnits,
    trainingSetHeroSlot, trainingToggleHeroRow, trainingSetHeroLevel, trainingToggleNoCooldown,
  } = useGameActions()
  // PERF (Dirty Flag): chỉ re-render khi các field quan trọng thay đổi
  // Log append không trigger re-render nữa
  const combat = useGameSelector(s => s.combat, (a, b) => {
    if (a === b) return true
    if (!a || !b) return a === b
    return (
      a.round               === b.round               &&
      a.activeUnitIndex     === b.activeUnitIndex      &&
      a.awaitingPlayerInput === b.awaitingPlayerInput  &&
      a.ended               === b.ended                &&
      a.stage               === b.stage                &&
      a.log.length          === b.log.length           &&
      a.units               === b.units                &&
      a.watchMode           === b.watchMode            &&
      a.watchSpeed          === b.watchSpeed           &&
      a.isTraining          === b.isTraining           &&
      a.trainingConfig      === b.trainingConfig       &&
      a.appliedRewards      === b.appliedRewards       &&
      a.order               === b.order
    )
  })
  const towerState = useGameSelector(s => s.towerState)
  const heroes = useGameSelector(s => s.heroes)
  const team = useGameSelector(s => s.team)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const winStreak = useGameSelector(s => s.winStreak ?? 0)
  const perfectStreak = useGameSelector(s => s.perfectStreak ?? 0)
  const isTowerMode = !!towerState

  // Prefer exact rewards settled by BATCH_COMBAT_REWARDS so Victory modal matches ledger & true replay status
  const displayedRewards = useMemo(() => {
    if (combat?.appliedRewards) return combat.appliedRewards
    if (!combat?.rewards) return null
    const isWatchMode = !!combat.watchMode
    const isReplay = !isTowerMode && combat.stage <= clearedStage
    if (isReplay || isWatchMode) {
      return {
        ...combat.rewards,
        gold: Math.floor(combat.rewards.gold / 2),
        gems: Math.floor(combat.rewards.gems / 2),
        xp: Math.floor(combat.rewards.xp / 2),
        items: [],
        isHalved: true,
      }
    }
    return { ...combat.rewards, isHalved: false }
  }, [combat?.appliedRewards, combat?.rewards, combat?.watchMode, combat?.stage, isTowerMode, clearedStage])
  const { play: playSound } = useSound()
  const { startMusic, stopMusic, getCurrentMode } = useMusicPlayer()
  const prevEndedRef = useRef<string | null | undefined>(null)
  const prevStageRef = useRef<number | null>(null)

  const arenaRef = useRef<HTMLDivElement>(null)
  const arenaCanvasRef = useRef<CombatArenaCanvasHandle>(null)
  const unitElemMap = useRef<Record<string, HTMLElement | null>>({})
  const unitBoxCacheRef = useRef<Map<string, { x: number; y: number; w: number; h: number } | null>>(new Map())
  const arenaRectRef = useRef<DOMRect | null>(null)
  const lastArenaSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 })
  const invalidateArenaBoxes = useCallback(() => {
    unitBoxCacheRef.current.clear()
    arenaRectRef.current = null
  }, [])
  const registerUnitElem = useCallback((uid: string, el: HTMLElement | null) => {
    if (unitElemMap.current[uid] !== el) {
      unitElemMap.current[uid] = el
      unitBoxCacheRef.current.delete(uid)
    }
  }, [])

  const getUnitBox = useCallback((uid: string) => {
    const cache = unitBoxCacheRef.current
    if (cache.has(uid)) {
      return cache.get(uid) ?? null
    }
    const arenaEl = arenaRef.current
    const el = unitElemMap.current[uid]
    if (!arenaEl || !el) {
      return null
    }
    const aRect = arenaRectRef.current ?? (arenaRectRef.current = arenaEl.getBoundingClientRect())
    // Batch-measure all currently mounted units in a single layout pass on cache miss
    for (const [k, node] of Object.entries(unitElemMap.current)) {
      if (!node || cache.has(k)) continue
      const uRect = node.getBoundingClientRect()
      if (uRect.width > 0 && uRect.height > 0) {
        cache.set(k, {
          x: uRect.left + uRect.width / 2 - aRect.left,
          y: uRect.top + uRect.height / 2 - aRect.top,
          w: uRect.width,
          h: uRect.height,
        })
      }
    }
    return cache.get(uid) ?? null
  }, [])

  const launchProjectile = useCallback((fromUid: string, toUid: string, kind: ProjectileKind, color?: string) => {
    const from = getUnitBox(fromUid)
    const to = getUnitBox(toUid)
    if (!from || !to) return
    arenaCanvasRef.current?.launchProjectile({
      kind,
      fromX: from.x,
      fromY: from.y,
      toX: to.x,
      toY: to.y,
      color,
    })
  }, [getUnitBox])

  const spawnArenaShockwave = useCallback((targetUid: string, color: string, maxRadius = 135) => {
    const box = getUnitBox(targetUid)
    if (!box) return
    arenaCanvasRef.current?.spawnShockwave({
      x: box.x,
      y: box.y,
      color,
      maxRadius,
    })
  }, [getUnitBox])

  const spawnArenaEffect = useCallback((target: BattleUnit, event: VfxEvent, isCrit?: boolean, tintColor?: string) => {
    const box = getUnitBox(target.uid)
    if (!box) return
    arenaCanvasRef.current?.spawnEffect({
      event,
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      side: target.side as "player" | "enemy",
      isCrit,
      tintColor,
    })
  }, [getUnitBox])

  const spawnArenaFloat = useCallback((targetUid: string, text: string, color: string, variant: "normal" | "crit" | "crit_physical" | "crit_magic" | "crit_true" | "heal" | "dot" | "miss" = "normal") => {
    const box = getUnitBox(targetUid)
    if (!box) return
    arenaCanvasRef.current?.spawnFloatingText({
      x: box.x,
      y: box.y - box.h * 0.25,
      text,
      color,
      variant,
    })
  }, [getUnitBox])

  const transientOverlayRef = useRef<CombatOverlaysHandle>(null)
  const [ultSpotlight, setUltSpotlight] = useState<{
    id: number
    casterUid: string
    targetUid?: string
    targetUids?: string[]
    phase: "freeze" | "flash" | "impact"
    color: string
    secondaryColor?: string
    skillName: string
  } | null>(null)
  const [celestialDomain, setCelestialDomain] = useState<{
    id: number
    spec: CelestialDomainSpec
    phase: "impact_flash" | "domain" | "fading"
  } | null>(null)
  const ultFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ultPhaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ultEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const celestialRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const celestialFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const celestialClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const ultActionTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([])
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSkillByCasterRef = useRef<Record<string, { spec: SkillAnimSpec; skillName: string; ts: number; ultReleaseAt?: number }>>({})
  const [displayedUnits, setDisplayedUnits] = useState<BattleUnit[]>(() => combat?.units ?? [])
  const [isUltPlaying, setIsUltPlaying] = useState(false)
  const pendingRevealUnitsRef = useRef<BattleUnit[]>(combat?.units ?? [])
  const unitsReleaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevUnitsLogLenRef = useRef<number>(combat?.log.length ?? 0)
  const prevUnitsStageRef = useRef<number | null>(combat?.stage ?? null)
  const [resultOverlayReady, setResultOverlayReady] = useState(false)
  const endOutroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const endVictoryBounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const combatUnitsRef = useRef(combat?.units)
  combatUnitsRef.current = combat?.units

  const triggerArenaShake = useCallback((durMs: number) => {
    const el = arenaRef.current
    if (!el) return
    el.classList.remove("arena-boss-shake")
    requestAnimationFrame(() => arenaRef.current?.classList.add("arena-boss-shake"))
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current)
    shakeTimerRef.current = setTimeout(() => {
      arenaRef.current?.classList.remove("arena-boss-shake")
    }, durMs)
  }, [])

  const scheduleUltAction = useCallback((fn: () => void, delayMs: number) => {
    if (delayMs <= 0) {
      fn()
      return
    }
    const id = setTimeout(() => {
      ultActionTimersRef.current = ultActionTimersRef.current.filter(t => t !== id)
      fn()
    }, delayMs)
    ultActionTimersRef.current.push(id)
  }, [])

  const clearUltActionTimers = useCallback(() => {
    for (const id of ultActionTimersRef.current) clearTimeout(id)
    ultActionTimersRef.current = []
  }, [])

  useEffect(() => {
    return () => {
      if (ultFlashTimerRef.current) clearTimeout(ultFlashTimerRef.current)
      if (ultPhaseTimerRef.current) clearTimeout(ultPhaseTimerRef.current)
      if (ultEndTimerRef.current) clearTimeout(ultEndTimerRef.current)
      if (celestialRevealTimerRef.current) clearTimeout(celestialRevealTimerRef.current)
      if (celestialFadeTimerRef.current) clearTimeout(celestialFadeTimerRef.current)
      if (celestialClearTimerRef.current) clearTimeout(celestialClearTimerRef.current)
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current)
      if (endOutroTimerRef.current) clearTimeout(endOutroTimerRef.current)
      if (endVictoryBounceTimerRef.current) clearTimeout(endVictoryBounceTimerRef.current)
      if (unitsReleaseTimerRef.current) clearTimeout(unitsReleaseTimerRef.current)
      clearUltActionTimers()
    }
  }, [clearUltActionTimers])

function getSkillCutsceneTiming(
  spec: SkillAnimSpec,
  caster: BattleUnit | undefined,
  isFastSpeed: boolean,
  reducedAnim: boolean,
) {
  const isTrueUlt = !!spec.isUlt
  const isBossCutscene = !isTrueUlt && !!spec.isBossOrUlt && !!(spec.ultTheme || spec.heroUltId)
  const isCelestial = isTrueUlt && isCelestialRarityHero(caster?.templateId, caster?.rarity)
  if (isTrueUlt) {
    const t = getCelestialUltTiming(isFastSpeed, reducedAnim, isCelestial)
    return {
      isTrueUlt: true,
      hasCutscene: !reducedAnim,
      isCelestial,
      freezeMs: t.freezeMs,
      flashLeadMs: t.flashLeadMs,
      cutsceneDurMs: t.cutsceneDurMs,
      impactDelayMs: t.impactDelayMs,
      holdMs: t.holdMs,
      domainSustainMs: t.domainSustainMs,
    }
  }
  if (isBossCutscene) {
    const cutsceneDurMs = reducedAnim ? 0 : (isFastSpeed ? 720 : 1020)
    return {
      isTrueUlt: false,
      hasCutscene: !reducedAnim,
      isCelestial: false,
      freezeMs: 0,
      flashLeadMs: reducedAnim ? 0 : (isFastSpeed ? 75 : 105),
      cutsceneDurMs,
      impactDelayMs: reducedAnim ? 0 : Math.round(cutsceneDurMs * 0.82),
      holdMs: reducedAnim ? 0 : cutsceneDurMs + (isFastSpeed ? 160 : 260),
      domainSustainMs: 0,
    }
  }
  return {
    isTrueUlt: false,
    hasCutscene: false,
    isCelestial: false,
    freezeMs: 0,
    flashLeadMs: 0,
    cutsceneDurMs: 1080,
    impactDelayMs: 0,
    holdMs: 0,
    domainSustainMs: 0,
  }
}

  const triggerCutInAndShake = useCallback((
    caster: BattleUnit,
    skillName: string,
    spec: SkillAnimSpec,
    skillId?: string,
    targetUidsInput?: string | string[],
  ) => {
    const gfx = getGameSettings()
    const perfOff = gfx.graphicsQuality === "low" || (typeof document !== "undefined" && document.documentElement.classList.contains("perf-mode"))
    const reduced = !gfx.animations || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    const avatarEl = unitElemMap.current[caster.uid]?.querySelector("img")
    const avatarSrc = avatarEl?.getAttribute("src") ?? undefined
    const isTrueUlt = !!spec.isUlt
    const fast = gfx.combatSpeed === 2
    const domainSpec = isTrueUlt ? resolveCelestialDomain(caster.templateId, caster.rarity) : null
    const timing = getSkillCutsceneTiming(spec, caster, fast, reduced)
    const freezeMs = timing.freezeMs
    const flashLeadMs = timing.flashLeadMs
    const cutsceneDurMs = timing.cutsceneDurMs
    const resolvedTargetUids = Array.isArray(targetUidsInput)
      ? Array.from(new Set(targetUidsInput.filter(Boolean)))
      : targetUidsInput
        ? [targetUidsInput]
        : []
    const primaryTargetUid = resolvedTargetUids[0]

    transientOverlayRef.current?.showCutIn({
      id: Date.now(),
      unitName: caster.name,
      skillName,
      badge: domainSpec ? `${spec.badgeLabel.split(" · ")[0]} · ${domainSpec.domainName}` : spec.badgeLabel,
      subtitle: spec.ultSubtitle,
      color: spec.tintColor,
      secondaryColor: spec.secondaryColor,
      isBoss: !!caster.isBoss,
      isUlt: isTrueUlt,
      ultTheme: spec.ultTheme,
      heroUltId: spec.heroUltId,
      cutInLayout: spec.cutInLayout,
      casterSide: caster.side === "enemy" ? "enemy" : "player",
      avatarSrc,
      unitTemplateId: caster.templateId,
      durMs: cutsceneDurMs,
    }, cutsceneDurMs)

    if (isTrueUlt && !reduced) {
      if (ultFlashTimerRef.current) clearTimeout(ultFlashTimerRef.current)
      if (ultPhaseTimerRef.current) clearTimeout(ultPhaseTimerRef.current)
      if (ultEndTimerRef.current) clearTimeout(ultEndTimerRef.current)
      if (celestialRevealTimerRef.current) clearTimeout(celestialRevealTimerRef.current)
      if (celestialFadeTimerRef.current) clearTimeout(celestialFadeTimerRef.current)
      if (celestialClearTimerRef.current) clearTimeout(celestialClearTimerRef.current)

      setUltSpotlight({
        id: Date.now(),
        casterUid: caster.uid,
        targetUid: primaryTargetUid,
        targetUids: resolvedTargetUids,
        phase: "freeze",
        color: spec.tintColor,
        secondaryColor: spec.secondaryColor,
        skillName,
      })

      const flashAtMs = Math.max(40, freezeMs - flashLeadMs)
      ultFlashTimerRef.current = setTimeout(() => {
        setUltSpotlight(prev => prev ? { ...prev, phase: "flash" } : null)
        if (domainSpec) {
          setCelestialDomain({
            id: Date.now(),
            spec: domainSpec,
            phase: "impact_flash",
          })
          if (!perfOff) {
            arenaCanvasRef.current?.triggerImpactFlash(domainSpec.impactFlashColor, 0.36)
          }
        } else if (!perfOff) {
          arenaCanvasRef.current?.triggerImpactFlash("#ffffff", 0.16)
        }
      }, flashAtMs)

      ultPhaseTimerRef.current = setTimeout(() => {
        setUltSpotlight(prev => prev ? { ...prev, phase: "impact" } : null)
        if (gfx.screenShake && !perfOff) {
          triggerArenaShake(domainSpec ? 520 : 420)
          arenaCanvasRef.current?.triggerImpactFlash(spec.tintColor, domainSpec ? 0.30 : 0.26)
        }
      }, freezeMs)

      if (domainSpec) {
        const domainReleaseMs = Math.max(flashAtMs + 140, freezeMs)
        celestialRevealTimerRef.current = setTimeout(() => {
          setCelestialDomain(prev => prev ? { ...prev, phase: "domain" } : null)
        }, domainReleaseMs)

        celestialFadeTimerRef.current = setTimeout(() => {
          setCelestialDomain(prev => prev ? { ...prev, phase: "fading" } : null)
        }, Math.max(domainReleaseMs + 300, timing.domainSustainMs - 450))

        celestialClearTimerRef.current = setTimeout(() => {
          setCelestialDomain(null)
        }, timing.domainSustainMs)
      }

      ultEndTimerRef.current = setTimeout(() => {
        setUltSpotlight(null)
      }, cutsceneDurMs)
    }

    if (timing.hasCutscene && timing.holdMs > 0 && typeof window !== "undefined") {
      ;(window as any).__aetheriaUltHoldUntilMs = Math.max(
        (window as any).__aetheriaUltHoldUntilMs ?? 0,
        Date.now() + timing.holdMs,
      )
    }

    if (!reduced && (spec.ultTheme || spec.heroUltId)) {
      const cBox = getUnitBox(caster.uid)
      const targetBoxes = resolvedTargetUids
        .map(uid => getUnitBox(uid))
        .filter((b): b is NonNullable<typeof b> => !!b)
      const tBox = targetBoxes[0] ?? null
      const skillDefForUlt = skillId ? (SKILLS[skillId] ?? SKILLS[skillId.replace(/_evo$/, "")]) : undefined
      const resolvedTargeting =
        skillDefForUlt?.targeting ??
        (resolvedTargetUids.length >= 2 ? "all-enemies" : "enemy")
      arenaCanvasRef.current?.playUltCutscene({
        theme: spec.ultTheme ?? "infinite_blade",
        freezeStyle: spec.freezeStyle,
        heroUltId: spec.heroUltId,
        secondaryColor: spec.secondaryColor,
        skillId,
        targeting: resolvedTargeting,
        color: spec.tintColor,
        casterX: cBox?.x ?? 0,
        casterY: cBox?.y ?? 0,
        targetX: tBox?.x ?? 0,
        targetY: tBox?.y ?? 0,
        targets: targetBoxes.map(b => ({ x: b.x, y: b.y })),
        casterSide: caster.side,
        durationMs: cutsceneDurMs,
        impactStartRatio: isTrueUlt ? freezeMs / cutsceneDurMs : 0.08,
      })
    }

    if (!isTrueUlt && gfx.screenShake && !perfOff && !reduced) {
      triggerArenaShake(340)
      transientOverlayRef.current?.showBossFlash(spec.tintColor, 380)
      arenaCanvasRef.current?.triggerImpactFlash(spec.tintColor, 0.24)
    }
  }, [getUnitBox, triggerArenaShake])

  // Bắt đầu nhạc chiến đấu khi stage thay đổi hoặc bắt đầu trận mới
  useEffect(() => {
    if (!combat || combat.ended) return
    const isBossStage = (combat.stage > 0 && combat.stage % 10 === 0) || combat.units.some(u => u.isBoss)
    const desiredMode = isBossStage ? "boss" : "battle"
    if (combat.stage !== prevStageRef.current || getCurrentMode() !== desiredMode) {
      const isNewStage = combat.stage !== prevStageRef.current
      prevStageRef.current = combat.stage
      startMusic(desiredMode)
      if (isBossStage && isNewStage) {
        playSound("boss_appear")
      }
    }
  }, [combat?.stage, combat?.ended, combat?.units, startMusic, getCurrentMode, playSound])

  const [selectedSkill, setSelectedSkill] = useState<0 | 1 | 2 | "basic" | "potion" | null>(null)
  const [selectedPotionUid, setSelectedPotionUid] = useState<string | null>(null)
  const vfxTriggers = useRef<Record<string, (e: VfxEvent) => void>>({})
  const registerVfx = useCallback((uid: string, trigger: (e: VfxEvent) => void) => {
    vfxTriggers.current[uid] = trigger
  }, [])
  const fireVfx = useCallback((uid: string, event: VfxEvent) => {
    vfxTriggers.current[uid]?.(event)
  }, [])
  const [sidePanelOpen, setSidePanelOpen] = useState(() => (
    typeof window !== "undefined" ? window.innerWidth >= 1024 : false
  ))
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [defeatOverlayHidden, setDefeatOverlayHidden] = useState(false)
  const [inspectedUnitUid, setInspectedUnitUid] = useState<string | null>(null)
  const [statusPopup, setStatusPopup] = useState<{ kind: string; name: string; value: number; turns: number } | null>(null)
  const [arenaBgOk, setArenaBgOk] = useState(true)
  const { settings: gameSettings, updateSettings } = useGameSettings()
  const normalFast = gameSettings.combatSpeed === 2
  const toggleNormalFast = useCallback(() => {
    playSound("ui_click")
    updateSettings({ combatSpeed: gameSettings.combatSpeed === 2 ? 1 : 2 })
  }, [gameSettings.combatSpeed, playSound, updateSettings])
  const inspectedUnit = inspectedUnitUid
    ? combat?.units.find(u => u.uid === inspectedUnitUid) ?? null
    : null
  const logRef = useRef<HTMLDivElement>(null)
  const prevLogLen = useRef(0)
  const processedLogIdsRef = useRef<Set<string>>(new Set())

  const handleInspectUnit = useCallback((u: BattleUnit) => {
    playSound("ui_click")
    setInspectedUnitUid(u.uid)
  }, [playSound])
  const handleStatusClick = useCallback((s: { kind: string; name: string; value: number; turns: number }) => {
    playSound("ui_click")
    setStatusPopup(s)
  }, [playSound])

  const [sidePanelTab, setSidePanelTab] = useState<SidePanelTab>("log")
  const dmgMapRef = useRef<Record<string, { dmg: number; heal: number; taken: number }>>({})
  const [dmgMap, setDmgMap] = useState<Record<string, { dmg: number; heal: number; taken: number }>>({})
  const sidePanelTabRef = useRef<SidePanelTab>("log")
  sidePanelTabRef.current = sidePanelTab
  const sidePanelOpenRef = useRef<boolean>(sidePanelOpen)
  sidePanelOpenRef.current = sidePanelOpen
  const handleSidePanelTabChange = useCallback((nextTab: SidePanelTab) => {
    setSidePanelTab(nextTab)
    if (nextTab === "stats") {
      setDmgMap({ ...dmgMapRef.current })
    }
  }, [])

  useEffect(() => {
    if (!sidePanelOpen || sidePanelTab !== "log") return
    const id = requestAnimationFrame(() => {
      if (logRef.current) logRef.current.scrollTop = 1_000_000_000
    })
    return () => cancelAnimationFrame(id)
  }, [combat?.log.length, sidePanelOpen, sidePanelTab])

  const prevSandboxSigRef = useRef<string>("")
  const prevDummyTotalsRef = useRef<Record<string, number>>({})
  const healFollowupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sync displayedUnits before paint: normal hits update immediately, while Ulti hits
  // hold pre-Ulti HP/dead states until the Ulti cutscene animation finishes.
  useLayoutEffect(() => {
    const clearReleaseTimers = () => {
      if (unitsReleaseTimerRef.current) {
        clearTimeout(unitsReleaseTimerRef.current)
        unitsReleaseTimerRef.current = null
      }
      if (healFollowupTimerRef.current) {
        clearTimeout(healFollowupTimerRef.current)
        healFollowupTimerRef.current = null
      }
    }

    if (!combat) {
      prevUnitsStageRef.current = null
      prevUnitsLogLenRef.current = 0
      prevSandboxSigRef.current = ""
      prevDummyTotalsRef.current = {}
      pendingRevealUnitsRef.current = []
      clearReleaseTimers()
      setDisplayedUnits([])
      setIsUltPlaying(false)
      return
    }

    const sandboxSig = combat.isTraining
      ? combat.units.map(u => `${u.uid}:${u.templateId}:${u.level}:${u.row}`).join("|")
      : ""
    let dummyReset = false
    const nextDummyTotals: Record<string, number> = {}
    if (combat.isTraining) {
      for (const u of combat.units) {
        if (!u.isDummy) continue
        const total = u.damageTakenTotal ?? 0
        nextDummyTotals[u.uid] = total
        const prevTotal = prevDummyTotalsRef.current[u.uid]
        if (prevTotal !== undefined && total < prevTotal) dummyReset = true
      }
    }

    const isTrainingMutated =
      Boolean(combat.isTraining) &&
      ((prevSandboxSigRef.current !== "" && prevSandboxSigRef.current !== sandboxSig) || dummyReset)

    prevSandboxSigRef.current = sandboxSig
    prevDummyTotalsRef.current = nextDummyTotals

    const isFreshStage =
      prevUnitsStageRef.current !== combat.stage ||
      combat.log.length < prevUnitsLogLenRef.current ||
      combat.ended === "fled" ||
      isTrainingMutated

    if (isFreshStage) {
      prevUnitsStageRef.current = combat.stage
      prevUnitsLogLenRef.current = combat.log.length
      pendingRevealUnitsRef.current = combat.units
      clearReleaseTimers()
      setDisplayedUnits(combat.units)
      setIsUltPlaying(false)
      return
    }

    const newEntries = combat.log.slice(prevUnitsLogLenRef.current)
    prevUnitsLogLenRef.current = combat.log.length
    pendingRevealUnitsRef.current = combat.units

    if (newEntries.length > 0) {
      const gfx = getGameSettings()
      const reducedAnim = !gfx.animations || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
      const isFastSpeed = gfx.combatSpeed === 2
      const byUid = new Map(combat.units.map(u => [u.uid, u]))
      let maxUltDelayMs = 0

      for (const entry of newEntries) {
        if (entry.kind === "info" && entry.skillId && entry.casterUid) {
          const caster = byUid.get(entry.casterUid)
          const spec = resolveSkillAnimation(entry.skillId, caster)
          const timing = getSkillCutsceneTiming(spec, caster, isFastSpeed, reducedAnim)
          if (timing.impactDelayMs > maxUltDelayMs) {
            maxUltDelayMs = timing.impactDelayMs
          }
        }
      }

      if (maxUltDelayMs > 0) {
        // Hold auto-step (bots / dummy auto-heal) before parent useEffect schedules timers
        if (typeof window !== "undefined") {
          ;(window as any).__aetheriaUltHoldUntilMs = Math.max(
            (window as any).__aetheriaUltHoldUntilMs ?? 0,
            Date.now() + maxUltDelayMs + 700,
          )
        }
        clearReleaseTimers()
        const impactSnapshot = combat.units
        setIsUltPlaying(true)
        unitsReleaseTimerRef.current = setTimeout(() => {
          unitsReleaseTimerRef.current = null
          setDisplayedUnits(impactSnapshot)
          setIsUltPlaying(false)
          if (pendingRevealUnitsRef.current !== impactSnapshot) {
            healFollowupTimerRef.current = setTimeout(() => {
              healFollowupTimerRef.current = null
              setDisplayedUnits(pendingRevealUnitsRef.current)
            }, 480)
          }
        }, maxUltDelayMs)
        return
      }
    }

    if (!unitsReleaseTimerRef.current && !healFollowupTimerRef.current) {
      setDisplayedUnits(combat.units)
    }
  }, [combat])

  // Parse new log entries → floating numbers + exact damage stats + per-skill VFX & projectiles
  useEffect(() => {
    if (!combat) return
    const newEntries = combat.log.filter(e => !processedLogIdsRef.current.has(e.id))
    prevLogLen.current = combat.log.length
    if (!newEntries.length) return
    for (const e of newEntries) {
      processedLogIdsRef.current.add(e.id)
    }

    const byUid = new Map(combat.units.map(u => [u.uid, u]))
    const findUnit = (uid?: string, name?: string) =>
      (uid ? byUid.get(uid) : undefined) ?? (name ? combat.units.find(u => u.name === name) : undefined)

    const dmgAdditions: Record<string, { dmg: number; heal: number; taken: number }> = {}
    const addStat = (uid: string | undefined, field: "dmg" | "heal" | "taken", amount: number) => {
      if (!uid || !Number.isFinite(amount) || amount <= 0) return
      if (!dmgAdditions[uid]) dmgAdditions[uid] = { dmg: 0, heal: 0, taken: 0 }
      dmgAdditions[uid][field] += amount
    }
    const dmgTargetPairs = new Set<string>()
    const targetsByCaster: Record<string, string[]> = {}
    const addCasterTarget = (casterUid: string, targetUid: string) => {
      if (!targetsByCaster[casterUid]) targetsByCaster[casterUid] = []
      if (!targetsByCaster[casterUid].includes(targetUid)) {
        targetsByCaster[casterUid].push(targetUid)
      }
    }
    let activeBatchCasterUid: string | undefined
    const parsedEntries = new Array<ReturnType<typeof parseCombatLogLine>>(newEntries.length)
    for (let idx = 0; idx < newEntries.length; idx++) {
      const entry = newEntries[idx]
      const p = parseCombatLogLine(entry.text)
      parsedEntries[idx] = p
      if (entry.kind === "info" && entry.skillId && entry.casterUid) {
        activeBatchCasterUid = entry.casterUid
      }

      // Single source of truth for Combat Statistics:
      // Always prefer structured engine fields (entry.dmgAmount / casterUid / targetUid)
      // so reflect, counter, shield-break, DoT, echo, chain, and passive damage are never dropped.
      if (entry.kind === "damage" && typeof entry.dmgAmount === "number" && entry.dmgAmount > 0) {
        const dmgVal = entry.dmgAmount
        const casterObj = findUnit(entry.casterUid || p.dot?.srcUid || undefined, p.dmg?.attacker)
        const targetObj = findUnit(entry.targetUid, p.dmg?.target ?? p.dot?.target)
        const resolvedCasterUid = casterObj?.uid ?? entry.casterUid ?? (p.dot?.srcUid || undefined)
        const resolvedTargetUid = targetObj?.uid ?? entry.targetUid
        // Exclude self-damage (e.g. Cursed Sword / backfire) from Damage Dealt, keep it in Damage Taken
        if (resolvedCasterUid && resolvedCasterUid !== resolvedTargetUid) {
          addStat(resolvedCasterUid, "dmg", dmgVal)
        }
        if (resolvedTargetUid) {
          addStat(resolvedTargetUid, "taken", dmgVal)
        }
      } else if (p.dmg) {
        const a = findUnit(entry.casterUid, p.dmg.attacker)
        const t = findUnit(entry.targetUid, p.dmg.target)
        if (a && a.uid !== t?.uid) addStat(a.uid, "dmg", p.dmg.amount)
        if (t) addStat(t.uid, "taken", p.dmg.amount)
      } else if (p.dot) {
        const c = p.dot.srcUid ? byUid.get(p.dot.srcUid) : undefined
        const t = findUnit(entry.targetUid, p.dot.target)
        if (c && c.uid !== t?.uid) addStat(c.uid, "dmg", p.dot.amount)
        if (t) addStat(t.uid, "taken", p.dot.amount)
      }
      if (p.heal) {
        const c = findUnit(entry.casterUid, p.heal.caster)
        const t = findUnit(entry.targetUid, p.heal.target)
        const statOwner = c ?? (p.heal.self ? t : undefined)
        addStat(statOwner?.uid, "heal", p.heal.amount)
      }

      if (p.dmg) {
        const a = findUnit(entry.casterUid, p.dmg.attacker)
        const t = findUnit(entry.targetUid, p.dmg.target)
        if (a && t) {
          dmgTargetPairs.add(`${a.uid}->${t.uid}`)
          addCasterTarget(a.uid, t.uid)
        }
      } else if (p.miss) {
        const a = findUnit(entry.casterUid, p.miss.attacker)
        const t = findUnit(entry.targetUid, p.miss.target)
        if (a && t) addCasterTarget(a.uid, t.uid)
      } else if (p.heal && !p.heal.self) {
        const c = findUnit(entry.casterUid, p.heal.caster)
        const t = findUnit(entry.targetUid, p.heal.target)
        if (c && t) addCasterTarget(c.uid, t.uid)
      } else if (entry.casterUid && entry.targetUid) {
        addCasterTarget(entry.casterUid, entry.targetUid)
      } else if (activeBatchCasterUid && entry.targetUid) {
        addCasterTarget(activeBatchCasterUid, entry.targetUid)
      }
    }

    let projBudget = 8
    const now = Date.now()
    const gfx = getGameSettings()
    const reducedAnim = !gfx.animations || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
    const isFastSpeed = gfx.combatSpeed === 2
    const batchSkillByCaster: Record<string, { spec: SkillAnimSpec; skillId: string; impactDelayMs: number }> = {}
    let batchUltDelayMs = 0
    for (let idx = 0; idx < newEntries.length; idx++) {
      const entry = newEntries[idx]
      if (entry.kind === "info" && entry.skillId && entry.casterUid) {
        const caster = byUid.get(entry.casterUid)
        const spec = resolveSkillAnimation(entry.skillId, caster)
        const timing = getSkillCutsceneTiming(spec, caster, isFastSpeed, reducedAnim)
        batchSkillByCaster[entry.casterUid] = {
          spec,
          skillId: entry.skillId,
          impactDelayMs: timing.impactDelayMs,
        }
        if (timing.impactDelayMs > batchUltDelayMs) {
          batchUltDelayMs = timing.impactDelayMs
        }
      }
    }

    // Batch layout measurements & delayed callbacks per log batch to prevent AoE thrash
    const immediateCallbacks: Array<() => void> = []
    const delayedGroups = new Map<number, Array<() => void>>()
    const queueBatchAction = (fn: () => void, delayMs: number) => {
      if (delayMs <= 0) {
        immediateCallbacks.push(fn)
      } else {
        const rounded = Math.round(delayMs)
        let list = delayedGroups.get(rounded)
        if (!list) {
          list = []
          delayedGroups.set(rounded, list)
        }
        list.push(fn)
      }
    }
    let batchIsUlt = false
    let batchIsTeamUlt = false
    // Prevent AOE / multi-line log batches from firing stacked combat sounds in the same frame
    let batchPlayedHit = false
    let batchPlayedShield = false
    let batchPlayedHeal = false
    let batchPlayedDot = false
    let batchPlayedMiss = false
    let batchPlayedBuff = false
    let batchPlayedDebuff = false

    for (let idx = 0; idx < newEntries.length; idx++) {
      const entry = newEntries[idx]
      const text = entry.text
      const parsed = parsedEntries[idx]

      // 1. Victory / Defeat (victory bounce is scheduled after killing blow & damage floats settle)
      if (entry.kind === "victory") {
        continue
      }
      if (entry.kind === "defeat") {
        const defeatedPlayers = combat.units.filter(u => u.side === "player")
        queueBatchAction(() => {
          defeatedPlayers.forEach(u => fireVfx(u.uid, "defeat"))
        }, batchUltDelayMs)
        continue
      }

      // 2. Skill Cast ("★ Caster dùng [Skill]")
      if (entry.kind === "info" && entry.skillId && entry.casterUid) {
        const caster = byUid.get(entry.casterUid)
        const spec = resolveSkillAnimation(entry.skillId, caster)
        const skillName = parsed.skill?.skillName ?? entry.skillId
        const timing = getSkillCutsceneTiming(spec, caster, isFastSpeed, reducedAnim)
        const isTrueUltFreeze = !!(timing.isTrueUlt && !reducedAnim)
        const freezeDelayMs = timing.freezeMs
        const impactDelayMs = timing.impactDelayMs
        lastSkillByCasterRef.current[entry.casterUid] = {
          spec,
          skillName,
          ts: now,
          ultReleaseAt: impactDelayMs > 0 ? now + impactDelayMs : undefined,
        }

        if (isTrueUltFreeze) {
          playSound("charge")
        } else if (spec.isUlt || !batchPlayedHit) {
          playSound(spec.sfx)
          batchPlayedHit = true
        }

        const skillDef = SKILLS[entry.skillId] ?? SKILLS[entry.skillId.replace(/_evo$/, "")]
        if (spec.isUlt) {
          batchIsUlt = true
          if (skillDef?.targeting === "all-enemies" || skillDef?.targeting === "all-allies") {
            batchIsTeamUlt = true
          }
        }
        const loggedTargets = targetsByCaster[entry.casterUid] ?? []
        let resolvedTargetUids: string[] = [...loggedTargets]
        if (caster && skillDef?.targeting === "all-enemies") {
          for (const u of combat.units) {
            if (u.side !== caster.side && u.hp > 0 && !resolvedTargetUids.includes(u.uid)) {
              resolvedTargetUids.push(u.uid)
            }
          }
        } else if (caster && skillDef?.targeting === "all-allies") {
          for (const u of combat.units) {
            if (u.side === caster.side && u.hp > 0 && !resolvedTargetUids.includes(u.uid)) {
              resolvedTargetUids.push(u.uid)
            }
          }
        } else if (resolvedTargetUids.length === 0) {
          const fallbackUid =
            entry.targetUid ??
            (skillDef?.targeting === "self" && caster
              ? caster.uid
              : caster
                ? combat.units.find(u => u.side !== caster.side && u.hp > 0)?.uid
                : undefined)
          if (fallbackUid) resolvedTargetUids = [fallbackUid]
        }

        if (caster && spec.isBossOrUlt) {
          triggerCutInAndShake(caster, skillName, spec, entry.skillId, resolvedTargetUids)
        }

        const casterUidForDelay = entry.casterUid
        queueBatchAction(() => {
          if (isTrueUltFreeze) playSound(spec.sfx)
          fireVfx(casterUidForDelay, spec.vfx)
          if (caster && !spec.isUlt) {
            spawnArenaEffect(caster, spec.vfx, false, spec.tintColor)
            if (spec.isBossOrUlt) {
              spawnArenaShockwave(caster.uid, spec.tintColor, caster.isBoss ? 175 : 130)
            }
          }
          if (entry.targetUid && spec.projectile && projBudget > 0 && !dmgTargetPairs.has(`${casterUidForDelay}->${entry.targetUid}`)) {
            projBudget--
            launchProjectile(casterUidForDelay, entry.targetUid, spec.projectile, spec.tintColor)
            fireVfx(entry.targetUid, spec.vfx)
            const tgt = byUid.get(entry.targetUid)
            if (tgt) spawnArenaEffect(tgt, spec.vfx, false, spec.tintColor)
          }
        }, freezeDelayMs)
        continue
      }

      // 3. Damage hit
      if (parsed.dmg) {
        const attacker = findUnit(entry.casterUid, parsed.dmg.attacker)
        const target   = findUnit(entry.targetUid, parsed.dmg.target)
        const dmgVal = parsed.dmg.amount
        const dmgType = entry.dmgType ?? parsed.dmgType ?? (text.includes("✦") ? "magic" : text.includes("✯") ? "true" : "physical")
        const isCrit = dmgType === "true" ? false : parsed.dmg.isCrit
        const floatStyle = getDamageFloatStyle(dmgVal, dmgType, isCrit)

        const batchSkill = attacker ? batchSkillByCaster[attacker.uid] : undefined
        const isSkillSymbol = text.includes("✦") || text.includes("✯")
        const recent = attacker ? lastSkillByCasterRef.current[attacker.uid] : undefined
        const useSkillSpec = !!(
          batchSkill ||
          (isSkillSymbol && recent && (now - recent.ts) < (recent.spec.isUlt ? 3200 : 1600))
        )
        const spec = batchSkill?.spec ?? (useSkillSpec && recent ? recent.spec : resolveBasicAttackAnimation(attacker))
        const hitDelayMs = batchSkill
          ? Math.max(batchUltDelayMs, batchSkill.impactDelayMs)
          : batchUltDelayMs > 0
            ? batchUltDelayMs
            : useSkillSpec && recent?.ultReleaseAt
              ? Math.max(0, recent.ultReleaseAt - now)
              : 0

        const isUltHit = !!(useSkillSpec && spec.isUlt)
        const useProjectile = !!(!isUltHit && attacker && target && spec.projectile && projBudget > 0)
        if (useProjectile) projBudget--
        const ultSfxActive = !!(useSkillSpec && recent?.spec.isUlt && (now - recent.ts < 1200 || (recent.ultReleaseAt !== undefined && now <= recent.ultReleaseAt + 450)))
        const shouldPlayCritSfx = isCrit && !ultSfxActive && !batchPlayedHit
        if (shouldPlayCritSfx) batchPlayedHit = true
        const shouldPlayBasicSfx = !isCrit && !useSkillSpec && !batchPlayedHit
        if (shouldPlayBasicSfx) batchPlayedHit = true
        const hasShield = !!(target?.statuses.some(s => s.kind === "shield" && s.value > 0))
        const shouldPlayShieldSfx = hasShield && !batchPlayedShield
        if (shouldPlayShieldSfx) batchPlayedShield = true

        queueBatchAction(() => {
          if (target) {
            spawnArenaFloat(
              target.uid,
              floatStyle.text,
              floatStyle.color,
              floatStyle.variant,
            )
          }
          if (useProjectile && attacker && target && spec.projectile) {
            launchProjectile(attacker.uid, target.uid, spec.projectile, spec.tintColor)
          }
          if (target) {
            fireVfx(target.uid, isCrit ? "crit" : spec.vfx)
            if (!isUltHit || !batchIsTeamUlt) {
              spawnArenaEffect(target, spec.vfx, isCrit, isCrit ? floatStyle.shockwaveColor : spec.tintColor)
            }
            if ((isCrit || spec.isBossOrUlt) && !isUltHit) {
              spawnArenaShockwave(target.uid, isCrit ? floatStyle.shockwaveColor : spec.tintColor, isCrit ? 120 : 105)
            }
            if (isCrit) {
              arenaCanvasRef.current?.triggerImpactFlash(floatStyle.shockwaveColor, 0.22)
            }
          }
          if (shouldPlayCritSfx) playSound("crit")
          if (isCrit && attacker) fireVfx(attacker.uid, "crit")
          if (shouldPlayBasicSfx) playSound(spec.sfx)
          if (hasShield && target) {
            fireVfx(target.uid, "shield_hit")
            spawnArenaEffect(target, "shield_hit", false, "#38bdf8")
            if (shouldPlayShieldSfx) playSound("shield_block")
          }
        }, hitDelayMs)
        continue
      }

      // 4. Heal
      if (parsed.heal) {
        const caster = findUnit(entry.casterUid, parsed.heal.caster)
        const target = findUnit(entry.targetUid, parsed.heal.target)
        const healVal = parsed.heal.amount
        const shouldPlayHeal = !batchPlayedHeal
        if (shouldPlayHeal) batchPlayedHeal = true
        const isSelfHeal = parsed.heal.self
        const suppressPerAllyAura = batchIsUlt && batchIsTeamUlt && !isSelfHeal
        queueBatchAction(() => {
          if (target) {
            spawnArenaFloat(target.uid, healVal.toLocaleString(), "#4ade80", "heal")
            fireVfx(target.uid, isSelfHeal ? "heal_self" : "heal")
            if (!suppressPerAllyAura) {
              spawnArenaEffect(target, isSelfHeal ? "heal_self" : "heal", false, "#4ade80")
            }
          }
          if (shouldPlayHeal) playSound("heal")
        }, batchUltDelayMs)
        continue
      }

      // 5. DoT (🔥 burn, 🩸 bleed, ☠️ poison)
      if (parsed.dot) {
        const target = findUnit(entry.targetUid, parsed.dot.target)
        const dotCaster = parsed.dot.srcUid ? byUid.get(parsed.dot.srcUid) : undefined
        const dotVal = parsed.dot.amount
        const dotColor = parsed.dot.kind === "burn" ? "#a855f7" : parsed.dot.kind === "bleed" ? "#ef4444" : "#ffffff"
        const dotVfx: VfxEvent = parsed.dot.kind === "burn" ? "dot_burn" : parsed.dot.kind === "bleed" ? "dot_bleed" : "dot_poison"
        const dotSfx = parsed.dot.kind === "burn" ? "dot_burn" : parsed.dot.kind === "bleed" ? "dot_bleed" : "dot_poison"
        const shouldPlayDot = !batchPlayedDot
        if (shouldPlayDot) batchPlayedDot = true

        queueBatchAction(() => {
          if (target) {
            spawnArenaFloat(target.uid, dotVal.toLocaleString(), dotColor, "dot")
            fireVfx(target.uid, dotVfx)
            spawnArenaEffect(target, dotVfx, false, dotColor)
          }
          if (shouldPlayDot) playSound(dotSfx)
        }, batchUltDelayMs)
        continue
      }

      // 6. Miss
      if (parsed.miss) {
        const attacker = findUnit(entry.casterUid, parsed.miss.attacker)
        const target   = findUnit(entry.targetUid, parsed.miss.target)
        const dodgeUnit = target ?? attacker
        const shouldPlayMiss = !batchPlayedMiss
        if (shouldPlayMiss) batchPlayedMiss = true
        queueBatchAction(() => {
          if (dodgeUnit) {
            spawnArenaFloat(dodgeUnit.uid, "NÉ!", "#93c5fd", "miss")
            fireVfx(dodgeUnit.uid, "miss")
            spawnArenaEffect(dodgeUnit, "miss", false, "#93c5fd")
          }
          if (shouldPlayMiss) playSound("miss")
        }, batchUltDelayMs)
        continue
      }

      // 7. Death
      if (parsed.death) {
        const deadUnit = findUnit(entry.targetUid, parsed.death.target)
        const isBossStage = (combat.stage > 0 && combat.stage % 10 === 0) || !!deadUnit?.isBoss
        queueBatchAction(() => {
          if (deadUnit?.side === "enemy" && isBossStage) playSound("death_boss")
          else playSound("death")
          if (deadUnit) {
            fireVfx(deadUnit.uid, "death")
            spawnArenaEffect(deadUnit, "death", false, "#f43f5e")
          }
        }, batchUltDelayMs)
        continue
      }

      // 8. Shield / Stun / Buff / Debuff
      if (parsed.shieldBreak) {
        const tgt = findUnit(entry.targetUid, parsed.shieldBreak.target)
        queueBatchAction(() => {
          playSound("shield_break")
          if (tgt) {
            fireVfx(tgt.uid, "shield_hit")
            spawnArenaEffect(tgt, "shield_hit", false, "#38bdf8")
          }
        }, batchUltDelayMs)
      } else if (parsed.shieldGain) {
        const tgt = findUnit(entry.targetUid, parsed.shieldGain.target)
        const shouldPlayShield = !batchPlayedShield
        if (shouldPlayShield) batchPlayedShield = true
        queueBatchAction(() => {
          if (shouldPlayShield) playSound("shield_block")
          if (tgt) {
            fireVfx(tgt.uid, "shield_gain")
            spawnArenaEffect(tgt, "shield_gain", false, "#38bdf8")
          }
        }, batchUltDelayMs)
      } else if (parsed.stun) {
        const tgt = findUnit(entry.targetUid, parsed.stun.target)
        queueBatchAction(() => {
          playSound("stun")
          if (tgt) {
            fireVfx(tgt.uid, "stun")
            spawnArenaEffect(tgt, "stun", false, "#facc15")
          }
        }, batchUltDelayMs)
      } else if (parsed.buff) {
        const tgt = findUnit(entry.targetUid, parsed.buff.target)
        const shouldPlayBuff = !batchPlayedBuff
        if (shouldPlayBuff) batchPlayedBuff = true
        queueBatchAction(() => {
          if (shouldPlayBuff) playSound("buff")
          if (tgt) {
            fireVfx(tgt.uid, "buff")
            spawnArenaEffect(tgt, "buff", false, "#fbbf24")
          }
        }, batchUltDelayMs)
      } else if (parsed.debuff) {
        const tgt = findUnit(entry.targetUid, parsed.debuff.target)
        const shouldPlayDebuff = !batchPlayedDebuff
        if (shouldPlayDebuff) batchPlayedDebuff = true
        queueBatchAction(() => {
          if (shouldPlayDebuff) playSound("debuff")
          if (tgt) {
            fireVfx(tgt.uid, "debuff")
            spawnArenaEffect(tgt, "debuff", false, "#c084fc")
          }
        }, batchUltDelayMs)
      } else if (entry.kind === "damage" && entry.dmgAmount && entry.dmgAmount > 0 && entry.targetUid) {
        const tgt = byUid.get(entry.targetUid)
        if (tgt) {
          const dmgType = entry.dmgType ?? "true"
          const isCrit = dmgType === "true" ? false : Boolean(entry.isCrit)
          const floatStyle = getDamageFloatStyle(entry.dmgAmount, dmgType, isCrit)
          queueBatchAction(() => {
            spawnArenaFloat(tgt.uid, floatStyle.text, floatStyle.color, floatStyle.variant)
            spawnArenaEffect(tgt, "attack", isCrit, floatStyle.shockwaveColor)
          }, batchUltDelayMs)
        }
      }
    }

    if (immediateCallbacks.length > 0) {
      for (const fn of immediateCallbacks) fn()
    }
    for (const [delayMs, groupFns] of delayedGroups.entries()) {
      scheduleUltAction(() => {
        for (const fn of groupFns) fn()
      }, delayMs)
    }

    if (Object.keys(dmgAdditions).length) {
      const next = { ...dmgMapRef.current }
      for (const [uid, delta] of Object.entries(dmgAdditions)) {
        next[uid] = {
          dmg:   (next[uid]?.dmg   ?? 0) + delta.dmg,
          heal:  (next[uid]?.heal  ?? 0) + delta.heal,
          taken: (next[uid]?.taken ?? 0) + delta.taken,
        }
      }
      dmgMapRef.current = next
      if (combat.ended || (sidePanelOpenRef.current && sidePanelTabRef.current === "stats")) {
        startTransition(() => setDmgMap(next))
      }
    }
  }, [combat?.log.length, combat, fireVfx, launchProjectile, playSound, scheduleUltAction, spawnArenaEffect, spawnArenaFloat, spawnArenaShockwave, triggerCutInAndShake])

  useEffect(() => {
    setSelectedSkill(null)
    setSelectedPotionUid(null)
  }, [combat?.activeUnitIndex, combat?.round])

  useEffect(() => {
    invalidateArenaBoxes()
  }, [combat?.stage, combat?.units.length, sidePanelOpen, invalidateArenaBoxes])

  useEffect(() => {
    const arenaEl = arenaRef.current
    if (!arenaEl || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect
      if (!rect) return
      const w = Math.round(rect.width)
      const h = Math.round(rect.height)
      const prev = lastArenaSizeRef.current
      if (prev.w === 0 && prev.h === 0) {
        lastArenaSizeRef.current = { w, h }
        return
      }
      if (Math.abs(w - prev.w) >= 2 || Math.abs(h - prev.h) >= 2) {
        lastArenaSizeRef.current = { w, h }
        invalidateArenaBoxes()
      }
    })
    ro.observe(arenaEl)
    return () => ro.disconnect()
  }, [invalidateArenaBoxes])

  useEffect(() => {
    if (!combat) return
    invalidateArenaBoxes()
    clearUltActionTimers()
    if (endOutroTimerRef.current) { clearTimeout(endOutroTimerRef.current); endOutroTimerRef.current = null }
    if (endVictoryBounceTimerRef.current) { clearTimeout(endVictoryBounceTimerRef.current); endVictoryBounceTimerRef.current = null }
    if (celestialRevealTimerRef.current) { clearTimeout(celestialRevealTimerRef.current); celestialRevealTimerRef.current = null }
    if (celestialFadeTimerRef.current) { clearTimeout(celestialFadeTimerRef.current); celestialFadeTimerRef.current = null }
    if (celestialClearTimerRef.current) { clearTimeout(celestialClearTimerRef.current); celestialClearTimerRef.current = null }
    setResultOverlayReady(false)
    setUltSpotlight(null)
    setCelestialDomain(null)
    dmgMapRef.current = {}
    setDmgMap({})
    setDefeatOverlayHidden(false)
    transientOverlayRef.current?.clearAll()
    lastSkillByCasterRef.current = {}
    const requests = combat.units.filter(u => !u.isDummy).map((u) => {
      const tpl = HEROES_BY_ID[u.templateId]
      return {
        templateId: u.templateId, name: u.name, role: u.role,
        rarity: u.rarity, origins: u.origins,
        isEnemy: u.side === "enemy", flavor: tpl?.flavor,
      }
    })
    preloadAvatars(requests)
    const preloadUnitIds = combat.units.filter(u => u.side === "player" || u.isBoss).map(u => u.templateId)
    const idleTimer = setTimeout(() => {
      preloadUltSpriteSheets(preloadUnitIds)
      preloadCelestialDomainBackdrops(preloadUnitIds)
    }, 350)
    processedLogIdsRef.current.clear()
    prevLogLen.current = 0
    return () => clearTimeout(idleTimer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combat?.stage, !!combat])

  // Dramatic battle-end outro: wait for the killing blow / Ult cutscene, floating damage numbers,
  // and unit death effects to finish (~1.2–2.2s) before displaying the Victory/Defeat modal.
  // Note: Declared AFTER the log-parsing useEffect so __aetheriaUltHoldUntilMs from the final blow is already set.
  useEffect(() => {
    if (endOutroTimerRef.current) { clearTimeout(endOutroTimerRef.current); endOutroTimerRef.current = null }
    if (endVictoryBounceTimerRef.current) { clearTimeout(endVictoryBounceTimerRef.current); endVictoryBounceTimerRef.current = null }

    const ended = combat?.ended
    if (!ended) {
      setResultOverlayReady(false)
      return
    }
    setDmgMap({ ...dmgMapRef.current })
    if (ended === "fled") {
      setResultOverlayReady(true)
      return
    }

    setResultOverlayReady(false)
    const gfx = getGameSettings()
    const fast = gfx.combatSpeed === 2
    const ultHoldLeft = typeof window !== "undefined"
      ? Math.max(0, ((window as any).__aetheriaUltHoldUntilMs ?? 0) - Date.now())
      : 0
    const baseOutroMs = fast ? 1550 : 1850
    const ultOutroMs = ultHoldLeft > 0 ? ultHoldLeft + (fast ? 950 : 1200) : 0
    const outroMs = Math.max(baseOutroMs, ultOutroMs)

    if (ended === "victory") {
      endVictoryBounceTimerRef.current = setTimeout(() => {
        ;(combatUnitsRef.current ?? [])
          .filter(u => u.side === "player" && u.hp > 0)
          .forEach(u => fireVfx(u.uid, "victory"))
      }, Math.max(450, outroMs - 650))
    }

    endOutroTimerRef.current = setTimeout(() => {
      setResultOverlayReady(true)
    }, outroMs)

    return () => {
      if (endOutroTimerRef.current) { clearTimeout(endOutroTimerRef.current); endOutroTimerRef.current = null }
      if (endVictoryBounceTimerRef.current) { clearTimeout(endVictoryBounceTimerRef.current); endVictoryBounceTimerRef.current = null }
    }
  }, [combat?.ended, combat?.stage, fireVfx])

  // Victory/Defeat sound (synced with resultOverlayReady so killing blow & death SFX finish first)
  useEffect(() => {
    if (!combat || !combat.ended) {
      prevEndedRef.current = null
      return
    }
    if (!resultOverlayReady) return
    const ended = combat.ended
    if (ended !== prevEndedRef.current) {
      if (ended === "victory") {
        stopMusic()
        playSound("victory")
      } else if (ended === "defeat") {
        stopMusic()
        playSound("defeat")
      }
      prevEndedRef.current = ended
    }
  }, [combat?.ended, resultOverlayReady, playSound, stopMusic])



  const activeUnit = useMemo(() => {
    if (!combat) return undefined
    return combat.units.find((u) => u.uid === combat.order[combat.activeUnitIndex])
  }, [combat])

  // PERF (Rules of Hooks): useMemo phải đứng TRƯỚC mọi early return
  const turnOrderCombat = useMemo(
    () => (combat ? { ...combat, units: displayedUnits } : null),
    [combat, displayedUnits]
  )
  const playerUnits = useMemo(
    () => displayedUnits.filter((u) => u.side === "player"),
    [displayedUnits]
  )
  const enemyUnits = useMemo(
    () => displayedUnits.filter((u) => u.side === "enemy"),
    [displayedUnits]
  )
  const playerBackUnits = useMemo(() => playerUnits.filter(u => u.row === "back"), [playerUnits])
  const playerFrontUnits = useMemo(() => playerUnits.filter(u => u.row === "front"), [playerUnits])
  const playerAliveCount = useMemo(() => playerUnits.reduce((n, u) => n + (u.hp > 0 ? 1 : 0), 0), [playerUnits])
  const enemyFrontUnits = useMemo(() => enemyUnits.filter(u => u.row === "front"), [enemyUnits])
  const enemyBackUnits = useMemo(() => enemyUnits.filter(u => u.row === "back"), [enemyUnits])
  const enemyAliveCount = useMemo(() => enemyUnits.reduce((n, u) => n + (u.hp > 0 ? 1 : 0), 0), [enemyUnits])
  const ultTargetUidsSet = useMemo(() => {
    if (!ultSpotlight || ultSpotlight.phase !== "impact") return null
    if (ultSpotlight.targetUids && ultSpotlight.targetUids.length > 0) return new Set(ultSpotlight.targetUids)
    return ultSpotlight.targetUid ? new Set([ultSpotlight.targetUid]) : null
  }, [ultSpotlight])
  const turnOrderMap = useMemo<Record<string, number>>(() => {
    if (!combat) return {}
    const map: Record<string, number> = {}
    const slice = combat.order.slice(combat.activeUnitIndex, combat.activeUnitIndex + 4)
    for (let i = 0; i < slice.length; i++) {
      if (map[slice[i]] === undefined) map[slice[i]] = i
    }
    return map
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combat?.order, combat?.activeUnitIndex])

  // PERF: memoize warFire state BEFORE early return (Rules of Hooks)
  const warFireInfo = useMemo(() => {
    if (!combat || combat.isTraining) return { stage: 0, roundsLeft: Number.POSITIVE_INFINITY }
    return { stage: warFireStage(combat.round), roundsLeft: WAR_FIRE_START_ROUND - combat.round }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [combat?.round, combat?.isTraining])

  const prevWarFireStageRef = useRef(0)
  useEffect(() => {
    if (!combat || warFireInfo.stage <= 0) {
      prevWarFireStageRef.current = 0
      return
    }
    if (warFireInfo.stage > prevWarFireStageRef.current) {
      playSound("dot_burn")
    }
    prevWarFireStageRef.current = warFireInfo.stage
  }, [combat, warFireInfo.stage, playSound])

  if (!combat) return null

  const targetMode = (() => {
    if (selectedSkill === "basic") return "enemy"
    if (selectedSkill === "potion") return "ally"
    if (typeof selectedSkill === "number") {
      const sk = activeUnit?.skills[selectedSkill]
      if (sk?.targeting === "enemy") return "enemy"
      if (sk?.targeting === "ally")  return "ally"
    }
    return null
  })()

  const onUnitClick = (target: BattleUnit) => {
    // Enemy click: if no skill/action selected (or in watch mode), open inspect
    if (target.side === "enemy") {
      const hasActionSelected = selectedSkill === "basic" || typeof selectedSkill === "number"
      const canAct = !isUltPlaying && combat.awaitingPlayerInput && activeUnit && activeUnit.side === "player"
      if (!hasActionSelected || !canAct) {
        playSound("ui_click")
        setInspectedUnitUid(target.uid)
        return
      }
    }

    if (isUltPlaying || !combat.awaitingPlayerInput || !activeUnit || activeUnit.side !== "player") return

    // Tanker/tank cannot target back row enemies
    if (activeUnit.role === "tank" && target.side === "enemy" && target.row === "back") {
      return // silently blocked
    }

    if (selectedSkill === "basic") {
      if (target.side !== "enemy" || target.hp <= 0) return
      playSound("ui_click")
      combatBasicAttack(target.uid); setSelectedSkill(null); return
    }
    if (selectedSkill === "potion") {
      if (target.side !== "player" || target.hp <= 0 || !selectedPotionUid) return
      playSound("ui_click")
      combatUsePotion(selectedPotionUid, target.uid)
      setSelectedSkill(null); setSelectedPotionUid(null); return
    }
    if (typeof selectedSkill === "number") {
      const skill = activeUnit.skills[selectedSkill]
      if (!skill) return
      if (skill.targeting === "enemy" && (target.side !== "enemy" || target.hp <= 0)) return
      if (skill.targeting === "ally"  && (target.side !== "player" || target.hp <= 0)) return
      // Tanker cannot target enemy back row with skills either
      if (activeUnit.role === "tank" && target.side === "enemy" && target.row === "back") return
      playSound("ui_click")
      combatChooseSkill(selectedSkill, target.uid)
      setSelectedSkill(null)
    }
  }

  const fireAOEorSelf = (idx: 0 | 1 | 2) => {
    if (isUltPlaying || !activeUnit) return
    const skill = activeUnit.skills[idx]
    if (!skill) return
    const needsTarget = skill.targeting === "enemy" || skill.targeting === "ally"
    if (needsTarget) { setSelectedSkill(idx) }
    else { combatChooseSkill(idx, null); setSelectedSkill(null) }
  }

  // ── Victory / Defeat ─────────────────────────────────────────────────────
  // When defeat overlay is hidden, render the battlefield normally but with a floating exit button
  if (combat.ended === "defeat" && defeatOverlayHidden) {
    // Fall through to main layout below — the floating button is rendered there
  } else if (combat.ended && resultOverlayReady) {
    const isVictory = combat.ended === "victory"
    const isDefeat  = combat.ended === "defeat"

    // ── Tower Post-Victory: Heal + Swap UI ─────────────────────────────
    if (isTowerMode && isVictory && towerState.postVictoryStep === "choose_hero") {
      const benchHeroes = heroes.filter(h => !team.includes(h.uid))
      return (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/95 backdrop-blur-md p-4">
          <div className="combat-result-modal max-w-lg w-full rounded-2xl border-2 border-[#e2b154]/55 ornate-border p-6 space-y-4">
            <div className="text-center">
              <div className="combat-result-crest">
                <span className="text-4xl victory-bounce">🏆</span>
              </div>
              <h2 className="font-fantasy text-2xl font-bold text-rarity-legendary">TẦNG {towerState.floor} HOÀN THÀNH!</h2>
              <p className="text-sm text-muted-foreground mt-1">Tất cả anh hùng được hồi <span className="text-emerald-400 font-bold">30% HP tối đa</span></p>
            </div>

            {/* Rewards */}
            {displayedRewards && (
              <div className="combat-reward-box space-y-1 text-sm rounded-xl p-3 text-left">
                <p className="font-sans font-bold text-[10.5px] uppercase tracking-wider text-amber-300/85 mb-1">Phần thưởng tầng</p>
                <div className="flex justify-between"><span className="text-muted-foreground">Vàng</span><span className="font-bold text-amber-400">+{displayedRewards.gold.toLocaleString()}🪙</span></div>
                {displayedRewards.gems > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Đá quý</span><span className="font-bold text-cyan-400">+{displayedRewards.gems}💎</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Kinh nghiệm</span><span className="font-bold text-primary">+{displayedRewards.xp} XP</span></div>
              </div>
            )}

            {/* Swap hero section */}
            <div>
              <p className="text-xs font-sans font-semibold text-muted-foreground mb-2 uppercase tracking-wide">🔄 Thay thế anh hùng từ kho (tùy chọn)</p>
              {benchHeroes.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Không có anh hùng trong kho</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {benchHeroes.map(h => {
                    const tpl = HEROES_BY_ID[h.templateId]
                    if (!tpl) return null
                    const isSelected = towerState.pendingSwapHeroUid === h.uid
                    return (
                      <button
                        key={h.uid}
                        onClick={() => { playSound("ui_click"); dispatch({ type: "TOWER_SET_PENDING_SWAP", heroUid: isSelected ? null : h.uid, slot: isSelected ? null : (towerState.pendingSwapSlot ?? 0) }) }}
                        className={cn(
                          "text-left p-2 rounded-lg border text-xs transition-all",
                          isSelected
                            ? "border-primary bg-primary/20 text-primary"
                            : "border-border bg-muted/20 hover:border-primary/50"
                        )}
                      >
                        <div className={cn("font-fantasy font-bold truncate", RARITY_TEXT_CLASS[tpl.rarity])}>{tpl.name}</div>
                        <div className="text-muted-foreground">{FACTION_ROLE_LABEL[tpl.role] || ROLE_LABEL[tpl.role] || tpl.role} · Cấp {h.level}</div>
                      </button>
                    )
                  })}
                </div>
              )}

              {/* If a bench hero is selected, let player pick which slot */}
              {towerState.pendingSwapHeroUid && (
                <div className="mt-2">
                  <p className="text-xs text-muted-foreground mb-1">Chọn vị trí thay thế trong đội:</p>
                  <div className="flex gap-1 flex-wrap">
                    {team.map((uid, i) => {
                      const unlockedSlots = getUnlockedTeamSlots(clearedStage)
                      const slotLocked = i >= unlockedSlots
                      const h = uid ? heroes.find(x => x.uid === uid) : null
                      const tpl = h ? HEROES_BY_ID[h.templateId] : null
                      return (
                        <button
                          key={i}
                          disabled={slotLocked}
                          onClick={() => {
                            if (slotLocked) return
                            playSound("ui_click")
                            dispatch({ type: "TOWER_SET_PENDING_SWAP", heroUid: towerState.pendingSwapHeroUid, slot: i })
                          }}
                          className={cn(
                            "px-2 py-1 rounded border text-xs",
                            slotLocked
                              ? "opacity-45 cursor-not-allowed border-border bg-muted/10 text-muted-foreground"
                              : towerState.pendingSwapSlot === i
                              ? "border-primary bg-primary/20 text-primary"
                              : "border-border bg-muted/20 hover:border-primary/50"
                          )}
                        >
                          {slotLocked ? (
                            <span>🔒 Tầng {getTeamSlotUnlockStage(i)}</span>
                          ) : tpl ? (
                            <span className={RARITY_TEXT_CLASS[tpl.rarity]}>{tpl.name.split(" ")[0]}</span>
                          ) : (
                            <span className="text-muted-foreground">Trống {i+1}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Confirm swap button */}
              {towerState.pendingSwapHeroUid && towerState.pendingSwapSlot !== null && (
                <button
                  onClick={() => {
                    playSound("item_equip")
                    dispatch({ type: "TOWER_SWAP_HERO", heroUid: towerState.pendingSwapHeroUid!, slot: towerState.pendingSwapSlot! })
                  }}
                  className="mt-2 w-full py-1.5 rounded-lg bg-primary/20 border border-primary/50 text-primary text-xs font-fantasy font-semibold hover:bg-primary/30"
                >
                  ✅ Xác nhận thay thế
                </button>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => { playSound("ui_click"); towerGiveUp() }}
                className="flex-1 py-2 rounded-lg border border-destructive/50 text-destructive text-sm font-fantasy hover:bg-destructive/10 transition-colors"
              >
                🏳 Bỏ Cuộc
              </button>
              <button
                onClick={() => {
                  playSound("ui_click")
                  // Apply 30% heal and advance
                  dispatch({ type: "TOWER_HEAL_TEAM" })
                  dispatch({ type: "END_COMBAT" })
                  towerContinue()
                }}
                className="btn-gold flex-2 flex-grow py-2 rounded-lg text-sm font-fantasy font-bold transition-all"
              >
                ⬆ Tiếp Tục — Tầng {towerState.floor + 1}
              </button>
            </div>
          </div>
        </div>
      )
    }

    // ── Standard Victory / Defeat ──────────────────────────────────────
    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/95 backdrop-blur-md p-0 sm:p-4">
        <div className={cn(
          "combat-result-modal w-full sm:max-w-md max-h-[92dvh] sm:max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border-2 ornate-border overflow-hidden",
          isDefeat ? "combat-result-modal--defeat border-[#e05d4e]/55" : "border-[#e2b154]/55",
        )}>

          {/* ── Scrollable content area ── */}
          <div className="flex-1 overflow-y-auto overscroll-contain px-6 pt-6 pb-2 space-y-4 text-center">
            <div className={cn("combat-result-crest", isDefeat && "combat-result-crest--defeat")}>
              <span className={cn("text-4xl", isVictory && "victory-bounce")}>
                {isVictory ? "🏆" : isDefeat ? "💀" : "🏃"}
              </span>
            </div>
            <h2 className={cn("font-fantasy text-3xl font-bold tracking-wide",
              isVictory ? "text-rarity-legendary" : isDefeat ? "text-destructive" : "text-muted-foreground")}>
              {combat.isPvp
                ? (isVictory ? "CHIẾN THẮNG PvP!" : isDefeat ? "THẤT BẠI PvP" : "ĐÃ ĐẦU HÀNG")
                : (isVictory ? "CHIẾN THẮNG!" : isDefeat ? (isTowerMode ? `THẤT BẠI — Tầng ${towerState?.floor}` : "THẤT BẠI") : "ĐÃ BỎ CHẠY")}
            </h2>
            {combat.isPvp && (
              <p className="text-xs text-[#c7c0b2]">
                {isVictory
                  ? "Danh dự đấu trường đã thuộc về đội hình của bạn."
                  : isDefeat
                    ? "Đối thủ đã giành phần thắng trong trận giao đấu này."
                    : "Bạn đã rút lui khỏi trận giao đấu PvP."}
              </p>
            )}
            {!combat.isPvp && displayedRewards && isVictory && (
              <div className="combat-reward-box space-y-1.5 text-sm rounded-xl p-4 text-left">
                <p className="font-sans font-bold text-[10.5px] uppercase tracking-wider text-amber-300/85 mb-2 flex items-center gap-2">
                  Phần thưởng
                  {displayedRewards.isHalved && (
                    <span className="text-amber-400 bg-amber-500/15 border border-amber-500/30 rounded px-1.5 py-0.5 text-[10px] normal-case">½ thưởng (chơi lại)</span>
                  )}
                </p>
                <div className="flex justify-between"><span className="text-muted-foreground">Vàng</span><span className="font-bold text-amber-400">+{displayedRewards.gold.toLocaleString()}🪙</span></div>
                {displayedRewards.gems > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Đá quý</span><span className="font-bold text-cyan-400">+{displayedRewards.gems}💎</span></div>}
                <div className="flex justify-between"><span className="text-muted-foreground">Kinh nghiệm</span><span className="font-bold text-primary">+{displayedRewards.xp} XP</span></div>
                {displayedRewards.items.map((it, i) => {
                  const item = ITEMS_BY_ID[it.itemId]
                  return <div key={i} className="flex justify-between"><span className="text-muted-foreground">Vật phẩm</span><span className={cn("font-bold", item ? RARITY_TEXT_CLASS[item.rarity] : "")}>{item?.name} ×{it.quantity}</span></div>
                })}
              </div>
            )}

            {/* Streak loss warning on defeat */}
            {!combat.isPvp && isDefeat && !isTowerMode && winStreak > 0 && (
              <div className="text-left bg-red-950/35 rounded-xl p-3 border border-red-500/35">
                <p className="text-[11px] text-red-300 font-bold flex items-center gap-1.5 mb-1">
                  💔 Mất chuỗi thắng!
                </p>
                <p className="text-[10.5px] text-red-400/85">
                  Chuỗi thắng ×{winStreak}{perfectStreak > 0 ? ` & Hoàn hảo ×${perfectStreak}` : ""} đã bị phá do thua trận.
                </p>
              </div>
            )}

            {/* Damage summary on end screen */}
            {Object.keys(dmgMap).length > 0 && (
              <div className="combat-reward-box text-left rounded-xl p-3">
                <p className="font-sans font-bold text-[10.5px] uppercase tracking-wider text-amber-300/85 mb-2 flex items-center gap-1">
                  <BarChart2 className="size-3" />Thống kê sát thương
                </p>
                <DamageStatsPanel units={combat.units} dmgMap={dmgMap} />
              </div>
            )}
          </div>

          {/* ── Pinned action buttons at bottom — always visible ── */}
          <div className="flex-shrink-0 px-6 pb-6 pt-3 border-t border-border/40 bg-[#121522]/90 space-y-2">
            {isDefeat ? (
              <>
                <button
                  className="w-full py-2.5 rounded-xl bg-muted/40 border border-border hover:bg-muted/70 text-foreground text-sm font-fantasy font-semibold transition-colors flex items-center justify-center gap-2"
                  onClick={() => { playSound("ui_click"); setDefeatOverlayHidden(true) }}
                >
                  <Eye className="size-4" />
                  Xem lại trận chiến
                </button>
                <Button size="lg" className="btn-crimson w-full font-fantasy tracking-wider" onClick={() => { playSound("ui_click"); dispatch({ type: "END_COMBAT" }) }}>
                  Quay lại
                </Button>
              </>
            ) : (
              <Button size="lg" className="btn-gold w-full font-fantasy tracking-wider" onClick={() => { playSound("ui_click"); dispatch({ type: "END_COMBAT" }) }}>
                Tiếp tục →
              </Button>
            )}
          </div>

        </div>
      </div>
    )
  }

  // ── Main Layout (Tactical Arena HUD) ──────────────────────────────────────
  const hasBossInStage = (combat.stage > 0 && combat.stage % 10 === 0) || enemyUnits.some(u => u.isBoss)

  return (
    <div
      data-boss={hasBossInStage ? "true" : "false"}
      data-warfire={warFireInfo.stage > 0 ? "true" : "false"}
      style={{
        "--wf": warFireInfo.stage > 0
          ? (0.35 + (warFireInfo.stage / WAR_FIRE_MAX_STAGE) * 0.65).toFixed(2)
          : "0",
      } as CSSProperties}
      className="fixed inset-0 z-50 bg-[#10131e] flex flex-col combat-screen-root overflow-hidden"
    >
      {/* Hand-Painted 2D Stone Bridge Backdrop + Warm Storybook Scrim */}
      {arenaBgOk && (
        <img
          src={INDIE_ART.combatBridge}
          alt="Cầu Đá Chiến Trường Aetheria"
          referrerPolicy="no-referrer"
          onError={() => setArenaBgOk(false)}
          className={cn(
            "absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none z-0 transition-opacity duration-500",
            celestialDomain && celestialDomain.phase !== "fading"
              ? "opacity-0"
              : warFireInfo.stage > 0 ? "opacity-45 sepia-[0.55] saturate-150 brightness-95" : "opacity-55",
          )}
        />
      )}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 pointer-events-none z-0 transition-colors duration-700",
          warFireInfo.stage > 0
            ? "bg-gradient-to-b from-[#2b1006]/78 via-[#9a3412]/32 to-[#431407]/88"
            : "bg-gradient-to-b from-[#10131e]/82 via-[#121523]/28 to-[#10131e]/90",
        )}
      />
      {warFireInfo.stage > 0 && (
        <div
          aria-hidden="true"
          className="warfire-screen-wash pointer-events-none absolute inset-0 z-[1]"
        />
      )}

      {/* Celestial Domain Expansion Full-Map Backdrop (replaces stone bridge behind HUD & arena) */}
      <CelestialDomainBackdrop
        spec={celestialDomain?.spec ?? null}
        phase={celestialDomain?.phase ?? "fading"}
      />

      {/* Floating defeat review bar */}
      {defeatOverlayHidden && combat.ended === "defeat" && (
        <div className="relative z-40 flex items-center justify-between gap-3 px-4 py-2 bg-destructive/15 border-b border-destructive/40 flex-shrink-0">
          <div className="flex items-center gap-2 text-destructive text-xs font-combat-title font-semibold">
            <Skull className="size-4" />
            Đang xem lại trận thua
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { playSound("ui_click"); setDefeatOverlayHidden(false) }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-muted/60 border border-border text-foreground text-xs font-combat-title hover:bg-muted transition-colors"
            >
              <ScrollText className="size-3" />
              Xem kết quả
            </button>
            <button
              onClick={() => { playSound("ui_click"); dispatch({ type: "END_COMBAT" }) }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-destructive/20 border border-destructive/50 text-destructive text-xs font-combat-title font-semibold hover:bg-destructive/30 transition-colors"
            >
              <X className="size-3" />
              Thoát
            </button>
          </div>
        </div>
      )}

      {/* Top Tactical Header */}
      <div className="relative z-10 combat-header px-2 sm:px-3 py-1 flex items-center justify-between gap-1.5 flex-shrink-0">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0">
          <h2 className="font-combat-title text-[11px] sm:text-sm font-bold text-amber-300 tracking-wide truncate flex items-center gap-1">
            {combat.isTraining ? (
              <Target className="size-3 sm:size-4 text-amber-300 shrink-0" />
            ) : (
              hasBossInStage && !combat.isPvp && <Crown className="size-3 sm:size-4 text-rose-400 shrink-0" />
            )}
            <span>
              {combat.isTraining
                ? "Phòng Tập"
                : combat.isPvp
                  ? "⚔️ PvP Trực Tuyến"
                  : isTowerMode
                    ? `🗼 Tháp · T${combat.stage}`
                    : hasBossInStage
                      ? `Boss · T${combat.stage}`
                      : `⚔ Đấu · T${combat.stage}`}
            </span>
          </h2>
          <span className="text-[9.5px] sm:text-[10px] bg-slate-900/80 border border-sky-400/25 rounded-md px-1.5 py-0.5 text-sky-200 font-combat-num shrink-0 whitespace-nowrap">
            V{combat.round}
          </span>
          {!combat.isTraining && (
            warFireInfo.stage > 0 ? (
              <span className="flex items-center gap-1 text-[8.5px] sm:text-[9px] bg-orange-600/40 text-orange-100 border border-orange-400/75 rounded-md px-1.5 py-0.5 font-bold font-combat-num shrink-0 shadow-[0_0_12px_rgba(249,115,22,0.5)]">
                🔥 Chiến Hỏa C{warFireInfo.stage} <span className="hidden sm:inline">· -{Math.round(warFireDmgPct(warFireInfo.stage)*100)}%</span>
              </span>
            ) : warFireInfo.roundsLeft <= 3 && warFireInfo.roundsLeft > 0 ? (
              <span className="hidden sm:flex items-center gap-1 text-[9px] bg-orange-700/25 text-orange-200 border border-orange-500/45 rounded-md px-1.5 py-0.5 font-combat-num">
                ⚠️ Chiến Hỏa sau {warFireInfo.roundsLeft}v
              </span>
            ) : null
          )}
          {combat.watchMode && (
            <span className="hidden sm:flex items-center gap-1 text-[9px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 rounded-md px-1.5 py-0.5">
              <Eye className="size-2.5" />Xem
            </span>
          )}
          {combat.isPvp && !combat.awaitingPlayerInput && !combat.ended && (
            <span className="flex items-center gap-1 text-[8.5px] sm:text-[9px] bg-amber-500/15 text-amber-300 border border-amber-500/35 rounded-md px-1.5 py-0.5">
              ⏳ Chờ...
            </span>
          )}
          {combat.isPvp && combat.awaitingPlayerInput && !combat.ended && (
            <span className="flex items-center gap-1 text-[8.5px] sm:text-[9px] bg-rose-500/15 text-rose-300 border border-rose-500/35 rounded-md px-1.5 py-0.5">
              ⚔️ Lượt bạn!
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <FpsBadge compact className="shadow-sm" />
          {!combat.watchMode && !combat.isPvp && (
            <Button
              size="sm"
              variant="ghost"
              onClick={toggleNormalFast}
              title={normalFast ? "Tốc độ lượt địch: x2 — Bấm để về x1" : "Tốc độ lượt địch: x1 — Bấm để tăng x2"}
              className={cn(
                "text-[10px] h-6 sm:h-7 px-1.5 sm:px-2 font-combat-num font-bold",
                normalFast ? "text-amber-300 bg-amber-500/15 border border-amber-400/40" : "text-slate-300"
              )}
            >
              {normalFast ? "⚡x2" : "▶x1"}
            </Button>
          )}
          {!combat.isTraining && (
            <Button
              size="sm" variant="ghost"
              className={cn("text-slate-300 gap-1 text-[10px] h-6 sm:h-7 px-1.5 sm:px-2", sidePanelOpen && "text-amber-300 bg-amber-500/10")}
              onClick={() => { playSound("ui_click"); setSidePanelOpen(v => !v) }}
            >
              <ScrollText className="size-3.5" />
              <span className="hidden xs:inline">{sidePanelOpen ? "Ẩn" : "Nhật ký"}</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => { playSound("ui_click"); setSettingsOpen(true) }}
            title="Cài đặt Âm thanh & Đồ họa"
            aria-label="Mở cài đặt trong trận"
            className="text-amber-200 hover:text-amber-100 hover:bg-amber-500/15 text-[10px] h-6 sm:h-7 px-1.5 sm:px-2 gap-1"
          >
            <Settings className="size-3.5" />
            <span className="hidden sm:inline">Cài đặt</span>
          </Button>
          {isTowerMode ? (
            <Button size="sm" variant="ghost" disabled={!!combat.ended && !defeatOverlayHidden} className="text-rose-300 hover:text-rose-200 text-[10px] h-6 sm:h-7 px-1.5 sm:px-2" onClick={() => { playSound("ui_click"); towerGiveUp() }}>
              <Wind className="size-3.5 sm:mr-1" /><span className="hidden sm:inline">Bỏ cuộc</span>
            </Button>
          ) : (
            <Button size="sm" variant="ghost" disabled={!!combat.ended && !defeatOverlayHidden} className="text-slate-300 text-[10px] h-6 sm:h-7 px-1.5 sm:px-2" onClick={() => { playSound("ui_click"); combatFlee() }}>
              <Wind className="size-3.5 sm:mr-1" /><span className="hidden sm:inline">{combat.isTraining ? "Thoát" : combat.isPvp ? "Đầu hàng" : "Bỏ chạy"}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="relative z-10 flex flex-col flex-1 min-h-0">
        {combat.isTraining && (
          <TrainingToolbar
            combat={combat}
            ownedHeroes={heroes}
            onSpawnDummy={trainingSpawnDummy}
            onSpawnBot={trainingSpawnBot}
            onHealTeam={trainingHealPlayerTeam}
            onResetDummyDmg={trainingResetDummyStats}
            onClearUnits={trainingClearUnits}
            onSetHeroSlot={trainingSetHeroSlot}
            onToggleHeroRow={trainingToggleHeroRow}
            onSetHeroLevel={trainingSetHeroLevel}
            onToggleNoCooldown={trainingToggleNoCooldown}
          />
        )}
        <TurnOrderBar combat={turnOrderCombat ?? combat} />

        <div className="combat-main flex-1 flex flex-row overflow-hidden min-h-0">
          {/* Center Column: Battlefield + Pinned Tactical Dock */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
            {/* Battlefield Stage */}
            <div
              ref={arenaRef}
              className={cn(
                "relative flex-1 flex flex-col justify-between px-1.5 sm:px-4 lg:px-5 py-1.5 sm:py-2.5 [@media(max-height:760px)]:py-1 [@media(max-height:540px)]:py-0.5 [@media(max-height:540px)]:px-1.5 overflow-hidden min-h-0 combat-arena-floor",
                warFireInfo.stage > 0 && "warfire-arena-floor",
              )}
            >
              {/* Bottom molten edge blaze when Chiến Hỏa is active */}
              {warFireInfo.stage > 0 && (
                <div
                  aria-hidden="true"
                  className="warfire-floor-blaze pointer-events-none absolute inset-x-0 bottom-0 h-20 sm:h-28 z-[1]"
                />
              )}
              {/* Unified 60fps Arena VFX Canvas (slashes, skills, projectiles, shockwaves, transparent Ulti VFX & Chiến Hỏa flames) */}
              <CombatArenaCanvas ref={arenaCanvasRef} warFireStage={warFireInfo.stage} />

              {/* Fighting-game Super Freeze backdrop: dims surroundings & other heroes while caster charges up, then opens cleanly on skill release */}
              {ultSpotlight && (
                <div
                  aria-hidden="true"
                  className={cn(
                    "ult-spotlight-dim pointer-events-none absolute inset-0 z-[24]",
                    ultSpotlight.phase === "impact" && "ult-spotlight-dim--releasing",
                  )}
                  style={{
                    background: `radial-gradient(circle at 50% 50%, rgba(2, 4, 12, 0.72) 22%, ${ultSpotlight.color}18 76%, rgba(2, 4, 12, 0.90) 100%), rgba(2, 4, 12, 0.78)`,
                  }}
                />
              )}

              {/* Isolated transient overlays (cut-ins + non-Ult boss flash) so CombatScreen & UnitCards never re-render */}
              <CombatTransientOverlays ref={transientOverlayRef} />

              {/* 2D Horizontal Left-vs-Right Battlefield (no z-index so spotlight caster/target rise cleanly above z-24 dim scrim) */}
              <div className="relative flex-1 min-h-0 flex items-stretch justify-between gap-1 sm:gap-3 lg:gap-4 [@media(max-height:540px)]:gap-1">
                {/* LEFT HALF: Ally Squad facing Right */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between px-0.5 mb-0.5 sm:mb-1 [@media(max-height:540px)]:mb-0">
                    <p className="text-[10px] [@media(max-height:540px)]:!text-[8.5px] uppercase tracking-wider text-[#7ab6e8] font-sans font-bold flex items-center gap-1">
                      <Shield className="size-2.5 sm:size-3" />
                      <span>Đồng minh ({playerAliveCount}/{playerUnits.length})</span>
                    </p>
                    <div className="hidden sm:flex items-center gap-2 text-[10px] font-semibold">
                      <span className="text-[#e8a87c]">⚔ Vật lý</span>
                      <span className="text-[#7ab6e8]">✦ Phép</span>
                      <span className="text-[#f5eedc]">✯ Chuẩn</span>
                    </div>
                  </div>

                  <div className="flex-1 flex items-center justify-end gap-1 sm:gap-2.5 lg:gap-3 [@media(max-height:540px)]:gap-1.5 min-h-0">
                    {/* Ally Back Row (far left) */}
                    {playerBackUnits.length > 0 && (
                      <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5 [@media(max-height:760px)]:gap-0.5">
                        <span className="text-[7px] sm:text-[8px] uppercase tracking-wider text-[#7ab6e8]/80 font-combat-title">Sau</span>
                        <div className="flex flex-col gap-1 sm:gap-2 [@media(max-height:760px)]:!gap-1 items-center">
                          {playerBackUnits.map((u) => {
                            const uRole = ultSpotlight ? (u.uid === ultSpotlight.casterUid ? "caster" : ultTargetUidsSet?.has(u.uid) ? "target" : "dimmed") : undefined
                            return (
                              <UnitCard key={u.uid} unit={u} active={!isUltPlaying && u.uid === activeUnit?.uid} isPlayer
                                clickable={!isUltPlaying && !combat.ended && combat.awaitingPlayerInput && targetMode === "ally" && u.hp > 0}
                                targetHighlight={!isUltPlaying && !combat.ended && targetMode === "ally" ? "ally" : undefined}
                                onClick={() => onUnitClick(u)}
                                onInspect={handleInspectUnit}
                                onStatusClick={handleStatusClick}
                                onVfxReady={registerVfx}
                                cardRef={registerUnitElem}
                                turnOrderIndex={turnOrderMap[u.uid]}
                                ultRole={uRole}
                                ultPhase={uRole === "caster" ? ultSpotlight?.phase : uRole === "dimmed" ? (ultSpotlight?.phase === "impact" ? "impact" : "freeze") : undefined}
                                ultColor={uRole === "caster" ? ultSpotlight?.color : undefined} />
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Ally Front Row (center-left) */}
                    {playerFrontUnits.length > 0 && (
                      <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5 [@media(max-height:760px)]:gap-0.5">
                        <span className="text-[7px] sm:text-[8px] uppercase tracking-wider text-[#e2b154]/85 font-combat-title">Trước</span>
                        <div className="flex flex-col gap-1 sm:gap-2 [@media(max-height:760px)]:!gap-1 items-center">
                          {playerFrontUnits.map((u) => {
                            const uRole = ultSpotlight ? (u.uid === ultSpotlight.casterUid ? "caster" : ultTargetUidsSet?.has(u.uid) ? "target" : "dimmed") : undefined
                            return (
                              <UnitCard key={u.uid} unit={u} active={!isUltPlaying && u.uid === activeUnit?.uid} isPlayer
                                clickable={!isUltPlaying && !combat.ended && combat.awaitingPlayerInput && targetMode === "ally" && u.hp > 0}
                                targetHighlight={!isUltPlaying && !combat.ended && targetMode === "ally" ? "ally" : undefined}
                                onClick={() => onUnitClick(u)}
                                onInspect={handleInspectUnit}
                                onStatusClick={handleStatusClick}
                                onVfxReady={registerVfx}
                                cardRef={registerUnitElem}
                                turnOrderIndex={turnOrderMap[u.uid]}
                                ultRole={uRole}
                                ultPhase={uRole === "caster" ? ultSpotlight?.phase : uRole === "dimmed" ? (ultSpotlight?.phase === "impact" ? "impact" : "freeze") : undefined}
                                ultColor={uRole === "caster" ? ultSpotlight?.color : undefined} />
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Fallback if no explicit row */}
                    {playerFrontUnits.length === 0 && playerBackUnits.length === 0 && (
                      <div className="flex flex-col gap-1 sm:gap-2 [@media(max-height:760px)]:!gap-1 items-center justify-center">
                        {playerUnits.map((u) => {
                          const uRole = ultSpotlight ? (u.uid === ultSpotlight.casterUid ? "caster" : ultTargetUidsSet?.has(u.uid) ? "target" : "dimmed") : undefined
                          return (
                            <UnitCard key={u.uid} unit={u} active={!isUltPlaying && u.uid === activeUnit?.uid} isPlayer
                              clickable={!isUltPlaying && !combat.ended && combat.awaitingPlayerInput && targetMode === "ally" && u.hp > 0}
                              targetHighlight={!isUltPlaying && !combat.ended && targetMode === "ally" ? "ally" : undefined}
                              onClick={() => onUnitClick(u)}
                              onInspect={handleInspectUnit}
                              onStatusClick={handleStatusClick}
                              onVfxReady={registerVfx}
                              cardRef={registerUnitElem}
                              turnOrderIndex={turnOrderMap[u.uid]}
                              ultRole={uRole}
                              ultPhase={uRole === "caster" ? ultSpotlight?.phase : uRole === "dimmed" ? (ultSpotlight?.phase === "impact" ? "impact" : "freeze") : undefined}
                              ultColor={uRole === "caster" ? ultSpotlight?.color : undefined} />
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {/* CENTER VERTICAL BRASS VS CREST */}
                <div className="flex flex-col items-center justify-center gap-1 sm:gap-2 py-2 [@media(max-height:540px)]:py-0.5 shrink-0 select-none">
                  <div className="flex-1 w-px bg-gradient-to-b from-transparent via-[#c79a4b]/55 to-[#c79a4b]/25" />
                  <div className="vs-medallion flex flex-col items-center gap-0.5 rounded-lg sm:rounded-xl border border-[#e2b154]/55 bg-gradient-to-b from-[#20263b]/95 to-[#121624]/95 px-1.5 sm:px-2.5 py-1.5 sm:py-2 [@media(max-height:540px)]:!py-1 shadow-[0_0_20px_rgba(226,177,84,0.20),inset_0_1px_0_rgba(248,222,126,0.22)]">
                    <Swords className="size-3.5 sm:size-4 text-[#f8de7e] drop-shadow" />
                    <span className="hidden min-[390px]:inline font-combat-title text-[8.5px] sm:text-[10px] font-black tracking-widest text-[#f8de7e]">VS</span>
                  </div>
                  <div className="flex-1 w-px bg-gradient-to-t from-transparent via-[#c79a4b]/55 to-[#c79a4b]/25" />
                </div>

                {/* RIGHT HALF: Enemy Squad / Boss facing Left */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between px-0.5 mb-0.5 sm:mb-1 [@media(max-height:540px)]:mb-0">
                    {hasBossInStage ? (
                      <span className="hidden sm:inline [@media(max-height:540px)]:!hidden text-[9px] text-[#e2b154] font-combat-title font-bold">👑 Trận Chiến Boss</span>
                    ) : <span />}
                    <p className="text-[8.5px] sm:text-[10px] [@media(max-height:540px)]:!text-[8px] uppercase tracking-wider text-[#e0715b] font-combat-title font-bold flex items-center gap-1 ml-auto">
                      <span>Kẻ địch ({enemyAliveCount}/{enemyUnits.length})</span>
                      <Sword className="size-2.5 sm:size-3" />
                    </p>
                  </div>

                  <div className="flex-1 flex items-center justify-start gap-1 sm:gap-2.5 lg:gap-3 [@media(max-height:540px)]:gap-1.5 min-h-0">
                    {/* Enemy Front Row (center-right) */}
                    {enemyFrontUnits.length > 0 && (
                      <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5 [@media(max-height:760px)]:gap-0.5">
                        <span className="text-[7px] sm:text-[8px] uppercase tracking-wider text-[#e0715b]/85 font-combat-title">Trước</span>
                        <div className="flex flex-col gap-1 sm:gap-2 [@media(max-height:760px)]:!gap-1 items-center">
                          {enemyFrontUnits.map((u) => {
                            const uRole = ultSpotlight ? (u.uid === ultSpotlight.casterUid ? "caster" : ultTargetUidsSet?.has(u.uid) ? "target" : "dimmed") : undefined
                            return (
                              <UnitCard key={u.uid} unit={u} active={!isUltPlaying && u.uid === activeUnit?.uid}
                                clickable={!isUltPlaying && !combat.ended && combat.awaitingPlayerInput && targetMode === "enemy" && u.hp > 0}
                                targetHighlight={!isUltPlaying && !combat.ended && targetMode === "enemy" ? "enemy" : undefined}
                                onClick={() => onUnitClick(u)}
                                onInspect={handleInspectUnit}
                                onStatusClick={handleStatusClick}
                                onVfxReady={registerVfx}
                                cardRef={registerUnitElem}
                                turnOrderIndex={turnOrderMap[u.uid]}
                                ultRole={uRole}
                                ultPhase={uRole === "caster" ? ultSpotlight?.phase : uRole === "dimmed" ? (ultSpotlight?.phase === "impact" ? "impact" : "freeze") : undefined}
                                ultColor={uRole === "caster" ? ultSpotlight?.color : undefined} />
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Enemy Back Row (far right) */}
                    {enemyBackUnits.length > 0 && (
                      <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5 [@media(max-height:760px)]:gap-0.5">
                        <span className="text-[7px] sm:text-[8px] uppercase tracking-wider text-[#b89de8]/80 font-combat-title">Sau</span>
                        <div className="flex flex-col gap-1 sm:gap-2 [@media(max-height:760px)]:!gap-1 items-center">
                          {enemyBackUnits.map((u) => {
                            const isTankerBlocked = activeUnit && activeUnit.role === "tank" && u.side === "enemy"
                            const uRole = ultSpotlight ? (u.uid === ultSpotlight.casterUid ? "caster" : ultTargetUidsSet?.has(u.uid) ? "target" : "dimmed") : undefined
                            return (
                              <UnitCard key={u.uid} unit={u} active={!isUltPlaying && u.uid === activeUnit?.uid}
                                clickable={!isUltPlaying && !combat.ended && combat.awaitingPlayerInput && targetMode === "enemy" && u.hp > 0 && !isTankerBlocked}
                                targetHighlight={!isUltPlaying && !combat.ended && targetMode === "enemy" ? "enemy" : undefined}
                                onClick={() => onUnitClick(u)}
                                onInspect={handleInspectUnit}
                                onStatusClick={handleStatusClick}
                                onVfxReady={registerVfx}
                                cardRef={registerUnitElem}
                                turnOrderIndex={turnOrderMap[u.uid]}
                                ultRole={uRole}
                                ultPhase={uRole === "caster" ? ultSpotlight?.phase : uRole === "dimmed" ? (ultSpotlight?.phase === "impact" ? "impact" : "freeze") : undefined}
                                ultColor={uRole === "caster" ? ultSpotlight?.color : undefined} />
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Fallback if no explicit row */}
                    {enemyBackUnits.length === 0 && enemyFrontUnits.length === 0 && (
                      <div className="flex flex-col gap-1 sm:gap-2 [@media(max-height:760px)]:!gap-1 items-center justify-center">
                        {enemyUnits.map((u) => {
                          const uRole = ultSpotlight ? (u.uid === ultSpotlight.casterUid ? "caster" : ultTargetUidsSet?.has(u.uid) ? "target" : "dimmed") : undefined
                          return (
                            <UnitCard key={u.uid} unit={u} active={!isUltPlaying && u.uid === activeUnit?.uid}
                              clickable={!isUltPlaying && !combat.ended && combat.awaitingPlayerInput && targetMode === "enemy" && u.hp > 0}
                              targetHighlight={!isUltPlaying && !combat.ended && targetMode === "enemy" ? "enemy" : undefined}
                              onClick={() => onUnitClick(u)}
                              onInspect={handleInspectUnit}
                              onStatusClick={handleStatusClick}
                              onVfxReady={registerVfx}
                              cardRef={registerUnitElem}
                              turnOrderIndex={turnOrderMap[u.uid]}
                              ultRole={uRole}
                              ultPhase={uRole === "caster" ? ultSpotlight?.phase : uRole === "dimmed" ? (ultSpotlight?.phase === "impact" ? "impact" : "freeze") : undefined}
                              ultColor={uRole === "caster" ? ultSpotlight?.color : undefined} />
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {combat.enemyReserveUnits && combat.enemyReserveUnits.length > 0 && (
                    <div className="flex gap-1 items-center justify-end px-1 pt-0.5 mt-0.5 border-t border-[#e05d4e]/25">
                      <span className="text-[7.5px] sm:text-[8px] text-[#e0715b]/80 font-combat-title mr-0.5">⚠ Dự bị:</span>
                      {combat.enemyReserveUnits.map((_, i) => (
                        <div key={i} className="w-4 h-5 sm:w-5 sm:h-6 rounded bg-[#2d141c]/85 border border-[#e05d4e]/40 flex items-center justify-center" title="Tướng dự bị địch (chưa lộ diện)">
                          <span className="text-[9px] sm:text-[10px] text-[#e0715b] font-bold">?</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Pinned Tactical Command Dock */}
            <div className="flex-shrink-0 px-1.5 sm:px-4 pb-1.5 sm:pb-2.5 pt-1 [@media(max-height:540px)]:pb-1 [@media(max-height:540px)]:pt-0.5">
              {combat.ended ? (
                <div className={cn(
                  "combat-action-dock rounded-xl sm:rounded-2xl border px-3 py-2 flex items-center gap-2.5",
                  combat.ended === "victory" ? "border-amber-400/45" : "border-rose-400/40",
                )}>
                  <div className={cn(
                    "size-2 rounded-full flex-shrink-0",
                    combat.ended === "victory" ? "bg-amber-400" : "bg-rose-400",
                  )} />
                  <p className={cn(
                    "font-combat-title text-[11px] sm:text-xs font-bold tracking-wide truncate",
                    combat.ended === "victory" ? "text-amber-300" : "text-rose-300",
                  )}>
                    {combat.ended === "victory"
                      ? "✨ Chiến thắng! Đang tổng kết kết quả trận đấu..."
                      : "💀 Trận đấu kết thúc — Đang tổng kết kết quả..."}
                  </p>
                </div>
              ) : combat.isTraining && !playerUnits.some(u => !u.isDummy && u.hp > 0) ? (
                <div className="combat-action-dock rounded-xl sm:rounded-2xl border border-emerald-400/45 px-3 py-2 flex items-center justify-between gap-3">
                  <p className="font-combat-title text-[11px] sm:text-xs font-bold text-amber-200 truncate">
                    Đội hình của bạn đã gục hết — bấm để hồi đầy máu và tiếp tục luyện tập!
                  </p>
                  <Button
                    size="sm"
                    onClick={() => { playSound("ui_click"); trainingHealPlayerTeam() }}
                    className="h-8 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
                  >
                    <HeartHandshake className="size-3.5 mr-1.5" />
                    Hồi Đầy Máu
                  </Button>
                </div>
              ) : combat.watchMode ? (
                <div className="combat-action-dock rounded-xl sm:rounded-2xl border border-emerald-400/35 px-3 py-1.5 sm:py-2 flex items-center gap-2 sm:gap-3">
                  <div className="size-2 rounded-full bg-emerald-400 flex-shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="font-combat-title text-[11px] sm:text-xs text-emerald-300 font-bold tracking-wide truncate">
                      👁 AI đang điều khiển — Vòng {combat.round} · Lượt {combat.turn}
                    </p>
                  </div>
                  <button
                    onClick={() => { playSound("ui_click"); dispatch({ type: "SET_WATCH_SPEED", speed: combat.watchSpeed === 2 ? 1 : 2 }) }}
                    className={cn(
                      "flex-shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-combat-num font-bold transition-colors",
                      combat.watchSpeed === 2
                        ? "bg-amber-500/20 border-amber-400/60 text-amber-300"
                        : "bg-slate-900/70 border-white/15 text-slate-300 hover:border-emerald-400/40"
                    )}
                    title={combat.watchSpeed === 2 ? "Đang x2 — Bấm để về x1" : "Bấm để tăng x2 tốc độ"}
                  >
                    {combat.watchSpeed === 2 ? "⚡ x2" : "▶ x1"}
                  </button>
                </div>
              ) : (
                <ActionPanel
                  activeUnit={activeUnit}
                  selectedSkill={selectedSkill}
                  setSelectedSkill={setSelectedSkill}
                  selectedPotionUid={selectedPotionUid}
                  setSelectedPotionUid={setSelectedPotionUid}
                  fireAOEorSelf={fireAOEorSelf}
                  awaiting={combat.awaitingPlayerInput && !isUltPlaying}
                  onSkipTurn={combatSkipTurn}
                  onChangeRow={combatChangeRow}
                  combat={combat}
                />
              )}
            </div>
          </div>

          {/* Side panel: Log + Stats, hidden in Training Room */}
          {!combat.isTraining && (
            <SidePanel
              combat={combat}
              logRef={logRef}
              dmgMap={dmgMap}
              isOpen={sidePanelOpen}
              tab={sidePanelTab}
              onTabChange={handleSidePanelTabChange}
              onToggle={() => setSidePanelOpen(v => !v)}
            />
          )}
        </div>
      </div>

      {/* Hero Inspect Modal (both ally and enemy) */}
      {inspectedUnit && (
        <HeroInspectModal
          unit={inspectedUnit}
          onClose={() => setInspectedUnitUid(null)}
        />
      )}

      {/* Status/Buff/Debuff Popup */}
      {statusPopup && (
        <StatusTooltipModal
          status={statusPopup}
          onClose={() => setStatusPopup(null)}
        />
      )}

      {/* In-combat Settings Modal */}
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Full-Screen Celestial Ambient Particles (leaves, petals, feathers, spores) & Sharp Impact Frame Burst */}
      <CelestialAmbientCanvas
        spec={celestialDomain?.spec ?? null}
        phase={celestialDomain?.phase ?? "fading"}
      />
      <CelestialImpactFrameBurst
        spec={celestialDomain?.spec ?? null}
        active={celestialDomain?.phase === "impact_flash"}
      />
    </div>
  )
}
