"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/lib/utils"

interface MobaHpBarProps {
  unitUid: string
  hp: number
  hpMax: number
  shieldHp?: number
  isPlayer?: boolean
  isBoss?: boolean
  className?: string
}

interface TickLayer {
  step: number
  isDecade: boolean
  periodPx: number
  opacity: number
  widthPx: number
  heightPct: number
  rimColor: string | null
}

const MIN_TICK_PX = 3.2
const FULL_TICK_PX = 8.5

function fmtTickStep(v: number): string {
  if (v >= 1_000_000_000) {
    const n = v / 1_000_000_000
    return `${Number.isInteger(n) ? n : n.toFixed(1)}B`
  }
  if (v >= 1_000_000) {
    const n = v / 1_000_000
    return `${Number.isInteger(n) ? n : n.toFixed(1)}M`
  }
  if (v >= 1_000) {
    const n = v / 1_000
    return `${Number.isInteger(n) ? n : n.toFixed(1)}K`
  }
  return `${v}`
}

function getDecadeRimColor(step: number, alpha: number): string | null {
  if (step >= 1_000_000_000) return `rgba(244, 114, 182, ${(alpha * 0.72).toFixed(2)})`
  if (step >= 100_000_000) return `rgba(251, 146, 60, ${(alpha * 0.70).toFixed(2)})`
  if (step >= 1_000_000) return `rgba(251, 191, 36, ${(alpha * 0.68).toFixed(2)})`
  if (step >= 100_000) return `rgba(253, 224, 71, ${(alpha * 0.56).toFixed(2)})`
  if (step >= 10_000) return `rgba(241, 245, 249, ${(alpha * 0.44).toFixed(2)})`
  return null
}

/**
 * Computes nested harmonic TFT-style tick marks (25, 50, 100, 500, 1K, 5K, 10K, ...).
 * Higher max HP produces visibly denser true-scale blocks with exact trailing remainders,
 * smoothly fading out cramped sub-ticks and promoting higher tiers so bars stay legible
 * across extreme HP gaps without hard-coding a fixed segment count.
 */
function computeTftTicks(hpMax: number, trackWidth: number): TickLayer[] {
  if (hpMax <= 0 || trackWidth <= 0) return []

  const candidates: Array<{ step: number; isDecade: boolean; periodPx: number }> = []
  const baseSteps = [25, 50]
  for (const s of baseSteps) {
    if (s < hpMax) {
      const periodPx = (s / hpMax) * trackWidth
      if (periodPx >= MIN_TICK_PX) {
        candidates.push({ step: s, isDecade: false, periodPx })
      }
    }
  }

  let decade = 100
  while (decade < hpMax && Number.isFinite(decade)) {
    const p1 = (decade / hpMax) * trackWidth
    if (p1 >= MIN_TICK_PX) {
      candidates.push({ step: decade, isDecade: true, periodPx: p1 })
    }
    const half = decade * 5
    if (half < hpMax && Number.isFinite(half)) {
      const p5 = (half / hpMax) * trackWidth
      if (p5 >= MIN_TICK_PX) {
        candidates.push({ step: half, isDecade: false, periodPx: p5 })
      }
    }
    decade *= 10
  }

  if (candidates.length === 0) return []

  // Keep up to the 3 coarsest visible tiers (major, mid, minor)
  const visible = candidates.slice(-3)
  const count = visible.length

  return visible.map((c, idx) => {
    const fade = Math.max(0, Math.min(1, (c.periodPx - MIN_TICK_PX) / (FULL_TICK_PX - MIN_TICK_PX)))
    const isCoarsest = idx === count - 1
    const isMid = idx === count - 2

    if (c.isDecade && (isCoarsest || c.periodPx >= 18)) {
      return {
        step: c.step,
        isDecade: true,
        periodPx: c.periodPx,
        opacity: 0.94 * fade,
        widthPx: isCoarsest ? 2 : 1.5,
        heightPct: 100,
        rimColor: getDecadeRimColor(c.step, fade),
      }
    }
    if (isCoarsest || (isMid && c.periodPx >= 12)) {
      return {
        step: c.step,
        isDecade: c.isDecade,
        periodPx: c.periodPx,
        opacity: (c.isDecade ? 0.86 : 0.78) * fade,
        widthPx: c.isDecade ? 1.5 : 1.25,
        heightPct: c.isDecade ? 100 : 78,
        rimColor: c.isDecade ? getDecadeRimColor(c.step, fade * 0.7) : null,
      }
    }
    return {
      step: c.step,
      isDecade: c.isDecade,
      periodPx: c.periodPx,
      opacity: 0.58 * fade,
      widthPx: 1,
      heightPct: 58,
      rimColor: null,
    }
  })
}

