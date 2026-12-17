"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Rarity } from "@/lib/game/types"
import { RARITY_LABEL, RARITY_ORDER, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound } from "@/hooks/use-sound"
import { cn } from "@/lib/utils"
import { ChevronRight, FastForward, Sparkles } from "lucide-react"
import {
  preloadGoldTavernAssets,
  type GoldSingleHeroResult,
} from "@/components/game/gold-single-summon-cutscene"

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
import crystalBurstImg from "@/src/assets/images/summon_v5_burst.webp"
import energySwirlImg from "@/src/assets/images/summon_v5_swirl.webp"

type TavernTenAct =
  | "walk"
  | "tilt"
  | "place"
  | "spread"
  | "lift"
  | "domino"
  | "settled"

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

const HIGH_RARITIES = new Set<Rarity>([
  "legendary",
  "mythic",
  "celestial",
  "transcendent",
  "divine",
  "primordial",
])

const DRAMATIC_RARITIES = new Set<Rarity>([
  "epic",
  "legendary",
  "mythic",
  "celestial",
  "transcendent",
  "divine",
  "primordial",
])

function getDiamondCount(rarity: Rarity): number {
  const idx = RARITY_ORDER.indexOf(rarity)
  if (idx <= 0) return 1
  if (idx === 1) return 2
  if (idx === 2) return 3
  if (idx === 3) return 4
  return 5
}

function getBestRarity(results: GoldSingleHeroResult[]): Rarity {
  let best: Rarity = "common"
  let bestIdx = 0
  for (const r of results) {
    const idx = RARITY_ORDER.indexOf(r.rarity)
    if (idx > bestIdx) {
      bestIdx = idx
      best = r.rarity
    }
  }
  return best
}

// ─── Snake Choreography (Dealer's Perspective) ────────────────────────────────
// Dealer faces the player across the table:
//   Dealer's RIGHT hand = Screen-LEFT  (armLeftRef w/ brass ring)
//   Dealer's LEFT  hand = Screen-RIGHT (armRightRef)
//
// Grid slots (2 rows x 5 cols):
//   Row 0 (Top):    [0] [1] [2] [3] [4]   <-- dealt & flipped LEFT -> RIGHT on screen
//   Row 1 (Bottom): [5] [6] [7] [8] [9]   <-- dealt & flipped RIGHT -> LEFT on screen
const SNAKE_ORDER = [0, 1, 2, 3, 4, 9, 8, 7, 6, 5] as const

// Natural organic resting rotation (degrees) per snake step before straightening for reveal
const CARD_REST_JITTER_DEG = [-2.4, 1.6, -1.2, 2.1, -1.8, 2.5, -1.7, 1.4, -2.2, 1.1] as const
const CARD_REST_OFFSET_Y = [1.8, -1.2, 0.9, -1.5, 1.4, -1.4, 1.3, -1.1, 1.6, -0.8] as const

// Normalized center coordinates inside the 2x5 grid box (percentage 0..100%)
const SLOT_POS_PCT: ReadonlyArray<{ x: number; y: number; col: number; row: number }> =
  Array.from({ length: 10 }, (_, idx) => {
    const col = idx % 5
    const row = Math.floor(idx / 5)
    return {
      x: (col + 0.5) * 20, // 10, 30, 50, 70, 90
      y: row === 0 ? 24 : 76,
      col,
      row,
    }
  })

const GOLD_WALK_VIDEO_SRC = "/assets/gold-tavern-walk.mp4"

const WALK_FRAME_SRCS = [
  farPovImg.src,
  walkStep1Img.src,
  walkStep2Img.src,
  walkStep3Img.src,
  approachMidImg.src,
] as const

const INTERACTIVE_TEN_SRCS = [
  tableEmptyImg.src,
  dealerArmLeftImg.src,
  dealerArmRightImg.src,
  cardBackImg.src,
  cardFrontImg.src,
  crystalBurstImg.src,
  energySwirlImg.src,
] as const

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
          if (img.complete) tryDecode()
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

  const imagesReady = decodeImageSrcs(INTERACTIVE_TEN_SRCS)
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

