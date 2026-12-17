"use client"

import { useEffect, useRef } from "react"
import type { CelestialDomainAmbientKind, CelestialDomainSpec } from "@/lib/game/vfx/celestial-domains"
import { getGameSettings } from "@/lib/game/settings"
import { cn } from "@/lib/utils"

interface AmbientParticle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  rot: number
  vRot: number
  swayPhase: number
  swaySpeed: number
  swayAmp: number
  flipPhase: number
  flipSpeed: number
  color: string
  alpha: number
  glyph: number
}

function isReducedMotionOrDisabled(): boolean {
  if (typeof window === "undefined") return true
  const s = getGameSettings()
  if (!s.animations) return true
  if (s.graphicsQuality === "low" || document.documentElement.classList.contains("perf-mode")) return false
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

function isPerfMode(): boolean {
  const s = getGameSettings()
  return (
    s.graphicsQuality === "low" ||
    (typeof document !== "undefined" && document.documentElement.classList.contains("perf-mode"))
  )
}

function spawnDomainParticle(
  kind: CelestialDomainAmbientKind,
  colors: string[],
  w: number,
  h: number,
  spreadRandomY: boolean,
): AmbientParticle {
  const color = colors[Math.floor(Math.random() * colors.length)] ?? "#86efac"
  const glyph = Math.floor(Math.random() * 16)

  switch (kind) {
    case "world_tree_leaves":
      return {
        x: Math.random() * (w * 1.15) - w * 0.05,
        y: spreadRandomY ? Math.random() * h : -20 - Math.random() * (h * 0.35),
        vx: -0.6 - Math.random() * 1.1,
        vy: 1.15 + Math.random() * 1.45,
        size: 7 + Math.random() * 8.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.055,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.025 + Math.random() * 0.03,
        swayAmp: 0.9 + Math.random() * 1.4,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.05 + Math.random() * 0.06,
        color,
        alpha: 0.72 + Math.random() * 0.25,
        glyph,
      }
    case "dawn_feathers":
      return {
        x: Math.random() * w,
        y: spreadRandomY ? Math.random() * h : h + 16 + Math.random() * (h * 0.25),
        vx: (Math.random() - 0.3) * 0.85,
        vy: -(1.0 + Math.random() * 1.35),
        size: 7 + Math.random() * 9,
        rot: -0.4 + (Math.random() - 0.5) * 0.7,
        vRot: (Math.random() - 0.5) * 0.028,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.025 + Math.random() * 0.025,
        swayAmp: 0.8 + Math.random() * 1.2,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.04 + Math.random() * 0.05,
        color,
        alpha: 0.68 + Math.random() * 0.28,
        glyph,
      }
    case "blood_petals":
      return {
        x: Math.random() * (w * 1.2) - w * 0.1,
        y: spreadRandomY ? Math.random() * h : -18 - Math.random() * (h * 0.3),
        vx: -1.6 - Math.random() * 1.9,
        vy: 1.3 + Math.random() * 1.7,
        size: 6.5 + Math.random() * 8,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.075,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.03 + Math.random() * 0.035,
        swayAmp: 1.1 + Math.random() * 1.5,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.06 + Math.random() * 0.06,
        color,
        alpha: 0.72 + Math.random() * 0.26,
        glyph,
      }
    case "cosmic_stardust":
      return {
        x: Math.random() * w,
        y: Math.random() * h,
        vx: -1.1 - Math.random() * 1.6,
        vy: 0.4 + Math.random() * 1.1,
        size: 4 + Math.random() * 6.5,
        rot: Math.random() * Math.PI,
        vRot: 0.02 + Math.random() * 0.04,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.04 + Math.random() * 0.04,
        swayAmp: 0.4,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.07 + Math.random() * 0.06,
        color,
        alpha: 0.65 + Math.random() * 0.35,
        glyph,
      }
    case "cyber_glyphs":
      return {
        x: Math.random() * w,
        y: spreadRandomY ? Math.random() * h : -20 - Math.random() * (h * 0.35),
        vx: 0,
        vy: 2.6 + Math.random() * 2.8,
        size: 6 + Math.random() * 6,
        rot: 0,
        vRot: 0,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.06,
        swayAmp: 0,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.08,
        color,
        alpha: 0.62 + Math.random() * 0.34,
        glyph,
      }
    case "toxic_spores":
      return {
        x: Math.random() * w,
        y: spreadRandomY ? Math.random() * h : h + 16 + Math.random() * (h * 0.2),
        vx: (Math.random() - 0.5) * 0.7,
        vy: -(0.85 + Math.random() * 1.15),
        size: 4.5 + Math.random() * 7.5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.03,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.03 + Math.random() * 0.025,
        swayAmp: 1.0 + Math.random() * 1.2,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.05,
        color,
        alpha: 0.6 + Math.random() * 0.35,
        glyph,
      }
    case "phantom_shards":
    default:
      return {
        x: Math.random() * (w * 1.2) - w * 0.1,
        y: Math.random() * h,
        vx: -2.8 - Math.random() * 2.6,
        vy: 0.8 + Math.random() * 1.4,
        size: 6 + Math.random() * 8,
        rot: -0.35,
        vRot: (Math.random() - 0.5) * 0.04,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.04,
        swayAmp: 0.6,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.07,
        color,
        alpha: 0.66 + Math.random() * 0.3,
        glyph,
      }
  }
}

function drawDomainParticle(
  ctx: CanvasRenderingContext2D,
  p: AmbientParticle,
  kind: CelestialDomainAmbientKind,
  globalFade: number,
) {
  const alpha = Math.max(0, Math.min(1, p.alpha * globalFade))
  if (alpha <= 0.01) return

  ctx.save()
  ctx.translate(p.x, p.y)
  ctx.globalAlpha = alpha

  if (kind === "world_tree_leaves") {
    const flip = Math.max(0.24, Math.abs(Math.cos(p.flipPhase)))
    ctx.rotate(p.rot)
    ctx.scale(1, flip)
    const s = p.size
    ctx.beginPath()
    ctx.moveTo(-s, 0)
    ctx.quadraticCurveTo(0, -s * 0.72, s, 0)
    ctx.quadraticCurveTo(0, s * 0.72, -s, 0)
    ctx.closePath()
    ctx.fillStyle = p.color
    ctx.fill()
    // Crisp central leaf vein + soft highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)"
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(-s * 0.75, 0)
    ctx.lineTo(s * 0.75, 0)
    ctx.stroke()
  } else if (kind === "dawn_feathers") {
    const flip = Math.max(0.28, Math.abs(Math.cos(p.flipPhase)))
    ctx.rotate(p.rot)
    ctx.scale(1, flip)
    const s = p.size * 1.25
    ctx.beginPath()
    ctx.moveTo(-s, 0)
    ctx.quadraticCurveTo(-s * 0.1, -s * 0.44, s, 0)
    ctx.quadraticCurveTo(s * 0.1, s * 0.32, -s, 0)
    ctx.closePath()
    ctx.fillStyle = p.color
    ctx.fill()
    ctx.strokeStyle = "#ffffff"
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(-s * 0.9, 0)
    ctx.lineTo(s * 0.75, 0)
    ctx.stroke()
  } else if (kind === "blood_petals") {
    const flip = Math.max(0.26, Math.abs(Math.cos(p.flipPhase)))
    ctx.rotate(p.rot)
    ctx.scale(1, flip)
    const s = p.size
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.7)
    ctx.bezierCurveTo(s * 0.85, -s * 0.85, s * 0.95, s * 0.4, 0, s * 0.9)
    ctx.bezierCurveTo(-s * 0.95, s * 0.4, -s * 0.85, -s * 0.85, 0, -s * 0.7)
    ctx.closePath()
    ctx.fillStyle = p.color
    ctx.fill()
  } else if (kind === "cosmic_stardust") {
    ctx.globalCompositeOperation = "lighter"
    const s = p.size * (0.75 + 0.3 * Math.sin(p.flipPhase))
    ctx.rotate(p.rot)
    ctx.beginPath()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const r = i % 2 === 0 ? s * 1.35 : s * 0.35
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    ctx.closePath()
    ctx.fillStyle = p.color
    ctx.fill()
  } else if (kind === "cyber_glyphs") {
    ctx.globalCompositeOperation = "lighter"
    const s = p.size
    ctx.fillStyle = p.color
    if (p.glyph % 3 === 0) {
      ctx.fillRect(-1.5, -s * 2.2, 3, s * 4.2)
    } else if (p.glyph % 3 === 1) {
      ctx.strokeStyle = p.color
      ctx.lineWidth = 1.6
      ctx.strokeRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1)
    } else {
      ctx.beginPath()
      ctx.moveTo(-s * 0.6, -s * 0.4)
      ctx.lineTo(0, s * 0.45)
      ctx.lineTo(s * 0.6, -s * 0.4)
      ctx.strokeStyle = p.color
      ctx.lineWidth = 1.8
      ctx.stroke()
    }
  } else if (kind === "toxic_spores") {
    ctx.globalCompositeOperation = "lighter"
    const s = p.size * (0.8 + 0.25 * Math.sin(p.flipPhase))
    ctx.beginPath()
    ctx.arc(0, 0, s, 0, Math.PI * 2)
    ctx.fillStyle = p.color
    ctx.globalAlpha = alpha * 0.45
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, s * 0.48, 0, Math.PI * 2)
    ctx.fillStyle = "#ecfccb"
    ctx.globalAlpha = alpha * 0.9
    ctx.fill()
  } else {
    // phantom_shards
    ctx.globalCompositeOperation = "lighter"
    ctx.rotate(p.rot)
    const s = p.size
    ctx.beginPath()
    ctx.moveTo(s * 1.8, 0)
    ctx.lineTo(0, -s * 0.35)
    ctx.lineTo(-s * 1.6, 0)
    ctx.lineTo(0, s * 0.35)
    ctx.closePath()
    ctx.fillStyle = p.color
    ctx.fill()
  }

  ctx.restore()
}

