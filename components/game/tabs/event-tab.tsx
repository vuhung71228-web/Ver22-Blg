"use client"

import { useGameSelector, useDayClock, GAME_EVENTS } from "@/lib/game/state/store"
import type { GameEventId } from "@/lib/game/types"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieEmptyVignette, IndieCornerOrnaments } from "@/components/game/indie-art"
import { Calendar } from "lucide-react"

const RARITY_COLORS: Record<string, string> = {
  uncommon: "from-[#142420] to-[#121622] border-[#6ec89a]/45",
  rare:     "from-[#132030] to-[#121622] border-[#7ab6e8]/45",
  epic:     "from-[#22162b] to-[#121622] border-[#e2b154]/55",
}
const RARITY_TEXT: Record<string, string> = {
  uncommon: "text-[#6ec89a]",
  rare:     "text-[#7ab6e8]",
  epic:     "text-[#e2b154]",
}
const RARITY_LABEL_VI: Record<string, string> = {
  uncommon: "Hiếm",
  rare:     "Quý Hiếm",
  epic:     "Sử Thi",
}

const EVENT_EFFECTS: Partial<Record<GameEventId, { label: string; color: string }[]>> = {
  blood_moon: [
    { label: "👹 Kẻ địch +25% Công & Phép", color: "text-[#e0715b]" },
    { label: "🛡️ Kẻ địch +25% Giáp & Kháng phép", color: "text-[#e2b154]" },
    { label: "❤️ Kẻ địch +25% Máu tối đa", color: "text-[#e0715b]" },
  ],
  war_economy: [
    { label: "🏪 Giá cửa hàng +25%", color: "text-[#e2b154]" },
    { label: "💫 Giá triệu hồi anh hùng +25%", color: "text-[#e2b154]" },
    { label: "💸 Tiền phạt khi thua +25%", color: "text-[#e0715b]" },
  ],
  black_market: [
    { label: "🏪 Giá cửa hàng giảm 15%", color: "text-[#6ec89a]" },
    { label: "🛍️ Cơ hội mua sắm tiết kiệm nhất trong ngày", color: "text-[#6ec89a]" },
  ],
  golden_rain: [
    { label: "🪙 Vàng thưởng từ chiến đấu +30%", color: "text-[#e2b154]" },
    { label: "💰 Áp dụng cho mọi trận thắng hôm nay", color: "text-[#e2b154]" },
  ],
  gem_surge: [
    { label: "💎 Đá quý thưởng từ chiến đấu +30%", color: "text-[#7ab6e8]" },
    { label: "✨ Cơ hội tích lũy đá quý hiếm có", color: "text-[#7ab6e8]" },
  ],
  hero_blessing: [
    { label: "⚔️ Kinh nghiệm anh hùng nhận được +30%", color: "text-[#7ab6e8]" },
    { label: "📈 Anh hùng cấp thấp lên cấp nhanh hơn", color: "text-[#7ab6e8]" },
  ],
  ancient_curse: [
    { label: "💀 Kẻ địch +20% Công", color: "text-[#e0715b]" },
    { label: "🛡️ Đội ta -10% Giáp", color: "text-[#e2b154]" },
    { label: "🏆 Thắng được → vàng +15%", color: "text-[#e2b154]" },
  ],
  double_drop: [
    { label: "📦 Vật phẩm rơi từ chiến đấu ×2", color: "text-[#7ab6e8]" },
    { label: "🎁 Thời điểm vàng để săn trang bị", color: "text-[#7ab6e8]" },
  ],
  training_day: [
    { label: "🏋️ Chi phí huấn luyện anh hùng -50%", color: "text-[#6ec89a]" },
    { label: "📚 Huấn luyện cấp tốc giảm nửa giá", color: "text-[#6ec89a]" },
  ],
  celestial_gate: [
    { label: "🌌 Tỉ lệ Huyền Thoại +30% khi triệu hồi", color: "text-[#e2b154]" },
    { label: "✨ Tỉ lệ Thần Thoại +30% khi triệu hồi", color: "text-[#e8a87c]" },
    { label: "🚪 Cổng Thiên Giới chỉ mở 1 ngày", color: "text-[#7ab6e8]" },
  ],
  merchant_caravan: [
    { label: "🛒 Cửa hàng bày thêm nhiều hàng hóa", color: "text-[#e2b154]" },
    { label: "🐪 Giá mua giảm 10% hôm nay", color: "text-[#e2b154]" },
  ],
  cursed_moon: [
    { label: "🌑 Mỗi trận thua mất thêm 20% vàng", color: "text-[#e0715b]" },
    { label: "😈 Hãy cân nhắc đội hình trước khi xung trận", color: "text-[#e0715b]" },
  ],
  bounty_hunt: [
    { label: "🏹 Mỗi trận thắng +25% vàng thưởng", color: "text-[#6ec89a]" },
    { label: "💰 Ngày lý tưởng để cày ngân khố", color: "text-[#e2b154]" },
  ],
  exp_festival: [
    { label: "🎉 Kinh nghiệm Chỉ Huy nhận được +30%", color: "text-[#7ab6e8]" },
    { label: "📚 Lên cấp chỉ huy nhanh vượt bậc", color: "text-[#7ab6e8]" },
  ],
  storm_of_chaos: [
    { label: "🌀 Kẻ địch mạnh hơn ngẫu nhiên 10–50%", color: "text-[#e0715b]" },
    { label: "💥 Nhưng thắng → vàng & Kinh nghiệm +50%!", color: "text-[#e2b154]" },
    { label: "⚠️ Thử thách khắc nghiệt nhất vương quốc", color: "text-[#e2b154]" },
  ],
}

