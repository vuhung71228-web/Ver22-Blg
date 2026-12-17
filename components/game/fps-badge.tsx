"use client"

import { useFps } from "@/hooks/use-fps"
import { useGameSettings } from "@/lib/game/settings"
import { cn } from "@/lib/utils"

export function FpsBadge({ compact = false, className }: { compact?: boolean; className?: string }) {
  const { settings } = useGameSettings()
  const fps = useFps(settings.showFps)

  if (!settings.showFps) return null

  const toneClass =
    fps >= 50
      ? "text-emerald-300 border-emerald-500/40"
      : fps >= 30
        ? "text-amber-300 border-amber-500/45"
        : "text-rose-300 border-rose-500/50"

  const dotClass =
    fps >= 50
      ? "bg-emerald-400"
      : fps >= 30
        ? "bg-amber-400"
        : "bg-rose-400"

  return (
    <span
      title={`Tốc độ khung hình hiện tại: ${fps} FPS`}
      aria-label={`${fps} FPS`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border bg-[#1b2736]/58 font-mono font-semibold tabular-nums whitespace-nowrap shrink-0 select-none",
        compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]",
        toneClass,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full shrink-0", dotClass)} />
      <span>{fps}</span>
      <span className="text-[10px] opacity-80 font-semibold">FPS</span>
    </span>
  )
}
