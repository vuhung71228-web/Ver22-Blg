"use client"

import { useGameSelector, usePersistableState, useLoadSave, useDayClock } from "@/lib/game/state/store"
import { useCloudSave } from "@/lib/game/services/use-cloud-save"
import { playerXpToNextLevel } from "@/lib/game/engine/combat"
import { Maximize, Minimize, Settings, Sun, Moon } from "lucide-react"
import { useState, useCallback, useEffect } from "react"
import { useSound } from "@/hooks/use-sound"
import { getSharedPortalAudio } from "@/lib/game/audio/portal-audio"
import { useGameSettings } from "@/lib/game/settings"
import { CloudSaveWidget } from "./cloud-save-widget"
import { SettingsModal } from "./settings-modal"
import { FpsBadge } from "./fps-badge"
import type { GameState } from "@/lib/game/types"

/** Bespoke Aetheria Sovereign gold coin icon (2D indie bold-ink art) */
function GoldStarCoinIcon({ className = "size-4 sm:size-5" }: { className?: string }) {
  return (
    <img
      src="/images/currency_gold.png"
      alt="Vàng"
      className={`shrink-0 object-contain drop-shadow-[0_1px_5px_rgba(244,205,108,0.45)] ${className}`}
      draggable={false}
    />
  )
}

/** Bespoke Aetheria Astral Shard gem icon (2D indie bold-ink art) */
function SapphireSparkleGemIcon({ className = "size-4 sm:size-5" }: { className?: string }) {
  return (
    <img
      src="/images/currency_gem.png"
      alt="Đá quý"
      className={`shrink-0 object-contain drop-shadow-[0_1px_6px_rgba(92,178,250,0.52)] ${className}`}
      draggable={false}
    />
  )
}

function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const onChange = () => setIsFullscreen(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", onChange)
    return () => document.removeEventListener("fullscreenchange", onChange)
  }, [])

  const toggle = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const el = document.documentElement
        if (el.requestFullscreen) {
          await el.requestFullscreen()
        } else if ((el as any).webkitRequestFullscreen) {
          await (el as any).webkitRequestFullscreen()
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen()
        }
      }
    } catch {
      // Ignore mobile fullscreen restriction
    }
  }, [])

  return { isFullscreen, toggle }
}

export interface HeaderProps {
  activeTabLabel?: string
  activeTabIcon?: React.ElementType
  activeTabColor?: string
  onRequestLogout?: () => void
}

