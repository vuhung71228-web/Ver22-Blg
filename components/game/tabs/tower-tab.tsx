"use client"

import { useGameSelector, useGameActions } from "@/lib/game/state/store"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { RARITY_TEXT_CLASS, RARITY_BG_CLASS } from "@/lib/game/data/rarity"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieCornerOrnaments, IndieFlourishDivider } from "@/components/game/indie-art"
import { resolveHeroAvatarSrc, getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import {
  Castle, Swords, Trophy, FlameKindling, ArrowUp, Flag, Compass,
} from "lucide-react"

export function TowerTab() {
  const towerState = useGameSelector(s => s.towerState)
  const towerRecord = useGameSelector(s => s.towerRecord)
  const heroes = useGameSelector(s => s.heroes)
  const team = useGameSelector(s => s.team)
  const towerClaimedMilestones = useGameSelector(s => s.towerClaimedMilestones ?? [])
  const { towerStartRun, towerStartFloorCombat, towerGiveUp } = useGameActions()
  const { playSound } = useSound()

  const teamHeroes = team.map(id => id ? heroes.find(h => h.uid === id) : null)
  const hasTeam = teamHeroes.some(Boolean)
  const isInRun = !!towerState

  function floorDesc(floor: number): string {
    if (floor <= 5) return "Khởi đầu — Chỉ có kẻ địch Phổ Thông"
    if (floor <= 15) return "Cấp trung — Bắt đầu xuất hiện kẻ địch Hiếm"
    if (floor <= 30) return "Cấp cao — Kẻ địch Sử Thi xuất hiện"
    if (floor <= 50) return "Huyền Thoại — Kẻ địch Huyền Thoại xuất hiện"
    if (floor <= 70) return "Thần Thoại — Kẻ địch Thần Thoại & Thiên Giới cực hiếm"
    if (floor <= 100) return "Thiên Giới — Kẻ địch Thiên Giới xuất hiện thường xuyên hơn"
    return "SIÊU THẦN — Thiên Giới tràn ngập chiến trường!"
  }

  function floorColor(floor: number): string {
    if (floor <= 5) return "text-[#6ec89a]"
    if (floor <= 15) return "text-[#7ab6e8]"
    if (floor <= 30) return "text-amber-300"
    if (floor <= 50) return "text-[#e0715b]"
    if (floor <= 80) return "text-rarity-legendary"
    return "text-rarity-celestial"
  }

  const milestones = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
  const claimedMilestones = towerClaimedMilestones

  function milestoneReward(floor: number): string {
    const tier = Math.floor(floor / 10)
    return `+${(500 * tier + 200).toLocaleString()}🪙 · +${10 * tier}💎`
  }

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="tower"
        compact
        title="Tháp Vô Tận"
        icon={<Castle className="size-4" />}
        right={
          <div className="flex items-center gap-2 text-xs rounded-lg border border-[#c79a4b]/45 bg-[#151824]/90 px-3 py-1.5 shrink-0">
            <Trophy className="size-4 text-[#e2b154]" />
            <span className="text-[#b9b4aa]">Kỷ lục:</span>
            <span className="font-display font-bold text-[#f4ecd8] tabular-nums">
              {towerRecord > 0 ? `Tầng ${towerRecord}` : "Chưa có"}
            </span>
          </div>
        }
      />

      {/* Horizontal 2-Column Spire Cockpit */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
        {/* Left: Illustrated Spire Ascent + Milestones */}
        <div className="md:col-span-7 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          {isInRun ? (
            <IndieSceneCard
              art="spireCitadel"
              tone="brass"
              eyebrow="Đang Leo Tháp"
              title={`Thử Thách Tầng ${towerState.floor}`}
              subtitle={floorDesc(towerState.floor)}
              heightClass="min-h-[185px] lg:min-h-[245px]"
              rightSlot={
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#e2b154] border border-[#c79a4b]/40 bg-[#141724]/85 rounded px-2 py-0.5">
                  Đang Chiến Dịch
                </span>
              }
              footerSlot={
                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <button
                    onClick={() => { playSound("ui_click"); towerGiveUp() }}
                    className="btn-crimson flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-sans font-semibold cursor-pointer"
                  >
                    <Flag className="size-4" />
                    Bỏ Cuộc
                  </button>
                  <button
                    onClick={() => { playSound("ui_click"); towerStartFloorCombat() }}
                    className="btn-gold flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs sm:text-sm font-sans font-semibold cursor-pointer"
                  >
                    <Swords className="size-4" />
                    Chiến Đấu Tầng {towerState.floor}
                  </button>
                </div>
              }
            >
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center my-1">
                <div className="sm:col-span-5 flex flex-col items-center justify-center rounded-xl border border-[#c79a4b]/45 bg-[#121522]/88 py-4 px-3 text-center">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#b9b4aa]">Tầng Hiện Tại</p>
                  <p className={cn("font-display font-bold text-5xl mt-1 tabular-nums drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]", floorColor(towerState.floor))}>
                    {towerState.floor}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-[#c7c0b2] tabular-nums">
                    <ArrowUp className="size-3 text-[#e2b154]" />
                    <span>Sức mạnh địch ~{Math.round(towerState.floor * 2)}×</span>
                  </div>
                </div>
                <div className="sm:col-span-7 space-y-2 rounded-xl border border-[#c79a4b]/25 bg-[#121522]/82 p-3">
                  <div className="flex items-center gap-2 text-xs text-[#f4ecd8]">
                    <FlameKindling className="size-4 text-[#e2b154] shrink-0" />
                    <span className="font-semibold">Thông Tin Tầng Tháp</span>
                  </div>
                  {towerState.floor % 10 === 0 && !claimedMilestones.includes(towerState.floor) ? (
                    <p className="text-xs text-[#e2b154] font-semibold leading-snug">
                      ⭐ CỘT MỐC ĐẶC BIỆT! Thắng tầng này để nhận: {milestoneReward(towerState.floor)}
                    </p>
                  ) : towerState.floor % 10 === 0 && claimedMilestones.includes(towerState.floor) ? (
                    <p className="text-xs text-[#6ec89a]">✓ Đã nhận thưởng cột mốc tầng này</p>
                  ) : (
                    <p className="text-xs text-[#c7c0b2] leading-snug">
                      Cột mốc phần thưởng kế tiếp ở <strong className="text-[#f4ecd8]">Tầng {Math.ceil(towerState.floor / 10) * 10}</strong>.
                    </p>
                  )}

                </div>
              </div>
            </IndieSceneCard>
          ) : (
            <IndieSceneCard
              art="spireCitadel"
              tone="brass"
              eyebrow="Cổng Tháp Vô Tận"
              title="Khởi Hành Chinh Phục Đỉnh Tháp"
              heightClass="min-h-[185px] lg:min-h-[245px]"
              rightSlot={
                <span className="text-[11px] text-[#c7c0b2] inline-flex items-center gap-1">
                  <Compass className="size-3.5 text-[#e2b154]" />
                  {teamHeroes.filter(Boolean).length}/6 vị trí
                </span>
              }
              footerSlot={
                <button
                  onClick={() => { playSound("ui_click"); towerStartRun() }}
                  disabled={!hasTeam}
                  className={cn(
                    "w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-sans font-bold text-sm transition-colors",
                    hasTeam
                      ? "btn-gold cursor-pointer"
                      : "bg-[#1a1e2e] text-[#7f7a70] border border-[#c79a4b]/20 cursor-not-allowed"
                  )}
                >
                  <Castle className="size-4" />
                  Bắt Đầu Leo Tháp
                </button>
              }
            >
              <div className="rounded-xl border border-[#c79a4b]/25 bg-[#121522]/85 p-3">
                <p className="text-[10px] uppercase tracking-[0.16em] text-[#b9b4aa] mb-2 font-sans font-bold">
                  Đội Hình Xuất Trận
                </p>
                {hasTeam ? (
                  <div className="flex flex-wrap gap-2">
                    {teamHeroes.map((hero, i) => {
                      if (!hero) {
                        return (
                          <div
                            key={i}
                            className="w-16 h-16 rounded-lg border border-dashed border-[#c79a4b]/30 bg-[#151824]/70 grid place-items-center"
                          >
                            <span className="text-[#8e887d] text-[10px]">Trống</span>
                          </div>
                        )
                      }
                      const tpl = HEROES_BY_ID[hero.templateId]
                      if (!tpl) return null
                      const avatarSrc = resolveHeroAvatarSrc(tpl.id)
                      return (
                        <div
                          key={i}
                          className={cn(
                            "w-16 h-16 rounded-lg border-2 flex flex-col items-center justify-center text-center p-1 relative overflow-hidden bg-[#151824]",
                            RARITY_BG_CLASS[tpl.rarity]
                          )}
                        >
                          {avatarSrc ? (
                            <div className="size-8 rounded-full overflow-hidden border border-[#c79a4b]/40 mb-0.5 shrink-0 bg-[#0d1018]">
                              <img
                                src={avatarSrc}
                                alt={tpl.name}
                                referrerPolicy="no-referrer"
                                className={getHeroAvatarImgClass(tpl.id)}
                              />
                            </div>
                          ) : null}
                          <p className={cn("font-sans text-[10px] font-bold leading-tight truncate w-full", RARITY_TEXT_CLASS[tpl.rarity])}>
                            {tpl.name.split(" ")[0]}
                          </p>
                          <p className="text-[10px] text-[#c7c0b2] tabular-nums">Cấp {hero.level}</p>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-[#e0715b]">
                    ⚠ Chưa có anh hùng trong đội. Hãy vào tab Chiến Đấu để chọn đội hình.
                  </p>
                )}
              </div>
            </IndieSceneCard>
          )}

          {/* Milestone Strip */}
          <div className="indie-parchment-panel relative rounded-xl border border-[#c79a4b]/35 p-3.5 space-y-2.5 shrink-0">
            <IndieCornerOrnaments tone="brass" />
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#e2b154] font-sans font-bold">
                Cột Mốc Phần Thưởng
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {milestones.map(m => {
                const claimed = claimedMilestones.includes(m)
                const reached = towerRecord >= m
                return (
                  <div
                    key={m}
                    title={milestoneReward(m)}
                    className={cn(
                      "px-2 py-1.5 rounded-lg border text-[10px] font-mono font-bold flex flex-col items-center gap-0.5 tabular-nums transition-colors",
                      claimed
                        ? "bg-[#6ec89a]/15 border-[#6ec89a]/55 text-[#6ec89a]"
                        : reached
                          ? "bg-[#e2b154]/18 border-[#e2b154]/60 text-[#f8f1e0]"
                          : "bg-[#121522]/85 border-[#c79a4b]/20 text-[#9f998d]"
                    )}
                  >
                    <span>{claimed ? "✓ " : reached ? "! " : ""}Tầng {m}</span>
                    <span className="text-[10px] opacity-85">{milestoneReward(m)}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Right: Difficulty Table + Best Record */}
        <div className="md:col-span-5 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">

          <div className="indie-parchment-panel relative rounded-xl border border-[#c79a4b]/30 p-3.5 space-y-2 shrink-0">
            <p className="font-sans text-xs font-bold uppercase tracking-[0.14em] text-[#e2b154]">
              Phân Bậc Độ Khó
            </p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {[
                { range: "1–5", label: "Dễ", color: "text-[#6ec89a]" },
                { range: "6–15", label: "Trung bình", color: "text-[#7ab6e8]" },
                { range: "16–30", label: "Khó", color: "text-[#e2b154]" },
                { range: "31–50", label: "Cực khó", color: "text-[#e0715b]" },
                { range: "51–80", label: "Huyền thoại", color: "text-rarity-legendary" },
                { range: "81+", label: "Siêu thần", color: "text-rarity-celestial" },
              ].map(d => (
                <div key={d.range} className="flex justify-between items-center py-1 border-b border-[#c79a4b]/15">
                  <span className="text-[#b9b4aa] font-mono">Tầng {d.range}</span>
                  <span className={cn("font-sans font-semibold", d.color)}>{d.label}</span>
                </div>
              ))}
            </div>
          </div>

          {towerRecord > 0 && (
            <div className="relative rounded-xl border border-[#e2b154]/45 bg-[#191c2b] p-3.5 text-center shrink-0">
              <IndieCornerOrnaments tone="brass" />
              <Trophy className="size-5 text-[#e2b154] mx-auto mb-1" />
              <p className="font-sans text-[11px] font-semibold uppercase tracking-wider text-[#b9b4aa]">Kỷ lục chinh phục</p>
              <p className="font-display text-2xl font-bold text-[#f8f1e0] tabular-nums">Tầng {towerRecord}</p>
              <p className="text-[10px] text-[#c7c0b2] mt-0.5">{floorDesc(towerRecord)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
