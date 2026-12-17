"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, LogIn, Maximize, Minimize, User, UserPlus, Volume2, VolumeX } from "lucide-react"
import { AetheriaArtTitle } from "./aetheria-logo"
import { ChillCitadelBackdrop, SPLASH_SCENE_SOURCES } from "./chill-citadel-backdrop"
import { INDIE_ART } from "./indie-art"
import { getSharedPortalAudio, type PortalSurroundAudio } from "@/lib/game/audio/portal-audio"
import { getMusicMuted, getMusicVolume, toggleMusicMuted } from "@/hooks/use-sound"
import {
  cloudLoad,
  cloudLogin,
  cloudLogout,
  cloudRegister,
  supabase,
} from "@/lib/game/services/cloud-save"
import { setStorageUsername } from "@/lib/game/state/store"
import type { GameState } from "@/lib/game/types"

const ENTER_LOAD_DURATION_MS = 2_400
const LOGOUT_LOAD_DURATION_MS = 1_100

interface PreloadStep {
  label: string
  run: () => Promise<unknown>
}

function preloadImage(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve()
      return
    }
    const img = new window.Image()
    img.referrerPolicy = "no-referrer"
    img.onload = () => resolve()
    img.onerror = () => resolve()
    img.src = src
  })
}

function getDocumentFullscreenElement(): Element | null {
  if (typeof document === "undefined") return null
  const doc = document as Document & { webkitFullscreenElement?: Element | null }
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

function enterFullscreenSafe() {
  if (typeof document === "undefined") return
  try {
    if (getDocumentFullscreenElement()) return
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void
    }
    if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => {})
    } else if (el.webkitRequestFullscreen) {
      void Promise.resolve(el.webkitRequestFullscreen()).catch(() => {})
    }
  } catch {
    // Ignore browser/iframe fullscreen restrictions
  }
}

async function toggleFullscreenSafe() {
  if (typeof document === "undefined") return
  try {
    if (!getDocumentFullscreenElement()) {
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: () => Promise<void> | void
      }
      if (el.requestFullscreen) {
        await el.requestFullscreen()
      } else if (el.webkitRequestFullscreen) {
        await Promise.resolve(el.webkitRequestFullscreen())
      }
    } else {
      const doc = document as Document & {
        webkitExitFullscreen?: () => Promise<void> | void
      }
      if (document.exitFullscreen) {
        await document.exitFullscreen()
      } else if (doc.webkitExitFullscreen) {
        await Promise.resolve(doc.webkitExitFullscreen())
      }
    }
  } catch {
    // Ignore browser/iframe fullscreen restrictions
  }
}

const PRELOAD_STEPS: PreloadStep[] = [
  {
    label: "Đang đánh thức dòng chảy ma lực cổ đại...",
    run: () =>
      Promise.all([
        import("@/lib/game/engine/combat"),
        import("@/lib/game/data/skills"),
      ]),
  },
  {
    label: "Đang mở thư viện anh hùng & tộc hệ...",
    run: () =>
      Promise.all([
        import("@/lib/game/data/heroes"),
        import("@/lib/game/data/factions"),
        import("@/lib/game/data/blessings"),
      ]),
  },
  {
    label: "Đang phác họa bản đồ chiến trường & thánh tháp...",
    run: () =>
      Promise.all([
        import("./tabs/battle-tab"),
        import("./tabs/heroes-tab"),
        import("./tabs/recruit-tab"),
        import("./tabs/inventory-tab"),
      ]),
  },
  {
    label: "Đang thắp sáng chòm sao thiên tượng & cổ vật...",
    run: () =>
      Promise.all([
        import("./tabs/skill-tree-tab"),
        import("./tabs/tower-tab"),
        import("./tabs/raid-tab"),
      ]),
  },
  {
    label: "Đang kết tinh ánh sáng bình minh cõi Aetheria...",
    run: () =>
      Promise.all([
        preloadImage(SPLASH_SCENE_SOURCES.ionia),
        preloadImage(SPLASH_SCENE_SOURCES.moonlit),
        preloadImage(SPLASH_SCENE_SOURCES.harbor),
        preloadImage(INDIE_ART.worldMap),
        preloadImage(INDIE_ART.combatBridge),
      ]),
  },
]

const CHILL_STATUS_PHASES = [
  { upTo: 18, text: "Đang đánh thức dòng chảy ma lực cổ đại..." },
  { upTo: 38, text: "Đang lắng nghe tiếng vọng từ sáu ngọn tháp..." },
  { upTo: 58, text: "Đang triệu hồi ký ức các anh hùng tiền bối..." },
  { upTo: 78, text: "Đang căn chỉnh vòng xoay thiên tượng Aetheria..." },
  { upTo: 94, text: "Đang dệt ánh bình minh trên thung lũng sương..." },
  { upTo: 100, text: "Cổng thiên giới đã mở — chuẩn bị khởi hành..." },
]

