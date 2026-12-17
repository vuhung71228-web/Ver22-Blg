"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Rarity } from "@/lib/game/types"
import { RARITY_LABEL, RARITY_ORDER, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound } from "@/hooks/use-sound"
import { cn } from "@/lib/utils"
import { ChevronRight, FastForward, Sparkles } from "lucide-react"
import {
  preloadGemCathedralAssets,
  type GemSingleHeroResult,
} from "@/components/game/gem-single-summon-cutscene"

import entranceSanctuaryImg from "@/src/assets/images/summon_v3_entrance.webp"
import wideSanctuaryImg from "@/src/assets/images/summon_v3_wide.webp"
import midNaveImg from "@/src/assets/images/summon_v3_mid.webp"
import stainedGlassCloseupImg from "@/src/assets/images/summon_v3_closeup.webp"
import archOuterImg from "@/src/assets/images/summon_v3_arch_outer.webp"
import archInnerImg from "@/src/assets/images/summon_v3_arch_inner.webp"
import flightWispsImg from "@/src/assets/images/summon_v3_wisps.webp"

import cardBackImg from "@/src/assets/images/summon_v5_card_back.webp"
import cardFrontImg from "@/src/assets/images/summon_v5_card_front.webp"
import portalSealImg from "@/src/assets/images/summon_v5_seal.webp"
import energySwirlImg from "@/src/assets/images/summon_v5_swirl.webp"
import crystalBurstImg from "@/src/assets/images/summon_v5_burst.webp"

type CutsceneAct =
  | "entrance"
  | "flight"
  | "arrival"
  | "deck"
  | "deal"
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

function getBestRarity(results: GemSingleHeroResult[]): Rarity {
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

// ─── Smooth analytic interpolation & spring curves (60/120fps) ─────────────────
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth5 = (t: number) => {
  const x = clamp01(t)
  return x * x * x * (x * (x * 6 - 15) + 10)
}
const smooth3 = (t: number) => {
  const x = clamp01(t)
  return x * x * (3 - 2 * x)
}
const easeOutCubic = (t: number) => {
  const x = 1 - clamp01(t)
  return 1 - x * x * x
}
const easeOutExpo = (t: number) => {
  const x = clamp01(t)
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)
}
const easeOutBack = (t: number, overshoot = 1.65) => {
  const x = clamp01(t) - 1
  return 1 + (overshoot + 1) * x * x * x + overshoot * x * x
}
const invLerp = (a: number, b: number, v: number) => clamp01((v - a) / (b - a))

// ─── 10-Card Dealing & Domino Choreography Constants ──────────────────────────
// Grid layout: 2 rows x 5 columns
// Top Row:    [0] [1] [2] [3] [4]
// Bottom Row: [5] [6] [7] [8] [9]
// Domino Flip Order: Right -> Left, Top Row then Bottom Row
const DOMINO_ORDER = [4, 3, 2, 1, 0, 9, 8, 7, 6, 5] as const
const DECK_OFFSET_PCT = Array.from({ length: 10 }, (_, i) => {
  const col = i % 5
  const row = Math.floor(i / 5)
  return {
    dx: (2 - col) * 112,
    dy: (0.5 - row) * 108,
    col,
    row,
  }
})

// ─── Cinematic Timeline Milestones (seconds) ──────────────────────────────────
const T_MID_START = 2.85
const T_CLOSEUP_START = 3.95

// Act 4: Portal Rift + Physical 10-Card Stack Materialization
const T_SEAL_OPEN = 4.88
const T_DECK_LAUNCH = 5.20

// Act 5: Rapid Sequential Dealing (one-by-one from the stack)
const T_DEAL_START = 5.82
const DEAL_STAGGER = 0.054
const DEAL_DURATION = 0.34
// Last card (idx 9) starts at 6.306s, lands at 6.646s

// Act 6: Brief Formation Charge + Right-to-Left Domino Flip Wave
const T_GRID_CHARGE = 6.68
const T_DOMINO_START = 6.96
const DOMINO_STAGGER = 0.125
const FLIP_DURATION = 0.44
// Domino step 9 (slot 5) starts at 8.085s, hits 90-deg burst at 8.26s, settles 8.525s

const T_SETTLED = 8.76

