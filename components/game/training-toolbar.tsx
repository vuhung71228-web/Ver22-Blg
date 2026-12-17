"use client"

import { useMemo, useState } from "react"
import { HEROES, HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ROLE_LABEL } from "@/lib/game/data/factions"
import { RARITY_LABEL, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { getHeroEquipCount } from "@/lib/game/hero-filter"
import {
  DEFAULT_TRAINING_CONFIG,
  estimateBotCalibration,
  TRAINING_MAX_LEVEL,
  TRAINING_MIN_LEVEL,
  type TrainingHeroSelection,
} from "@/lib/game/training"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import {
  Bot,
  ChevronDown,
  Crosshair,
  HeartHandshake,
  Infinity as InfinityIcon,
  Plus,
  RotateCcw,
  Search,
  Settings2,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Target,
  Trash2,
  Users,
  X,
} from "lucide-react"
import type { BattleRow, CombatState, OwnedHero, TrainingBotConfig, TrainingDummyConfig } from "@/lib/game/types"

const LEVEL_PRESETS = [1, 20, 50, 100, 150, 200] as const

function fmtCompactHp(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(v % 1_000 === 0 ? 0 : 1)}K`
  return `${v}`
}

export function TrainingToolbar({
  combat,
  ownedHeroes,
  onSpawnDummy,
  onSpawnBot,
  onHealTeam,
  onResetDummyDmg,
  onClearUnits,
  onSetHeroSlot,
  onToggleHeroRow,
  onSetHeroLevel,
  onToggleNoCooldown,
}: {
  combat: CombatState
  ownedHeroes: OwnedHero[]
  onSpawnDummy: (cfg: TrainingDummyConfig) => void
  onSpawnBot: (cfg: TrainingBotConfig) => void
  onHealTeam: () => void
  onResetDummyDmg: () => void
  onClearUnits: (target: "dummies" | "bots" | "all") => void
  onSetHeroSlot: (slotIndex: number, selection: TrainingHeroSelection | null) => void
  onToggleHeroRow: (slotIndex: number) => void
  onSetHeroLevel: (target: { unitUid: string } | "all", level: number | null) => void
  onToggleNoCooldown: () => void
}) {
  const { play: playSound } = useSound()

  const [dummyCfg, setDummyCfg] = useState<TrainingDummyConfig>(
    () => combat.trainingConfig?.dummy ?? DEFAULT_TRAINING_CONFIG.dummy,
  )
  const [botCfg, setBotCfg] = useState<TrainingBotConfig>(
    () => combat.trainingConfig?.bot ?? DEFAULT_TRAINING_CONFIG.bot,
  )
  const [openPanel, setOpenPanel] = useState<"none" | "team" | "dummy" | "bot">("none")
  const [botSearch, setBotSearch] = useState("")
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null)
  const [heroPoolTab, setHeroPoolTab] = useState<"owned" | "all">("owned")
  const [heroSearch, setHeroSearch] = useState("")
  const [squadLevelInput, setSquadLevelInput] = useState<string>(
    () => String(combat.trainingConfig?.teamLevelOverride ?? 100),
  )

  const noCooldown = Boolean(combat.trainingConfig?.noCooldown)

  const playerUnits = useMemo(
    () => combat.units.filter(u => u.side === "player" && !u.isDummy).sort((a, b) => a.slotIndex - b.slotIndex),
    [combat.units],
  )
  const playerBySlot = useMemo(() => {
    const map = new Map<number, (typeof playerUnits)[number]>()
    for (const u of playerUnits) map.set(u.slotIndex, u)
    return map
  }, [playerUnits])
  const activeOwnedUids = useMemo(
    () => new Set(playerUnits.map(u => u.sourceOwnedUid).filter((v): v is string => Boolean(v))),
    [playerUnits],
  )

  const dummyCount = useMemo(
    () => combat.units.filter(u => u.isDummy).length,
    [combat.units],
  )
  const botCountOnField = useMemo(
    () => combat.units.filter(u => u.side === "enemy" && !u.isDummy && u.hp > 0).length,
    [combat.units],
  )
  const calibration = useMemo(
    () => estimateBotCalibration(combat.units),
    [combat.units],
  )

  const selectedBotTpl = botCfg.heroTemplateId !== "random"
    ? HEROES_BY_ID[botCfg.heroTemplateId]
    : undefined

  const filteredBotHeroes = useMemo(() => {
    const q = botSearch.trim().toLowerCase()
    if (!q) return HEROES
    return HEROES.filter(h =>
      h.name.toLowerCase().includes(q) ||
      (ROLE_LABEL[h.role] ?? h.role).toLowerCase().includes(q) ||
      (RARITY_LABEL[h.rarity] ?? h.rarity).toLowerCase().includes(q),
    )
  }, [botSearch])

  const filteredOwnedHeroes = useMemo(() => {
    const q = heroSearch.trim().toLowerCase()
    const list = ownedHeroes
      .map(h => ({ owned: h, tpl: HEROES_BY_ID[h.templateId] }))
      .filter((x): x is { owned: OwnedHero; tpl: NonNullable<typeof x.tpl> } => Boolean(x.tpl))
      .sort((a, b) => b.owned.level - a.owned.level)
    if (!q) return list
    return list.filter(({ tpl }) =>
      tpl.name.toLowerCase().includes(q) ||
      (ROLE_LABEL[tpl.role] ?? tpl.role).toLowerCase().includes(q) ||
      (RARITY_LABEL[tpl.rarity] ?? tpl.rarity).toLowerCase().includes(q),
    )
  }, [ownedHeroes, heroSearch])

  const filteredAllTemplates = useMemo(() => {
    const q = heroSearch.trim().toLowerCase()
    if (!q) return HEROES
    return HEROES.filter(h =>
      h.name.toLowerCase().includes(q) ||
      (ROLE_LABEL[h.role] ?? h.role).toLowerCase().includes(q) ||
      (RARITY_LABEL[h.rarity] ?? h.rarity).toLowerCase().includes(q),
    )
  }, [heroSearch])

  const updateDummyNumber = (field: "hpMax" | "def" | "res", raw: string, minVal: number) => {
    const parsed = Number.parseInt(raw, 10)
    setDummyCfg(prev => ({
      ...prev,
      [field]: Number.isFinite(parsed) ? Math.max(minVal, parsed) : minVal,
    }))
  }

  const applySquadLevel = (rawLevel: number | null) => {
    playSound("ui_click")
    if (rawLevel === null) {
      onSetHeroLevel("all", null)
      return
    }
    const clamped = Math.max(TRAINING_MIN_LEVEL, Math.min(TRAINING_MAX_LEVEL, Math.round(rawLevel)))
    setSquadLevelInput(String(clamped))
    onSetHeroLevel("all", clamped)
  }

  return (
    <div className="relative z-30 flex-shrink-0 border-b border-[#c79a4b]/35 bg-[#111626]/95 px-2 sm:px-3 py-1.5 [@media(max-height:520px)]:py-1">
      {/* Main feature bar — single scrollable row on short mobile landscape */}
      <div className="flex flex-wrap [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:overflow-x-auto [@media(max-height:520px)]:pb-0.5 items-center gap-1.5">
        {/* In-room Hero & Level Editor */}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            setOpenPanel(p => (p === "team" ? "none" : "team"))
          }}
          className={cn(
            "h-7 px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 border-amber-400/55 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 tabular-nums",
            openPanel === "team" && "border-amber-300 bg-amber-500/30 text-amber-50 ring-1 ring-amber-400/50",
          )}
        >
          <Users className="size-3.5 mr-1 text-amber-300" />
          Tướng &amp; Cấp ({playerUnits.length}/6)
          <ChevronDown className={cn("size-3 ml-1 transition-transform", openPanel === "team" && "rotate-180")} />
        </Button>

        {/* No-Cooldown + Zero-Energy Ultimate Toggle */}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            onToggleNoCooldown()
          }}
          className={cn(
            "h-7 px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors",
            noCooldown
              ? "border-[#e2b154] bg-[#e2b154]/20 text-[#f8de7e] hover:bg-[#e2b154]/30 ring-1 ring-[#e2b154]/50"
              : "border-white/20 bg-[#192136] text-slate-200 hover:border-[#e2b154]/50 hover:text-[#f8de7e]",
          )}
          title="Tắt hồi chiêu kỹ năng & thi triển Chiêu Cuối không cần năng lượng"
        >
          <InfinityIcon className={cn("size-3.5 mr-1", noCooldown ? "text-[#f8de7e]" : "text-slate-400")} />
          Không Hồi Chiêu: {noCooldown ? "Bật" : "Tắt"}
        </Button>

        <div className="hidden sm:block h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

        {/* Immediate Summon Dummy buttons */}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            onSpawnDummy({ ...dummyCfg, side: "enemy" })
          }}
          className="h-7 px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 border-rose-400/50 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25 hover:border-rose-300"
        >
          <Target className="size-3.5 text-rose-300 mr-1" />
          + Bù Nhìn Địch
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            onSpawnDummy({ ...dummyCfg, side: "player" })
          }}
          className="h-7 px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 border-sky-400/50 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25 hover:border-sky-300"
        >
          <Target className="size-3.5 text-sky-300 mr-1" />
          + Bù Nhìn Ta
        </Button>

        {/* Pre-spawn Dummy Config toggle */}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            setOpenPanel(p => (p === "dummy" ? "none" : "dummy"))
          }}
          className={cn(
            "h-7 px-2 text-[10.5px] font-medium whitespace-nowrap shrink-0 border-[#c79a4b]/40 bg-[#192136] text-amber-100 hover:border-amber-300 tabular-nums",
            openPanel === "dummy" && "border-amber-300 bg-amber-500/20 text-amber-50",
          )}
        >
          <Settings2 className="size-3 mr-1 text-amber-300" />
          <span>
            {fmtCompactHp(dummyCfg.hpMax)} Máu · Giáp {dummyCfg.def} · Kháng Phép {dummyCfg.res} · {dummyCfg.autoHeal ? "Tự hồi" : "Tắt hồi"}
          </span>
          <ChevronDown className={cn("size-3 ml-1 transition-transform", openPanel === "dummy" && "rotate-180")} />
        </Button>

        <div className="hidden sm:block h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

        {/* Combat Bot Picker & Summon */}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            setOpenPanel(p => (p === "bot" ? "none" : "bot"))
          }}
          className={cn(
            "h-7 px-2 text-[11px] font-medium whitespace-nowrap shrink-0 border-[#7ab6e8]/45 bg-[#7ab6e8]/12 text-[#d6ecfc] hover:bg-[#7ab6e8]/22",
            openPanel === "bot" && "border-[#7ab6e8] bg-[#7ab6e8]/25",
          )}
        >
          <Bot className="size-3.5 mr-1 text-[#7ab6e8]" />
          <span className="max-w-[110px] sm:max-w-[150px] truncate">
            Đối Thủ: {selectedBotTpl ? selectedBotTpl.name : "Ngẫu nhiên"}
          </span>
          <ChevronDown className={cn("size-3 ml-1 transition-transform", openPanel === "bot" && "rotate-180")} />
        </Button>

        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            onSpawnBot(botCfg)
          }}
          className="h-7 px-2 text-[11px] font-semibold whitespace-nowrap shrink-0 border-amber-400/55 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25 tabular-nums"
        >
          <Sparkles className="size-3.5 mr-1 text-amber-300" />
          Đối Thủ ({calibration.botCount})
        </Button>

        <div className="hidden sm:block h-4 w-px bg-white/10 mx-0.5" aria-hidden="true" />

        {/* Full Heal Player Team */}
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            playSound("ui_click")
            onHealTeam()
          }}
          className="h-7 px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 border-emerald-400/60 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30 hover:border-emerald-300"
        >
          <HeartHandshake className="size-3.5 mr-1 text-emerald-300" />
          Hồi Đầy Máu
        </Button>

        {/* Utility actions when dummies or bots exist */}
        {dummyCount > 0 && (
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                playSound("ui_click")
                onResetDummyDmg()
              }}
              className="h-7 px-2 text-[10.5px] whitespace-nowrap shrink-0 text-slate-200 hover:text-amber-200 hover:bg-white/10"
            >
              <RotateCcw className="size-3 mr-1" />
              Đặt Lại Sát Thương
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                playSound("ui_click")
                onClearUnits("dummies")
              }}
              className="h-7 px-2 text-[10.5px] whitespace-nowrap shrink-0 text-rose-300 hover:text-rose-200 hover:bg-rose-500/15"
            >
              <Trash2 className="size-3 mr-1" />
              Xóa Bù Nhìn
            </Button>
          </>
        )}

        {botCountOnField > 0 && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              playSound("ui_click")
              onClearUnits("bots")
            }}
            className="h-7 px-2 text-[10.5px] whitespace-nowrap shrink-0 text-slate-300 hover:text-rose-200 hover:bg-rose-500/15"
          >
            <Trash2 className="size-3 mr-1" />
            Xóa Đối Thủ
          </Button>
        )}
      </div>

      {/* Team & Level Drawer */}
      {openPanel === "team" && (
        <div className="mt-2 rounded-xl border border-amber-400/45 bg-[#151c2f] p-2.5 sm:p-3 shadow-2xl space-y-2.5 max-h-[65vh] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="font-combat-title text-xs font-bold text-amber-200 flex items-center gap-1.5">
              <Users className="size-3.5 text-amber-300" />
              Đội Hình &amp; Cấp Độ ({playerUnits.length}/6)
            </p>

            {/* Squad-wide Level Bar */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-semibold text-slate-300 flex items-center gap-1 mr-0.5">
                <SlidersHorizontal className="size-3 text-amber-300" />
                Toàn đội:
              </span>
              {LEVEL_PRESETS.map(lv => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => applySquadLevel(lv)}
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer transition-colors",
                    combat.trainingConfig?.teamLevelOverride === lv
                      ? "border-amber-400 bg-amber-500/25 text-amber-100"
                      : "border-white/12 bg-white/5 text-slate-300 hover:border-amber-300/60",
                  )}
                >
                  {lv}
                </button>
              ))}
              <input
                type="number"
                min={TRAINING_MIN_LEVEL}
                max={TRAINING_MAX_LEVEL}
                value={squadLevelInput}
                onChange={(e) => setSquadLevelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const n = Number.parseInt(squadLevelInput, 10)
                    if (Number.isFinite(n)) applySquadLevel(n)
                  }
                }}
                aria-label="Cấp toàn đội"
                className="w-14 h-6 rounded border border-white/15 bg-[#0e1322] px-1.5 text-[11px] font-mono tabular-nums text-white focus:outline-none focus:border-amber-400"
              />
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  const n = Number.parseInt(squadLevelInput, 10)
                  if (Number.isFinite(n)) applySquadLevel(n)
                }}
                className="h-6 px-2 text-[10px] border-amber-400/50 bg-amber-500/18 text-amber-100 hover:bg-amber-500/30"
              >
                Đặt
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => applySquadLevel(null)}
                className="h-6 px-2 text-[10px] text-slate-300 hover:text-white hover:bg-white/10"
              >
                Cấp gốc
              </Button>
              <button
                type="button"
                onClick={() => { setOpenPanel("none"); setSelectedSlot(null) }}
                className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white ml-1"
                aria-label="Đóng bảng chọn tướng"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {/* 6 Slots Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
            {[0, 1, 2, 3, 4, 5].map(slotIdx => {
              const unit = playerBySlot.get(slotIdx)
              const isPicking = selectedSlot === slotIdx
              const isMelee = unit?.range === "melee"
              const isOverridden = unit?.trainingLevelOverride !== null && unit?.trainingLevelOverride !== undefined
              return (
                <div
                  key={slotIdx}
                  className={cn(
                    "rounded-lg border p-1.5 bg-[#0f1525] flex flex-col gap-1.5 transition-colors",
                    isPicking
                      ? "border-amber-300 ring-1 ring-amber-400/60 bg-amber-500/10"
                      : unit
                        ? "border-[#c79a4b]/35"
                        : "border-white/10 border-dashed",
                  )}
                >
                  {unit ? (
                    <>
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            playSound("ui_click")
                            setSelectedSlot(isPicking ? null : slotIdx)
                          }}
                          className="text-left min-w-0 flex-1 cursor-pointer group"
                          title="Đổi tướng"
                        >
                          <p className={cn("text-[11px] font-bold truncate group-hover:underline", RARITY_TEXT_CLASS[unit.rarity])}>
                            {unit.name}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            #{slotIdx + 1} · {ROLE_LABEL[unit.role] ?? unit.role}{!unit.sourceOwnedUid ? " · Dùng thử" : ""}
                          </p>
                        </button>
                        <button
                          type="button"
                          disabled={playerUnits.length <= 1}
                          onClick={() => {
                            playSound("ui_click")
                            onSetHeroSlot(slotIdx, null)
                            if (isPicking) setSelectedSlot(null)
                          }}
                          aria-label="Gỡ tướng"
                          className="size-4.5 rounded bg-rose-950/80 border border-rose-400/40 text-rose-200 hover:bg-rose-700 disabled:opacity-30 disabled:cursor-not-allowed grid place-items-center shrink-0 cursor-pointer"
                        >
                          <X className="size-2.5" />
                        </button>
                      </div>

                      {/* Per-hero Level Control */}
                      <div className="flex items-center gap-1">
                        <span className={cn("text-[10px] font-mono shrink-0", isOverridden ? "text-amber-300 font-bold" : "text-slate-400")}>
                          Cấp
                        </span>
                        <input
                          key={`${unit.uid}-${unit.level}`}
                          type="number"
                          min={TRAINING_MIN_LEVEL}
                          max={TRAINING_MAX_LEVEL}
                          defaultValue={unit.level}
                          onBlur={(e) => {
                            const n = Number.parseInt(e.target.value, 10)
                            if (Number.isFinite(n) && n !== unit.level) {
                              onSetHeroLevel({ unitUid: unit.uid }, n)
                            } else {
                              e.target.value = String(unit.level)
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              const n = Number.parseInt((e.target as HTMLInputElement).value, 10)
                              if (Number.isFinite(n) && n !== unit.level) {
                                onSetHeroLevel({ unitUid: unit.uid }, n)
                              }
                            }
                          }}
                          aria-label={`Cấp độ ${unit.name}`}
                          className="w-full min-w-0 h-5.5 rounded border border-white/15 bg-[#090d18] px-1 text-[10.5px] font-mono tabular-nums text-white focus:outline-none focus:border-amber-400"
                        />
                        {isOverridden && unit.sourceOwnedUid && (
                          <button
                            type="button"
                            onClick={() => {
                              playSound("ui_click")
                              onSetHeroLevel({ unitUid: unit.uid }, null)
                            }}
                            title="Về cấp gốc"
                            className="px-1 h-5.5 rounded border border-white/15 text-[10px] text-slate-300 hover:text-white hover:border-amber-300/60 shrink-0 cursor-pointer"
                          >
                            Gốc
                          </button>
                        )}
                      </div>

                      {/* Row Toggle & Swap Trigger */}
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isMelee}
                          onClick={() => {
                            playSound("ui_click")
                            onToggleHeroRow(slotIdx)
                          }}
                          className={cn(
                            "flex-1 h-5 rounded border text-[10px] font-semibold flex items-center justify-center gap-0.5 cursor-pointer",
                            unit.row === "front"
                              ? "border-[#e8a87c]/50 bg-[#e8a87c]/18 text-[#f2c4a2]"
                              : "border-[#7ab6e8]/50 bg-[#7ab6e8]/18 text-[#b8dbf5]",
                            isMelee && "opacity-55 cursor-not-allowed",
                          )}
                        >
                          {unit.row === "front" ? <><Swords className="size-2.5" /> Trước</> : <><Crosshair className="size-2.5" /> Sau</>}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playSound("ui_click")
                            setSelectedSlot(isPicking ? null : slotIdx)
                          }}
                          className="px-1.5 h-5 rounded border border-white/15 bg-white/5 text-[10px] text-slate-200 hover:border-amber-300/60 cursor-pointer"
                        >
                          Đổi
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playSound("ui_click")
                        setSelectedSlot(isPicking ? null : slotIdx)
                      }}
                      className="min-h-[68px] flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-amber-200 cursor-pointer"
                    >
                      <Plus className="size-4" />
                      <span className="text-[10px] font-medium">Vị Trí #{slotIdx + 1}</span>
                    </button>
                  )}
                </div>
              )
            })}
          </div>

          {/* Hero Picker for selected slot */}
          {selectedSlot !== null && (
            <div className="rounded-lg border border-amber-400/35 bg-[#101626] p-2 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-amber-200 mr-1">
                  Vị Trí #{selectedSlot + 1}
                </span>
                <div className="flex rounded-md border border-white/15 overflow-hidden text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setHeroPoolTab("owned")}
                    className={cn(
                      "px-2 py-0.5 font-semibold cursor-pointer",
                      heroPoolTab === "owned" ? "bg-amber-500/25 text-amber-100" : "bg-[#0b101d] text-slate-400 hover:text-slate-200",
                    )}
                  >
                    Sở hữu ({ownedHeroes.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroPoolTab("all")}
                    className={cn(
                      "px-2 py-0.5 font-semibold cursor-pointer",
                      heroPoolTab === "all" ? "bg-[#7ab6e8]/25 text-[#d6ecfc]" : "bg-[#0b101d] text-slate-400 hover:text-slate-200",
                    )}
                  >
                    Tất cả ({HEROES.length})
                  </button>
                </div>
                <div className="relative flex-1 min-w-[150px]">
                  <Search className="size-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Tìm tướng..."
                    className="w-full h-6.5 rounded-md border border-white/15 bg-[#090d18] pl-6.5 pr-2 text-[11px] text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  className="text-[10.5px] px-2 py-0.5 rounded text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  Đóng
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-1.5 max-h-40 overflow-y-auto pr-1">
                {heroPoolTab === "owned"
                  ? filteredOwnedHeroes.map(({ owned, tpl }) => {
                      const onField = activeOwnedUids.has(owned.uid)
                      const eqCount = getHeroEquipCount(owned)
                      return (
                        <button
                          key={owned.uid}
                          type="button"
                          onClick={() => {
                            playSound("item_equip")
                            onSetHeroSlot(selectedSlot, { ownedUid: owned.uid })
                            setSelectedSlot(null)
                          }}
                          className={cn(
                            "text-left rounded-md border px-2 py-1 transition-colors cursor-pointer bg-[#141c30] hover:bg-[#1d2842]",
                            onField ? "border-amber-400/70" : "border-white/10 hover:border-amber-300/50",
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <p className={cn("text-[10.5px] font-bold truncate", RARITY_TEXT_CLASS[tpl.rarity])}>
                              {tpl.name}
                            </p>
                            {eqCount > 0 && (
                              <span className="text-[10px] font-mono text-amber-300 shrink-0">⚙{eqCount}</span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-300 truncate font-mono tabular-nums">
                            Cấp {owned.level} · {ROLE_LABEL[tpl.role] ?? tpl.role}
                          </p>
                        </button>
                      )
                    })
                  : filteredAllTemplates.map(tpl => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          playSound("item_equip")
                          onSetHeroSlot(selectedSlot, { templateId: tpl.id })
                          setSelectedSlot(null)
                        }}
                        className="text-left rounded-md border border-white/10 hover:border-[#7ab6e8]/60 px-2 py-1 transition-colors cursor-pointer bg-[#141c30] hover:bg-[#1d2842]"
                      >
                        <p className={cn("text-[10.5px] font-bold truncate", RARITY_TEXT_CLASS[tpl.rarity])}>
                          {tpl.name}
                        </p>
                        <p className="text-[10px] text-slate-300 truncate">
                          {ROLE_LABEL[tpl.role] ?? tpl.role} · {RARITY_LABEL[tpl.rarity] ?? tpl.rarity}
                        </p>
                      </button>
                    ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dummy Pre-Spawn Config Drawer */}
      {openPanel === "dummy" && (
        <div className="mt-2 rounded-xl border border-[#c79a4b]/45 bg-[#151c2f] p-2.5 sm:p-3 shadow-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="font-combat-title text-xs font-bold text-amber-200 flex items-center gap-1.5">
              <Target className="size-3.5 text-amber-300" />
              Chỉ số Bù Nhìn
            </p>
            <button
              type="button"
              onClick={() => setOpenPanel("none")}
              className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white"
              aria-label="Đóng bảng cấu hình bù nhìn"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {/* HP Max */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-300 block">
                Máu Tối Đa
              </label>
              <input
                type="number"
                min={100}
                step={1000}
                value={dummyCfg.hpMax}
                onChange={(e) => updateDummyNumber("hpMax", e.target.value, 100)}
                className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-amber-400"
              />
              <div className="flex flex-wrap gap-1">
                {[10_000, 50_000, 200_000, 1_000_000].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDummyCfg(prev => ({ ...prev, hpMax: val }))}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer",
                      dummyCfg.hpMax === val
                        ? "border-amber-400 bg-amber-500/20 text-amber-200"
                        : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30",
                    )}
                  >
                    {fmtCompactHp(val)}
                  </button>
                ))}
              </div>
            </div>

            {/* DEF */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-300 block">
                Giáp
              </label>
              <input
                type="number"
                min={0}
                step={25}
                value={dummyCfg.def}
                onChange={(e) => updateDummyNumber("def", e.target.value, 0)}
                className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#78cca1]"
              />
              <div className="flex flex-wrap gap-1">
                {[0, 100, 300, 600].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDummyCfg(prev => ({ ...prev, def: val }))}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer",
                      dummyCfg.def === val
                        ? "border-[#78cca1] bg-[#78cca1]/20 text-[#9ae0bc]"
                        : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30",
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            {/* RES */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-300 block">
                Kháng Phép
              </label>
              <input
                type="number"
                min={0}
                step={25}
                value={dummyCfg.res}
                onChange={(e) => updateDummyNumber("res", e.target.value, 0)}
                className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] px-2 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#7ab6e8]"
              />
              <div className="flex flex-wrap gap-1">
                {[0, 100, 300, 600].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setDummyCfg(prev => ({ ...prev, res: val }))}
                    className={cn(
                      "px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums border cursor-pointer",
                      dummyCfg.res === val
                        ? "border-[#7ab6e8] bg-[#7ab6e8]/20 text-[#b8dbf5]"
                        : "border-white/10 bg-white/5 text-slate-300 hover:border-white/30",
                    )}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            {/* Row selection */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-300 block">
                Hàng
              </label>
              <div className="grid grid-cols-2 gap-1">
                {(["front", "back"] as BattleRow[]).map(row => (
                  <button
                    key={row}
                    type="button"
                    onClick={() => setDummyCfg(prev => ({ ...prev, row }))}
                    className={cn(
                      "h-7 rounded-md border text-[11px] font-semibold cursor-pointer",
                      dummyCfg.row === row
                        ? "border-amber-400 bg-amber-500/20 text-amber-100"
                        : "border-white/15 bg-[#0e1322] text-slate-300 hover:border-white/30",
                    )}
                  >
                    {row === "front" ? "Trước" : "Sau"}
                  </button>
                ))}
              </div>
            </div>

            {/* Auto-heal toggle */}
            <div className="space-y-1">
              <label className="text-[10px] font-semibold text-slate-300 block">
                Tự hồi máu
              </label>
              <button
                type="button"
                onClick={() => setDummyCfg(prev => ({ ...prev, autoHeal: !prev.autoHeal }))}
                className={cn(
                  "w-full h-7 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors",
                  dummyCfg.autoHeal
                    ? "border-emerald-400/70 bg-emerald-500/20 text-emerald-200"
                    : "border-rose-400/50 bg-rose-500/15 text-rose-200",
                )}
              >
                {dummyCfg.autoHeal ? "Bật" : "Tắt"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-white/10">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                playSound("ui_click")
                onSpawnDummy({ ...dummyCfg, side: "enemy" })
              }}
              className="h-7 px-3 text-[11px] border-rose-400/60 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30"
            >
              Triệu hồi Địch
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                playSound("ui_click")
                onSpawnDummy({ ...dummyCfg, side: "player" })
              }}
              className="h-7 px-3 text-[11px] border-sky-400/60 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30"
            >
              Triệu hồi Đồng minh
            </Button>
          </div>
        </div>
      )}

      {/* Bot Hero Selector Drawer */}
      {openPanel === "bot" && (
        <div className="mt-2 rounded-xl border border-[#7ab6e8]/45 bg-[#151c2f] p-2.5 sm:p-3 shadow-2xl space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <p className="font-combat-title text-xs font-bold text-[#b8dbf5] flex items-center gap-1.5">
                <Bot className="size-3.5 text-[#7ab6e8]" />
                Đối Thủ ({calibration.botCount})
              </p>
              <p className="text-[10px] text-slate-300 tabular-nums">
                Máu ~{calibration.targetTotalHp.toLocaleString()} · Giáp ~{calibration.targetAvgDef} · Kháng Phép ~{calibration.targetAvgRes} · Tốc Độ ~{calibration.targetAvgSpd}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenPanel("none")}
              className="p-1 rounded hover:bg-white/10 text-slate-300 hover:text-white"
              aria-label="Đóng bảng chọn đối thủ"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="size-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={botSearch}
                onChange={(e) => setBotSearch(e.target.value)}
                placeholder="Tìm tên tướng, vai trò, độ hiếm..."
                className="w-full h-7 rounded-md border border-white/15 bg-[#0e1322] pl-7 pr-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#7ab6e8]"
              />
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                playSound("ui_click")
                const nextCfg = { heroTemplateId: "random" }
                setBotCfg(nextCfg)
                onSpawnBot(nextCfg)
                setOpenPanel("none")
              }}
              className={cn(
                "h-7 px-2.5 text-[11px] font-semibold whitespace-nowrap",
                botCfg.heroTemplateId === "random"
                  ? "border-amber-400 bg-amber-500/20 text-amber-100"
                  : "border-white/20 bg-[#1a2238] text-slate-100 hover:border-amber-300",
              )}
            >
              <Shuffle className="size-3 mr-1 text-amber-300" />
              Ngẫu nhiên
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-1.5 max-h-44 overflow-y-auto pr-1">
            {filteredBotHeroes.map(h => {
              const selected = botCfg.heroTemplateId === h.id
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    playSound("ui_click")
                    const nextCfg = { heroTemplateId: h.id }
                    setBotCfg(nextCfg)
                    onSpawnBot(nextCfg)
                    setOpenPanel("none")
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
      )}
    </div>
  )
}
