"use client"

import { RARITY_SKILL_MULT } from "@/lib/game/data/rarity"
import { useMemo, useState } from "react"
import {
  useGameSelector,
  useGameActions,
  computeHeroStats,
  RARITY_LABEL,
  getTrainCostMultiplier,
  getHeroMaxLevel,
  RARITY_TRAIN_GOLD_MULT,
  resolveHeroProgressionSeal,
  MAX_HERO_ROSTER,
} from "@/lib/game/state/store"
import { xpToNextLevel } from "@/lib/game/engine/combat"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { ALL_ORIGINS, ORIGIN_LABEL, ROLE_LABEL } from "@/lib/game/data/factions"
import { PASSIVES, SKILLS, SKILL_EVOLUTION_MAP, SKILL_LEVEL_REQUIREMENTS, checkSkillUnlockCondition, getUnlockConditionText } from "@/lib/game/data/skills"
import { ORDER_INNATES } from "@/lib/game/data/order-innates"
import { HeroFilterBar } from "@/components/game/hero-filter-bar"
import {
  DEFAULT_HERO_FILTER,
  filterAndSortHeroes,
  getHeroEquipCount,
  type HeroFilterState,
} from "@/lib/game/hero-filter"
import {
  computeSlotStatDiff,
  getHeroGearStatus,
  scoreItemForHero,
} from "@/lib/game/equip-score"

// Mirror from combat.ts — skill scale formula

/** Tính % scale thực tế của skill tại một cấp nhất định */
function getSkillScaleInfo(skill: { effects?: Array<{ damage?: { scale: number }; heal?: { scale: number } }> }, skillLvl: number, rarity: string) {
  if (!skill?.effects) return null
  const rarityMult = RARITY_SKILL_MULT[rarity] ?? 1.0
  const scaleMult = (1 + (skillLvl - 1) * 0.15) * rarityMult

  const dmgEffects = skill.effects.filter(e => e.damage).map(e => e.damage!.scale)
  const healEffects = skill.effects.filter(e => e.heal).map(e => e.heal!.scale)

  if (dmgEffects.length === 0 && healEffects.length === 0) return null

  const parts: string[] = []
  if (dmgEffects.length > 0) {
    parts.push(`⚔ ${dmgEffects.map(s => Math.round(s * scaleMult * 100) + "%").join(" + ")}`)
  }
  if (healEffects.length > 0) {
    parts.push(`💚 ${healEffects.map(s => Math.round(s * scaleMult * 100) + "%").join(" + ")}`)
  }
  return parts.join("  ")
}
import {
  RARITY_BG_CLASS,
  RARITY_GLOW,
  RARITY_TEXT_CLASS,
  RARITY_ORDER,
  rarityRank,
} from "@/lib/game/data/rarity"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { HeroCard } from "@/components/game/hero-card"
import { HeroSplashHeader, OrnateGoldDivider, SkillShowcaseCard } from "@/components/game/hero-showcase"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieEmptyVignette } from "@/components/game/indie-art"
import { SkillEmblem } from "@/components/game/skill-emblem"
import { ItemArtwork } from "@/components/game/item-artwork"
import { ItemDetailPanel } from "@/components/game/item-detail-panel"
import { cn } from "@/lib/utils"
import {
  Sparkles,
  Trash2,
  Plus,
  ArrowUpCircle,
  Shield as ShieldIcon,
  Sword as SwordIcon,
  Gem as GemIcon,
  Zap,
  X,
  Search,
  Lock,
} from "lucide-react"
import type { EquipSlot, Origin, Rarity } from "@/lib/game/types"
import { useSound } from "@/hooks/use-sound"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

// ── Auto-Sell Compact Strip ──────────────────────────────────────────────────
function AutoSellStrip() {
  const autoSellRarities = useGameSelector(s => s.autoSellRarities)
  const { setAutoSellRarities } = useGameActions()
  const { playSound } = useSound()
  const current = new Set(autoSellRarities as Rarity[])
  const SELLABLE: Rarity[] = ["common", "rare", "epic"]

  const toggle = (rarity: Rarity) => {
    playSound("ui_click")
    const next = new Set(current)
    next.has(rarity) ? next.delete(rarity) : next.add(rarity)
    setAutoSellRarities([...next] as Rarity[])
  }

  const RARITY_STYLE: Record<string, { base: string; active: string; label: string }> = {
    common: { base: "border-[#f2ebd8]/30 text-[#cfc7b8]", active: "bg-[#f2ebd8]/18 border-[#f2ebd8]/70 text-[#f8f1e0]", label: "Thường" },
    rare:   { base: "border-[#7ab6e8]/45 text-[#7ab6e8]", active: "bg-[#7ab6e8]/22 border-[#7ab6e8] text-[#d9ecfb]", label: "Hiếm" },
    epic:   { base: "border-[#e8a87c]/45 text-[#e8a87c]", active: "bg-[#e8a87c]/22 border-[#e8a87c] text-[#f8f1e0]", label: "Sử Thi" },
  }

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#e2b154] mr-0.5">
        <Zap className="size-3.5 text-[#e2b154]" />
        Tự bán:
      </span>
      {SELLABLE.map((rarity) => {
        const active = current.has(rarity)
        const s = RARITY_STYLE[rarity]
        return (
          <button
            key={rarity}
            type="button"
            onClick={() => toggle(rarity)}
            title="Tự động bán ngay khi triệu hồi ra bậc hiếm này"
            className={cn(
              "px-2 py-0.5 rounded-md border text-[11px] font-bold transition-all cursor-pointer",
              active ? s.active : cn("bg-[#141724]/80 opacity-65 hover:opacity-100", s.base),
            )}
          >
            {active ? "✓ " : ""}{s.label}
          </button>
        )
      })}
    </div>
  )
}
// ────────────────────────────────────────────────────────────────────────────