export function CelestialDomainBackdrop({
  spec,
  phase,
}: {
  spec: CelestialDomainSpec | null
  phase: "impact_flash" | "domain" | "fading"
}) {
  if (!spec) return null

  return (
    <div
      aria-hidden="true"
      data-celestial-domain={spec.heroId}
      data-celestial-phase={phase}
      className={cn(
        "pointer-events-none absolute inset-0 z-[2] overflow-hidden select-none bg-[#070a12] transition-opacity ease-out",
        phase === "fading" ? "opacity-0 duration-500" : "opacity-100 duration-300",
      )}
    >
      <img
        src={spec.bgSrc}
        alt={spec.domainName}
        referrerPolicy="no-referrer"
        className="celestial-domain-bg-img w-full h-full object-cover object-center opacity-100"
      />
      {/* Balanced edge vignette scrim so full-map domain artwork stays vibrant behind unit cards */}
      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(180deg, ${spec.scrimTopColor} 0%, rgba(4, 6, 12, 0.04) 45%, ${spec.scrimBottomColor} 100%)`,
        }}
      />
    </div>
  )
}

export function CelestialImpactFrameBurst({
  spec,
  active,
}: {
  spec: CelestialDomainSpec | null
  active: boolean
}) {
  if (!spec || !active) return null

  return (
    <div
      aria-hidden="true"
      data-celestial-impact-frame="true"
      className="celestial-impact-frame pointer-events-none fixed inset-0 z-[48] overflow-hidden"
    >
      {/* Brief monochrome ink-contrast snap + hero-colored light flash */}
      <div
        className="celestial-impact-contrast absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 48%, #ffffff 0%, ${spec.impactFlashColor}e6 42%, ${spec.impactRimColor}b3 78%, rgba(4, 6, 16, 0.96) 100%)`,
        }}
      />
      <div
        className="celestial-impact-ring absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-4"
        style={{
          width: "120vmax",
          height: "120vmax",
          borderColor: spec.impactRimColor,
          boxShadow: `0 0 64px ${spec.impactFlashColor}, inset 0 0 64px ${spec.impactFlashColor}`,
        }}
      />
    </div>
  )
}

