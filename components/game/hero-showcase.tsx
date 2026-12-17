"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ORIGIN_LABEL, ROLE_LABEL } from "@/lib/game/data/factions"
import { RARITY_LABEL, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { PASSIVES, SKILLS } from "@/lib/game/data/skills"
import { useAvatar } from "@/hooks/use-avatar"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { SkillEmblem } from "./skill-emblem"
import { INDIE_ART, IndieFlourishDivider } from "./indie-art"
import type { HeroTemplate, Origin, Role, Skill } from "@/lib/game/types"
import { Sword, Shield, Sparkles, Zap, Crosshair, Heart, Clock, Lock, X } from "lucide-react"

const ROLE_ICON: Record<Role, React.ElementType> = {
  warrior: Sword,
  assassin: Zap,
  mage: Sparkles,
  marksman: Crosshair,
  tank: Shield,
  support: Heart,
}

const RARITY_ACCENT_GRADIENT: Record<string, string> = {
  common:       "from-[#22283a]/90 via-[#161926]/90 to-[#111420]",
  rare:         "from-[#1b2c46]/90 via-[#151a2a]/90 to-[#111420]",
  epic:         "from-[#2d1e42]/90 via-[#171728]/90 to-[#111420]",
  legendary:    "from-[#3a2a14]/90 via-[#1c1922]/90 to-[#111420]",
  mythic:       "from-[#3d181e]/90 via-[#1d1522]/90 to-[#111420]",
  celestial:    "from-[#163144]/90 via-[#141a29]/90 to-[#111420]",
  transcendent: "from-[#351b40]/90 via-[#1a1628]/90 to-[#111420]",
  divine:       "from-[#3d3014]/90 via-[#1e1a22]/90 to-[#111420]",
  primordial:   "from-[#3f141e]/90 via-[#1c131d]/90 to-[#111420]",
}

export function OrnateGoldDivider({ className }: { className?: string }) {
  return <IndieFlourishDivider className={cn("my-3", className)} />
}

export function HeroSplashHeader({
  tpl,
  level,
  locked = false,
  compact = false,
  onClose,
  rightSlot,
}: {
  tpl: HeroTemplate
  level?: number
  locked?: boolean
  compact?: boolean
  onClose?: () => void
  rightSlot?: React.ReactNode
}) {
  const [imgErr, setImgErr] = useState(false)
  const avatarSrc = useAvatar({
    templateId: tpl.id,
    name: tpl.name,
    role: tpl.role,
    rarity: tpl.rarity,
    origins: tpl.origins,
    flavor: tpl.flavor,
  })
  const RoleIcon = ROLE_ICON[tpl.role] ?? Sword
  const bannerGrad = RARITY_ACCENT_GRADIENT[tpl.rarity] ?? RARITY_ACCENT_GRADIENT.rare

  return (
    <div className={cn("relative overflow-hidden rounded-t-xl border-b border-[#c79a4b]/35 bg-gradient-to-r shrink-0", bannerGrad)}>
      <img
        src={INDIE_ART.guildStudy}
        alt=""
        aria-hidden
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-42 pointer-events-none select-none"
      />
      {avatarSrc && !imgErr && !locked && (
        <img
          src={avatarSrc}
          alt=""
          aria-hidden
          referrerPolicy="no-referrer"
          className={cn(
            "absolute -right-6 -top-8 w-56 h-56 opacity-24 blur-[1px] pointer-events-none select-none",
            tpl.id === "h_florenwalker" ? "object-cover object-[50%_18%]" : "object-cover object-center",
          )}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-[#111420]/94 via-[#161926]/82 to-[#131624]/68 pointer-events-none" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#e2b154]/65 to-transparent pointer-events-none" />

      <div className={cn("relative z-10 flex items-center gap-3", compact ? "px-3.5 py-2.5" : "p-4 sm:p-5 items-start sm:gap-4")}>
        <div
          className={cn(
            "relative rounded-xl shrink-0 overflow-hidden border-2 bg-[#141724]",
            compact ? "size-14" : "size-16 sm:size-20",
            locked
              ? "border-[#5d5a53]/60 grayscale opacity-70"
              : "border-[#e2b154]/85 shadow-[0_0_24px_rgba(226,177,84,0.3)]",
          )}
        >
          {avatarSrc && !imgErr ? (
            <img
              src={avatarSrc}
              alt={tpl.name}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              className={getHeroAvatarImgClass(tpl.id)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[#181c2c]">
              <RoleIcon className={cn(compact ? "size-6" : "size-8", "text-[#e2b154]/85")} />
            </div>
          )}
          {locked && (
            <div className="absolute inset-0 bg-black/65 flex items-center justify-center">
              <Lock className="size-5 text-[#e6dfd1]/80" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]", compact ? "mb-1" : "mb-1.5")}>
            <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-[0.12em] text-[#e2b154] whitespace-nowrap">
              <RoleIcon className="size-3" />
              {ROLE_LABEL[tpl.role]}
            </span>
            <span className="text-[#c79a4b]/50">·</span>
            <span className="font-medium text-[#7ab6e8] whitespace-nowrap">
              {tpl.origins.map(o => ORIGIN_LABEL[o as Origin]).join(" / ")}
            </span>
            <span className="text-[#c79a4b]/50">·</span>
            <span className="text-[#6ec89a] font-medium whitespace-nowrap">
              {tpl.range === "melee" ? "Cận Chiến" : "Tầm Xa"}
            </span>
            <span className="text-[#c79a4b]/50">·</span>
            <span className={cn("font-bold uppercase tracking-wider whitespace-nowrap", RARITY_TEXT_CLASS[tpl.rarity])}>
              {RARITY_LABEL[tpl.rarity]}
            </span>
          </div>

          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h2 className={cn("font-fantasy font-black tracking-tight text-[#f8f1e0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]", compact ? "text-lg sm:text-xl" : "text-xl sm:text-2xl")}>
              {locked ? "Chưa Khám Phá" : tpl.name}
            </h2>
            {level !== undefined && !locked && (
              <span className="px-2 py-0.5 rounded-md bg-[#e2b154]/18 border border-[#c79a4b]/45 text-[#e8cf97] font-mono text-xs font-bold tabular-nums">
                Cấp {level}
              </span>
            )}
            {compact && (
              <span className="text-xs text-[#d7cfc0]/85 font-medium truncate">
                · {locked ? "Chưa mở khóa" : tpl.title}
              </span>
            )}
          </div>

          {!compact && (
            <p className="text-xs sm:text-sm text-[#e8cf97]/90 font-medium mt-0.5 truncate">
              {locked ? "Triệu hồi anh hùng để mở khóa hồ sơ" : tpl.title}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {rightSlot}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="size-8 rounded-lg border border-[#c79a4b]/35 bg-[#151824]/90 hover:border-[#e2b154] text-[#d7cfc0] hover:text-[#e8cf97] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function SkillShowcaseCard({
  tag,
  tagVariant = "skill",
  name,
  description,
  cooldown,
  skill,
  isPassive = false,
  footer,
}: {
  tag: string
  tagVariant?: "passive" | "skill" | "ultimate" | "innate"
  name: string
  description: string
  cooldown?: number
  skill?: Partial<Skill> | null
  isPassive?: boolean
  footer?: React.ReactNode
}) {
  const tagStyle =
    tagVariant === "ultimate"
      ? "bg-gradient-to-r from-[#e2b154] to-[#c98b3a] text-[#14121b] border-[#f4d078] font-black"
      : tagVariant === "passive"
      ? "bg-[#6ec89a]/18 text-[#96e0b7] border-[#6ec89a]/45 font-bold"
      : tagVariant === "innate"
      ? "bg-[#7ab6e8]/18 text-[#a8d0ee] border-[#7ab6e8]/45 font-bold"
      : "bg-[#c79a4b]/18 text-[#e8cf97] border-[#c79a4b]/45 font-bold"

  const descFrameClass =
    tagVariant === "passive"
      ? "text-frame-jade"
      : tagVariant === "innate"
      ? "text-frame-azure"
      : tagVariant === "ultimate"
      ? "text-frame-lore"
      : "text-frame-prose"

  return (
    <div
      className={cn(
        "rounded-xl border p-3.5 transition-colors flex items-start gap-3 shadow-[inset_0_1px_0_rgba(248,238,214,0.08)]",
        tagVariant === "ultimate"
          ? "border-[#e2b154]/55 bg-gradient-to-br from-[#2a212e]/95 via-[#1c1b29]/95 to-[#141724]"
          : tagVariant === "passive"
          ? "border-[#6ec89a]/35 bg-gradient-to-br from-[#162726]/95 to-[#141724]"
          : "border-[#c79a4b]/28 bg-gradient-to-br from-[#1b1f2f]/95 to-[#141724] hover:border-[#e2b154]/55",
      )}
    >
      <SkillEmblem skill={skill} isPassive={isPassive} size="md" />
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={cn(
              "inline-flex items-center px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider border leading-none whitespace-nowrap",
              tagStyle,
            )}
          >
            {tag}
          </span>
          <span className="font-bold text-xs sm:text-sm text-[#f8f1e0] leading-tight">
            {name}
          </span>
          {cooldown !== undefined && cooldown > 0 && (
            <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-[#a8d0ee]/85 font-mono tabular-nums whitespace-nowrap">
              <Clock className="size-3 text-[#7ab6e8]" />
              {cooldown} lượt
            </span>
          )}
        </div>
        <div className={cn(descFrameClass, "px-2.5 py-2")}>
          <p className="text-[11px] sm:text-xs text-[#dfd6c3] leading-relaxed">
            {description}
          </p>
        </div>
        {footer}
      </div>
    </div>
  )
}

export function HeroKitShowcaseGrid({ heroId }: { heroId: string }) {
  const tpl = HEROES_BY_ID[heroId]
  if (!tpl) return null
  const passive = PASSIVES[tpl.passive]
  const skills = tpl.skills.map(id => SKILLS[id]).filter(Boolean)

  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {passive && (
        <SkillShowcaseCard
          tag="NỘI TẠI"
          tagVariant="passive"
          name={passive.name}
          description={passive.description}
          isPassive
        />
      )}
      {skills.map((skill, i) => (
        <SkillShowcaseCard
          key={skill.id}
          tag={skill.ultimate ? "CHIÊU CUỐI" : `CHIÊU ${i + 1}`}
          tagVariant={skill.ultimate ? "ultimate" : "skill"}
          name={skill.name}
          description={skill.description}
          cooldown={skill.cooldown}
          skill={skill}
        />
      ))}
    </div>
  )
}