export function HeroesTab() {
  const heroes = useGameSelector(s => s.heroes)
  const inventory = useGameSelector(s => s.inventory)
  const gold = useGameSelector(s => s.gold)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const [selectedUid, setSelectedUid] = useState<string | null>(
    heroes[0]?.uid || null,
  )
  const [sellMode, setSellMode] = useState(false)
  const [sellSelected, setSellSelected] = useState<Set<string>>(new Set())
  const [heroFilter, setHeroFilter] = useState<HeroFilterState>(DEFAULT_HERO_FILTER)
  const [visibleCount, setVisibleCount] = useState(24)

  const progression = useMemo(
    () => ({ clearedStage, accountLevel }),
    [clearedStage, accountLevel],
  )

  const availableOrigins = useMemo(() => {
    const set = new Set<Origin>()
    for (const h of heroes) {
      const tpl = HEROES_BY_ID[h.templateId]
      if (tpl) tpl.origins.forEach(o => set.add(o))
    }
    return ALL_ORIGINS.filter(o => set.has(o))
  }, [heroes])

  const filteredHeroes = useMemo(
    () => filterAndSortHeroes(heroes, heroFilter, inventory, progression),
    [heroes, heroFilter, inventory, progression],
  )

  const selected =
    heroes.find((h) => h.uid === selectedUid) ||
    filteredHeroes[0] ||
    heroes[0] ||
    null

  const toggleSellSelect = (uid: string) => {
    playSound("ui_click")
    setSellSelected(prev => {
      const next = new Set(prev)
      next.has(uid) ? next.delete(uid) : next.add(uid)
      return next
    })
  }

  const confirmSell = () => {
    if (sellSelected.size === 0) return
    playSound("coin")
    dispatch({ type: "SACRIFICE_HERO_MULTI", uids: [...sellSelected] })
    setSellSelected(new Set())
    setSellMode(false)
  }

  const sellPreviewGold = [...sellSelected].reduce((acc, uid) => {
    const h = heroes.find(x => x.uid === uid)
    if (!h) return acc
    const tpl = HEROES_BY_ID[h.templateId]
    if (!tpl) return acc
    const rarityRankMap: Record<string, number> = {common:0,rare:1,epic:2,legendary:3,mythic:4,celestial:5}
    const rr = rarityRankMap[tpl.rarity] ?? 0
    return acc + (rr + 1) * 80 + h.level * 20
  }, 0)

  return (
    <div className="tab-workspace">
      {/* Compact 1-Line Top Command Bar */}
      <RealmBanner
        theme="heroes"
        compact
        title={`Thánh Đường Anh Hùng (${heroes.length}/${MAX_HERO_ROSTER})`}
        icon={<Sparkles className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-2.5">
            <AutoSellStrip />
            <Button
              size="sm"
              variant={sellMode ? "destructive" : "outline"}
              className="h-7 px-2.5 text-xs"
              onClick={() => { playSound("ui_click"); setSellMode(v => !v); setSellSelected(new Set()) }}
            >
              <Trash2 className="size-3.5 mr-1" />
              {sellMode ? "Hủy Bán" : "Bán Nhiều"}
            </Button>
          </div>
        }
      />

      {/* Main 2-Column Landscape Cockpit */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 lg:gap-2.5 flex-1 min-h-0">
        {/* LEFT COLUMN: Hero Roster */}
        <Card className="sm:col-span-5 lg:col-span-4 ornate-border border-[#c79a4b]/35 flex flex-col max-h-full min-h-0 overflow-hidden">
          <CardHeader className="py-1.5 px-2.5 border-b border-[#c79a4b]/20 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="font-fantasy text-xs sm:text-sm text-[#e8cf97]">
                Tướng ({heroes.length}/{MAX_HERO_ROSTER})
              </CardTitle>
              <span className={cn(
                "font-mono text-[10.5px] font-bold tabular-nums",
                heroes.length >= MAX_HERO_ROSTER ? "text-rose-400" : "text-[#e2b154]",
              )}>
                {heroes.length >= MAX_HERO_ROSTER ? "ĐÃ ĐẦY" : `${gold.toLocaleString()}🪙`}
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-2 flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
            {sellMode && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 space-y-1.5 shrink-0">
                <p className="text-[11px] text-red-300">
                  Chọn nhiều tướng để hi sinh nhanh nhận vàng.
                </p>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-yellow-300 flex-1 font-mono">
                    {sellSelected.size > 0
                      ? `${sellSelected.size} tướng · +${sellPreviewGold.toLocaleString()}🪙`
                      : "Chưa chọn"}
                  </span>
                  <Button
                    size="sm"
                    variant="destructive"
                    className="h-6 px-2.5 text-xs"
                    disabled={sellSelected.size === 0}
                    onClick={confirmSell}
                  >
                    Hi sinh ({sellSelected.size})
                  </Button>
                </div>
              </div>
            )}

            <HeroFilterBar
              value={heroFilter}
              onChange={setHeroFilter}
              totalCount={heroes.length}
              matchedCount={filteredHeroes.length}
              compact
              availableOrigins={availableOrigins}
            />

            <div className="flex-1 min-h-0 overflow-y-auto pr-1 grid grid-cols-2 gap-1.5 content-start">
              {filteredHeroes.length === 0 && heroes.length > 0 && (
                <p className="col-span-2 text-center text-xs text-muted-foreground py-6">
                  Không tìm thấy tướng khớp bộ lọc.
                </p>
              )}
              {filteredHeroes.slice(0, visibleCount).map((h) => {
                const isSellSelected = sellSelected.has(h.uid)
                const equipCount = getHeroEquipCount(h)
                const skillPts = h.heroSkillPoints ?? 0
                return (
                  <div
                    key={h.uid}
                    className="relative"
                    style={{ contentVisibility: "auto", containIntrinsicSize: "0 112px" }}
                  >
                    <HeroCard
                      hero={h}
                      compact
                      showStats={false}
                      selected={sellMode ? isSellSelected : h.uid === selected?.uid}
                      onClick={() => {
                        if (sellMode) toggleSellSelect(h.uid)
                        else {
                          playSound("ui_click")
                          setSelectedUid(h.uid)
                        }
                      }}
                    />
                    {!sellMode && (
                      <div className="absolute top-1.5 right-1.5 z-20 flex flex-col items-end gap-0.5 pointer-events-none">
                        <span className={cn(
                          "px-1 py-0.2 rounded text-[10px] font-bold font-mono border leading-tight",
                          equipCount === 3
                            ? "bg-[#12201b]/95 border-[#6ec89a]/55 text-[#6ec89a]"
                            : equipCount > 0
                            ? "bg-[#211c14]/95 border-[#e2b154]/50 text-[#f8de7e]"
                            : "bg-[#121522]/90 border-[#c79a4b]/30 text-[#9f998d]",
                        )}>
                          ⚙{equipCount}/3
                        </span>
                        {skillPts > 0 && (
                          <span className="px-1 py-0.2 rounded text-[10px] font-bold font-mono border leading-tight bg-[#e2b154]/25 border-[#e2b154]/70 text-[#f8de7e]">
                            ⚡{skillPts}
                          </span>
                        )}
                      </div>
                    )}
                    {sellMode && isSellSelected && (
                      <div className="absolute top-1 right-1 bg-[#e05d4e] rounded-full size-4 flex items-center justify-center pointer-events-none">
                        <span className="text-white text-[10px] font-bold">✓</span>
                      </div>
                    )}
                  </div>
                )
              })}
              {filteredHeroes.length > visibleCount && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("ui_click")
                    setVisibleCount((v) => v + 24)
                  }}
                  className="col-span-2 py-1.5 rounded-lg border border-[#c79a4b]/35 bg-[#171b2a] hover:bg-[#1f2438] text-[11px] font-semibold text-[#e8cf97] cursor-pointer"
                >
                  Xem thêm ({filteredHeroes.length - visibleCount} tướng)
                </button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* RIGHT COLUMN: Selected Hero Cockpit */}
        <div className="sm:col-span-7 lg:col-span-8 flex flex-col min-h-0 overflow-y-auto lg:overflow-hidden">
          {!sellMode && selected ? (
            <HeroDetail uid={selected.uid} />
          ) : !sellMode ? (
            <div className="flex-1 flex items-center justify-center">
              <IndieEmptyVignette
                variant="sword"
                title="Thánh Đường Chưa Có Anh Hùng"
                subtitle="Hãy ghé Đền Đài Triệu Hồi để chiêu mộ những chiến binh đầu tiên cho đoàn lữ hành."
              />
            </div>
          ) : (
            <Card className="ornate-border border-rose-400/35 flex-1 flex items-center justify-center">
              <CardContent className="py-12 text-center text-muted-foreground space-y-2">
                <Trash2 className="size-8 mx-auto text-rose-400 opacity-60" />
                <p className="text-sm">Chọn các anh hùng ở danh sách bên trái để hi sinh.</p>
                <p className="text-xs opacity-60">Mỗi tướng đổi được vàng và đá quý theo bậc hiếm.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

function HeroDetail({ uid }: { uid: string }) {
  const heroes = useGameSelector(s => s.heroes)
  const inventory = useGameSelector(s => s.inventory)
  const gold = useGameSelector(s => s.gold)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)
  const _activeEventsH = useGameSelector(s => s.activeEvents ?? [])
  const state = { activeEvents: _activeEventsH } as any
  const { dispatch, equipBest } = useGameActions()
  const { playSound } = useSound()
  const [subTab, setSubTab] = useState<"overview" | "skills">("overview")

  const owned = heroes.find((h) => h.uid === uid)
  if (!owned) return null
  const tpl = HEROES_BY_ID[owned.templateId]
  const progression = { clearedStage, accountLevel }
  const seal = resolveHeroProgressionSeal(owned, tpl.rarity, progression)
  const maxHeroLevel = getHeroMaxLevel(accountLevel, clearedStage)
  const isAtLevelCap = owned.level >= maxHeroLevel
  const stats = computeHeroStats(owned, tpl, inventory, progression)
  const passive = PASSIVES[tpl.passive]
  const xpNeed = xpToNextLevel(owned.level, tpl.rarity)
  const xpPct = Math.min(100, (owned.xp / xpNeed) * 100)
  const skillPts = owned.heroSkillPoints ?? 0

  const trainXp = owned.level > 80 ? 50 : owned.level > 60 ? 75 : owned.level > 30 ? 150 : 200
  const trainCostMult = getTrainCostMultiplier(state)
  const rarityGoldMult = RARITY_TRAIN_GOLD_MULT[tpl.rarity] ?? 1
  const trainOptions: { mult: number; label: string; baseCost: number }[] = [
    { mult: 1,   label: "x1",   baseCost: 100 },
    { mult: 10,  label: "x10",  baseCost: 1000 },
    { mult: 100, label: "x100", baseCost: 10000 },
  ]

  return (
    <Card
      className={cn(
        "ornate-border lg:overflow-hidden p-0 flex flex-col lg:flex-1 lg:min-h-0",
        RARITY_GLOW[tpl.rarity],
      )}
    >
      <HeroSplashHeader
        tpl={tpl}
        level={owned.level}
        compact
        rightSlot={
          <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/35 bg-[#141724]/90 p-1">
            <button
              type="button"
              onClick={() => { playSound("ui_click"); setSubTab("overview") }}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer",
                subTab === "overview"
                  ? "bg-[#e2b154]/20 text-[#e8cf97] border border-[#c79a4b]/50"
                  : "text-[#cfc7b8] hover:text-[#f8f1e0]",
              )}
            >
              Chỉ Số & Trang Bị
            </button>
            <button
              type="button"
              onClick={() => { playSound("ui_click"); setSubTab("skills") }}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5",
                subTab === "skills"
                  ? "bg-[#7ab6e8]/20 text-[#a8d0ee] border border-[#7ab6e8]/50"
                  : "text-[#cfc7b8] hover:text-[#f8f1e0]",
              )}
            >
              <span>Kỹ Năng & Nội Tại</span>
              {skillPts > 0 && (
                <span className="px-1.5 py-0.2 rounded bg-[#e2b154]/25 border border-[#e2b154]/60 text-[#f8de7e] font-mono text-[10px]">
                  ⚡{skillPts}
                </span>
              )}
            </button>
          </div>
        }
      />

      <CardContent className="p-3 sm:p-3.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto space-y-2.5">
        {subTab === "overview" ? (
          <>
            {/* Compact XP + Flavor Row */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
              <div className="md:col-span-6 text-frame-lore px-3 py-2">
                <p className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-[#e2b154]/85 mb-0.5">
                  Tiểu Sử
                </p>
                <p className="text-xs text-[#dfd6c3] italic leading-relaxed">
                  &ldquo;{tpl.flavor}&rdquo;
                </p>
              </div>
              <div className="md:col-span-6">
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#cfc7b8] font-medium">
                    Kinh nghiệm Cấp {owned.level}/{maxHeroLevel}
                    {isAtLevelCap && (
                      <span className="ml-1.5 text-[10px] font-bold text-amber-300">(Chạm trần ải)</span>
                    )}
                  </span>
                  <span className="font-mono text-[#e2b154] tabular-nums font-semibold">
                    {owned.xp.toLocaleString()} / {xpNeed.toLocaleString()} XP
                  </span>
                </div>
                <Progress value={xpPct} className="h-2 bg-[#141724]" />
                {isAtLevelCap && (
                  <p className="text-[10px] text-amber-300/85 mt-1">
                    Vượt thêm ải hoặc tăng cấp tài khoản để mở trần cấp tối đa.
                  </p>
                )}
              </div>
            </div>

            {seal.isSealed && seal.nextTier && seal.nextReq && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                    <Lock className="size-3.5 text-amber-300 shrink-0" />
                    <span>
                      Phong Ấn Huyết Mạch: đang phát huy sức mạnh bậc{" "}
                      <span className={cn("font-fantasy", RARITY_TEXT_CLASS[seal.effectiveRarity])}>
                        {RARITY_LABEL[seal.effectiveRarity]}
                      </span>
                    </span>
                  </div>
                  <span className="text-[10.5px] font-semibold text-amber-300/90">
                    Kế tiếp → {RARITY_LABEL[seal.nextTier]}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] font-mono">
                  {[
                    { label: "Vượt Ải", cur: seal.current.clearedStage, req: seal.nextReq.clearedStage },
                    { label: "Cấp TK", cur: seal.current.accountLevel, req: seal.nextReq.accountLevel },
                    { label: "Cấp Tướng", cur: seal.current.heroLevel, req: seal.nextReq.heroLevel },
                    { label: "Tổng KN", cur: seal.current.skillSum, req: seal.nextReq.skillSum },
                  ].map((m) => {
                    const met = m.cur >= m.req
                    return (
                      <div
                        key={m.label}
                        className={cn(
                          "flex items-center justify-between px-2 py-1 rounded border",
                          met
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                            : "border-amber-400/30 bg-[#121522]/75 text-amber-100/90",
                        )}
                      >
                        <span>{m.label}</span>
                        <span className="font-bold">
                          {m.cur}/{m.req} {met ? "✓" : ""}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* 9 Compact Stat Chips */}
            <div className="grid grid-cols-3 sm:grid-cols-5 xl:grid-cols-9 gap-1.5 text-xs">
              {(
                [
                  ["Máu", stats.hp.toLocaleString(), "text-[#6ec89a]", "border-[#6ec89a]/35 bg-[#6ec89a]/10"],
                  ["Công", stats.atk, "text-[#e8a87c]", "border-[#e8a87c]/35 bg-[#e8a87c]/10"],
                  ["Phép", stats.mag, "text-[#7ab6e8]", "border-[#7ab6e8]/35 bg-[#7ab6e8]/10"],
                  ["Giáp", stats.def, "text-[#6ec89a]", "border-[#6ec89a]/35 bg-[#6ec89a]/10"],
                  ["Kháng", stats.res, "text-[#7ab6e8]", "border-[#7ab6e8]/35 bg-[#7ab6e8]/10"],
                  ["Tốc", stats.spd, "text-[#f2ebd8]", "border-[#f2ebd8]/25 bg-[#f2ebd8]/8"],
                  ["Chí mạng", `${stats.crit}%`, "text-[#e2b154]", "border-[#e2b154]/35 bg-[#e2b154]/10"],
                  ["ST CM", `${stats.critDmg}%`, "text-[#e2b154]", "border-[#e2b154]/35 bg-[#e2b154]/10"],
                  ["Hút máu", `${stats.lifesteal}%`, "text-[#e05d4e]", "border-[#e05d4e]/35 bg-[#e05d4e]/10"],
                ] as const
              ).map(([k, v, cls, boxCls]) => (
                <div
                  key={k}
                  className={cn("flex flex-col items-center justify-center rounded-lg border px-2 py-1.5", boxCls)}
                >
                  <span className="text-[10px] font-semibold text-[#cfc7b8]">{k}</span>
                  <span className={cn("font-mono font-extrabold tabular-nums text-xs mt-0.5", cls)}>{v}</span>
                </div>
              ))}
            </div>

            {/* Action & Training Bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap rounded-xl border border-[#c79a4b]/25 bg-[#151824]/80 px-3 py-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Button size="sm" className="btn-cyan h-7 text-xs" onClick={() => { playSound("item_equip"); equipBest(uid) }}>
                  <ArrowUpCircle className="size-3.5 mr-1" />
                  Trang bị tốt nhất
                </Button>
                {trainOptions.map(({ mult, label, baseCost }) => {
                  const cost = Math.round(baseCost * trainCostMult * rarityGoldMult)
                  const discounted = trainCostMult < 1
                  return (
                    <Button
                      key={mult}
                      size="sm"
                      variant="outline"
                      onClick={() => { playSound("levelup"); dispatch({ type: "TRAIN_HERO", uid, mult }) }}
                      disabled={gold < cost || isAtLevelCap}
                      title={
                        isAtLevelCap
                          ? `Đã đạt trần cấp ${maxHeroLevel} ở ải hiện tại — hãy vượt thêm ải!`
                          : `-${cost.toLocaleString()} vàng (hệ số phẩm chất ×${rarityGoldMult}), +${(trainXp * mult).toLocaleString()} Kinh nghiệm${discounted ? " (Ngày Huấn Luyện -50%!)" : ""}`
                      }
                      className={cn(
                        "h-7 px-2.5 text-xs border-[#e2b154]/45 bg-[#e2b154]/10 hover:bg-[#e2b154]/20 text-[#f8de7e]",
                        discounted && "border-[#6ec89a]/60 bg-[#6ec89a]/15 text-[#6ec89a]",
                      )}
                    >
                      <Plus className="size-3.5 mr-0.5" />
                      {label}
                      <span className={cn("ml-1 text-[10px]", discounted ? "text-[#6ec89a]" : "text-[#e2b154]/85")}>
                        -{cost >= 1000 ? `${(cost / 1000).toFixed(cost % 1000 === 0 ? 0 : 1)}k` : cost}🪙{discounted ? " ✨" : ""}
                      </span>
                    </Button>
                  )
                })}
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" className="btn-crimson h-7 text-xs" onClick={() => playSound("ui_click")}>
                    <Trash2 className="size-3.5 mr-1" />
                    Hi sinh
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle className="font-fantasy">
                      Hi sinh {tpl.name}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      Anh hùng sẽ biến mất vĩnh viễn — đổi lại bạn nhận được vàng và đá quý theo độ hiếm.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => playSound("ui_click")}>Hủy</AlertDialogCancel>
                    <AlertDialogAction onClick={() => { playSound("coin"); dispatch({ type: "SACRIFICE_HERO", uid }) }}>
                      Hi sinh
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>

            {/* 3 Equipment Slots Side-by-Side */}
            <div className="grid sm:grid-cols-3 gap-2.5">
              {(["weapon", "armor", "trinket"] as EquipSlot[]).map((slot) => (
                <EquipSlotPicker key={slot} heroUid={uid} slot={slot} />
              ))}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {/* Passive & Order Innate */}
            {(passive || tpl.orderInnate) && (
              <div className={cn("grid gap-2.5", passive && tpl.orderInnate ? "sm:grid-cols-2" : "grid-cols-1")}>
                {passive && (
                  <SkillShowcaseCard
                    tag="NỘI TẠI"
                    tagVariant="passive"
                    name={passive.name}
                    description={passive.description}
                    isPassive
                  />
                )}

                {tpl.orderInnate && (() => {
                  const oi = tpl.orderInnate!
                  const ek = (oi.effect as any).kind as string
                  const mechLabel =
                    ek === "reduceCooldown" ? "Giảm Hồi Chiêu" :
                    ek === "shareEnergy"    ? "Truyền Năng Lượng" :
                    ek === "hpToEnergy"     ? "Đổi Máu → NL" :
                    ek === "regenOnRow"     ? "Hồi Máu Theo Hàng" :
                    ek === "tauntSelf"      ? "Khiêu Chiến" :
                    ek === "resetSkill"     ? "Làm Mới Chiêu" :
                    ek === "stackRegen"     ? "Hồi Máu × Đội" :
                    ek === "echoEnergy"     ? "Tích Lũy NL" :
                    ek === "transferShield" ? "Chuyển Khiên" :
                    ek === "multi"          ? "Đa Hiệu Ứng" : "Đặc Biệt"
                  return (
                    <SkillShowcaseCard
                      tag={mechLabel}
                      tagVariant="innate"
                      name={oi.name}
                      description={oi.description}
                      skill={{ effects: [{ buff: { stat: "atk", pct: 10, duration: 2 } }] } as any}
                    />
                  )
                })()}
              </div>
            )}

            <OrnateGoldDivider className="my-1" />

            <SkillLoadoutEditor uid={uid} owned={owned} tpl={tpl} effectiveRarity={seal.effectiveRarity} />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ============================================================
// Item Detail Card — rich stat + passive display
// ============================================================

function ItemDetailCard({
  item,
  innate,
  rolledStats,
  rolledStatMult,
  rolledPrice,
  compact = false,
}: {
  item: import("@/lib/game/types").ItemTemplate
  innate?: import("@/lib/game/types").ItemInnate
  rolledStats?: Partial<import("@/lib/game/types").Stats>
  rolledStatMult?: Partial<Record<import("@/lib/game/types").StatKey, number>>
  rolledPrice?: number
  compact?: boolean
}) {
  return (
    <ItemDetailPanel
      item={item}
      innate={innate}
      rolledStats={rolledStats}
      rolledStatMult={rolledStatMult}
      rolledPrice={rolledPrice}
      compact={compact}
      showPriceFooter={!compact}
    />
  )
}
function EquipSlotPicker({
  heroUid,
  slot,
}: {
  heroUid: string
  slot: EquipSlot
}) {
  const heroes = useGameSelector(s => s.heroes)
  const inventory = useGameSelector(s => s.inventory)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [sortBy, setSortBy] = useState<"best" | "rarity" | "name">("best")
  const [onlyUpgrades, setOnlyUpgrades] = useState(false)
  const [searchText, setSearchText] = useState("")

  const progression = useMemo(
    () => ({ clearedStage, accountLevel }),
    [clearedStage, accountLevel],
  )

  const owned = heroes.find((h) => h.uid === heroUid)
  const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
  const equippedId = owned?.equipment[slot]
  const equipped = equippedId ? ITEMS_BY_ID[equippedId] : null
  const equippedInvUid = owned?.equipmentInvUid?.[slot]
  const equippedInvEntry = equippedInvUid
    ? inventory.find(i => i.uid === equippedInvUid)
    : equippedId ? inventory.find(i => i.itemId === equippedId && (i.innate || i.rolledStats || i.rolledStatMult)) : null

  // Collect inventory uids already equipped by OTHER heroes
  const usedInvUids = new Set(
    heroes
      .filter((h) => h.uid !== heroUid)
      .flatMap((h) => Object.values(h.equipmentInvUid ?? {}))
      .filter(Boolean)
  )
  const usedLegacyItemIds = new Set(
    heroes
      .filter((h) => h.uid !== heroUid)
      .flatMap((h) =>
        (["weapon", "armor", "trinket"] as const)
          .map((s) => (!h.equipmentInvUid?.[s] ? h.equipment?.[s] : undefined))
          .filter(Boolean),
      )
  )

  const currentScore = useMemo(() => {
    if (!owned || !tpl || !equippedId) return -1
    return scoreItemForHero(owned, tpl, inventory, slot, equippedId, equippedInvUid, progression)
  }, [owned, tpl, inventory, slot, equippedId, equippedInvUid, progression])

  const candidates = useMemo(() => {
    if (!owned || !tpl) return []
    return inventory
      .map((i) => ({ inv: i, item: ITEMS_BY_ID[i.itemId] }))
      .filter((x) => {
        if (!x.item || x.item.kind !== "equip" || x.item.slot !== slot) return false
        if (usedInvUids.has(x.inv.uid)) return false
        if (!x.inv.innate && !x.inv.rolledStats && !x.inv.rolledStatMult && usedLegacyItemIds.has(x.item.id)) return false
        if (equippedInvUid && x.inv.uid === equippedInvUid) return false
        return true
      })
      .map(({ inv, item }) => {
        const score = scoreItemForHero(owned, tpl, inventory, slot, item.id, inv.uid, progression)
        const diffs = computeSlotStatDiff(owned, tpl, inventory, slot, item.id, inv.uid, progression)
        const isUpgrade = !equippedId || score > currentScore + 2
        return { inv, item, score, diffs, isUpgrade }
      })
      .sort((a, b) => b.score - a.score)
  }, [owned, tpl, inventory, slot, usedInvUids, usedLegacyItemIds, equippedInvUid, equippedId, currentScore, progression])

  const upgradeCount = useMemo(
    () => candidates.filter((c) => c.isUpgrade).length,
    [candidates],
  )

  const visibleCandidates = useMemo(() => {
    const q = searchText.trim().toLowerCase()
    const list = candidates.filter((c) => {
      if (onlyUpgrades && !c.isUpgrade) return false
      if (q && !c.item.name.toLowerCase().includes(q) && !c.item.description.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
    if (sortBy === "rarity") {
      return [...list].sort((a, b) => rarityRank(b.item.rarity) - rarityRank(a.item.rarity) || b.score - a.score)
    }
    if (sortBy === "name") {
      return [...list].sort((a, b) => a.item.name.localeCompare(b.item.name, "vi"))
    }
    return list
  }, [candidates, onlyUpgrades, searchText, sortBy])

  const SLOT_ICON =
    slot === "weapon"
      ? SwordIcon
      : slot === "armor"
      ? ShieldIcon
      : GemIcon
  const SLOT_LABEL =
    slot === "weapon"
      ? "Vũ Khí"
      : slot === "armor"
      ? "Giáp"
      : "Trang Sức"

  return (
    <div className="indie-parchment-panel rounded-xl border border-[#c79a4b]/30 p-2.5 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 border-b border-[#c79a4b]/18 pb-1.5">
          <div className="flex items-center gap-1.5">
            <SLOT_ICON className="size-4 text-[#e2b154]" />
            <span className="font-sans font-bold text-xs uppercase tracking-wider text-[#e8cf97]">
              {SLOT_LABEL}
            </span>
          </div>
          {upgradeCount > 0 && (
            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#6ec89a]/15 text-[#6ec89a] border border-[#6ec89a]/40">
              ↑ {upgradeCount} tốt hơn
            </span>
          )}
        </div>

        {equipped ? (
          <div
            className={cn(
              "item-card-frame mt-2 rounded-xl border-2 p-2.5 space-y-2",
              RARITY_BG_CLASS[equipped.rarity],
            )}
          >
            <div className="flex items-start gap-2">
              <ItemArtwork item={equipped} size="md" />
              <div className="flex-1 min-w-0">
                <p className={cn("font-fantasy text-sm font-bold leading-tight", RARITY_TEXT_CLASS[equipped.rarity])}>
                  {equipped.name}
                </p>
                <p className={cn("text-[10px] font-sans font-bold uppercase tracking-wider mt-0.5", RARITY_TEXT_CLASS[equipped.rarity])}>
                  {RARITY_LABEL[equipped.rarity] ?? equipped.rarity}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-[10px] shrink-0 text-[#cfc7b8] hover:text-[#f8f1e0]"
                onClick={() => { playSound("ui_click"); dispatch({ type: "EQUIP_ITEM", heroUid, slot, itemId: null }) }}
              >
                Tháo
              </Button>
            </div>
            <ItemDetailCard
              item={equipped}
              innate={equippedInvEntry?.innate}
              rolledStats={equippedInvEntry?.rolledStats}
              rolledStatMult={equippedInvEntry?.rolledStatMult}
              rolledPrice={equippedInvEntry?.rolledPrice}
            />
          </div>
        ) : (
          <div className="text-frame-prose mt-2 border-dashed px-2.5 py-2.5 flex items-center gap-2.5 opacity-85">
            <div className="size-10 rounded-lg border border-[#c79a4b]/25 bg-[#111420] flex items-center justify-center shrink-0">
              <SLOT_ICON className="size-4 text-[#b9b4aa]" />
            </div>
            <div>
              <p className="text-[10px] font-medium text-[#d7cfc0]">Chưa trang bị</p>
              <p className="text-[10px] text-[#9f998d]">
                {candidates.length > 0 ? `${candidates.length} món phù hợp trong túi` : "Chưa có món nào trong túi"}
              </p>
            </div>
          </div>
        )}
      </div>

      {candidates.length > 0 && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => { playSound("ui_click"); setPickerOpen(true) }}
          className={cn(
            "mt-2.5 w-full h-7.5 text-[11px] font-sans font-bold border-[#c79a4b]/45 bg-[#171b2a] text-[#f4ecd8] hover:border-[#e2b154] hover:bg-[#1f2438]",
            upgradeCount > 0 && "border-[#6ec89a]/55 bg-[#6ec89a]/12 text-[#96e0b7] hover:bg-[#6ec89a]/20",
          )}
        >
          {equipped ? `Đổi ${SLOT_LABEL} (${candidates.length})` : `Chọn ${SLOT_LABEL} (${candidates.length})`}
        </Button>
      )}

      {pickerOpen && tpl && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] rounded-2xl border-2 border-[#c79a4b]/60 bg-[#121522] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#c79a4b]/25 bg-[#171b2c] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-fantasy font-bold text-sm sm:text-base text-[#f8de7e] truncate">
                  Chọn {SLOT_LABEL} cho {tpl.name}
                </h3>
                <p className="text-[11px] text-[#cfc7b8]">
                  So sánh trực tiếp chênh lệch chỉ số khi thay so với ô hiện tại
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="size-8 p-0 text-[#cfc7b8] hover:text-white shrink-0"
                onClick={() => setPickerOpen(false)}
                aria-label="Đóng"
              >
                <X className="size-4" />
              </Button>
            </div>

            {equipped && (
              <div className="px-4 py-2.5 border-b border-[#c79a4b]/15 bg-[#141827] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ItemArtwork item={equipped} size="sm" />
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-[#9f998d]">Đang mặc</p>
                    <p className={cn("font-fantasy font-bold text-xs truncate", RARITY_TEXT_CLASS[equipped.rarity])}>
                      {equipped.name}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-[11px] border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 shrink-0"
                  onClick={() => {
                    playSound("ui_click")
                    dispatch({ type: "EQUIP_ITEM", heroUid, slot, itemId: null })
                    setPickerOpen(false)
                  }}
                >
                  Tháo món này
                </Button>
              </div>
            )}

            <div className="px-4 py-2 border-b border-[#c79a4b]/15 bg-[#131724] flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[150px]">
                <Search className="size-3.5 text-[#9f998d] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tìm tên trang bị..."
                  className="w-full h-7.5 pl-8 pr-2.5 rounded-lg border border-[#c79a4b]/30 bg-[#0e111b] text-xs text-[#f4ecd8] placeholder:text-[#7e786c] focus:outline-none focus:border-[#e2b154]"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => {
                  playSound("ui_click")
                  setSortBy(e.target.value as "best" | "rarity" | "name")
                }}
                className="h-7.5 rounded-lg border border-[#c79a4b]/30 bg-[#0e111b] px-2 text-xs text-[#e8cf97]"
              >
                <option value="best">Xếp: Phù hợp nhất</option>
                <option value="rarity">Xếp: Độ hiếm</option>
                <option value="name">Xếp: Tên A–Z</option>
              </select>
              {equipped && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("ui_click")
                    setOnlyUpgrades((v) => !v)
                  }}
                  className={cn(
                    "h-7.5 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer",
                    onlyUpgrades
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-[#c79a4b]/30 bg-[#0e111b] text-[#cfc7b8]",
                  )}
                >
                  Chỉ hiện đồ tốt hơn
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
              {visibleCandidates.length === 0 ? (
                <p className="text-center text-xs text-[#9f998d] py-8">
                  Không có món trang bị nào khớp bộ lọc hiện tại.
                </p>
              ) : (
                visibleCandidates.map(({ inv, item, diffs, isUpgrade }) => (
                  <div
                    key={inv.uid}
                    className={cn(
                      "item-card-frame rounded-xl border p-3 space-y-2",
                      RARITY_BG_CLASS[item.rarity],
                      isUpgrade && "ring-1 ring-emerald-400/50",
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <ItemArtwork item={item} size="sm" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className={cn("font-fantasy font-bold text-sm leading-tight", RARITY_TEXT_CLASS[item.rarity])}>
                            {item.name}
                          </p>
                          <span className={cn("text-[10px] font-sans font-semibold uppercase tracking-wider", RARITY_TEXT_CLASS[item.rarity])}>
                            {RARITY_LABEL[item.rarity] ?? item.rarity}
                          </span>
                          {isUpgrade && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#6ec89a]/15 text-[#6ec89a] border border-[#6ec89a]/40">
                              Gợi ý tốt hơn
                            </span>
                          )}
                        </div>

                        {diffs.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {diffs.map((d) => (
                              <span
                                key={d.key}
                                className={cn(
                                  "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border tabular-nums",
                                  d.delta > 0
                                    ? "bg-[#6ec89a]/15 text-[#6ec89a] border-[#6ec89a]/35"
                                    : "bg-[#e05d4e]/15 text-[#e05d4e] border-[#e05d4e]/35",
                                )}
                              >
                                {d.delta > 0 ? "+" : ""}
                                {d.delta.toLocaleString()}
                                {d.isPct ? "%" : ""} {d.label}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <Button
                        size="sm"
                        className={cn("h-7 px-3 text-xs shrink-0", isUpgrade ? "btn-emerald" : "btn-gold")}
                        onClick={() => {
                          playSound("item_equip")
                          dispatch({
                            type: "EQUIP_ITEM",
                            heroUid,
                            slot,
                            itemId: item.id,
                            invUid: inv.uid,
                          })
                          setPickerOpen(false)
                        }}
                      >
                        Trang Bị
                      </Button>
                    </div>
                    <ItemDetailCard
                      item={item}
                      innate={inv.innate}
                      rolledStats={inv.rolledStats}
                      rolledStatMult={inv.rolledStatMult}
                      rolledPrice={inv.rolledPrice}
                      compact
                    />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// Skill Loadout Editor
// ============================================================

function SkillLoadoutEditor({
  uid,
  owned,
  tpl,
  effectiveRarity,
}: {
  uid: string
  owned: import("@/lib/game/types").OwnedHero
  tpl: import("@/lib/game/types").HeroTemplate
  effectiveRarity?: Rarity
}) {
  const battlesWon = useGameSelector(s => s.battlesWon)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const [swapSlot, setSwapSlot] = useState<0 | 1 | 2 | null>(null)

  const loadout: [string, string, string] = owned.equippedSkillIds ?? [...tpl.skills] as [string, string, string]

  const allUnlocked = owned.unlockedSkills ?? []
  const bonusUnlocked = (tpl.bonusSkills ?? []).filter(bs =>
    allUnlocked.includes(bs.skillId) ||
    checkSkillUnlockCondition(bs.unlockCondition, owned, battlesWon)
  ).map(bs => bs.skillId)

  const ultimateSkillIds = [...tpl.skills, ...bonusUnlocked].filter(sid => SKILLS[sid]?.ultimate)
  const regularSkillIds = [...tpl.skills, ...bonusUnlocked].filter(sid => !SKILLS[sid]?.ultimate)
  const lockedBonusSkills = (tpl.bonusSkills ?? []).filter(bs => !bonusUnlocked.includes(bs.skillId))

  function getAvailableForSlot(slot: 0 | 1 | 2): string[] {
    if (slot === 2) return ultimateSkillIds
    const others = [loadout[0], loadout[1], loadout[2]].filter((_, i) => i !== slot)
    return regularSkillIds.filter(sid => !others.includes(sid))
  }

  return (
    <div className="space-y-4">
      <div>
        {/* Hero Skill Points Display */}
        <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 mb-3">
          <div className="flex items-center gap-1.5">
            <span className="text-amber-400 text-sm">⚡</span>
            <span className="text-[11px] font-bold text-amber-300">Điểm Kỹ Năng</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-bold text-amber-400">{owned.heroSkillPoints ?? 0}</span>
            <span className="text-[10px] text-muted-foreground">/ Tổng: {Math.floor(owned.level / 5)}</span>
          </div>
          <div className="text-[10px] text-muted-foreground">Chiêu 1, 2: 1đ · Chiêu cuối: 2đ</div>
        </div>
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
          Bộ Kỹ Năng Chiến Đấu (3 chiêu)
        </p>
        <div className="grid sm:grid-cols-3 gap-2">
          {([0, 1, 2] as const).map(i => {
            const sid = loadout[i]
            const isBonus = !tpl.skills.includes(sid as any)
            const lvl = isBonus ? ((owned.bonusSkillLevels ?? {})[sid] ?? 1) : owned.skillLevels[i]
            const evoId = SKILL_EVOLUTION_MAP[sid]
            const isEvolved = lvl >= 5 && !!evoId
            const displaySid = isEvolved ? evoId : sid
            const skill = SKILLS[displaySid]
            const reqs = SKILL_LEVEL_REQUIREMENTS[i] || [1, 5, 10, 20, 35]
            const nextReq = lvl < 5 ? reqs[lvl] : null
            const skillPointCost = i === 2 ? 2 : 1
            const availableSkillPts = owned.heroSkillPoints ?? 0
            const canUpgrade = lvl < 5 && owned.level >= (nextReq ?? 999) && availableSkillPts >= skillPointCost
            const isSwapping = swapSlot === i
            const available = getAvailableForSlot(i)

            return (
              <div
                key={i}
                className={cn(
                  "rounded-xl border p-3.5 bg-[#151824]/95 transition-all flex flex-col justify-between",
                  isSwapping ? "border-[#e2b154] ring-2 ring-[#e2b154]/30" :
                  i === 2 ? "border-[#e2b154]/55 bg-gradient-to-br from-[#2a212e]/95 via-[#1c1b29]/95 to-[#141724]" :
                  isEvolved ? "border-[#e05d4e]/55 bg-[#2d141c]/35" :
                  isBonus ? "border-[#7ab6e8]/50 bg-[#141c2c]/60" :
                  "border-[#c79a4b]/25",
                )}
              >
                <div>
                  <div className="flex items-start gap-2.5 mb-2">
                    <SkillEmblem skill={skill} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
                        <span className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider font-bold border leading-none",
                          i === 2
                            ? "bg-[#e2b154] text-slate-950 border-[#f8de7e] font-black"
                            : "bg-[#7ab6e8]/20 text-[#9fd0f5] border-[#7ab6e8]/45",
                        )}>
                          {i === 2 ? "CHIÊU CUỐI" : `CHIÊU ${i + 1}`}
                        </span>
                        {isBonus && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#7ab6e8]/20 text-[#9fd0f5] font-bold">Mở Thêm</span>
                        )}
                        {isEvolved && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#e05d4e]/20 text-[#f29f95] font-bold">Tiến Hóa</span>
                        )}
                      </div>
                      <h4 className={cn(
                        "font-bold text-sm leading-tight text-slate-100",
                        i === 2 && "text-[#f8de7e]",
                      )}>
                        {skill?.name ?? sid}
                      </h4>
                    </div>
                  </div>
                  <div className={cn(i === 2 ? "text-frame-lore" : "text-frame-prose", "px-2.5 py-2 mb-2")}>
                    <p className="text-[11px] text-[#dfd6c3] leading-relaxed">
                      {skill?.description}
                    </p>
                  </div>
                </div>
                <div>
                {/* Scale info theo cấp kỹ năng */}
                {skill && (() => {
                  const activeRarity = effectiveRarity ?? HEROES_BY_ID[owned.templateId]?.rarity ?? "common"
                  const curScale = getSkillScaleInfo(skill as any, lvl, activeRarity)
                  const nxtScale = lvl < 5 ? getSkillScaleInfo(skill as any, lvl + 1, activeRarity) : null
                  if (!curScale) return null
                  return (
                    <div className="rounded border border-primary/20 bg-primary/5 px-2 py-1 mb-2 space-y-0.5">
                      <div className="text-[10px] font-bold text-primary/80">
                        Cấp {lvl}: {curScale}
                      </div>
                      {nxtScale && (
                        <div className="text-[10px] text-[#e2b154]/85">
                          Cấp {lvl + 1}: {nxtScale} <span className="text-muted-foreground">(+15% hiệu lực)</span>
                        </div>
                      )}
                    </div>
                  )
                })()}
                <div className="text-[10px] text-muted-foreground mb-2">
                  Hồi chiêu: {skill?.cooldown ?? "?"} lượt · Cấp {lvl}/5
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  {lvl < 5 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-[10px]"
                      disabled={!canUpgrade}
                      title={
                        nextReq && owned.level < nextReq
                          ? `Cần Tướng Cấp ${nextReq}`
                          : availableSkillPts < skillPointCost
                          ? `Không đủ điểm kỹ năng (cần ${skillPointCost}đ)`
                          : `Nâng cấp (tốn ${skillPointCost} điểm kỹ năng)`
                      }
                      onClick={() => { playSound("levelup"); dispatch({ type: "ADD_SKILL_POINT_HERO", uid, index: i }) }}
                    >
                      <Plus className="size-3" />
                      {nextReq && owned.level < nextReq ? `Cấp ${nextReq}` : availableSkillPts < skillPointCost ? `${skillPointCost}đ❌` : `+1 (${skillPointCost}đ)`}
                    </Button>
                  )}
                  {available.length > 1 && (
                    <Button
                      size="sm"
                      variant={isSwapping ? "default" : "outline"}
                      className="h-6 px-2 text-[10px]"
                      onClick={() => { playSound("ui_click"); setSwapSlot(isSwapping ? null : i) }}
                    >
                      ⇄ Đổi
                    </Button>
                  )}
                  {lvl >= 5 && !isEvolved && evoId && (
                    <span className="text-[10px] text-[#e8a87c] font-semibold">⚡→{SKILLS[evoId]?.name}</span>
                  )}
                  {lvl >= 5 && !evoId && (
                    <span className="text-[10px] text-[#e2b154] font-semibold">✦ TỐI ĐA</span>
                  )}
                </div>

                {isSwapping && (
                  <div className="mt-2 space-y-1.5 border-t border-border pt-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Chọn kỹ năng thay thế:</p>
                    {available.map(altSid => {
                      const altSkill = SKILLS[altSid]
                      if (!altSkill) return null
                      const isCurrent = altSid === sid
                      return (
                        <button
                          key={altSid}
                          type="button"
                          className={cn(
                            "w-full text-left rounded-lg border p-2 text-[10px] transition-colors flex items-start gap-2 cursor-pointer",
                            isCurrent
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-border hover:border-primary/60 bg-background/60",
                          )}
                          onClick={() => {
                            if (!isCurrent) {
                              playSound("item_equip")
                              dispatch({ type: "EQUIP_HERO_SKILL", uid, slot: i, skillId: altSid })
                            } else {
                              playSound("ui_click")
                            }
                            setSwapSlot(null)
                          }}
                        >
                          <SkillEmblem skill={altSkill} size="sm" className="size-8!" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="font-sans font-bold text-[11px]">{altSkill.name}</span>
                              {isCurrent && <span className="text-[10px] opacity-75">(đang dùng)</span>}
                            </div>
                            <div className="text-frame-prose px-2 py-1 mt-1">
                              <span className="block text-[#cfc7b8] text-[10px] leading-snug line-clamp-2">{altSkill.description}</span>
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {lockedBonusSkills.length > 0 && (
        <div>
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground mb-2">
            🔒 Kỹ Năng Chưa Mở Khóa
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            {lockedBonusSkills.map(bs => {
              const skill = SKILLS[bs.skillId]
              if (!skill) return null
              return (
                <div key={bs.skillId} className="rounded-lg border border-dashed border-muted-foreground/40 p-2.5 bg-muted/10 opacity-75 flex items-start gap-2.5">
                  <SkillEmblem skill={skill} size="sm" className="opacity-70 grayscale-[35%]" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 mb-0.5">
                      <span className="text-[10px]">🔒</span>
                      <span className="font-sans font-bold text-[11px] text-muted-foreground truncate">{skill.name}</span>
                    </div>
                    <div className="text-frame-prose px-2 py-1.5 my-1">
                      <p className="text-[10px] text-[#cfc7b8] leading-snug line-clamp-2">{skill.description}</p>
                    </div>
                    <p className="text-[10px] text-primary/75 uppercase tracking-wider">
                      Điều kiện: {getUnlockConditionText(bs.unlockCondition)}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
