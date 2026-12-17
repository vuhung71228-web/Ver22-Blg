"use client"

import { cn } from "@/lib/utils"
import { getItemInstancePrice, getItemSellPrice } from "@/lib/game/equip-roll"
import type { ItemInnate, ItemTemplate, StatKey, Stats } from "@/lib/game/types"
import { Sparkles, Zap, FlaskConical, ShieldPlus, TrendingUp } from "lucide-react"

const STAT_LABEL: Record<string, string> = {
  hp: "Sinh Lực",
  atk: "Công Vật Lý",
  mag: "Công Phép",
  def: "Giáp",
  res: "Kháng Phép",
  spd: "Tốc Độ",
  crit: "Chí Mạng",
  critDmg: "ST Chí Mạng",
  acc: "Chính Xác",
  eva: "Né Tránh",
  lifesteal: "Hút Máu",
}

const STAT_COLOR: Record<string, string> = {
  hp: "text-[#78cca1]",
  atk: "text-[#e8a87c]",
  mag: "text-[#7ab6e8]",
  def: "text-[#78cca1]",
  res: "text-[#7ab6e8]",
  spd: "text-[#f2ebd8]",
  crit: "text-[#f8de7e]",
  critDmg: "text-[#e8a87c]",
  acc: "text-[#f2ebd8]",
  eva: "text-[#78cca1]",
  lifesteal: "text-[#e8a87c]",
}

const PCT_STAT_KEYS = new Set(["crit", "critDmg", "acc", "eva", "lifesteal"])

export function formatItemStatValue(key: string, val: number): string {
  const prefix = val >= 0 ? "+" : ""
  if (PCT_STAT_KEYS.has(key)) return `${prefix}${val}%`
  return `${prefix}${val.toLocaleString()}`
}

export function formatInnateBonus(innate: ItemInnate): string {
  if (innate.isPct) {
    const cleanLabel = innate.label
      .replace(/^%\s*/u, "")
      .replace(/\s*Gốc$/iu, "")
      .trim()
    return `+${Math.round(innate.value * 100)}% ${cleanLabel} gốc`
  }
  return `+${innate.value} ${innate.label}`
}

export function ItemDescriptionPlaque({
  description,
  compact = false,
  className,
}: {
  description: string
  compact?: boolean
  className?: string
}) {
  if (!description) return null
  return (
    <div
      className={cn(
        "item-desc-plaque",
        compact ? "px-2.5 py-1.5" : "px-3 py-2",
        className,
      )}
    >
      <p
        className={cn(
          "text-[#dfd6c3] italic leading-relaxed",
          compact ? "text-[10px] line-clamp-2" : "text-[11px]",
        )}
      >
        {description}
      </p>
    </div>
  )
}

