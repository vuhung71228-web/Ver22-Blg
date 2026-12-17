"use client"

import { useMemo } from "react"
import { useGameSelector, useGameActions } from "@/lib/game/state/store"
import {
  DIFFICULTY_LABEL, DIFFICULTY_BADGE,
  getObjectiveProgress,
  checkObjectiveCompletion,
} from "@/lib/game/data/quests"
import type { Quest } from "@/lib/game/data/quests"
import { RARITY_LABEL } from "@/lib/game/data/rarity"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieEmptyVignette, IndieCornerOrnaments } from "@/components/game/indie-art"
import {
  Scroll, RefreshCw, CheckCircle2, CircleDashed, Sword, Trophy, Star,
  Zap, Users, Shield, Target, TrendingUp, Flame, Crown, Clock,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"

function ObjectiveIcon({ type }: { type: string }) {
  const cls = "size-4 shrink-0"
  let icon: React.ReactNode
  let frame = "border-[#c79a4b]/30 bg-[#121522]"
  switch (type) {
    case "kill_total": icon = <Sword className={cn(cls, "text-[#e0715b]")} />; frame = "border-[#e0715b]/45 bg-[#e0715b]/12"; break
    case "kill_streak": icon = <Flame className={cn(cls, "text-amber-300")} />; frame = "border-amber-400/45 bg-amber-500/12"; break
    case "kill_monster_rarity": icon = <Star className={cn(cls, "text-[#e2b154]")} />; frame = "border-[#e2b154]/45 bg-[#e2b154]/12"; break
    case "reach_stage": icon = <TrendingUp className={cn(cls, "text-[#7ab6e8]")} />; frame = "border-[#7ab6e8]/45 bg-[#7ab6e8]/12"; break
    case "win_no_deaths": icon = <Shield className={cn(cls, "text-[#6ec89a]")} />; frame = "border-[#6ec89a]/45 bg-[#6ec89a]/12"; break
    case "own_hero_rarity": icon = <Crown className={cn(cls, "text-[#e2b154]")} />; frame = "border-[#e2b154]/45 bg-[#e2b154]/12"; break
    case "own_hero_role": icon = <Users className={cn(cls, "text-[#7ab6e8]")} />; frame = "border-[#7ab6e8]/45 bg-[#7ab6e8]/12"; break
    case "own_hero_origin": icon = <Zap className={cn(cls, "text-[#7ab6e8]")} />; frame = "border-[#7ab6e8]/45 bg-[#7ab6e8]/12"; break
    case "collect_gold": icon = <Trophy className={cn(cls, "text-[#e2b154]")} />; frame = "border-[#e2b154]/45 bg-[#e2b154]/12"; break
    case "level_hero": icon = <TrendingUp className={cn(cls, "text-[#6ec89a]")} />; frame = "border-[#6ec89a]/45 bg-[#6ec89a]/12"; break
    case "win_consecutive": icon = <Target className={cn(cls, "text-[#e0715b]")} />; frame = "border-[#e0715b]/45 bg-[#e0715b]/12"; break
    case "recruit_total": icon = <Users className={cn(cls, "text-[#7ab6e8]")} />; frame = "border-[#7ab6e8]/45 bg-[#7ab6e8]/12"; break
    default: icon = <CircleDashed className={cls} />; break
  }
  return (
    <div className={cn("size-9 rounded-lg border flex items-center justify-center shrink-0 shadow-inner", frame)}>
      {icon}
    </div>
  )
}

function RewardInline({ reward }: { reward: Quest["reward"] }) {
  const parts: React.ReactNode[] = []
  if (reward.gold) {
    parts.push(
      <span key="g" className="text-[#e2b154] font-semibold tabular-nums">
        +{reward.gold.toLocaleString()}🪙
      </span>
    )
  }
  if (reward.gems) {
    parts.push(
      <span key="gem" className="text-[#7ab6e8] font-semibold tabular-nums">
        +{reward.gems}💎
      </span>
    )
  }
  reward.items?.forEach((it, i) => {
    parts.push(
      <span key={`it-${i}`} className="text-[#7ab6e8] font-semibold tabular-nums">
        ×{it.quantity} Dược Phẩm
      </span>
    )
  })
  if (reward.heroRarity) {
    parts.push(
      <span key="hr" className="text-rarity-legendary font-semibold">
        Tướng {RARITY_LABEL[reward.heroRarity]}+
      </span>
    )
  }

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] border-t border-[#c79a4b]/15 pt-2">
      <span className="text-[#9f998d] uppercase tracking-wider text-[10px] font-sans font-semibold">Thưởng:</span>
      {parts.map((p, idx) => (
        <span key={idx} className="inline-flex items-center gap-1.5">
          {idx > 0 && <span className="text-[#c79a4b]/50" aria-hidden>·</span>}
          {p}
        </span>
      ))}
    </div>
  )
}