/**
 * TFT-inspired dynamic segmented HP bar with delayed white-yellow damage drain trail.
 * - Tick spacing reflects true HP scale across orders of magnitude with exact remainder blocks.
 * - Damage: current HP drops immediately while the lost chunk briefly holds in bright yellow-white
 *   and then drains down to the new HP.
 * - Heal / reset: trail snaps up cleanly with zero lag.
 */
export function MobaHpBar({
  unitUid,
  hp,
  hpMax,
  shieldHp = 0,
  isPlayer = true,
  isBoss = false,
  className,
}: MobaHpBarProps) {
  const hpPct = hpMax > 0 ? Math.max(0, Math.min(100, (hp / hpMax) * 100)) : 0
  const shieldBarPct = hpMax > 0 && shieldHp > 0 ? Math.min(100, (shieldHp / hpMax) * 100) : 0

  const [trailPct, setTrailPct] = useState<number>(hpPct)
  const [trailAnim, setTrailAnim] = useState<boolean>(false)
  const [trailVisible, setTrailVisible] = useState<boolean>(false)
  const [impactFlash, setImpactFlash] = useState<boolean>(false)
  const [trackWidth, setTrackWidth] = useState<number>(() => (isBoss ? 190 : 120))

  const prevUidRef = useRef<string>(unitUid)
  const prevHpPctRef = useRef<number>(hpPct)
  const trackRef = useRef<HTMLDivElement>(null)
  const trailElRef = useRef<HTMLDivElement>(null)
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const drainEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.getBoundingClientRect().width)
      if (w > 0) setTrackWidth(prev => (Math.abs(prev - w) >= 2 ? w : prev))
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current)
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
      if (drainEndTimerRef.current) clearTimeout(drainEndTimerRef.current)
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => {
    const clearTimers = () => {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current)
        holdTimerRef.current = null
      }
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current)
        flashTimerRef.current = null
      }
      if (drainEndTimerRef.current) {
        clearTimeout(drainEndTimerRef.current)
        drainEndTimerRef.current = null
      }
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }

    if (prevUidRef.current !== unitUid) {
      clearTimers()
      prevUidRef.current = unitUid
      prevHpPctRef.current = hpPct
      setTrailAnim(false)
      setTrailVisible(false)
      setImpactFlash(false)
      setTrailPct(hpPct)
      return
    }

    const prevPct = prevHpPctRef.current
    prevHpPctRef.current = hpPct

    if (hpPct < prevPct - 0.05 || (hpPct <= 0 && prevPct > 0)) {
      clearTimers()

      let startPct = prevPct
      if (trackRef.current && trailElRef.current) {
        const trackW = trackRef.current.getBoundingClientRect().width
        const trailW = trailElRef.current.getBoundingClientRect().width
        if (trackW > 0) {
          const visualPct = (trailW / trackW) * 100
          startPct = Math.max(prevPct, Math.min(100, visualPct))
        }
      }

      setTrailAnim(false)
      setTrailVisible(true)
      setTrailPct(startPct)
      setImpactFlash(true)

      flashTimerRef.current = setTimeout(() => {
        setImpactFlash(false)
      }, 220)

      holdTimerRef.current = setTimeout(() => {
        rafRef.current = requestAnimationFrame(() => {
          rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null
            setTrailAnim(true)
            setTrailPct(hpPct)
          })
        })
      }, 460)

      drainEndTimerRef.current = setTimeout(() => {
        drainEndTimerRef.current = null
        setTrailVisible(false)
        setTrailAnim(false)
      }, 460 + 760 + 60)
    } else if (hpPct > prevPct + 0.05) {
      clearTimers()
      setTrailAnim(false)
      setTrailVisible(false)
      setImpactFlash(false)
      setTrailPct(hpPct)
    } else if (hpPct <= 0 && prevPct <= 0) {
      clearTimers()
      setTrailAnim(false)
      setTrailVisible(false)
      setImpactFlash(false)
      setTrailPct(0)
    }
  }, [hpPct, unitUid])

  const { tickStyle, tickLegend } = useMemo(() => {
    const layers = computeTftTicks(hpMax, trackWidth)
    if (layers.length === 0) {
      return { tickStyle: undefined, tickLegend: "" }
    }
    // Render coarsest layer first (top of CSS background stack) so major ticks overwrite minor ticks
    const ordered = layers.slice().reverse()
    const images: string[] = []
    const sizes: string[] = []

    for (const layer of ordered) {
      const p = layer.periodPx
      const w = Math.min(layer.widthPx, Math.max(0.75, p * 0.42))
      const darkStart = Math.max(0, p - w)
      const dark = `rgba(6, 8, 13, ${layer.opacity.toFixed(2)})`

      if (layer.rimColor && p >= 9) {
        const rimStart = Math.max(0, darkStart - 1)
        images.push(
          `repeating-linear-gradient(to right, transparent 0px, transparent ${rimStart.toFixed(2)}px, ${layer.rimColor} ${rimStart.toFixed(2)}px, ${layer.rimColor} ${darkStart.toFixed(2)}px, ${dark} ${darkStart.toFixed(2)}px, ${dark} ${p.toFixed(2)}px)`,
        )
      } else {
        images.push(
          `repeating-linear-gradient(to right, transparent 0px, transparent ${darkStart.toFixed(2)}px, ${dark} ${darkStart.toFixed(2)}px, ${dark} ${p.toFixed(2)}px)`,
        )
      }
      sizes.push(`100% ${layer.heightPct}%`)
    }

    const minorStep = layers[0]?.step
    const majorStep = layers[layers.length - 1]?.step
    const legend = minorStep === majorStep
      ? `Vạch: ${fmtTickStep(minorStep)}`
      : `Vạch: ${fmtTickStep(minorStep)} / ${fmtTickStep(majorStep)}`

    return {
      tickStyle: {
        backgroundImage: images.join(", "),
        backgroundSize: sizes.join(", "),
        backgroundRepeat: "no-repeat",
        backgroundPosition: "left top",
      } as const,
      tickLegend: legend,
    }
  }, [hpMax, trackWidth])

  const hasVisibleTrail = trailVisible || trailPct > hpPct + 0.25
  const barTitle = tickLegend
    ? `${hp.toLocaleString()} / ${hpMax.toLocaleString()} HP · ${tickLegend}`
    : `${hp.toLocaleString()} / ${hpMax.toLocaleString()} HP`

  return (
    <div
      ref={trackRef}
      title={barTitle}
      className={cn(
        "moba-hp-track relative overflow-hidden rounded-[3px]",
        isBoss
          ? "h-2.5 sm:h-3 [@media(max-height:760px)]:!h-2"
          : "h-2 sm:h-2.5 [@media(max-height:760px)]:!h-2",
        className,
      )}
    >
      {/* 1. Delayed White-Yellow Damage Drain Trail */}
      <div
        ref={trailElRef}
        className={cn(
          "moba-hp-trail absolute top-0 left-0 h-full z-[1]",
          impactFlash && "moba-hp-trail--flash",
        )}
        style={{
          width: `${Math.max(hpPct, trailPct)}%`,
          transition: trailAnim
            ? "width 760ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "none",
          opacity: hasVisibleTrail || hpPct > 0 ? 1 : 0,
        }}
      />

      {/* 2. Current HP Fill */}
      <div
        className={cn(
          "relative z-[2] h-full transition-[width] duration-100 ease-out",
          isPlayer ? "moba-hp-fill-ally" : "moba-hp-fill-enemy",
        )}
        style={{ width: `${hpPct}%` }}
      />

      {/* 3. Shield Overlay (kept within [0..hpPct] so it never hides the damage drain trail) */}
      {shieldHp > 0 && (
        <div
          className="absolute top-0 left-0 z-[3] h-full bg-gradient-to-b from-white/90 via-sky-200/80 to-sky-400/80 border-r-2 border-white transition-[width] duration-150"
          style={{ width: `${Math.min(shieldBarPct, hpPct)}%` }}
        />
      )}

      {/* 4. TFT-style True-Scale Nested Tick Dividers */}
      {tickStyle && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[4]"
          style={tickStyle}
        />
      )}
    </div>
  )
}