export function Header({ activeTabLabel = "Chiến Đấu", activeTabIcon: TabIcon, activeTabColor, onRequestLogout }: HeaderProps) {
  const gold = useGameSelector(s => s.gold)
  const gems = useGameSelector(s => s.gems)
  const level = useGameSelector(s => s.level)
  const xp = useGameSelector(s => s.xp)
  const stage = useGameSelector(s => s.currentStage)
  const state = usePersistableState()
  const loadSave = useLoadSave()

  const { username, status, errorMsg, logout, manualSave } = useCloudSave(
    state,
    (data: GameState) => loadSave(data),
  )

  // Initialize & sync graphics classes on mount
  useGameSettings()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const { playSound } = useSound()
  const { currentDay, progress, countdown } = useDayClock()
  const isNight = progress >= 0.5
  const clampedPct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  const phaseLabel =
    progress < 0.2 ? "Bình minh" :
    progress < 0.45 ? "Ban ngày" :
    progress < 0.6 ? "Hoàng hôn" :
    progress < 0.88 ? "Ban đêm" : "Rạng đông"

  const handleLogoutAndReturn = useCallback(async () => {
    getSharedPortalAudio().primeOnGesture()
    if (username) {
      await manualSave()
    }
    await logout()
    onRequestLogout?.()
  }, [username, manualSave, logout, onRequestLogout])

  const { isFullscreen, toggle: toggleFullscreen } = useFullscreen()

  const xpNeed = playerXpToNextLevel(level)
  const xpPct = Math.min(100, (xp / xpNeed) * 100)

  const fmtCompact = (n: number) => {
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M"
    if (n >= 10_000)    return (n / 1_000).toFixed(1).replace(/\.0$/, "") + "k"
    return n.toLocaleString()
  }

  return (
    <header className="aetheria-header sticky top-0 z-30 w-full shrink-0">
      <div className="w-full max-w-[1600px] mx-auto px-2 sm:px-3 lg:px-4 py-1 flex items-center justify-between gap-2 min-w-0">

        {/* ── Left: Active Section Title + Level/XP Gauge ── */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 overflow-hidden">
            {TabIcon && (
              <div className="size-6 sm:size-7 rounded-full bg-[#243346]/62 border border-[#f1e5c6]/28 flex items-center justify-center shrink-0">
                <TabIcon className={`size-3.5 ${activeTabColor ?? "text-[#f7ebd0]"}`} />
              </div>
            )}
            <h1 className="font-fantasy text-[13px] sm:text-base lg:text-[1.06rem] font-bold tracking-[0.01em] text-[#faf4e4] whitespace-nowrap truncate min-w-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.45)]">
              {activeTabLabel}
            </h1>
            <span className="hidden xl:inline-flex items-center text-[11px] font-mono font-medium text-[#ead9ae] tabular-nums whitespace-nowrap shrink-0">
              · Ải {stage}
            </span>
          </div>

          <div className="hidden sm:block [@media(max-height:520px)]:hidden w-px h-4 bg-[#f1e5c6]/22 shrink-0" />

          <div
            className="hidden sm:flex [@media(max-height:520px)]:hidden items-center gap-2 min-w-0 overflow-hidden"
            title={`Cấp ${level} · ${xp.toLocaleString()}/${xpNeed.toLocaleString()} XP`}
          >
            <div className="flex items-baseline gap-1 shrink-0">
              <span className="text-[10.5px] font-medium text-[#c5ced8]">Cấp</span>
              <span className="level-badge text-xs sm:text-[13px] font-bold tabular-nums">{level}</span>
            </div>
            <div className="xp-bar-track w-14 md:w-20 lg:w-28 shrink-0 hidden md:block">
              <div className="xp-bar-fill" style={{ width: `${xpPct}%` }} />
            </div>
            <span className="text-[10px] text-[#c7d0da] font-mono tabular-nums shrink-0 hidden xl:inline whitespace-nowrap">
              {fmtCompact(xp)}/{fmtCompact(xpNeed)}
            </span>
          </div>
        </div>

        {/* ── Right: Borderless Inline Currencies (Sample 2) + Actions ── */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div className="flex items-center gap-2 sm:gap-2.5 px-1 sm:px-1.5 shrink-0">
            <div
              className="flex items-center gap-1.5 whitespace-nowrap select-none"
              title={gold.toLocaleString() + " Vàng"}
            >
              <GoldStarCoinIcon className="size-[17px] sm:size-5" />
              <span
                key={gold}
                className="font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#fbf5e6] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]"
              >
                {fmtCompact(gold)}
              </span>
            </div>

            <div className="w-px h-3.5 sm:h-4 bg-[#f1e5c6]/24 shrink-0" />

            <div
              className="flex items-center gap-1.5 whitespace-nowrap select-none"
              title={gems.toLocaleString() + " Đá quý"}
            >
              <SapphireSparkleGemIcon className="size-[17px] sm:size-5" />
              <span
                key={gems}
                className="font-mono text-xs sm:text-[13px] font-semibold tabular-nums text-[#eef7ff] drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)]"
              >
                {fmtCompact(gems)}
              </span>
            </div>
          </div>

          {/* ── Sun-to-Moon Real-Time Day Cycle Bar ── */}
          <div
            className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#121926]/80 border border-[#f1e5c6]/22 shrink-0 select-none"
            title={`Ngày ${currentDay} · ${phaseLabel} · Còn ${countdown} tới ngày mới (tự làm mới Cửa hàng, Raid & Sự kiện)`}
          >
            <Sun className={`size-3 shrink-0 transition-opacity ${isNight ? "text-[#f2d080]/40" : "text-[#fbd368] drop-shadow-[0_0_4px_rgba(251,211,104,0.6)]"}`} />
            <div className="relative w-16 md:w-20 lg:w-24 h-1.5 rounded-full overflow-hidden bg-gradient-to-r from-[#f6c453]/70 via-[#d97d54]/65 to-[#3d5a99]/80 border border-[#f1e5c6]/18">
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-linear"
                style={{
                  width: `${clampedPct}%`,
                  background: isNight
                    ? "linear-gradient(90deg, rgba(246,196,83,0.45), rgba(143,199,248,0.92))"
                    : "linear-gradient(90deg, rgba(251,211,104,0.95), rgba(242,166,90,0.85))",
                }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-2.5 rounded-full border transition-[left] duration-700 ease-linear"
                style={{
                  left: `${clampedPct}%`,
                  backgroundColor: isNight ? "#d9ecff" : "#fff1b8",
                  borderColor: isNight ? "#6fa8dc" : "#e5a93c",
                  boxShadow: isNight
                    ? "0 0 6px rgba(143,199,248,0.85)"
                    : "0 0 6px rgba(251,211,104,0.9)",
                }}
              />
            </div>
            <Moon className={`size-3 shrink-0 transition-opacity ${isNight ? "text-[#b6dcff] drop-shadow-[0_0_4px_rgba(143,199,248,0.65)]" : "text-[#9db8d6]/40"}`} />
            <span className="text-[10.5px] font-mono font-semibold text-[#f5ecd6] tabular-nums whitespace-nowrap ml-0.5">
              N{currentDay}
            </span>
            <span className="hidden lg:inline text-[10px] font-mono text-[#c5d0dc] tabular-nums whitespace-nowrap">
              {countdown}
            </span>
          </div>

          <FpsBadge compact className="hidden min-[460px]:inline-flex" />

          <div className="w-px h-4 bg-[#f1e5c6]/22 mx-0.5 shrink-0 hidden sm:block" />

          <button
            onClick={() => { playSound("ui_click"); setSettingsOpen(true) }}
            title="Cài đặt Đồ họa & Âm thanh"
            aria-label="Mở cài đặt đồ họa và âm thanh"
            className="header-icon-btn !size-7"
          >
            <Settings className="size-3.5 text-[#f2e2b8]" />
          </button>

          <button onClick={() => { playSound("ui_click"); toggleFullscreen() }} title={isFullscreen ? "Thu nhỏ" : "Toàn màn hình"} className="header-icon-btn !size-7 hidden sm:flex">
            {isFullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
          </button>

          <div className="w-px h-4 bg-[#f1e5c6]/22 mx-0.5 shrink-0 hidden md:block" />

          <CloudSaveWidget
            username={username}
            status={status}
            errorMsg={errorMsg}
            onLogoutConfirm={handleLogoutAndReturn}
            onManualSave={manualSave}
          />
        </div>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  )
}