function ProgressBar({ pct, done }: { pct: number; done: boolean }) {
  return (
    <div className="w-full h-2 rounded-full bg-[#0e101a] border border-[#c79a4b]/20 overflow-hidden mt-1.5">
      <div
        className={cn(
          "h-full rounded-full transition-all duration-500",
          done
            ? "bg-gradient-to-r from-[#4da87a] to-[#6ec89a]"
            : "bg-gradient-to-r from-[#c79a4b] to-[#e2b154]"
        )}
        style={{ width: `${Math.round(pct * 100)}%` }}
      />
    </div>
  )
}

function QuestCard({ quest }: { quest: Quest }) {
  const state = useGameSelector(s => s)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const qs = state.questState
  const progress = getObjectiveProgress(quest.objective, state)
  const completed = qs ? checkObjectiveCompletion(quest.objective, state, qs) : false
  const claimed = quest.completed

  function handleClaim() {
    playSound("quest_complete")
    dispatch({ type: "CLAIM_QUEST", questId: quest.id })
  }

  return (
    <div
      className={cn(
        "relative rounded-xl border p-3.5 transition-all duration-200 flex flex-col justify-between",
        claimed
          ? "bg-[#121522]/45 border-[#c79a4b]/15 opacity-55"
          : completed
            ? "bg-[#15221e] border-[#6ec89a]/55 shadow-[0_6px_18px_rgba(34,197,94,0.14)]"
            : "bg-[#151824]/95 border-[#c79a4b]/28 hover:border-[#e2b154]/55"
      )}
    >
      <div>
        <div className="flex items-start gap-2.5 mb-1">
          <ObjectiveIcon type={quest.objective.type} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display font-bold text-sm leading-tight text-[#f4ecd8]">
                {quest.title}
              </span>
              <Badge
                variant="outline"
                className={cn("text-[10px] px-1.5 py-0 h-4 border", DIFFICULTY_BADGE[quest.difficulty])}
              >
                {DIFFICULTY_LABEL[quest.difficulty]}
              </Badge>
            </div>
            <div className="text-frame-prose px-2.5 py-1.5 mt-2">
              <p className="text-[11.5px] text-[#dfd6c3] leading-relaxed">
                {quest.description.replace(/\*\*(.*?)\*\*/g, "$1")}
              </p>
            </div>
          </div>
          <div className="shrink-0 ml-1">
            {claimed ? (
              <CheckCircle2 className="size-5 text-[#6ec89a]" />
            ) : completed ? (
              <CheckCircle2 className="size-5 text-[#6ec89a]" />
            ) : (
              <CircleDashed className="size-4 text-[#9f998d]" />
            )}
          </div>
        </div>

        {!claimed && (
          <div className="mt-2">
            <div className="flex items-center justify-between text-[11px] text-[#b9b4aa] tabular-nums">
              <span>{progress.label}</span>
              <span>{Math.round(progress.pct * 100)}%</span>
            </div>
            <ProgressBar pct={progress.pct} done={completed} />
          </div>
        )}
      </div>

      <div>
        <RewardInline reward={quest.reward} />
        {completed && !claimed && (
          <Button
            size="sm"
            className="mt-2.5 w-full btn-emerald text-xs h-8 font-sans font-semibold"
            onClick={handleClaim}
          >
            <Trophy className="size-3.5 mr-1" />
            Nhận Thưởng Ủy Thác
          </Button>
        )}
      </div>
    </div>
  )
}

export function QuestTab() {
  const state = useGameSelector(s => s)
  const { dispatch, claimAllQuests } = useGameActions()
  const { playSound } = useSound()
  const qs = state.questState

  const activeQuests = qs?.active ?? []
  const completedCount = (qs?.completed ?? []).length
  const readyToClaim = activeQuests.filter(q => {
    if (q.completed || !qs) return false
    return checkObjectiveCompletion(q.objective, state, qs)
  }).length

  const DIFF_RANK = { legendary: 0, extreme: 1, hard: 2, normal: 3, easy: 4 }
  const sortedQuests = useMemo(() => {
    return [...activeQuests].sort((a, b) => {
      const aDone = qs ? checkObjectiveCompletion(a.objective, state, qs) : false
      const bDone = qs ? checkObjectiveCompletion(b.objective, state, qs) : false
      if (aDone && !bDone) return -1
      if (!aDone && bDone) return 1
      return DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty]
    })
  }, [activeQuests, qs, state])

  const MAX_QUESTS = 10
  const emptySlots = MAX_QUESTS - activeQuests.length

  function handleFill() {
    playSound("ui_click")
    dispatch({ type: "FILL_QUESTS" })
  }

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="quests"
        compact
        title="Bảng Ủy Thác Bang Hội"
        icon={<Scroll className="size-4" />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {readyToClaim > 0 && (
              <Button
                size="sm"
                className="btn-emerald h-8 gap-1.5 text-xs font-sans font-semibold"
                onClick={() => {
                  playSound("quest_complete")
                  claimAllQuests()
                }}
              >
                <CheckCircle2 className="size-3.5" />
                Nhận Tất Cả ({readyToClaim})
              </Button>
            )}
            <div className="rounded-lg border border-[#c79a4b]/45 bg-[#151824]/90 px-2.5 py-1 text-xs flex items-center gap-1.5 tabular-nums">
              <Trophy className="size-3.5 text-[#e2b154]" />
              <span className="font-mono font-bold text-[#f8f1e0]">{completedCount} hoàn thành</span>
            </div>
            <Button
              size="sm"
              className={emptySlots > 0 ? "btn-gold h-8 gap-1.5 text-xs font-sans font-semibold" : "h-8 gap-1.5 text-xs opacity-50"}
              onClick={handleFill}
              disabled={emptySlots <= 0}
              title={emptySlots <= 0 ? "Đã đầy 10 nhiệm vụ" : `Nhận thêm ${emptySlots} nhiệm vụ mới`}
            >
              <RefreshCw className="size-3.5" />
              {emptySlots > 0 ? `Nhận Thêm (+${emptySlots})` : "Đã đầy (10/10)"}
            </Button>
          </div>
        }
      />

      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 space-y-2.5">
        {/* Guild Bounty Board Scene Strip */}
        <IndieSceneCard
          art="guildStudy"
          tone="brass"
          eyebrow="Sổ Khế Ước Bang Hội"
          title={`Bảng Niêm Yết (${activeQuests.length}/${MAX_QUESTS} Ủy Thác)`}
          subtitle={
            emptySlots > 0
              ? `Còn ${emptySlots} vị trí khế ước trống — nhận thêm để tích lũy phần thưởng nhanh hơn.`
              : "Bảng ủy thác đã kín chỗ — hãy hoàn thành để nhường chỗ cho hợp đồng mới."
          }
          heightClass="min-h-[88px]"
          rightSlot={
            qs ? (
              <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-[#c79a4b]/35 bg-[#121522]/90 px-3 py-1.5 text-xs tabular-nums text-[#d7cfc0]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="size-3 text-[#e2b154]" />
                  {activeQuests.length}/{MAX_QUESTS}
                </span>
                <span className="text-[#c79a4b]/50" aria-hidden>·</span>
                <span>Chuỗi Diệt: <strong className="text-[#e0715b]">{qs.killStreak}</strong></span>
                <span className="text-[#c79a4b]/50" aria-hidden>·</span>
                <span>Liên Thắng: <strong className="text-[#6ec89a]">{qs.consecutiveWins}</strong></span>
                <span className="text-[#c79a4b]/50" aria-hidden>·</span>
                <span>Vô Thương: <strong className="text-[#7ab6e8]">{qs.noDeathStreak}</strong></span>
              </div>
            ) : null
          }
        />

        {activeQuests.length === 0 ? (
          <IndieEmptyVignette
            variant="scroll"
            title="Bảng Ủy Thác Đang Trống"
            subtitle="Chưa có nhiệm vụ nào được niêm yết. Hãy nhận hợp đồng bang hội để kiếm vàng, đá quý và tướng hiếm."
            action={
              <Button size="sm" className="btn-gold font-sans font-semibold" onClick={handleFill}>
                <Scroll className="size-3.5 mr-1.5" />
                Nhận Nhiệm Vụ Mới
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {sortedQuests.map(q => (
              <QuestCard key={q.id} quest={q} />
            ))}
          </div>
        )}

        {/* Difficulty legend */}
        <div className="indie-parchment-panel relative rounded-xl border border-[#c79a4b]/25 px-3.5 py-2.5">
          <IndieCornerOrnaments tone="brass" />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px] text-center">
            {(["easy", "normal", "hard", "extreme", "legendary"] as const).map((d, idx) => {
              const rewards = ["~300🪙", "~600🪙 · 💎", "~1200🪙 · 💎", "~2500🪙 · Tướng", "~5000🪙 · Hiếm"]
              return (
                <div key={d} className={cn("rounded-lg px-2 py-1 border flex flex-col gap-0.5", DIFFICULTY_BADGE[d])}>
                  <span className="font-sans font-bold">{DIFFICULTY_LABEL[d]}</span>
                  <span className="text-[10px] opacity-85">{rewards[idx]}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
