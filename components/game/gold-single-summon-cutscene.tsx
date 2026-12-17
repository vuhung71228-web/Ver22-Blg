"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Rarity } from "@/lib/game/types"
import { RARITY_LABEL, RARITY_ORDER, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound } from "@/hooks/use-sound"
import { cn } from "@/lib/utils"
import { ChevronRight, FastForward, Sparkles } from "lucide-react"

import farPovImg from "@/src/assets/images/gold_tavern_far_pov_1797165976182.jpg"
import walkStep1Img from "@/src/assets/images/tavern_walk_step1_1797176842293.jpg"
import walkStep2Img from "@/src/assets/images/tavern_walk_b_1797177809108.jpg"
import walkStep3Img from "@/src/assets/images/tavern_walk_c_1797177808500.jpg"
import approachMidImg from "@/src/assets/images/gold_tavern_approach_mid_1797162342053.jpg"
import walkTilt1Img from "@/src/assets/images/tavern_walk_tilt1_1797176845136.jpg"
import tiltBridgeImg from "@/src/assets/images/gold_tilt_bridge_clean.webp"
import tableEmptyImg from "@/src/assets/images/gold_table_empty_surface_1797165980651.jpg"
import dealerArmLeftImg from "@/src/assets/images/gold_dealer_arm_left.webp"
import dealerArmRightImg from "@/src/assets/images/gold_dealer_arm_right.webp"

import cardBackImg from "@/src/assets/images/gold_card_h_back_clean.webp"
import cardFrontImg from "@/src/assets/images/gold_card_h_front_clean.webp"

export interface GoldSingleHeroResult {
  id: string
  name: string
  rarity: Rarity
  avatarSrc?: string
}

type TavernAct = "walk" | "tilt" | "deal" | "lift" | "flip" | "settled"

const RARITY_HEX: Record<Rarity, string> = {
  common: "#cbd5e1",
  rare: "#38bdf8",
  epic: "#c084fc",
  legendary: "#fbbf24",
  mythic: "#fb7185",
  celestial: "#22d3ee",
  transcendent: "#e879f9",
  divine: "#fde047",
  primordial: "#f43f5e",
}

function getDiamondCount(rarity: Rarity): number {
  const idx = RARITY_ORDER.indexOf(rarity)
  if (idx <= 0) return 1
  if (idx === 1) return 2
  if (idx === 2) return 3
  return 4
}

const GOLD_WALK_VIDEO_SRC = "/assets/gold-tavern-walk.mp4"

// Fallback still keyframes (used only if video decoding fails in constrained environments)
const WALK_FRAME_SRCS = [
  farPovImg.src,
  walkStep1Img.src,
  walkStep2Img.src,
  walkStep3Img.src,
  approachMidImg.src,
] as const

const INTERACTIVE_STAGE_SRCS = [
  tableEmptyImg.src,
  dealerArmLeftImg.src,
  dealerArmRightImg.src,
  cardBackImg.src,
  cardFrontImg.src,
] as const

let preloadedGoldOnce = false
let preloadedVideoBlobUrl: string | null = null
let videoPreloadPromise: Promise<string | null> | null = null

function preloadGoldVideoBlob(): Promise<string | null> {
  if (typeof window === "undefined") return Promise.resolve(null)
  if (preloadedVideoBlobUrl) return Promise.resolve(preloadedVideoBlobUrl)
  if (videoPreloadPromise) return videoPreloadPromise
  videoPreloadPromise = fetch(GOLD_WALK_VIDEO_SRC)
    .then((res) => (res.ok ? res.blob() : null))
    .then((blob) => {
      if (!blob || blob.size === 0) return null
      preloadedVideoBlobUrl = URL.createObjectURL(blob)
      return preloadedVideoBlobUrl
    })
    .catch(() => null)
  return videoPreloadPromise
}

export function preloadGoldTavernAssets(): void {
  if (typeof window === "undefined" || preloadedGoldOnce) return
  preloadedGoldOnce = true
  for (const src of INTERACTIVE_STAGE_SRCS) {
    const img = new Image()
    img.src = src
  }
  void preloadGoldVideoBlob()
}

function decodeImageSrcs(srcs: readonly string[]): Promise<void> {
  return Promise.all(
    srcs.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new Image()
          let done = false
          const finish = () => {
            if (done) return
            done = true
            resolve()
          }
          const tryDecode = () => {
            if (typeof img.decode === "function") {
              img.decode().then(finish, finish)
            } else {
              finish()
            }
          }
          img.onload = tryDecode
          img.onerror = finish
          img.src = src
          if (img.complete) {
            tryDecode()
          }
        }),
    ),
  ).then(() => undefined)
}

async function waitForCriticalAssetsReady(
  videoEl: HTMLVideoElement | null,
  maxWaitMs = 4500,
): Promise<{ videoReady: boolean; resolvedSrc: string }> {
  if (typeof window === "undefined") {
    return { videoReady: false, resolvedSrc: GOLD_WALK_VIDEO_SRC }
  }

  const imagesReady = decodeImageSrcs(INTERACTIVE_STAGE_SRCS)
  const blobReady = preloadGoldVideoBlob()

  const waitVideo = async (): Promise<{ videoReady: boolean; resolvedSrc: string }> => {
    const blobUrl = await blobReady
    const srcToUse = blobUrl ?? GOLD_WALK_VIDEO_SRC
    if (!videoEl) return { videoReady: false, resolvedSrc: srcToUse }

    if (videoEl.getAttribute("src") !== srcToUse) {
      videoEl.src = srcToUse
      videoEl.load()
    }

    if (videoEl.readyState >= 2) {
      return { videoReady: true, resolvedSrc: srcToUse }
    }

    const ready = await new Promise<boolean>((resolve) => {
      let done = false
      const finish = (ok: boolean) => {
        if (done) return
        done = true
        videoEl.removeEventListener("canplay", onCanPlay)
        videoEl.removeEventListener("loadeddata", onCanPlay)
        videoEl.removeEventListener("error", onError)
        resolve(ok)
      }
      const onCanPlay = () => finish(true)
      const onError = () => finish(false)
      videoEl.addEventListener("canplay", onCanPlay)
      videoEl.addEventListener("loadeddata", onCanPlay)
      videoEl.addEventListener("error", onError)
    })

    return { videoReady: ready, resolvedSrc: srcToUse }
  }

  const timeout = new Promise<{ videoReady: boolean; resolvedSrc: string }>((resolve) =>
    window.setTimeout(
      () =>
        resolve({
          videoReady: Boolean(videoEl && videoEl.readyState >= 2),
          resolvedSrc: preloadedVideoBlobUrl ?? GOLD_WALK_VIDEO_SRC,
        }),
      maxWaitMs,
    ),
  )

  return Promise.race([
    Promise.all([imagesReady, waitVideo()]).then(([, vid]) => vid),
    timeout,
  ])
}

// ─── Analytic Interpolation & Calm Human Walking Physics (60/120fps) ──────────
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const invLerp = (a: number, b: number, v: number) => clamp01((v - a) / (b - a))
const smooth3 = (t: number) => {
  const x = clamp01(t)
  return x * x * (3 - 2 * x)
}
const smooth5 = (t: number) => {
  const x = clamp01(t)
  return x * x * x * (x * (x * 6 - 15) + 10)
}
const easeOutCubic = (t: number) => {
  const x = 1 - clamp01(t)
  return 1 - x * x * x
}
const easeInOutCubic = (t: number) => {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}
const easeOutExpo = (t: number) => {
  const x = clamp01(t)
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)
}
const easeOutBack = (t: number, overshoot = 1.35) => {
  const x = clamp01(t) - 1
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x
}

// ─── Timeline Milestones (seconds, locked to 60fps gold-tavern-walk.mp4) ────
const T_CURTAIN_END = 0.42
const T_WALK_START = 0.20
const T_STRIDE_DUR = 0.96
const T_WALK_END = 5.00 // Cohesive 5-stride walk arrives smoothly at dealer's table at 5.00s

const T_TILT_START = 5.00
const T_TILT1_PEAK = 5.55
const T_BRIDGE_LOCK = 6.04
const T_VIDEO_END = 6.50
const T_TABLE_IN_START = 5.78
const T_TABLE_LOCKED = 6.50

const T_SHUFFLE_TAP_1 = 6.48
const T_SHUFFLE_TAP_2 = 6.78
const T_HANDS_STOP = 6.98
const T_DEAL_REACH = 7.30
const T_CARD_SLIDE_START = 7.48
const T_CARD_LAND = 7.86
const T_HAND_RETRACT_DONE = 8.38

const T_CARD_LIFT_START = 8.24
const T_CARD_CHARGE = 8.80
const T_FLIP_WHIP = 9.04
const T_REVEAL_CLIMAX = 9.56
const T_SETTLED = 10.26

const STEP_TIMES = [0.40, 1.36, 2.32, 3.28, 4.24]

/**
 * Fallback still-image walk physics (used only if video decoding fails).
 */
function sampleCalmTavernWalk(t: number) {
  const maxWalkT = T_WALK_END - T_WALK_START
  const wt = Math.max(0, Math.min(t - T_WALK_START, maxWalkT))
  const rawStep = wt / T_STRIDE_DUR
  const stepIdx = Math.min(4, Math.floor(rawStep))
  const u = clamp01(rawStep - stepIdx)

  const envelope =
    smooth3(invLerp(T_WALK_START - 0.14, T_WALK_START + 0.42, t)) *
    (1 - smooth5(invLerp(T_WALK_END - 0.48, T_WALK_END + 0.08, t)))

  const heelDrop = -Math.sin(clamp01(u / 0.50) * Math.PI) * 0.48
  const toeLift = u > 0.46 ? Math.sin(((u - 0.46) / 0.54) * Math.PI) * 0.22 : 0
  const bobY = (heelDrop + toeLift) * 0.78 * envelope

  const dir = stepIdx % 2 === 0 ? 1 : -1
  const swayBlend = smooth3(invLerp(0.72, 1.0, u))
  const swayWave = Math.sin(u * Math.PI) * dir * (1 - swayBlend) + swayBlend * 0.10 * -dir
  const swayX = swayWave * 0.28 * envelope
  const rollDeg = swayWave * 0.16 * envelope

  const discreteProgress = clamp01((stepIdx + easeInOutCubic(u) * 0.62 + u * 0.38) / 5)

  return { bobY, swayX, rollDeg, discreteProgress, envelope }
}

const DECK_SLICE_COUNT = 9
const DUST_SKID_SPECS = [
  { id: 0, angle: -168, dist: 38, yOff: 12, size: 18 },
  { id: 1, angle: -146, dist: 44, yOff: 16, size: 14 },
  { id: 2, angle: -12, dist: 38, yOff: 12, size: 18 },
  { id: 3, angle: -34, dist: 44, yOff: 16, size: 14 },
  { id: 4, angle: 165, dist: 32, yOff: 22, size: 15 },
  { id: 5, angle: 15, dist: 32, yOff: 22, size: 15 },
  { id: 6, angle: 90, dist: 22, yOff: 28, size: 22 },
]