export function GemTenCathedralReveal({
  results,
  onClose,
}: {
  results: GemSingleHeroResult[]
  onClose: () => void
}) {
  const { playSound } = useSound()
  const cards = useMemo(() => results.slice(0, 10), [results])
  const bestRarity = useMemo(() => getBestRarity(cards), [cards])
  const bestHex = RARITY_HEX[bestRarity] ?? "#fbbf24"
  const hasHighRarity = HIGH_RARITIES.has(bestRarity)

  const [act, setAct] = useState<CutsceneAct>("entrance")
  const [radianceBurst, setRadianceBurst] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [flippedSlots, setFlippedSlots] = useState<boolean[]>(() =>
    Array.from({ length: 10 }, () => false),
  )

  const [wideErr, setWideErr] = useState(false)
  const [closeupErr, setCloseupErr] = useState(false)
  const [backErr, setBackErr] = useState(false)
  const [frontErr, setFrontErr] = useState(false)
  const [avatarErrs, setAvatarErrs] = useState<Record<number, boolean>>({})

  // Stage & Cathedral Flight Refs
  const stageShakeRef = useRef<HTMLDivElement>(null)
  const entranceRef = useRef<HTMLImageElement>(null)
  const wideRef = useRef<HTMLImageElement>(null)
  const midRef = useRef<HTMLImageElement>(null)
  const closeupRef = useRef<HTMLImageElement>(null)
  const archOuterRef = useRef<HTMLImageElement>(null)
  const archInnerRef = useRef<HTMLImageElement>(null)
  const wispsRef = useRef<HTMLImageElement>(null)
  const blurVeilRef = useRef<HTMLDivElement>(null)

  // Portal & Atmosphere Refs
  const haloRef = useRef<HTMLDivElement>(null)
  const sealWrapRef = useRef<HTMLDivElement>(null)
  const sealImgRef = useRef<HTMLImageElement>(null)
  const outerRingWrapRef = useRef<HTMLDivElement>(null)
  const outerRingImgRef = useRef<HTMLImageElement>(null)
  const swirlWrapRef = useRef<HTMLDivElement>(null)
  const swirlImgRef = useRef<HTMLImageElement>(null)
  const riftRef = useRef<HTMLDivElement>(null)
  const impactShockRef = useRef<HTMLDivElement>(null)
  const climaxBurstRef = useRef<HTMLDivElement>(null)
  const rowStreakTopRef = useRef<HTMLDivElement>(null)
  const rowStreakBotRef = useRef<HTMLDivElement>(null)

  // Physical Central 10-Card Stack Refs
  const deckWrapRef = useRef<HTMLDivElement>(null)
  const deckLayerRefs = useRef<(HTMLDivElement | null)[]>([])

  // 10 Individual Card Refs
  const cardMotionRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardFlipRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardEdgeRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardFlashRefs = useRef<(HTMLDivElement | null)[]>([])
  const cardBurstRefs = useRef<(HTMLDivElement | null)[]>([])

  // Imperative Milestone & Audio Tracking Refs
  const rafRef = useRef<number | null>(null)
  const skippedRef = useRef(false)
  const actRef = useRef<CutsceneAct>("entrance")
  const sanctuaryAudioRef = useRef(false)
  const holyAudioRef = useRef(false)
  const dealAudioMaskRef = useRef<boolean[]>(Array.from({ length: 10 }, () => false))
  const dominoMidTriggeredRef = useRef<boolean[]>(Array.from({ length: 10 }, () => false))
  const rowTwoAudioRef = useRef(false)
  const dominoBurstAudioRef = useRef(false)
  const rareAudioRef = useRef(false)
  const lastShakeImpulseAtRef = useRef<number>(-10)
  const lastShakeStrengthRef = useRef<number>(0)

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

  const triggerSettleAudio = useCallback(() => {
    if (!dominoBurstAudioRef.current) {
      dominoBurstAudioRef.current = true
      playSound("gacha_burst")
    }
    if (hasHighRarity && !rareAudioRef.current) {
      rareAudioRef.current = true
      playSound("gacha_rare")
    }
  }, [hasHighRarity, playSound])

  // Settled 60/120fps harmonic levitation across all 10 cards
  const applySettledFrame = useCallback(
    (sinceSettled: number) => {
      const s = Math.max(0, sinceSettled)
      if (stageShakeRef.current) stageShakeRef.current.style.transform = "none"
      if (entranceRef.current) entranceRef.current.style.opacity = "0"
      if (wideRef.current) wideRef.current.style.opacity = "0"
      if (midRef.current) midRef.current.style.opacity = "0"
      if (archOuterRef.current) archOuterRef.current.style.opacity = "0"
      if (archInnerRef.current) archInnerRef.current.style.opacity = "0"
      if (wispsRef.current) wispsRef.current.style.opacity = "0"
      if (blurVeilRef.current) blurVeilRef.current.style.opacity = "0"
      if (riftRef.current) riftRef.current.style.opacity = "0"
      if (swirlWrapRef.current) swirlWrapRef.current.style.opacity = "0"
      if (impactShockRef.current) impactShockRef.current.style.opacity = "0"
      if (climaxBurstRef.current) climaxBurstRef.current.style.opacity = "0"
      if (rowStreakTopRef.current) rowStreakTopRef.current.style.opacity = "0"
      if (rowStreakBotRef.current) rowStreakBotRef.current.style.opacity = "0"
      if (deckWrapRef.current) deckWrapRef.current.style.opacity = "0"

      if (closeupRef.current) {
        const breathe = 1.02 + Math.sin(s * 0.45) * 0.014
        const swayX = Math.sin(s * 0.32) * 0.35
        closeupRef.current.style.opacity = "1"
        closeupRef.current.style.transform = `translate3d(${swayX.toFixed(3)}%, 0, 0) scale3d(${breathe.toFixed(4)}, ${breathe.toFixed(4)}, 1)`
      }

      if (haloRef.current) {
        const pulse = 1 + Math.sin(s * 1.9) * 0.04
        haloRef.current.style.opacity = "0.86"
        haloRef.current.style.transform = `scale3d(${pulse.toFixed(4)}, ${pulse.toFixed(4)}, 1)`
      }

      if (sealWrapRef.current && sealImgRef.current) {
        const sPulse = 1.04 + Math.sin(s * 1.25) * 0.02
        sealWrapRef.current.style.opacity = hasHighRarity ? "0.62" : "0.45"
        sealWrapRef.current.style.transform = `scale3d(${sPulse.toFixed(4)}, ${sPulse.toFixed(4)}, 1)`
        sealImgRef.current.style.transform = `rotate(${((s * 7) % 360).toFixed(2)}deg)`
      }

      if (outerRingWrapRef.current && outerRingImgRef.current) {
        outerRingWrapRef.current.style.opacity = hasHighRarity ? "0.30" : "0.20"
        outerRingWrapRef.current.style.transform = "scale3d(1.36, 1.36, 1)"
        outerRingImgRef.current.style.transform = `rotate(${((-s * 4.5) % 360).toFixed(2)}deg)`
      }

      const ramp = smooth3(invLerp(0, 0.55, s))
      for (let i = 0; i < cards.length; i++) {
        const motionEl = cardMotionRefs.current[i]
        const flipEl = cardFlipRefs.current[i]
        const edgeEl = cardEdgeRefs.current[i]
        const flashEl = cardFlashRefs.current[i]
        const burstEl = cardBurstRefs.current[i]

        const phase = i * 0.58
        if (motionEl) {
          const floatY = Math.sin(s * 1.65 + phase) * 4.2 * ramp
          const tiltZ = Math.sin(s * 1.05 + phase) * 0.55 * ramp
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(${tiltZ.toFixed(3)}deg)`
        }
        if (flipEl) {
          const idleYaw = 180 + Math.sin(s * 1.15 + phase) * 3.2 * ramp
          const idlePitch = Math.sin(s * 0.9 + phase) * 2.0 * ramp
          flipEl.style.transform = `rotateY(${idleYaw.toFixed(2)}deg) rotateX(${idlePitch.toFixed(2)}deg) scale3d(1, 1, 1)`
        }
        if (edgeEl) edgeEl.style.opacity = "0"
        if (flashEl) flashEl.style.opacity = "0"
        if (burstEl) burstEl.style.opacity = "0"
      }
    },
    [cards.length, hasHighRarity],
  )

  useEffect(() => {
    preloadGemCathedralAssets()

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
      return
    }

    const startTime = performance.now()

    const tick = (now: number) => {
      const t = (now - startTime) / 1000

      if (skippedRef.current) {
        applySettledFrame(t)
        rafRef.current = requestAnimationFrame(tick)
        return
      }

      // ─── Act Transitions & Audio Cues ───────────────────────────────────────
      if (t >= 0.14 && !sanctuaryAudioRef.current) {
        sanctuaryAudioRef.current = true
        playSound("ult_sanctuary")
      }
      if (t >= T_MID_START - 0.15 && actRef.current === "entrance") {
        actRef.current = "flight"
        setAct("flight")
      } else if (t >= T_CLOSEUP_START && actRef.current === "flight") {
        actRef.current = "arrival"
        setAct("arrival")
      } else if (t >= T_SEAL_OPEN && actRef.current === "arrival") {
        actRef.current = "deck"
        setAct("deck")
        if (!holyAudioRef.current) {
          holyAudioRef.current = true
          playSound("skill_holy")
        }
      } else if (t >= T_DEAL_START && actRef.current === "deck") {
        actRef.current = "deal"
        setAct("deal")
      } else if (t >= T_DOMINO_START && actRef.current === "deal") {
        actRef.current = "domino"
        setAct("domino")
        if (!dominoBurstAudioRef.current) {
          dominoBurstAudioRef.current = true
          playSound("gacha_burst")
        }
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

      // =========================================================================
      // PART 1: 2.5D CATHEDRAL POV FLIGHT (0.00s -> 4.90s, preserved intact)
      // =========================================================================
      const flightNorm = invLerp(0, 4.75, t)
      const flightEnvelope = Math.sin(flightNorm * Math.PI)
      const bankDeg =
        Math.sin(t * 1.48) * 1.55 * flightEnvelope -
        Math.sin(t * 0.72) * 0.65 * (1 - smooth5(invLerp(3.7, 4.9, t)))
      const swoopY =
        (1.3 - 2.6 * smooth3(invLerp(0.2, 3.6, t))) * (1 - smooth5(invLerp(3.6, 4.85, t)))

      if (entranceRef.current) {
        const fadeIn = 0.3 + 0.7 * smooth3(invLerp(0.0, 0.3, t))
        const fadeOut = 1 - smooth5(invLerp(1.55, 2.35, t))
        const p = invLerp(0.0, 2.45, t)
        const sc = lerp(1.0, 1.56, smooth3(p))
        const ty = swoopY * 0.7
        entranceRef.current.style.opacity = (fadeIn * fadeOut).toFixed(4)
        entranceRef.current.style.transform = `translate3d(0, ${ty.toFixed(3)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${bankDeg.toFixed(3)}deg)`
      }

      if (wideRef.current) {
        const fadeIn = smooth5(invLerp(1.45, 2.25, t))
        const fadeOut = 1 - smooth5(invLerp(2.75, 3.55, t))
        const p = invLerp(1.45, 3.6, t)
        const sc = lerp(1.02, 1.62, p)
        wideRef.current.style.opacity = (fadeIn * fadeOut).toFixed(4)
        wideRef.current.style.transform = `translate3d(0, ${(swoopY * 0.55).toFixed(3)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${(bankDeg * 0.92).toFixed(3)}deg)`
      }

      if (midRef.current) {
        const fadeIn = smooth5(invLerp(2.7, 3.45, t))
        const fadeOut = 1 - smooth5(invLerp(3.9, 4.72, t))
        const p = invLerp(2.7, 4.75, t)
        const sc = lerp(1.0, 1.48, easeOutCubic(p))
        midRef.current.style.opacity = (fadeIn * fadeOut).toFixed(4)
        midRef.current.style.transform = `translate3d(0, ${(swoopY * 0.4).toFixed(3)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${(bankDeg * 0.78).toFixed(3)}deg)`
      }

      if (closeupRef.current) {
        const fadeIn = smooth5(invLerp(3.85, 4.68, t))
        const settleP = invLerp(3.85, 5.2, t)
        const sc = lerp(0.91, 1.016, easeOutCubic(settleP)) + Math.max(0, t - 5.2) * 0.004
        const bankDamp = bankDeg * (1 - smooth5(invLerp(3.9, 4.9, t)))
        closeupRef.current.style.opacity = fadeIn.toFixed(4)
        closeupRef.current.style.transform = `scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${bankDamp.toFixed(3)}deg)`
      }

      if (archOuterRef.current) {
        const p = invLerp(0.0, 2.15, t)
        if (p <= 0 || p >= 1) {
          archOuterRef.current.style.opacity = "0"
        } else {
          const inOp = smooth3(invLerp(0.0, 0.35, t))
          const outOp = 1 - smooth5(invLerp(1.42, 2.1, t))
          const sc = 0.94 * Math.pow(3.65, Math.pow(p, 1.28))
          archOuterRef.current.style.opacity = (inOp * outOp * 0.96).toFixed(4)
          archOuterRef.current.style.transform = `translate3d(0, ${(swoopY * 1.15).toFixed(3)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${(bankDeg * 1.22).toFixed(3)}deg)`
        }
      }

      if (archInnerRef.current) {
        const p = invLerp(1.75, 4.25, t)
        if (p <= 0 || p >= 1) {
          archInnerRef.current.style.opacity = "0"
        } else {
          const inOp = smooth5(invLerp(1.75, 2.45, t))
          const outOp = 1 - smooth5(invLerp(3.45, 4.18, t))
          const sc = 0.72 * Math.pow(4.75, Math.pow(p, 1.24))
          archInnerRef.current.style.opacity = (inOp * outOp * 0.96).toFixed(4)
          archInnerRef.current.style.transform = `translate3d(0, ${(swoopY * 1.05).toFixed(3)}%, 0) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${(bankDeg * 1.15).toFixed(3)}deg)`
        }
      }

      const rushIntensity =
        Math.sin(invLerp(0.2, 4.5, t) * Math.PI) * (0.72 + 0.28 * Math.sin(t * 2.7))

      if (wispsRef.current) {
        const wOp = clamp01(rushIntensity * 0.82)
        const wScale = 0.94 + Math.sin(t * 1.9) * 0.08 + invLerp(0, 4.5, t) * 0.26
        const wRot = Math.sin(t * 0.9) * 4
        wispsRef.current.style.opacity = wOp.toFixed(4)
        wispsRef.current.style.transform = `scale3d(${wScale.toFixed(4)}, ${wScale.toFixed(4)}, 1) rotateZ(${wRot.toFixed(2)}deg)`
      }

      if (blurVeilRef.current) {
        const bOp = clamp01(rushIntensity * 0.62)
        const bScale = 1.04 + (t % 2.1) * 0.08
        blurVeilRef.current.style.opacity = bOp.toFixed(4)
        blurVeilRef.current.style.transform = `scale3d(${bScale.toFixed(4)}, ${bScale.toFixed(4)}, 1)`
      }

      // =========================================================================
      // PART 2: 10-CARD STACK LAUNCH + RAPID DEAL + RIGHT-TO-LEFT DOMINO FLIP
      // =========================================================================

      // Precision Astrolabe Seals
      if (sealWrapRef.current && sealImgRef.current) {
        if (t < T_SEAL_OPEN) {
          sealWrapRef.current.style.opacity = "0"
        } else {
          const openP = invLerp(T_SEAL_OPEN, T_SEAL_OPEN + 0.44, t)
          const openScale = lerp(0.18, 1.0, easeOutBack(openP, 1.25))
          const chargeCompress =
            t >= T_GRID_CHARGE && t < T_DOMINO_START
              ? 1 - 0.07 * smooth3(invLerp(T_GRID_CHARGE, T_DOMINO_START, t))
              : 1
          const expandOut =
            t >= T_DOMINO_START
              ? lerp(1.0, 1.12, smooth3(invLerp(T_DOMINO_START, T_SETTLED, t)))
              : 1
          const op =
            t < T_DOMINO_START
              ? easeOutCubic(openP) * 0.88
              : lerp(0.88, hasHighRarity ? 0.62 : 0.45, smooth3(invLerp(T_DOMINO_START, T_SETTLED, t)))
          sealWrapRef.current.style.opacity = op.toFixed(4)
          sealWrapRef.current.style.transform = `scale3d(${(openScale * chargeCompress * expandOut).toFixed(4)}, ${(openScale * chargeCompress * expandOut).toFixed(4)}, 1)`
          sealImgRef.current.style.transform = `rotate(${(((t - T_SEAL_OPEN) * 38) % 360).toFixed(2)}deg)`
        }
      }

      if (outerRingWrapRef.current && outerRingImgRef.current) {
        if (t < T_DOMINO_START) {
          outerRingWrapRef.current.style.opacity = "0"
        } else {
          const rp = invLerp(T_DOMINO_START, T_SETTLED, t)
          const rSc = lerp(0.86, 1.36, easeOutCubic(rp))
          const rOp = smooth3(rp) * (hasHighRarity ? 0.30 : 0.20)
          outerRingWrapRef.current.style.opacity = rOp.toFixed(4)
          outerRingWrapRef.current.style.transform = `scale3d(${rSc.toFixed(4)}, ${rSc.toFixed(4)}, 1)`
          outerRingImgRef.current.style.transform = `rotate(${((-t * 4.5) % 360).toFixed(2)}deg)`
        }
      }

      // Silk-Light Energy Ribbons (Portal Open + Domino Charge Release)
      if (swirlWrapRef.current && swirlImgRef.current) {
        let swOp = 0
        let swScale = 1
        let swRot = 0

        if (t >= T_SEAL_OPEN && t < T_DEAL_START + 0.15) {
          const p = invLerp(T_SEAL_OPEN, T_DEAL_START + 0.15, t)
          swOp = Math.sin(p * Math.PI) * 0.90
          swScale = lerp(1.58, 0.48, easeOutCubic(p))
          swRot = p * 210
        } else if (t >= T_GRID_CHARGE && t < T_DOMINO_START + 0.65) {
          const p = invLerp(T_GRID_CHARGE, T_DOMINO_START + 0.65, t)
          swOp = Math.sin(p * Math.PI) * 0.85
          swScale = lerp(0.82, 1.65, easeOutExpo(p))
          swRot = 210 + p * 260
        }
        swirlWrapRef.current.style.opacity = clamp01(swOp).toFixed(4)
        swirlWrapRef.current.style.transform = `scale3d(${swScale.toFixed(4)}, ${swScale.toFixed(4)}, 1)`
        swirlImgRef.current.style.transform = `rotate(${(swRot % 360).toFixed(2)}deg)`
      }

      // Razor Celestial Light Fissure Rift
      if (riftRef.current) {
        if (t < 4.96 || t > 5.74) {
          riftRef.current.style.opacity = "0"
        } else {
          const rp = invLerp(4.96, 5.74, t)
          const rOp = Math.sin(Math.pow(rp, 0.6) * Math.PI)
          const sy = rp < 0.42 ? easeOutExpo(rp / 0.42) * 1.15 : lerp(1.15, 0.3, (rp - 0.42) / 0.58)
          const sx = rp < 0.45 ? lerp(0.16, 1.48, rp / 0.45) : lerp(1.48, 0.04, (rp - 0.45) / 0.55)
          riftRef.current.style.opacity = clamp01(rOp).toFixed(4)
          riftRef.current.style.transform = `scale3d(${sx.toFixed(3)}, ${sy.toFixed(3)}, 1)`
        }
      }

      // Arrival Lock Shockwave Ring (when the 10-card stack snaps into the sanctuary)
      if (impactShockRef.current) {
        if (t < 5.42 || t > 6.08) {
          impactShockRef.current.style.opacity = "0"
        } else {
          const sp = invLerp(5.42, 6.08, t)
          const sOp = (1 - smooth3(sp)) * 0.86
          const sSc = lerp(0.28, 1.54, easeOutCubic(sp))
          impactShockRef.current.style.opacity = sOp.toFixed(4)
          impactShockRef.current.style.transform = `scale3d(${sSc.toFixed(4)}, ${sSc.toFixed(4)}, 1)`
        }
      }

      // Atmospheric Bloom
      if (haloRef.current) {
        const warmup = smooth5(invLerp(3.95, 5.15, t)) * 0.38
        const dealGlow =
          t >= T_DEAL_START && t < T_DOMINO_START
            ? Math.sin(invLerp(T_DEAL_START, T_DOMINO_START, t) * Math.PI) * 0.25
            : 0
        const dominoGlow =
          t >= T_DOMINO_START
            ? smooth5(invLerp(T_DOMINO_START, T_DOMINO_START + 0.9, t)) * 0.48
            : 0
        haloRef.current.style.opacity = clamp01(warmup + dealGlow + dominoGlow).toFixed(4)
        const hSc = 0.54 + smooth3(invLerp(3.95, 5.4, t)) * 0.36 + (t >= T_DOMINO_START ? 0.24 * smooth3(invLerp(T_DOMINO_START, T_SETTLED, t)) : 0)
        haloRef.current.style.transform = `scale3d(${hSc.toFixed(4)}, ${hSc.toFixed(4)}, 1)`
      }

      // Physical Hovering 10-Card Stack ("Sấp 10 Lá Bài")
      if (deckWrapRef.current) {
        const lastDealLaunch = T_DEAL_START + 9 * DEAL_STAGGER
        if (t < T_DECK_LAUNCH || t > lastDealLaunch + 0.08) {
          deckWrapRef.current.style.opacity = "0"
        } else if (t < T_DEAL_START) {
          const p = invLerp(T_DECK_LAUNCH, T_DEAL_START, t)
          const op = clamp01(p / 0.22)
          const sc = p < 0.72 ? lerp(0.08, 1.0, easeOutBack(p / 0.72, 1.45)) : lerp(1.0, 1.02, smooth3((p - 0.72) / 0.28))
          const ty = lerp(24, 0, easeOutCubic(p)) - Math.sin(p * Math.PI) * 12
          const tz = lerp(-320, 0, easeOutCubic(p))
          const rx = lerp(28, 11, easeOutCubic(p))
          const ry = lerp(-42, -16, easeOutCubic(p))
          const rz = lerp(-16, -4, easeOutBack(p, 1.15))

          deckWrapRef.current.style.opacity = op.toFixed(4)
          deckWrapRef.current.style.transform = `translate3d(0, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`

          for (let l = 0; l < 10; l++) {
            const layerEl = deckLayerRefs.current[l]
            if (layerEl) layerEl.style.opacity = "1"
          }
        } else {
          // Rapidly deplete deck layer-by-layer as cards 0..9 peel out!
          const startedCount = Math.min(10, Math.floor((t - T_DEAL_START) / DEAL_STAGGER) + 1)
          const remaining = 10 - startedCount
          const recoil = Math.sin(((t - T_DEAL_START) / DEAL_STAGGER) * Math.PI) * 1.4
          const wrapOp = remaining <= 0 ? 1 - invLerp(lastDealLaunch, lastDealLaunch + 0.08, t) : 1

          deckWrapRef.current.style.opacity = clamp01(wrapOp).toFixed(4)
          deckWrapRef.current.style.transform = `translate3d(0, ${(-recoil).toFixed(2)}px, 0) scale3d(1.02, 1.02, 1) rotateX(11deg) rotateY(-16deg) rotateZ(${(-4 + recoil * 0.6).toFixed(2)}deg)`

          for (let l = 0; l < 10; l++) {
            const layerEl = deckLayerRefs.current[l]
            if (layerEl) {
              // Top layers peel first (index 9 down to 0)
              layerEl.style.opacity = l < remaining ? "1" : "0"
            }
          }
        }
      }

      // Row-Traveling Domino Light-Streak Sweeps (Right -> Left across Row 0 then Row 1)
      const updateRowStreak = (
        el: HTMLDivElement | null,
        startT: number,
        dur: number,
      ) => {
        if (!el) return
        if (t < startT || t > startT + dur) {
          el.style.opacity = "0"
        } else {
          const p = invLerp(startT, startT + dur, t)
          const op = Math.sin(p * Math.PI) * 0.92
          const xPct = lerp(46, -46, smooth3(p))
          el.style.opacity = op.toFixed(4)
          el.style.transform = `translate3d(${xPct.toFixed(2)}%, 0, 0) scaleX(${(0.85 + Math.sin(p * Math.PI) * 0.45).toFixed(3)})`
        }
      }
      updateRowStreak(rowStreakTopRef.current, T_DOMINO_START + 0.06, 0.72)
      updateRowStreak(rowStreakBotRef.current, T_DOMINO_START + 5 * DOMINO_STAGGER + 0.06, 0.72)

      // Final Climax Grand Burst as Domino Wave finishes bottom-left
      if (climaxBurstRef.current) {
        const climaxStart = T_DOMINO_START + 8 * DOMINO_STAGGER + 0.14
        if (t < climaxStart || t > T_SETTLED) {
          climaxBurstRef.current.style.opacity = "0"
        } else {
          const bp = invLerp(climaxStart, T_SETTLED, t)
          const bOp = bp < 0.18 ? bp / 0.18 : 1 - smooth5((bp - 0.18) / 0.82)
          const bSc = lerp(0.32, 1.65, easeOutExpo(bp))
          climaxBurstRef.current.style.opacity = clamp01(bOp * 0.86).toFixed(4)
          climaxBurstRef.current.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${lerp(-8, 10, bp).toFixed(2)}deg)`
        }
      }

      // 10 Individual Cards: Rapid Dealing -> Collective Charge -> Right-to-Left Domino Flip!
      for (let i = 0; i < cards.length; i++) {
        const motionEl = cardMotionRefs.current[i]
        const flipEl = cardFlipRefs.current[i]
        const edgeEl = cardEdgeRefs.current[i]
        const flashEl = cardFlashRefs.current[i]
        const burstEl = cardBurstRefs.current[i]
        if (!motionEl || !flipEl) continue

        const dealStart = T_DEAL_START + i * DEAL_STAGGER
        const dealEnd = dealStart + DEAL_DURATION
        const dominoStep = DOMINO_ORDER.indexOf(i as (typeof DOMINO_ORDER)[number])
        const flipStart = T_DOMINO_START + dominoStep * DOMINO_STAGGER
        const flipEnd = flipStart + FLIP_DURATION
        const midFlipT = flipStart + FLIP_DURATION * 0.42
        const cardRarity = cards[i]?.rarity ?? "common"
        const isCardDramatic = DRAMATIC_RARITIES.has(cardRarity)
        const isCardHigh = HIGH_RARITIES.has(cardRarity)

        if (t < dealStart) {
          motionEl.style.opacity = "0"
          motionEl.style.transform = `translate3d(${DECK_OFFSET_PCT[i].dx}%, ${DECK_OFFSET_PCT[i].dy}%, 0) scale3d(0.76, 0.76, 1)`
          flipEl.style.transform = "rotateY(0deg)"
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < dealEnd) {
          // Audio ticks on staggered card launches so WebAudio stays crisp
          if (!dealAudioMaskRef.current[i]) {
            dealAudioMaskRef.current[i] = true
            if (i % 2 === 0 || i === 9) {
              playSound("ui_click")
            }
          }

          const dp = invLerp(dealStart, dealEnd, t)
          const moveE = easeOutCubic(dp)
          const scE = easeOutBack(dp, 1.15)
          const op = clamp01(dp / 0.14)

          const xPct = lerp(DECK_OFFSET_PCT[i].dx, 0, moveE)
          const yPct = lerp(DECK_OFFSET_PCT[i].dy, 0, moveE) - Math.sin(dp * Math.PI) * 14
          const zPx = Math.sin(dp * Math.PI) * 76
          const bankTilt = (2 - DECK_OFFSET_PCT[i].col) * 9 * Math.sin(dp * Math.PI)
          const pitchTilt = 18 * Math.sin(dp * Math.PI)
          const sc = lerp(0.84, 1.0, scE)

          motionEl.style.opacity = op.toFixed(4)
          motionEl.style.transform = `translate3d(${xPct.toFixed(2)}%, ${yPct.toFixed(2)}%, ${zPx.toFixed(1)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${bankTilt.toFixed(2)}deg)`
          flipEl.style.transform = `rotateY(0deg) rotateX(${pitchTilt.toFixed(2)}deg)`
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < T_GRID_CHARGE) {
          // Crisp settle wait in face-down 2x5 formation
          motionEl.style.opacity = "1"
          motionEl.style.transform = "translate3d(0, 0, 0) scale3d(1, 1, 1) rotateZ(0deg)"
          flipEl.style.transform = "rotateY(0deg) rotateX(0deg)"
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < flipStart) {
          // Anticipation coil before this card's domino wave hits!
          const cp = invLerp(T_GRID_CHARGE, flipStart, t)
          const coilEase = smooth3(cp)
          const sc = lerp(1.0, 0.92, coilEase)
          const coilYaw = lerp(0, -24, coilEase)
          const coilPitch = lerp(0, 10, coilEase)
          const coilZ = lerp(0, -4.5, coilEase)

          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, 0, ${(-18 * coilEase).toFixed(1)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${coilZ.toFixed(2)}deg)`
          flipEl.style.transform = `rotateY(${coilYaw.toFixed(2)}deg) rotateX(${coilPitch.toFixed(2)}deg)`
          if (edgeEl) {
            const rad = (coilYaw * Math.PI) / 180
            edgeEl.style.opacity = Math.pow(Math.abs(Math.sin(rad)), 3.0).toFixed(4)
            edgeEl.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }
          if (flashEl) flashEl.style.opacity = (coilEase * 0.2).toFixed(4)
          if (burstEl) burstEl.style.opacity = "0"
        } else if (t < flipEnd) {
          // Active Domino Flip!
          if (t >= midFlipT && !dominoMidTriggeredRef.current[i]) {
            dominoMidTriggeredRef.current[i] = true
            setFlippedSlots((prev) => {
              if (prev[i]) return prev
              const next = [...prev]
              next[i] = true
              return next
            })

            if (dominoStep === 5 && !rowTwoAudioRef.current) {
              rowTwoAudioRef.current = true
              playSound("skill_holy")
            }

            if (isCardHigh) {
              if (!rareAudioRef.current) {
                rareAudioRef.current = true
                playSound("gacha_rare")
              }
              lastShakeImpulseAtRef.current = t
              lastShakeStrengthRef.current = 7.5
            } else if (isCardDramatic) {
              playSound("summon")
              lastShakeImpulseAtRef.current = t
              lastShakeStrengthRef.current = 4.2
            } else if (dominoStep % 2 === 0) {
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
            sc = lerp(0.92, isCardDramatic ? 1.20 : 1.13, smooth3(wp))
            pitch = lerp(10, -8, wp)
            rz = lerp(-4.5, 3.2, wp)
          } else {
            const sp = (fp - 0.56) / 0.44
            yaw = lerp(196, 180, easeOutBack(sp, 1.15))
            sc = lerp(isCardDramatic ? 1.20 : 1.13, 1.0, easeOutCubic(sp))
            pitch = lerp(-8, 0, easeOutCubic(sp))
            rz = lerp(3.2, 0, easeOutBack(sp, 1.1))
          }

          const popZ = Math.sin(fp * Math.PI) * (isCardDramatic ? 56 : 36)
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, 0, ${popZ.toFixed(1)}px) scale3d(1, 1, 1) rotateZ(${rz.toFixed(2)}deg)`
          flipEl.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`

          const rad = (yaw * Math.PI) / 180
          if (edgeEl) {
            const edgeVis = Math.pow(Math.abs(Math.sin(rad)), 3.0) * (fp < 0.85 ? 1 : 0)
            edgeEl.style.opacity = edgeVis.toFixed(4)
            edgeEl.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }

          if (flashEl) {
            const flashPeak =
              t >= midFlipT - 0.03
                ? Math.exp(-Math.max(0, t - (midFlipT - 0.03)) * 10.5) * (isCardDramatic ? 0.96 : 0.72)
                : Math.pow(Math.max(0, Math.sin(rad)), 4) * 0.4
            flashEl.style.opacity = clamp01(flashPeak).toFixed(4)
          }

          if (burstEl) {
            if (t < midFlipT - 0.02) {
              burstEl.style.opacity = "0"
            } else {
              const bp = invLerp(midFlipT - 0.02, flipEnd + 0.16, t)
              const bOp = bp < 0.18 ? bp / 0.18 : 1 - smooth5((bp - 0.18) / 0.82)
              const bSc = lerp(0.32, isCardHigh ? 2.15 : isCardDramatic ? 1.85 : 1.48, easeOutExpo(bp))
              burstEl.style.opacity = clamp01(bOp).toFixed(4)
              burstEl.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${(bp * 24).toFixed(1)}deg)`
            }
          }
        } else {
          // Landed and gently hovering while later domino cards finish
          const sinceLand = t - flipEnd
          const floatY = Math.sin(sinceLand * 2.1 + i * 0.5) * 2.5
          motionEl.style.opacity = "1"
          motionEl.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(0deg)`
          flipEl.style.transform = "rotateY(180deg) rotateX(0deg) scale3d(1, 1, 1)"
          if (edgeEl) edgeEl.style.opacity = "0"
          if (flashEl) flashEl.style.opacity = "0"
          if (burstEl) {
            const bp = invLerp(midFlipT - 0.02, flipEnd + 0.16, t)
            if (bp < 1) {
              const bOp = 1 - smooth5((bp - 0.18) / 0.82)
              const bSc = lerp(0.32, isCardHigh ? 2.15 : isCardDramatic ? 1.85 : 1.48, easeOutExpo(bp))
              burstEl.style.opacity = clamp01(bOp).toFixed(4)
              burstEl.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${(bp * 24).toFixed(1)}deg)`
            } else {
              burstEl.style.opacity = "0"
            }
          }
        }
      }

      // Micro Tactile Impact Shake when Epic / Legendary+ cards snap open
      if (stageShakeRef.current) {
        const dtShake = t - lastShakeImpulseAtRef.current
        if (dtShake >= 0 && dtShake < 0.34) {
          const decay = Math.exp(-dtShake * 11.5)
          const amp = lastShakeStrengthRef.current * decay
          const sx = Math.sin(dtShake * 62) * amp
          const sy = Math.cos(dtShake * 51) * amp * 0.72
          stageShakeRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0)`
        } else {
          stageShakeRef.current.style.transform = "none"
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [applySettledFrame, cards, hasHighRarity, playSound, triggerSettleAudio])

  const handleSkipToReveal = useCallback(() => {
    if (actRef.current === "settled") return
    skippedRef.current = true
    setSkipped(true)
    actRef.current = "settled"
    setAct("settled")
    setRadianceBurst(true)
    setFlippedSlots(Array.from({ length: 10 }, () => true))
    triggerSettleAudio()
    applySettledFrame(0)
  }, [applySettledFrame, triggerSettleAudio])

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

  const flightMotes = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => {
        const angle = (i / 16) * Math.PI * 2 + 0.21
        const dist = 190 + (i % 4) * 75
        return {
          id: i,
          left: `${50 + Math.cos(angle) * 16}%`,
          top: `${51 + Math.sin(angle) * 15}%`,
          dx: `${Math.round(Math.cos(angle) * dist)}px`,
          dy: `${Math.round(Math.sin(angle) * dist)}px`,
          size: 4 + (i % 3) * 2,
          delay: `${(i % 6) * 0.16}s`,
          dur: `${0.9 + (i % 3) * 0.2}s`,
        }
      }),
    [],
  )

  const sanctuaryMotes = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: `${10 + ((i * 29) % 80)}%`,
        top: `${18 + ((i * 37) % 66)}%`,
        size: 3 + (i % 3) * 1.8,
        dx: `${((i % 5) - 2) * 12}px`,
        dy: `${-54 - (i % 4) * 22}px`,
        delay: `${(i % 7) * 0.42}s`,
        dur: `${3.2 + (i % 5) * 0.65}s`,
      })),
    [],
  )

  const inFlight = act === "entrance" || act === "flight"
  const isSettled = act === "settled"

  return (
    <div
      aria-modal="true"
      aria-label="Triệu hồi x10 anh hùng tại Thánh Điện"
      onClick={() => {
        if (isSettled) onClose()
        else handleSkipToReveal()
      }}
      className="cath-fullscreen-root"
    >
      {/* Portrait ambient extension */}
      {!closeupErr && (
        <img
          src={stainedGlassCloseupImg.src}
          alt=""
          aria-hidden
          draggable={false}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-35 blur-2xl scale-110 pointer-events-none"
        />
      )}

      {/* Tactile Impact Shake Container */}
      <div ref={stageShakeRef} className="absolute inset-0 will-change-transform">
        {/* Main 2.5D Multi-Plane Cathedral Flight Stage */}
        <div className="cath-stage-frame">
          <div
            aria-hidden
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,#2b3e59_0%,#131b29_55%,#070a12_100%)]"
          />

          {!wideErr && (
            <img
              ref={entranceRef}
              src={entranceSanctuaryImg.src}
              alt="Đại sảnh thánh điện"
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setWideErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
              style={{ transformOrigin: "50% 56%", opacity: skipped ? 0 : 1 }}
            />
          )}

          {!wideErr && (
            <img
              ref={wideRef}
              src={wideSanctuaryImg.src}
              alt=""
              aria-hidden
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform pointer-events-none"
              style={{ transformOrigin: "50% 55%", opacity: 0 }}
            />
          )}

          {!wideErr && (
            <img
              ref={midRef}
              src={midNaveImg.src}
              alt=""
              aria-hidden
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform pointer-events-none"
              style={{ transformOrigin: "50% 52%", opacity: 0 }}
            />
          )}

          {!closeupErr && (
            <img
              ref={closeupRef}
              src={stainedGlassCloseupImg.src}
              alt="Cửa sổ kính màu đa sắc với hai người phụ nữ"
              draggable={false}
              referrerPolicy="no-referrer"
              onError={() => setCloseupErr(true)}
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform"
              style={{ transformOrigin: "50% 54%", opacity: skipped ? 1 : 0 }}
            />
          )}

          {!wideErr && (
            <img
              ref={archOuterRef}
              src={archOuterImg.src}
              alt=""
              aria-hidden
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform pointer-events-none"
              style={{ transformOrigin: "50% 56%", opacity: 0 }}
            />
          )}

          {!wideErr && (
            <img
              ref={archInnerRef}
              src={archInnerImg.src}
              alt=""
              aria-hidden
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform pointer-events-none"
              style={{ transformOrigin: "50% 52%", opacity: 0 }}
            />
          )}

          {!wideErr && !skipped && (
            <div
              ref={blurVeilRef}
              aria-hidden
              className="cath-peripheral-blur-mask absolute inset-0 pointer-events-none will-change-transform"
              style={{ opacity: 0 }}
            >
              <img
                src={wideSanctuaryImg.src}
                alt=""
                draggable={false}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center blur-md brightness-110 scale-110"
              />
            </div>
          )}

          {!skipped && (
            <img
              ref={wispsRef}
              src={flightWispsImg.src}
              alt=""
              aria-hidden
              draggable={false}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center will-change-transform pointer-events-none"
              style={{ mixBlendMode: "screen", opacity: 0 }}
            />
          )}

          <div
            aria-hidden
            className="absolute inset-0 pointer-events-none transition-colors duration-700"
            style={{
              background: radianceBurst
                ? `radial-gradient(circle at 50% 50%, ${bestHex}18 0%, rgba(10,14,24,0.22) 56%, rgba(5,7,14,0.72) 100%)`
                : inFlight
                ? "radial-gradient(ellipse 46% 52% at 50% 53%, rgba(255,244,210,0.06) 0%, rgba(10,14,24,0.22) 56%, rgba(4,6,12,0.78) 100%)"
                : "radial-gradient(circle at 50% 50%, rgba(255,242,205,0.06) 0%, rgba(10,14,24,0.24) 54%, rgba(5,7,14,0.74) 100%)",
            }}
          />
        </div>

        {/* Outward Speed-Rush Flecks During Cathedral Flight */}
        {!skipped && inFlight && (
          <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden">
            {flightMotes.map((m) => (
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
                      m.id % 2 === 0
                        ? "radial-gradient(circle, #fff8dc 0%, #fbbf24bb 45%, transparent 75%)"
                        : "radial-gradient(circle, #e0f7ff 0%, #38bdf8bb 45%, transparent 75%)",
                    opacity: 0,
                    "--cr-dx": m.dx,
                    "--cr-dy": m.dy,
                    animation: `kf-cath-mote-rush ${m.dur} ease-out ${m.delay} infinite`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Fine Pinpoint Light Motes After Arrival */}
        {!inFlight && (
          <div aria-hidden className="absolute inset-0 pointer-events-none overflow-hidden">
            {sanctuaryMotes.map((m) => (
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
                      ? `radial-gradient(circle, #ffffff 0%, ${bestHex}cc 45%, transparent 75%)`
                      : "radial-gradient(circle, #ffffff 0%, #7dd3fc99 45%, transparent 75%)",
                    opacity: 0,
                    "--cm-dx": m.dx,
                    "--cm-dy": m.dy,
                    animation: skipped
                      ? undefined
                      : `kf-cath-mote ${m.dur} ease-in-out ${m.delay} infinite`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Center Sanctuary Anchor (Between the 2 stained-glass women) */}
        <div className="absolute inset-x-0 top-[46%] landscape:top-[47%] -translate-y-1/2 flex items-center justify-center pointer-events-none">
          {/* Pure Atmospheric Radial Bloom */}
          <div
            ref={haloRef}
            aria-hidden
            className="absolute rounded-full will-change-transform"
            style={{
              width: "clamp(380px, 76vmin, 820px)",
              height: "clamp(380px, 76vmin, 820px)",
              opacity: skipped ? 0.86 : 0,
              background: radianceBurst
                ? `radial-gradient(circle, rgba(255,253,245,0.62) 0%, ${bestHex}48 32%, ${bestHex}16 58%, transparent 76%)`
                : "radial-gradient(circle, rgba(255,250,235,0.62) 0%, rgba(125,211,252,0.28) 38%, transparent 70%)",
            }}
          />

          {/* Outer Subtle Counter-Rotating Harmonic Astrolabe Ring */}
          <div
            ref={outerRingWrapRef}
            aria-hidden
            className="cath-radial-mask-wide absolute flex items-center justify-center will-change-transform"
            style={{
              width: "clamp(360px, 74vmin, 760px)",
              height: "clamp(360px, 74vmin, 760px)",
              mixBlendMode: "screen",
              opacity: skipped ? (hasHighRarity ? 0.30 : 0.20) : 0,
            }}
          >
            <img
              ref={outerRingImgRef}
              src={portalSealImg.src}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain will-change-transform"
            />
          </div>

          {/* Primary Sleek Minimalist Precision Celestial Ring */}
          <div
            ref={sealWrapRef}
            aria-hidden
            className="cath-radial-mask-wide absolute flex items-center justify-center will-change-transform"
            style={{
              width: "clamp(310px, 60vmin, 600px)",
              height: "clamp(310px, 60vmin, 600px)",
              mixBlendMode: "screen",
              opacity: skipped ? (hasHighRarity ? 0.62 : 0.45) : 0,
            }}
          >
            <img
              ref={sealImgRef}
              src={portalSealImg.src}
              alt=""
              draggable={false}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain will-change-transform"
            />
          </div>

          {/* Silk-Light Energy Ribbons */}
          {!skipped && (
            <div
              ref={swirlWrapRef}
              aria-hidden
              className="cath-radial-mask-wide absolute flex items-center justify-center will-change-transform z-10"
              style={{
                width: "clamp(320px, 64vmin, 660px)",
                height: "clamp(320px, 64vmin, 660px)",
                mixBlendMode: "screen",
                opacity: 0,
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

          {/* Razor Celestial Light Fissure Rift */}
          {!skipped && (
            <div
              ref={riftRef}
              aria-hidden
              className="absolute z-15 pointer-events-none will-change-transform rounded-full"
              style={{
                width: "clamp(36px, 5.8vmin, 60px)",
                height: "clamp(260px, 48vmin, 480px)",
                mixBlendMode: "screen",
                opacity: 0,
                background:
                  "radial-gradient(ellipse 32% 50% at 50% 50%, #ffffff 0%, #fef3c7 26%, rgba(103,232,249,0.58) 54%, transparent 78%)",
              }}
            />
          )}

          {/* Hairline Arrival Lock Shockwave Ring */}
          {!skipped && (
            <div
              ref={impactShockRef}
              aria-hidden
              className="absolute rounded-full pointer-events-none z-15 will-change-transform"
              style={{
                width: "clamp(230px, 42vmin, 420px)",
                height: "clamp(230px, 42vmin, 420px)",
                border: "1.5px solid rgba(255, 251, 235, 0.88)",
                boxShadow: "0 0 22px rgba(125, 211, 252, 0.65), inset 0 0 16px rgba(251, 191, 36, 0.45)",
                mixBlendMode: "screen",
                opacity: 0,
              }}
            />
          )}

          {/* Grand Climax Burst Across Formation */}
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

          {/* Physical 3D 10-Card Stacked Deck ("Sấp 10 Lá Bài") Hovering Before Dealing */}
          {!skipped && (
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none z-25 cath-card-perspective"
              aria-hidden
            >
              <div
                ref={deckWrapRef}
                className="relative cath10-card-size cath-card-3d will-change-transform"
                style={{ opacity: 0 }}
              >
                {Array.from({ length: 10 }, (_, layerIdx) => (
                  <div
                    key={layerIdx}
                    ref={(el) => {
                      deckLayerRefs.current[layerIdx] = el
                    }}
                    className="absolute inset-0 rounded-[9px]"
                    style={{
                      transform: `translate3d(${(layerIdx * -1.4).toFixed(1)}px, ${(layerIdx * -1.6).toFixed(1)}px, ${(layerIdx * 2.4).toFixed(1)}px)`,
                      boxShadow:
                        layerIdx === 0
                          ? "0 24px 44px rgba(0,0,0,0.85)"
                          : "0 1px 0 rgba(226,193,124,0.35), 1px 2px 6px rgba(0,0,0,0.65)",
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
                      <div className="w-full h-full rounded-lg border border-[#e3c992]/65 bg-[#0b1220]" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2x5 Domino Formation Container */}
          <div className="relative z-20 cath10-grid px-2 sm:px-4">
            {/* Row-Traveling Light Ribbon Sweeps Synced With Domino Flips */}
            {!skipped && (
              <>
                <div
                  ref={rowStreakTopRef}
                  aria-hidden
                  className="pointer-events-none absolute left-0 right-0 top-[24%] -translate-y-1/2 h-[3px] z-30 will-change-transform rounded-full"
                  style={{
                    opacity: 0,
                    mixBlendMode: "screen",
                    background:
                      "linear-gradient(90deg, transparent 0%, rgba(125,211,252,0.45) 20%, #fffbeb 50%, rgba(251,191,36,0.65) 80%, transparent 100%)",
                    boxShadow: "0 0 24px 6px rgba(251,191,36,0.45), 0 0 36px rgba(56,189,248,0.5)",
                  }}
                />
                <div
                  ref={rowStreakBotRef}
                  aria-hidden
                  className="pointer-events-none absolute left-0 right-0 top-[76%] -translate-y-1/2 h-[3px] z-30 will-change-transform rounded-full"
                  style={{
                    opacity: 0,
                    mixBlendMode: "screen",
                    background: `linear-gradient(90deg, transparent 0%, ${bestHex}77 20%, #fffbeb 50%, rgba(251,191,36,0.7) 80%, transparent 100%)`,
                    boxShadow: `0 0 24px 6px ${bestHex}66, 0 0 38px rgba(255,250,230,0.48)`,
                  }}
                />
              </>
            )}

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
                  className="relative cath10-card-size cath-card-perspective will-change-transform"
                  style={{ opacity: skipped ? 1 : 0 }}
                >
                  {/* Individual Card Star-Flare Burst on Domino Flip */}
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

                  {/* Per-Card Climax Light Flash */}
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

                  <div
                    ref={(el) => {
                      cardFlipRefs.current[i] = el
                    }}
                    className="relative w-full h-full cath-card-3d"
                    style={{
                      transform: skipped ? "rotateY(180deg)" : "rotateY(0deg)",
                    }}
                  >
                    {/* Champagne-Gold 3D Bevel Spine at 90-deg */}
                    {!skipped && (
                      <div
                        ref={(el) => {
                          cardEdgeRefs.current[i] = el
                        }}
                        aria-hidden
                        className="pointer-events-none absolute top-[4%] bottom-[4%] left-1/2 w-[7px] rounded-full"
                        style={{
                          opacity: 0,
                          transform: "translate3d(-50%, 0, 0) rotateY(90deg)",
                          background:
                            "linear-gradient(180deg, #988055 0%, #fff7e2 34%, #d6be8c 50%, #fffaf0 70%, #7d6842 100%)",
                          boxShadow: "0 0 14px rgba(255, 245, 214, 0.85)",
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
                          alt="Mặt sau lá bài triệu hồi"
                          draggable={false}
                          referrerPolicy="no-referrer"
                          onError={() => setBackErr(true)}
                          className="w-full h-full object-fill"
                        />
                      ) : (
                        <div className="w-full h-full rounded-lg border border-[#e3c992]/60 bg-[#0b1220] flex items-center justify-center">
                          <Sparkles className="size-5 text-[#e3c992]" />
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
                        <div className="absolute inset-0 rounded-lg bg-[#0b111e] border border-[#d6be8c]/75" />
                      )}

                      {/* Subtle Inner Rarity Glow */}
                      <div
                        aria-hidden
                        className="absolute inset-[7%] pointer-events-none"
                        style={{
                          opacity: isHigh ? 0.62 : isDramatic ? 0.50 : 0.35,
                          background: `radial-gradient(circle at 50% 44%, ${rHex}54 0%, transparent 70%)`,
                        }}
                      />

                      {/* Specular Diagonal Holo Sweep On Flip */}
                      {!skipped && isFlipped && (
                        <div
                          aria-hidden
                          className="cath-anim absolute inset-[7%] pointer-events-none overflow-hidden rounded-md"
                        >
                          <div
                            className="cath-anim absolute inset-y-0 w-1/2"
                            style={{
                              background:
                                "linear-gradient(108deg, transparent 10%, rgba(255,250,235,0.48) 50%, transparent 90%)",
                              animation: "kf-cath-sheen 0.85s ease-out 0.02s forwards",
                            }}
                          />
                        </div>
                      )}

                      {/* Clean Modern Minimalist Hero Showcase */}
                      <div className="relative z-10 w-full h-full flex flex-col items-center justify-between px-[11%] pt-[12%] pb-[11%] text-center">
                        {/* Minimalist Diamond Tier Indicator */}
                        <div
                          className="w-full flex items-center justify-center gap-1"
                          aria-label={`Độ hiếm ${RARITY_LABEL[card.rarity]}`}
                        >
                          <span
                            aria-hidden
                            className="h-px flex-1 max-w-[14px]"
                            style={{
                              background: `linear-gradient(90deg, transparent, ${rHex}88)`,
                            }}
                          />
                          <div className="flex items-center justify-center gap-0.5 sm:gap-1">
                            {Array.from({ length: diamonds }, (_, dIdx) => (
                              <span
                                key={dIdx}
                                className="block size-[3.5px] sm:size-[4.5px] rotate-45"
                                style={{
                                  background: dIdx === Math.floor(diamonds / 2) ? "#fffaf0" : rHex,
                                  boxShadow: `0 0 6px ${rHex}`,
                                }}
                              />
                            ))}
                          </div>
                          <span
                            aria-hidden
                            className="h-px flex-1 max-w-[14px]"
                            style={{
                              background: `linear-gradient(90deg, ${rHex}88, transparent)`,
                            }}
                          />
                        </div>

                        {/* Hairline Portrait Medallion */}
                        <div className="relative w-[76%] aspect-square flex items-center justify-center">
                          <div
                            aria-hidden
                            className="absolute -inset-1 rounded-full border pointer-events-none"
                            style={{ borderColor: `${rHex}44` }}
                          />
                          <div
                            className="relative w-full h-full rounded-full p-[1.5px]"
                            style={{
                              background: `linear-gradient(145deg, rgba(255,248,230,0.92) 0%, ${rHex} 55%, rgba(145,120,76,0.85) 100%)`,
                              boxShadow: isHigh ? `0 0 18px ${rHex}66` : `0 0 12px ${rHex}44`,
                            }}
                          >
                            <div className="w-full h-full rounded-full overflow-hidden bg-[#101726] flex items-center justify-center">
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
                                <span className="font-fantasy text-base sm:text-xl font-black text-[#f4ead2]">
                                  {card.name.slice(0, 1)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Sleek Compact Typography Lockup */}
                        <div className="w-full flex flex-col items-center gap-[1px] sm:gap-0.5">
                          <p
                            className={cn(
                              "font-sans text-[7px] sm:text-[8px] font-semibold tracking-[0.14em] uppercase leading-none",
                              RARITY_TEXT_CLASS[card.rarity],
                            )}
                          >
                            {RARITY_LABEL[card.rarity]}
                          </p>
                          <h2 className="font-fantasy text-[9px] sm:text-[11px] font-bold tracking-[0.01em] text-[#f9f5eb] leading-[1.15] line-clamp-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)]">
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

      {/* Top-Right Sleek Skip Control */}
      {!isSettled && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleSkipToReveal()
          }}
          className="fixed top-4 right-4 z-40 inline-flex items-center gap-1.5 rounded-lg border border-[#e3cfa2]/35 bg-[#0a0f1c]/75 backdrop-blur-md px-4 py-2 text-xs font-medium tracking-wide text-[#f4ebd4] hover:bg-[#161f33]/90 transition-colors cursor-pointer min-h-[40px]"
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
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-lg border border-[#e3cfa2]/25 bg-[#0a0f1c]/78 backdrop-blur-md px-3.5 py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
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
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#f5e7c4]/70 bg-gradient-to-b from-[#f9f1de] to-[#dcc084] px-7 py-2.5 [@media(max-height:500px)]:py-1.5 text-sm font-semibold tracking-wide text-[#141824] shadow-[0_12px_32px_rgba(0,0,0,0.72)] hover:brightness-105 active:scale-95 transition-transform cursor-pointer min-h-[44px] [@media(max-height:500px)]:min-h-[36px]"
          >
            <span>Tiếp Tục</span>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
