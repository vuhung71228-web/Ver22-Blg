"use client"

import { useState, useMemo } from "react"
import { useGameSelector } from "@/lib/game/state/store"
import { HEROES, HEROES_BY_ID } from "@/lib/game/data/heroes"
import { SKILLS, PASSIVES } from "@/lib/game/data/skills"
import { SYNERGIES, SYNERGY_BY_TRAIT, ALL_ROLES, ALL_ORIGINS, ROLE_LABEL, ORIGIN_LABEL } from "@/lib/game/data/factions"
import { RARITY_ORDER, RARITY_LABEL, RARITY_TEXT_CLASS, RARITY_BG_CLASS } from "@/lib/game/data/rarity"
import type { Rarity, Role, Origin, Trait } from "@/lib/game/types"
import { cn } from "@/lib/utils"
import { useAvatar } from "@/hooks/use-avatar"
import { useSound } from "@/hooks/use-sound"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { HeroSplashHeader, OrnateGoldDivider, HeroKitShowcaseGrid } from "@/components/game/hero-showcase"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieEmptyVignette, IndieSceneCard } from "@/components/game/indie-art"
import {
  BookOpen, Users, Swords, Shield, Wand2, Target, Heart, Zap,
  Search, X, Star, Lock, Globe
} from "lucide-react"

// ── Icons ─────────────────────────────────────────────────────────────────────
const ROLE_ICON: Record<Role, React.ReactNode> = {
  warrior:  <Swords className="size-3.5" />,
  assassin: <Zap className="size-3.5" />,
  mage:     <Wand2 className="size-3.5" />,
  marksman: <Target className="size-3.5" />,
  tank:     <Shield className="size-3.5" />,
  support:  <Heart className="size-3.5" />,
}

const ROLE_COLOR: Record<Role, string> = {
  warrior:  "text-[#e8a87c] bg-[#e8a87c]/15 border-[#e8a87c]/40",
  assassin: "text-[#e05d4e] bg-[#e05d4e]/15 border-[#e05d4e]/40",
  mage:     "text-[#7ab6e8] bg-[#7ab6e8]/15 border-[#7ab6e8]/40",
  marksman: "text-[#6ec89a] bg-[#6ec89a]/15 border-[#6ec89a]/40",
  tank:     "text-[#c7d0da] bg-slate-800/45 border-slate-500/40",
  support:  "text-[#e2b154] bg-[#e2b154]/15 border-[#e2b154]/40",
}

const ORIGIN_EMOJI: Record<Origin, string> = {
  human:     "👤",
  beastkin:  "🐺",
  cyber:     "🤖",
  ancient:   "🏛️",
  elemental: "🌊",
  undead:    "💀",
  dragon:    "🐉",
  demon:     "😈",
  celestial: "✨",
  outlaw:    "⚔️",
  phantom:   "👻",
  plague:    "☣️",
  storm:     "⚡",
  pirate:    "🏴‍☠️",
  merfolk:   "🐠",
  navy:      "⚓",
}

// ── Hero Card in codex ────────────────────────────────────────────────────────
function CodexHeroCard({
  tpl,
  owned,
  onClick,
}: {
  tpl: (typeof HEROES)[number],
  owned: boolean,
  onClick: () => void
}) {
  const rarity = tpl.rarity as Rarity
  const [imgErr, setImgErr] = useState(false)
  const avatarSrc = useAvatar({
    templateId: tpl.id,
    name: tpl.name,
    role: tpl.role,
    rarity: tpl.rarity,
    origins: tpl.origins,
    flavor: tpl.flavor,
  })

  return (
    <button
      onClick={onClick}
      className={cn(
        "relative rounded-xl border p-2.5 flex flex-col items-center gap-1.5 transition-all duration-150 hover:-translate-y-0.5 active:scale-95 cursor-pointer",
        "bg-[#151824] hover:bg-[#1c2030]",
        owned
          ? `${RARITY_BG_CLASS[rarity]} shadow-[0_4px_14px_rgba(0,0,0,0.45)] hover:border-[#e2b154]/70`
          : "border-[#c79a4b]/20 opacity-55 grayscale hover:opacity-80",
      )}
    >
      {/* Square Framed Avatar */}
      <div className={cn(
        "size-14 rounded-xl flex items-center justify-center text-xl font-bold relative overflow-hidden border-2 bg-[#10131e]",
        owned ? `${RARITY_BG_CLASS[rarity]} shadow-[0_0_12px_rgba(226,177,84,0.22)]` : "border-[#c79a4b]/25",
      )}>
        {avatarSrc && !imgErr ? (
          <img
            src={avatarSrc}
            alt={tpl.name}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className={getHeroAvatarImgClass(tpl.id)}
          />
        ) : (
          <span className="text-lg text-[#e2b154]">{owned ? tpl.name[0] : "?"}</span>
        )}
        {!owned && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/65">
            <Lock className="size-4 text-[#d7cfc0]/75" />
          </div>
        )}
      </div>

      {/* Name */}
      <div className="text-center w-full min-w-0">
        <p className={cn("text-[11px] font-sans font-bold leading-tight truncate w-full", owned ? RARITY_TEXT_CLASS[rarity] : "text-[#9f998d]")}>
          {owned ? tpl.name : "???"}
        </p>
        <p className="text-[10px] text-[#b9b4aa] mt-0.5 truncate">
          {RARITY_LABEL[rarity]} · {ROLE_LABEL[tpl.role as Role]}
        </p>
      </div>
    </button>
  )
}

