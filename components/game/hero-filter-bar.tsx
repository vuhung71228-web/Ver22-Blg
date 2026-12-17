"use client"

import { cn } from "@/lib/utils"
import { ALL_ORIGINS, ORIGIN_LABEL } from "@/lib/game/data/factions"
import { RARITY_LABEL, RARITY_ORDER } from "@/lib/game/data/rarity"
import {
  DEFAULT_HERO_FILTER,
  HERO_ROLE_CHIP_LABEL,
  HERO_ROLE_FILTER_ORDER,
  HERO_SORT_OPTIONS,
  hasActiveHeroFilter,
  type HeroEquipFilter,
  type HeroFilterState,
  type HeroSortBy,
} from "@/lib/game/hero-filter"
import type { Origin, Range, Rarity, Role } from "@/lib/game/types"
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Crosshair,
  Heart,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Sword,
  X,
  Zap,
} from "lucide-react"

const ROLE_ICON: Record<Role, typeof Sword> = {
  warrior: Sword,
  tank: Shield,
  marksman: Crosshair,
  mage: Sparkles,
  assassin: Zap,
  support: Heart,
}

export function HeroFilterBar({
  value,
  onChange,
  totalCount,
  matchedCount,
  compact = false,
  availableOrigins,
}: {
  value: HeroFilterState
  onChange: (next: HeroFilterState) => void
  totalCount: number
  matchedCount: number
  compact?: boolean
  availableOrigins?: Origin[]
}) {
  const activeFilter = hasActiveHeroFilter(value)
  const originsToShow = availableOrigins && availableOrigins.length > 0 ? availableOrigins : ALL_ORIGINS

  const patch = (partial: Partial<HeroFilterState>) => onChange({ ...value, ...partial })

  return (
    <div className={cn("space-y-1.5", compact && "space-y-1")}>
      {/* Search + Sort Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative flex-1 min-w-[165px]">
          <Search className="size-3.5 text-[#b9b4aa] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={value.query}
            onChange={(e) => patch({ query: e.target.value })}
            placeholder="Tìm tướng theo tên, vai trò hoặc hệ tộc..."
            className="w-full h-7.5 pl-8 pr-7 rounded-lg bg-[#10131e] border border-[#c79a4b]/35 text-[11.5px] text-[#f5eedc] placeholder:text-[#8f8a80] focus:outline-none focus:border-[#e2b154]"
          />
          {value.query && (
            <button
              type="button"
              onClick={() => patch({ query: "" })}
              aria-label="Xóa tìm kiếm"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 size-5 rounded grid place-items-center text-[#b9b4aa] hover:text-[#f8f1e0] cursor-pointer"
            >
              <X className="size-3" />
            </button>
          )}
        </div>

        {/* Sort selector + direction */}
        <div className="flex items-center gap-1 shrink-0">
          <select
            value={value.sortBy}
            onChange={(e) => patch({ sortBy: e.target.value as HeroSortBy })}
            aria-label="Sắp xếp theo"
            className="h-7.5 px-2 rounded-lg bg-[#10131e] border border-[#c79a4b]/35 text-[11px] font-semibold text-[#e8cf97] focus:outline-none focus:border-[#e2b154] cursor-pointer"
          >
            {HERO_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Xếp: {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => patch({ sortDir: value.sortDir === "desc" ? "asc" : "desc" })}
            title={value.sortDir === "desc" ? "Giảm dần (cao → thấp)" : "Tăng dần (thấp → cao)"}
            aria-label="Đổi chiều sắp xếp"
            className="h-7.5 w-7.5 rounded-lg bg-[#10131e] border border-[#c79a4b]/35 grid place-items-center text-[#e8cf97] hover:border-[#e2b154] hover:bg-[#e2b154]/10 transition-colors cursor-pointer"
          >
            {value.sortDir === "desc" ? (
              <ArrowDownWideNarrow className="size-3.5" />
            ) : (
              <ArrowUpNarrowWide className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Role Chips Strip (horizontal scroll-safe, single line per chip) */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar">
        <button
          type="button"
          onClick={() => patch({ role: "all" })}
          className={cn(
            "px-2 py-1 rounded-md border text-[10.5px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer",
            value.role === "all"
              ? "bg-[#e2b154]/25 border-[#e2b154] text-[#f8f1e0]"
              : "bg-[#10131e]/85 border-[#c79a4b]/25 text-[#b9b4aa] hover:text-[#f8f1e0] hover:border-[#c79a4b]/50",
          )}
        >
          Tất cả
        </button>
        {HERO_ROLE_FILTER_ORDER.map((role) => {
          const Icon = ROLE_ICON[role]
          const active = value.role === role
          return (
            <button
              key={role}
              type="button"
              onClick={() => patch({ role: active ? "all" : role })}
              className={cn(
                "px-2 py-1 rounded-md border text-[10.5px] font-semibold transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 cursor-pointer",
                active
                  ? "bg-[#7ab6e8]/20 border-[#7ab6e8] text-[#e8f4fc]"
                  : "bg-[#10131e]/85 border-[#c79a4b]/25 text-[#cfc7b8] hover:text-[#f8f1e0] hover:border-[#c79a4b]/50",
              )}
            >
              <Icon className="size-3 shrink-0" />
              <span>{HERO_ROLE_CHIP_LABEL[role]}</span>
            </button>
          )
        })}
      </div>

      {/* Secondary Selects: Hệ Tộc / Bậc Hiếm / Trang Bị / Tầm Đánh + Counter + Reset */}
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          value={value.origin}
          onChange={(e) => patch({ origin: e.target.value as Origin | "all" })}
          aria-label="Lọc theo hệ tộc"
          className={cn(
            "h-7 px-2 rounded-md bg-[#10131e] border text-[10.5px] focus:outline-none cursor-pointer",
            value.origin !== "all"
              ? "border-[#78c99d]/70 text-[#b7ebd0]"
              : "border-[#c79a4b]/25 text-[#cfc7b8]",
          )}
        >
          <option value="all">Hệ tộc: Tất cả</option>
          {originsToShow.map((o) => (
            <option key={o} value={o}>
              {ORIGIN_LABEL[o]}
            </option>
          ))}
        </select>

        <select
          value={value.rarity}
          onChange={(e) => patch({ rarity: e.target.value as Rarity | "all" })}
          aria-label="Lọc theo độ hiếm"
          className={cn(
            "h-7 px-2 rounded-md bg-[#10131e] border text-[10.5px] focus:outline-none cursor-pointer",
            value.rarity !== "all"
              ? "border-[#e2b154]/70 text-[#f8e2a6]"
              : "border-[#c79a4b]/25 text-[#cfc7b8]",
          )}
        >
          <option value="all">Hiếm: Tất cả</option>
          {[...RARITY_ORDER].reverse().map((r) => (
            <option key={r} value={r}>
              {RARITY_LABEL[r]}
            </option>
          ))}
        </select>

        <select
          value={value.equip}
          onChange={(e) => patch({ equip: e.target.value as HeroEquipFilter })}
          aria-label="Lọc theo trang bị"
          className={cn(
            "h-7 px-2 rounded-md bg-[#10131e] border text-[10.5px] focus:outline-none cursor-pointer",
            value.equip !== "all"
              ? "border-[#7ab6e8]/70 text-[#d8ecf8]"
              : "border-[#c79a4b]/25 text-[#cfc7b8]",
          )}
        >
          <option value="all">Trang bị: Tất cả</option>
          <option value="equipped">Đã mặc đồ (≥1)</option>
          <option value="full">Đủ 3 món (3/3)</option>
          <option value="unequipped">Chưa mặc đồ</option>
        </select>

        {!compact && (
          <select
            value={value.range}
            onChange={(e) => patch({ range: e.target.value as Range | "all" })}
            aria-label="Lọc theo tầm đánh"
            className={cn(
              "h-7 px-2 rounded-md bg-[#10131e] border text-[10.5px] focus:outline-none cursor-pointer",
              value.range !== "all"
                ? "border-[#e2b154]/70 text-[#f8e2a6]"
                : "border-[#c79a4b]/25 text-[#cfc7b8]",
            )}
          >
            <option value="all">Tầm: Tất cả</option>
            <option value="melee">Cận chiến</option>
            <option value="ranged">Đánh xa</option>
          </select>
        )}

        <div className="ml-auto flex items-center gap-1.5 text-[10px] text-[#b9b4aa] tabular-nums">
          <span>
            {matchedCount}/{totalCount}
          </span>
          {activeFilter && (
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_HERO_FILTER, sortBy: value.sortBy, sortDir: value.sortDir })}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#e2b154]/15 border border-[#e2b154]/45 text-[#f4d078] hover:bg-[#e2b154]/25 font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="size-2.5" />
              Đặt lại
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