const LOGOUT_STATUS_PHASES = [
  { upTo: 35, text: "Đang niêm phong nhật ký hành trình..." },
  { upTo: 72, text: "Đang khép lại cánh cổng cõi Aetheria..." },
  { upTo: 100, text: "Đang trở về sảnh đăng nhập..." },
]

const LORE_LINES: string[] = [
  "\"Khi sáu ngọn tháp cổ rung lên cùng nhịp, ranh giới giữa Ánh Sáng và Hư Không sẽ một lần nữa mở lối.\"",
  "\"Hãy hít một hơi thật sâu giữa thung lũng sương mù, trước khi bước vào vòng xoáy định mệnh.\"",
  "\"Sắp xếp tướng Đấu Sĩ ở tiền tuyến để che chắn cho Pháp Sư và Xạ Thủ tuyến sau.\"",
  "\"Những anh hùng chung một Tộc Hệ khi kề vai sát cánh sẽ đánh thức thánh ấn cộng hưởng.\"",
  "\"Mỗi vết nứt cổ vật đều ẩn chứa ký ức của những vị thần từng canh giữ bầu trời đêm.\"",
  "\"Ánh sao dẫn lối không bao giờ vội vã — mọi chiến thắng lớn đều khởi đầu từ sự tĩnh tại.\"",
]

const LOGOUT_LORE_LINES: string[] = [
  "\"Ánh lửa trại vẫn chờ nơi thung lũng sương — hẹn gặp lại khi người lữ hành quay trở về.\"",
  "\"Mọi chiến công và dấu chân trên cõi Aetheria đều được biên niên sử gìn giữ vẹn nguyên.\"",
]

// WebGL live cycling Splash Art & atmospheric FX are rendered by <ChillCitadelBackdrop autoCycle />

function CelestialAstrolabeLoader({ pct }: { pct: number }) {
  const uid = useId().replace(/:/g, "")
  const arcGradId = `astro-arc-${uid}`
  const coreGlowId = `astro-glow-${uid}`

  const radius = 50
  const circumference = 2 * Math.PI * radius
  const clampedPct = Math.max(0, Math.min(100, pct))
  const dashOffset = circumference * (1 - clampedPct / 100)

  const tipAngleRad = ((clampedPct / 100) * 360 - 90) * (Math.PI / 180)
  const tipX = 76 + radius * Math.cos(tipAngleRad)
  const tipY = 76 + radius * Math.sin(tipAngleRad)

  return (
    <div
      role="status"
      aria-label="Đang nạp trò chơi"
      className="relative size-[76px] sm:size-[104px] md:size-[128px] flex items-center justify-center"
    >
      <div
        aria-hidden="true"
        className="absolute inset-2 rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(226, 177, 84, 0.16) 0%, rgba(110, 200, 154, 0.06) 50%, transparent 74%)",
        }}
      />

      <svg
        viewBox="0 0 152 152"
        fill="none"
        className="w-full h-full overflow-visible drop-shadow-[0_6px_22px_rgba(0,0,0,0.82)]"
      >
        <defs>
          <linearGradient id={arcGradId} x1="20" y1="20" x2="132" y2="132" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9A6B22" />
            <stop offset="50%" stopColor="#F0C764" />
            <stop offset="100%" stopColor="#FFF7DC" />
          </linearGradient>
          <radialGradient id={coreGlowId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F7DC88" stopOpacity="0.24" />
            <stop offset="65%" stopColor="#6EC89A" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#080A10" stopOpacity="0" />
          </radialGradient>
        </defs>

        <g
          className="pc-astrolabe"
          style={{
            transformOrigin: "76px 76px",
            animation: "pcAstroSpinCW 36s linear infinite",
          }}
        >
          <circle cx="76" cy="76" r="70" stroke="rgba(226, 177, 84, 0.24)" strokeWidth="0.9" strokeDasharray="3 5" />
          <circle cx="76" cy="76" r="63" stroke="rgba(226, 177, 84, 0.36)" strokeWidth="1" />

          {Array.from({ length: 24 }, (_, idx) => {
            const isMajor = idx % 6 === 0
            const isMid = idx % 3 === 0
            const angle = idx * 15
            const r1 = isMajor ? 58 : isMid ? 60 : 61.5
            const r2 = isMajor ? 69 : 66
            return (
              <line
                key={idx}
                x1="76"
                y1={76 - r1}
                x2="76"
                y2={76 - r2}
                stroke={isMajor ? "#F7DC88" : "rgba(226, 177, 84, 0.55)"}
                strokeWidth={isMajor ? "1.35" : "0.75"}
                transform={`rotate(${angle} 76 76)`}
              />
            )
          })}

          {[0, 90, 180, 270].map((deg) => (
            <path
              key={deg}
              d="M 76 3.5 L 78.6 6.8 L 76 10.1 L 73.4 6.8 Z"
              fill="#F7DC88"
              opacity="0.9"
              transform={`rotate(${deg} 76 76)`}
            />
          ))}
        </g>

        <circle cx="76" cy="76" r={radius} stroke="rgba(226, 177, 84, 0.14)" strokeWidth="2.4" />

        <circle
          cx="76"
          cy="76"
          r={radius}
          stroke={`url(#${arcGradId})`}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 76 76)"
        />

        {clampedPct > 0.5 && (
          <g>
            <circle cx={tipX} cy={tipY} r="5.5" fill="rgba(255, 245, 206, 0.34)" />
            <circle cx={tipX} cy={tipY} r="2.2" fill="#FFFDF3" />
          </g>
        )}

        <g
          className="pc-astrolabe"
          style={{
            transformOrigin: "76px 76px",
            animation: "pcAstroSpinCCW 14s linear infinite",
          }}
        >
          <circle cx="76" cy="76" r="39" stroke="rgba(110, 200, 154, 0.28)" strokeWidth="0.9" strokeDasharray="1.5 4.5" />
          <circle cx="76" cy="37" r="3.4" fill="#F8DE7E" />
          <circle cx="76" cy="37" r="6.5" fill="rgba(248, 222, 126, 0.22)" />
          <circle cx="76" cy="115" r="2.6" fill="#6EC89A" />
          <circle cx="76" cy="115" r="5.4" fill="rgba(110, 200, 154, 0.22)" />
        </g>

        <g
          className="pc-astrolabe"
          style={{
            transformOrigin: "76px 76px",
            animation: "pcAstroSpinCW 24s linear infinite",
          }}
        >
          <circle cx="76" cy="76" r="29" fill={`url(#${coreGlowId})`} />
          <polygon
            points="76,47 82,70 105,76 82,82 76,105 70,82 47,76 70,70"
            stroke="rgba(226, 177, 84, 0.34)"
            strokeWidth="0.9"
            fill="rgba(12, 15, 25, 0.48)"
          />
          <polygon
            points="76,54 79.5,72.5 98,76 79.5,79.5 76,98 72.5,79.5 54,76 72.5,72.5"
            stroke="rgba(248, 222, 126, 0.30)"
            strokeWidth="0.75"
            transform="rotate(45 76 76)"
          />
        </g>

        <circle
          cx="76"
          cy="76"
          r="20"
          fill="rgba(8, 10, 16, 0.84)"
          stroke="rgba(226, 177, 84, 0.38)"
          strokeWidth="0.9"
        />
        <g
          className="pc-astrolabe"
          style={{
            transformOrigin: "76px 76px",
            animation: "pcAstroSpinCCW 20s linear infinite",
          }}
        >
          <path
            d="M 76 63 L 78.8 73.2 L 89 76 L 78.8 78.8 L 76 89 L 73.2 78.8 L 63 76 L 73.2 73.2 Z"
            fill="#F8DE7E"
            opacity="0.92"
          />
          <circle cx="76" cy="76" r="2.2" fill="#FFFDF5" />
        </g>
      </svg>
    </div>
  )
}

