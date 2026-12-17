"use client"

import { useEffect, useState } from "react"
import { Eye, EyeOff, Pause, Play, RefreshCw, Sparkles, X } from "lucide-react"
import { ChillCitadelBackdrop, type SplashSceneId } from "./chill-citadel-backdrop"
import { AetheriaArtTitle } from "./aetheria-logo"

type OverlayPreviewMode = "clean" | "auth" | "loading"

const SCENE_OPTIONS: Array<{ id: SplashSceneId; label: string; desc: string }> = [
  {
    id: "ionia",
    label: "Mẫu 1: Thánh Địa Ionia",
    desc: "Mây & sương trôi, dải gió uốn lượn, tán lá thu khẽ lay, tia nắng & đốm sáng linh khí",
  },
  {
    id: "moonlit",
    label: "Mẫu 2: Hẻm Núi Trăng Bạc",
    desc: "Mây trôi qua trăng, thác nước đổ, sông băng gợn sóng, áo choàng bay & đèn thành cổ",
  },
  {
    id: "harbor",
    label: "Mẫu 3: Bến Cảng Ánh Sáng",
    desc: "Mặt biển ngọc gợn sóng lấp lánh, khói bếp bay tan vào mây, tia nắng sớm & đèn lồng",
  },
]

interface ArtSamplesGalleryProps {
  onClose?: () => void
}

