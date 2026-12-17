"use client"

import React from "react"
import indieWorldMap from "@/src/assets/images/indie_world_map_1796777111433.webp"
import indieCombatBridge from "@/src/assets/images/indie_combat_bridge_1796777110717.webp"
import indieTavernAltar from "@/src/assets/images/indie_tavern_altar_1796777112197.webp"
import indieGuildStudy from "@/src/assets/images/indie_guild_study_1796777112528.webp"
import indieForgeVault from "@/src/assets/images/indie_forge_vault_1796777112546.webp"
import indieSpireCitadel from "@/src/assets/images/indie_spire_citadel_1796777113026.webp"

export const INDIE_ART = {
  worldMap: indieWorldMap.src,
  combatBridge: indieCombatBridge.src,
  tavernAltar: indieTavernAltar.src,
  guildStudy: indieGuildStudy.src,
  forgeVault: indieForgeVault.src,
  spireCitadel: indieSpireCitadel.src,
} as const

export type IndieArtKey = keyof typeof INDIE_ART

/**
 * Hand-drawn ink flourish divider with central diamond compass seal
 */
export function IndieFlourishDivider({
  label,
  className = "",
}: {
  label?: string
  className?: string
}) {
  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#f1e5c6]/42 to-[#f1e5c6]/70" />
      <svg
        width="12"
        height="12"
        viewBox="0 0 16 16"
        fill="none"
        className="shrink-0 text-[#f4e6c2]"
        aria-hidden="true"
      >
        <path
          d="M8 1 L9.9 6.1 L15 8 L9.9 9.9 L8 15 L6.1 9.9 L1 8 L6.1 6.1 Z"
          fill="currentColor"
          fillOpacity="0.88"
        />
      </svg>
      {label ? (
        <span className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f3e6c5] whitespace-nowrap shrink-0">
          {label}
        </span>
      ) : null}
      {label ? (
        <svg
          width="12"
          height="12"
          viewBox="0 0 16 16"
          fill="none"
          className="shrink-0 text-[#f4e6c2]"
          aria-hidden="true"
        >
          <path
            d="M8 1 L9.9 6.1 L15 8 L9.9 9.9 L8 15 L6.1 9.9 L1 8 L6.1 6.1 Z"
            fill="currentColor"
            fillOpacity="0.88"
          />
        </svg>
      ) : null}
      <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#f1e5c6]/42 to-[#f1e5c6]/70" />
    </div>
  )
}

/**
 * Delicate 4-point pale ivory-gold midpoint star glints complementing the concave notched frame
 */
export function IndieCornerOrnaments({
  tone = "brass",
}: {
  tone?: "brass" | "crimson" | "jade" | "azure"
}) {
  const fill =
    tone === "crimson"
      ? "#f6c6be"
      : tone === "jade"
        ? "#c7f0da"
        : tone === "azure"
          ? "#cde8fc"
          : "#faf1d6"

  const starPath = "M5 0.4 L6.05 3.95 L9.6 5 L6.05 6.05 L5 9.6 L3.95 6.05 L0.4 5 L3.95 3.95 Z"

  return (
    <>
      <svg
        width="9"
        height="9"
        viewBox="0 0 10 10"
        fill="none"
        className="pointer-events-none absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 opacity-85"
        aria-hidden="true"
      >
        <path d={starPath} fill={fill} />
      </svg>
      <svg
        width="9"
        height="9"
        viewBox="0 0 10 10"
        fill="none"
        className="pointer-events-none absolute right-0 top-1/2 translate-x-1/2 -translate-y-1/2 z-20 opacity-85"
        aria-hidden="true"
      >
        <path d={starPath} fill={fill} />
      </svg>
    </>
  )
}

/**
 * Illustrated Empty-State Vignette (custom hand-drawn ink SVG so empty panels feel crafted)
 */