export function GameLoadingScreen({
  mode = "entry",
  visibleOverlay = true,
  onComplete,
  onBackdropReady,
}: {
  mode?: "entry" | "logout"
  visibleOverlay?: boolean
  onComplete: () => void
  onBackdropReady?: () => void
}) {
  const isLogoutProp = mode === "logout"
  const [activeKind, setActiveKind] = useState<"enter" | "logout">(isLogoutProp ? "logout" : "enter")
  const [stage, setStage] = useState<"auth" | "loading">(isLogoutProp ? "loading" : "auth")
  const [authVisible, setAuthVisible] = useState(!isLogoutProp)
  const [loadingVisible, setLoadingVisible] = useState(isLogoutProp)

  const [displayPct, setDisplayPct] = useState(0)
  const [statusLabel, setStatusLabel] = useState(
    isLogoutProp ? LOGOUT_STATUS_PHASES[0].text : CHILL_STATUS_PHASES[0].text
  )
  const [loreIdx, setLoreIdx] = useState(0)
  const [journeyOwner, setJourneyOwner] = useState<string | null>(null)

  const [sessionUser, setSessionUser] = useState<string | null>(null)
  const [authMode, setAuthMode] = useState<"login" | "register">("login")
  const [uname, setUname] = useState("")
  const [pwd, setPwd] = useState("")
  const [pwd2, setPwd2] = useState("")
  const [showPwd, setShowPwd] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authErr, setAuthErr] = useState("")
  const [musicMuted, setMusicMuted] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const enteredRef = useRef(false)
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const rafRef = useRef<number | null>(null)
  const audioRef = useRef<PortalSurroundAudio | null>(null)
  const unlockCleanupRef = useRef<(() => void) | null>(null)

  const getPortalAudio = useCallback(() => {
    const shared = getSharedPortalAudio()
    audioRef.current = shared
    return shared
  }, [])

  const clearUnlockListeners = useCallback(() => {
    if (unlockCleanupRef.current) {
      unlockCleanupRef.current()
      unlockCleanupRef.current = null
    }
  }, [])

  const startLoginMusicWithUnlock = useCallback(() => {
    clearUnlockListeners()
    const audio = getPortalAudio()
    void audio.startLoginMusic().then((started) => {
      if (started || typeof window === "undefined") return
      const onFirstGesture = (ev: Event) => {
        clearUnlockListeners()
        const target = ev.target as HTMLElement | null
        if (target?.closest?.('[data-portal-enter="true"]')) {
          audio.primeOnGesture()
          return
        }
        if (audio.getPhase() === "login" || audio.getPhase() === "idle") {
          void audio.startLoginMusic()
        }
      }
      window.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true })
      window.addEventListener("keydown", onFirstGesture, { capture: true, passive: true })
      unlockCleanupRef.current = () => {
        window.removeEventListener("pointerdown", onFirstGesture, { capture: true })
        window.removeEventListener("keydown", onFirstGesture, { capture: true })
      }
    })
  }, [clearUnlockListeners, getPortalAudio])

  const handleTogglePortalMusic = useCallback(() => {
    const nextMuted = toggleMusicMuted()
    setMusicMuted(nextMuted)
    const audio = getPortalAudio()
    audio.syncSettings(nextMuted, getMusicVolume())
    if (!nextMuted) {
      audio.primeOnGesture()
      if (stage === "auth" && !audio.isTransitionSfxPlaying()) {
        void audio.startLoginMusic()
      }
    }
  }, [getPortalAudio, stage])

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreenSafe()
  }, [])

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout)
    timersRef.current = []
  }, [])

  const transitionToStage = useCallback(
    (nextStage: "auth" | "loading", ownerName?: string | null, kind: "enter" | "logout" = "enter") => {
      clearTimers()
      if (nextStage === "loading") {
        clearUnlockListeners()
        enteredRef.current = false
        setActiveKind(kind)
        setJourneyOwner(ownerName ?? null)
        setDisplayPct(0)
        setStatusLabel(kind === "logout" ? LOGOUT_STATUS_PHASES[0].text : CHILL_STATUS_PHASES[0].text)
        setAuthVisible(false)
        const audio = getPortalAudio()
        if (kind === "enter") {
          audio.triggerLoginEntrySequence()
        } else {
          audio.triggerLogoutSequence()
        }
        const t = setTimeout(() => {
          setStage("loading")
          requestAnimationFrame(() => setLoadingVisible(true))
        }, 540)
        timersRef.current.push(t)
      } else {
        setLoadingVisible(false)
        startLoginMusicWithUnlock()
        const t = setTimeout(() => {
          setActiveKind("enter")
          setStage("auth")
          requestAnimationFrame(() => setAuthVisible(true))
        }, 560)
        timersRef.current.push(t)
      }
    },
    [clearTimers, clearUnlockListeners, getPortalAudio, startLoginMusicWithUnlock]
  )

  useEffect(() => {
    if (stage !== "auth") return
    let mounted = true
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (!mounted) return
        const email = data?.user?.email
        setSessionUser(email ? email.replace("@aetheria.game", "") : null)
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [stage])

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(getDocumentFullscreenElement()))
    syncFullscreen()
    document.addEventListener("fullscreenchange", syncFullscreen)
    document.addEventListener("webkitfullscreenchange", syncFullscreen)
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen)
      document.removeEventListener("webkitfullscreenchange", syncFullscreen)
    }
  }, [])

  useEffect(() => {
    const audio = getPortalAudio()
    const syncAudio = () => {
      const muted = getMusicMuted()
      setMusicMuted(muted)
      audio.syncSettings(muted, getMusicVolume())
    }
    syncAudio()
    window.addEventListener("aetheria-audio-changed", syncAudio)

    if (isLogoutProp) {
      // Avoid restarting if logout button already triggered the transition SFX inside the user gesture
      if (audio.getPhase() !== "logout_sfx") {
        audio.triggerLogoutSequence()
      }
    } else {
      startLoginMusicWithUnlock()
    }
    return () => {
      window.removeEventListener("aetheria-audio-changed", syncAudio)
      clearTimers()
      clearUnlockListeners()
      if (!audio.isTransitionSfxPlaying() && !enteredRef.current) {
        audio.fadeOutBgmOnly(0.3)
      }
    }
    // Mount/unmount lifecycle tied to portalKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (stage !== "loading") return
    const isLogout = activeKind === "logout"
    const lines = isLogout ? LOGOUT_LORE_LINES : LORE_LINES
    const id = setInterval(() => {
      setLoreIdx((i) => (i + 1) % lines.length)
    }, isLogout ? 4200 : 8200)
    return () => clearInterval(id)
  }, [stage, activeKind])

  const skipLoadRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (stage !== "loading") {
      skipLoadRef.current = null
      return
    }
    const isLogout = activeKind === "logout"
    let mounted = true
    const startTime = performance.now()
    const totalDuration = isLogout ? LOGOUT_LOAD_DURATION_MS : ENTER_LOAD_DURATION_MS
    const statusPhases = isLogout ? LOGOUT_STATUS_PHASES : CHILL_STATUS_PHASES
    let modulesReady = isLogout

    if (!isLogout) {
      const runPreloads = async () => {
        for (const step of PRELOAD_STEPS) {
          if (!mounted) return
          try {
            await step.run()
          } catch {
            // Non-fatal fallback
          }
        }
        modulesReady = true
      }
      runPreloads()
    }

    const handleLoadDone = () => {
      if (!mounted) return
      if (isLogout) {
        setSessionUser(null)
        setPwd("")
        setPwd2("")
        setAuthErr("")
        transitionToStage("auth", null, "enter")
        onComplete()
      } else {
        if (enteredRef.current) return
        enteredRef.current = true
        getPortalAudio().triggerEnterLobbySequence()
        onComplete()
      }
    }

    skipLoadRef.current = () => {
      if (!mounted) return
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      setDisplayPct(100)
      handleLoadDone()
    }

    const tick = (now: number) => {
      if (!mounted) return
      const elapsed = now - startTime
      const linearT = Math.min(1, elapsed / totalDuration)
      const easedT = 1 - Math.pow(1 - linearT, 1.15)
      const rawPct = easedT * 100
      const clamped = modulesReady ? rawPct : Math.min(96, rawPct)

      setDisplayPct(clamped)

      const phase =
        statusPhases.find((p) => clamped <= p.upTo) ??
        statusPhases[statusPhases.length - 1]
      setStatusLabel(phase.text)

      if (linearT >= 1 && modulesReady) {
        setDisplayPct(100)
        const enterDelay = setTimeout(handleLoadDone, 220)
        timersRef.current.push(enterDelay)
        return
      }

      if (elapsed >= totalDuration + 2500) {
        setDisplayPct(100)
        handleLoadDone()
        return
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)
    return () => {
      mounted = false
      skipLoadRef.current = null
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [stage, activeKind, getPortalAudio, onComplete, transitionToStage])

  const handleContinueSession = useCallback(async () => {
    if (!sessionUser || authLoading) return
    getPortalAudio().primeOnGesture()
    enterFullscreenSafe()
    setAuthLoading(true)
    setAuthErr("")
    try {
      setStorageUsername(sessionUser)
      const loaded = await cloudLoad()
      if (loaded.ok && loaded.saveData) {
        try {
          const { combat: _, ...persistable } = loaded.saveData as GameState
          window.localStorage.setItem(
            `aetheria-save-v1:${sessionUser.trim().toLowerCase()}`,
            JSON.stringify(persistable)
          )
        } catch {
          // Ignore storage quota issues
        }
      }
      transitionToStage("loading", sessionUser, "enter")
    } finally {
      setAuthLoading(false)
    }
  }, [sessionUser, authLoading, getPortalAudio, transitionToStage])

  const handleSwitchAccount = useCallback(async () => {
    setAuthLoading(true)
    setAuthErr("")
    try {
      await cloudLogout()
      setSessionUser(null)
      setStorageUsername(null)
    } finally {
      setAuthLoading(false)
    }
  }, [])

  const handlePlayAsGuest = useCallback(async () => {
    if (authLoading) return
    getPortalAudio().primeOnGesture()
    enterFullscreenSafe()
    setAuthLoading(true)
    setAuthErr("")
    try {
      if (sessionUser) {
        await cloudLogout()
      }
      setStorageUsername(null)
      transitionToStage("loading", null, "enter")
    } finally {
      setAuthLoading(false)
    }
  }, [sessionUser, authLoading, getPortalAudio, transitionToStage])

  const handleAccountSubmit = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault()
      if (authLoading) return
      const cleanName = uname.trim().toLowerCase()
      if (cleanName.length < 3) {
        setAuthErr("Tên tài khoản phải có ít nhất 3 ký tự.")
        return
      }
      if (pwd.length < 6) {
        setAuthErr("Mật khẩu phải có ít nhất 6 ký tự.")
        return
      }
      if (authMode === "register" && pwd !== pwd2) {
        setAuthErr("Mật khẩu nhập lại không khớp.")
        return
      }

      getPortalAudio().primeOnGesture()
      enterFullscreenSafe()
      setAuthLoading(true)
      setAuthErr("")
      try {
        if (authMode === "register") {
          const reg = await cloudRegister(cleanName, pwd)
          if (!reg.ok) {
            setAuthErr(reg.error ?? "Không thể tạo tài khoản.")
            return
          }
          const log = await cloudLogin(cleanName, pwd)
          if (!log.ok) {
            setAuthErr(log.error ?? "Tạo tài khoản thành công nhưng không thể đăng nhập.")
            return
          }
          setStorageUsername(cleanName)
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur()
          }
          setPwd("")
          setPwd2("")
          setShowPwd(false)
          transitionToStage("loading", cleanName, "enter")
        } else {
          const log = await cloudLogin(cleanName, pwd)
          if (!log.ok) {
            setAuthErr(log.error ?? "Sai tài khoản hoặc mật khẩu.")
            return
          }
          setStorageUsername(cleanName)
          const loaded = await cloudLoad()
          if (loaded.ok && loaded.saveData) {
            try {
              const { combat: _, ...persistable } = loaded.saveData as GameState
              window.localStorage.setItem(
                `aetheria-save-v1:${cleanName}`,
                JSON.stringify(persistable)
              )
            } catch {
              // Ignore storage quota issues
            }
          }
          if (document.activeElement instanceof HTMLElement) {
            document.activeElement.blur()
          }
          setPwd("")
          setPwd2("")
          setShowPwd(false)
          transitionToStage("loading", cleanName, "enter")
        }
      } finally {
        setAuthLoading(false)
      }
    },
    [authLoading, authMode, uname, pwd, pwd2, getPortalAudio, transitionToStage]
  )

  const isLogoutActive = activeKind === "logout"
  const activeLoreLines = isLogoutActive ? LOGOUT_LORE_LINES : LORE_LINES
  const safeLoreLine = activeLoreLines[loreIdx % activeLoreLines.length]

  return (
    <div
      aria-label="Cổng đăng nhập và khởi động Aetheria"
      className="fixed inset-0 z-[9999] w-screen h-dvh flex flex-col justify-between overflow-hidden select-none bg-[#080a10]"
      style={{
        opacity: visibleOverlay ? 1 : 0,
        transform: visibleOverlay ? "scale(1)" : "scale(1.022)",
        transition:
          "opacity 1.15s cubic-bezier(0.22, 1, 0.36, 1), transform 1.15s cubic-bezier(0.22, 1, 0.36, 1)",
        pointerEvents: visibleOverlay ? "auto" : "none",
      }}
    >
      {/* 1. Multi-Scene Cycling WebGL Live Splash Art + Painterly Atmosphere */}
      <ChillCitadelBackdrop
        autoCycle
        cycleIntervalMs={15500}
        transitionDurationMs={2800}
        onReady={onBackdropReady}
      />

      {/* 2. Measured Scrims for Depth & Crisp Readability */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            stage === "auth" && authVisible
              ? "radial-gradient(ellipse 76% 60% at 50% 48%, rgba(8, 10, 16, 0.22) 0%, rgba(8, 10, 16, 0.68) 74%, rgba(6, 8, 13, 0.88) 100%)"
              : "radial-gradient(ellipse 82% 64% at 50% 44%, rgba(8, 10, 16, 0.04) 0%, rgba(8, 10, 16, 0.38) 74%, rgba(6, 8, 13, 0.78) 100%)",
          transition: "background 0.85s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 h-44 sm:h-56 bg-gradient-to-t from-[#06080d]/90 via-[#080b13]/48 to-transparent"
      />

      {/* 4. Hairline Perimeter Framing */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-2.5 sm:inset-4 border border-[#e2b154]/14 rounded-lg"
      />

      {/* 4b. Discreet Top-Right Fullscreen & Music Toggles on Auth Stage */}
      {stage === "auth" && (
        <div className="fixed top-3.5 right-3.5 sm:top-5 sm:right-5 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleFullscreen}
            aria-label={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
            title={isFullscreen ? "Thoát toàn màn hình" : "Toàn màn hình"}
            className="header-icon-btn size-8 sm:size-9 rounded-full flex items-center justify-center text-[#efe3c2] hover:text-white cursor-pointer"
          >
            {isFullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
          </button>
          <button
            type="button"
            data-mute-click="true"
            onClick={handleTogglePortalMusic}
            aria-label={musicMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
            title={musicMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
            className="header-icon-btn size-8 sm:size-9 rounded-full flex items-center justify-center text-[#efe3c2] hover:text-white cursor-pointer"
          >
            {musicMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
        </div>
      )}

      {/* 5. Top Row on Loading Stage */}
      {stage === "loading" && (
        <div
          className="relative z-10 flex items-start justify-between px-4 sm:px-6 pt-3.5 sm:pt-5 shrink-0"
          style={{
            opacity: loadingVisible ? 1 : 0,
            transform: loadingVisible ? "translate3d(0, 0, 0)" : "translate3d(-8px, -6px, 0)",
            transition:
              "opacity 0.5s cubic-bezier(0.16, 1, 0.3, 1), transform 0.5s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <AetheriaArtTitle variant="corner" />

          <div className="flex items-center gap-2.5 pt-0.5 pr-0.5">
            <div className="text-[10px] sm:text-[11px] tracking-[0.12em] uppercase text-[#e6d5ad]/75">
              {isLogoutActive
                ? "Đang đăng xuất"
                : journeyOwner
                  ? `Lữ khách: ${journeyOwner}`
                  : "Chế độ Khách"}
            </div>
            <button
              type="button"
              data-mute-click="true"
              onClick={handleTogglePortalMusic}
              aria-label={musicMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
              title={musicMuted ? "Bật nhạc nền" : "Tắt nhạc nền"}
              className="header-icon-btn size-7 sm:size-8 rounded-full flex items-center justify-center text-[#efe3c2] hover:text-white cursor-pointer shrink-0"
            >
              {musicMuted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* 6. Main Center Content */}
      {stage === "auth" ? (
        <div
          className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col [@media(max-height:540px)]:flex-row items-center justify-center px-4 sm:px-6 py-4 [@media(max-height:540px)]:py-2 gap-3 sm:gap-4 [@media(max-height:540px)]:gap-6"
          style={{
            opacity: authVisible ? 1 : 0,
            transform: authVisible ? "scale(1) translate3d(0, 0, 0)" : "scale(0.96) translate3d(0, -10px, 0)",
            transition:
              "opacity 0.45s cubic-bezier(0.16, 1, 0.3, 1), transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="shrink-0">
            <AetheriaArtTitle
              variant="auth"
              subtitle="Biên Niên Sử Ánh Sáng & Hư Không"
            />
          </div>

          <div className="w-full max-w-[286px] sm:max-w-[306px] [@media(max-height:540px)]:max-w-[272px] rounded-xl border border-[#c79a4b]/30 bg-[#0a0d16]/82 backdrop-blur-md p-3.5 sm:p-4 [@media(max-height:540px)]:p-3 shadow-[0_20px_54px_rgba(0,0,0,0.86),inset_0_1px_0_rgba(255,244,210,0.08)]">
            {sessionUser ? (
              <div className="space-y-2.5 text-center">
                <div className="space-y-0.5">
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#b8b1a1]">
                    Tài khoản đã liên kết
                  </p>
                  <p className="font-display text-base sm:text-lg font-bold text-[#f7dc88]">
                    {sessionUser}
                  </p>
                </div>

                {authErr && (
                  <p className="text-[11px] text-[#e77161] flex items-center justify-center gap-1.5">
                    <AlertCircle className="size-3.5 shrink-0" />
                    <span>{authErr}</span>
                  </p>
                )}

                <button
                  type="button"
                  data-portal-enter="true"
                  data-mute-click="true"
                  onClick={handleContinueSession}
                  disabled={authLoading}
                  className="btn-gold w-full py-2 px-3 rounded-lg text-xs sm:text-[13px] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {authLoading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <>
                      <span>Tiếp Tục Hành Trình</span>
                      <ArrowRight className="size-3.5" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-center gap-2.5 pt-0.5 text-[11px] text-[#b8b1a1]">
                  <button
                    type="button"
                    onClick={handleSwitchAccount}
                    disabled={authLoading}
                    className="hover:text-[#f5eedc] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Đổi tài khoản
                  </button>
                  <span aria-hidden="true" className="text-[#c79a4b]/40">·</span>
                  <button
                    type="button"
                    data-portal-enter="true"
                    data-mute-click="true"
                    onClick={handlePlayAsGuest}
                    disabled={authLoading}
                    className="hover:text-[#f5eedc] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Chơi với tư cách Khách
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 p-0.5 rounded-lg bg-[#06080e]/90 border border-[#c79a4b]/22">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("login")
                      setAuthErr("")
                    }}
                    className={`py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      authMode === "login"
                        ? "bg-[#e2b154] text-[#14110b] shadow-sm"
                        : "text-[#c8c0ae] hover:text-[#f5eedc]"
                    }`}
                  >
                    Đăng Nhập
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("register")
                      setAuthErr("")
                    }}
                    className={`py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      authMode === "register"
                        ? "bg-[#e2b154] text-[#14110b] shadow-sm"
                        : "text-[#c8c0ae] hover:text-[#f5eedc]"
                    }`}
                  >
                    Tạo Tài Khoản
                  </button>
                </div>

                <div
                  role="group"
                  aria-label={authMode === "login" ? "Đăng nhập tài khoản" : "Tạo tài khoản mới"}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      void handleAccountSubmit()
                    }
                  }}
                  className="space-y-1.5"
                >
                  <div>
                    <input
                      id="aetheria-entry-a"
                      name="aetheria_entry_a"
                      type="text"
                      aria-label="Tên tài khoản"
                      value={uname}
                      onChange={(e) => setUname(e.target.value)}
                      placeholder="Tên tài khoản..."
                      maxLength={30}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-bwignore="true"
                      data-form-type="other"
                      className="w-full px-2.5 py-1.5 text-xs text-[#f5eedc] placeholder:text-[#8c8678] border border-[#c79a4b]/28 rounded-lg"
                    />
                  </div>
                  <div className="relative">
                    <input
                      id="aetheria-entry-b"
                      name="aetheria_entry_b"
                      type="text"
                      aria-label="Mật khẩu"
                      value={pwd}
                      onChange={(e) => setPwd(e.target.value)}
                      onCopy={(e) => {
                        if (!showPwd) e.preventDefault()
                      }}
                      onCut={(e) => {
                        if (!showPwd) e.preventDefault()
                      }}
                      placeholder="Mật khẩu (tối thiểu 6 ký tự)..."
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      data-lpignore="true"
                      data-1p-ignore="true"
                      data-bwignore="true"
                      data-form-type="other"
                      className={`w-full pl-2.5 pr-8 py-1.5 text-xs text-[#f5eedc] placeholder:text-[#8c8678] border border-[#c79a4b]/28 rounded-lg ${
                        showPwd ? "" : "aetheria-secret-input"
                      }`}
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowPwd((v) => !v)}
                      aria-label={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      title={showPwd ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9f998a] hover:text-[#f5eedc] transition-colors cursor-pointer p-0.5"
                    >
                      {showPwd ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                    </button>
                  </div>
                  {authMode === "register" && (
                    <div>
                      <input
                        id="aetheria-entry-c"
                        name="aetheria_entry_c"
                        type="text"
                        aria-label="Nhập lại mật khẩu"
                        value={pwd2}
                        onChange={(e) => setPwd2(e.target.value)}
                        onCopy={(e) => {
                          if (!showPwd) e.preventDefault()
                        }}
                        onCut={(e) => {
                          if (!showPwd) e.preventDefault()
                        }}
                        placeholder="Nhập lại mật khẩu..."
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-bwignore="true"
                        data-form-type="other"
                        className={`w-full px-2.5 py-1.5 text-xs text-[#f5eedc] placeholder:text-[#8c8678] border border-[#c79a4b]/28 rounded-lg ${
                          showPwd ? "" : "aetheria-secret-input"
                        }`}
                      />
                    </div>
                  )}

                  {authErr && (
                    <p className="text-[10.5px] text-[#e77161] flex items-center gap-1 pt-0.5">
                      <AlertCircle className="size-3 shrink-0" />
                      <span>{authErr}</span>
                    </p>
                  )}

                  <button
                    type="button"
                    data-portal-enter="true"
                    data-mute-click="true"
                    onClick={() => void handleAccountSubmit()}
                    disabled={authLoading}
                    className="btn-gold w-full min-h-[40px] [@media(max-height:540px)]:min-h-[36px] py-2 [@media(max-height:540px)]:py-1.5 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 mt-0.5"
                  >
                    {authLoading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : authMode === "login" ? (
                      <LogIn className="size-3.5" />
                    ) : (
                      <UserPlus className="size-3.5" />
                    )}
                    <span>
                      {authMode === "login" ? "Đăng Nhập & Vào Game" : "Tạo Tài Khoản & Vào Game"}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent to-[#c79a4b]/30" />
                  <span className="text-[10px] text-[#9f998a]">hoặc</span>
                  <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent to-[#c79a4b]/30" />
                </div>

                <button
                  type="button"
                  data-portal-enter="true"
                  data-mute-click="true"
                  onClick={handlePlayAsGuest}
                  disabled={authLoading}
                  className="w-full min-h-[40px] [@media(max-height:540px)]:min-h-[36px] py-2 [@media(max-height:540px)]:py-1.5 px-3 rounded-lg border border-[#c79a4b]/35 bg-[#121624]/80 hover:bg-[#192034] hover:border-[#e2b154]/65 text-xs font-medium text-[#ede3cc] flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <User className="size-3.5 text-[#e2b154]" />
                  <span>Chơi Với Tư Cách Khách</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 pointer-events-none" />
      )}

      {/* 7. Bottom Bar on Loading Stage */}
      {stage === "loading" && (
        <div
          className="relative z-10 flex items-end justify-between gap-4 px-4 sm:px-8 pb-4 sm:pb-7 shrink-0"
          style={{
            opacity: loadingVisible ? 1 : 0,
            transform: loadingVisible ? "translate3d(0, 0, 0)" : "translate3d(0, 12px, 0)",
            transition:
              "opacity 0.55s cubic-bezier(0.16, 1, 0.3, 1), transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <div className="max-w-[60vw] sm:max-w-md space-y-1.5 sm:space-y-2 pb-0.5">
            <p className="font-display italic text-[11px] sm:text-[13px] text-[#ede4ce]/90 leading-snug sm:leading-relaxed drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              {safeLoreLine}
            </p>
            <div className="flex items-center gap-2 text-[10px] sm:text-[11px] text-[#b8b1a1] tracking-[0.03em]">
              <span aria-hidden="true" className="size-1.5 rotate-45 bg-[#e2b154]/80 shrink-0" />
              <span className="truncate">{statusLabel}</span>
            </div>
          </div>

          <div className="shrink-0 flex flex-col items-center gap-2">
            <CelestialAstrolabeLoader pct={displayPct} />
            {!isLogoutActive && (
              <button
                type="button"
                data-portal-enter="true"
                onClick={() => skipLoadRef.current?.()}
                className="min-h-[36px] px-3.5 py-1.5 rounded-full border border-[#e2b154]/55 bg-[#0f1524]/85 hover:bg-[#1a243b] hover:border-[#f8de7e] text-[11px] sm:text-xs font-semibold text-[#f8de7e] flex items-center gap-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.65)] transition-colors cursor-pointer"
              >
                <span>Vào Ngay</span>
                <ArrowRight className="size-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes pcKenBurns {
          0% { transform: scale(1.0) translate3d(0, 0, 0); }
          50% { transform: scale(1.03) translate3d(-0.4%, -0.2%, 0); }
          100% { transform: scale(1.05) translate3d(0.3%, -0.4%, 0); }
        }
        @keyframes pcAstroSpinCW {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pcAstroSpinCCW {
          0% { transform: rotate(360deg); }
          100% { transform: rotate(0deg); }
        }
      `}</style>
    </div>
  )
}