const ALL_EVENT_CHANCES: { id: GameEventId; chance: string; rarity: string }[] = [
  { id: "blood_moon",       chance: "~8%",  rarity: "uncommon" },
  { id: "war_economy",      chance: "~8%",  rarity: "uncommon" },
  { id: "golden_rain",      chance: "~8%",  rarity: "uncommon" },
  { id: "hero_blessing",    chance: "~8%",  rarity: "uncommon" },
  { id: "cursed_moon",      chance: "~8%",  rarity: "uncommon" },
  { id: "bounty_hunt",      chance: "~8%",  rarity: "uncommon" },
  { id: "training_day",     chance: "~8%",  rarity: "uncommon" },
  { id: "black_market",     chance: "~4%",  rarity: "rare" },
  { id: "gem_surge",        chance: "~4%",  rarity: "rare" },
  { id: "double_drop",      chance: "~4%",  rarity: "rare" },
  { id: "merchant_caravan", chance: "~4%",  rarity: "rare" },
  { id: "exp_festival",     chance: "~4%",  rarity: "rare" },
  { id: "ancient_curse",    chance: "~1.5%",rarity: "epic" },
  { id: "celestial_gate",   chance: "~1.5%",rarity: "epic" },
  { id: "storm_of_chaos",   chance: "~1.5%",rarity: "epic" },
]