export function IndieEmptyVignette({
  variant = "scroll",
  title,
  subtitle,
  action,
}: {
  variant?: "scroll" | "sword" | "chest" | "compass"
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="indie-parchment-panel relative flex flex-col items-center justify-center gap-3 px-6 py-8 text-center">
      <IndieCornerOrnaments />
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#f1e5c6]/36 bg-[#1e2b3b]/72">
        {variant === "sword" ? (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#e2b154]" aria-hidden="true">
            <path d="M21 5L23 7L12 18L10 16L21 5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <path d="M8 14L14 20M6.5 19.5L9 22L5.5 22.5L6.5 19.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="20" cy="8" r="1" fill="currentColor" />
          </svg>
        ) : variant === "chest" ? (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#e2b154]" aria-hidden="true">
            <rect x="4" y="10" width="20" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
            <path d="M4 13H24M9 10V7.5C9 6.67 9.67 6 10.5 6H17.5C18.33 6 19 6.67 19 7.5V10" stroke="currentColor" strokeWidth="1.5" />
            <circle cx="14" cy="14" r="1.8" fill="currentColor" />
          </svg>
        ) : variant === "compass" ? (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#e2b154]" aria-hidden="true">
            <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M17.5 10.5L15.4 15.4L10.5 17.5L12.6 12.6L17.5 10.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            <circle cx="14" cy="14" r="1.2" fill="currentColor" />
          </svg>
        ) : (
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="text-[#e2b154]" aria-hidden="true">
            <path d="M8 6H20C21.1 6 22 6.9 22 8V20C22 21.1 21.1 22 20 22H8C6.9 22 6 21.1 6 20V8C6 6.9 6.9 6 8 6Z" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10 11H18M10 14.5H18M10 18H14.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        )}
      </div>
      <div className="space-y-1 max-w-md">
        <p className="font-display text-sm font-bold text-[#f4ecd8]">{title}</p>
        {subtitle ? (
          <p className="text-xs leading-relaxed text-[#b9b4aa]">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}

/**
 * Reusable 2D Indie Illustrated Scene Card with WCAG-safe gradient scrim
 */
export function IndieSceneCard({
  art,
  eyebrow,
  title,
  subtitle,
  rightSlot,
  footerSlot,
  tone = "brass",
  heightClass = "min-h-[118px]",
  className = "",
  children,
}: {
  art: IndieArtKey | string
  eyebrow?: string
  title: string
  subtitle?: string
  rightSlot?: React.ReactNode
  footerSlot?: React.ReactNode
  tone?: "brass" | "crimson" | "jade" | "azure"
  heightClass?: string
  className?: string
  children?: React.ReactNode
}) {
  const src = art in INDIE_ART ? INDIE_ART[art as IndieArtKey] : art

  return (
    <div
      className={`indie-scene-frame aetheria-notched-frame aetheria-notched-frame--media relative ${heightClass} ${className}`}
    >
      <div aria-hidden className="aetheria-notched-clip pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src={src}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-70 transition-transform duration-700"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(96deg, rgba(20,30,42,0.88) 0%, rgba(22,33,46,0.72) 50%, rgba(19,29,41,0.42) 100%)",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-10"
          style={{
            background:
              "linear-gradient(to top, rgba(16,24,35,0.82) 0%, rgba(16,24,35,0) 100%)",
          }}
        />
      </div>
      <IndieCornerOrnaments tone={tone} />

      <div className="relative z-10 flex h-full flex-col justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 max-w-2xl">
            {eyebrow ? (
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#efe0b8]">
                {eyebrow}
              </p>
            ) : null}
            <h3 className="font-display text-base sm:text-lg font-bold tracking-[0.005em] text-[#faf4e4] drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)]">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-0.5 text-xs leading-relaxed text-[#cfd7e0]">
                {subtitle}
              </p>
            ) : null}
          </div>
          {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
        </div>
        {children}
        {footerSlot ? (
          <div className="border-t border-[#f1e5c6]/20 pt-2">{footerSlot}</div>
        ) : null}
      </div>
    </div>
  )
}