export function CelestialAmbientCanvas({
  spec,
  phase,
}: {
  spec: CelestialDomainSpec | null
  phase: "impact_flash" | "domain" | "fading"
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<AmbientParticle[]>([])
  const phaseRef = useRef(phase)
  const specRef = useRef(spec)

  phaseRef.current = phase
  specRef.current = spec

  useEffect(() => {
    const c = canvasRef.current
    if (!c || !spec || isReducedMotionOrDisabled()) return

    const ctx = c.getContext("2d", { alpha: true })
    if (!ctx) return

    let dpr = 1
    let cssW = window.innerWidth || 1280
    let cssH = window.innerHeight || 720

    const syncCanvas = () => {
      const perf = isPerfMode()
      dpr = perf ? 1 : Math.min(window.devicePixelRatio || 1, 1.25)
      cssW = Math.max(1, c.clientWidth || window.innerWidth || 1280)
      cssH = Math.max(1, c.clientHeight || window.innerHeight || 720)
      const tw = Math.round(cssW * dpr)
      const th = Math.round(cssH * dpr)
      if (c.width !== tw || c.height !== th) {
        c.width = tw
        c.height = th
      }
    }

    syncCanvas()
    const ro = new ResizeObserver(syncCanvas)
    ro.observe(c)

    const perf = isPerfMode()
    const targetCount = perf ? Math.ceil(spec.particleCount * 0.45) : spec.particleCount
    particlesRef.current = Array.from({ length: targetCount }, () =>
      spawnDomainParticle(spec.ambientKind, spec.particleColors, cssW, cssH, true),
    )

    let rafId = 0
    let fade = 0
    let lastMs = performance.now()

    const tick = (now: number) => {
      const curSpec = specRef.current
      if (!curSpec || !c.isConnected) return
      const dt = Math.min(2.4, Math.max(0.4, (now - lastMs) / 16.67))
      lastMs = now

      if (phaseRef.current === "fading") {
        fade = Math.max(0, fade - 0.045 * dt)
      } else {
        fade = Math.min(1, fade + 0.09 * dt)
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, cssW, cssH)

      const list = particlesRef.current
      for (let i = 0; i < list.length; i++) {
        const pt = list[i]
        pt.swayPhase += pt.swaySpeed * dt
        pt.flipPhase += pt.flipSpeed * dt
        pt.rot += pt.vRot * dt
        pt.x += (pt.vx + Math.sin(pt.swayPhase) * pt.swayAmp) * dt
        pt.y += pt.vy * dt

        // Respawn cleanly when particle drifts past any edge
        if (
          pt.y > cssH + 36 ||
          pt.y < -48 ||
          pt.x < -56 ||
          pt.x > cssW + 56
        ) {
          list[i] = spawnDomainParticle(
            curSpec.ambientKind,
            curSpec.particleColors,
            cssW,
            cssH,
            false,
          )
          // For horizontal/diagonal storm shards & stardust, wrap to opposite side cleanly
          if (curSpec.ambientKind === "phantom_shards" || curSpec.ambientKind === "cosmic_stardust") {
            if (pt.x < -48) {
              list[i].x = cssW + 24
              list[i].y = Math.random() * cssH
            }
          }
        }

        drawDomainParticle(ctx, list[i], curSpec.ambientKind, fade)
      }

      if (phaseRef.current !== "fading" || fade > 0.01) {
        rafId = requestAnimationFrame(tick)
      }
    }

    rafId = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      particlesRef.current = []
    }
  }, [spec])

  if (!spec || isReducedMotionOrDisabled()) return null

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-celestial-ambient={spec.ambientKind}
      className="pointer-events-none fixed inset-0 w-full h-full z-[39]"
    />
  )
}
