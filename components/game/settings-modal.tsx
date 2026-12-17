"use client"

import { useEffect } from "react"
import { createPortal } from "react-dom"
import {
  X, Volume2, VolumeX, Music, Music2, SkipForward, Swords, MousePointerClick,
  Sparkles, Monitor, Zap, Vibrate, Film, RotateCcw, Gauge, Activity,
} from "lucide-react"
import { useAudioSettings, useMusicPlayer, useSound } from "@/hooks/use-sound"
import { useGameSettings, type GraphicsQuality } from "@/lib/game/settings"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

const QUALITY_OPTIONS: Array<{
  id: GraphicsQuality
  label: string
  desc: string
}> = [
  { id: "high", label: "Cao", desc: "Đủ ánh sáng, hiệu ứng hạt & mờ kính" },
  { id: "medium", label: "Cân bằng", desc: "Giữ hoạt ảnh mượt, giảm hạt & blur" },
  { id: "low", label: "Mượt", desc: "Tối ưu FPS, tắt hiệu ứng nặng" },
]

function ToggleRow({
  icon: Icon,
  label,
  desc,
  checked,
  onToggle,
}: {
  icon: React.ElementType
  label: string
  desc: string
  checked: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      className="w-full flex items-center justify-between gap-3 rounded-lg border border-[#c79a4b]/25 bg-[#121522]/90 hover:border-[#e2b154]/50 px-3 py-2 text-left transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className={cn(
          "size-7 rounded-md border grid place-items-center shrink-0 transition-colors",
          checked
            ? "bg-[#e2b154]/15 border-[#e2b154]/50 text-[#f8de7e]"
            : "bg-[#1a1f32] border-[#c79a4b]/20 text-[#9b9384]"
        )}>
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[#f5eedc] leading-tight">{label}</div>
          <div className="text-[10.5px] text-[#b8b1a1] truncate">{desc}</div>
        </div>
      </div>

      <span
        className={cn(
          "relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors",
          checked
            ? "bg-[#6ec89a]/80 border-[#6ec89a]"
            : "bg-[#23283c] border-[#c79a4b]/30"
        )}
      >
        <span
          className={cn(
            "inline-block size-3.5 rounded-full bg-[#f5eedc] shadow transition-transform my-auto",
            checked ? "translate-x-4.5" : "translate-x-0.5"
          )}
        />
      </span>
    </button>
  )
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const {
    musicMuted,
    combatMuted,
    uiMuted,
    musicVolume,
    combatVolume,
    uiVolume,
    trackInfo,
    setMusicVolume,
    setCombatVolume,
    setUiVolume,
    toggleMusicMuted,
    toggleCombatMuted,
    toggleUiMuted,
    previewCombatSfx,
    previewUiSfx,
    nextTrack,
  } = useAudioSettings()

  const { startMusic, getCurrentMode } = useMusicPlayer()
  const { play } = useSound()
  const { settings, updateSettings, resetSettings } = useGameSettings()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || typeof document === "undefined") return null

  const musicPct = Math.round((musicMuted ? 0 : musicVolume) * 100)
  const combatPct = Math.round((combatMuted ? 0 : combatVolume) * 100)
  const uiPct = Math.round((uiMuted ? 0 : uiVolume) * 100)

  const handleNextTrack = () => {
    play("ui_click")
    if (musicMuted) toggleMusicMuted()
    if (!getCurrentMode()) startMusic("lobby")
    const info = nextTrack()
    if (info.title) toast.success(`Nhạc nền: ${info.title}`)
  }

  const handleResetDefaults = () => {
    resetSettings()
    setMusicVolume(0.65)
    setCombatVolume(0.75)
    setUiVolume(0.80)
    play("ui_click")
    toast.success("Đã khôi phục cài đặt mặc định.")
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[99990] flex items-center justify-center p-3 sm:p-4 bg-black/70"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt đồ họa và âm thanh"
    >
      <div
        className="w-full max-w-lg max-h-[88dvh] flex flex-col rounded-xl border border-[#c79a4b]/55 bg-[#181c2c] text-[#f5eedc] shadow-[0_20px_60px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#c79a4b]/30 bg-gradient-to-r from-[#1f2438] via-[#181c2c] to-[#1f2438] shrink-0">
          <div className="flex items-center gap-2">
            <span className="size-7 rounded-lg bg-[#e2b154]/15 border border-[#e2b154]/45 grid place-items-center text-[#f8de7e]">
              <Monitor className="size-4" />
            </span>
            <div>
              <h2 className="font-fantasy text-sm sm:text-base font-extrabold tracking-wide text-[#f8de7e]">
                Cài Đặt Hệ Thống
              </h2>
              <p className="text-[10.5px] text-[#b8b1a1] leading-none">
                Tùy chỉnh nhạc nền, âm thanh đòn đánh, nút bấm và đồ họa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => { play("ui_click"); onClose() }}
            className="size-7 rounded-lg border border-[#c79a4b]/30 bg-[#121522] hover:border-[#e2b154] grid place-items-center text-[#b8b1a1] hover:text-white transition-colors cursor-pointer"
            aria-label="Đóng cài đặt"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ── AUDIO SECTION (3 INDEPENDENT CHANNELS) ── */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#e2b154] flex items-center gap-1.5">
                <Volume2 className="size-3.5" /> Âm Thanh & Nhạc Nền
              </h3>
              {trackInfo.title && (
                <span className="text-[10.5px] text-[#d7cfc0] truncate max-w-[210px]">
                  ♪ {trackInfo.title}
                </span>
              )}
            </div>

            {/* 1. Music Volume */}
            <div className="rounded-lg border border-[#c79a4b]/25 bg-[#121522]/90 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      play("ui_click")
                      const next = toggleMusicMuted()
                      if (!next && !getCurrentMode()) startMusic("lobby")
                    }}
                    className={cn(
                      "size-7 rounded-md border grid place-items-center transition-colors cursor-pointer",
                      musicMuted
                        ? "bg-[#e05d4e]/15 border-[#e05d4e]/50 text-[#e05d4e]"
                        : "bg-[#e2b154]/15 border-[#e2b154]/50 text-[#f8de7e]"
                    )}
                    title={musicMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
                  >
                    {musicMuted ? <Music2 className="size-3.5" /> : <Music className="size-3.5" />}
                  </button>
                  <div>
                    <div className="text-xs font-semibold text-[#f5eedc]">Nhạc nền</div>
                    <div className="text-[10px] text-[#b8b1a1]">Nhạc sảnh, chiến đấu, đánh Boss</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleNextTrack}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#c79a4b]/35 bg-[#1b2034] hover:border-[#e2b154] text-[10.5px] font-medium text-[#f8de7e] transition-colors cursor-pointer"
                    title="Đổi bản nhạc khác"
                  >
                    <SkipForward className="size-3" /> Đổi bài
                  </button>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#f8de7e] w-9 text-right">
                    {musicPct}%
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(musicVolume * 100)}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100
                  setMusicVolume(v)
                  if (v > 0 && !getCurrentMode()) startMusic("lobby")
                }}
                aria-label="Âm lượng nhạc nền"
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#23283c] accent-[#e2b154]"
              />
            </div>

            {/* 2. Combat / Attack SFX Volume */}
            <div className="rounded-lg border border-[#c79a4b]/25 bg-[#121522]/90 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      play("ui_click")
                      toggleCombatMuted()
                    }}
                    className={cn(
                      "size-7 rounded-md border grid place-items-center transition-colors cursor-pointer",
                      combatMuted
                        ? "bg-[#e05d4e]/15 border-[#e05d4e]/50 text-[#e05d4e]"
                        : "bg-[#e0715b]/15 border-[#e0715b]/50 text-[#f59e8b]"
                    )}
                    title={combatMuted ? "Bật âm thanh đòn đánh" : "Tắt âm thanh đòn đánh"}
                  >
                    {combatMuted ? <VolumeX className="size-3.5" /> : <Swords className="size-3.5" />}
                  </button>
                  <div>
                    <div className="text-xs font-semibold text-[#f5eedc]">Âm thanh đòn đánh</div>
                    <div className="text-[10.5px] text-[#b8b1a1]">Đòn thường, chí mạng, kỹ năng, chiêu cuối</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={previewCombatSfx}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#e0715b]/40 bg-[#1b2034] hover:border-[#f59e8b] text-[10.5px] font-medium text-[#f5b4a7] transition-colors cursor-pointer"
                  >
                    Thử âm
                  </button>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#f5b4a7] w-9 text-right">
                    {combatPct}%
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(combatVolume * 100)}
                onChange={(e) => setCombatVolume(Number(e.target.value) / 100)}
                onMouseUp={previewCombatSfx}
                onTouchEnd={previewCombatSfx}
                aria-label="Âm lượng âm thanh đòn đánh"
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#23283c] accent-[#e0715b]"
              />
            </div>

            {/* 3. UI / Button SFX Volume */}
            <div className="rounded-lg border border-[#c79a4b]/25 bg-[#121522]/90 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const mutedNext = toggleUiMuted()
                      if (!mutedNext) play("ui_click")
                    }}
                    className={cn(
                      "size-7 rounded-md border grid place-items-center transition-colors cursor-pointer",
                      uiMuted
                        ? "bg-[#e05d4e]/15 border-[#e05d4e]/50 text-[#e05d4e]"
                        : "bg-[#6ec89a]/15 border-[#6ec89a]/50 text-[#6ec89a]"
                    )}
                    title={uiMuted ? "Bật âm thanh nút bấm" : "Tắt âm thanh nút bấm"}
                  >
                    {uiMuted ? <VolumeX className="size-3.5" /> : <MousePointerClick className="size-3.5" />}
                  </button>
                  <div>
                    <div className="text-xs font-semibold text-[#f5eedc]">Âm thanh nút bấm</div>
                    <div className="text-[10px] text-[#b8b1a1]">Nút bấm, chuyển tab, mua bán, phần thưởng</div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={previewUiSfx}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[#6ec89a]/35 bg-[#1b2034] hover:border-[#6ec89a] text-[10.5px] font-medium text-[#9ae0bc] transition-colors cursor-pointer"
                  >
                    Thử âm
                  </button>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#9ae0bc] w-9 text-right">
                    {uiPct}%
                  </span>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(uiVolume * 100)}
                onChange={(e) => setUiVolume(Number(e.target.value) / 100)}
                onMouseUp={previewUiSfx}
                onTouchEnd={previewUiSfx}
                aria-label="Âm lượng âm thanh nút bấm"
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-[#23283c] accent-[#6ec89a]"
              />
            </div>
          </section>

          {/* ── GRAPHICS SECTION ── */}
          <section className="space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#e2b154] flex items-center gap-1.5">
              <Sparkles className="size-3.5" /> Đồ Họa & Hiển Thị
            </h3>

            {/* Quality Presets */}
            <div className="grid grid-cols-3 gap-2">
              {QUALITY_OPTIONS.map((opt) => {
                const active = settings.graphicsQuality === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => { play("ui_click"); updateSettings({ graphicsQuality: opt.id }) }}
                    className={cn(
                      "rounded-lg border p-2.5 text-left transition-all cursor-pointer",
                      active
                        ? "border-[#e2b154] bg-[#e2b154]/15 shadow-[0_0_16px_rgba(226,177,84,0.18)]"
                        : "border-[#c79a4b]/25 bg-[#121522]/90 hover:border-[#c79a4b]/55"
                    )}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className={cn("text-xs font-bold", active ? "text-[#f8de7e]" : "text-[#f5eedc]")}>
                        {opt.label}
                      </span>
                      <Gauge className={cn("size-3", active ? "text-[#f8de7e]" : "text-[#9b9384]")} />
                    </div>
                    <p className="text-[10px] text-[#b8b1a1] leading-snug mt-1">
                      {opt.desc}
                    </p>
                  </button>
                )
              })}
            </div>

            <div className="space-y-1.5">
              <ToggleRow
                icon={Sparkles}
                label="Hiệu ứng hạt & chiêu thức"
                desc="Tia lửa, phép thuật, mảnh vỡ trên đấu trường"
                checked={settings.vfxParticles}
                onToggle={() => { play("ui_click"); updateSettings({ vfxParticles: !settings.vfxParticles }) }}
              />
              <ToggleRow
                icon={Vibrate}
                label="Rung màn hình & chớp sáng"
                desc="Độ giật màn hình khi tung đòn chí mạng hoặc chiêu cuối"
                checked={settings.screenShake}
                onToggle={() => { play("ui_click"); updateSettings({ screenShake: !settings.screenShake }) }}
              />
              <ToggleRow
                icon={Film}
                label="Hoạt ảnh & cảnh chiêu cuối"
                desc="Chuyển động mượt và màn cắt cảnh kỹ năng tối thượng"
                checked={settings.animations}
                onToggle={() => { play("ui_click"); updateSettings({ animations: !settings.animations }) }}
              />
              <ToggleRow
                icon={Zap}
                label="Tốc độ trận đấu 2x mặc định"
                desc="Tăng tốc lượt đánh khi vào giao tranh"
                checked={settings.combatSpeed === 2}
                onToggle={() => { play("ui_click"); updateSettings({ combatSpeed: settings.combatSpeed === 2 ? 1 : 2 }) }}
              />
              <ToggleRow
                icon={Activity}
                label="Hiển thị chỉ số FPS"
                desc="Theo dõi tốc độ khung hình trên thanh tiêu đề & chiến trường"
                checked={settings.showFps}
                onToggle={() => { play("ui_click"); updateSettings({ showFps: !settings.showFps }) }}
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-[#c79a4b]/25 bg-[#131726] shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#c79a4b]/30 hover:border-[#e2b154] text-[11px] font-medium text-[#d7cfc0] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="size-3" /> Mặc định
          </button>
          <button
            type="button"
            onClick={() => { play("ui_click"); onClose() }}
            className="px-4 py-1.5 rounded-lg bg-[#e2b154] hover:bg-[#f0be59] text-[#14110b] text-xs font-bold transition-colors cursor-pointer"
          >
            Xong
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
