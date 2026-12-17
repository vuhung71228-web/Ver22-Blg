"use client"

import { useMemo, useState } from "react"
import { computeHeroStats, useGameActions, useGameSelector } from "@/lib/game/state/store"
import { HEROES, HEROES_BY_ID } from "@/lib/game/data/heroes"
import { computeSynergies, ROLE_LABEL, SYNERGY_BY_TRAIT, TRAIT_LABEL } from "@/lib/game/data/factions"
import { RARITY_LABEL, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { DEFAULT_TRAINING_CONFIG, TRAINING_MAX_LEVEL, TRAINING_MIN_LEVEL } from "@/lib/game/training"
import {
  DEFAULT_HERO_FILTER,
  filterAndSortHeroes,
  getHeroEquipCount,
  type HeroFilterState,
} from "@/lib/game/hero-filter"
import { HeroCard } from "@/components/game/hero-card"
import { HeroFilterBar } from "@/components/game/hero-filter-bar"
import { RealmBanner } from "@/components/game/realm-banner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import type { BattleRow, Origin, OwnedHero, Trait, TrainingRoomConfig } from "@/lib/game/types"
import {
  ArrowLeftRight,
  Bot,
  Check,
  Crosshair,
  Infinity as InfinityIcon,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Wand2,
  X,
} from "lucide-react"

function fmtCompactHp(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(v % 1_000 === 0 ? 0 : 1)}K`
  return `${v}`
}

export function TrainingTab() {
  const { startTrainingCombat } = useGameActions()
  const { playSound } = useSound()

  const heroes = useGameSelector(s => s.heroes)
  const mainTeam = useGameSelector(s => s.team)
  const mainTeamRows = useGameSelector(s => s.teamRows)
  const inventory = useGameSelector(s => s.inventory)
  const playerStats = useGameSelector(s => s.playerStats)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)

  const [trainingTeam, setTrainingTeam] = useState<(string | null)[]>(() => [...mainTeam])
  const [trainingRows, setTrainingRows] = useState<BattleRow[]>(() => [...mainTeamRows])
  const [pickerSlot, setPickerSlot] = useState<number | null>(null)
  const [swapSource, setSwapSource] = useState<number | null>(null)
  const [dragSource, setDragSource] = useState<number | null>(null)
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null)
  const [heroFilter, setHeroFilter] = useState<HeroFilterState>(DEFAULT_HERO_FILTER)

  const [config, setConfig] = useState<TrainingRoomConfig>(() => ({
    dummy: { ...DEFAULT_TRAINING_CONFIG.dummy },
    bot: { ...DEFAULT_TRAINING_CONFIG.bot },
    noCooldown: false,
    teamLevelOverride: null,
    slotLevels: {},
  }))
  const [levelInput, setLevelInput] = useState("100")
  const [spawnInitialBot, setSpawnInitialBot] = useState(true)
  const [botSearch, setBotSearch] = useState("")

  const teamHeroes = useMemo(
    () => trainingTeam.map(id => (id ? heroes.find(h => h.uid === id) ?? null : null)),
    [trainingTeam, heroes],
  )
  const activeHeroes = useMemo(
    () => teamHeroes.filter((h): h is OwnedHero => !!h),
    [teamHeroes],
  )

  const hasTeam = activeHeroes.length > 0
  const hasFront = useMemo(
    () => trainingTeam.some((id, i) => id && trainingRows[i] === "front"),
    [trainingTeam, trainingRows],
  )

  const availableOrigins = useMemo(() => {
    const set = new Set<Origin>()
    for (const h of heroes) {
      const tpl = HEROES_BY_ID[h.templateId]
      if (tpl) tpl.origins.forEach(o => set.add(o))
    }
    return Array.from(set)
  }, [heroes])

  const filteredHeroes = useMemo(
    () => filterAndSortHeroes(heroes, heroFilter),
    [heroes, heroFilter],
  )

  const filteredBotTemplates = useMemo(() => {
    const q = botSearch.trim().toLowerCase()
    if (!q) return HEROES
    return HEROES.filter(h =>
      h.name.toLowerCase().includes(q) ||
      (ROLE_LABEL[h.role] ?? h.role).toLowerCase().includes(q) ||
      (RARITY_LABEL[h.rarity] ?? h.rarity).toLowerCase().includes(q),
    )
  }, [botSearch])

  const synergies = useMemo(() => {
    const tpls = activeHeroes.map(h => HEROES_BY_ID[h.templateId]).filter(Boolean)
    return computeSynergies(tpls)
  }, [activeHeroes])

  // Live preview of auto-calibrated Bot strength matching selected squad
  const botPreview = useMemo(() => {
    const count = Math.max(1, Math.min(6, activeHeroes.length || 1))
    if (activeHeroes.length === 0) {
      return { botCount: 1, totalHp: 2000, avgDef: 60, avgRes: 60, avgSpd: 105 }
    }
    const lvlOverride = config.teamLevelOverride ?? null
    const prog = lvlOverride !== null ? undefined : { clearedStage, accountLevel }
    let totalHp = 0
    let totalDef = 0
    let totalRes = 0
    let totalSpd = 0
    for (const h of activeHeroes) {
      const tpl = HEROES_BY_ID[h.templateId]
      if (!tpl) continue
      const sample = lvlOverride !== null ? { ...h, level: lvlOverride } : h
      const s = computeHeroStats(sample, tpl, inventory, prog)
      totalHp += s.hp + (playerStats.hpBonus ?? 0)
      totalDef += s.def + (playerStats.defenseBonus ?? 0)
      totalRes += s.res
      totalSpd += s.spd + (playerStats.speedBonus ?? 0)
    }
    const n = activeHeroes.length
    return {
      botCount: count,
      totalHp,
      avgDef: Math.round(totalDef / n),
      avgRes: Math.round(totalRes / n),
      avgSpd: Math.round(totalSpd / n),
    }
  }, [activeHeroes, inventory, playerStats, clearedStage, accountLevel, config.teamLevelOverride])

  const backSlots = [0, 1, 2, 3, 4, 5].filter(i => trainingRows[i] === "back")
  const frontSlots = [0, 1, 2, 3, 4, 5].filter(i => trainingRows[i] === "front")

  const setSlot = (slot: number, uid: string | null) => {
    setTrainingTeam(prev => {
      const next = [...prev]
      if (uid) {
        for (let i = 0; i < next.length; i++) {
          if (i !== slot && next[i] === uid) next[i] = null
        }
      }
      next[slot] = uid
      return next
    })
    if (uid) {
      const owned = heroes.find(h => h.uid === uid)
      const tpl = owned ? HEROES_BY_ID[owned.templateId] : undefined
      if (tpl?.range === "melee") {
        setTrainingRows(prev => {
          const next = [...prev]
          next[slot] = "front"
          return next
        })
      }
    }
  }

  const executeSwap = (fromSlot: number, toSlot: number) => {
    if (fromSlot === toSlot) {
      setSwapSource(null)
      return
    }
    const nextTeam = [...trainingTeam]
    const nextRows = [...trainingRows]
    const aUid = nextTeam[fromSlot]
    const bUid = nextTeam[toSlot]
    nextTeam[fromSlot] = bUid
    nextTeam[toSlot] = aUid

    const aTpl = bUid ? HEROES_BY_ID[heroes.find(h => h.uid === bUid)?.templateId ?? ""] : null
    const bTpl = aUid ? HEROES_BY_ID[heroes.find(h => h.uid === aUid)?.templateId ?? ""] : null
    if (aTpl?.range === "melee") nextRows[fromSlot] = "front"
    if (bTpl?.range === "melee") nextRows[toSlot] = "front"

    playSound("item_equip")
    setTrainingTeam(nextTeam)
    setTrainingRows(nextRows)
    setSwapSource(null)
  }

  const handleToggleRow = (slot: number) => {
    const owned = teamHeroes[slot]
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    if (tpl?.range === "melee") return
    playSound("ui_click")
    setTrainingRows(prev => {
      const next = [...prev]
      next[slot] = next[slot] === "front" ? "back" : "front"
      return next
    })
  }

  const handleSyncMainTeam = () => {
    playSound("ui_click")
    setTrainingTeam([...mainTeam])
    setTrainingRows([...mainTeamRows])
    setSwapSource(null)
  }

  const handleAutoArrange = () => {
    playSound("ui_click")
    const sorted = [...filteredHeroes].sort((a, b) => b.level - a.level).slice(0, 6)
    const nextTeam: (string | null)[] = Array(6).fill(null)
    const nextRows: BattleRow[] = Array(6).fill("back")
    sorted.forEach((h, idx) => {
      const tpl = HEROES_BY_ID[h.templateId]
      nextTeam[idx] = h.uid
      const preferFront = tpl?.range === "melee" || tpl?.role === "tank" || tpl?.role === "warrior"
      nextRows[idx] = preferFront ? "front" : "back"
    })
    if (nextTeam.some(Boolean) && !nextTeam.some((id, idx) => id && nextRows[idx] === "front")) {
      nextRows[0] = "front"
    }
    setTrainingTeam(nextTeam)
    setTrainingRows(nextRows)
    setPickerSlot(null)
    setSwapSource(null)
  }

  const handleClearTeam = () => {
    playSound("ui_click")
    setTrainingTeam(Array(6).fill(null))
    setSwapSource(null)
  }

  const updateDummyNumber = (field: "hpMax" | "def" | "res", raw: string, minVal: number) => {
    const parsed = Number.parseInt(raw, 10)
    setConfig(prev => ({
      ...prev,
      dummy: {
        ...prev.dummy,
        [field]: Number.isFinite(parsed) ? Math.max(minVal, parsed) : minVal,
      },
    }))
  }

  const selectedBotTpl = config.bot.heroTemplateId !== "random"
    ? HEROES_BY_ID[config.bot.heroTemplateId]
    : undefined

  function SlotCard({ i }: { i: number }) {
    const owned = teamHeroes[i]
    const row = trainingRows[i]
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    const isMelee = tpl?.range === "melee"
    const equipCount = owned ? getHeroEquipCount(owned) : 0
    const isSwapPicked = swapSource === i
    const isDragTarget = dragOverSlot === i

    return (
      <div
        className="flex flex-col gap-1"
        draggable={!!owned}
        onDragStart={(e) => {
          if (!owned) return
          setDragSource(i)
          e.dataTransfer.effectAllowed = "move"
          e.dataTransfer.setData("text/plain", String(i))
        }}
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = "move"
          if (!isDragTarget) setDragOverSlot(i)
        }}
        onDragLeave={() => {
          if (isDragTarget) setDragOverSlot(null)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragOverSlot(null)
          if (dragSource !== null) {
            executeSwap(dragSource, i)
            setDragSource(null)
          }
        }}
        onDragEnd={() => {
          setDragSource(null)
          setDragOverSlot(null)
        }}
      >
        {owned ? (
          <div
            className={cn(
              "relative min-h-[118px] rounded-md border transition-all p-1 border-[#f1e5c6]/38 bg-[#1b2736]/56 flex",
              pickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
              isSwapPicked && "border-amber-300 ring-2 ring-amber-300/75 bg-amber-400/12",
              swapSource !== null && !isSwapPicked && "border-emerald-300/70 hover:border-emerald-200",
              isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
            )}
          >
            <HeroCard
              hero={owned}
              compact
              vertical
              showStats={false}
              onClick={() => {
                if (swapSource !== null) {
                  if (isSwapPicked) {
                    playSound("ui_click")
                    setSwapSource(null)
                  } else {
                    executeSwap(swapSource, i)
                  }
                  return
                }
                playSound("ui_click")
                setPickerSlot(pickerSlot === i ? null : i)
              }}
            />
            {equipCount > 0 && (
              <span
                title={`Đang trang bị ${equipCount}/3 món`}
                className={cn(
                  "absolute top-1 right-6 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border pointer-events-none",
                  equipCount === 3
                    ? "bg-emerald-950/90 border-emerald-400/60 text-emerald-300"
                    : "bg-amber-950/90 border-amber-400/50 text-amber-200",
                )}
              >
                ⚙{equipCount}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                playSound("ui_click")
                setSlot(i, null)
                if (isSwapPicked) setSwapSource(null)
              }}
              title="Gỡ tướng khỏi đội"
              aria-label="Gỡ tướng khỏi đội"
              className="absolute top-1 right-1 z-20 size-4.5 rounded bg-rose-950/90 border border-rose-400/50 text-rose-200 hover:bg-rose-700 grid place-items-center cursor-pointer"
            >
              <X className="size-2.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (swapSource !== null) {
                executeSwap(swapSource, i)
                return
              }
              playSound("ui_click")
              setPickerSlot(pickerSlot === i ? null : i)
            }}
            className={cn(
              "min-h-[118px] rounded-md border transition-all p-1.5 border-[#f1e5c6]/22 hover:border-[#f1e5c6]/50 bg-[#121a25]/52 hover:bg-[#192534]/60 cursor-pointer",
              pickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
              swapSource !== null && "border-emerald-300/70 hover:bg-emerald-400/12",
              isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
            )}
          >
            <div className="h-full grid place-items-center text-[#c7d0da]/85">
              <div className="text-center">
                <span aria-hidden className="block size-2.5 mx-auto mb-2 rotate-45 border border-[#f1e5c6]/42" />
                <p className="text-[10.5px] font-medium tracking-wide">
                  {swapSource !== null ? "Đặt vào đây" : `+ Ô ${i + 1}`}
                </p>
              </div>
            </div>
          </button>
        )}

        {owned && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleToggleRow(i)}
              title={isMelee ? "Cận chiến: chỉ hàng trước" : "Chuyển hàng Trước / Sau"}
              className={cn(
                "flex-1 text-[10px] rounded px-1 py-0.5 flex items-center justify-center gap-0.5 transition-colors font-medium whitespace-nowrap cursor-pointer",
                row === "front"
                  ? "bg-orange-500/20 border border-orange-500/50 text-orange-300"
                  : "bg-blue-500/20 border border-blue-500/50 text-blue-300",
                isMelee && "opacity-60 cursor-not-allowed",
              )}
            >
              {row === "front" ? (
                <><Swords className="size-2.5 shrink-0" /> Trước</>
              ) : (
                <><Crosshair className="size-2.5 shrink-0" /> Sau</>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setSwapSource(isSwapPicked ? null : i)
              }}
              title="Đổi vị trí với ô khác"
              aria-label="Đổi vị trí"
              className={cn(
                "px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer",
                isSwapPicked
                  ? "bg-amber-400/28 border-amber-300 text-amber-100"
                  : "bg-[#192534]/75 border-[#f1e5c6]/28 text-[#dce2ea] hover:border-[#f5e7c2]/65",
              )}
            >
              <ArrowLeftRight className="size-2.5" />
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col gap-3 min-h-0 overflow-y-auto lg:overflow-hidden pr-0.5">
      {/* Top Action Strip */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f1e5c6]/22 bg-[#121c28]/72 px-3 py-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-9 rounded-lg border border-amber-400/50 bg-amber-500/15 grid place-items-center shrink-0">
            <Target className="size-4.5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <h1 className="font-fantasy text-sm sm:text-base font-bold text-[#f6ebd0] truncate">
              Phòng Tập Chiến Thuật
            </h1>
          </div>
        </div>

        <Button
          size="sm"
          disabled={!hasTeam}
          onClick={() => {
            playSound("ui_click")
            startTrainingCombat(trainingTeam, trainingRows, config, spawnInitialBot)
          }}
          className="h-9 px-4 text-xs sm:text-sm font-sans font-bold btn-gold shrink-0 disabled:opacity-45"
        >
          <Swords className="size-4 mr-1.5" />
          Vào Phòng Tập
        </Button>
      </div>

      {/* Main 12-column desktop / stacked mobile grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* LEFT PANE: Overview & Synergies */}
        <div className="lg:col-span-3 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <RealmBanner
            theme="battle"
            title="Phòng Tập Tự Do"
            icon={<Target className="size-4 text-[#f8de7e]" />}
            compact
          />

          <Card className="ornate-border shrink-0">
            <CardHeader className="py-2.5 px-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-fantasy text-sm flex items-center gap-1.5 text-[#e8cf97]">
                  <SlidersHorizontal className="size-4 text-[#e2b154]" />
                  Tùy Chỉnh
                </CardTitle>
                <span className="text-[11px] font-bold text-[#7ab6e8] font-mono tabular-nums">
                  {activeHeroes.length}/6 Tướng
                </span>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-2.5 text-[11px] text-[#cfd7e0]">
              <button
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setConfig(prev => ({ ...prev, noCooldown: !prev.noCooldown }))
                }}
                className={cn(
                  "w-full h-8 rounded-md border px-2.5 flex items-center justify-between text-[11px] font-semibold cursor-pointer transition-colors",
                  config.noCooldown
                    ? "border-[#7ab6e8] bg-[#7ab6e8]/20 text-[#e4f1fc]"
                    : "border-white/15 bg-[#0e1322] text-slate-200 hover:border-[#7ab6e8]/50",
                )}
              >
                <span className="flex items-center gap-1.5">
                  <InfinityIcon className={cn("size-3.5", config.noCooldown ? "text-[#7ab6e8]" : "text-slate-400")} />
                  Tắt hồi chiêu · Miễn năng lượng
                </span>
                <span>{config.noCooldown ? "Bật" : "Tắt"}</span>
              </button>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-semibold text-slate-300">Cấp độ đội hình</span>
                  <span className="text-[10px] font-mono font-bold text-amber-300">
                    {config.teamLevelOverride != null ? `Cấp ${config.teamLevelOverride}` : "Cấp gốc"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={TRAINING_MIN_LEVEL}
                    max={TRAINING_MAX_LEVEL}
                    value={levelInput}
                    onChange={(e) => setLevelInput(e.target.value)}
                    onBlur={() => {
                      const n = Number.parseInt(levelInput, 10)
                      if (Number.isFinite(n)) {
                        const clamped = Math.max(TRAINING_MIN_LEVEL, Math.min(TRAINING_MAX_LEVEL, n))
                        setLevelInput(String(clamped))
                        setConfig(prev => ({ ...prev, teamLevelOverride: clamped }))
                      }
                    }}
                    className="flex-1 min-w-0 h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-amber-400"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-[10px] border-amber-400/45 bg-amber-500/15 text-amber-100"
                    onClick={() => {
                      playSound("ui_click")
                      const n = Number.parseInt(levelInput, 10)
                      if (Number.isFinite(n)) {
                        const clamped = Math.max(TRAINING_MIN_LEVEL, Math.min(TRAINING_MAX_LEVEL, n))
                        setLevelInput(String(clamped))
                        setConfig(prev => ({ ...prev, teamLevelOverride: clamped }))
                      }
                    }}
                  >
                    Đặt
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[10px] text-slate-300"
                    onClick={() => {
                      playSound("ui_click")
                      setConfig(prev => ({ ...prev, teamLevelOverride: null }))
                    }}
                  >
                    Gốc
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[1, 20, 50, 100, 150, 200].map(lv => (
                    <button
                      key={lv}
                      type="button"
                      onClick={() => {
                        playSound("ui_click")
                        setLevelInput(String(lv))
                        setConfig(prev => ({ ...prev, teamLevelOverride: lv }))
                      }}
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer",
                        config.teamLevelOverride === lv
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30",
                      )}
                    >
                      {lv}
                    </button>
                  ))}
                </div>
              </div>

              {!hasTeam && (
                <p className="text-amber-300 font-medium">
                  Chọn ít nhất 1 tướng.
                </p>
              )}
              {hasTeam && !hasFront && (
                <p className="text-amber-300 font-medium">
                  Chưa có tướng Hàng Trước.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="ornate-border border-emerald-400/35">
            <CardHeader className="py-2.5 px-3">
              <CardTitle className="font-fantasy flex items-center gap-1.5 text-sm text-emerald-200">
                <Sparkles className="size-4 text-emerald-300" />
                Hệ Tộc ({synergies.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-2">
              {synergies.length === 0 ? (
                <p className="text-[11px] text-slate-300/60 italic">—</p>
              ) : (
                synergies.map(s => {
                  const traitName = SYNERGY_BY_TRAIT[s.trait as Trait]?.name ?? TRAIT_LABEL[s.trait as Trait] ?? s.trait
                  return (
                    <div key={s.trait} className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 p-2">
                      <p className="font-sans font-bold text-xs text-amber-300">
                        {traitName} ×{s.count}
                      </p>
                      <p className="text-[10px] text-slate-200/85 mt-0.5 leading-snug">{s.tier.description}</p>
                    </div>
                  )
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* CENTER PANE: Formation Builder */}
        <Card className="lg:col-span-5 xl:col-span-6 ornate-border flex flex-col lg:min-h-0 lg:overflow-hidden">
          <CardHeader className="py-2.5 px-3.5 border-b border-[#f1e5c6]/20 shrink-0 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="font-fantasy text-xs sm:text-sm text-[#fcf6e4]">
                Chọn Tướng Ra Sân ({activeHeroes.length}/6)
              </CardTitle>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[11px] text-[#a6d4f4] hover:bg-[#8ec8f2]/12 hover:text-[#def1ff]"
                  onClick={handleSyncMainTeam}
                  title="Lấy lại đội hình chiến dịch hiện tại"
                >
                  <ArrowLeftRight className="size-3 mr-1" />
                  Đồng bộ Đội Chính
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[11px] text-[#f2e2b8] hover:bg-[#f1e5c6]/12 hover:text-[#fff9ea]"
                  onClick={handleAutoArrange}
                  disabled={heroes.length === 0}
                >
                  <Wand2 className="size-3 mr-1" />
                  Tự xếp
                </Button>
                {hasTeam && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-[11px] text-[#f2a49a] hover:bg-rose-400/12 hover:text-rose-100"
                    onClick={handleClearTeam}
                  >
                    <Trash2 className="size-3 mr-1" />
                    Xóa hết
                  </Button>
                )}
              </div>
            </div>

            {swapSource !== null && (
              <div className="flex items-center justify-between w-full gap-2 rounded-md border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-[10.5px] text-amber-200">
                <span>Đổi vị trí Ô {swapSource + 1}</span>
                <button
                  type="button"
                  onClick={() => setSwapSource(null)}
                  className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-400/40 text-[10px] hover:bg-amber-900 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}
          </CardHeader>

          <CardContent className="p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#9acde8]/55 bg-[#121c28]/42 p-2.5 flex flex-col">
                <p className="text-[10px] text-[#b4dbf4] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                  <Crosshair className="size-3 text-[#8ec8ee]" /> Hàng Sau
                </p>
                <div className="grid grid-cols-3 gap-2 min-h-[118px] flex-1">
                  {backSlots.map(i => <SlotCard key={i} i={i} />)}
                  {backSlots.length === 0 && (
                    <p className="col-span-3 text-center text-xs text-[#b4bfcc]/75 py-8 italic">
                      Chưa có tướng ở hàng sau
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#ecd9a8]/58 bg-[#121c28]/42 p-2.5 flex flex-col">
                <p className="text-[10px] text-[#f3e5c0] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                  <Swords className="size-3 text-[#ecd8a4]" /> Hàng Trước
                </p>
                <div className="grid grid-cols-3 gap-2 min-h-[118px] flex-1">
                  {frontSlots.map(i => <SlotCard key={i} i={i} />)}
                  {frontSlots.length === 0 && (
                    <p className="col-span-3 text-center text-xs text-[#b4bfcc]/75 py-8 italic">
                      Chưa có tướng ở hàng trước
                    </p>
                  )}
                </div>
              </div>
            </div>

            {pickerSlot !== null ? (
              <div className="p-2.5 rounded-xl bg-[#121624] border border-[#c79a4b]/50 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <p className="font-sans font-bold text-xs sm:text-sm text-[#f5eedc]">
                    Chọn tướng cho Ô {pickerSlot + 1} · {trainingRows[pickerSlot] === "front" ? "Hàng trước" : "Hàng sau"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {trainingTeam[pickerSlot] && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 px-2 text-xs"
                        onClick={() => {
                          playSound("ui_click")
                          setSlot(pickerSlot, null)
                        }}
                      >
                        Bỏ trống
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs text-emerald-300 hover:bg-emerald-500/15"
                      onClick={() => {
                        playSound("ui_click")
                        setPickerSlot(null)
                      }}
                    >
                      <Check className="size-3 mr-1" />
                      Xong
                    </Button>
                  </div>
                </div>

                <HeroFilterBar
                  value={heroFilter}
                  onChange={setHeroFilter}
                  totalCount={heroes.length}
                  matchedCount={filteredHeroes.length}
                  availableOrigins={availableOrigins}
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {filteredHeroes.length === 0 && (
                    <p className="col-span-full text-center text-xs text-muted-foreground py-6">
                      {heroes.length === 0 ? "Chưa có anh hùng nào." : "Không có tướng nào khớp bộ lọc hiện tại."}
                    </p>
                  )}
                  {filteredHeroes.map(h => {
                    const inSlotIdx = trainingTeam.indexOf(h.uid)
                    const isCurrentSlot = inSlotIdx === pickerSlot
                    const equipCount = getHeroEquipCount(h)
                    return (
                      <div key={h.uid} className="relative">
                        <HeroCard
                          hero={h}
                          compact
                          showStats={false}
                          selected={isCurrentSlot}
                          onClick={() => {
                            playSound("item_equip")
                            setSlot(pickerSlot, h.uid)
                            const nextEmpty = trainingTeam.findIndex((id, idx) => idx !== pickerSlot && !id)
                            setPickerSlot(nextEmpty >= 0 ? nextEmpty : null)
                          }}
                        />
                        {equipCount > 0 && (
                          <span className="absolute top-1.5 right-1.5 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border bg-amber-950/95 border-amber-400/50 text-amber-200 pointer-events-none">
                            ⚙{equipCount}/3
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2.5 text-xs shrink-0 border-[#c79a4b]/45 text-[#e8cf97]"
                  onClick={() => {
                    playSound("ui_click")
                    const firstEmpty = trainingTeam.findIndex(id => !id)
                    setPickerSlot(firstEmpty >= 0 ? firstEmpty : 0)
                  }}
                >
                  <Search className="size-3 mr-1" />
                  Chọn tướng
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* RIGHT PANE: Bot & Dummy Setup */}
        <div className="lg:col-span-4 xl:col-span-3 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          {/* Combat Bot Settings */}
          <Card className="ornate-border border-[#7ab6e8]/40">
            <CardHeader className="py-2.5 px-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-fantasy text-sm flex items-center gap-1.5 text-[#c8e3f9]">
                  <Bot className="size-4 text-[#7ab6e8]" />
                  Tướng Tập Bot
                </CardTitle>
                <button
                  type="button"
                  onClick={() => {
                    playSound("ui_click")
                    setSpawnInitialBot(v => !v)
                  }}
                  className={cn(
                    "px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer",
                    spawnInitialBot
                      ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                      : "border-white/15 bg-white/5 text-slate-300",
                  )}
                >
                  {spawnInitialBot ? "Tự triệu hồi: Bật" : "Tự triệu hồi: Tắt"}
                </button>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-2.5">
              <div className="rounded-lg border border-[#7ab6e8]/30 bg-[#121728]/80 px-2.5 py-2 space-y-1 text-[10.5px] tabular-nums">
                <div className="flex items-center justify-between text-slate-200">
                  <span>Số lượng đối thủ dự kiến</span>
                  <span className="font-mono font-bold text-amber-300">{botPreview.botCount} tướng</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Tổng Máu cân bằng</span>
                  <span className="font-mono font-bold text-emerald-300">{botPreview.totalHp.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span className="whitespace-nowrap">Giáp / Kháng / Tốc TB</span>
                  <span className="font-mono whitespace-nowrap">{botPreview.avgDef} · {botPreview.avgRes} · {botPreview.avgSpd}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold text-slate-200">
                    Tướng đối thủ: {selectedBotTpl ? selectedBotTpl.name : "Ngẫu nhiên (Cân bằng)"}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      playSound("ui_click")
                      setConfig(prev => ({ ...prev, bot: { heroTemplateId: "random" } }))
                    }}
                    className={cn(
                      "h-6 px-2 text-[10px]",
                      config.bot.heroTemplateId === "random"
                        ? "border-amber-400 bg-amber-500/20 text-amber-100"
                        : "border-white/15 bg-white/5 text-slate-200",
                    )}
                  >
                    <Shuffle className="size-3 mr-1" />
                    Ngẫu nhiên
                  </Button>
                </div>

                <div className="relative">
                  <Search className="size-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={botSearch}
                    onChange={(e) => setBotSearch(e.target.value)}
                    placeholder="Chọn tướng cho đối thủ..."
                    className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] pl-7 pr-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#7ab6e8]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
                  {filteredBotTemplates.map(h => {
                    const selected = config.bot.heroTemplateId === h.id
                    return (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          playSound("ui_click")
                          setConfig(prev => ({ ...prev, bot: { heroTemplateId: h.id } }))
                        }}
                        className={cn(
                          "text-left rounded-lg border px-2 py-1.5 transition-colors cursor-pointer bg-[#101626] hover:bg-[#19223a]",
                          selected
                            ? "border-amber-400 ring-1 ring-amber-400/50"
                            : "border-white/10 hover:border-[#7ab6e8]/55",
                        )}
                      >
                        <p className={cn("text-[11px] font-bold truncate", RARITY_TEXT_CLASS[h.rarity])}>
                          {h.name}
                        </p>
                        <p className="text-[10px] text-slate-300 truncate">
                          {ROLE_LABEL[h.role] || h.role} · {RARITY_LABEL[h.rarity] || h.rarity}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Dummy Preset Config */}
          <Card className="ornate-border border-[#c79a4b]/35">
            <CardHeader className="py-2.5 px-3">
              <CardTitle className="font-fantasy text-sm flex items-center gap-1.5 text-amber-200">
                <Target className="size-4 text-amber-300" />
                Thông Số Bù Nhìn Mặc Định
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-2">
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-slate-300 block">Máu Tối Đa</label>
                <input
                  type="number"
                  min={100}
                  step={1000}
                  value={config.dummy.hpMax}
                  onChange={(e) => updateDummyNumber("hpMax", e.target.value, 100)}
                  className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-amber-400"
                />
                <div className="flex flex-wrap gap-1">
                  {[10_000, 50_000, 200_000, 1_000_000].map(val => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setConfig(prev => ({ ...prev, dummy: { ...prev.dummy, hpMax: val } }))}
                      className={cn(
                        "px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer",
                        config.dummy.hpMax === val
                          ? "border-amber-400 bg-amber-500/20 text-amber-200"
                          : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30",
                      )}
                    >
                      {fmtCompactHp(val)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-300 block">Giáp Vật Lý</label>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    value={config.dummy.def}
                    onChange={(e) => updateDummyNumber("def", e.target.value, 0)}
                    className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#7ab6e8]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-300 block">Kháng Phép</label>
                  <input
                    type="number"
                    min={0}
                    step={25}
                    value={config.dummy.res}
                    onChange={(e) => updateDummyNumber("res", e.target.value, 0)}
                    className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#7ab6e8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-300 block">Vị trí</label>
                  <div className="grid grid-cols-2 gap-1">
                    {(["front", "back"] as BattleRow[]).map(row => (
                      <button
                        key={row}
                        type="button"
                        onClick={() => setConfig(prev => ({ ...prev, dummy: { ...prev.dummy, row } }))}
                        className={cn(
                          "h-7 rounded-md border text-[10px] font-semibold cursor-pointer",
                          config.dummy.row === row
                            ? "border-amber-400 bg-amber-500/20 text-amber-100"
                            : "border-white/15 bg-[#0e1322] text-slate-300",
                        )}
                      >
                        {row === "front" ? "Trước" : "Sau"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-semibold text-slate-300 block">Tự hồi máu</label>
                  <button
                    type="button"
                    onClick={() => setConfig(prev => ({ ...prev, dummy: { ...prev.dummy, autoHeal: !prev.dummy.autoHeal } }))}
                    className={cn(
                      "w-full h-7 rounded-md border text-[10.5px] font-semibold cursor-pointer",
                      config.dummy.autoHeal
                        ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                        : "border-rose-400/50 bg-rose-500/15 text-rose-200",
                    )}
                  >
                    {config.dummy.autoHeal ? "Bật" : "Tắt"}
                  </button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
