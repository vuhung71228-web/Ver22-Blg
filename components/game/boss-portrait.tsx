"use client"

import { useState } from "react"
import { RARITY_LABEL } from "@/lib/game/data/rarity"
import type { Rarity } from "@/lib/game/types"
import { cn } from "@/lib/utils"
import { Flame, Snowflake, Zap, Skull, Sparkles, Biohazard } from "lucide-react"

interface BossVisualProps {
  name: string
  element: string
  rarity: string
  spawnSize?: 1 | 2
  auraColor?: string
  phaseNumber?: number
  isAttacking?: boolean
  isHit?: boolean
  className?: string
}

const ELEMENT_VISUAL: Record<
  string,
  {
    art: string
    accent: string
    glow: string
    tintOverlay: string
    Icon: React.ElementType
    label: string
  }
> = {
  fire: {
    art: "/images/boss_fire_v2.jpg",
    accent: "#d97745",
    glow: "rgba(217, 119, 69, 0.36)",
    tintOverlay: "from-[#090c14]/72 via-transparent to-transparent",
    Icon: Flame,
    label: "Hỏa Ngục",
  },
  ice: {
    art: "/images/boss_ice_v2.jpg",
    accent: "#5ec4d4",
    glow: "rgba(94, 196, 212, 0.36)",
    tintOverlay: "from-[#070d16]/72 via-transparent to-transparent",
    Icon: Snowflake,
    label: "Băng Giá",
  },
  lightning: {
    art: "/images/boss_lightning_v2.jpg",
    accent: "#d8b45a",
    glow: "rgba(216, 180, 90, 0.36)",
    tintOverlay: "from-[#080c15]/72 via-transparent to-transparent",
    Icon: Zap,
    label: "Lôi Điện",
  },
  shadow: {
    art: "/images/boss_shadow_v2.jpg",
    accent: "#9e7ad6",
    glow: "rgba(158, 122, 214, 0.38)",
    tintOverlay: "from-[#07060d]/72 via-transparent to-transparent",
    Icon: Skull,
    label: "Bóng Tối",
  },
  poison: {
    art: "/images/boss_poison_v2.jpg",
    accent: "#4eb889",
    glow: "rgba(78, 184, 137, 0.36)",
    tintOverlay: "from-[#060e0b]/72 via-transparent to-transparent",
    Icon: Biohazard,
    label: "Độc Tố",
  },
  holy: {
    art: "/images/boss_holy_v2.jpg",
    accent: "#d8c37c",
    glow: "rgba(216, 195, 124, 0.38)",
    tintOverlay: "from-[#090a14]/72 via-transparent to-transparent",
    Icon: Sparkles,
    label: "Thánh Quang",
  },
  chaos: {
    art: "/images/boss_chaos_v2.jpg",
    accent: "#cf5666",
    glow: "rgba(207, 86, 102, 0.40)",
    tintOverlay: "from-[#0b060a]/72 via-transparent to-transparent",
    Icon: Flame,
    label: "Hỗn Mang",
  },
}

/**
 * Minimalist League of Legends splash-art rectangular Boss Portrait.
 * Clean sharp-edged frame, full-bleed dramatic framing, subtle corner ticks,
 * and whisper-quiet bottom metadata (no cluttered badges or spinning halos).
 */
export function BossPortrait({
  name,
  element,
  rarity,
  spawnSize = 1,
  auraColor,
  phaseNumber = 1,
  isAttacking = false,
  isHit = false,
  className,
}: BossVisualProps) {
  const [imgOk, setImgOk] = useState(true)
  const meta = ELEMENT_VISUAL[element] ?? ELEMENT_VISUAL.fire
  const Icon = meta.Icon
  const accent = auraColor || meta.accent
  const glow = auraColor ? `${auraColor}58` : meta.glow

  return (
    <div
      className={cn(
        "relative shrink-0 rounded-[4px] overflow-hidden border bg-[#0b0f17] select-none transition-transform duration-300",
        // Wide rectangular splash-art aspect (~16:9)
        spawnSize === 2
          ? "w-44 h-[6.2rem] sm:w-56 sm:h-[7.75rem]"
          : "w-36 h-[5.15rem] sm:w-48 sm:h-[6.75rem]",
        isAttacking && "attack-lunge-left",
        isHit && "hit-shake",
        className,
      )}
      style={{
        borderColor: `${accent}7a`,
        boxShadow: `0 6px 20px -6px rgba(0,0,0,0.82), 0 0 18px -6px ${glow}, inset 0 0 0 1px rgba(200, 170, 110, 0.16)`,
      }}
    >
      {/* Full-bleed splash artwork */}
      {imgOk ? (
        <img
          src={meta.art}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1f1620] to-[#0b0f17]">
          <Icon className="size-9" style={{ color: accent }} />
        </div>
      )}

      {/* Minimalist cinematic edge vignette */}
      <div
        aria-hidden
        className={cn("absolute inset-0 bg-gradient-to-t pointer-events-none", meta.tintOverlay)}
      />

      {/* Subtle LoL-style gold corner brackets (minimal hairline ticks) */}
      <span aria-hidden className="pointer-events-none absolute top-1 left-1 w-2 h-2 border-t border-l border-[#c8aa6e]/70" />
      <span aria-hidden className="pointer-events-none absolute top-1 right-1 w-2 h-2 border-t border-r border-[#c8aa6e]/70" />
      <span aria-hidden className="pointer-events-none absolute bottom-1 left-1 w-2 h-2 border-b border-l border-[#c8aa6e]/70" />
      <span aria-hidden className="pointer-events-none absolute bottom-1 right-1 w-2 h-2 border-b border-r border-[#c8aa6e]/70" />

      {/* Top row: bare elemental icon + optional phase mark */}
      <div className="absolute top-1.5 left-2 right-2 flex items-center justify-between pointer-events-none z-10">
        <Icon
          className="size-3.5 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
          style={{ color: accent }}
        />
        {phaseNumber > 1 && (
          <span
            className="font-sans text-[10px] font-bold tracking-[0.08em] uppercase drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]"
            style={{ color: "#f0d8a8" }}
          >
            GĐ {phaseNumber}
          </span>
        )}
      </div>

      {/* Bottom strip: whisper-quiet rarity & element metadata (no boxy pills) */}
      <div className="absolute bottom-1.5 left-2 right-2 flex items-baseline justify-between gap-2 pointer-events-none z-10">
        <span className="font-sans text-[10px] font-bold uppercase tracking-[0.08em] text-[#e6cf9b] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] truncate">
          {RARITY_LABEL[rarity as Rarity] ?? rarity}
        </span>
        <span className="text-[10px] font-medium tracking-[0.04em] text-[#cbd5e1]/85 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] truncate">
          {meta.label}
        </span>
      </div>

      {/* Signature thin elemental bottom hairline */}
      <div
        aria-hidden
        className="absolute bottom-0 inset-x-0 h-[2px] pointer-events-none"
        style={{
          background: `linear-gradient(90deg, transparent 0%, ${accent} 50%, transparent 100%)`,
        }}
      />
    </div>
  )
}