export function ArtSamplesGallery({ onClose }: ArtSamplesGalleryProps) {
  const [scene, setScene] = useState<SplashSceneId>("ionia")
  const [autoCycle, setAutoCycle] = useState(true)
  const [overlayMode, setOverlayMode] = useState<OverlayPreviewMode>("clean")
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState<0.6 | 1>(1)
  const [controlsHidden, setControlsHidden] = useState(false)
  const [demoPct, setDemoPct] = useState(42)

  useEffect(() => {
    if (overlayMode !== "loading" || paused) return
    const id = setInterval(() => {
      setDemoPct((p) => (p >= 100 ? 0 : +(p + 0.45).toFixed(1)))
    }, 100)
    return () => clearInterval(id)
  }, [overlayMode, paused])

  const radius = 50
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - demoPct / 100)
  const tipRad = ((demoPct / 100) * 360 - 90) * (Math.PI / 180)
  const tipX = 76 + radius * Math.cos(tipRad)
  const tipY = 76 + radius * Math.sin(tipRad)

  const activeSceneMeta = SCENE_OPTIONS.find((s) => s.id === scene) ?? SCENE_OPTIONS[0]

  return (
    <div className="fixed inset-0 z-[120] overflow-hidden select-none bg-[#07090f] text-[#f5eedc]">
      <ChillCitadelBackdrop
        scene={scene}
        autoCycle={autoCycle}
        cycleIntervalMs={9000}
        transitionDurationMs={2400}
        paused={paused}
        speedMultiplier={speed}
        onSceneChange={setScene}
      />

      {/* Measured contrast scrim when testing UI overlays */}
      {overlayMode !== "clean" && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-500"
          style={{
            background:
              overlayMode === "auth"
                ? "radial-gradient(ellipse 76% 60% at 50% 48%, rgba(8, 10, 16, 0.14) 0%, rgba(8, 10, 16, 0.58) 74%, rgba(6, 8, 13, 0.84) 100%)"
                : "radial-gradient(ellipse 84% 64% at 50% 44%, rgba(8, 10, 16, 0.04) 0%, rgba(8, 10, 16, 0.34) 74%, rgba(6, 8, 13, 0.72) 100%)",
          }}
        />
      )}

      {/* Auth Overlay Mockup */}
      {overlayMode === "auth" && (
        <div className="relative z-10 h-full flex flex-col items-center justify-center px-4 gap-4 pointer-events-none">
          <AetheriaArtTitle variant="auth" subtitle="Biên Niên Sử Ánh Sáng & Hư Không" />
          <div className="w-full max-w-[300px] rounded-xl border border-[#c79a4b]/30 bg-[#0a0d16]/80 backdrop-blur-md p-4 shadow-[0_20px_54px_rgba(0,0,0,0.82)] text-center space-y-2.5">
            <p className="text-xs text-[#ede3cc]/90">Khung đăng nhập trên Splash Art động</p>
            <div className="h-8 rounded-lg border border-[#c79a4b]/25 bg-[#121624]/85 flex items-center px-3 text-xs text-[#8c8678]">
              Tên tài khoản...
            </div>
            <div className="h-8 rounded-lg border border-[#c79a4b]/25 bg-[#121624]/85 flex items-center px-3 text-xs text-[#8c8678]">
              Mật khẩu...
            </div>
            <div className="btn-gold py-1.5 rounded-lg text-xs">Đăng Nhập & Vào Game</div>
          </div>
        </div>
      )}

      {/* Loading Overlay Mockup */}
      {overlayMode === "loading" && (
        <div className="relative z-10 h-full flex flex-col justify-between p-5 sm:p-7 pointer-events-none">
          <div className="flex items-start justify-between">
            <AetheriaArtTitle variant="corner" />
            <span className="text-[11px] tracking-[0.12em] uppercase text-[#e6d5ad]/75">
              Xem trước màn hình tải
            </span>
          </div>

          <div className="flex items-end justify-between gap-4 pb-24 sm:pb-20">
            <div className="max-w-md space-y-2">
              <p className="font-display italic text-xs sm:text-[13px] text-[#ede4ce]/92 leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.92)]">
                &ldquo;Hãy hít một hơi thật sâu giữa thung lũng sương mù, trước khi bước vào vòng xoáy định mệnh.&rdquo;
              </p>
              <div className="flex items-center gap-2 text-[11px] text-[#d6cebc]">
                <span aria-hidden="true" className="size-1.5 rotate-45 bg-[#e2b154]/85" />
                <span>Đang đánh thức dòng chảy ma lực cổ đại...</span>
              </div>
            </div>

            <div className="relative size-[92px] sm:size-[118px] shrink-0">
              <svg viewBox="0 0 152 152" fill="none" className="w-full h-full overflow-visible">
                <circle cx="76" cy="76" r="64" stroke="rgba(226, 177, 84, 0.34)" strokeWidth="1" />
                <circle cx="76" cy="76" r={radius} stroke="rgba(226, 177, 84, 0.18)" strokeWidth="2.4" />
                <circle
                  cx="76"
                  cy="76"
                  r={radius}
                  stroke="#F0C764"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 76 76)"
                />
                <circle cx={tipX} cy={tipY} r="4.5" fill="rgba(255, 245, 206, 0.45)" />
                <circle cx={tipX} cy={tipY} r="2.1" fill="#FFFDF3" />
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* Top right close / show-controls */}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        {controlsHidden && (
          <button
            type="button"
            onClick={() => setControlsHidden(false)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#c79a4b]/35 bg-[#0b0e18]/78 backdrop-blur-md text-xs text-[#f5eedc] hover:border-[#e2b154] transition-colors cursor-pointer"
          >
            <Eye className="size-3.5 text-[#e2b154]" />
            <span>Hiện điều khiển</span>
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#c79a4b]/35 bg-[#0b0e18]/80 backdrop-blur-md text-xs text-[#f5eedc] hover:border-[#e2b154] transition-colors cursor-pointer"
          >
            <X className="size-3.5 text-[#e2b154]" />
            <span>Quay lại</span>
          </button>
        )}
      </div>

      {/* Bottom control dock */}
      {!controlsHidden && (
        <aside className="fixed bottom-2.5 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,920px)] rounded-xl border border-[#c79a4b]/35 bg-[#0a0d16]/82 backdrop-blur-md px-2.5 sm:px-3.5 py-2 shadow-[0_16px_42px_rgba(0,0,0,0.82)] space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
            {/* Scene Selector */}
            <div className="flex flex-wrap items-center gap-1 p-0.5 sm:p-1 rounded-lg bg-[#06080e]/90 border border-[#c79a4b]/22">
              {SCENE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScene(opt.id)}
                  className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    scene === opt.id
                      ? "bg-[#e2b154] text-[#14110b]"
                      : "text-[#c8c0ae] hover:text-[#f5eedc]"
                  }`}
                >
                  <Sparkles className="size-3 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>

            {/* Overlay Mode & Playback Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1 p-0.5 sm:p-1 rounded-lg bg-[#06080e]/90 border border-[#c79a4b]/22">
                {(
                  [
                    { id: "clean", label: "Cảnh thuần" },
                    { id: "auth", label: "Đăng nhập" },
                    { id: "loading", label: "Loading" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOverlayMode(tab.id)}
                    className={`px-2 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      overlayMode === tab.id
                        ? "bg-[#6ec89a] text-[#08120d]"
                        : "text-[#c8c0ae] hover:text-[#f5eedc]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setAutoCycle((a) => !a)}
                className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] sm:text-xs transition-colors cursor-pointer whitespace-nowrap ${
                  autoCycle
                    ? "border-[#e2b154]/65 bg-[#e2b154]/18 text-[#f7dc88]"
                    : "border-[#c79a4b]/30 bg-[#121624]/90 text-[#b8b1a1]"
                }`}
              >
                <RefreshCw className="size-3" />
                <span>{autoCycle ? "Tự chuyển" : "Giữ cảnh"}</span>
              </button>

              <button
                type="button"
                onClick={() => setSpeed((s) => (s === 1 ? 0.6 : 1))}
                className="px-2 py-1 rounded-md border border-[#c79a4b]/30 bg-[#121624]/90 hover:border-[#e2b154]/65 text-[11px] sm:text-xs font-mono tabular-nums text-[#ede3cc] transition-colors cursor-pointer whitespace-nowrap"
              >
                {speed === 0.6 ? "0.6x Chill" : "1.0x"}
              </button>

              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="flex items-center gap-1 px-2 py-1 rounded-md border border-[#c79a4b]/30 bg-[#121624]/90 hover:border-[#e2b154]/65 text-[11px] sm:text-xs text-[#ede3cc] transition-colors cursor-pointer whitespace-nowrap"
              >
                {paused ? (
                  <Play className="size-3 text-[#6ec89a]" />
                ) : (
                  <Pause className="size-3 text-[#e2b154]" />
                )}
                <span>{paused ? "Tiếp" : "Dừng"}</span>
              </button>

              <button
                type="button"
                onClick={() => setControlsHidden(true)}
                className="flex items-center gap-1 px-2 py-1 rounded-md border border-[#c79a4b]/25 bg-[#121624]/70 hover:text-[#f5eedc] text-[11px] sm:text-xs text-[#b8b1a1] transition-colors cursor-pointer whitespace-nowrap"
              >
                <EyeOff className="size-3" />
                <span>Ẩn</span>
              </button>
            </div>
          </div>

          <p className="hidden md:block text-[11px] text-[#b8b1a1] border-t border-[#c79a4b]/15 pt-1.5">
            {activeSceneMeta.desc}
          </p>
        </aside>
      )}
    </div>
  )
}