// ── Hero Detail Panel ─────────────────────────────────────────────────────────
function HeroDetailPanel({ heroId, onClose }: { heroId: string; onClose: () => void }) {
  const tpl = HEROES_BY_ID[heroId]
  const ownedHeroes = useGameSelector(s => s.heroes)
  const owned = ownedHeroes.some(h => h.templateId === heroId)

  if (!tpl) return null

  const synergies = [tpl.role, ...tpl.origins].map(t => SYNERGY_BY_TRAIT[t as Trait]).filter(Boolean)

  const statsDisplay = [
    { key: "hp", label: "Máu", cls: "text-[#6ec89a]" },
    { key: "atk", label: "Công", cls: "text-[#e8a87c]" },
    { key: "mag", label: "Phép", cls: "text-[#7ab6e8]" },
    { key: "def", label: "Giáp", cls: "text-[#6ec89a]" },
    { key: "res", label: "Kháng", cls: "text-[#7ab6e8]" },
    { key: "spd", label: "Tốc", cls: "text-[#f2ebd8]" },
    { key: "crit", label: "Chí mạng", cls: "text-[#e2b154]" },
  ] as const

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-3xl max-h-[90dvh] overflow-y-auto rounded-xl border border-[#c79a4b]/55 bg-[#121522] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
        onClick={e => e.stopPropagation()}
      >
        {/* Panoramic Hero Splash Banner */}
        <HeroSplashHeader tpl={tpl} locked={!owned} onClose={onClose} />

        {!owned ? (
          <div className="p-10 text-center text-slate-300">
            <Lock className="size-12 mx-auto mb-3 text-slate-500" />
            <p className="font-fantasy text-lg text-amber-300 mb-1">Chưa Được Triệu Hồi</p>
            <p className="text-sm text-slate-400">Triệu hồi anh hùng này tại Cổng Triệu Hồi để mở khóa bộ kỹ năng và chỉ số.</p>
          </div>
        ) : (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Flavor Lore */}
            <div className="text-frame-lore px-3.5 py-2.5">
              <p className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-[#e2b154]/85 mb-1">
                Tiểu Sử Anh Hùng
              </p>
              <p className="text-xs sm:text-sm text-[#dfd6c3] italic leading-relaxed">
                &ldquo;{tpl.flavor}&rdquo;
              </p>
            </div>

            {/* Gold Diamond Divider */}
            <OrnateGoldDivider />

            {/* 2-Column Skills & Passive Showcase Grid */}
            <HeroKitShowcaseGrid heroId={heroId} />

            {/* Base Stats Strip */}
            <div className="pt-1">
              <h3 className="text-[11px] font-bold text-amber-300/90 uppercase tracking-[0.14em] mb-2">
                Chỉ Số Cơ Bản
              </h3>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {statsDisplay.map(({ key, label, cls }) => (
                  <div key={key} className="bg-[#09101f] border border-slate-700/70 rounded-lg px-2 py-1.5 text-center">
                    <div className="text-[10px] font-semibold text-slate-300">{label}</div>
                    <div className={cn("text-xs sm:text-sm font-mono font-bold tabular-nums mt-0.5", cls)}>
                      {tpl.baseStats[key] || 0}{key === "crit" ? "%" : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Synergies */}
            {synergies.length > 0 && (
              <div>
                <h3 className="text-[11px] font-bold text-sky-300/90 uppercase tracking-[0.14em] mb-2">
                  Tộc Hệ Kích Hoạt
                </h3>
                <div className="grid sm:grid-cols-2 gap-2">
                  {synergies.map(syn => (
                    <div key={syn.trait} className="text-frame-azure p-3">
                      <p className="text-xs font-sans font-bold text-[#8cc7f3] mb-1">◆ {syn.name}</p>
                      <p className="text-[11px] text-[#d7cfc0] leading-relaxed">{syn.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Synergy Browser ───────────────────────────────────────────────────────────
function SynergyBrowser() {
  const ownedHeroes = useGameSelector(s => s.heroes)
  const { playSound } = useSound()
  const ownedTemplateIds = new Set(ownedHeroes.map(h => h.templateId))

  const [selected, setSelected] = useState<string | null>(null)
  const selectedSyn = selected ? SYNERGY_BY_TRAIT[selected as Trait] : null

  // Count owned heroes per trait
  const traitCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const uid of ownedTemplateIds) {
      const tpl = HEROES_BY_ID[uid]
      if (!tpl) continue
      counts[tpl.role] = (counts[tpl.role] || 0) + 1
      for (const o of tpl.origins) counts[o] = (counts[o] || 0) + 1
    }
    return counts
  }, [ownedHeroes])

  // Heroes belonging to a trait
  const heroesForTrait = (trait: string) =>
    HEROES.filter(h => h.role === trait || h.origins.includes(trait as Origin))

  return (
    <div className="space-y-4">
      {/* Roles */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
          <Swords className="size-3.5" /> Vai Trò
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ALL_ROLES.map(role => {
            const syn = SYNERGY_BY_TRAIT[role]
            const count = traitCounts[role] || 0
            const tier = syn?.tiers.filter(t => count >= t.count).at(-1)
            return (
              <button
                key={role}
                onClick={() => { playSound("ui_click"); setSelected(selected === role ? null : role) }}
                className={cn(
                  "rounded-lg border p-3 text-left transition-all",
                  selected === role ? "border-blue-500/60 bg-blue-900/20" : "border-white/10 bg-card/40 hover:bg-card/70",
                )}
              >
                <div className="flex items-center gap-2 mb-1">
                  <span className={cn("flex items-center gap-1 text-xs font-bold", ROLE_COLOR[role].split(" ")[0])}>
                    {ROLE_ICON[role]} {ROLE_LABEL[role]}
                  </span>
                  <span className="ml-auto text-[10px] text-muted-foreground">{count} tướng</span>
                </div>
                {tier ? (
                  <p className="text-[10px] text-green-400 font-medium">✓ Kích hoạt: {tier.count}+ tướng</p>
                ) : (
                  <p className="text-[10px] text-muted-foreground/60">Cần {syn?.tiers[0]?.count}+ để kích hoạt</p>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Origins */}
      <div>
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-2 flex items-center gap-1.5">
          <Globe className="size-3.5" /> Tộc Phái
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {ALL_ORIGINS.map(origin => {
            const syn = SYNERGY_BY_TRAIT[origin]
            if (!syn) return null
            const count = traitCounts[origin] || 0
            const tier = syn.tiers.filter(t => count >= t.count).at(-1)
            const maxHeroes = heroesForTrait(origin).length
            return (
              <button
                key={origin}
                onClick={() => { playSound("ui_click"); setSelected(selected === origin ? null : origin) }}
                className={cn(
                  "rounded-lg border p-2.5 text-left transition-all",
                  selected === origin ? "border-amber-500/60 bg-amber-900/20" : "border-white/10 bg-card/40 hover:bg-card/70",
                )}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm">{ORIGIN_EMOJI[origin]}</span>
                  <span className="text-[10px] text-muted-foreground font-mono tabular-nums">{count}/{maxHeroes}</span>
                </div>
                <p className="text-[11px] font-bold text-foreground/90">{ORIGIN_LABEL[origin]}</p>
                {tier ? (
                  <p className="text-[10px] text-green-400 mt-0.5">✓ Cấp {syn.tiers.indexOf(tier) + 1}</p>
                ) : (
                  <p className="text-[10px] text-muted-foreground/55 mt-0.5">Cần {syn.tiers[0]?.count}+</p>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Detail popup */}
      {selectedSyn && selected && (
        <div className="indie-parchment-panel rounded-xl border border-[#7ab6e8]/45 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-[#8cc7f3] font-fantasy text-base">
                {selected in ORIGIN_EMOJI ? ORIGIN_EMOJI[selected as Origin] : ""} {selectedSyn.name}
              </h3>
              <div className="text-frame-azure px-3 py-2 mt-1.5">
                <p className="text-[11.5px] text-[#dfd6c3] leading-relaxed">{selectedSyn.description}</p>
              </div>
            </div>
            <button onClick={() => { playSound("ui_click"); setSelected(null) }} className="text-muted-foreground hover:text-white shrink-0 cursor-pointer">
              <X className="size-4" />
            </button>
          </div>

          {/* Tiers */}
          <div className="space-y-2">
            {selectedSyn.tiers.map((tier, i) => {
              const active = (traitCounts[selected] || 0) >= tier.count
              return (
                <div
                  key={i}
                  className={cn(
                    "p-2.5",
                    active ? "text-frame-jade" : "text-frame-prose opacity-70",
                  )}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className={cn("text-xs font-bold", active ? "text-[#6ec89a]" : "text-[#b9b4aa]")}>
                      {active ? "✓" : "○"} {tier.count}+ Anh Hùng
                    </span>
                  </div>
                  <p className="text-[11px] text-[#dfd6c3] leading-relaxed">{tier.description}</p>
                </div>
              )
            })}
          </div>

          {/* Heroes in this trait */}
          <div>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1.5">Anh Hùng ({heroesForTrait(selected).length})</p>
            <div className="flex flex-wrap gap-1">
              {heroesForTrait(selected).map(h => {
                const isOwned = ownedTemplateIds.has(h.id)
                return (
                  <span key={h.id} className={cn(
                    "text-[10px] px-1.5 py-0.5 rounded border",
                    isOwned ? `${RARITY_TEXT_CLASS[h.rarity as Rarity]} ${RARITY_BG_CLASS[h.rarity as Rarity]}` : "text-muted-foreground/40 border-white/5 bg-white/5"
                  )}>
                    {isOwned ? h.name : "???"}
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Hero Browser ──────────────────────────────────────────────────────────────
function HeroBrowser() {
  const ownedHeroes = useGameSelector(s => s.heroes)
  const { playSound } = useSound()
  const ownedTemplateIds = new Set(ownedHeroes.map(h => h.templateId))

  const [search, setSearch] = useState("")
  const [filterRarity, setFilterRarity] = useState<Rarity | "all">("all")
  const [filterRole, setFilterRole] = useState<Role | "all">("all")
  const [filterOwned, setFilterOwned] = useState(false)
  const [selectedHeroId, setSelectedHeroId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return HEROES.filter(h => {
      if (filterRarity !== "all" && h.rarity !== filterRarity) return false
      if (filterRole !== "all" && h.role !== filterRole) return false
      if (filterOwned && !ownedTemplateIds.has(h.id)) return false
      if (search) {
        const q = search.toLowerCase()
        const owned = ownedTemplateIds.has(h.id)
        if (!owned) return false // can't search unknown heroes
        return h.name.toLowerCase().includes(q) || h.title.toLowerCase().includes(q)
      }
      return true
    }).sort((a, b) => {
      // Owned first, then by rarity desc
      const ao = ownedTemplateIds.has(a.id) ? 0 : 1
      const bo = ownedTemplateIds.has(b.id) ? 0 : 1
      if (ao !== bo) return ao - bo
      return RARITY_ORDER.indexOf(b.rarity as Rarity) - RARITY_ORDER.indexOf(a.rarity as Rarity)
    })
  }, [search, filterRarity, filterRole, filterOwned, ownedHeroes])

  const ownedCount = ownedTemplateIds.size
  const totalCount = HEROES.length

  return (
    <div className="space-y-3">
      {/* Illustrated Codex Collection Progress */}
      <IndieSceneCard
        art="guildStudy"
        tone="brass"
        eyebrow="Thư Tịch Cổ Đại"
        title={`Bộ Sưu Tập Anh Hùng (${ownedCount}/${totalCount})`}
        subtitle={`${Math.round((ownedCount / totalCount) * 100)}% bách khoa toàn thư đã được khai mở`}
        heightClass="min-h-[86px]"
      >
        <div className="h-2 rounded-full bg-[#0e101a] border border-[#c79a4b]/25 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#c79a4b] via-[#e2b154] to-[#6ec89a] transition-all duration-500"
            style={{ width: `${Math.round((ownedCount / totalCount) * 100)}%` }}
          />
        </div>
      </IndieSceneCard>

      {/* Filters */}
      <div className="space-y-2">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Tìm tên anh hùng..."
            className="w-full bg-card/40 border border-white/10 rounded-lg pl-8 pr-3 py-2 text-xs text-foreground placeholder:text-muted-foreground outline-none focus:border-blue-500/50"
          />
        </div>

        {/* Rarity filter */}
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => { playSound("ui_click"); setFilterRarity("all") }}
            className={cn("text-[10px] px-2 py-0.5 rounded border transition-colors", filterRarity === "all" ? "bg-white/20 border-white/40 text-white" : "border-white/10 text-muted-foreground hover:border-white/20")}
          >Tất cả</button>
          {(["common","rare","epic","legendary","mythic","celestial"] as Rarity[]).map(r => (
            <button
              key={r}
              onClick={() => { playSound("ui_click"); setFilterRarity(r === filterRarity ? "all" : r) }}
              className={cn("text-[10px] px-2 py-0.5 rounded border transition-colors", RARITY_BG_CLASS[r], filterRarity === r ? RARITY_TEXT_CLASS[r] : "text-muted-foreground")}
            >{RARITY_LABEL[r]}</button>
          ))}
        </div>

        {/* Role filter */}
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => { playSound("ui_click"); setFilterRole("all") }}
            className={cn("text-[10px] px-2 py-0.5 rounded border transition-colors", filterRole === "all" ? "bg-white/20 border-white/40 text-white" : "border-white/10 text-muted-foreground")}
          >Tất cả</button>
          {ALL_ROLES.map(role => (
            <button
              key={role}
              onClick={() => { playSound("ui_click"); setFilterRole(role === filterRole ? "all" : role) }}
              className={cn("flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border transition-colors", filterRole === role ? ROLE_COLOR[role] : "border-white/10 text-muted-foreground")}
            >
              {ROLE_ICON[role]} {ROLE_LABEL[role]}
            </button>
          ))}
        </div>

        {/* Owned toggle */}
        <button
          onClick={() => { playSound("ui_click"); setFilterOwned(!filterOwned) }}
          className={cn("flex items-center gap-1.5 text-[10px] px-2.5 py-1 rounded-lg border transition-colors", filterOwned ? "bg-green-900/30 border-green-600/50 text-green-400" : "border-white/10 text-muted-foreground")}
        >
          <Star className="size-3" />
          Chỉ hiện anh hùng đã sở hữu
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10 gap-2">
        {filtered.map(tpl => (
          <CodexHeroCard
            key={tpl.id}
            tpl={tpl}
            owned={ownedTemplateIds.has(tpl.id)}
            onClick={() => { playSound("ui_click"); setSelectedHeroId(tpl.id) }}
          />
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full">
            <IndieEmptyVignette
              variant="scroll"
              title="Không Tìm Thấy Anh Hùng Phù Hợp"
              subtitle="Thử nới lỏng bộ lọc phẩm chất hoặc vai trò để tra cứu lại danh sách anh hùng."
            />
          </div>
        )}
      </div>

      {/* Hero Detail Modal */}
      {selectedHeroId && (
        <HeroDetailPanel heroId={selectedHeroId} onClose={() => { playSound("ui_click"); setSelectedHeroId(null) }} />
      )}
    </div>
  )
}

// ── Main Tab ──────────────────────────────────────────────────────────────────
export function CodexTab() {
  const [view, setView] = useState<"heroes" | "synergy">("heroes")
  const { playSound } = useSound()

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="codex"
        compact
        title="Thư Viện Anh Hùng"
        icon={<BookOpen className="size-4 text-amber-300" />}
        right={
          <div className="flex gap-1.5 bg-[#081024]/85 border border-sky-400/25 p-1 rounded-xl">
            <button
              onClick={() => { playSound("ui_click"); setView("heroes") }}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-sans font-bold transition-colors cursor-pointer",
                view === "heroes"
                  ? "bg-amber-400/20 text-amber-200 border border-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                  : "text-slate-300 hover:text-white border border-transparent"
              )}
            >
              <Users className="size-3.5" /> Anh Hùng
            </button>
            <button
              onClick={() => { playSound("ui_click"); setView("synergy") }}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-sans font-bold transition-colors cursor-pointer",
                view === "synergy"
                  ? "bg-cyan-400/20 text-cyan-200 border border-cyan-400/50 shadow-[0_0_12px_rgba(34,211,238,0.25)]"
                  : "text-slate-300 hover:text-white border border-transparent"
              )}
            >
              <Globe className="size-3.5" /> Tộc Hệ
            </button>
          </div>
        }
      />

      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5">
        {view === "heroes" ? <HeroBrowser /> : <SynergyBrowser />}
      </div>
    </div>
  )
}
