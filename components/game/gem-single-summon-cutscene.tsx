"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { Rarity } from "@/lib/game/types"
import { RARITY_LABEL, RARITY_ORDER, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound } from "@/hooks/use-sound"
import { cn } from "@/lib/utils"
import { ChevronRight, FastForward, Sparkles } from "lucide-react"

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

export interface GemSingleHeroResult {
  id: string
  name: string
  rarity: Rarity
  avatarSrc?: string
}

type CutsceneAct = "entrance" | "flight" | "arrival" | "materialize" | "flip" | "settled"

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

function getDiamondCount(rarity: Rarity): number {
  const idx = RARITY_ORDER.indexOf(rarity)
  if (idx <= 0) return 1
  if (idx === 1) return 2
  if (idx === 2) return 3
  if (idx === 3) return 4
  return 5
}

const PRELOAD_SRCS = [
  entranceSanctuaryImg.src,
  wideSanctuaryImg.src,
  midNaveImg.src,
  stainedGlassCloseupImg.src,
  archOuterImg.src,
  archInnerImg.src,
  flightWispsImg.src,
  cardBackImg.src,
  cardFrontImg.src,
  portalSealImg.src,
  energySwirlImg.src,
  crystalBurstImg.src,
]

let preloadedOnce = false
export function preloadGemCathedralAssets(): void {
  if (typeof window === "undefined" || preloadedOnce) return
  preloadedOnce = true
  for (const src of PRELOAD_SRCS) {
    const img = new Image()
    img.src = src
  }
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

// ─── Cinematic Timeline Milestones (seconds) ──────────────────────────────────
const T_MID_START = 2.85
const T_CLOSEUP_START = 3.95

const T_SEAL_OPEN = 4.88
const T_CARD_LAUNCH = 5.30
const T_CARD_CHARGE = 6.18
const T_FLIP_WHIP = 6.76
const T_IMPACT_CLIMAX = 7.30
const T_SETTLED = 8.12

export function GemSingleCathedralReveal({
  result,
  onClose,
}: {
  result: GemSingleHeroResult
  onClose: () => void
}) {
  const { playSound } = useSound()
  const [act, setAct] = useState<CutsceneAct>("entrance")
  const [radianceBurst, setRadianceBurst] = useState(false)
  const [skipped, setSkipped] = useState(false)

  const [avatarErr, setAvatarErr] = useState(false)
  const [wideErr, setWideErr] = useState(false)
  const [closeupErr, setCloseupErr] = useState(false)
  const [backErr, setBackErr] = useState(false)
  const [frontErr, setFrontErr] = useState(false)

  // Stage / Cathedral Flight Refs
  const stageShakeRef = useRef<HTMLDivElement>(null)
  const entranceRef = useRef<HTMLImageElement>(null)
  const wideRef = useRef<HTMLImageElement>(null)
  const midRef = useRef<HTMLImageElement>(null)
  const closeupRef = useRef<HTMLImageElement>(null)
  const archOuterRef = useRef<HTMLImageElement>(null)
  const archInnerRef = useRef<HTMLImageElement>(null)
  const wispsRef = useRef<HTMLImageElement>(null)
  const blurVeilRef = useRef<HTMLDivElement>(null)

  // Modern Sleek Summon VFX & 3D Physics Refs
  const haloRef = useRef<HTMLDivElement>(null)
  const sealWrapRef = useRef<HTMLDivElement>(null)
  const sealImgRef = useRef<HTMLImageElement>(null)
  const outerRingWrapRef = useRef<HTMLDivElement>(null)
  const outerRingImgRef = useRef<HTMLImageElement>(null)
  const swirlWrapRef = useRef<HTMLDivElement>(null)
  const swirlImgRef = useRef<HTMLImageElement>(null)
  const riftRef = useRef<HTMLDivElement>(null)
  const crystalBurstRef = useRef<HTMLDivElement>(null)
  const impactShockRef = useRef<HTMLDivElement>(null)

  const cardMotionRef = useRef<HTMLDivElement>(null)
  const cardFlipRef = useRef<HTMLDivElement>(null)
  const cardEdgeRef = useRef<HTMLDivElement>(null)
  const cardFlashRef = useRef<HTMLDivElement>(null)

  const rafRef = useRef<number | null>(null)
  const skippedRef = useRef(false)
  const actRef = useRef<CutsceneAct>("entrance")
  const burstTriggeredRef = useRef(false)
  const sanctuaryAudioRef = useRef(false)
  const holyAudioRef = useRef(false)
  const chargeAudioRef = useRef(false)
  const burstAudioRef = useRef(false)
  const rareTimeoutRef = useRef<number | null>(null)

  const rarityHex = RARITY_HEX[result.rarity] ?? "#fbbf24"
  const isHighRarity = HIGH_RARITIES.has(result.rarity)
  const diamondCount = getDiamondCount(result.rarity)

  const triggerBurstAudio = useCallback(() => {
    if (burstAudioRef.current) return
    burstAudioRef.current = true
    playSound("gacha_burst")
    if (isHighRarity) {
      rareTimeoutRef.current = window.setTimeout(() => playSound("gacha_rare"), 130)
    }
  }, [isHighRarity, playSound])

  // Settled 60/120fps showcase state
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
      if (crystalBurstRef.current) crystalBurstRef.current.style.opacity = "0"
      if (impactShockRef.current) impactShockRef.current.style.opacity = "0"

      if (closeupRef.current) {
        const breathe = 1.02 + Math.sin(s * 0.45) * 0.014
        const swayX = Math.sin(s * 0.32) * 0.35
        closeupRef.current.style.opacity = "1"
        closeupRef.current.style.transform = `translate3d(${swayX.toFixed(3)}%, 0, 0) scale3d(${breathe.toFixed(4)}, ${breathe.toFixed(4)}, 1)`
      }

      if (haloRef.current) {
        const pulse = 1 + Math.sin(s * 2.0) * 0.04
        haloRef.current.style.opacity = "0.88"
        haloRef.current.style.transform = `scale3d(${pulse.toFixed(4)}, ${pulse.toFixed(4)}, 1)`
      }

      if (sealWrapRef.current && sealImgRef.current) {
        const sPulse = 1.0 + Math.sin(s * 1.35) * 0.02
        sealWrapRef.current.style.opacity = isHighRarity ? "0.78" : "0.60"
        sealWrapRef.current.style.transform = `scale3d(${sPulse.toFixed(4)}, ${sPulse.toFixed(4)}, 1)`
        sealImgRef.current.style.transform = `rotate(${((s * 8) % 360).toFixed(2)}deg)`
      }

      if (outerRingWrapRef.current && outerRingImgRef.current) {
        outerRingWrapRef.current.style.opacity = isHighRarity ? "0.34" : "0.22"
        outerRingWrapRef.current.style.transform = "scale3d(1.24, 1.24, 1)"
        outerRingImgRef.current.style.transform = `rotate(${((-s * 5.5) % 360).toFixed(2)}deg)`
      }

      const ramp = smooth3(invLerp(0, 0.6, s))
      if (cardMotionRef.current) {
        const floatY = Math.sin(s * 1.7) * 6.5 * ramp
        const tiltZ = Math.sin(s * 1.1) * 0.65 * ramp
        cardMotionRef.current.style.opacity = "1"
        cardMotionRef.current.style.transform = `translate3d(0, ${floatY.toFixed(2)}px, 0) scale3d(1, 1, 1) rotateZ(${tiltZ.toFixed(3)}deg)`
      }
      if (cardFlipRef.current) {
        const idleYaw = 180 + Math.sin(s * 1.25) * 4.2 * ramp
        const idlePitch = Math.sin(s * 0.95) * 2.6 * ramp
        cardFlipRef.current.style.transform = `rotateY(${idleYaw.toFixed(2)}deg) rotateX(${idlePitch.toFixed(2)}deg) scale3d(1.04, 1.04, 1)`
      }
      if (cardEdgeRef.current) cardEdgeRef.current.style.opacity = "0"
      if (cardFlashRef.current) cardFlashRef.current.style.opacity = "0"
    },
    [isHighRarity],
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
      burstTriggeredRef.current = true
      setRadianceBurst(true)
      triggerBurstAudio()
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
        actRef.current = "materialize"
        setAct("materialize")
        if (!holyAudioRef.current) {
          holyAudioRef.current = true
          playSound("skill_holy")
        }
      } else if (t >= T_CARD_CHARGE && !chargeAudioRef.current) {
        chargeAudioRef.current = true
        playSound("ui_click")
      } else if (t >= T_FLIP_WHIP && actRef.current === "materialize") {
        actRef.current = "flip"
        setAct("flip")
      }

      if (t >= T_IMPACT_CLIMAX && !burstTriggeredRef.current) {
        burstTriggeredRef.current = true
        setRadianceBurst(true)
        triggerBurstAudio()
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
      // PART 2: MODERN MINIMALIST LoL/GACHA CARD REVEAL & FLIP (4.88s -> 8.12s)
      // =========================================================================
      if (stageShakeRef.current) {
        if (t >= T_IMPACT_CLIMAX && t < T_IMPACT_CLIMAX + 0.45) {
          const st = t - T_IMPACT_CLIMAX
          const decay = Math.exp(-st * 9.5)
          const sx = Math.sin(st * 58) * 7.5 * decay
          const sy = Math.cos(st * 47) * 5.5 * decay
          const scPulse = 1 + Math.sin(clamp01(st / 0.22) * Math.PI) * 0.016 * decay
          stageShakeRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale3d(${scPulse.toFixed(4)}, ${scPulse.toFixed(4)}, 1)`
        } else {
          stageShakeRef.current.style.transform = "none"
        }
      }

      // Precision Minimalist Celestial Astrolabe Rings (Primary + Counter-Rotating Outer Harmonic Ring)
      if (sealWrapRef.current && sealImgRef.current) {
        if (t < T_SEAL_OPEN) {
          sealWrapRef.current.style.opacity = "0"
        } else {
          const openP = invLerp(T_SEAL_OPEN, T_SEAL_OPEN + 0.46, t)
          const openScale = lerp(0.16, 1.0, easeOutBack(openP, 1.3))
          const chargeCompress =
            t >= T_CARD_CHARGE && t < T_FLIP_WHIP
              ? 1 - 0.08 * smooth3(invLerp(T_CARD_CHARGE, T_FLIP_WHIP, t))
              : 1
          const climaxExpand =
            t >= T_IMPACT_CLIMAX
              ? 1 + 0.14 * Math.sin(invLerp(T_IMPACT_CLIMAX, T_SETTLED, t) * Math.PI * 0.65)
              : 1

          const baseOp = easeOutCubic(openP) * 0.92
          const settledOp =
            t >= T_IMPACT_CLIMAX
              ? lerp(0.92, isHighRarity ? 0.78 : 0.60, smooth3(invLerp(T_IMPACT_CLIMAX, T_SETTLED, t)))
              : baseOp

          sealWrapRef.current.style.opacity = settledOp.toFixed(4)
          sealWrapRef.current.style.transform = `scale3d(${(openScale * chargeCompress * climaxExpand).toFixed(4)}, ${(openScale * chargeCompress * climaxExpand).toFixed(4)}, 1)`

          const spinDeg =
            t < T_CARD_CHARGE
              ? (t - T_SEAL_OPEN) * 44
              : t < T_IMPACT_CLIMAX
              ? (T_CARD_CHARGE - T_SEAL_OPEN) * 44 + (t - T_CARD_CHARGE) * 140
              : (T_CARD_CHARGE - T_SEAL_OPEN) * 44 +
                (T_IMPACT_CLIMAX - T_CARD_CHARGE) * 140 +
                (t - T_IMPACT_CLIMAX) * 10
          sealImgRef.current.style.transform = `rotate(${(spinDeg % 360).toFixed(2)}deg)`
        }
      }

      if (outerRingWrapRef.current && outerRingImgRef.current) {
        if (t < T_IMPACT_CLIMAX - 0.05) {
          outerRingWrapRef.current.style.opacity = "0"
        } else {
          const rp = invLerp(T_IMPACT_CLIMAX - 0.05, T_SETTLED, t)
          const rSc = lerp(0.76, 1.24, easeOutBack(rp, 1.15))
          const rOp = easeOutCubic(rp) * (isHighRarity ? 0.34 : 0.22)
          outerRingWrapRef.current.style.opacity = rOp.toFixed(4)
          outerRingWrapRef.current.style.transform = `scale3d(${rSc.toFixed(4)}, ${rSc.toFixed(4)}, 1)`
          outerRingImgRef.current.style.transform = `rotate(${((-t * 5.5) % 360).toFixed(2)}deg)`
        }
      }

      // Silk-Light Minimalist Energy Ribbons (Implosion & Flip Whip Trail)
      if (swirlWrapRef.current && swirlImgRef.current) {
        let swOp = 0
        let swScale = 1
        let swRot = 0

        if (t >= T_SEAL_OPEN && t < T_CARD_LAUNCH + 0.25) {
          const p = invLerp(T_SEAL_OPEN, T_CARD_LAUNCH + 0.25, t)
          swOp = Math.sin(p * Math.PI) * 0.94
          swScale = lerp(1.62, 0.44, easeOutCubic(p))
          swRot = p * 230
        } else if (t >= T_CARD_CHARGE && t < T_IMPACT_CLIMAX + 0.36) {
          if (t < T_FLIP_WHIP) {
            const cp = invLerp(T_CARD_CHARGE, T_FLIP_WHIP, t)
            swOp = smooth3(cp) * 0.88
            swScale = lerp(1.36, 0.56, easeOutCubic(cp))
            swRot = 180 + cp * 260
          } else {
            const fp = invLerp(T_FLIP_WHIP, T_IMPACT_CLIMAX + 0.36, t)
            swOp = (1 - smooth5(invLerp(0.45, 1.0, fp))) * 0.96
            swScale = lerp(0.56, 1.56, easeOutExpo(fp))
            swRot = 440 + fp * 340
          }
        }

        swirlWrapRef.current.style.opacity = clamp01(swOp).toFixed(4)
        swirlWrapRef.current.style.transform = `scale3d(${swScale.toFixed(4)}, ${swScale.toFixed(4)}, 1)`
        swirlImgRef.current.style.transform = `rotate(${(swRot % 360).toFixed(2)}deg)`
      }

      // Razor Light Fissure Rift
      if (riftRef.current) {
        if (t < 4.98 || t > 5.75) {
          riftRef.current.style.opacity = "0"
        } else {
          const rp = invLerp(4.98, 5.75, t)
          const rOp = Math.sin(Math.pow(rp, 0.6) * Math.PI)
          const sy = rp < 0.42 ? easeOutExpo(rp / 0.42) * 1.15 : lerp(1.15, 0.3, (rp - 0.42) / 0.58)
          const sx = rp < 0.45 ? lerp(0.16, 1.45, rp / 0.45) : lerp(1.45, 0.04, (rp - 0.45) / 0.55)
          riftRef.current.style.opacity = clamp01(rOp).toFixed(4)
          riftRef.current.style.transform = `scale3d(${sx.toFixed(3)}, ${sy.toFixed(3)}, 1)`
        }
      }

      // Hairline Arrival Lock Ring
      if (impactShockRef.current) {
        if (t < 5.52 || t > 6.2) {
          impactShockRef.current.style.opacity = "0"
        } else {
          const sp = invLerp(5.52, 6.2, t)
          const sOp = (1 - smooth3(sp)) * 0.85
          const sSc = lerp(0.28, 1.48, easeOutCubic(sp))
          impactShockRef.current.style.opacity = sOp.toFixed(4)
          impactShockRef.current.style.transform = `scale3d(${sSc.toFixed(4)}, ${sSc.toFixed(4)}, 1)`
        }
      }

      // Razor-Sleek Star-Flare & Geometric Glint Climax Burst
      if (crystalBurstRef.current) {
        if (t < T_IMPACT_CLIMAX - 0.04 || t > T_SETTLED) {
          crystalBurstRef.current.style.opacity = "0"
        } else {
          const bp = invLerp(T_IMPACT_CLIMAX - 0.04, T_SETTLED, t)
          const bOp = bp < 0.14 ? bp / 0.14 : 1 - smooth5((bp - 0.14) / 0.86)
          const bSc = lerp(0.28, 1.56, easeOutExpo(bp))
          const bRot = lerp(-10, 12, bp)
          crystalBurstRef.current.style.opacity = clamp01(bOp).toFixed(4)
          crystalBurstRef.current.style.transform = `scale3d(${bSc.toFixed(4)}, ${bSc.toFixed(4)}, 1) rotate(${bRot.toFixed(2)}deg)`
        }
      }

      // Soft Atmospheric Rarity Bloom (clean radial gradient, zero clunky ray brushes)
      if (haloRef.current) {
        const warmup = smooth5(invLerp(3.95, 5.15, t)) * 0.36
        const chargeGlow =
          t >= T_CARD_CHARGE && t < T_FLIP_WHIP
            ? smooth3(invLerp(T_CARD_CHARGE, T_FLIP_WHIP, t)) * 0.32
            : 0
        const burstGlow =
          t >= T_IMPACT_CLIMAX - 0.08
            ? smooth5(invLerp(T_IMPACT_CLIMAX - 0.08, T_IMPACT_CLIMAX + 0.45, t)) * 0.52
            : 0
        const hOp = clamp01(warmup + chargeGlow + burstGlow)
        const hSc =
          0.5 +
          smooth3(invLerp(3.95, 5.2, t)) * 0.32 +
          (t >= T_IMPACT_CLIMAX - 0.08
            ? easeOutBack(invLerp(T_IMPACT_CLIMAX - 0.08, T_SETTLED, t), 1.1) * 0.42
            : 0)
        haloRef.current.style.opacity = hOp.toFixed(4)
        haloRef.current.style.transform = `scale3d(${hSc.toFixed(4)}, ${hSc.toFixed(4)}, 1)`
      }

      // Card Motion Envelope + 3D Spin Flip
      if (cardMotionRef.current && cardFlipRef.current) {
        if (t < T_CARD_LAUNCH) {
          cardMotionRef.current.style.opacity = "0"
          cardMotionRef.current.style.transform = "translate3d(0, 12px, -320px) scale3d(0.06, 0.06, 1)"
          cardFlipRef.current.style.transform = "rotateY(-382deg)"
          if (cardEdgeRef.current) cardEdgeRef.current.style.opacity = "0"
          if (cardFlashRef.current) cardFlashRef.current.style.opacity = "0"
        } else if (t < T_CARD_CHARGE) {
          const p = invLerp(T_CARD_LAUNCH, T_CARD_CHARGE, t)
          const op = clamp01(p / 0.16)
          const scaleBack = easeOutBack(invLerp(0, 0.68, p), 1.55)
          const settleScale = p < 0.68 ? lerp(0.08, 1.0, scaleBack) : lerp(1.0, 1.01, smooth3((p - 0.68) / 0.32))

          const ty = lerp(18, 0, easeOutCubic(p)) - Math.sin(p * Math.PI) * 10
          const tz = lerp(-340, 0, easeOutCubic(p))
          const rz = lerp(-18, -1.5, easeOutBack(p, 1.15))

          const yaw = lerp(-382, -16, easeOutExpo(p))
          const pitch = lerp(30, 3, easeOutCubic(p)) - Math.sin(p * Math.PI) * 6

          cardMotionRef.current.style.opacity = op.toFixed(4)
          cardMotionRef.current.style.transform = `translate3d(0, ${ty.toFixed(2)}px, ${tz.toFixed(2)}px) scale3d(${settleScale.toFixed(4)}, ${settleScale.toFixed(4)}, 1) rotateZ(${rz.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg)`

          const rad = (yaw * Math.PI) / 180
          if (cardEdgeRef.current) {
            const edgeVis = Math.pow(Math.abs(Math.sin(rad)), 3.0) * op
            cardEdgeRef.current.style.opacity = edgeVis.toFixed(4)
            cardEdgeRef.current.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }
          if (cardFlashRef.current) cardFlashRef.current.style.opacity = "0"
        } else if (t < T_FLIP_WHIP) {
          const cp = invLerp(T_CARD_CHARGE, T_FLIP_WHIP, t)
          const cEase = smooth3(cp)
          const shakeAmp = Math.pow(cp, 1.8) * 2.4
          const sx = Math.sin(t * 78) * shakeAmp
          const sy = Math.cos(t * 63) * shakeAmp * 0.7

          const sc = lerp(1.01, 0.88, cEase)
          const rz = lerp(-1.5, -5.5, cEase)
          const yaw = lerp(-16, -44, cEase)
          const pitch = lerp(3, 12, cEase)

          cardMotionRef.current.style.opacity = "1"
          cardMotionRef.current.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, ${(-32 * cEase).toFixed(2)}px) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1) rotateZ(${rz.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg)`
          if (cardEdgeRef.current) {
            const rad = (yaw * Math.PI) / 180
            cardEdgeRef.current.style.opacity = Math.pow(Math.abs(Math.sin(rad)), 3.0).toFixed(4)
            cardEdgeRef.current.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }
          if (cardFlashRef.current) {
            cardFlashRef.current.style.opacity = (Math.pow(cp, 2) * 0.28).toFixed(4)
          }
        } else {
          const fp = invLerp(T_FLIP_WHIP, T_SETTLED, t)
          const climaxFrac = (T_IMPACT_CLIMAX - T_FLIP_WHIP) / (T_SETTLED - T_FLIP_WHIP)

          let yaw: number
          let sc: number
          let pitch: number
          let rz: number

          if (fp < climaxFrac) {
            const wp = fp / climaxFrac
            const wCurve = Math.pow(wp, 1.15)
            yaw = lerp(-44, 452, wCurve)
            sc = lerp(0.88, 1.18, smooth3(wp))
            pitch = lerp(12, -8, wp)
            rz = lerp(-5.5, 3.5, wp)
          } else {
            const sp = (fp - climaxFrac) / (1 - climaxFrac)
            const sCurve = easeOutBack(sp, 0.95)
            yaw = lerp(452, 540, sCurve)
            const punch = Math.sin(clamp01(sp / 0.55) * Math.PI) * 0.14 * (1 - sp * 0.7)
            sc = lerp(1.18, 1.04, easeOutCubic(sp)) + punch
            pitch = lerp(-8, 0, easeOutCubic(sp))
            rz = lerp(3.5, 0, easeOutBack(sp, 1.1))
          }

          const tz = fp < climaxFrac ? lerp(-32, 0, easeOutCubic(fp / climaxFrac)) : 0
          cardMotionRef.current.style.opacity = "1"
          cardMotionRef.current.style.transform = `translate3d(0, 0, ${tz.toFixed(2)}px) scale3d(1, 1, 1) rotateZ(${rz.toFixed(3)}deg)`
          cardFlipRef.current.style.transform = `rotateY(${yaw.toFixed(2)}deg) rotateX(${pitch.toFixed(2)}deg) scale3d(${sc.toFixed(4)}, ${sc.toFixed(4)}, 1)`

          const rad = (yaw * Math.PI) / 180
          if (cardEdgeRef.current) {
            const edgeVis = Math.pow(Math.abs(Math.sin(rad)), 3.0) * (fp < 0.92 ? 1 : 0)
            cardEdgeRef.current.style.opacity = edgeVis.toFixed(4)
            cardEdgeRef.current.style.transform = "translate3d(-50%, 0, 0) rotateY(90deg)"
          }

          if (cardFlashRef.current) {
            const flashAfter =
              t >= T_IMPACT_CLIMAX - 0.03
                ? Math.exp(-Math.max(0, t - (T_IMPACT_CLIMAX - 0.03)) * 8.5) * 0.95
                : Math.pow(Math.max(0, Math.sin(rad)), 4) * 0.45
            cardFlashRef.current.style.opacity = clamp01(flashAfter).toFixed(4)
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick)
    }

    rafRef.current = requestAnimationFrame(tick)

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
      if (rareTimeoutRef.current !== null) window.clearTimeout(rareTimeoutRef.current)
    }
  }, [applySettledFrame, isHighRarity, playSound, triggerBurstAudio])

  const handleSkipToReveal = useCallback(() => {
    if (actRef.current === "settled") return
    skippedRef.current = true
    setSkipped(true)
    actRef.current = "settled"
    setAct("settled")
    burstTriggeredRef.current = true
    setRadianceBurst(true)
    triggerBurstAudio()
    applySettledFrame(0)
  }, [applySettledFrame, triggerBurstAudio])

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
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: `${12 + ((i * 29) % 76)}%`,
        top: `${22 + ((i * 37) % 62)}%`,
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
      aria-label={`Triệu hồi anh hùng ${result.name}`}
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
                ? `radial-gradient(circle at 50% 50%, ${rarityHex}1a 0%, rgba(10,14,24,0.16) 52%, rgba(5,7,14,0.66) 100%)`
                : inFlight
                ? "radial-gradient(ellipse 46% 52% at 50% 53%, rgba(255,244,210,0.06) 0%, rgba(10,14,24,0.22) 56%, rgba(4,6,12,0.78) 100%)"
                : "radial-gradient(circle at 50% 50%, rgba(255,242,205,0.06) 0%, rgba(10,14,24,0.20) 54%, rgba(5,7,14,0.70) 100%)",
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
                      ? `radial-gradient(circle, #ffffff 0%, ${rarityHex}cc 45%, transparent 75%)`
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
        <div className="absolute inset-x-0 top-[47%] landscape:top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
          {/* Pure Atmospheric Radial Bloom (clean minimalist light field, zero old-RPG rays) */}
          <div
            ref={haloRef}
            aria-hidden
            className="absolute rounded-full will-change-transform"
            style={{
              width: "clamp(340px, 66vmin, 680px)",
              height: "clamp(340px, 66vmin, 680px)",
              opacity: skipped ? 0.88 : 0,
              background: radianceBurst
                ? `radial-gradient(circle, rgba(255,253,245,0.72) 0%, ${rarityHex}5c 28%, ${rarityHex}1f 54%, transparent 74%)`
                : "radial-gradient(circle, rgba(255,250,235,0.62) 0%, rgba(125,211,252,0.28) 38%, transparent 70%)",
            }}
          />

          {/* Outer Subtle Counter-Rotating Harmonic Astrolabe Ring */}
          <div
            ref={outerRingWrapRef}
            aria-hidden
            className="cath-radial-mask-wide absolute flex items-center justify-center will-change-transform"
            style={{
              width: "clamp(340px, 66vmin, 660px)",
              height: "clamp(340px, 66vmin, 660px)",
              mixBlendMode: "screen",
              opacity: skipped ? (isHighRarity ? 0.34 : 0.22) : 0,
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
              width: "clamp(290px, 56vmin, 540px)",
              height: "clamp(290px, 56vmin, 540px)",
              mixBlendMode: "screen",
              opacity: skipped ? (isHighRarity ? 0.78 : 0.60) : 0,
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

          {/* Sleek Champagne-Gold & Cyan Silk-Light Ribbons */}
          {!skipped && (
            <div
              ref={swirlWrapRef}
              aria-hidden
              className="cath-radial-mask-wide absolute flex items-center justify-center will-change-transform z-10"
              style={{
                width: "clamp(320px, 62vmin, 620px)",
                height: "clamp(320px, 62vmin, 620px)",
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

          {/* Sleek Star-Flare & Geometric Diamond Climax Burst */}
          {!skipped && (
            <div
              ref={crystalBurstRef}
              aria-hidden
              className="cath-radial-mask-wide absolute flex items-center justify-center pointer-events-none z-30 will-change-transform"
              style={{
                width: "clamp(370px, 76vmin, 780px)",
                height: "clamp(370px, 76vmin, 780px)",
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

          {/* Physical 3D Modern Minimalist Summoning Card (5:8 Chamfered Obsidian & Champagne-Gold) */}
          <div
            ref={cardMotionRef}
            className="relative z-20 cath-card-size cath-card-perspective will-change-transform"
            style={{ opacity: skipped ? 1 : 0 }}
          >
            {/* Dazzling Climax Light Flash */}
            {!skipped && (
              <div
                ref={cardFlashRef}
                aria-hidden
                className="absolute -inset-10 rounded-full pointer-events-none z-30"
                style={{
                  mixBlendMode: "screen",
                  opacity: 0,
                  background: `radial-gradient(circle at center, rgba(255,254,248,0.96) 0%, ${rarityHex}b8 30%, transparent 66%)`,
                }}
              />
            )}

            <div
              ref={cardFlipRef}
              className="relative w-full h-full cath-card-3d"
              style={{
                transform: skipped
                  ? "rotateY(180deg) scale3d(1.04, 1.04, 1)"
                  : "rotateY(-382deg)",
              }}
            >
              {/* Sleek Satin Champagne-Gold 3D Bevel Spine at 90-deg */}
              {!skipped && (
                <div
                  ref={cardEdgeRef}
                  aria-hidden
                  className="pointer-events-none absolute top-[4%] bottom-[4%] left-1/2 w-[9px] rounded-full"
                  style={{
                    opacity: 0,
                    transform: "translate3d(-50%, 0, 0) rotateY(90deg)",
                    background:
                      "linear-gradient(180deg, #988055 0%, #fff7e2 34%, #d6be8c 50%, #fffaf0 70%, #7d6842 100%)",
                    boxShadow: "0 0 18px rgba(255, 245, 214, 0.85)",
                  }}
                />
              )}

              {/* BACK FACE (Modern LoL Hextech/Star Rail Chamfered Obsidian Card Back) */}
              <div
                className="cath-card-face"
                style={{
                  filter: "drop-shadow(0 20px 38px rgba(0,0,0,0.82))",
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
                  <div className="w-full h-full rounded-xl border border-[#e3c992]/60 bg-[#0b1220] flex items-center justify-center">
                    <Sparkles className="size-8 text-[#e3c992]" />
                  </div>
                )}
              </div>

              {/* FRONT FACE (Modern Minimalist Smoked Obsidian & Hairline Champagne-Gold Frame) */}
              <div
                className="cath-card-face cath-card-face--front"
                style={{
                  filter: `drop-shadow(0 22px 44px rgba(0,0,0,0.86)) drop-shadow(0 0 28px ${rarityHex}42)`,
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
                  <div className="absolute inset-0 rounded-xl bg-[#0b111e] border border-[#d6be8c]/75" />
                )}

                {/* Subtle inner rarity atmospheric glow (never heavy/cluttered) */}
                <div
                  aria-hidden
                  className="absolute inset-[7%] pointer-events-none opacity-45"
                  style={{
                    background: `radial-gradient(circle at 50% 44%, ${rarityHex}4a 0%, transparent 68%)`,
                  }}
                />

                {/* Crisp diagonal specular holo sweep on reveal */}
                {!skipped && radianceBurst && (
                  <div
                    aria-hidden
                    className="cath-anim absolute inset-[7%] pointer-events-none overflow-hidden rounded-lg"
                  >
                    <div
                      className="cath-anim absolute inset-y-0 w-1/2"
                      style={{
                        background:
                          "linear-gradient(108deg, transparent 10%, rgba(255,250,235,0.45) 50%, transparent 90%)",
                        animation: "kf-cath-sheen 0.95s ease-out 0.04s forwards",
                      }}
                    />
                  </div>
                )}

                {/* Clean Modern Editorial Hero Showcase Inside Smoked Obsidian Glass */}
                <div className="relative z-10 w-full h-full flex flex-col items-center justify-between px-[12%] pt-[13%] pb-[12%] text-center">
                  {/* Minimalist Geometric Diamond Tier Indicator */}
                  <div
                    className="w-full flex items-center justify-center gap-2"
                    aria-label={`Độ hiếm ${RARITY_LABEL[result.rarity]}`}
                  >
                    <span
                      aria-hidden
                      className="h-px flex-1 max-w-[26px]"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${rarityHex}88)`,
                      }}
                    />
                    <div className="flex items-center justify-center gap-1.5">
                      {Array.from({ length: diamondCount }, (_, i) => (
                        <span
                          key={i}
                          className="block size-[6px] sm:size-[7px] rotate-45"
                          style={{
                            background: i === Math.floor(diamondCount / 2) ? "#fffaf0" : rarityHex,
                            boxShadow: `0 0 8px ${rarityHex}`,
                          }}
                        />
                      ))}
                    </div>
                    <span
                      aria-hidden
                      className="h-px flex-1 max-w-[26px]"
                      style={{
                        background: `linear-gradient(90deg, ${rarityHex}88, transparent)`,
                      }}
                    />
                  </div>

                  {/* Generous Minimalist Hairline Portrait Medallion */}
                  <div className="relative w-[78%] aspect-square flex items-center justify-center">
                    {/* Precision thin outer concentric ring */}
                    <div
                      aria-hidden
                      className="absolute -inset-2 rounded-full border pointer-events-none"
                      style={{ borderColor: `${rarityHex}44` }}
                    />
                    <div
                      className="relative w-full h-full rounded-full p-[2px]"
                      style={{
                        background: `linear-gradient(145deg, rgba(255,248,230,0.92) 0%, ${rarityHex} 55%, rgba(145,120,76,0.85) 100%)`,
                        boxShadow: `0 0 24px ${rarityHex}55`,
                      }}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-[#101726] flex items-center justify-center">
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
                          <span className="font-fantasy text-2xl sm:text-3xl font-black text-[#f4ead2]">
                            {result.name.slice(0, 1)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Sleek Minimalist Typography Lockup */}
                  <div className="w-full flex flex-col items-center gap-1">
                    <div
                      aria-hidden
                      className="w-12 h-px mb-0.5"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${rarityHex}99, transparent)`,
                      }}
                    />
                    <p
                      className={cn(
                        "font-sans text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] uppercase",
                        RARITY_TEXT_CLASS[result.rarity],
                      )}
                    >
                      {RARITY_LABEL[result.rarity]}
                    </p>
                    <h2 className="font-fantasy text-sm sm:text-base md:text-[17px] font-bold tracking-[0.02em] text-[#f9f5eb] leading-snug line-clamp-2 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                      {result.name}
                    </h2>
                  </div>
                </div>
              </div>
            </div>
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

      {/* Settled Minimalist Luxury Continue CTA */}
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
            className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-[#f5e7c4]/70 bg-gradient-to-b from-[#f9f1de] to-[#dcc084] px-7 py-2.5 text-sm font-semibold tracking-wide text-[#141824] shadow-[0_12px_32px_rgba(0,0,0,0.72)] hover:brightness-105 active:scale-95 transition-transform cursor-pointer min-h-[44px]"
          >
            <span>Tiếp Tục</span>
            <ChevronRight className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}

export { GemTenCathedralReveal } from "./gem-ten-summon-cutscene"