export function ItemDetailPanel({
  item,
  innate,
  rolledStats,
  rolledStatMult,
  rolledPrice,
  compact = false,
  hideDescription = false,
  showPriceFooter = false,
  className,
}: {
  item: ItemTemplate
  innate?: ItemInnate
  rolledStats?: Partial<Stats>
  rolledStatMult?: Partial<Record<StatKey, number>>
  rolledPrice?: number
  compact?: boolean
  hideDescription?: boolean
  showPriceFooter?: boolean
  className?: string
}) {
  const effectiveStats = rolledStats ?? item.stats
  const effectiveStatMult = rolledStatMult ?? item.statMult
  const instanceRef = { rolledStats, rolledStatMult, rolledPrice, innate }
  const displayPrice = getItemInstancePrice(item, instanceRef)
  const displaySellPrice = getItemSellPrice(item, instanceRef)

  const statsEntries = effectiveStats
    ? (Object.entries(effectiveStats) as [string, number][]).filter(([, v]) => v !== 0)
    : []
  const multEntries = effectiveStatMult
    ? (Object.entries(effectiveStatMult) as [string, number][]).filter(([, v]) => v !== 0)
    : []

  const potionEffects: string[] = []
  if (item.potion) {
    if (item.potion.healPct) potionEffects.push(`Hồi ${Math.round(item.potion.healPct * 100)}% HP`)
    if (item.potion.energy) potionEffects.push(`Hồi ${item.potion.energy} Năng Lượng`)
    if (item.potion.buff) {
      const b = item.potion.buff
      if (b.kind === "regen") {
        potionEffects.push(`${b.name}: +${Math.round(b.value * 100)}% HP/lượt (${b.turns} lượt)`)
      } else if (b.kind === "shield") {
        potionEffects.push(`${b.name}: Khiên ${Math.round(b.value * 100)}% HP tối đa`)
      } else {
        potionEffects.push(`${b.name}: +${b.value}% (${b.turns} lượt)`)
      }
    }
    if (item.potion.cleanse) potionEffects.push("Thanh tẩy toàn bộ hiệu ứng xấu")
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      {!hideDescription && (
        <ItemDescriptionPlaque description={item.description} compact={compact} />
      )}

      {/* Base Stats Plate */}
      {statsEntries.length > 0 && (
        <div className="item-stat-plate px-2.5 py-2">
          <div className="flex items-center justify-between border-b border-[#c79a4b]/18 pb-1 mb-1.5">
            <span className="font-sans text-[10.5px] font-bold uppercase tracking-[0.10em] text-[#e8cf97]">
              Thuộc Tính Cơ Bản
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {statsEntries.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#c5ced8] truncate">{STAT_LABEL[k] ?? k.toUpperCase()}</span>
                <span className={cn("font-mono font-bold tabular-nums", STAT_COLOR[k] ?? "text-[#f8de7e]")}>
                  {formatItemStatValue(k, v)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Base Stat Multiplier Plate */}
      {multEntries.length > 0 && (
        <div className="item-mult-plate px-2.5 py-2">
          <div className="flex items-center gap-1 border-b border-[#6ec89a]/20 pb-1 mb-1.5">
            <TrendingUp className="size-3 text-[#6ec89a]" />
            <span className="font-sans text-[10.5px] font-bold uppercase tracking-[0.10em] text-[#96e0b7]">
              Khuếch Đại Chỉ Số Gốc
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {multEntries.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between gap-1.5 text-[11px]">
                <span className="text-[#c7c0b2] truncate">{STAT_LABEL[k] ?? k.toUpperCase()}</span>
                <span className="font-mono font-bold tabular-nums text-[#78cca1]">
                  +{Math.round(v * 100)}% gốc
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Random Innate Bonus Plate */}
      {innate && (
        <div className="item-innate-plate px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10.5px] font-sans font-bold uppercase tracking-[0.10em] text-[#f8de7e] mb-0.5">
            <Zap className="size-3 text-[#e2b154]" />
            Chỉ Số Bẩm Sinh
          </div>
          <p className="text-[11px] font-bold text-[#fae59c] tabular-nums">
            {formatInnateBonus(innate)}
          </p>
        </div>
      )}

      {/* Equipment Passive Ability Plate */}
      {item.passive && (
        <div className="item-passive-plate px-2.5 py-2">
          <div className="flex items-center gap-1 text-[10.5px] font-sans font-bold uppercase tracking-[0.10em] text-[#9cd0f5] mb-1">
            <Sparkles className="size-3 text-[#7ab6e8] shrink-0" />
            <span className="truncate">
              Nội Tại Trang Bị
              {"name" in item.passive && item.passive.name ? ` · ${item.passive.name}` : ""}
            </span>
          </div>
          <p className="text-[11px] text-[#e1ebf5] leading-relaxed">
            {item.passive.description}
          </p>
        </div>
      )}

      {/* Potion Effect Plate */}
      {item.potion && potionEffects.length > 0 && (
        <div className="item-potion-plate px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10.5px] font-sans font-bold uppercase tracking-[0.10em] text-[#96e0b7] mb-0.5">
            <FlaskConical className="size-3 text-[#6ec89a]" />
            Dược Hiệu
          </div>
          <p className="text-[11px] font-medium text-[#d8f3e6] leading-snug">
            {potionEffects.join(" · ")}
          </p>
        </div>
      )}

      {/* Luck Potion Plate */}
      {item.potion && potionEffects.length === 0 && item.kind === "potion" && (
        <div className="item-innate-plate px-2.5 py-1.5">
          <div className="flex items-center gap-1 text-[10.5px] font-sans font-bold uppercase tracking-[0.10em] text-[#f8de7e]">
            <ShieldPlus className="size-3 text-[#e2b154]" />
            Bùa Phúc Vận — Sử dụng tại Kho Đồ
          </div>
        </div>
      )}

      {showPriceFooter && !compact && (
        <div className="flex items-center justify-end gap-2 pt-0.5 text-[10px] font-mono text-[#b9b4aa] tabular-nums">
          <span>Giá trị: <strong className="text-[#e8cf97]">{displayPrice.toLocaleString()}🪙</strong></span>
          <span className="text-[#c79a4b]/45" aria-hidden>·</span>
          <span>Bán lại: <strong className="text-[#6ec89a]">{displaySellPrice.toLocaleString()}🪙</strong></span>
        </div>
      )}
    </div>
  )
}
