"use client"

import { useState } from "react"
import { useGameSelector, useGameActions } from "@/lib/game/state/store"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieCornerOrnaments } from "@/components/game/indie-art"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { Sparkles, Plus, Brain, Sword, Shield, Heart, RotateCcw, GitBranch } from "lucide-react"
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

type StepMode = 1 | 5 | 10 | "max"

export function StatsTab() {
  const playerStats = useGameSelector(s => s.playerStats)
  const statPoints = useGameSelector(s => s.statPoints)
  const skillPoints = useGameSelector(s => s.skillPoints)
  const gold = useGameSelector(s => s.gold)
  const { dispatch, resetPlayerStats } = useGameActions()
  const { playSound } = useSound()
  const [stepMode, setStepMode] = useState<StepMode>(1)

  const ps = playerStats
  const totalSpent = Math.round(
    ps.attackBonus / 4 +
    ps.defenseBonus / 4 +
    ps.hpBonus / 30 +
    ps.magicBonus / 5 +
    ps.speedBonus / 2 +
    ps.critBonus,
  )
  const resetGoldCost = 1000 + totalSpent * 50

  const STATS: {
    key: keyof typeof ps
    label: string
    color: string
    boxCls: string
    perPoint: number
    pctMode: boolean
    icon: React.ReactNode
  }[] = [
    { key: "attackBonus", label: "Công Vật Lý", color: "text-[#e0715b]", boxCls: "border-[#e0715b]/35 bg-[#1b1520]", perPoint: 4, pctMode: true, icon: <Sword className="size-4" /> },
    { key: "magicBonus", label: "Công Phép", color: "text-[#7ab6e8]", boxCls: "border-[#7ab6e8]/35 bg-[#141a28]", perPoint: 5, pctMode: true, icon: <Brain className="size-4" /> },
    { key: "defenseBonus", label: "Phòng Thủ", color: "text-[#6ec89a]", boxCls: "border-[#6ec89a]/35 bg-[#131e1c]", perPoint: 4, pctMode: true, icon: <Shield className="size-4" /> },
    { key: "hpBonus", label: "Sinh Lực", color: "text-[#6ec89a]", boxCls: "border-[#6ec89a]/35 bg-[#131e1c]", perPoint: 30, pctMode: true, icon: <Heart className="size-4" /> },
    { key: "speedBonus", label: "Tốc Độ", color: "text-[#f2ebd8]", boxCls: "border-[#f2ebd8]/25 bg-[#151824]", perPoint: 2, pctMode: false, icon: <Sparkles className="size-4" /> },
    { key: "critBonus", label: "Chí Mạng", color: "text-[#e2b154]", boxCls: "border-[#e2b154]/35 bg-[#1d1a16]", perPoint: 1, pctMode: false, icon: <Sparkles className="size-4" /> },
  ]

  const resolveAmount = () => {
    if (statPoints <= 0) return 0
    if (stepMode === "max") return statPoints
    return Math.min(stepMode, statPoints)
  }

  const nextAmount = resolveAmount()

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="stats"
        compact
        title="Hồ Sơ Chỉ Huy"
        icon={<Sparkles className="size-4" />}
        right={
          <div className="flex flex-wrap items-center gap-2 text-xs rounded-lg border border-[#c79a4b]/35 bg-[#151824]/90 px-3 py-1.5 tabular-nums">
            <span className="text-[#e2b154] font-semibold">Chỉ số: {statPoints}</span>
            <span className="text-[#c79a4b]/45" aria-hidden>·</span>
            <span className="text-[#6ec89a] font-semibold">Kỹ năng: {skillPoints}</span>
          </div>
        }
      />

      {/* Horizontal Commander's Study */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5">
        {/* Left: Commander Ledger & Stat Allocation */}
        <Card className="md:col-span-7 indie-parchment-panel relative border-[#c79a4b]/40 flex flex-col">
          <IndieCornerOrnaments tone="brass" />
          <CardHeader className="py-3 px-4 border-b border-[#c79a4b]/20">
            <CardTitle className="font-display text-sm sm:text-base flex flex-wrap items-center justify-between gap-2 text-[#f8f1e0]">
              <span>Sổ Tay Chỉ Huy</span>
              <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/35 bg-[#121522]/90 p-0.5 text-[11px]">
                <span className="px-1.5 text-[10px] text-[#b9b4aa] font-sans font-normal">Mỗi lần:</span>
                {([
                  [1, "+1"],
                  [5, "+5"],
                  [10, "+10"],
                  ["max", "Tối đa"],
                ] as const).map(([val, label]) => (
                  <button
                    key={String(val)}
                    type="button"
                    onClick={() => {
                      playSound("ui_click")
                      setStepMode(val)
                    }}
                    className={cn(
                      "px-2 py-0.5 rounded font-mono font-bold transition-colors cursor-pointer",
                      stepMode === val
                        ? "bg-[#e2b154]/25 text-[#f8de7e] border border-[#e2b154]/50"
                        : "text-[#cfc7b8] hover:text-[#f8f1e0]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[#e2b154]/45 bg-[#1b1926] p-3 flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[#e2b154] font-bold">Điểm khả dụng</p>
                  <p className="text-[10px] text-[#c7c0b2]">Lên cấp +3 chỉ số · +1 kỹ năng</p>
                </div>
                <p className="font-display text-3xl font-extrabold text-[#f8f1e0] tabular-nums">{statPoints}</p>
              </div>
              <div className="rounded-xl border border-[#c79a4b]/35 bg-[#161824] p-3 flex flex-col justify-between gap-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#d7cfc0]">
                  <span className="text-[10px] uppercase tracking-wider text-[#e2b154] font-bold">Tẩy Điểm Chỉ Số</span>
                  <span className="tabular-nums text-[#e2b154] font-bold">
                    {resetGoldCost.toLocaleString()}🪙
                  </span>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full h-7 text-xs border-[#c79a4b]/50 bg-[#1c1f2e] text-[#f4ecd8] hover:bg-[#c79a4b]/20"
                      disabled={totalSpent <= 0 || gold < resetGoldCost}
                      onClick={() => playSound("ui_click")}
                    >
                      <RotateCcw className="size-3 mr-1.5 text-[#e2b154]" />
                      Đặt lại ({totalSpent} điểm)
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="font-fantasy">
                        Tẩy toàn bộ {totalSpent} điểm chỉ số?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Bạn sẽ tốn <strong className="text-[#e2b154]">{resetGoldCost.toLocaleString()} vàng</strong> và nhận lại toàn bộ {totalSpent} điểm để phân bổ lại từ đầu.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel onClick={() => playSound("ui_click")}>Hủy</AlertDialogCancel>
                      <AlertDialogAction onClick={() => { playSound("coin"); resetPlayerStats() }}>
                        Xác Nhận Tẩy
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                {totalSpent > 0 && gold < resetGoldCost && (
                  <p className="text-[10px] text-[#e0715b] tabular-nums">
                    Thiếu {(resetGoldCost - gold).toLocaleString()}🪙
                  </p>
                )}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2">
              {STATS.map((s) => (
                <div key={s.key} className={cn("flex items-center justify-between gap-2 rounded-xl border p-2.5", s.boxCls)}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={s.color}>{s.icon}</span>
                    <div className="min-w-0">
                      <p className={cn("text-xs font-sans font-bold truncate", s.color)}>{s.label}</p>
                      <p className="text-[10px] text-[#c7c0b2] tabular-nums">
                        {s.pctMode
                          ? `+2%/điểm · Đã nâng: ${ps[s.key] / s.perPoint}`
                          : `+${s.perPoint}/điểm · Hiện: +${ps[s.key]}`}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    className={statPoints > 0 ? "btn-gold h-7 px-2.5 shrink-0 font-mono text-xs" : "h-7 px-2.5 shrink-0 font-mono text-xs"}
                    disabled={statPoints <= 0}
                    onClick={() => {
                      playSound("levelup")
                      dispatch({ type: "INC_STAT", key: s.key, amount: nextAmount })
                    }}
                    aria-label={`Tăng ${s.label}`}
                  >
                    <Plus className="size-3 mr-0.5" />
                    {nextAmount > 0 ? nextAmount : 1}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Right: Guild Study Diorama & Star Chart Guide */}
        <div className="md:col-span-5 flex flex-col gap-2.5">
          <IndieSceneCard
            art="guildStudy"
            tone="jade"
            eyebrow="Thư Phòng Thiên Phú"
            title={`${skillPoints} Điểm Kỹ Năng`}
            heightClass="min-h-[120px]"
            rightSlot={
              <div className="size-12 rounded-xl border border-[#6ec89a]/45 bg-[#12191c]/90 flex items-center justify-center">
                <GitBranch className="size-5 text-[#6ec89a]" />
              </div>
            }
          />
        </div>
      </div>
    </div>
  )
}