export function GoldTavernSingleReveal({
  result,
  onClose,
  onSceneReady,
}: {
  result: GoldSingleHeroResult
  onClose: () => void
  onSceneReady?: () => void
}) {
  const { playSound } = useSound()
  const [act, setAct] = useState<TavernAct>("walk")
  const [revealClimax, setRevealClimax] = useState(false)
  const [skipped, setSkipped] = useState(false)

  const [avatarErr, setAvatarErr] = useState(false)
  const [sceneErr, setSceneErr] = useState(false)
  const [videoFallback, setVideoFallback] = useState(true)
  const [videoSrc] = useState<string>(() => preloadedVideoBlobUrl ?? GOLD_WALK_VIDEO_SRC)
  const [backErr, setBackErr] = useState(false)
  const [frontErr, setFrontErr] = useState(false)

  // 60fps Video Walk-In + Fallback Corridor/Tilt Refs
  const walkVideoRef = useRef<HTMLVideoElement>(null)
  const entryCurtainRef = useRef<HTMLDivElement>(null)
  const stageShakeRef = useRef<HTMLDivElement>(null)
  const walkCorridorRef = useRef<HTMLDivElement>(null)
  const walkFrameRefs = useRef<(HTMLImageElement | null)[]>([])
  const skylightShaftsRef = useRef<HTMLDivElement>(null)
  const walkPovWrapRef = useRef<HTMLDivElement>(null)
  const walkLanternPulseRef = useRef<HTMLDivElement>(null)
  const walkEdgeVignetteRef = useRef<HTMLDivElement>(null)
  const bgSmoke1Ref = useRef<HTMLDivElement>(null)
  const bgSmoke2Ref = useRef<HTMLDivElement>(null)

  const tiltFrame1Ref = useRef<HTMLDivElement>(null)
  const tiltBridgeRef = useRef<HTMLDivElement>(null)
  const tableLayerRef = useRef<HTMLDivElement>(null)
  const tableSurfaceRef = useRef<HTMLImageElement>(null)
  const tableLanternRef = useRef<HTMLDivElement>(null)
  const tableSmokeRef = useRef<HTMLDivElement>(null)

  // Articulated Table Deck + Living Gloved Arms Refs
  const deckGroupRef = useRef<HTMLDivElement>(null)
  const deckShadowRef = useRef<HTMLDivElement>(null)
  const deckExtraTop1Ref = useRef<HTMLDivElement>(null)
  const deckExtraTop2Ref = useRef<HTMLDivElement>(null)
  const armLeftRef = useRef<HTMLDivElement>(null)
  const armLeftShadowRef = useRef<HTMLImageElement>(null)
  const armRightRef = useRef<HTMLDivElement>(null)
  const armRightShadowRef = useRef<HTMLImageElement>(null)

  // Optical Motion Blur, Dust Skid & Rack-Focus Refs
  const tiltVeilRef = useRef<HTMLDivElement>(null)
  const tableDimRef = useRef<HTMLDivElement>(null)
  const dustSkidRefs = useRef<(HTMLDivElement | null)[]>([])
  const rarityHaloRef = useRef<HTMLDivElement>(null)

  // Physical 3D Dealt Card + Motion-Blur Trails
  const cardTrackRef = useRef<HTMLDivElement>(null)
  const cardMotionRef = useRef<HTMLDivElement>(null)
  const cardFlipRef = useRef<HTMLDivElement>(null)
  const cardShadowRef = useRef<HTMLDivElement>(null)
  const cardEdgeRef = useRef<HTMLDivElement>(null)
  const cardSpecularRef = useRef<HTMLDivElement>(null)
  const cardTrailRefs = useRef<(HTMLDivElement | null)[]>([])

  const rafRef = useRef<number | null>(null)
  const skippedRef = useRef(false)
  const videoFallbackRef = useRef(true)
  const videoHandedOffRef = useRef(false)
  const actRef = useRef<TavernAct>("walk")
  const climaxTriggeredRef = useRef(false)
  const firedStepsRef = useRef<Set<number>>(new Set())
  const shuffleTap1Ref = useRef(false)
  const shuffleTap2Ref = useRef(false)
  const slideAudioRef = useRef(false)
  const placeAudioRef = useRef(false)
  const chargeAudioRef = useRef(false)
  const burstAudioRef = useRef(false)
  const rareTimeoutRef = useRef<number | null>(null)

  const rarityHex = RARITY_HEX[result.rarity] ?? "#cbd5e1"
  const isRareOrEpic = result.rarity === "rare" || result.rarity === "epic"
  const diamondCount = getDiamondCount(result.rarity)

  const triggerRevealAudio = useCallback(() => {
    if (burstAudioRef.current) return
    burstAudioRef.current = true
    playSound("gacha_burst")
    if (isRareOrEpic) {
      rareTimeoutRef.current = window.setTimeout(() => playSound("gacha_rare"), 120)
    }
  }, [isRareOrEpic, playSound])

  const applySettledFrame = useCallback(
    (sinceSettled: number) => {
      const s = Math.max(0, sinceSettled)
      if (entryCurtainRef.current) entryCurtainRef.current.style.opacity = "0"
      if (walkVideoRef.current) {
        walkVideoRef.current.style.opacity = "0"
        if (!walkVideoRef.current.paused) walkVideoRef.current.pause()
      }
      if (stageShakeRef.current) stageShakeRef.current.style.transform = "none"
      if (walkCorridorRef.current) walkCorridorRef.current.style.opacity = "0"
      if (tiltFrame1Ref.current) tiltFrame1Ref.current.style.opacity = "0"
      if (tiltBridgeRef.current) tiltBridgeRef.current.style.opacity = "0"
      if (tiltVeilRef.current) tiltVeilRef.current.style.opacity = "0"
      if (deckGroupRef.current) deckGroupRef.current.style.opacity = "0"
      if (armLeftRef.current) armLeftRef.current.style.opacity = "0"
      if (armRightRef.current) armRightRef.current.style.opacity = "0"
      if (cardShadowRef.current) cardShadowRef.current.style.opacity = "0"
      if (cardEdgeRef.current) cardEdgeRef.current.style.opacity = "0"
      cardTrailRefs.current.forEach((el) => {
        if (el) el.style.opacity = "0"
      })
      dustSkidRefs.current.forEach((el) => {
        if (el) el.style.opacity = "0"
      })

      const ramp = smooth3(invLerp(0, 0.55, s))
      if (tableLayerRef.current && tableSurfaceRef.current) {
        const breathe = 1.028 + Math.sin(s * 0.36) * 0.008
        const driftX = Math.sin(s * 0.24) * 0.22 * ramp
        tableLayerRef.current.style.opacity = "1"
        tableLayerRef.current.style.filter = "blur(7.5px)"
        tableLayerRef.current.style.transform = `translate3d(${driftX.toFixed(3)}%, 0, 0) scale3d(${breathe.toFixed(4)}, ${breathe.toFixed(4)}, 1)`
      }
      if (tableDimRef.current) {
        tableDimRef.current.style.opacity = "0.74"
      }
      if (rarityHaloRef.current) {
        const pulse = 1 + Math.sin(s * 1.7) * 0.045
        rarityHaloRef.current.style.opacity = isRareOrEpic ? "0.72" : "0.52"
        rarityHaloRef.current.style.transform = `scale3d(${pulse.toFixed(4)}, ${pulse.toFixed(4)}, 1)`
      }
      if (cardTrackRef.current) {
        cardTrackRef.current.style.transform = "translate3d(0, 0, 0)"
      }
      if (cardMotionRef.current) {
        const floatY = Math.sin(s * 1.65) * 6.5 * ramp
        const tiltZ = Math.sin(s * 1.02) * 0.52 * ramp
        cardMotionRef.current.style.opacity = "1"
        cardMotionRef.current.style.filter = "none"
        cardMotionRef.current.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(${tiltZ.toFixed(3)}deg)`
      }
      if (cardFlipRef.current) {
        const idleYaw = 180 + Math.sin(s * 1.12) * 4.2 * ramp
        const idlePitch = Math.sin(s * 0.88) * 2.5 * ramp
        cardFlipRef.current.style.transform = `rotateY(${idleYaw.toFixed(2)}deg) rotateX(${idlePitch.toFixed(2)}deg) scale3d(1.05, 1.05, 1)`
        if (cardSpecularRef.current) {
          const specShift = 50 + Math.sin(s * 1.12) * 18
          cardSpecularRef.current.style.opacity = (0.28 + Math.sin(s * 1.6) * 0.08).toFixed(3)
          cardSpecularRef.current.style.background = `linear-gradient(112deg, transparent ${Math.max(5, specShift - 24).toFixed(1)}%, rgba(255,238,202,0.44) ${specShift.toFixed(1)}%, transparent ${Math.min(95, specShift + 24).toFixed(1)}%)`
        }
      }
    },
    [isRareOrEpic],
  )

  useEffect(() => {
    preloadGoldTavernAssets()

    const prefersReduced =
      typeof window !== "undefined" &&
      (document.documentElement.classList.contains("reduced-motion") ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)

    if (prefersReduced) {
      skippedRef.current = true
      setSkipped(true)
      actRef.current = "settled"
      setAct("settled")
      climaxTriggeredRef.current = true
      setRevealClimax(true)
      triggerRevealAudio()
      applySettledFrame(0)
      onSceneReady?.()
      return
    }

    let cancelled = false
    let elapsed = 0
    let lastNow = performance.now()
    let stalledMs = 0

    const activateFallback = () => {
      if (videoFallbackRef.current) return
      videoFallbackRef.current = true
      setVideoFallback(true)
      void decodeImageSrcs([...WALK_FRAME_SRCS, walkTilt1Img.src, tiltBridgeImg.src])
    }

    const tick = (now: number) => {
      if (cancelled) return
      // Clamp frame delta so CPU/browser stutters never drop opening frames
      const dt = Math.min(0.045, Math.max(0, (now - lastNow) / 1000))
      lastNow = now

      const vEl = walkVideoRef.current
      if (skippedRef.current) {
        elapsed += dt
        applySettledFrame(elapsed)
        rafRef.current = requestAnimationFrame(tick)
        return
      }

      if (!videoFallbackRef.current && !videoHandedOffRef.current && vEl) {
        const vt = vEl.currentTime || 0
        if (vEl.ended || vt >= T_VIDEO_END - 0.03) {
          videoHandedOffRef.current = true
          elapsed = Math.max(elapsed + dt, vt)
        } else if (!vEl.paused && vt > 0.001) {
          stalledMs = 0
          elapsed = Math.max(elapsed, vt)
        } else {
          stalledMs += dt * 1000
          if (stalledMs > 450 && vt < 0.02) {
            activateFallback()
          } else {
            elapsed += dt
          }
        }
      } else {
        elapsed += dt
      }
      const t = elapsed

      // ─── Act & Audio Milestones ─────────────────────────────────────────────
      STEP_TIMES.forEach((stepT, idx) => {
        if (t >= stepT && !firedStepsRef.current.has(idx)) {
          firedStepsRef.current.add(idx)
          playSound("tavern_step")
        }
      })

      if (t >= T_TILT_START && actRef.current === "walk") {
        actRef.current = "tilt"
        setAct("tilt")
      } else if (t >= T_TABLE_LOCKED && actRef.current === "tilt") {
        actRef.current = "deal"
        setAct("deal")
      }

      if (t >= T_SHUFFLE_TAP_1 && !shuffleTap1Ref.current) {
        shuffleTap1Ref.current = true
        playSound("ui_click")
      }
      if (t >= T_SHUFFLE_TAP_2 && !shuffleTap2Ref.current) {
        shuffleTap2Ref.current = true
        playSound("ui_click")
      }
      if (t >= T_CARD_SLIDE_START && !slideAudioRef.current) {
        slideAudioRef.current = true
        playSound("card_slide")
      }
      if (t >= T_CARD_LAND && !placeAudioRef.current) {
        placeAudioRef.current = true
        playSound("card_place")
      }
      if (t >= T_CARD_LIFT_START && actRef.current === "deal") {
        actRef.current = "lift"
        setAct("lift")
      }
      if (t >= T_CARD_CHARGE && !chargeAudioRef.current) {
        chargeAudioRef.current = true
        playSound("ui_click")
      }
      if (t >= T_FLIP_WHIP && actRef.current === "lift") {
        actRef.current = "flip"
        setAct("flip")
      }
      if (t >= T_REVEAL_CLIMAX && !climaxTriggeredRef.current) {
        climaxTriggeredRef.current = true
        setRevealClimax(true)
        triggerRevealAudio()
      }
      if (t >= T_SETTLED && actRef.current !== "settled") {
        actRef.current = "settled"
        setAct("settled")
      }

      if (t >= T_SETTLED) {
        applySettledFrame(t - T_SETTLED)
        rafRef.current = requestAnimationFrame(tick)
        return
      }

      // ─── Smooth Scene Curtain Fade-In (0.00s -> 0.42s) ───────────────────────
      if (entryCurtainRef.current) {
        const curtainOp = 1 - smooth5(invLerp(0.06, T_CURTAIN_END, t))
        entryCurtainRef.current.style.opacity = curtainOp.toFixed(4)
      }

      // ─── 60fps Video Hold & Seamless Handoff After Table Hits 1.0 ────────────
      if (walkVideoRef.current && !videoFallbackRef.current) {
        const videoCovered = t >= T_TABLE_LOCKED + 0.04
        if (videoCovered) {
          walkVideoRef.current.style.opacity = "0"
          if (!walkVideoRef.current.paused) walkVideoRef.current.pause()
        } else {
          walkVideoRef.current.style.opacity = "1"
        }
      }

      // ─── True Inverted-Pendulum Human Gait (synced w/ Gold x10) ─────────────
      if (t < T_TABLE_LOCKED + 0.12) {
        const walkFadeOut = 1 - smooth5(invLerp(T_TABLE_IN_START - 0.16, T_TABLE_LOCKED + 0.04, t))
        const gaitEnv =
          smooth3(invLerp(0.05, 0.36, t)) *
          (1 - smooth5(invLerp(T_WALK_END - 0.55, T_TILT_START + 0.18, t)))

        const rawStride = (t - STEP_TIMES[0]) / T_STRIDE_DUR
        const strideIndex = Math.floor(rawStride)
        const u = ((rawStride % 1) + 1) % 1
        const legDir = strideIndex % 2 === 0 ? -1 : 1

        let rawSpeed = 1.0
        if (u < 0.16) {
          rawSpeed = lerp(0.56, 0.28, smooth3(u / 0.16))
        } else if (u < 0.34) {
          rawSpeed = lerp(0.28, 1.08, smooth3((u - 0.16) / 0.18))
        } else if (u < 0.62) {
          rawSpeed = lerp(1.08, 1.62, Math.sin(((u - 0.34) / 0.28) * Math.PI * 0.5))
        } else if (u < 0.86) {
          rawSpeed = lerp(1.62, 0.72, easeOutCubic((u - 0.62) / 0.24))
        } else {
          rawSpeed = lerp(0.72, 0.56, smooth3((u - 0.86) / 0.14))
        }
        const normSpeed = rawSpeed / 0.896
        const targetRate = Math.max(0.32, Math.min(1.82, lerp(1.0, normSpeed, gaitEnv)))

        if (walkVideoRef.current && !videoFallbackRef.current && !walkVideoRef.current.paused) {
          walkVideoRef.current.playbackRate = targetRate
        }

        let strideY = 0
        let strideX = 0
        let strideRoll = 0
        let stepLunge = 0
        let stepPulse = 0

        if (u < 0.16) {
          const p = easeOutCubic(u / 0.16)
          strideY = lerp(0.6, -2.95, p)
          strideX = lerp(0.0, -0.78, p) * legDir
          strideRoll = lerp(0.0, -0.68, p) * legDir
          stepLunge = 0
          stepPulse = Math.sin(p * Math.PI)
        } else if (u < 0.50) {
          const p = smooth3((u - 0.16) / 0.34)
          strideY = lerp(-2.95, 1.35, p)
          strideX = lerp(-0.78, 0.34, p) * legDir
          strideRoll = lerp(-0.68, 0.28, p) * legDir
          stepLunge = Math.sin(p * Math.PI) * 0.008
        } else if (u < 0.82) {
          const p = easeInOutCubic((u - 0.50) / 0.32)
          strideY = lerp(1.35, -0.35, p)
          strideX = lerp(0.34, 0.12, p) * legDir
          strideRoll = lerp(0.28, 0.08, p) * legDir
          stepLunge = 0
        } else {
          const p = smooth3((u - 0.82) / 0.18)
          strideY = lerp(-0.35, 0.6, p)
          strideX = lerp(0.12, 0.0, p) * legDir
          strideRoll = lerp(0.08, 0.0, p) * legDir
          stepLunge = 0
        }

        const arriveEase = smooth3(invLerp(T_WALK_END - 0.35, T_TABLE_LOCKED, t))
        const scaleNow = lerp(1.05, 1.02, arriveEase) + stepLunge * gaitEnv
        const povX = strideX * gaitEnv
        const povY = strideY * gaitEnv
        const povRoll = strideRoll * gaitEnv
        const tiltPitch = easeInOutCubic(invLerp(T_TILT_START, T_TABLE_LOCKED, t)) * -1.4
        const videoExitBlur = smooth3(invLerp(T_TABLE_IN_START, T_TABLE_LOCKED, t)) * 1.1

        if (walkPovWrapRef.current) {
          walkPovWrapRef.current.style.opacity = walkFadeOut > 0.001 ? "1" : "0"
          walkPovWrapRef.current.style.filter =
            videoExitBlur > 0.08 ? `blur(${videoExitBlur.toFixed(2)}px)` : "none"
          walkPovWrapRef.current.style.transform = `perspective(1200px) rotateX(${tiltPitch.toFixed(2)}deg) translate3d(${povX.toFixed(3)}%, ${povY.toFixed(3)}%, 0) rotateZ(${povRoll.toFixed(3)}deg) scale3d(${scaleNow.toFixed(4)}, ${scaleNow.toFixed(4)}, 1)`
        }

        if (walkLanternPulseRef.current) {
          const flicker = 0.44 + Math.sin(t * 7.8) * 0.09 + Math.sin(t * 14.3) * 0.05 + stepPulse * gaitEnv * 0.18
          walkLanternPulseRef.current.style.opacity = clamp01(flicker * walkFadeOut).toFixed(3)
        }

        if (walkEdgeVignetteRef.current) {
          const vigOp = clamp01((0.36 + stepPulse * gaitEnv * 0.24) * walkFadeOut)
          walkEdgeVignetteRef.current.style.opacity = vigOp.toFixed(3)
        }
      } else {
        if (walkVideoRef.current && walkVideoRef.current.playbackRate !== 1) {
          walkVideoRef.current.playbackRate = 1
        }
        if (walkPovWrapRef.current) walkPovWrapRef.current.style.opacity = "0"
        if (walkLanternPulseRef.current) walkLanternPulseRef.current.style.opacity = "0"
        if (walkEdgeVignetteRef.current) walkEdgeVignetteRef.current.style.opacity = "0"
      }

      // =========================================================================
      // FALLBACK STILL-IMAGE WALK & TILT (only active when videoFallbackRef=true)
      // =========================================================================
      if (videoFallbackRef.current) {
        const walk = sampleCalmTavernWalk(t)
        const walkTiltEase = easeInOutCubic(invLerp(T_TILT_START, T_TILT1_PEAK + 0.06, t))

        if (walkCorridorRef.current) {
          const corridorCovered = smooth5(invLerp(T_TILT1_PEAK + 0.02, T_TILT1_PEAK + 0.06, t))
          const corridorOut = 1 - corridorCovered
          walkCorridorRef.current.style.opacity = corridorOut.toFixed(4)

          if (corridorOut > 0.001) {
            const pitchDownDeg = walkTiltEase * -4.2
            const tiltShiftY = walkTiltEase * -3.8
            walkCorridorRef.current.style.filter = "none"
            walkCorridorRef.current.style.transform = `perspective(1200px) rotateX(${pitchDownDeg.toFixed(2)}deg) translate3d(${walk.swayX.toFixed(3)}%, ${(walk.bobY + tiltShiftY).toFixed(3)}%, 0) rotateZ(${walk.rollDeg.toFixed(3)}deg)`

            if (skylightShaftsRef.current) {
              const shaftOp = (0.36 + Math.sin(t * 1.1) * 0.06) * (1 - smooth5(invLerp(T_WALK_END - 0.85, T_TILT1_PEAK, t)))
              skylightShaftsRef.current.style.opacity = clamp01(shaftOp).toFixed(3)
            }

            const p = walk.discreteProgress
            const frameWindows: Array<{ inStart: number; inEnd: number; scaleStart: number; scaleMax: number }> = [
              { inStart: -0.1, inEnd: 0.0, scaleStart: 1.00, scaleMax: 1.12 },
              { inStart: 0.06, inEnd: 0.28, scaleStart: 1.01, scaleMax: 1.15 },
              { inStart: 0.30, inEnd: 0.56, scaleStart: 1.00, scaleMax: 1.06 },
              { inStart: 0.58, inEnd: 0.78, scaleStart: 1.00, scaleMax: 1.05 },
              { inStart: 0.80, inEnd: 0.96, scaleStart: 1.00, scaleMax: 1.04 },
            ]

            walkFrameRefs.current.forEach((imgEl, idx) => {
              if (!imgEl) return
              const w = frameWindows[idx]
              const fadeIn = idx === 0 ? 1 : smooth5(invLerp(w.inStart, w.inEnd, p))
              const next = idx < frameWindows.length - 1 ? frameWindows[idx + 1] : null
              const coveredByNext = next ? smooth5(invLerp(next.inEnd + 0.005, next.inEnd + 0.025, p)) : 0
              const op = clamp01(fadeIn * (1 - coveredByNext))
              imgEl.style.opacity = op.toFixed(4)
              if (op > 0.001) {
                const scaleEndP = next ? Math.min(1, next.inEnd + 0.025) : 1
                const localProg = invLerp(Math.max(0, w.inStart), scaleEndP, p)
                const glideSc =
                  lerp(w.scaleStart, w.scaleMax, localProg) +
                  (idx === WALK_FRAME_SRCS.length - 1 ? walkTiltEase * 0.07 : 0)
                imgEl.style.transform = `scale3d(${glideSc.toFixed(4)}, ${glideSc.toFixed(4)}, 1)`
              }
            })
          }
        }

        if (tiltFrame1Ref.current) {
          const t1In = smooth5(invLerp(T_TILT_START, T_TILT1_PEAK, t))
          const t1Covered = smooth5(invLerp(T_BRIDGE_LOCK + 0.02, T_BRIDGE_LOCK + 0.06, t))
          const t1Op = clamp01(t1In * (1 - t1Covered))
          tiltFrame1Ref.current.style.opacity = t1Op.toFixed(4)
          if (t1Op > 0.001) {
            const p1 = invLerp(T_TILT_START, T_BRIDGE_LOCK + 0.04, t)
            const pitch1 = lerp(-3.5, 1.5, easeInOutCubic(p1))
            const panY1 = lerp(3.5, -5.0, easeInOutCubic(p1))
            const sc1 = lerp(1.12, 1.18, easeOutCubic(p1))
            tiltFrame1Ref.current.style.transform = `perspective(1200px) rotateX(${pitch1.toFixed(2)}deg) translate3d(0, ${panY1.toFixed(2)}%, 0) scale3d(${sc1.toFixed(4)}, ${sc1.toFixed(4)}, 1)`
          }
        }

        if (tiltBridgeRef.current) {
          const bIn = smooth5(invLerp(T_TILT1_PEAK + 0.02, T_BRIDGE_LOCK, t))
          const bCovered = smooth5(invLerp(T_TABLE_LOCKED + 0.02, T_TABLE_LOCKED + 0.06, t))
          const bOp = clamp01(bIn * (1 - bCovered))
          tiltBridgeRef.current.style.opacity = bOp.toFixed(4)
          if (bOp > 0.001) {
            const bp = invLerp(T_TILT1_PEAK + 0.02, T_TABLE_LOCKED, t)
            const pitchDown = lerp(-3.5, 0, easeOutCubic(bp))
            const panY = lerp(3.5, 0, easeOutCubic(bp))
            const sc = lerp(1.12, 1.04, easeOutCubic(bp))
            tiltBridgeRef.current.style.filter = "none"
            tiltBridgeRef.current.style.transform = `perspective(1200px) rotateX(${pitchDown.toFixed(2)}deg) translate3d(0, ${panY.toFixed(2)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`
          }
        }

        if (tiltVeilRef.current) {
          const vPulse = Math.sin(invLerp(T_TILT_START, T_TABLE_LOCKED, t) * Math.PI)
          tiltVeilRef.current.style.opacity = (vPulse * 0.14).toFixed(4)
        }
      }

      // =========================================================================
      // ACT 3 & 4: PIXEL-ALIGNED OAK TABLE + RACK-FOCUS DOF
      // Matches frame 395 of gold-tavern-walk.mp4 (scale=1.02, panY=0, pitch=0)
      // =========================================================================
      if (tableLayerRef.current) {
        const tIn = smooth5(invLerp(T_TABLE_IN_START, T_TABLE_LOCKED, t))
        tableLayerRef.current.style.opacity = tIn.toFixed(4)
        if (tIn > 0.001) {
          const sc =
            t < T_CARD_LIFT_START
              ? 1.02
              : lerp(1.02, 1.028, easeInOutCubic(invLerp(T_CARD_LIFT_START, T_SETTLED, t)))
          const subtleDrift =
            t > T_CARD_LIFT_START
              ? Math.sin((t - T_CARD_LIFT_START) * 0.45) * 0.20 * (1 - smooth3(invLerp(T_SETTLED - 0.3, T_SETTLED, t)))
              : 0

          const entryFocusBlur =
            t < T_TABLE_LOCKED
              ? (1 - easeOutCubic(invLerp(T_TABLE_IN_START, T_TABLE_LOCKED, t))) * 2.0
              : 0
          const rackFocus =
            t < T_CARD_LIFT_START
              ? entryFocusBlur
              : smooth5(invLerp(T_CARD_LIFT_START, T_FLIP_WHIP, t)) * 7.5
          tableLayerRef.current.style.filter = rackFocus > 0.08 ? `blur(${rackFocus.toFixed(2)}px)` : "none"
          tableLayerRef.current.style.transform = `translate3d(${subtleDrift.toFixed(3)}%, 0, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`
        }
      }

      // Micro-thump stage shake on physical card slap & reveal climax
      if (stageShakeRef.current) {
        if (t >= T_CARD_LAND && t < T_CARD_LAND + 0.24) {
          const st = t - T_CARD_LAND
          const decay = Math.exp(-st * 19)
          const sy = Math.sin(st * 66) * 3.0 * decay
          const sx = Math.cos(st * 48) * 1.2 * decay
          stageShakeRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
        } else if (t >= T_REVEAL_CLIMAX && t < T_REVEAL_CLIMAX + 0.34) {
          const st = t - T_REVEAL_CLIMAX
          const decay = Math.exp(-st * 12)
          const sx = Math.sin(st * 52) * 4.4 * decay
          const sy = Math.cos(st * 42) * 3.2 * decay
          stageShakeRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
        } else {
          stageShakeRef.current.style.transform = "none"
        }
      }

      // Table Focus Dimming & Lantern Atmosphere
      if (tableDimRef.current) {
        const baseDim = smooth3(invLerp(T_WALK_START, T_WALK_END, t)) * 0.12
        const revealDim = smooth5(invLerp(T_CARD_LIFT_START, T_REVEAL_CLIMAX, t)) * 0.62
        tableDimRef.current.style.opacity = clamp01(baseDim + revealDim).toFixed(4)
      }

      // =========================================================================
      // PHYSICAL 3D STACKED DECK + ARTICULATED HANDS (ALREADY ON TABLE AT TILT!)
      // =========================================================================
      const deckFadeIn = smooth3(invLerp(T_TABLE_IN_START - 0.05, T_TABLE_IN_START + 0.22, t))
      const deckFadeOut = 1 - smooth5(invLerp(T_CARD_LIFT_START + 0.12, T_CARD_CHARGE + 0.08, t))
      const deckVis = deckFadeIn * deckFadeOut

      if (deckGroupRef.current && deckShadowRef.current) {
        deckGroupRef.current.style.opacity = deckVis.toFixed(4)
        deckShadowRef.current.style.opacity = (deckVis * 0.78).toFixed(4)
        const tap1 = Math.sin(invLerp(T_SHUFFLE_TAP_1 - 0.06, T_SHUFFLE_TAP_1 + 0.14, t) * Math.PI) * 1.8
        const tap2 = Math.sin(invLerp(T_SHUFFLE_TAP_2 - 0.06, T_SHUFFLE_TAP_2 + 0.14, t) * Math.PI) * -1.4
        deckGroupRef.current.style.transform = `translate3d(${(tap1 + tap2).toFixed(2)}px, 0, 0)`
      }

      // Final 2 closing shuffle cards snapping onto the stack
      if (deckExtraTop1Ref.current) {
        const p1 = invLerp(T_TABLE_IN_START + 0.04, T_TABLE_IN_START + 0.34, t)
        const dropY = (1 - easeOutCubic(p1)) * -28
        const rot1 = (1 - easeOutCubic(p1)) * -16
        deckExtraTop1Ref.current.style.opacity = deckVis.toFixed(3)
        deckExtraTop1Ref.current.style.transform = `translate3d(${((1 - p1) * -18).toFixed(1)}px, ${dropY.toFixed(1)}px, 0) rotateZ(${rot1.toFixed(2)}deg)`
      }
      if (deckExtraTop2Ref.current) {
        const p2 = invLerp(T_TABLE_IN_START + 0.22, T_TABLE_LOCKED + 0.02, t)
        const dropY = (1 - easeOutCubic(p2)) * -24
        const rot2 = (1 - easeOutCubic(p2)) * 14
        deckExtraTop2Ref.current.style.opacity = deckVis.toFixed(3)
        deckExtraTop2Ref.current.style.transform = `translate3d(${((1 - p2) * 16).toFixed(1)}px, ${dropY.toFixed(1)}px, 0) rotateZ(${rot2.toFixed(2)}deg)`
      }

      // Articulated Gloved Arms Choreography (1:1 synced to card push!):
      if (armLeftRef.current && armRightRef.current) {
        const armsIn = smooth3(invLerp(T_TABLE_IN_START - 0.04, T_TABLE_IN_START + 0.20, t))
        const armsOut = 1 - smooth5(invLerp(T_CARD_LIFT_START + 0.04, T_CARD_CHARGE - 0.02, t))
        const armsVis = armsIn * armsOut

        // Smooth glide-in from slightly tucked top-edge as table tilts down into view
        const enterT = 1 - easeOutCubic(invLerp(T_TABLE_IN_START, T_TABLE_LOCKED, t))

        let lx = 0, ly = 0, lRot = 0, lSc = 1, lLift = 0
        let rx = 0, ry = 0, rRot = 0, rSc = 1, rLift = 0

        if (t < T_HANDS_STOP) {
          // Square-up rhythm: two crisp inward taps around the deck, settling to complete stop at T_HANDS_STOP
          const sq1 = Math.sin(invLerp(T_SHUFFLE_TAP_1 - 0.12, T_SHUFFLE_TAP_1 + 0.14, t) * Math.PI)
          const sq2 = Math.sin(invLerp(T_SHUFFLE_TAP_2 - 0.12, T_SHUFFLE_TAP_2 + 0.14, t) * Math.PI)
          const calm = 1 - smooth5(invLerp(T_HANDS_STOP - 0.14, T_HANDS_STOP, t))
          lx = (sq1 * 4.5 + sq2 * 3.0) * calm - (1 - calm) * 1.0
          ly = (sq1 * -1.8 + sq2 * 1.2) * calm - enterT * 10
          lRot = (sq1 * -5 + sq2 * -3) * calm - enterT * 8
          rx = -(sq1 * 4.5 + sq2 * 3.0) * calm + (1 - calm) * 1.0
          ry = (sq1 * -1.8 + sq2 * 1.2) * calm - enterT * 10
          rRot = (sq1 * 5 + sq2 * 3) * calm + enterT * 8
        } else if (t < T_DEAL_REACH) {
          // Dramatic pause: hands STOP moving completely over squared deck (5.32s -> 5.64s)
          lx = -1.0
          ly = 0
          lRot = 0
          rx = 1.0
          ry = 0
          rRot = 0
        } else if (t < T_CARD_SLIDE_START) {
          // Right hand (armL w/ brass ring) lifts & grips top card; Left hand (armR) steadies deck
          const p = easeInOutCubic(invLerp(T_DEAL_REACH, T_CARD_SLIDE_START, t))
          lx = lerp(-1.0, 6.8, p)
          ly = lerp(0, -1.6, p)
          lRot = lerp(0, -12, p)
          lLift = p * 5
          rx = lerp(1.0, 0.4, p)
          ry = lerp(0, 1.4, p)
          rRot = lerp(0, -2.5, p)
        } else if (t < T_CARD_LAND) {
          // Sweeping arm motion physically driving the dealt card ALL THE WAY down to placement!
          const p = easeOutCubic(invLerp(T_CARD_SLIDE_START, T_CARD_LAND, t))
          lx = lerp(6.8, 13.8, p)
          ly = lerp(-1.6, 39.5, p)
          lRot = lerp(-12, 13.5, p)
          lSc = lerp(1.0, 1.09, p)
          lLift = (1 - p) * 5
          rx = 0.4
          ry = 1.4
          rRot = -2.5
        } else {
          // Wrist flick release & smooth retraction back up into sleeves
          const p = easeInOutCubic(invLerp(T_CARD_LAND, T_HAND_RETRACT_DONE, t))
          lx = lerp(13.8, -14, p)
          ly = lerp(39.5, -24, p)
          lRot = lerp(13.5, -18, p)
          lSc = lerp(1.09, 0.96, p)
          rx = lerp(0.4, 12, p)
          ry = lerp(1.4, -22, p)
          rRot = lerp(-2.5, 16, p)
        }

        armLeftRef.current.style.opacity = armsVis.toFixed(4)
        armLeftRef.current.style.transform = `translate3d(${lx.toFixed(2)}%, ${(ly - lLift * 0.45).toFixed(2)}%, 0) scale3d(${lSc.toFixed(4)}, ${lSc.toFixed(4)}, 1) rotateZ(${lRot.toFixed(2)}deg)`
        if (armLeftShadowRef.current) {
          armLeftShadowRef.current.style.transform = `translate3d(${(-10 - lLift * 0.8).toFixed(1)}px, ${(14 + lLift * 1.4).toFixed(1)}px, 0)`
          armLeftShadowRef.current.style.opacity = (0.42 - lLift * 0.025).toFixed(3)
        }

        armRightRef.current.style.opacity = armsVis.toFixed(4)
        armRightRef.current.style.transform = `translate3d(${rx.toFixed(2)}%, ${(ry - rLift * 0.45).toFixed(2)}%, 0) scale3d(${rSc.toFixed(4)}, ${rSc.toFixed(4)}, 1) rotateZ(${rRot.toFixed(2)}deg)`
        if (armRightShadowRef.current) {
          armRightShadowRef.current.style.transform = `translate3d(${(-10 - rLift * 0.8).toFixed(1)}px, ${(14 + rLift * 1.4).toFixed(1)}px, 0)`
          armRightShadowRef.current.style.opacity = (0.42 - rLift * 0.025).toFixed(3)
        }
      }

      // =========================================================================
      // GROUNDED TACTILE DUST SKID ON OAK WOOD IMPACT (6.20s -> 6.66s)
      // =========================================================================
      dustSkidRefs.current.forEach((el, idx) => {
        if (!el) return
        if (t < T_CARD_LAND - 0.01 || t > T_CARD_LAND + 0.46) {
          el.style.opacity = "0"
          return
        }
        const spec = DUST_SKID_SPECS[idx]
        const dp = invLerp(T_CARD_LAND - 0.01, T_CARD_LAND + 0.46, t)
        const rad = (spec.angle * Math.PI) / 180
        const push = easeOutExpo(dp) * spec.dist
        const dx = Math.cos(rad) * push
        const dy = Math.sin(rad) * push * 0.42 + spec.yOff - dp * 4
        const dOp = dp < 0.16 ? (dp / 0.16) * 0.44 : (1 - smooth3((dp - 0.16) / 0.84)) * 0.44
        const dSc = lerp(0.55, 1.55, easeOutCubic(dp))
        el.style.opacity = clamp01(dOp).toFixed(3)
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale3d(${dSc.toFixed(3)}, ${(dSc * 0.56).toFixed(3)}, 1)`
      })

      // =========================================================================
      // CLEAN ATMOSPHERIC LANTERN + RARITY AURA BEHIND LIFTED CARD (6.58s -> end)
      // =========================================================================
      if (rarityHaloRef.current) {
        const warmLift = t >= T_CARD_LIFT_START ? smooth3(invLerp(T_CARD_LIFT_START, T_FLIP_WHIP, t)) * 0.24 : 0
        const burst =
          t >= T_REVEAL_CLIMAX - 0.06
            ? smooth5(invLerp(T_REVEAL_CLIMAX - 0.06, T_SETTLED, t)) * (isRareOrEpic ? 0.48 : 0.28)
            : 0
        const hOp = clamp01(warmLift + burst)
        const hSc =
          0.74 +
          smooth3(invLerp(T_CARD_LIFT_START, T_FLIP_WHIP, t)) * 0.16 +
          (t >= T_REVEAL_CLIMAX - 0.06
            ? easeOutBack(invLerp(T_REVEAL_CLIMAX - 0.06, T_SETTLED, t), 1.0) * 0.18
            : 0)
        rarityHaloRef.current.style.opacity = hOp.toFixed(4)
        rarityHaloRef.current.style.transform = `scale3d(${hSc.toFixed(4)}, ${hSc.toFixed(4)}, 1)`
      }

      // =========================================================================
      // PHYSICAL 3D CARD: SLIDE WITH BLUR TRAILS -> WOOD SLAP -> LIFT -> 3D SPIN
      // =========================================================================
      if (cardTrackRef.current && cardMotionRef.current && cardFlipRef.current) {
        if (t < T_CARD_SLIDE_START) {
          cardMotionRef.current.style.opacity = "0"
          cardTrackRef.current.style.transform = "translate3d(0, -15.5%, 0)"
          cardMotionRef.current.style.transform = "scale3d(0.56, 0.56, 1) rotateZ(-10deg)"
          cardMotionRef.current.style.filter = "none"
          cardFlipRef.current.style.transform = "rotateX(52deg) rotateY(0deg)"
          if (cardShadowRef.current) cardShadowRef.current.style.opacity = "0"
          if (cardEdgeRef.current) cardEdgeRef.current.style.opacity = "0"
          if (cardSpecularRef.current) cardSpecularRef.current.style.opacity = "0"
          cardTrailRefs.current.forEach((el) => {
            if (el) el.style.opacity = "0"
          })
        } else if (t < T_CARD_LAND) {
          const sp = invLerp(T_CARD_SLIDE_START, T_CARD_LAND, t)
          const sCurve = easeOutCubic(sp)
          const trackY = lerp(-15.5, 16.0, sCurve)
          const trackX = Math.sin(sp * Math.PI) * -2.2
          const sc = lerp(0.56, 0.87, sCurve)
          const pitchX = lerp(52, 46, sCurve)
          const rotZ = lerp(-11, -1.4, easeOutBack(sp, 0.7))
          const arcLift = Math.sin(sp * Math.PI) * 5.2
          const speedBlur = Math.sin(sp * Math.PI) * 1.85

          cardTrackRef.current.style.transform = `translate3d(${trackX.toFixed(2)}%, ${trackY.toFixed(2)}%, 0)`
          cardMotionRef.current.style.opacity = smooth3(invLerp(0, 0.14, sp)).toFixed(4)
          cardMotionRef.current.style.filter = speedBlur > 0.15 ? `blur(${speedBlur.toFixed(2)}px)` : "none"
          cardMotionRef.current.style.transform = `translate3d(0, ${(-arcLift).toFixed(2)}px, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${rotZ.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateX(${pitchX.toFixed(2)}deg) rotateY(0deg)`

          if (cardShadowRef.current) {
            cardShadowRef.current.style.opacity = (0.48 + 0.22 * sp).toFixed(4)
            cardShadowRef.current.style.transform = `translate3d(-4px, ${(12 + arcLift * 0.9).toFixed(1)}px, 0) scale3d(0.92, 0.92, 1)`
          }

          cardTrailRefs.current.forEach((el, idx) => {
            if (!el) return
            const lagT = Math.max(T_CARD_SLIDE_START, t - (idx + 1) * 0.022)
            const lp = invLerp(T_CARD_SLIDE_START, T_CARD_LAND, lagT)
            const lCurve = easeOutCubic(lp)
            const lY = lerp(-15.5, 16.0, lCurve)
            const lX = Math.sin(lp * Math.PI) * -2.2
            const lSc = lerp(0.56, 0.87, lCurve)
            const lRotZ = lerp(-11, -1.4, easeOutBack(lp, 0.7))
            const velFade = Math.sin(sp * Math.PI) * (0.28 - idx * 0.08)
            el.style.opacity = clamp01(velFade).toFixed(3)
            el.style.transform = `translate3d(${lX.toFixed(2)}%, ${lY.toFixed(2)}%, 0) scale3d(${lSc.toFixed(4)}, ${lSc.toFixed(4)}, 1) rotateZ(${lRotZ.toFixed(2)}deg) rotateX(48deg)`
          })
          if (cardEdgeRef.current) cardEdgeRef.current.style.opacity = "0"
          if (cardSpecularRef.current) cardSpecularRef.current.style.opacity = "0"
        } else if (t < T_CARD_LIFT_START) {
          const lp = invLerp(T_CARD_LAND, T_CARD_LIFT_START, t)
          const bounce = Math.exp(-lp * 16) * Math.sin(lp * 30) * 0.022
          const sc = 0.87 + bounce
          cardTrackRef.current.style.transform = "translate3d(0, 16.0%, 0)"
          cardMotionRef.current.style.opacity = "1"
          cardMotionRef.current.style.filter = "none"
          cardMotionRef.current.style.transform = `translate3d(0, ${(bounce * 36).toFixed(2)}px, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(-1.4deg)`
          cardFlipRef.current.style.transform = "rotateX(48deg) rotateY(0deg)"
          if (cardShadowRef.current) {
            cardShadowRef.current.style.opacity = "0.86"
            cardShadowRef.current.style.transform = "translate3d(-3px, 6px, 0) scale3d(0.97, 0.97, 1)"
          }
          cardTrailRefs.current.forEach((el) => {
            if (el) el.style.opacity = "0"
          })
          if (cardEdgeRef.current) cardEdgeRef.current.style.opacity = "0"
          if (cardSpecularRef.current) {
            const glint = Math.sin(lp * Math.PI)
            cardSpecularRef.current.style.opacity = (glint * 0.34).toFixed(3)
            cardSpecularRef.current.style.background = `linear-gradient(125deg, transparent 20%, rgba(255,226,164,0.45) ${lerp(28, 72, lp).toFixed(1)}%, transparent 88%)`
          }
        } else if (t < T_CARD_CHARGE) {
          const up = invLerp(T_CARD_LIFT_START, T_CARD_CHARGE, t)
          const uEase = easeInOutCubic(up)
          const trackY = lerp(16.0, 0, uEase)
          const sc = lerp(0.87, 0.98, uEase)
          const pitchX = lerp(48, 6, uEase)
          const rotZ = lerp(-1.4, 0, uEase)

          cardTrackRef.current.style.transform = `translate3d(0, ${trackY.toFixed(2)}%, 0)`
          cardMotionRef.current.style.opacity = "1"
          cardMotionRef.current.style.filter = "none"
          cardMotionRef.current.style.transform = `translate3d(0, 0, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${rotZ.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateX(${pitchX.toFixed(2)}deg) rotateY(0deg)`
          if (cardShadowRef.current) {
            cardShadowRef.current.style.opacity = ((1 - uEase) * 0.65).toFixed(4)
            cardShadowRef.current.style.transform = `translate3d(-4px, ${(6 + uEase * 24).toFixed(1)}px, 0) scale3d(${lerp(0.97, 0.78, uEase).toFixed(3)}, ${lerp(0.97, 0.78, uEase).toFixed(3)}, 1)`
          }
          if (cardSpecularRef.current) cardSpecularRef.current.style.opacity = "0"
        } else if (t < T_FLIP_WHIP) {
          const cp = invLerp(T_CARD_CHARGE, T_FLIP_WHIP, t)
          const cEase = smooth3(cp)
          const sc = lerp(0.98, 0.90, cEase)
          const rz = lerp(0, -5.0, cEase)
          const yaw = lerp(0, -36, cEase)
          const pitchX = lerp(6, 13, cEase)

          cardTrackRef.current.style.transform = "translate3d(0, 0, 0)"
          cardMotionRef.current.style.opacity = "1"
          cardMotionRef.current.style.filter = "none"
          cardMotionRef.current.style.transform = `translate3d(0, 0, ${(-22 * cEase).toFixed(2)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${rz.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitchX.toFixed(2)}deg)`
          if (cardShadowRef.current) cardShadowRef.current.style.opacity = "0"
          if (cardEdgeRef.current) {
            const rad = (yaw * Math.PI) / 180
            cardEdgeRef.current.style.opacity = Math.pow(Math.abs(Math.sin(rad)), 2.8).toFixed(4)
            cardEdgeRef.current.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }
          if (cardSpecularRef.current) cardSpecularRef.current.style.opacity = "0"
        } else {
          const fp = invLerp(T_FLIP_WHIP, T_SETTLED, t)
          const climaxFrac = (T_REVEAL_CLIMAX - T_FLIP_WHIP) / (T_SETTLED - T_FLIP_WHIP)

          let yaw: number
          let sc: number
          let pitchX: number
          let rz: number
          let spinBlur = 0

          if (fp < climaxFrac) {
            const wp = fp / climaxFrac
            const wCurve = Math.pow(wp, 1.1)
            yaw = lerp(-36, 472, wCurve)
            sc = lerp(0.90, 1.15, smooth3(wp))
            pitchX = lerp(13, -7, wp)
            rz = lerp(-5.0, 2.8, wp)
            spinBlur = Math.sin(wp * Math.PI) * 2.4
          } else {
            const sp = (fp - climaxFrac) / (1 - climaxFrac)
            const sCurve = easeOutBack(sp, 0.85)
            yaw = lerp(472, 540, sCurve)
            const punch = Math.sin(clamp01(sp / 0.52) * Math.PI) * 0.10 * (1 - sp * 0.72)
            sc = lerp(1.15, 1.05, easeOutCubic(sp)) + punch
            pitchX = lerp(-7, 0, easeOutCubic(sp))
            rz = lerp(2.8, 0, easeOutBack(sp, 1.05))
            spinBlur = (1 - smooth3(invLerp(0, 0.35, sp))) * 0.9
          }

          const tz = fp < climaxFrac ? lerp(-22, 0, easeOutCubic(fp / climaxFrac)) : 0
          cardTrackRef.current.style.transform = "translate3d(0, 0, 0)"
          cardMotionRef.current.style.opacity = "1"
          cardMotionRef.current.style.filter = spinBlur > 0.12 ? `blur(${spinBlur.toFixed(2)}px)` : "none"
          cardMotionRef.current.style.transform = `translate3d(0, 0, ${tz.toFixed(2)}px) scale3d(1, 1, 1) rotateZ(${rz.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitchX.toFixed(2)}deg) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`

          if (cardEdgeRef.current) {
            const rad = (yaw * Math.PI) / 180
            const edgeVis = Math.pow(Math.abs(Math.sin(rad)), 2.8) * (fp < 0.88 ? 1 : 0)
            cardEdgeRef.current.style.opacity = edgeVis.toFixed(4)
            cardEdgeRef.current.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }

          if (cardSpecularRef.current) {
            const rad = (yaw * Math.PI) / 180
            const glintPeak = Math.pow(Math.max(0, -Math.cos(rad)), 2) * (fp > 0.35 ? 1 : 0.25)
            const shift = 50 + Math.sin(rad) * 35
            cardSpecularRef.current.style.opacity = (glintPeak * 0.56).toFixed(3)
            cardSpecularRef.current.style.background = `linear-gradient(112deg, transparent ${Math.max(4, shift - 22).toFixed(1)}%, rgba(255,246,216,0.62) ${shift.toFixed(1)}%, transparent ${Math.min(96, shift + 22).toFixed(1)}%)`
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    // Decode crisp native 1376x768 walk, tilt, and interactive table/card assets directly
    void decodeImageSrcs([
      ...WALK_FRAME_SRCS,
      walkTilt1Img.src,
      tiltBridgeImg.src,
      ...INTERACTIVE_STAGE_SRCS,
    ]).then(() => {
      if (cancelled) return
      requestAnimationFrame(() => {
        if (cancelled) return
        requestAnimationFrame(() => {
          if (cancelled) return
          onSceneReady?.()
          elapsed = 0
          lastNow = performance.now()
          rafRef.current = requestAnimationFrame(tick)
        })
      })
    })

    return () => {
      cancelled = true
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      if (rareTimeoutRef.current !== null) window.clearTimeout(rareTimeoutRef.current)
    }
  }, [applySettledFrame, isRareOrEpic, onSceneReady, playSound, triggerRevealAudio])

  const handleSkipToReveal = useCallback(() => {
    if (actRef.current === "settled") return
    onSceneReady?.()
    skippedRef.current = true
    setSkipped(true)
    actRef.current = "settled"
    setAct("settled")
    climaxTriggeredRef.current = true
    setRevealClimax(true)
    triggerRevealAudio()
    applySettledFrame(0)
  }, [applySettledFrame, onSceneReady, triggerRevealAudio])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        if (actRef.current === "settled") onClose()
        else handleSkipToReveal()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [handleSkipToReveal, onClose])

  const tavernEmbers = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        id: i,
        left: `${16 + ((i * 23) % 68)}%`,
        top: `${16 + ((i * 29) % 66)}%`,
        size: 2.2 + (i % 3) * 1.1,
        dx: `${((i % 5) - 2) * 12}px`,
        dy: `${-44 - (i % 4) * 16}px`,
        delay: `${(i % 7) * 0.45}s`,
        dur: `${3.6 + (i % 4) * 0.7}s`,
      })),
    [],
  )

  const isSettled = act === "settled"

  return (
    <div
      aria-modal="true"
      aria-label={`Chiêu mộ anh hùng ${result.name}`}
      onClick={() => {
        if (isSettled) onClose()
        else handleSkipToReveal()
      }}
      className="cath-fullscreen-root"
    >
      {/* Portrait outer ambient fill */}
      {!sceneErr && (
        <img
          src={tableEmptyImg.src}
          alt=""
          aria-hidden
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-30 blur-2xl scale-110 pointer-events-none"
        />
      )}

      {/* Stage Micro-Thump Shake Container */}
      <div ref={stageShakeRef} className="absolute inset-0 will-change-transform">
        {/* True 16:9 Stage Coordinate Box */}
        <div className="tavern-stage-frame">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_60%_30%,#382718_0%,#151b1e_58%,#080b0e_100%)]"
          />

          {/* ================================================================= */}
          {/* LAYER GROUP 1: TRUE 60FPS VIDEO WALK-IN + HEAD-TILT (POV cadence) */}
          {/* ================================================================= */}
          <div
            ref={walkPovWrapRef}
            className="absolute inset-0 will-change-transform pointer-events-none"
            style={{
              opacity: skipped ? 0 : 1,
              transformOrigin: "50% 56%",
              transform: "scale3d(1.07, 1.07, 1)",
            }}
          >
            {!sceneErr && !skipped && !videoFallback && (
              <video
                ref={walkVideoRef}
                src={videoSrc}
                muted
                playsInline
                preload="auto"
                onError={() => {
                  videoFallbackRef.current = true
                  setVideoFallback(true)
                  void decodeImageSrcs([...WALK_FRAME_SRCS, walkTilt1Img.src, tiltBridgeImg.src])
                }}
                className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
                style={{ opacity: 1 }}
              />
            )}

            {/* Fallback still-image corridor & tilt (only mounted if video fails) */}
            {!sceneErr && !skipped && videoFallback && (
              <>
                <div
                  ref={walkCorridorRef}
                  className="absolute inset-0 will-change-transform pointer-events-none"
                  style={{ opacity: 1, transformOrigin: "50% 60%" }}
                >
                  {WALK_FRAME_SRCS.map((src, idx) => (
                    <img
                      key={src}
                      ref={(el) => {
                        walkFrameRefs.current[idx] = el
                      }}
                      src={src}
                      alt={idx === 0 ? "Lối vào Quán Lữ Hành" : ""}
                      aria-hidden={idx !== 0}
                      draggable={false}
                      referrerPolicy="no-referrer"
                      onError={idx === 0 ? () => setSceneErr(true) : undefined}
                      className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
                      style={{ opacity: idx === 0 ? 1 : 0, transformOrigin: "50% 54%" }}
                    />
                  ))}
                  <div
                    ref={skylightShaftsRef}
                    aria-hidden
                    className="absolute left-[-6%] top-[-10%] w-[56%] h-[82%] pointer-events-none blur-xl"
                    style={{
                      opacity: 0.36,
                      mixBlendMode: "screen",
                      transform: "rotate(-32deg)",
                      background:
                        "linear-gradient(180deg, rgba(162,226,236,0.30) 0%, rgba(112,188,202,0.12) 55%, transparent 92%)",
                    }}
                  />
                  <div
                    ref={bgSmoke1Ref}
                    aria-hidden
                    className="cath-anim absolute -left-[8%] top-[34%] w-[58%] h-[42%] rounded-full pointer-events-none blur-2xl"
                    style={{
                      background:
                        "radial-gradient(ellipse at center, rgba(132,190,198,0.18) 0%, rgba(86,138,148,0.08) 48%, transparent 76%)",
                      animation: "kf-tavern-smoke 8.5s ease-in-out infinite",
                    }}
                  />
                  <div
                    ref={bgSmoke2Ref}
                    aria-hidden
                    className="cath-anim absolute right-[6%] top-[38%] w-[46%] h-[36%] rounded-full pointer-events-none blur-2xl"
                    style={{
                      background:
                        "radial-gradient(ellipse at center, rgba(212,162,92,0.12) 0%, rgba(114,158,166,0.07) 48%, transparent 76%)",
                      animation: "kf-tavern-smoke 10s ease-in-out 1.4s infinite reverse",
                    }}
                  />
                </div>

                <div
                  ref={tiltFrame1Ref}
                  className="absolute inset-0 will-change-transform pointer-events-none"
                  style={{ opacity: 0, transformOrigin: "50% 50%" }}
                >
                  <img
                    src={walkTilt1Img.src}
                    alt=""
                    aria-hidden
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <div
                  ref={tiltBridgeRef}
                  className="absolute inset-0 will-change-transform pointer-events-none"
                  style={{ opacity: 0, transformOrigin: "50% 50%" }}
                >
                  <img
                    src={tiltBridgeImg.src}
                    alt=""
                    aria-hidden
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
              </>
            )}
          </div>

          {/* DYNAMIC HANGING LANTERN FLICKER & COOL SKYLIGHT WASH */}
          {!sceneErr && !skipped && (
            <div
              ref={walkLanternPulseRef}
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0.44,
                mixBlendMode: "screen",
                background:
                  "radial-gradient(circle at 72% 18%, rgba(255,192,98,0.22) 0%, rgba(220,128,36,0.08) 38%, transparent 66%), radial-gradient(circle at 14% 26%, rgba(124,202,218,0.12) 0%, transparent 48%)",
              }}
            />
          )}

          {/* FIRST-PERSON FOOTSTEP EDGE VIGNETTE */}
          {!sceneErr && !skipped && (
            <div
              ref={walkEdgeVignetteRef}
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0.36,
                background:
                  "radial-gradient(ellipse at 50% 48%, transparent 48%, rgba(6,8,10,0.42) 78%, rgba(3,4,6,0.78) 100%)",
              }}
            />
          )}

          {/* ================================================================= */}
          {/* LAYER GROUP 4: ONE UNINTERRUPTED OAK TABLE + RACK-FOCUS DOF       */}
          {/* ================================================================= */}
          {!sceneErr && (
            <div
              ref={tableLayerRef}
              className="absolute inset-0 will-change-transform pointer-events-none"
              style={{ opacity: skipped ? 1 : 0, transformOrigin: "50% 50%" }}
            >
              <img
                ref={tableSurfaceRef}
                src={tableEmptyImg.src}
                alt="Mặt bàn gỗ quán rượu"
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />

              {/* Dynamic Hanging Lantern Warmth Flickering Across Right Planks */}
              <div
                ref={tableLanternRef}
                aria-hidden
                className="cath-anim absolute right-[10%] top-[-6%] w-[46%] h-[58%] rounded-full pointer-events-none"
                style={{
                  mixBlendMode: "screen",
                  background:
                    "radial-gradient(circle, rgba(255,198,108,0.28) 0%, rgba(226,138,38,0.10) 48%, transparent 74%)",
                  animation: skipped ? undefined : "kf-tavern-lantern 2.6s ease-in-out infinite",
                }}
              />

              {/* Cool Teal Bar Smoke Drifting Across Upper-Left Table Corner */}
              <div
                ref={tableSmokeRef}
                aria-hidden
                className="cath-anim absolute left-[-4%] top-[2%] w-[42%] h-[36%] rounded-full pointer-events-none blur-2xl"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(122,188,196,0.20) 0%, rgba(76,128,138,0.08) 52%, transparent 78%)",
                  animation: skipped ? undefined : "kf-tavern-smoke 8s ease-in-out infinite",
                }}
              />

              {/* Real 3D Physical Stacked Mẫu H Deck Resting on Oak Wood */}
              {!skipped && (
                <div
                  className="absolute left-1/2 top-[34.5%] -translate-x-1/2 -translate-y-1/2 w-[10.8%] aspect-[660/954]"
                  style={{ perspective: "900px" }}
                >
                  {/* Deck Wood Cast Shadow */}
                  <div
                    ref={deckShadowRef}
                    aria-hidden
                    className="tavern-oct-glass absolute inset-0"
                    style={{
                      opacity: 0,
                      background: "rgba(4, 5, 8, 0.84)",
                      filter: "blur(9px)",
                      transform: "rotateX(52deg) translate3d(-6px, 14px, 0) scale3d(1.04, 1.04, 1)",
                    }}
                  />

                  <div ref={deckGroupRef} className="relative w-full h-full will-change-transform" style={{ opacity: 0 }}>
                    {Array.from({ length: DECK_SLICE_COUNT }, (_, idx) => (
                      <div
                        key={idx}
                        className="absolute inset-0"
                        style={{
                          transform: `rotateX(52deg) translate3d(0, ${(-idx * 1.45).toFixed(2)}px, 0) rotateZ(${((idx % 3) - 1) * 0.45}deg)`,
                        }}
                      >
                        <img
                          src={cardBackImg.src}
                          alt=""
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-fill"
                          style={{
                            filter: idx < DECK_SLICE_COUNT - 1 ? "brightness(0.76)" : "brightness(0.98)",
                          }}
                        />
                      </div>
                    ))}

                    {/* Final 2 Closing Shuffle Cards Landing Onto Stack */}
                    <div
                      ref={deckExtraTop1Ref}
                      className="absolute inset-0"
                      style={{
                        transformOrigin: "50% 50%",
                        transform: "rotateX(52deg) translate3d(0, -13px, 0)",
                      }}
                    >
                      <img
                        src={cardBackImg.src}
                        alt=""
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-fill"
                      />
                    </div>
                    <div
                      ref={deckExtraTop2Ref}
                      className="absolute inset-0"
                      style={{
                        transformOrigin: "50% 50%",
                        transform: "rotateX(52deg) translate3d(0, -14.5px, 0)",
                      }}
                    >
                      <img
                        src={cardBackImg.src}
                        alt=""
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-fill"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Articulated Gloved Arms + Real Wood Shadows */}
              {!skipped && (
                <>
                  {/* Screen-Left Arm (Dealer's Right Hand w/ Brass Ring — Deals 1 Card) */}
                  <div
                    ref={armLeftRef}
                    className="absolute left-[18.2%] top-[-2.5%] w-[29.2%] will-change-transform z-20"
                    style={{ aspectRatio: "500 / 430", transformOrigin: "12% 4%", opacity: 0 }}
                  >
                    <img
                      ref={armLeftShadowRef}
                      src={dealerArmLeftImg.src}
                      alt=""
                      aria-hidden
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                      style={{ filter: "brightness(0) blur(10px)", opacity: 0.42 }}
                    />
                    <img
                      src={dealerArmLeftImg.src}
                      alt=""
                      aria-hidden
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative w-full h-full object-contain"
                    />
                  </div>

                  {/* Screen-Right Arm (Dealer's Left Hand — Squares & Holds Deck Steady) */}
                  <div
                    ref={armRightRef}
                    className="absolute right-[17.5%] top-[-9.0%] w-[29.6%] will-change-transform z-20"
                    style={{ aspectRatio: "506 / 512", transformOrigin: "88% 8%", opacity: 0 }}
                  >
                    <img
                      ref={armRightShadowRef}
                      src={dealerArmRightImg.src}
                      alt=""
                      aria-hidden
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                      style={{ filter: "brightness(0) blur(10px)", opacity: 0.42 }}
                    />
                    <img
                      src={dealerArmRightImg.src}
                      alt=""
                      aria-hidden
                      draggable={false}
                      referrerPolicy="no-referrer"
                      className="relative w-full h-full object-contain"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Rapid Downward Gaze Motion Veil During Tilt */}
          {!skipped && (
            <div
              ref={tiltVeilRef}
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0,
                background:
                  "linear-gradient(180deg, rgba(8,11,14,0.48) 0%, transparent 28%, transparent 72%, rgba(8,11,14,0.52) 100%)",
              }}
            />
          )}

          {/* Warm Tavern Focus Dimming Overlay */}
          <div
            ref={tableDimRef}
            aria-hidden
            className="absolute inset-0 pointer-events-none"
            style={{
              opacity: skipped ? 0.74 : 0,
              background: revealClimax
                ? `radial-gradient(circle at 50% 50%, ${rarityHex}12 0%, rgba(10,13,17,0.62) 52%, rgba(5,7,10,0.90) 100%)`
                : "radial-gradient(circle at 60% 35%, rgba(255,196,108,0.05) 0%, rgba(10,14,18,0.44) 58%, rgba(5,7,10,0.82) 100%)",
            }}
          />

          {/* Subtle Painterly Tavern Dust Motes Floating in Lantern Light */}
          <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden">
            {tavernEmbers.map((m) => (
              <span
                key={m.id}
                className="cath-anim absolute rounded-full"
                style={
                  {
                    left: m.left,
                    top: m.top,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    background:
                      m.id % 3 === 0
                        ? "radial-gradient(circle, #fff2cf 0%, #eab35488 52%, transparent 80%)"
                        : "radial-gradient(circle, #fef6e4 0%, #c89d5466 52%, transparent 80%)",
                    opacity: 0,
                    "--td-dx": m.dx,
                    "--td-dy": m.dy,
                    animation: skipped
                      ? undefined
                      : `kf-tavern-dust ${m.dur} ease-in-out ${m.delay} infinite`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Grounded Horizontal Dust/Air Puffs on Card Wood Slap */}
          {!skipped && (
            <div
              aria-hidden
              className="absolute left-1/2 top-[66.0%] -translate-x-1/2 -translate-y-1/2 pointer-events-none z-15"
            >
              {DUST_SKID_SPECS.map((spec, idx) => (
                <div
                  key={spec.id}
                  ref={(el) => {
                    dustSkidRefs.current[idx] = el
                  }}
                  className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[5px] will-change-transform"
                  style={{
                    width: `${spec.size * 3.4}px`,
                    height: `${spec.size * 1.4}px`,
                    opacity: 0,
                    background:
                      "radial-gradient(ellipse at center, rgba(226,188,128,0.52) 0%, rgba(164,126,76,0.18) 54%, transparent 82%)",
                  }}
                />
              ))}
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* CENTER PHYSICAL 3D CARD + MOTION BLUR TRAILS + HERO REVEAL        */}
        {/* ================================================================= */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {/* Subtle Atmospheric Lantern + Rarity Glow Behind Lifted Card */}
          <div
            ref={rarityHaloRef}
            aria-hidden
            className="absolute rounded-full will-change-transform"
            style={{
              width: "clamp(320px, 58vmin, 590px)",
              height: "clamp(320px, 58vmin, 590px)",
              opacity: skipped ? (isRareOrEpic ? 0.72 : 0.52) : 0,
              background: revealClimax
                ? `radial-gradient(circle, rgba(255,244,218,0.44) 0%, ${rarityHex}42 32%, ${rarityHex}14 58%, transparent 76%)`
                : "radial-gradient(circle, rgba(242,202,136,0.28) 0%, rgba(154,116,58,0.10) 46%, transparent 72%)",
            }}
          />

          {/* 16:9-aligned Card Track + Optical Blur Trails */}
          <div className="tavern-stage-frame pointer-events-none z-20 flex items-center justify-center">
            {/* Optical Slide Motion-Blur Ghost Trails */}
            {!skipped &&
              [0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  ref={(el) => {
                    cardTrailRefs.current[idx] = el
                  }}
                  aria-hidden
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 tavern-card-size pointer-events-none will-change-transform"
                  style={{
                    opacity: 0,
                    filter: `blur(${(idx + 1) * 2.2}px)`,
                  }}
                >
                  <img
                    src={cardBackImg.src}
                    alt=""
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-fill"
                  />
                </div>
              ))}

            <div
              ref={cardTrackRef}
              className="w-full h-full flex items-center justify-center will-change-transform"
              style={{ transform: "translate3d(0, 0, 0)" }}
            >
              <div
                ref={cardMotionRef}
                className="relative tavern-card-size cath-card-perspective will-change-transform"
                style={{ opacity: skipped ? 1 : 0 }}
              >
                {/* Ground Wood Contact Shadow */}
                {!skipped && (
                  <div
                    ref={cardShadowRef}
                    aria-hidden
                    className="tavern-oct-glass absolute inset-0 pointer-events-none will-change-transform"
                    style={{
                      opacity: 0,
                      background: "rgba(3, 4, 6, 0.86)",
                      filter: "blur(8px)",
                    }}
                  />
                )}

                <div
                  ref={cardFlipRef}
                  className="relative w-full h-full cath-card-3d"
                  style={{
                    transform: skipped
                      ? "rotateY(180deg) scale3d(1.05, 1.05, 1)"
                      : "rotateX(52deg) rotateY(0deg)",
                  }}
                >
                  {/* Satin Antique Brass 3D Bevel Edge Spine */}
                  {!skipped && (
                    <div
                      ref={cardEdgeRef}
                      aria-hidden
                      className="pointer-events-none absolute top-[5%] bottom-[5%] left-1/2 w-[7px] rounded-full"
                      style={{
                        opacity: 0,
                        transform: "translate3d(-50%, 0, 0) rotateY(90deg)",
                        background:
                          "linear-gradient(180deg, #6e5a39 0%, #e9d29c 36%, #b2935c 50%, #f5e6bf 70%, #5a4a2f 100%)",
                        boxShadow: "0 0 12px rgba(235, 202, 134, 0.65)",
                      }}
                    />
                  )}

                  {/* BACK FACE — Locked Mẫu H Teal-Charcoal & Crescent Moon */}
                  <div
                    className="cath-card-face"
                    style={{
                      filter: "drop-shadow(0 16px 30px rgba(0,0,0,0.82))",
                    }}
                  >
                    {!backErr ? (
                      <img
                        src={cardBackImg.src}
                        alt="Mặt sau lá bài Quán Lữ Hành"
                        draggable={false}
                        referrerPolicy="no-referrer"
                        onError={() => setBackErr(true)}
                        className="w-full h-full object-fill"
                      />
                    ) : (
                      <div className="tavern-oct-glass w-full h-full border border-[#c7a96f]/60 bg-[#1a2528] flex items-center justify-center">
                        <Sparkles className="size-8 text-[#d8ba80]" />
                      </div>
                    )}
                  </div>

                  {/* FRONT FACE — Locked Mẫu H Teal-Brass Chamfered Frame + Hero Showcase */}
                  <div
                    className="cath-card-face cath-card-face--front"
                    style={{
                      filter: `drop-shadow(0 24px 44px rgba(0,0,0,0.88)) drop-shadow(0 0 22px ${rarityHex}38)`,
                    }}
                  >
                    {!frontErr ? (
                      <img
                        src={cardFrontImg.src}
                        alt=""
                        aria-hidden
                        draggable={false}
                        referrerPolicy="no-referrer"
                        onError={() => setFrontErr(true)}
                        className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                      />
                    ) : (
                      <div className="tavern-oct-glass absolute inset-0 bg-[#1c282b] border border-[#c8ab72]/70" />
                    )}

                    {/* Smoked Glass Inner Atmospheric Tint & Dynamic Lantern Specular Glint */}
                    <div
                      aria-hidden
                      className="tavern-oct-glass absolute inset-[11%_13.5%] pointer-events-none overflow-hidden"
                    >
                      <div
                        className="absolute inset-0 opacity-42"
                        style={{
                          background: `radial-gradient(circle at 50% 44%, ${rarityHex}3f 0%, transparent 68%)`,
                        }}
                      />
                      <div
                        ref={cardSpecularRef}
                        className="absolute inset-0"
                        style={{ opacity: 0 }}
                      />
                      {!skipped && revealClimax && (
                        <div
                          className="cath-anim absolute inset-y-0 w-1/2"
                          style={{
                            background:
                              "linear-gradient(108deg, transparent 10%, rgba(255,246,220,0.40) 50%, transparent 90%)",
                            animation: "kf-cath-sheen 0.9s ease-out 0.04s forwards",
                          }}
                        />
                      )}
                    </div>

                    {/* Hero Showcase Inside Mẫu H Smoked Glass */}
                    <div className="relative z-10 w-full h-full flex flex-col items-center justify-between px-[16.5%] pt-[14.5%] pb-[14%] text-center">
                      {/* Minimalist Geometric Diamond Tier Indicator */}
                      <div
                        className="w-full flex items-center justify-center gap-2"
                        aria-label={`Độ hiếm ${RARITY_LABEL[result.rarity]}`}
                      >
                        <span
                          aria-hidden
                          className="h-px flex-1 max-w-[22px]"
                          style={{
                            background: `linear-gradient(90deg, transparent, ${rarityHex}88)`,
                          }}
                        />
                        <div className="flex items-center justify-center gap-1.5">
                          {Array.from({ length: diamondCount }, (_, i) => (
                            <span
                              key={i}
                              className="block size-[5.5px] sm:size-[6.5px] rotate-45"
                              style={{
                                background: i === Math.floor(diamondCount / 2) ? "#f9f1df" : rarityHex,
                                boxShadow: `0 0 7px ${rarityHex}`,
                              }}
                            />
                          ))}
                        </div>
                        <span
                          aria-hidden
                          className="h-px flex-1 max-w-[22px]"
                          style={{
                            background: `linear-gradient(90deg, ${rarityHex}88, transparent)`,
                          }}
                        />
                      </div>

                      {/* Arcane Octagonal Hero Avatar Window */}
                      <div className="relative w-[84%] aspect-square flex items-center justify-center">
                        <div
                          aria-hidden
                          className="tavern-oct-portrait absolute -inset-[5px] pointer-events-none opacity-50"
                          style={{
                            border: `1px solid ${rarityHex}55`,
                          }}
                        />
                        <div
                          className="tavern-oct-portrait relative w-full h-full p-[2px]"
                          style={{
                            background: `linear-gradient(145deg, rgba(235,205,145,0.92) 0%, ${rarityHex} 56%, rgba(114,94,58,0.88) 100%)`,
                            boxShadow: `0 0 20px ${rarityHex}44`,
                          }}
                        >
                          <div className="tavern-oct-portrait w-full h-full overflow-hidden bg-[#12191c] flex items-center justify-center">
                            {result.avatarSrc && !avatarErr ? (
                              <img
                                src={result.avatarSrc}
                                alt={result.name}
                                draggable={false}
                                referrerPolicy="no-referrer"
                                onError={() => setAvatarErr(true)}
                                className={getHeroAvatarImgClass(result.id)}
                              />
                            ) : (
                              <span className="font-fantasy text-2xl sm:text-3xl font-black text-[#efe3c8]">
                                {result.name.slice(0, 1)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Clean Typography Lockup */}
                      <div className="w-full flex flex-col items-center gap-0.5">
                        <div
                          aria-hidden
                          className="w-10 h-px mb-0.5"
                          style={{
                            background: `linear-gradient(90deg, transparent, ${rarityHex}88, transparent)`,
                          }}
                        />
                        <p
                          className={cn(
                            "font-sans text-[10px] sm:text-[11px] font-semibold tracking-[0.2em] uppercase",
                            RARITY_TEXT_CLASS[result.rarity],
                          )}
                        >
                          {RARITY_LABEL[result.rarity]}
                        </p>
                        <h2 className="font-fantasy text-sm sm:text-base font-bold tracking-[0.02em] text-[#f7f0e2] leading-snug line-clamp-2 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                          {result.name}
                        </h2>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Smooth Cinematic Entry Curtain (prevents lag from clipping first frames) */}
      {!skipped && (
        <div
          ref={entryCurtainRef}
          aria-hidden
          className="fixed inset-0 z-30 bg-[#05070a] pointer-events-none"
          style={{ opacity: 1 }}
        />
      )}

      {/* Top-Right Skip Control */}
      {!isSettled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleSkipToReveal()
          }}
          className="fixed top-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-lg border border-[#d6b77d]/35 bg-[#0e1417]/80 backdrop-blur-md px-4 py-2 text-xs font-medium tracking-wide text-[#efe3c6] hover:bg-[#192328]/90 transition-colors cursor-pointer min-h-[40px] whitespace-nowrap shrink-0"
        >
          <FastForward className="size-3.5" />
          Bỏ Qua
        </button>
      )}

      {/* Settled Minimalist Continue CTA */}
      {isSettled && (
        <div
          className="cath-anim fixed inset-x-0 bottom-5 sm:bottom-7 [@media(max-height:500px)]:bottom-3 z-40 flex flex-col items-center gap-2 pointer-events-none"
          style={{
            animation: skipped ? undefined : "kf-cath-cta-in 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#ebd3a0]/70 bg-gradient-to-b from-[#f4e7c8] to-[#cca762] px-7 py-2.5 text-sm font-semibold tracking-wide text-[#13181a] shadow-[0_12px_32px_rgba(0,0,0,0.72)] hover:brightness-105 active:scale-95 transition-transform cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
          >
            <span>Tiếp Tục</span>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