// ─── Smooth Analytic Interpolation & Spring Curves (60/120fps) ────────────────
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
const easeOutQuart = (t: number) => {
  const x = 1 - clamp01(t)
  return 1 - x * x * x * x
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

// ─── Timeline Milestones (seconds, locked to 60fps gold-tavern-walk.mp4) ──────
const T_CURTAIN_END = 0.42
const T_WALK_START = 0.20
const T_STRIDE_DUR = 0.96
const T_WALK_END = 5.00

const T_TILT_START = 5.00
const T_TILT1_PEAK = 5.55
const T_BRIDGE_LOCK = 6.04
const T_VIDEO_END = 6.50
const T_TABLE_IN_START = 5.78
const T_TABLE_LOCKED = 6.50

// Act 3a: Place 10-card deck smoothly on Dealer's RIGHT (Screen-LEFT, slot 0)
const T_DECK_PLACE_START = 6.52
const T_DECK_LAND = 6.90
const T_ROW1_START = 7.12 // Crisp croupier settle beat before ribbon spread

// Act 3b: Continuous fluid ribbon-spread Row 0 (0 -> 1 -> 2 -> 3 -> 4, Screen-LEFT -> RIGHT)
const ROW_STEP_DUR = 0.18 // 4 intervals = 0.72s (brisk, silky croupier speed!)
const T_ROW1_END = T_ROW1_START + ROW_STEP_DUR * 4 // 7.84

// Act 3c: Continuous curved turn downward (slot 4 -> slot 9, NO stiff pause!)
const T_DROP_START = T_ROW1_END // 7.84
const T_DROP_END = T_DROP_START + 0.30 // 8.14

// Act 3d: Continuous fluid ribbon-spread Row 1 (9 -> 8 -> 7 -> 6 -> 5, Screen-RIGHT -> LEFT)
const T_ROW2_START = T_DROP_END // 8.14
const T_ROW2_END = T_ROW2_START + ROW_STEP_DUR * 4 // 8.86

// Act 3e: Graceful hand release + Rack-focus lift to upright 2x5 showcase
const T_HANDS_RETRACT_DONE = 9.34
const T_LIFT_START = 8.98
const T_LIFT_DONE = 9.48
const T_GRID_CHARGE = 9.50

// Act 4: Sequential Snake-Order Domino Flip (0,1,2,3,4 -> 9,8,7,6,5)
const T_DOMINO_START = 9.70
const DOMINO_STAGGER = 0.11
const FLIP_DURATION = 0.40
const T_SETTLED = 11.24

// Exact peel-off release timestamps matched to when the deck center passes each slot
const CARD_DROP_TIMES: number[] = [
  T_ROW1_START + 0.02,
  T_ROW1_START + ROW_STEP_DUR * 1,
  T_ROW1_START + ROW_STEP_DUR * 2,
  T_ROW1_START + ROW_STEP_DUR * 3,
  T_ROW1_END - 0.02,
  T_ROW2_START + 0.02,
  T_ROW2_START + ROW_STEP_DUR * 1,
  T_ROW2_START + ROW_STEP_DUR * 2,
  T_ROW2_START + ROW_STEP_DUR * 3,
  T_ROW2_END - 0.02,
]

const STEP_TIMES = [0.40, 1.36, 2.32, 3.28, 4.24]

const DUST_SKID_SPECS = [
  { id: 0, angle: -170, dist: 36, yOff: 10, size: 16 },
  { id: 1, angle: -145, dist: 42, yOff: 14, size: 13 },
  { id: 2, angle: -10, dist: 36, yOff: 10, size: 16 },
  { id: 3, angle: -35, dist: 42, yOff: 14, size: 13 },
  { id: 4, angle: 164, dist: 30, yOff: 20, size: 14 },
  { id: 5, angle: 16, dist: 30, yOff: 20, size: 14 },
]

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

/**
 * Computes C1-continuous, human-weighted snake trajectory for the card deck
 * across Row 0 (Left -> Right on screen), smooth curved turn down at col 4,
 * and Row 1 (Right -> Left on screen).
 */
function sampleDeckSnakePath(t: number): {
  xPct: number
  yPct: number
  rotZ: number
  pitchX: number
  liftPx: number
  velX: number
  velY: number
  handPress: number
} {
  const s0 = SLOT_POS_PCT[0]
  const s4 = SLOT_POS_PCT[4]
  const s9 = SLOT_POS_PCT[9]
  const s5 = SLOT_POS_PCT[5]

  if (t < T_DECK_LAND) {
    const p = easeOutCubic(invLerp(T_DECK_PLACE_START, T_DECK_LAND, t))
    const arc = Math.sin(p * Math.PI)
    return {
      xPct: lerp(s0.x - 3, s0.x, p),
      yPct: lerp(s0.y - 34, s0.y, p) - arc * 6,
      rotZ: lerp(-14, -2.4, p),
      pitchX: lerp(22, 0, p),
      liftPx: (1 - p) * 28 + arc * 14,
      velX: 0,
      velY: 1,
      handPress: p,
    }
  }

  if (t < T_ROW1_START) {
    const p = invLerp(T_DECK_LAND, T_ROW1_START, t)
    const bounce = Math.exp(-p * 13) * Math.sin(p * 24) * 2.8
    // Gentle anticipation shift slightly right before sliding starts
    const prepX = Math.sin(smooth3(invLerp(0.45, 1.0, p)) * Math.PI) * -0.8
    return {
      xPct: s0.x + prepX,
      yPct: s0.y,
      rotZ: lerp(-2.4, -4.2, smooth3(p)),
      pitchX: 0,
      liftPx: Math.max(0, bounce),
      velX: 0,
      velY: 0,
      handPress: 1,
    }
  }

  if (t < T_ROW1_END) {
    // Smooth cosine-feathered velocity so hand glides out gracefully and rounds into the turn
    const p = invLerp(T_ROW1_START, T_ROW1_END, t)
    const smoothP = p * 0.68 + smooth3(p) * 0.32
    const xPct = lerp(s0.x, s4.x, smoothP)
    // Natural shallow shoulder arc across the table
    const arcY = -Math.sin(p * Math.PI) * 1.8
    // Begin softly dipping down as we approach the end of Row 0 (continuous cornering!)
    const turnLead = Math.pow(invLerp(0.84, 1.0, p), 2) * 3.8
    return {
      xPct,
      yPct: s0.y + arcY + turnLead,
      rotZ: lerp(-4.2, 4.6, smoothP) + Math.sin(p * Math.PI) * 2.8,
      pitchX: Math.sin(p * Math.PI) * 2.5,
      liftPx: 1.5 + Math.sin(p * Math.PI) * 1.4,
      velX: 1,
      velY: turnLead > 0.2 ? 0.5 : 0,
      handPress: 1,
    }
  }

  if (t < T_DROP_END) {
    // Silky C-curve turn downward from end of Row 0 (slot 4) into start of Row 1 (slot 9)
    const p = invLerp(T_DROP_START, T_DROP_END, t)
    const easeP = smooth3(p)
    const bulgeX = Math.sin(p * Math.PI) * 4.4
    const liftArc = Math.sin(p * Math.PI) * 10
    return {
      xPct: s4.x + bulgeX,
      yPct: lerp(s4.y + 3.8, s9.y, easeP),
      rotZ: lerp(4.6, 5.8, Math.sin(p * Math.PI)) * (1 - easeP) + lerp(4.6, 2.8, easeP),
      pitchX: Math.sin(p * Math.PI) * 7,
      liftPx: 1.5 + liftArc,
      velX: Math.cos(p * Math.PI) * 0.4,
      velY: 1,
      handPress: 1 - Math.sin(p * Math.PI) * 0.25,
    }
  }

  if (t < T_ROW2_END) {
    // Return glide across Row 1 (Screen-RIGHT -> LEFT = dealer's LEFT -> RIGHT)
    const p = invLerp(T_ROW2_START, T_ROW2_END, t)
    const smoothP = p * 0.68 + smooth3(p) * 0.32
    const xPct = lerp(s9.x, s5.x, smoothP)
    const arcY = Math.sin(p * Math.PI) * 1.6
    return {
      xPct,
      yPct: s9.y + arcY,
      rotZ: lerp(2.8, -3.2, smoothP) - Math.sin(p * Math.PI) * 2.4,
      pitchX: Math.sin(p * Math.PI) * 2.5,
      liftPx: 1.4 + Math.sin(p * Math.PI) * 1.2,
      velX: -1,
      velY: 0,
      handPress: 1,
    }
  }

  return {
    xPct: s5.x,
    yPct: s5.y,
    rotZ: 1.1,
    pitchX: 0,
    liftPx: 0,
    velX: 0,
    velY: 0,
    handPress: 0,
  }
}

export function GoldTavernTenReveal({
  results,
  onClose,
  onSceneReady,
}: {
  results: GoldSingleHeroResult[]
  onClose: () => void
  onSceneReady?: () => void
}) {
  const { playSound } = useSound()
  const cards = useMemo(() => results.slice(0, 10), [results])
  const bestRarity = useMemo(() => getBestRarity(cards), [cards])
  const bestHex = RARITY_HEX[bestRarity] ?? "#fbbf24"
  const hasHighRarity = HIGH_RARITIES.has(bestRarity)

  const [act, setAct] = useState<TavernTenAct>("walk")
  const [radianceBurst, setRadianceBurst] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [flippedSlots, setFlippedSlots] = useState<boolean[]>(() =>
    Array.from({ length: 10 }, () => false),
  )

  const [sceneErr, setSceneErr] = useState(false)
  const [videoFallback, setVideoFallback] = useState(true)
  const [videoSrc] = useState<string>(() => preloadedVideoBlobUrl ?? GOLD_WALK_VIDEO_SRC)
  const [backErr, setBackErr] = useState(false)
  const [frontErr, setFrontErr] = useState(false)
  const [avatarErrs, setAvatarErrs] = useState<Record<number, boolean>>({})

  // 60fps Video Walk-In + Fallback Corridor/Tilt Refs
  const stageFrameRef = useRef<HTMLDivElement>(null)
  const walkVideoRef = useRef<HTMLVideoElement>(null)
  const entryCurtainRef = useRef<HTMLDivElement>(null)
  const stageShakeRef = useRef<HTMLDivElement>(null)
  const walkCorridorRef = useRef<HTMLDivElement>(null)
  const walkFrameRefs = useRef<(HTMLImageElement | null)[]>([])
  const skylightShaftsRef = useRef<HTMLDivElement>(null)
  const walkPovWrapRef = useRef<HTMLDivElement>(null)
  const walkLanternPulseRef = useRef<HTMLDivElement>(null)
  const walkEdgeVignetteRef = useRef<HTMLDivElement>(null)

  const tiltFrame1Ref = useRef<HTMLDivElement>(null)
  const tiltBridgeRef = useRef<HTMLDivElement>(null)
  const tiltVeilRef = useRef<HTMLDivElement>(null)
  const tableLayerRef = useRef<HTMLDivElement>(null)
  const tableDimRef = useRef<HTMLDivElement>(null)

  // Dealer Gloved Arms Overlay (STRICTLY ABOVE cards/deck — NEVER clips through!)
  const armsOverlayRef = useRef<HTMLDivElement>(null)
  const armLeftRef = useRef<HTMLDivElement>(null)
  const armLeftShadowRef = useRef<HTMLDivElement>(null)
  const armRightRef = useRef<HTMLDivElement>(null)
  const armRightShadowRef = useRef<HTMLDivElement>(null)

  // Smoothed spring state for organic wrist tracking & zero jitter
  const armSmoothRef = useRef({
    fx: 0,
    fy: 0,
    rot: -10,
    initialized: false,
  })

  // Shared 3D Table Board -> Upright Showcase Formation
  const boardTiltRef = useRef<HTMLDivElement>(null)
  const deckCarrierRef = useRef<HTMLDivElement>(null)
  const deckShadowRef = useRef<HTMLDivElement>(null)
  const deckLayerRefs = useRef<(HTMLDivElement | null)[]>([])
  const dustSkidRefs = useRef<(HTMLDivElement | null)[]>([])

  // Ribbon Streaks & Atmosphere VFX (pure DOM, zero canvas/svg)
  const spreadTrailTopRef = useRef<HTMLDivElement>(null)
  const spreadTrailDropRef = useRef<HTMLDivElement>(null)
  const spreadTrailBotRef = useRef<HTMLDivElement>(null)
  const rarityHaloRef = useRef<HTMLDivElement>(null)
  const swirlWrapRef = useRef<HTMLDivElement>(null)
  const swirlImgRef = useRef<HTMLImageElement>(null)
  const impactShockRef = useRef<HTMLDivElement>(null)
  const climaxBurstRef = useRef<HTMLDivElement>(null)
  const flipStreakTopRef = useRef<HTMLDivElement>(null)
  const flipStreakDropRef = useRef<HTMLDivElement>(null)
  const flipStreakBotRef = useRef<HTMLDivElement>(null)

  // 10 Individual Card Refs
  const cardMotionRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardFlipRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardEdgeRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardFlashRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardBurstRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardShadowRefs = useRef<(HTMLDivElement | null)[]>([])

  // Imperative Timeline & Audio Guard Refs
  const rafRef = useRef<number | null>(null)
  const skippedRef = useRef(false)
  const videoFallbackRef = useRef(true)
  const videoHandedOffRef = useRef(false)
  const actRef = useRef<TavernTenAct>("walk")
  const firedStepsRef = useRef<Set<number>>(new Set())
  const placeAudioRef = useRef(false)
  const slideRow1AudioRef = useRef(false)
  const dropAudioRef = useRef(false)
  const slideRow2AudioRef = useRef(false)
  const dealTickMaskRef = useRef<boolean[]>(Array.from({ length: 10 }, () => false))
  const dominoMidTriggeredRef = useRef<boolean[]>(Array.from({ length: 10 }, () => false))
  const rowTwoFlipAudioRef = useRef(false)
  const burstAudioRef = useRef(false)
  const rareAudioRef = useRef(false)
  const lastShakeAtRef = useRef(-10)
  const lastShakeAmpRef = useRef(0)

  const raritySummary = useMemo(
    () =>
      RARITY_ORDER.slice()
        .reverse()
        .map((r) => ({
          rarity: r,
          count: cards.filter((c) => c.rarity === r).length,
        }))
        .filter((x) => x.count > 0),
    [cards],
  )

  const triggerShake = (t: number, amp: number) => {
    lastShakeAtRef.current = t
    lastShakeAmpRef.current = Math.max(amp, lastShakeAmpRef.current * 0.4)
  }

  const triggerSettleAudio = useCallback(() => {
    if (!burstAudioRef.current) {
      burstAudioRef.current = true
      playSound("gacha_burst")
    }
    if (hasHighRarity && !rareAudioRef.current) {
      rareAudioRef.current = true
      playSound("gacha_rare")
    }
  }, [hasHighRarity, playSound])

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
      if (armsOverlayRef.current) armsOverlayRef.current.style.opacity = "0"
      if (deckCarrierRef.current) deckCarrierRef.current.style.opacity = "0"
      if (spreadTrailTopRef.current) spreadTrailTopRef.current.style.opacity = "0"
      if (spreadTrailDropRef.current) spreadTrailDropRef.current.style.opacity = "0"
      if (spreadTrailBotRef.current) spreadTrailBotRef.current.style.opacity = "0"
      if (flipStreakTopRef.current) flipStreakTopRef.current.style.opacity = "0"
      if (flipStreakDropRef.current) flipStreakDropRef.current.style.opacity = "0"
      if (flipStreakBotRef.current) flipStreakBotRef.current.style.opacity = "0"
      if (swirlWrapRef.current) swirlWrapRef.current.style.opacity = "0"
      if (impactShockRef.current) impactShockRef.current.style.opacity = "0"
      if (climaxBurstRef.current) climaxBurstRef.current.style.opacity = "0"
      dustSkidRefs.current.forEach((el) => {
        if (el) el.style.opacity = "0"
      })

      const ramp = smooth3(invLerp(0, 0.55, s))
      if (tableLayerRef.current) {
        const breathe = 1.028 + Math.sin(s * 0.36) * 0.008
        const driftX = Math.sin(s * 0.24) * 0.22 * ramp
        tableLayerRef.current.style.opacity = "1"
        tableLayerRef.current.style.filter = "blur(7.5px)"
        tableLayerRef.current.style.transform = `translate3d(${driftX.toFixed(3)}%, 0, 0) scale3d(${breathe.toFixed(4)}, ${breathe.toFixed(4)}, 1)`
      }
      if (tableDimRef.current) {
        tableDimRef.current.style.opacity = "0.76"
      }
      if (rarityHaloRef.current) {
        const pulse = 1 + Math.sin(s * 1.7) * 0.045
        rarityHaloRef.current.style.opacity = hasHighRarity ? "0.78" : "0.52"
        rarityHaloRef.current.style.transform = `scale3d(${pulse.toFixed(4)}, ${pulse.toFixed(4)}, 1)`
      }
      if (boardTiltRef.current) {
        boardTiltRef.current.style.transform = "perspective(1200px) rotateX(0deg) translate3d(0, -1.5%, 0) scale3d(1, 1, 1)"
      }

      for (let i = 0; i < cards.length; i++) {
        const motionEl = cardMotionRefs.current[i]
        const flipEl = cardFlipRefs.current[i]
        const edgeEl = cardEdgeRefs.current[i]
        const flashEl = cardFlashRefs.current[i]
        const burstEl = cardBurstRefs.current[i]
        const shadowEl = cardShadowRefs.current[i]
        const phase = i * 0.55

        if (motionEl) {
          const floatY = Math.sin(s * 1.6 + phase) * 4.2 * ramp
          const tiltZ = Math.sin(s * 1.0 + phase) * 0.55 * ramp
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(${tiltZ.toFixed(3)}deg)`
        }
        if (flipEl) {
          const idleYaw = 180 + Math.sin(s * 1.12 + phase) * 3.0 * ramp
          const idlePitch = Math.sin(s * 0.85 + phase) * 1.8 * ramp
          flipEl.style.transform = `rotateY(${idleYaw.toFixed(2)}deg) rotateX(${idlePitch.toFixed(2)}deg) scale3d(1, 1, 1)`
        }
        if (edgeEl) edgeEl.style.opacity = "0"
        if (flashEl) flashEl.style.opacity = "0"
        if (burstEl) burstEl.style.opacity = "0"
        if (shadowEl) shadowEl.style.opacity = "0"
      }
    },
    [cards.length, hasHighRarity],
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
      setRadianceBurst(true)
      setFlippedSlots(Array.from({ length: 10 }, () => true))
      triggerSettleAudio()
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

      // ─── Act & Audio Milestones ────────────────────────────────────────────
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
        actRef.current = "place"
        setAct("place")
      } else if (t >= T_ROW1_START && actRef.current === "place") {
        actRef.current = "spread"
        setAct("spread")
      } else if (t >= T_LIFT_START && actRef.current === "spread") {
        actRef.current = "lift"
        setAct("lift")
      } else if (t >= T_DOMINO_START && actRef.current === "lift") {
        actRef.current = "domino"
        setAct("domino")
        if (!burstAudioRef.current) {
          burstAudioRef.current = true
          playSound("gacha_burst")
        }
      }

      if (t >= T_DECK_LAND && !placeAudioRef.current) {
        placeAudioRef.current = true
        playSound("card_place")
        triggerShake(t, 3.2)
      }
      if (t >= T_ROW1_START + 0.02 && !slideRow1AudioRef.current) {
        slideRow1AudioRef.current = true
        playSound("card_slide")
      }
      if (t >= T_DROP_START + 0.04 && !dropAudioRef.current) {
        dropAudioRef.current = true
        playSound("card_slide")
      }
      if (t >= T_ROW2_START + 0.02 && !slideRow2AudioRef.current) {
        slideRow2AudioRef.current = true
        playSound("card_slide")
      }

      if (t >= T_SETTLED && actRef.current !== "settled") {
        actRef.current = "settled"
        setAct("settled")
        setRadianceBurst(true)
        setFlippedSlots(Array.from({ length: 10 }, () => true))
      }

      if (t >= T_SETTLED) {
        applySettledFrame(t - T_SETTLED)
        rafRef.current = requestAnimationFrame(tick)
        return
      }

      // ─── Smooth Scene Curtain Fade-In ──────────────────────────────────────
      if (entryCurtainRef.current) {
        const curtainOp = 1 - smooth5(invLerp(0.06, T_CURTAIN_END, t))
        entryCurtainRef.current.style.opacity = curtainOp.toFixed(4)
      }

      // ─── 60fps Video Handoff ───────────────────────────────────────────────
      if (walkVideoRef.current && !videoFallbackRef.current) {
        const videoCovered = t >= T_TABLE_LOCKED + 0.04
        if (videoCovered) {
          walkVideoRef.current.style.opacity = "0"
          if (!walkVideoRef.current.paused) walkVideoRef.current.pause()
        } else {
          walkVideoRef.current.style.opacity = "1"
        }
      }

      // ─── True Inverted-Pendulum Human Gait (video playbackRate + POV bob) ───
      if (t < T_TABLE_LOCKED + 0.12) {
        const walkFadeOut = 1 - smooth5(invLerp(T_TABLE_IN_START - 0.16, T_TABLE_LOCKED + 0.04, t))
        // Gait envelope: active during walking strides, smoothly yields to 1.0 during tilt
        const gaitEnv =
          smooth3(invLerp(0.05, 0.36, t)) *
          (1 - smooth5(invLerp(T_WALK_END - 0.55, T_TILT_START + 0.18, t)))

        // Phase u in [0,1) within each 0.96s stride (u=0 -> heel-strike impact!)
        const rawStride = (t - STEP_TIMES[0]) / T_STRIDE_DUR
        const strideIndex = Math.floor(rawStride)
        const u = ((rawStride % 1) + 1) % 1
        const legDir = strideIndex % 2 === 0 ? -1 : 1 // alternates Left / Right foot

        // Inverted-pendulum forward velocity (normalized avg ≈ 1.0 -> lands cleanly at 5.0s)
        let rawSpeed = 1.0
        if (u < 0.16) {
          // Heel-strike: foot plants on oak planks -> BRAKE sharply!
          rawSpeed = lerp(0.56, 0.28, smooth3(u / 0.16))
        } else if (u < 0.34) {
          // Vaulting up over planted leg
          rawSpeed = lerp(0.28, 1.08, smooth3((u - 0.16) / 0.18))
        } else if (u < 0.62) {
          // Push-off kick: brisk forward surge!
          rawSpeed = lerp(1.08, 1.62, Math.sin(((u - 0.34) / 0.28) * Math.PI * 0.5))
        } else if (u < 0.86) {
          // Mid-swing deceleration toward next foot plant
          rawSpeed = lerp(1.62, 0.72, easeOutCubic((u - 0.62) / 0.24))
        } else {
          // Pre-contact check right before heel hits wood
          rawSpeed = lerp(0.72, 0.56, smooth3((u - 0.86) / 0.14))
        }
        const normSpeed = rawSpeed / 0.896
        const targetRate = Math.max(0.32, Math.min(1.82, lerp(1.0, normSpeed, gaitEnv)))

        if (walkVideoRef.current && !videoFallbackRef.current && !walkVideoRef.current.paused) {
          walkVideoRef.current.playbackRate = targetRate
        }

        // Crisp head mechanics synced to the EXACT same stride phase u
        // (Negative translateY = camera drops down; positive = camera vaults up)
        let strideY = 0
        let strideX = 0
        let strideRoll = 0
        let stepLunge = 0
        let stepPulse = 0

        if (u < 0.16) {
          // Sharp heel-strike drop down (absorbing body weight on wood)
          const p = easeOutCubic(u / 0.16)
          strideY = lerp(0.6, -2.95, p)
          strideX = lerp(0.0, -0.78, p) * legDir
          strideRoll = lerp(0.0, -0.68, p) * legDir
          stepLunge = 0
          stepPulse = Math.sin(p * Math.PI)
        } else if (u < 0.50) {
          // Vaulting up over planted leg into push-off crest
          const p = smooth3((u - 0.16) / 0.34)
          strideY = lerp(-2.95, 1.35, p)
          strideX = lerp(-0.78, 0.34, p) * legDir
          strideRoll = lerp(-0.68, 0.28, p) * legDir
          stepLunge = Math.sin(p * Math.PI) * 0.008 // micro forward push-off pulse (NO flying zoom!)
        } else if (u < 0.82) {
          // Steady forward carry into descent toward next heel strike
          const p = easeInOutCubic((u - 0.50) / 0.32)
          strideY = lerp(1.35, -0.35, p)
          strideX = lerp(0.34, 0.12, p) * legDir
          strideRoll = lerp(0.28, 0.08, p) * legDir
          stepLunge = 0
        } else {
          // Quick drop anticipation into next contact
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

        // Dynamic hanging-lantern warm pulse synced to footsteps
        if (walkLanternPulseRef.current) {
          const flicker = 0.44 + Math.sin(t * 7.8) * 0.09 + Math.sin(t * 14.3) * 0.05 + stepPulse * gaitEnv * 0.18
          walkLanternPulseRef.current.style.opacity = clamp01(flicker * walkFadeOut).toFixed(3)
        }

        // Peripheral footstep vignette pulse (crisp impact darkening on each heel strike)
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

      // ─── Fallback Still-Image Walk & Tilt ──────────────────────────────────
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
            walkCorridorRef.current.style.transform = `perspective(1200px) rotateX(${pitchDownDeg.toFixed(2)}deg) translate3d(${walk.swayX.toFixed(3)}%, ${(walk.bobY + tiltShiftY).toFixed(3)}%, 0) rotateZ(${walk.rollDeg.toFixed(3)}deg)`
            if (skylightShaftsRef.current) {
              const shaftOp = (0.36 + Math.sin(t * 1.1) * 0.06) * (1 - smooth5(invLerp(T_WALK_END - 0.85, T_TILT1_PEAK, t)))
              skylightShaftsRef.current.style.opacity = clamp01(shaftOp).toFixed(3)
            }
            const p = walk.discreteProgress
            const frameWindows = [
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
                const glideSc = lerp(w.scaleStart, w.scaleMax, localProg) + (idx === WALK_FRAME_SRCS.length - 1 ? walkTiltEase * 0.07 : 0)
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
            tiltBridgeRef.current.style.transform = `perspective(1200px) rotateX(${pitchDown.toFixed(2)}deg) translate3d(0, ${panY.toFixed(2)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`
          }
        }

        if (tiltVeilRef.current) {
          const vPulse = Math.sin(invLerp(T_TILT_START, T_TABLE_LOCKED, t) * Math.PI)
          tiltVeilRef.current.style.opacity = (vPulse * 0.14).toFixed(4)
        }
      }

      // ─── Oak Table + Rack-Focus DOF ────────────────────────────────────────
      if (tableLayerRef.current) {
        const tIn = smooth5(invLerp(T_TABLE_IN_START, T_TABLE_LOCKED, t))
        tableLayerRef.current.style.opacity = tIn.toFixed(4)
        if (tIn > 0.001) {
          const sc =
            t < T_LIFT_START
              ? 1.02
              : lerp(1.02, 1.03, easeInOutCubic(invLerp(T_LIFT_START, T_SETTLED, t)))
          const subtleDrift =
            t > T_LIFT_START
              ? Math.sin((t - T_LIFT_START) * 0.45) * 0.2 * (1 - smooth3(invLerp(T_SETTLED - 0.3, T_SETTLED, t)))
              : 0
          const entryFocusBlur =
            t < T_TABLE_LOCKED
              ? (1 - easeOutCubic(invLerp(T_TABLE_IN_START, T_TABLE_LOCKED, t))) * 2.0
              : 0
          const rackFocus =
            t < T_LIFT_START
              ? entryFocusBlur
              : smooth5(invLerp(T_LIFT_START, T_DOMINO_START, t)) * 7.5
          tableLayerRef.current.style.filter = rackFocus > 0.08 ? `blur(${rackFocus.toFixed(2)}px)` : "none"
          tableLayerRef.current.style.transform = `translate3d(${subtleDrift.toFixed(3)}%, 0, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`
        }
      }

      if (tableDimRef.current) {
        const baseDim = smooth3(invLerp(T_WALK_START, T_WALK_END, t)) * 0.12
        const spreadDim = smooth3(invLerp(T_DECK_PLACE_START, T_ROW2_END, t)) * 0.10
        const revealDim = smooth5(invLerp(T_LIFT_START, T_DOMINO_START + 0.6, t)) * 0.56
        tableDimRef.current.style.opacity = clamp01(baseDim + spreadDim + revealDim).toFixed(4)
      }

      // ─── Shared 3D Snake Board Tilt ────────────────────────────────────────
      if (boardTiltRef.current) {
        const liftP = easeInOutCubic(invLerp(T_LIFT_START, T_LIFT_DONE, t))
        const rx = lerp(42, 0, liftP)
        const ty = lerp(7.5, -1.5, liftP)
        const sc = lerp(0.90, 1.0, liftP)
        const chargeP =
          t >= T_GRID_CHARGE && t < T_DOMINO_START
            ? Math.sin(invLerp(T_GRID_CHARGE, T_DOMINO_START, t) * Math.PI)
            : 0
        const finalSc = sc * (1 - chargeP * 0.028)
        boardTiltRef.current.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) translate3d(0, ${ty.toFixed(2)}%, 0) scale3d(${finalSc.toFixed(4)}, ${finalSc.toFixed(4)}, 1)`
      }

      const deckState = sampleDeckSnakePath(t)

      // ─── Moving 10-Card Stacked Deck (written BEFORE reading screen rect) ──
      if (deckCarrierRef.current) {
        const deckIn = smooth3(invLerp(T_DECK_PLACE_START, T_DECK_PLACE_START + 0.16, t))
        const deckOut = t >= T_ROW2_END ? 1 - invLerp(T_ROW2_END, T_ROW2_END + 0.10, t) : 1
        const vis = deckIn * deckOut

        let dropped = 0
        for (let step = 0; step < 10; step++) {
          if (t >= CARD_DROP_TIMES[step]) dropped++
        }
        const remaining = Math.max(0, 10 - dropped)

        deckCarrierRef.current.style.opacity = clamp01(vis).toFixed(4)
        deckCarrierRef.current.style.left = `${deckState.xPct.toFixed(2)}%`
        deckCarrierRef.current.style.top = `${deckState.yPct.toFixed(2)}%`
        deckCarrierRef.current.style.transform = `translate3d(-50%, -50%, ${(deckState.liftPx + remaining * 1.15).toFixed(1)}px) rotateX(${deckState.pitchX.toFixed(2)}deg) rotateZ(${deckState.rotZ.toFixed(2)}deg)`

        for (let l = 0; l < 10; l++) {
          const layerEl = deckLayerRefs.current[l]
          if (layerEl) layerEl.style.opacity = l < remaining ? "1" : "0"
        }

        if (deckShadowRef.current) {
          deckShadowRef.current.style.opacity = (vis * 0.72).toFixed(3)
          deckShadowRef.current.style.transform = `translate3d(-6px, ${(10 + deckState.liftPx * 0.5).toFixed(1)}px, 0) scale3d(1.04, 1.04, 1)`
        }
      }

      // =========================================================================
      // PIXEL-EXACT OVERLAY DEALER ARMS (strictly ABOVE deck & cards, NEVER clips!)
      // Fingertips locked via live deckCarrierRef screen coords + seamless sleeve!
      // =========================================================================
      if (armsOverlayRef.current && armLeftRef.current && armRightRef.current) {
        const armsIn = smooth3(invLerp(T_TABLE_IN_START + 0.04, T_DECK_PLACE_START + 0.22, t))
        const armsOut = 1 - smooth5(invLerp(T_ROW2_END + 0.02, T_HANDS_RETRACT_DONE, t))
        const armsVis = armsIn * armsOut
        armsOverlayRef.current.style.opacity = armsVis.toFixed(4)

        if (armsVis > 0.002 && t >= T_TABLE_IN_START && t <= T_HANDS_RETRACT_DONE + 0.05) {
          const deckRect = deckCarrierRef.current?.getBoundingClientRect()
          const overlayRect = armsOverlayRef.current.getBoundingClientRect()

          if (deckRect && overlayRect && overlayRect.width > 0 && overlayRect.height > 0) {
            // Target point: top-left/upper-center edge of the deck so the gloved fingers
            // visibly rest ON TOP of the cards without blocking the card's face or clipping!
            const rawTargetX = deckRect.left - overlayRect.left + deckRect.width * 0.44
            const rawTargetY = deckRect.top - overlayRect.top + deckRect.height * 0.30

            const sm = armSmoothRef.current
            if (!sm.initialized) {
              sm.fx = rawTargetX - overlayRect.width * 0.14
              sm.fy = -overlayRect.height * 0.05
              sm.rot = -12
              sm.initialized = true
            }

            // Compute desired fingertip target depending on phase
            let tx = rawTargetX
            let ty = rawTargetY
            let targetRot = -8 + deckState.velX * 5.5 + (deckState.velY > 0.2 ? 3.5 : 0)

            if (t < T_DECK_PLACE_START + 0.06) {
              tx = rawTargetX - overlayRect.width * 0.06
              ty = rawTargetY - overlayRect.height * 0.18
              targetRot = -16
            } else if (t > T_ROW2_END) {
              const retP = easeInOutCubic(invLerp(T_ROW2_END, T_HANDS_RETRACT_DONE, t))
              tx = lerp(rawTargetX, overlayRect.width * 0.16, retP)
              ty = lerp(rawTargetY, -overlayRect.height * 0.12, retP)
              targetRot = lerp(-10, -24, retP)
            }

            // Exponential damped follow (silky human inertia, zero mechanical snap!)
            const followRate = t < T_ROW2_END ? 1 - Math.exp(-dt * 24) : 1 - Math.exp(-dt * 12)
            sm.fx = lerp(sm.fx, tx, followRate)
            sm.fy = lerp(sm.fy, ty, followRate)
            sm.rot = lerp(sm.rot, targetRot, 1 - Math.exp(-dt * 14))

            // Convert fingertip point (at 82%, 84% of armLeft's box) into top-left CSS px
            const armW = armLeftRef.current.offsetWidth || overlayRect.width * 0.25
            const armH = armLeftRef.current.offsetHeight || armW * (430 / 500)
            const leftPx = sm.fx - armW * 0.80
            const topPx = sm.fy - armH * 0.84 - deckState.liftPx * 0.35

            armLeftRef.current.style.transform = `translate3d(${leftPx.toFixed(1)}px, ${topPx.toFixed(1)}px, 0) rotateZ(${sm.rot.toFixed(2)}deg)`
            if (armLeftShadowRef.current) {
              armLeftShadowRef.current.style.opacity = (0.36 * (1 - deckState.liftPx * 0.015)).toFixed(3)
              armLeftShadowRef.current.style.transform = `translate3d(-10px, ${(16 + deckState.liftPx * 0.8).toFixed(1)}px, 0)`
            }

            // Supporting Left Hand (Screen-RIGHT): graceful poised balance above right edge of table
            const poiseWave = Math.sin(invLerp(T_DECK_PLACE_START, T_ROW2_END, t) * Math.PI)
            const rRetP = t > T_ROW2_END ? easeInOutCubic(invLerp(T_ROW2_END, T_HANDS_RETRACT_DONE, t)) : 0
            const rBaseX = overlayRect.width * (0.76 + poiseWave * 0.05 + rRetP * 0.14)
            const rBaseY = overlayRect.height * (-0.08 - poiseWave * 0.02 - rRetP * 0.14)
            const rRot = 8 + poiseWave * 7 + rRetP * 14
            armRightRef.current.style.transform = `translate3d(${rBaseX.toFixed(1)}px, ${rBaseY.toFixed(1)}px, 0) rotateZ(${rRot.toFixed(2)}deg)`
            if (armRightShadowRef.current) {
              armRightShadowRef.current.style.opacity = "0.28"
            }
          }
        }
      }

      // Grounded oak dust puffs when deck slaps onto slot 0
      dustSkidRefs.current.forEach((el, idx) => {
        if (!el) return
        if (t < T_DECK_LAND - 0.02 || t > T_DECK_LAND + 0.52) {
          el.style.opacity = "0"
          return
        }
        const spec = DUST_SKID_SPECS[idx]
        const dp = invLerp(T_DECK_LAND - 0.02, T_DECK_LAND + 0.52, t)
        const rad = (spec.angle * Math.PI) / 180
        const push = easeOutExpo(dp) * spec.dist
        const dx = Math.cos(rad) * push
        const dy = Math.sin(rad) * push * 0.45 + spec.yOff - dp * 3
        const dOp = dp < 0.16 ? (dp / 0.16) * 0.48 : (1 - smooth3((dp - 0.16) / 0.84)) * 0.48
        const dSc = lerp(0.55, 1.55, easeOutCubic(dp))
        el.style.opacity = clamp01(dOp).toFixed(3)
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale3d(${dSc.toFixed(3)}, ${(dSc * 0.56).toFixed(3)}, 1)`
      })

      // Golden Friction Ribbon Trails while spreading the cards across wood
      if (spreadTrailTopRef.current) {
        if (t < T_ROW1_START || t > T_ROW1_END + 0.5) {
          spreadTrailTopRef.current.style.opacity = "0"
        } else {
          const p = invLerp(T_ROW1_START, T_ROW1_END, t)
          const fadeOut = t > T_ROW1_END ? 1 - smooth3(invLerp(T_ROW1_END, T_ROW1_END + 0.5, t)) : 1
          spreadTrailTopRef.current.style.opacity = (fadeOut * 0.78).toFixed(3)
          spreadTrailTopRef.current.style.transform = `scaleX(${Math.max(0.02, p * 0.68 + smooth3(p) * 0.32).toFixed(4)})`
        }
      }
      if (spreadTrailDropRef.current) {
        if (t < T_DROP_START || t > T_DROP_END + 0.42) {
          spreadTrailDropRef.current.style.opacity = "0"
        } else {
          const p = invLerp(T_DROP_START, T_DROP_END, t)
          const fadeOut = t > T_DROP_END ? 1 - smooth3(invLerp(T_DROP_END, T_DROP_END + 0.42, t)) : 1
          spreadTrailDropRef.current.style.opacity = (fadeOut * 0.74).toFixed(3)
          spreadTrailDropRef.current.style.transform = `scaleY(${Math.max(0.02, smooth3(p)).toFixed(4)})`
        }
      }
      if (spreadTrailBotRef.current) {
        if (t < T_ROW2_START || t > T_ROW2_END + 0.5) {
          spreadTrailBotRef.current.style.opacity = "0"
        } else {
          const p = invLerp(T_ROW2_START, T_ROW2_END, t)
          const fadeOut = t > T_ROW2_END ? 1 - smooth3(invLerp(T_ROW2_END, T_ROW2_END + 0.5, t)) : 1
          spreadTrailBotRef.current.style.opacity = (fadeOut * 0.78).toFixed(3)
          spreadTrailBotRef.current.style.transform = `scaleX(${Math.max(0.02, p * 0.68 + smooth3(p) * 0.32).toFixed(4)})`
        }
      }

      // Warm Swirl Charge behind formation right before snake flip erupts
      if (swirlWrapRef.current && swirlImgRef.current) {
        if (t < T_LIFT_START + 0.1 || t > T_DOMINO_START + 0.8) {
          swirlWrapRef.current.style.opacity = "0"
        } else {
          const p = invLerp(T_LIFT_START + 0.1, T_DOMINO_START + 0.8, t)
          const swOp = Math.sin(p * Math.PI) * 0.56
          const swSc = lerp(0.72, 1.52, easeOutExpo(p))
          swirlWrapRef.current.style.opacity = clamp01(swOp).toFixed(3)
          swirlWrapRef.current.style.transform = `scale3d(${swSc.toFixed(4)}, ${swSc.toFixed(4)}, 1)`
          swirlImgRef.current.style.transform = `rotate(${(p * 240).toFixed(1)}deg)`
        }
      }

      // Ambient lantern + rarity halo behind lifted formation
      if (rarityHaloRef.current) {
        const warmLift = t >= T_LIFT_START ? smooth3(invLerp(T_LIFT_START, T_DOMINO_START, t)) * 0.34 : 0
        const dominoGlow = t >= T_DOMINO_START ? smooth5(invLerp(T_DOMINO_START, T_SETTLED, t)) * (hasHighRarity ? 0.46 : 0.28) : 0
        const hSc = 0.72 + smooth3(invLerp(T_LIFT_START, T_SETTLED, t)) * 0.34
        rarityHaloRef.current.style.opacity = clamp01(warmLift + dominoGlow).toFixed(4)
        rarityHaloRef.current.style.transform = `scale3d(${hSc.toFixed(4)}, ${hSc.toFixed(4)}, 1)`
      }

      // Snake-Order Flip Traveling Light Ribbons
      if (flipStreakTopRef.current) {
        const st = T_DOMINO_START + 0.04
        const dur = 0.74
        if (t < st || t > st + dur) {
          flipStreakTopRef.current.style.opacity = "0"
        } else {
          const p = invLerp(st, st + dur, t)
          flipStreakTopRef.current.style.opacity = (Math.sin(p * Math.PI) * 0.94).toFixed(3)
          const xPct = lerp(-46, 46, smooth3(p))
          flipStreakTopRef.current.style.transform = `translate3d(${xPct.toFixed(2)}%, 0, 0) scaleX(${(0.85 + Math.sin(p * Math.PI) * 0.45).toFixed(3)})`
        }
      }
      if (flipStreakDropRef.current) {
        const st = T_DOMINO_START + 4 * DOMINO_STAGGER + 0.08
        const dur = 0.28
        if (t < st || t > st + dur) {
          flipStreakDropRef.current.style.opacity = "0"
        } else {
          const p = invLerp(st, st + dur, t)
          flipStreakDropRef.current.style.opacity = (Math.sin(p * Math.PI) * 0.96).toFixed(3)
          flipStreakDropRef.current.style.transform = `translate3d(0, ${lerp(-20, 20, smooth3(p)).toFixed(1)}%, 0) scaleY(${(0.6 + Math.sin(p * Math.PI) * 0.7).toFixed(3)})`
        }
      }
      if (flipStreakBotRef.current) {
        const st = T_DOMINO_START + 5 * DOMINO_STAGGER + 0.04
        const dur = 0.74
        if (t < st || t > st + dur) {
          flipStreakBotRef.current.style.opacity = "0"
        } else {
          const p = invLerp(st, st + dur, t)
          flipStreakBotRef.current.style.opacity = (Math.sin(p * Math.PI) * 0.94).toFixed(3)
          const xPct = lerp(46, -46, smooth3(p))
          flipStreakBotRef.current.style.transform = `translate3d(${xPct.toFixed(2)}%, 0, 0) scaleX(${(0.85 + Math.sin(p * Math.PI) * 0.45).toFixed(3)})`
        }
      }

      // Climax Golden Shockwave Ring + Grand Burst
      const climaxStart = T_DOMINO_START + 8 * DOMINO_STAGGER + 0.16
      if (impactShockRef.current) {
        if (t < climaxStart || t > T_SETTLED) {
          impactShockRef.current.style.opacity = "0"
        } else {
          const sp = invLerp(climaxStart, T_SETTLED, t)
          impactShockRef.current.style.opacity = ((1 - smooth3(sp)) * 0.88).toFixed(3)
          impactShockRef.current.style.transform = `scale3d(${lerp(0.28, 1.62, easeOutExpo(sp)).toFixed(4)}, ${lerp(0.28, 1.62, easeOutExpo(sp)).toFixed(4)}, 1)`
        }
      }
      if (climaxBurstRef.current) {
        if (t < climaxStart || t > T_SETTLED) {
          climaxBurstRef.current.style.opacity = "0"
        } else {
          const bp = invLerp(climaxStart, T_SETTLED, t)
          const bOp = bp < 0.18 ? bp / 0.18 : 1 - smooth5((bp - 0.18) / 0.82)
          const bSc = lerp(0.32, 1.68, easeOutExpo(bp))
          climaxBurstRef.current.style.opacity = clamp01(bOp * 0.84).toFixed(3)
          climaxBurstRef.current.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${lerp(-8, 12, bp).toFixed(2)}deg)`
        }
      }

      // ─── 10 Individual Cards: Natural Friction Peel -> Rest -> Lift -> Flip ─
      for (let i = 0; i < cards.length; i++) {
        const motionEl = cardMotionRefs.current[i]
        const flipEl = cardFlipRefs.current[i]
        const edgeEl = cardEdgeRefs.current[i]
        const flashEl = cardFlashRefs.current[i]
        const burstEl = cardBurstRefs.current[i]
        const shadowEl = cardShadowRefs.current[i]
        if (!motionEl || !flipEl) continue

        const snakeStep = SNAKE_ORDER.indexOf(i as (typeof SNAKE_ORDER)[number])
        const dropT = CARD_DROP_TIMES[snakeStep]
        const flipStart = T_DOMINO_START + snakeStep * DOMINO_STAGGER
        const flipEnd = flipStart + FLIP_DURATION
        const midFlipT = flipStart + FLIP_DURATION * 0.42
        const cardRarity = cards[i]?.rarity ?? "common"
        const isDramatic = DRAMATIC_RARITIES.has(cardRarity)
        const isHigh = HIGH_RARITIES.has(cardRarity)
        const restDeg = CARD_REST_JITTER_DEG[snakeStep]
        const restY = CARD_REST_OFFSET_Y[snakeStep]

        if (t < dropT) {
          motionEl.style.opacity = "0"
          motionEl.style.transform = "translate3d(0, 0, 0) scale3d(0.96, 0.96, 1)"
          flipEl.style.transform = "rotateY(0deg)"
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) burstEl.style.opacity = "0"
          if (shadowEl) shadowEl.style.opacity = "0"
        } else if (t < dropT + 0.30) {
          if (!dealTickMaskRef.current[snakeStep]) {
            dealTickMaskRef.current[snakeStep] = true
            if (snakeStep % 2 === 0 || snakeStep === 9) {
              playSound("ui_click")
            }
            if (snakeStep === 9) {
              playSound("card_place")
              triggerShake(t, 2.6)
            }
          }

          // Natural oak wood friction deceleration: card peels gently out from beneath the deck
          const dp = invLerp(dropT, dropT + 0.30, t)
          const slideE = easeOutQuart(dp)
          const peelDir = snakeStep <= 4 ? -14 : 14
          const tx = lerp(peelDir, 0, slideE)
          const ty = lerp(-2.5, restY, slideE)
          const sc = lerp(0.985, 1.0, slideE)
          const rz = lerp(snakeStep <= 4 ? -5.0 : 5.0, restDeg, slideE)

          motionEl.style.opacity = clamp01(dp / 0.14).toFixed(3)
          motionEl.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}px, ${((1 - slideE) * 3.5).toFixed(2)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${rz.toFixed(2)}deg)`
          flipEl.style.transform = "rotateY(0deg) rotateX(0deg)"
          if (shadowEl) shadowEl.style.opacity = (0.58 * slideE).toFixed(3)
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < T_GRID_CHARGE) {
          // Organic resting jitter on oak table smoothly aligns into neat grid during lift!
          const straightP = easeInOutCubic(invLerp(T_LIFT_START, T_LIFT_DONE, t))
          const curDeg = lerp(restDeg, 0, straightP)
          const curY = lerp(restY, 0, straightP)
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, ${curY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(${curDeg.toFixed(2)}deg)`
          flipEl.style.transform = "rotateY(0deg) rotateX(0deg)"
          if (shadowEl) shadowEl.style.opacity = (0.58 * (1 - straightP)).toFixed(3)
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < flipStart) {
          const cp = invLerp(T_GRID_CHARGE, flipStart, t)
          const coil = smooth3(cp)
          const sc = lerp(1.0, 0.92, coil)
          const coilYaw = lerp(0, -24, coil)
          const coilPitch = lerp(0, 10, coil)
          const coilZ = lerp(0, -4.5, coil)

          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, 0, ${(-18 * coil).toFixed(1)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${coilZ.toFixed(2)}deg)`
          flipEl.style.transform = `rotateY(${coilYaw.toFixed(2)}deg) rotateX(${coilPitch.toFixed(2)}deg)`
          if (shadowEl) shadowEl.style.opacity = "0"
          if (edgeEl) {
            const rad = (coilYaw * Math.PI) / 180
            edgeEl.style.opacity = Math.pow(Math.abs(Math.sin(rad)), 3.0).toFixed(3)
            edgeEl.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }
          if (flashEl) flashEl.style.opacity = (coil * 0.22).toFixed(3)
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < flipEnd) {
          if (t >= midFlipT && !dominoMidTriggeredRef.current[i]) {
            dominoMidTriggeredRef.current[i] = true
            setFlippedSlots((prev) => {
              if (prev[i]) return prev
              const next = [...prev]
              next[i] = true
              return next
            })

            if (snakeStep === 5 && !rowTwoFlipAudioRef.current) {
              rowTwoFlipAudioRef.current = true
              playSound("skill_holy")
            }

            if (isHigh) {
              if (!rareAudioRef.current) {
                rareAudioRef.current = true
                playSound("gacha_rare")
              }
              triggerShake(t, 7.2)
            } else if (isDramatic) {
              playSound("summon")
              triggerShake(t, 4.0)
            } else if (snakeStep % 2 === 0) {
              playSound("ui_click")
            }
          }

          const fp = invLerp(flipStart, flipEnd, t)
          let yaw: number
          let sc: number
          let pitch: number
          let rz: number

          if (fp < 0.56) {
            const wp = fp / 0.56
            yaw = lerp(-24, 196, easeOutCubic(wp))
            sc = lerp(0.92, isDramatic ? 1.20 : 1.13, smooth3(wp))
            pitch = lerp(10, -8, wp)
            rz = lerp(-4.5, 3.2, wp)
          } else {
            const sp = (fp - 0.56) / 0.44
            yaw = lerp(196, 180, easeOutBack(sp, 1.15))
            sc = lerp(isDramatic ? 1.20 : 1.13, 1.0, easeOutCubic(sp))
            pitch = lerp(-8, 0, easeOutCubic(sp))
            rz = lerp(3.2, 0, easeOutBack(sp, 1.1))
          }

          const popZ = Math.sin(fp * Math.PI) * (isDramatic ? 56 : 36)
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, 0, ${popZ.toFixed(1)}px) scale3d(1, 1, 1) rotateZ(${rz.toFixed(2)}deg)`
          flipEl.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`
          if (shadowEl) shadowEl.style.opacity = "0"

          const rad = (yaw * Math.PI) / 180
          if (edgeEl) {
            const edgeVis = Math.pow(Math.abs(Math.sin(rad)), 3.0) * (fp < 0.85 ? 1 : 0)
            edgeEl.style.opacity = edgeVis.toFixed(3)
            edgeEl.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }

          if (flashEl) {
            const flashPeak =
              t >= midFlipT - 0.03
                ? Math.exp(-Math.max(0, t - (midFlipT - 0.03)) * 10.5) * (isDramatic ? 0.96 : 0.72)
                : Math.pow(Math.max(0, Math.sin(rad)), 4) * 0.42
            flashEl.style.opacity = clamp01(flashPeak).toFixed(3)
          }

          if (burstEl) {
            if (t < midFlipT - 0.02) {
              burstEl.style.opacity = "0"
            } else {
              const bp = invLerp(midFlipT - 0.02, flipEnd + 0.18, t)
              const bOp = bp < 0.18 ? bp / 0.18 : 1 - smooth5((bp - 0.18) / 0.82)
              const bSc = lerp(0.32, isHigh ? 2.15 : isDramatic ? 1.85 : 1.48, easeOutExpo(bp))
              burstEl.style.opacity = clamp01(bOp).toFixed(3)
              burstEl.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${(bp * 26).toFixed(1)}deg)`
            }
          }
        } else {
          const sinceLand = t - flipEnd
          const floatY = Math.sin(sinceLand * 2.1 + i * 0.5) * 2.5
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(0deg)`
          flipEl.style.transform = "rotateY(180deg) rotateX(0deg) scale3d(1, 1, 1)"
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (shadowEl) shadowEl.style.opacity = "0"
          if (burstEl) {
            const bp = invLerp(midFlipT - 0.02, flipEnd + 0.18, t)
            if (bp < 1) {
              const bOp = 1 - smooth5((bp - 0.18) / 0.82)
              const bSc = lerp(0.32, isHigh ? 2.15 : isDramatic ? 1.85 : 1.48, easeOutExpo(bp))
              burstEl.style.opacity = clamp01(bOp).toFixed(3)
              burstEl.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${(bp * 26).toFixed(1)}deg)`
            } else {
              burstEl.style.opacity = "0"
            }
          }
        }
      }

      if (stageShakeRef.current) {
        const dtShake = t - lastShakeAtRef.current
        if (dtShake >= 0 && dtShake < 0.34) {
          const decay = Math.exp(-dtShake * 11.5)
          const amp = lastShakeAmpRef.current * decay
          const sx = Math.sin(dtShake * 62) * amp
          const sy = Math.cos(dtShake * 51) * amp * 0.72
          stageShakeRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
        } else {
          stageShakeRef.current.style.transform = "none"
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    void decodeImageSrcs([
      ...WALK_FRAME_SRCS,
      walkTilt1Img.src,
      tiltBridgeImg.src,
      ...INTERACTIVE_TEN_SRCS,
    ]).then(() => {
      if (cancelled) return
      requestAnimationFrame(() => {
        if (cancelled) return
        requestAnimationFrame(() => {
          if (cancelled) return
          onSceneReady?.()
          elapsed = 0
          lastNow = performance.now()
          armSmoothRef.current.initialized = false
          rafRef.current = requestAnimationFrame(tick)
        })
      })
    })

    return () => {
      cancelled = true
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [applySettledFrame, cards, hasHighRarity, onSceneReady, playSound, triggerSettleAudio])

  const handleSkipToReveal = useCallback(() => {
    if (actRef.current === "settled") return
    onSceneReady?.()
    skippedRef.current = true
    setSkipped(true)
    actRef.current = "settled"
    setAct("settled")
    setRadianceBurst(true)
    setFlippedSlots(Array.from({ length: 10 }, () => true))
    triggerSettleAudio()
    applySettledFrame(0)
  }, [applySettledFrame, onSceneReady, triggerSettleAudio])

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
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: `${12 + ((i * 23) % 76)}%`,
        top: `${14 + ((i * 29) % 70)}%`,
        size: 2.2 + (i % 3) * 1.2,
        dx: `${((i % 5) - 2) * 14}px`,
        dy: `${-46 - (i % 4) * 18}px`,
        delay: `${(i % 7) * 0.42}s`,
        dur: `${3.4 + (i % 4) * 0.65}s`,
      })),
    [],
  )

  const isSettled = act === "settled"

  return (
    <div
      aria-modal="true"
      aria-label="Chiêu mộ x10 anh hùng tại Quán Lữ Hành"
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
        <div ref={stageFrameRef} className="tavern-stage-frame">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_60%_30%,#382718_0%,#151b1e_58%,#080b0e_100%)]"
          />

          {/* LAYER 1: 60FPS VIDEO WALK-IN + HEAD-TILT (wrapped in handheld POV bob/shake container) */}
          <div
            ref={walkPovWrapRef}
            className="absolute inset-0 will-change-transform pointer-events-none"
            style={{
              opacity: skipped ? 0 : 1,
              transformOrigin: "50% 56%",
              transform: "scale3d(1.065, 1.065, 1)",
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

            {/* Fallback still-image corridor & tilt */}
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



          {/* LAYER 1C: DYNAMIC HANGING LANTERN FLICKER & COOL SKYLIGHT WASH */}
          {!sceneErr && !skipped && (
            <div
              ref={walkLanternPulseRef}
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0.5,
                mixBlendMode: "screen",
                background:
                  "radial-gradient(circle at 72% 18%, rgba(255,192,98,0.22) 0%, rgba(220,128,36,0.08) 38%, transparent 66%), radial-gradient(circle at 14% 26%, rgba(124,202,218,0.12) 0%, transparent 48%)",
              }}
            />
          )}

          {/* LAYER 1D: FIRST-PERSON FOOTSTEP EDGE VIGNETTE */}
          {!sceneErr && !skipped && (
            <div
              ref={walkEdgeVignetteRef}
              aria-hidden
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0.46,
                background:
                  "radial-gradient(ellipse at 50% 48%, transparent 48%, rgba(6,8,10,0.42) 78%, rgba(3,4,6,0.78) 100%)",
              }}
            />
          )}

          {/* LAYER 2: OAK TABLE + ATMOSPHERIC LANTERN + TEAL SMOKE (NO arms here so arms never clip behind cards!) */}
          {!sceneErr && (
            <div
              ref={tableLayerRef}
              className="absolute inset-0 will-change-transform pointer-events-none"
              style={{ opacity: skipped ? 1 : 0, transformOrigin: "50% 50%" }}
            >
              <img
                src={tableEmptyImg.src}
                alt="Mặt bàn gỗ quán rượu"
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />

              {/* Flickering Hanging Lantern Warmth */}
              <div
                aria-hidden
                className="cath-anim absolute right-[10%] top-[-6%] w-[46%] h-[58%] rounded-full pointer-events-none"
                style={{
                  mixBlendMode: "screen",
                  background:
                    "radial-gradient(circle, rgba(255,198,108,0.28) 0%, rgba(226,138,38,0.10) 48%, transparent 74%)",
                  animation: skipped ? undefined : "kf-tavern-lantern 2.6s ease-in-out infinite",
                }}
              />

              {/* Drifting Cool Teal Bar Smoke */}
              <div
                aria-hidden
                className="cath-anim absolute left-[-4%] top-[2%] w-[42%] h-[36%] rounded-full pointer-events-none blur-2xl"
                style={{
                  background:
                    "radial-gradient(ellipse at center, rgba(122,188,196,0.20) 0%, rgba(76,128,138,0.08) 52%, transparent 78%)",
                  animation: skipped ? undefined : "kf-tavern-smoke 8s ease-in-out infinite",
                }}
              />
            </div>
          )}

          {/* Tilt Motion Veil */}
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
              opacity: skipped ? 0.76 : 0,
              background: radianceBurst
                ? `radial-gradient(circle at 50% 50%, ${bestHex}16 0%, rgba(10,13,17,0.64) 52%, rgba(5,7,10,0.92) 100%)`
                : "radial-gradient(circle at 60% 35%, rgba(255,196,108,0.06) 0%, rgba(10,14,18,0.42) 58%, rgba(5,7,10,0.82) 100%)",
            }}
          />

          {/* Painterly Tavern Dust Motes Floating in Lantern Light */}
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
                    background: radianceBurst
                      ? `radial-gradient(circle, #fff8e4 0%, ${bestHex}aa 52%, transparent 80%)`
                      : m.id % 3 === 0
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
        </div>

        {/* CENTER 2x5 SNAKE-SPREAD TABLE BOARD -> UPRIGHT SHOWCASE FORMATION */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {/* Atmospheric Lantern + Rarity Bloom Behind Formation */}
          <div
            ref={rarityHaloRef}
            aria-hidden
            className="absolute rounded-full will-change-transform"
            style={{
              width: "clamp(380px, 76vmin, 820px)",
              height: "clamp(380px, 76vmin, 820px)",
              opacity: skipped ? (hasHighRarity ? 0.78 : 0.52) : 0,
              background: radianceBurst
                ? `radial-gradient(circle, rgba(255,244,218,0.46) 0%, ${bestHex}46 32%, ${bestHex}16 58%, transparent 76%)`
                : "radial-gradient(circle, rgba(242,202,136,0.32) 0%, rgba(154,116,58,0.12) 48%, transparent 74%)",
            }}
          />

          {/* Warm Energy Swirl (Pre-flip anticipation) */}
          {!skipped && (
            <div
              ref={swirlWrapRef}
              aria-hidden
              className="cath-radial-mask-wide absolute flex items-center justify-center pointer-events-none will-change-transform"
              style={{
                width: "clamp(360px, 68vmin, 720px)",
                height: "clamp(360px, 68vmin, 720px)",
                mixBlendMode: "screen",
                opacity: 0,
                filter: "sepia(0.65) saturate(1.5) hue-rotate(-14deg)",
              }}
            >
              <img
                ref={swirlImgRef}
                src={energySwirlImg.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain will-change-transform"
              />
            </div>
          )}

          {/* Hairline Golden Climax Shockwave Ring */}
          {!skipped && (
            <div
              ref={impactShockRef}
              aria-hidden
              className="absolute rounded-full pointer-events-none z-15 will-change-transform"
              style={{
                width: "clamp(240px, 44vmin, 440px)",
                height: "clamp(240px, 44vmin, 440px)",
                border: `1.5px solid ${hasHighRarity ? bestHex : "#fde68a"}`,
                boxShadow: `0 0 26px ${bestHex}aa, inset 0 0 18px rgba(251, 191, 36, 0.45)`,
                mixBlendMode: "screen",
                opacity: 0,
              }}
            />
          )}

          {/* Grand Warm Climax Burst */}
          {!skipped && (
            <div
              ref={climaxBurstRef}
              aria-hidden
              className="cath-radial-mask-wide absolute flex items-center justify-center pointer-events-none z-30 will-change-transform"
              style={{
                width: "clamp(420px, 84vmin, 880px)",
                height: "clamp(420px, 84vmin, 880px)",
                mixBlendMode: "screen",
                opacity: 0,
                filter: "sepia(0.55) saturate(1.45) hue-rotate(-12deg)",
              }}
            >
              <img
                src={crystalBurstImg.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {/* Shared 3D Tilted Board */}
          <div
            ref={boardTiltRef}
            className="relative z-20 px-2 sm:px-4 will-change-transform"
            style={{
              transform: skipped
                ? "perspective(1200px) rotateX(0deg) translate3d(0, -1.5%, 0) scale3d(1, 1, 1)"
                : "perspective(1200px) rotateX(42deg) translate3d(0, 7.5%, 0) scale3d(0.90, 0.90, 1)",
              transformStyle: "preserve-3d",
            }}
          >
            {/* Golden Wood-Friction Spread Ribbons */}
            {!skipped && (
              <>
                <div
                  ref={spreadTrailTopRef}
                  aria-hidden
                  className="pointer-events-none absolute left-[8%] right-[8%] top-[24%] -translate-y-1/2 h-[3px] rounded-full z-10 will-change-transform"
                  style={{
                    opacity: 0,
                    transformOrigin: "0% 50%",
                    mixBlendMode: "screen",
                    background:
                      "linear-gradient(90deg, rgba(226,184,108,0.12) 0%, rgba(251,191,36,0.78) 65%, #fff9e6 100%)",
                    boxShadow: "0 0 18px 4px rgba(251,191,36,0.45)",
                  }}
                />
                <div
                  ref={spreadTrailDropRef}
                  aria-hidden
                  className="pointer-events-none absolute right-[9%] top-[24%] bottom-[24%] w-[3px] rounded-full z-10 will-change-transform"
                  style={{
                    opacity: 0,
                    transformOrigin: "50% 0%",
                    mixBlendMode: "screen",
                    background:
                      "linear-gradient(180deg, rgba(251,191,36,0.22) 0%, rgba(251,191,36,0.82) 70%, #fff9e6 100%)",
                    boxShadow: "0 0 18px 4px rgba(251,191,36,0.45)",
                  }}
                />
                <div
                  ref={spreadTrailBotRef}
                  aria-hidden
                  className="pointer-events-none absolute left-[8%] right-[8%] top-[76%] -translate-y-1/2 h-[3px] rounded-full z-10 will-change-transform"
                  style={{
                    opacity: 0,
                    transformOrigin: "100% 50%",
                    mixBlendMode: "screen",
                    background:
                      "linear-gradient(270deg, rgba(226,184,108,0.12) 0%, rgba(251,191,36,0.78) 65%, #fff9e6 100%)",
                    boxShadow: "0 0 18px 4px rgba(251,191,36,0.45)",
                  }}
                />
              </>
            )}

            {/* Grounded Dust Puffs when Deck Slaps Onto Slot 0 */}
            {!skipped && (
              <div
                aria-hidden
                className="pointer-events-none absolute left-[10%] top-[24%] -translate-x-1/2 -translate-y-1/2 z-15"
              >
                {DUST_SKID_SPECS.map((spec, idx) => (
                  <div
                    key={spec.id}
                    ref={(el) => {
                      dustSkidRefs.current[idx] = el
                    }}
                    className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[5px] will-change-transform"
                    style={{
                      width: `${spec.size * 3.0}px`,
                      height: `${spec.size * 1.3}px`,
                      opacity: 0,
                      background:
                        "radial-gradient(ellipse at center, rgba(226,188,128,0.56) 0%, rgba(164,126,76,0.18) 54%, transparent 82%)",
                    }}
                  />
                ))}
              </div>
            )}

            {/* Traveling Snake-Order Flip Light Streaks */}
            {!skipped && (
              <>
                <div
                  ref={flipStreakTopRef}
                  aria-hidden
                  className="pointer-events-none absolute left-0 right-0 top-[24%] -translate-y-1/2 h-[3px] z-35 will-change-transform rounded-full"
                  style={{
                    opacity: 0,
                    mixBlendMode: "screen",
                    background:
                      "linear-gradient(90deg, transparent 0%, rgba(251,191,36,0.45) 20%, #fffbeb 50%, rgba(242,197,103,0.75) 80%, transparent 100%)",
                    boxShadow: "0 0 24px 6px rgba(251,191,36,0.55), 0 0 38px rgba(255,244,210,0.5)",
                  }}
                />
                <div
                  ref={flipStreakDropRef}
                  aria-hidden
                  className="pointer-events-none absolute right-[9%] top-[24%] bottom-[24%] w-[4px] z-35 will-change-transform rounded-full"
                  style={{
                    opacity: 0,
                    mixBlendMode: "screen",
                    background:
                      "linear-gradient(180deg, transparent 0%, rgba(251,191,36,0.65) 30%, #fffbeb 55%, rgba(251,191,36,0.65) 80%, transparent 100%)",
                    boxShadow: `0 0 24px 6px ${bestHex}88`,
                  }}
                />
                <div
                  ref={flipStreakBotRef}
                  aria-hidden
                  className="pointer-events-none absolute left-0 right-0 top-[76%] -translate-y-1/2 h-[3px] z-35 will-change-transform rounded-full"
                  style={{
                    opacity: 0,
                    mixBlendMode: "screen",
                    background: `linear-gradient(270deg, transparent 0%, ${bestHex}88 20%, #fffbeb 50%, rgba(251,191,36,0.75) 80%, transparent 100%)`,
                    boxShadow: `0 0 24px 6px ${bestHex}77, 0 0 38px rgba(255,250,230,0.48)`,
                  }}
                />
              </>
            )}

            {/* Traveling Physical 10-Card Stacked Deck Carrier */}
            {!skipped && (
              <div
                ref={deckCarrierRef}
                aria-hidden
                className="pointer-events-none absolute tavern10-card-size z-30 will-change-transform"
                style={{
                  left: "10%",
                  top: "24%",
                  opacity: 0,
                  transformStyle: "preserve-3d",
                }}
              >
                <div
                  ref={deckShadowRef}
                  className="tavern-oct-glass absolute inset-0 pointer-events-none"
                  style={{
                    opacity: 0,
                    background: "rgba(4, 5, 8, 0.86)",
                    filter: "blur(8px)",
                  }}
                />
                {Array.from({ length: 10 }, (_, layerIdx) => (
                  <div
                    key={layerIdx}
                    ref={(el) => {
                      deckLayerRefs.current[layerIdx] = el
                    }}
                    className="absolute inset-0"
                    style={{
                      transform: `translate3d(${(layerIdx * -0.9).toFixed(1)}px, ${(layerIdx * -1.4).toFixed(1)}px, ${(layerIdx * 1.9).toFixed(1)}px)`,
                      filter: layerIdx < 9 ? "brightness(0.80)" : "brightness(1.0)",
                    }}
                  >
                    {!backErr ? (
                      <img
                        src={cardBackImg.src}
                        alt=""
                        draggable={false}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-fill"
                      />
                    ) : (
                      <div className="tavern-oct-glass w-full h-full border border-[#c7a96f]/65 bg-[#1a2528]" />
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* 2x5 Chamfered Mẫu H Cards Grid */}
            <div className="relative z-20 tavern10-grid">
              {cards.map((card, i) => {
                const rHex = RARITY_HEX[card.rarity] ?? "#fbbf24"
                const isDramatic = DRAMATIC_RARITIES.has(card.rarity)
                const isHigh = HIGH_RARITIES.has(card.rarity)
                const diamonds = getDiamondCount(card.rarity)
                const isFlipped = skipped || flippedSlots[i]

                return (
                  <div
                    key={`${card.id}-${i}`}
                    ref={(el) => {
                      cardMotionRefs.current[i] = el
                    }}
                    className="relative tavern10-card-size cath-card-perspective will-change-transform"
                    style={{ opacity: skipped ? 1 : 0 }}
                  >
                    {/* Ground Wood Contact Shadow */}
                    {!skipped && (
                      <div
                        ref={(el) => {
                          cardShadowRefs.current[i] = el
                        }}
                        aria-hidden
                        className="tavern-oct-glass absolute inset-0 pointer-events-none"
                        style={{
                          opacity: 0,
                          background: "rgba(3, 4, 6, 0.82)",
                          filter: "blur(6px)",
                          transform: "translate3d(-3px, 6px, 0) scale3d(0.98, 0.98, 1)",
                        }}
                      />
                    )}

                    {/* Per-Card Warmly Tinted Star-Flare Burst Image on Flip */}
                    {!skipped && (
                      <div
                        ref={(el) => {
                          cardBurstRefs.current[i] = el
                        }}
                        aria-hidden
                        className="cath-radial-mask-wide absolute -inset-[45%] flex items-center justify-center pointer-events-none z-30 will-change-transform"
                        style={{
                          mixBlendMode: "screen",
                          opacity: 0,
                          filter: isHigh ? undefined : "sepia(0.55) saturate(1.4) hue-rotate(-14deg)",
                        }}
                      >
                        <img
                          src={crystalBurstImg.src}
                          alt=""
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}

                    {/* Per-Card Radial Flash */}
                    {!skipped && (
                      <div
                        ref={(el) => {
                          cardFlashRefs.current[i] = el
                        }}
                        aria-hidden
                        className="absolute -inset-6 rounded-full pointer-events-none z-30"
                        style={{
                          mixBlendMode: "screen",
                          opacity: 0,
                          background: `radial-gradient(circle at center, rgba(255,254,248,0.96) 0%, ${rHex}bb 34%, transparent 68%)`,
                        }}
                      />
                    )}

                    {/* Micro Gold Spark Burst Particles (pure CSS spans, zero SVG/Canvas) */}
                    {!skipped && isFlipped && isDramatic && (
                      <div aria-hidden className="absolute inset-0 pointer-events-none z-30">
                        {[0, 1, 2, 3, 4, 5].map((sp) => {
                          const angle = (sp / 6) * Math.PI * 2 + i * 0.4
                          const dist = isHigh ? 54 : 40
                          return (
                            <span
                              key={sp}
                              className="cath-anim absolute left-1/2 top-1/2 size-1.5 rotate-45"
                              style={
                                {
                                  background: sp % 2 === 0 ? "#fff8dc" : rHex,
                                  boxShadow: `0 0 8px ${rHex}`,
                                  "--sp-dx": `${Math.round(Math.cos(angle) * dist)}px`,
                                  "--sp-dy": `${Math.round(Math.sin(angle) * dist)}px`,
                                  animation: `kf-tavern10-spark ${0.55 + (sp % 3) * 0.12}s ease-out ${(sp % 2) * 0.04}s forwards`,
                                } as React.CSSProperties
                              }
                            />
                          )
                        })}
                      </div>
                    )}

                    {/* 3D Flip Container */}
                    <div
                      ref={(el) => {
                        cardFlipRefs.current[i] = el
                      }}
                      className="relative w-full h-full cath-card-3d"
                      style={{
                        transform: skipped ? "rotateY(180deg)" : "rotateY(0deg)",
                      }}
                    >
                      {/* Satin Antique Brass 3D Bevel Edge Spine */}
                      {!skipped && (
                        <div
                          ref={(el) => {
                            cardEdgeRefs.current[i] = el
                          }}
                          aria-hidden
                          className="pointer-events-none absolute top-[5%] bottom-[5%] left-1/2 w-[7px] rounded-full"
                          style={{
                            opacity: 0,
                            transform: "translate3d(-50%, 0, 0) rotateY(90deg)",
                            background:
                              "linear-gradient(180deg, #6e5a39 0%, #e9d29c 36%, #b2935c 50%, #f5e6bf 70%, #5a4a2f 100%)",
                            boxShadow: "0 0 12px rgba(235, 202, 134, 0.75)",
                          }}
                        />
                      )}

                      {/* BACK FACE */}
                      <div
                        className="cath-card-face"
                        style={{
                          filter: "drop-shadow(0 12px 24px rgba(0,0,0,0.82))",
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
                            <Sparkles className="size-5 text-[#d8ba80]" />
                          </div>
                        )}
                      </div>

                      {/* FRONT FACE */}
                      <div
                        className="cath-card-face cath-card-face--front"
                        style={{
                          filter: isHigh
                            ? `drop-shadow(0 14px 28px rgba(0,0,0,0.88)) drop-shadow(0 0 22px ${rHex}66)`
                            : isDramatic
                            ? `drop-shadow(0 12px 24px rgba(0,0,0,0.85)) drop-shadow(0 0 14px ${rHex}44)`
                            : "drop-shadow(0 10px 20px rgba(0,0,0,0.82))",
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

                        {/* Smoked Glass Inner Atmospheric Tint & Specular Sweep */}
                        <div
                          aria-hidden
                          className="tavern-oct-glass absolute inset-[11%_13.5%] pointer-events-none overflow-hidden"
                        >
                          <div
                            className="absolute inset-0"
                            style={{
                              opacity: isHigh ? 0.56 : isDramatic ? 0.44 : 0.32,
                              background: `radial-gradient(circle at 50% 44%, ${rHex}4f 0%, transparent 68%)`,
                              animation:
                                isHigh && isFlipped && !skipped
                                  ? "kf-tavern10-rare-pulse 2.4s ease-in-out infinite"
                                  : undefined,
                            }}
                          />
                          {!skipped && isFlipped && (
                            <div
                              className="cath-anim absolute inset-y-0 w-1/2"
                              style={{
                                background:
                                  "linear-gradient(108deg, transparent 10%, rgba(255,246,220,0.46) 50%, transparent 90%)",
                                animation: "kf-cath-sheen 0.85s ease-out 0.03s forwards",
                              }}
                            />
                          )}
                        </div>

                        {/* Hero Showcase Inside Mẫu H Smoked Glass */}
                        <div className="relative z-10 w-full h-full flex flex-col items-center justify-between px-[16%] pt-[14.5%] pb-[13.5%] text-center">
                          {/* Minimalist Diamond Tier Indicator */}
                          <div
                            className="w-full flex items-center justify-center gap-1"
                            aria-label={`Độ hiếm ${RARITY_LABEL[card.rarity]}`}
                          >
                            <span
                              aria-hidden
                              className="h-px flex-1 max-w-[12px]"
                              style={{
                                background: `linear-gradient(90deg, transparent, ${rHex}88)`,
                              }}
                            />
                            <div className="flex items-center justify-center gap-0.5">
                              {Array.from({ length: diamonds }, (_, dIdx) => (
                                <span
                                  key={dIdx}
                                  className="block size-[3.5px] sm:size-[4.5px] rotate-45"
                                  style={{
                                    background: dIdx === Math.floor(diamonds / 2) ? "#f9f1df" : rHex,
                                    boxShadow: `0 0 6px ${rHex}`,
                                  }}
                                />
                              ))}
                            </div>
                            <span
                              aria-hidden
                              className="h-px flex-1 max-w-[12px]"
                              style={{
                                background: `linear-gradient(90deg, ${rHex}88, transparent)`,
                              }}
                            />
                          </div>

                          {/* Arcane Octagonal Hero Avatar Window */}
                          <div className="relative w-[84%] aspect-square flex items-center justify-center">
                            <div
                              aria-hidden
                              className="tavern-oct-portrait absolute -inset-[3px] pointer-events-none opacity-50"
                              style={{
                                border: `1px solid ${rHex}55`,
                              }}
                            />
                            <div
                              className="tavern-oct-portrait relative w-full h-full p-[1.5px]"
                              style={{
                                background: `linear-gradient(145deg, rgba(235,205,145,0.92) 0%, ${rHex} 56%, rgba(114,94,58,0.88) 100%)`,
                                boxShadow: isHigh ? `0 0 18px ${rHex}66` : `0 0 12px ${rHex}44`,
                              }}
                            >
                              <div className="tavern-oct-portrait w-full h-full overflow-hidden bg-[#12191c] flex items-center justify-center">
                                {card.avatarSrc && !avatarErrs[i] ? (
                                  <img
                                    src={card.avatarSrc}
                                    alt={card.name}
                                    draggable={false}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setAvatarErrs((prev) => ({ ...prev, [i]: true }))
                                    }
                                    className={getHeroAvatarImgClass(card.id)}
                                  />
                                ) : (
                                  <span className="font-fantasy text-base sm:text-xl font-black text-[#efe3c8]">
                                    {card.name.slice(0, 1)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Compact Typography Lockup */}
                          <div className="w-full flex flex-col items-center gap-[1px] sm:gap-0.5">
                            <p
                              className={cn(
                                "font-sans text-[6.5px] sm:text-[8px] font-semibold tracking-[0.14em] uppercase leading-none",
                                RARITY_TEXT_CLASS[card.rarity],
                              )}
                            >
                              {RARITY_LABEL[card.rarity]}
                            </p>
                            <h2 className="font-fantasy text-[8.5px] sm:text-[10.5px] font-bold tracking-[0.01em] text-[#f7f0e2] leading-[1.15] line-clamp-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
                              {card.name}
                            </h2>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* OVERLAY DEALER ARMS (STRICTLY ON TOP OF DECK & CARDS, z-35!)      */}
        {/* Includes seamless extended coat sleeves so arms NEVER look cut!   */}
        {/* ================================================================= */}
        {!skipped && (
          <div
            ref={armsOverlayRef}
            aria-hidden
            className="absolute inset-0 pointer-events-none z-35 overflow-hidden"
            style={{ opacity: 0 }}
          >
            {/* Dealer's RIGHT Arm (Screen-LEFT, w/ Brass Ring — Slides the Deck!) */}
            <div
              ref={armLeftRef}
              className="absolute left-0 top-0 will-change-transform"
              style={{
                width: "clamp(190px, 24vw, 370px)",
                aspectRatio: "500 / 430",
                transformOrigin: "80% 84%",
              }}
            >
              {/* Seamless Extended Dark-Teal Coat Sleeve reaching far past viewport top */}
              <div
                aria-hidden
                className="pointer-events-none absolute"
                style={{
                  left: "-12%",
                  bottom: "86%",
                  width: "56%",
                  height: "240%",
                  transformOrigin: "50% 100%",
                  transform: "rotate(-16deg)",
                  borderRadius: "42% 46% 18% 24%",
                  background:
                    "linear-gradient(95deg, #0b1416 0%, #152527 28%, #213739 58%, #16282a 82%, #0a1214 100%)",
                  boxShadow: "0 20px 36px rgba(0,0,0,0.68), inset -8px 0 18px rgba(255,212,140,0.08)",
                }}
              />
              {/* Soft Wood Contact Shadow */}
              <div
                ref={armLeftShadowRef}
                className="absolute inset-0 pointer-events-none"
                style={{ opacity: 0.36 }}
              >
                <img
                  src={dealerArmLeftImg.src}
                  alt=""
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                  style={{ filter: "brightness(0) blur(12px)" }}
                />
              </div>
              <img
                src={dealerArmLeftImg.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="relative w-full h-full object-contain"
              />
            </div>

            {/* Dealer's LEFT Arm (Screen-RIGHT — Poised Counter-Balance) */}
            <div
              ref={armRightRef}
              className="absolute left-0 top-0 will-change-transform"
              style={{
                width: "clamp(175px, 21vw, 330px)",
                aspectRatio: "506 / 512",
                transformOrigin: "20% 84%",
              }}
            >
              {/* Seamless Extended Dark-Teal Coat Sleeve reaching far past viewport top */}
              <div
                aria-hidden
                className="pointer-events-none absolute"
                style={{
                  right: "-8%",
                  bottom: "88%",
                  width: "52%",
                  height: "240%",
                  transformOrigin: "50% 100%",
                  transform: "rotate(14deg)",
                  borderRadius: "46% 42% 24% 18%",
                  background:
                    "linear-gradient(265deg, #0b1416 0%, #16282a 24%, #263b3c 55%, #1c2e30 80%, #0d1618 100%)",
                  boxShadow: "0 20px 36px rgba(0,0,0,0.68), inset 8px 0 18px rgba(255,198,118,0.14)",
                }}
              />
              <div
                ref={armRightShadowRef}
                className="absolute inset-0 pointer-events-none"
                style={{ opacity: 0.28 }}
              >
                <img
                  src={dealerArmRightImg.src}
                  alt=""
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                  style={{ filter: "brightness(0) blur(12px)" }}
                />
              </div>
              <img
                src={dealerArmRightImg.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="relative w-full h-full object-contain"
              />
            </div>
          </div>
        )}
      </div>

      {/* Smooth Cinematic Entry Curtain */}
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

      {/* Settled Minimalist Luxury Summary & Continue CTA */}
      {isSettled && (
        <div
          className="cath-anim fixed inset-x-0 bottom-4 sm:bottom-6 [@media(max-height:500px)]:bottom-2.5 z-40 flex flex-col items-center gap-2 pointer-events-none px-4"
          style={{
            animation: skipped ? undefined : "kf-cath-cta-in 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          }}
        >
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border border-[#e3cfa2]/25 bg-[#0e1417]/82 backdrop-blur-md px-3.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
            {raritySummary.map((entry, idx) => (
              <span key={entry.rarity} className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                {idx > 0 && <span aria-hidden className="text-[#e3cfa2]/30 mr-1.5">•</span>}
                <span
                  className="size-1.5 rotate-45 inline-block"
                  style={{ background: RARITY_HEX[entry.rarity] }}
                />
                <span className={cn("font-semibold", RARITY_TEXT_CLASS[entry.rarity])}>
                  {entry.count}× {RARITY_LABEL[entry.rarity]}
                </span>
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#ebd3a0]/70 bg-gradient-to-b from-[#f4e7c8] to-[#cca762] px-7 py-2.5 [@media(max-height:500px)]:py-1.5 text-sm font-semibold tracking-wide text-[#13181a] shadow-[0_12px_32px_rgba(0,0,0,0.72)] hover:brightness-105 active:scale-95 transition-transform cursor-pointer min-h-[44px] [@media(max-height:500px)]:min-h-[36px] whitespace-nowrap shrink-0"
          >
            <span>Tiếp Tục</span>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