export function EventTab() {
  const activeEvents = useGameSelector(s => s.activeEvents ?? [])
  const daysSinceLastEvent = useGameSelector(s => s.daysSinceLastEvent ?? 0)
  const { currentDay, countdown } = useDayClock()

  const droughtDays = daysSinceLastEvent
  const daysUntilGuaranteed = Math.max(0, 4 - droughtDays)
  const hasEvents = activeEvents.length > 0

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="events"
        compact
        title={`Lịch Biến Cố Vương Quốc · Ngày ${currentDay}`}
        icon={<Calendar className="size-4" />}
        right={
          <div className="flex flex-wrap items-center gap-2 text-xs rounded-lg border border-[#c79a4b]/35 bg-[#151824]/90 px-3 py-1.5 tabular-nums">
            <span className="text-[#c7c0b2]">Ngày mới: <strong className="text-[#e2b154]">{countdown}</strong></span>
            <span className="text-[#c79a4b]/45" aria-hidden>·</span>
            <span className="text-[#c7c0b2]">Đang diễn ra: <strong className="text-[#f8f1e0]">{activeEvents.length}</strong></span>
          </div>
        }
      />

      {/* Horizontal Royal Almanac Cockpit */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
        {/* Left: Royal Almanac Banner + Active Events + Pity */}
        <div className="md:col-span-5 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <IndieSceneCard
            art="guildStudy"
            tone="brass"
            eyebrow="Niên Giám Thiên Văn"
            title={daysUntilGuaranteed === 0 ? "⚡ Hôm Nay Chắc Chắn Có Biến Cố" : `Chu Kỳ Bảo Hiểm · Ngày ${droughtDays}/4`}
            heightClass="min-h-[110px]"
          >
            <div className="pt-1">
              <div className="h-2 rounded-full bg-[#0e101a] border border-[#c79a4b]/25 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#c79a4b] to-[#e2b154]"
                  style={{ width: `${Math.min(100, (droughtDays / 4) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-[#b9b4aa] mt-1 tabular-nums">
                <span>0 ngày</span>
                <span>{droughtDays}/4 ngày trống</span>
                <span>Ngày 5: Chắc chắn</span>
              </div>
            </div>
          </IndieSceneCard>

          {hasEvents ? (
            <div className="space-y-2.5 shrink-0">
              <p className="text-xs font-display font-bold text-[#e2b154] uppercase tracking-wider">
                Biến Cố Đang Diễn Ra ({activeEvents.length})
              </p>
              {activeEvents.map(ae => {
                const ev = GAME_EVENTS[ae.eventId]
                const effects = EVENT_EFFECTS[ae.eventId] ?? []
                const colors = RARITY_COLORS[ev.rarity]
                const toneText = RARITY_TEXT[ev.rarity]
                return (
                  <div
                    key={ae.eventId}
                    className={`relative rounded-xl border bg-gradient-to-br ${colors} p-3.5 space-y-2 shadow-lg`}
                  >
                    <IndieCornerOrnaments tone="brass" />
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <div className="size-10 rounded-xl border border-[#c79a4b]/40 bg-[#121522] flex items-center justify-center shrink-0">
                          <span className="text-xl">{ev.icon}</span>
                        </div>
                        <div>
                          <div className="font-display font-bold text-[#f8f1e0] leading-tight text-sm">
                            {ev.name}
                          </div>
                          <div className="text-[11px] text-[#b9b4aa] mt-0.5">
                            <span className={toneText}>{RARITY_LABEL_VI[ev.rarity]}</span>
                            <span className="mx-1 text-[#c79a4b]/50" aria-hidden>·</span>
                            <span className="tabular-nums">Ngày {ae.dayRolled}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="text-frame-lore px-3 py-2">
                      <p className="text-xs text-[#dfd8c8] leading-relaxed">{ev.description}</p>
                    </div>
                    <div className="text-frame-prose px-2.5 py-2 space-y-0.5">
                      {effects.map((eff, i) => (
                        <div key={i} className={`text-[11px] font-medium ${eff.color}`}>
                          {eff.label}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <IndieEmptyVignette
              variant="compass"
              title="Hôm Nay Không Có Biến Cố"
            />
          )}
        </div>

        {/* Right: Royal Almanac Compendium Grid */}
        <div className="md:col-span-7 flex flex-col lg:min-h-0">
          <p className="text-xs font-display font-bold text-[#e2b154] uppercase tracking-wider mb-2 shrink-0">
            Biên Niên Biến Cố ({ALL_EVENT_CHANCES.length})
          </p>
          <div className="grid sm:grid-cols-2 gap-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 content-start">
            {ALL_EVENT_CHANCES.map(({ id, chance }) => {
              const ev = GAME_EVENTS[id]
              const effects = EVENT_EFFECTS[id] ?? []
              const isActive = activeEvents.some(ae => ae.eventId === id)
              const toneText = RARITY_TEXT[ev.rarity]
              return (
                <div
                  key={id}
                  className={`rounded-xl border p-3 space-y-1.5 transition-colors ${
                    isActive
                      ? "border-[#e2b154]/65 bg-[#221d16]"
                      : "border-[#c79a4b]/22 bg-[#151824]/90"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="size-7 rounded-lg bg-[#111420] border border-[#c79a4b]/30 flex items-center justify-center text-base shrink-0">
                        {ev.icon}
                      </span>
                      <span className="text-xs font-display font-semibold text-[#f4ecd8] truncate">{ev.name}</span>
                    </div>
                    <div className="text-[10px] shrink-0 tabular-nums">
                      <span className={toneText}>{RARITY_LABEL_VI[ev.rarity]}</span>
                      <span className="mx-1 text-[#c79a4b]/50" aria-hidden>·</span>
                      <span className="text-[#e2b154]">{chance}</span>
                    </div>
                  </div>
                  <div className="text-frame-prose px-2.5 py-1.5 space-y-0.5">
                    {effects.map((eff, i) => (
                      <p key={i} className="text-[10.5px] text-[#cfc7b8] leading-snug">{eff.label}</p>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
