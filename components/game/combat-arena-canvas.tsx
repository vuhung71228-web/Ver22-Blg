"use client"

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react"
import type { ProjectileKind, UltCutsceneKind, UltFreezeStyle } from "@/lib/game/vfx/skill-vfx-map"
import { renderUltimateCutscene } from "@/lib/game/vfx/ult-cutscene-renderer"
import { preloadUltSpriteSheet, prewarmUltSpriteTint } from "@/lib/game/vfx/ult-sprites"
import type { VfxEvent } from "@/hooks/use-vfx"
import { getGameSettings } from "@/lib/game/settings"

const PROJECTILE_PALETTE: Record<string, [string, string]> = {
  fireball: ["#f97316", "#fef08a"],
  frost: ["#0ea5e9", "#e0f2fe"],
  venom: ["#22c55e", "#bbf7d0"],
  shadow: ["#a855f7", "#f43f5e"],
  holy: ["#f59e0b", "#fef9c3"],
}

export interface ArenaProjectileRequest {
  kind: ProjectileKind
  fromX: number
  fromY: number
  toX: number
  toY: number
  durationMs?: number
  color?: string
}

export interface ArenaShockwaveRequest {
  x: number
  y: number
  color: string
  maxRadius?: number
}

export interface ArenaEffectRequest {
  event: VfxEvent
  x: number
  y: number
  w?: number
  h?: number
  side?: "player" | "enemy"
  fromX?: number
  fromY?: number
  isCrit?: boolean
  tintColor?: string
}

export interface ArenaFloatingTextRequest {
  x: number
  y: number
  text: string
  color: string
  variant?: "normal" | "crit" | "crit_physical" | "crit_magic" | "crit_true" | "heal" | "dot" | "miss"
}

export interface ArenaUltCutsceneRequest {
  theme: UltCutsceneKind
  freezeStyle?: UltFreezeStyle
  heroUltId?: string
  secondaryColor?: string
  skillId?: string
  targeting?: "enemy" | "ally" | "self" | "all-enemies" | "all-allies"
  color: string
  casterX: number
  casterY: number
  targetX?: number
  targetY?: number
  targets?: Array<{ x: number; y: number }>
  casterSide: "player" | "enemy"
  durationMs?: number
  impactStartRatio?: number
}

export interface CombatArenaCanvasHandle {
  launchProjectile: (req: ArenaProjectileRequest) => void
  spawnShockwave: (req: ArenaShockwaveRequest) => void
  spawnEffect: (req: ArenaEffectRequest) => void
  spawnFloatingText: (req: ArenaFloatingTextRequest) => void
  triggerImpactFlash: (color: string, intensity?: number) => void
  playUltCutscene: (req: ArenaUltCutsceneRequest) => void
}

interface ActiveProjectile {
  kind: ProjectileKind
  fromX: number
  fromY: number
  toX: number
  toY: number
  startMs: number
  durationMs: number
  color: string
  arcOffset: number
  boltPts?: [number, number][]
  detonated?: boolean
}

interface ActiveShockwave {
  x: number
  y: number
  color: string
  startMs: number
  durationMs: number
  maxRadius: number
}

type SlashKind =
  | "crescent"
  | "cross"
  | "flurry"
  | "claws"
  | "fangs"
  | "sky_bolt"
  | "holy_pillar"
  | "void_vortex"
  | "fire_burst"
  | "ice_burst"
  | "earth_crack"
  | "arrow_rain"
  | "shield_hex"
  | "heal_aura"
  | "stun_orbit"
  | "miss_whoosh"
  | "dragon_cone"
  | "cannon_boom"
  | "poison_plume"
  | "death_shatter"
  | "impact_star"

interface ActiveSlashEffect {
  kind: SlashKind
  x: number
  y: number
  scale: number
  dir: number // +1 facing right, -1 facing left
  color: string
  color2: string
  startMs: number
  durationMs: number
  seed: number
  boltPts?: [number, number][]
}

interface ActiveParticle {
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  drag: number
  size: number
  color: string
  shape: "spark" | "dot" | "shard" | "ring" | "ember"
  angle: number
  spin: number
  startMs: number
  durationMs: number
}

interface ActiveFloatingText {
  x: number
  y: number
  vx: number
  vy: number
  text: string
  color: string
  variant: "normal" | "crit" | "crit_physical" | "crit_magic" | "crit_true" | "heal" | "dot" | "miss"
  startMs: number
  durationMs: number
}

interface ActiveFlash {
  color: string
  intensity: number
  startMs: number
  durationMs: number
}

interface ActiveUltCutscene {
  theme: UltCutsceneKind
  freezeStyle?: UltFreezeStyle
  heroUltId?: string
  secondaryColor?: string
  skillId: string
  targeting?: "enemy" | "ally" | "self" | "all-enemies" | "all-allies"
  color: string
  casterX: number
  casterY: number
  targetX: number
  targetY: number
  targets?: Array<{ x: number; y: number }>
  casterSide: "player" | "enemy"
  startMs: number
  durationMs: number
  impactStartRatio?: number
  seed: number
}

interface AmbientEmber {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  life: number
  maxLife: number
  seed: number
  color: string
}

const MAX_PROJECTILES = 28
const MAX_SHOCKWAVES  = 12
const MAX_EFFECTS     = 44
const MAX_PARTICLES   = 180
const MAX_FLOATS      = 48

let cachedPerfMode = false
let cachedMotionDisabled = false
let cachedVfxParticles = true
let cachedScreenShake = true
let cachedGraphicsQuality: "high" | "medium" | "low" = "high"
let arenaSettingsBound = false

function refreshArenaSettingsCache() {
  if (typeof window === "undefined") {
    cachedMotionDisabled = true
    return
  }
  const s = getGameSettings()
  cachedGraphicsQuality = s.graphicsQuality
  cachedVfxParticles = s.vfxParticles
  cachedScreenShake = s.screenShake
  cachedPerfMode =
    s.graphicsQuality === "low" ||
    (typeof document !== "undefined" && document.documentElement.classList.contains("perf-mode"))
  if (!s.animations) {
    cachedMotionDisabled = true
  } else if (cachedPerfMode) {
    cachedMotionDisabled = false
  } else {
    cachedMotionDisabled = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  }
}

function ensureArenaSettingsSynced() {
  if (arenaSettingsBound) return
  arenaSettingsBound = true
  refreshArenaSettingsCache()
  if (typeof window !== "undefined") {
    window.addEventListener("aetheria-settings-changed", refreshArenaSettingsCache)
    window.addEventListener("storage", refreshArenaSettingsCache)
  }
}

function isMotionDisabled(): boolean {
  ensureArenaSettingsSynced()
  return cachedMotionDisabled
}

function isPerfMode(): boolean {
  ensureArenaSettingsSynced()
  return cachedPerfMode
}

function eventToColors(ev: VfxEvent, tint?: string): [string, string] {
  switch (ev) {
    case "attack":       return [tint ?? "#fbbf24", "#ffffff"]
    case "crit":         return [tint ?? "#fbbf24", tint ? "#ffffff" : "#fef08a"]
    case "slash_heavy":  return [tint ?? "#f43f5e", "#fef08a"]
    case "multi_hit":    return [tint ?? "#38bdf8", "#f8fafc"]
    case "claw_rake":    return ["#ef4444", "#fca5a5"]
    case "bite_fangs":   return ["#dc2626", "#fef2f2"]
    case "bleed_splash": return ["#e11d48", "#fda4af"]
    case "fire_nova":
    case "boss_inferno":
    case "dragon_roar":  return ["#f97316", "#fde047"]
    case "ice_shatter":
    case "boss_frost":   return ["#38bdf8", "#e0f2fe"]
    case "thunder":
    case "boss_storm":   return ["#facc15", "#38bdf8"]
    case "void_rift":
    case "boss_abyss":
    case "boss_reaper":
    case "skill_dark":
    case "shadow_step":  return ["#a855f7", "#f43f5e"]
    case "holy_light":
    case "resurrection": return ["#fde047", "#ffffff"]
    case "heal":
    case "heal_self":    return ["#4ade80", "#bbf7d0"]
    case "shield_gain":
    case "shield_hit":   return ["#38bdf8", "#bae6fd"]
    case "buff":         return ["#fbbf24", "#6ee7b7"]
    case "debuff":       return ["#c084fc", "#f43f5e"]
    case "poison_cloud":
    case "boss_plague":
    case "dot_poison":   return ["#22c55e", "#bef264"]
    case "dot_burn":     return ["#fb923c", "#fde047"]
    case "dot_bleed":    return ["#f43f5e", "#fda4af"]
    case "arrow_volley":
    case "arrow_shot":   return ["#38bdf8", "#fef08a"]
    case "cannon_blast": return ["#fb923c", "#fef08a"]
    case "earth_quake":  return ["#d97706", "#fde68a"]
    case "cyber_blast":  return ["#22d3ee", "#e0f2fe"]
    case "time_warp":    return ["#2dd4bf", "#c4b5fd"]
    case "stun":         return ["#facc15", "#ffffff"]
    case "miss":         return ["#93c5fd", "#e0f2fe"]
    case "death":        return ["#94a3b8", "#f43f5e"]
    default:             return [tint ?? "#a78bfa", "#ffffff"]
  }
}

function eventToSlashKind(ev: VfxEvent): SlashKind {
  switch (ev) {
    case "attack":       return "crescent"
    case "crit":         return "cross"
    case "slash_heavy":  return "cross"
    case "multi_hit":    return "flurry"
    case "claw_rake":    return "claws"
    case "bite_fangs":   return "fangs"
    case "bleed_splash": return "claws"
    case "thunder":
    case "boss_storm":   return "sky_bolt"
    case "holy_light":
    case "resurrection": return "holy_pillar"
    case "void_rift":
    case "boss_abyss":
    case "boss_reaper":
    case "soul_drain":
    case "shadow_step":
    case "skill_dark":   return "void_vortex"
    case "fire_nova":
    case "boss_inferno": return "fire_burst"
    case "dragon_roar":  return "dragon_cone"
    case "ice_shatter":
    case "boss_frost":   return "ice_burst"
    case "earth_quake":  return "earth_crack"
    case "arrow_volley":
    case "arrow_shot":   return "arrow_rain"
    case "cannon_blast": return "cannon_boom"
    case "poison_cloud":
    case "boss_plague":
    case "dot_poison":   return "poison_plume"
    case "shield_gain":
    case "shield_hit":   return "shield_hex"
    case "heal":
    case "heal_self":
    case "buff":         return "heal_aura"
    case "stun":         return "stun_orbit"
    case "miss":         return "miss_whoosh"
    case "death":        return "death_shatter"
    case "dot_burn":     return "fire_burst"
    case "dot_bleed":    return "claws"
    default:             return "impact_star"
  }
}

const MOBA_FLOAT_FONT = "'Antonio', 'Oswald', 'Be Vietnam Pro', sans-serif"

// Minimalist flat Icon #8 (asymmetric comic starburst: solid left half + clean outlined right spikes),
// strictly single-color with zero drop shadow or extra accents.
function drawMinimalCritIcon8(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  size: number,
  color: string,
) {
  ctx.save()
  ctx.shadowBlur = 0
  ctx.shadowColor = "transparent"
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineJoin = "miter"
  ctx.lineCap = "square"

  const x = (nx: number) => left + nx * size
  const y = (ny: number) => top + ny * size

  // Left solid starburst half
  ctx.beginPath()
  ctx.moveTo(x(0.05), y(0.86))
  ctx.lineTo(x(0.28), y(0.71))
  ctx.lineTo(x(0.07), y(0.55))
  ctx.lineTo(x(0.27), y(0.49))
  ctx.lineTo(x(0.14), y(0.14))
  ctx.lineTo(x(0.37), y(0.41))
  ctx.lineTo(x(0.48), y(0.08))
  ctx.lineTo(x(0.50), y(0.86))
  ctx.closePath()
  ctx.fill()

  // Right clean outlined spikes in the exact same flat color
  ctx.lineWidth = Math.max(1.8, size * 0.11)
  ctx.beginPath()
  ctx.moveTo(x(0.51), y(0.45))
  ctx.lineTo(x(0.72), y(0.13))
  ctx.lineTo(x(0.64), y(0.47))
  ctx.lineTo(x(0.93), y(0.33))
  ctx.lineTo(x(0.70), y(0.58))
  ctx.lineTo(x(0.95), y(0.66))
  ctx.lineTo(x(0.70), y(0.72))
  ctx.lineTo(x(0.92), y(0.86))
  ctx.lineTo(x(0.50), y(0.86))
  ctx.stroke()

  ctx.restore()
}

export interface CombatArenaCanvasProps {
  warFireStage?: number
}

export const CombatArenaCanvas = forwardRef<CombatArenaCanvasHandle, CombatArenaCanvasProps>(function CombatArenaCanvas(
  { warFireStage = 0 },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const dprRef    = useRef(1)
  const projRef   = useRef<ActiveProjectile[]>([])
  const waveRef   = useRef<ActiveShockwave[]>([])
  const slashRef  = useRef<ActiveSlashEffect[]>([])
  const partRef   = useRef<ActiveParticle[]>([])
  const floatRef  = useRef<ActiveFloatingText[]>([])
  const flashRef  = useRef<ActiveFlash | null>(null)
  const ultRef    = useRef<ActiveUltCutscene | null>(null)
  const warFireStageRef = useRef(warFireStage)
  const prevWarFireRef  = useRef(0)
  const ambientEmbersRef = useRef<AmbientEmber[]>([])
  const rafRef    = useRef<number | null>(null)
  const ctxRef    = useRef<CanvasRenderingContext2D | null>(null)

  const wfWashCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null)
  const wfFlameCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement; w: number; h: number } | null>(null)
  const floatSpriteCacheRef = useRef<Map<string, { canvas: HTMLCanvasElement; w: number; h: number }>>(new Map())
  const floatAtlasCacheRef = useRef<Map<string, {
    canvas: HTMLCanvasElement
    sh: number
    padY: number
    glyphs: Record<string, { sx: number; sw: number; adv: number }>
  }>>(new Map())

  const getFloatDigitAtlas = (color: string, basePx: number, lineWidth: number) => {
    const cache = floatAtlasCacheRef.current
    const key = `${color}|${basePx}|${lineWidth}`
    const hit = cache.get(key)
    if (hit) return hit
    if (typeof document === "undefined") return null
    const chars = "0123456789,.!K% "
    const off = document.createElement("canvas")
    const octx = off.getContext("2d")
    if (!octx) return null
    const fontStr = `700 ${basePx}px ${MOBA_FLOAT_FONT}`
    octx.font = fontStr
    const padX = Math.ceil(lineWidth + 3)
    const padY = Math.ceil(lineWidth + 4)
    const sh = Math.max(16, Math.ceil(basePx * 1.35) + padY * 2)
    let totalW = 0
    const glyphs: Record<string, { sx: number; sw: number; adv: number }> = {}
    for (const ch of chars) {
      const adv = Math.max(4, Math.ceil(octx.measureText(ch).width))
      const sw = adv + padX * 2
      glyphs[ch] = { sx: totalW, sw, adv }
      totalW += sw
    }
    off.width = Math.max(32, totalW)
    off.height = sh
    octx.font = fontStr
    octx.textAlign = "center"
    octx.textBaseline = "middle"
    octx.lineJoin = "round"
    octx.lineWidth = lineWidth
    octx.strokeStyle = "rgba(8, 10, 18, 0.94)"
    octx.fillStyle = color
    for (const ch of chars) {
      const g = glyphs[ch]
      if (ch !== " ") {
        const cx = g.sx + g.sw * 0.5
        const cy = sh * 0.5
        octx.strokeText(ch, cx, cy)
        octx.fillText(ch, cx, cy)
      }
    }
    if (cache.size >= 24) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
    const entry = { canvas: off, sh, padY, glyphs }
    cache.set(key, entry)
    return entry
  }

  const getFloatSprite = (text: string, color: string, basePx: number, lineWidth: number, withCritIcon = false) => {
    const cache = floatSpriteCacheRef.current
    const key = `${text}|${color}|${basePx}|${lineWidth}|${withCritIcon ? "crit8_bold" : "plain"}`
    const hit = cache.get(key)
    if (hit) return hit
    if (typeof document === "undefined") return null
    const off = document.createElement("canvas")
    const octx = off.getContext("2d")
    if (!octx) return null
    const fontStr = `${withCritIcon ? 900 : 700} ${basePx}px ${MOBA_FLOAT_FONT}`
    octx.font = fontStr
    const metrics = octx.measureText(text)
    const iconSize = withCritIcon ? Math.round(basePx * 0.9) : 0
    const iconGap = withCritIcon ? Math.max(4, Math.round(basePx * 0.18)) : 0
    const boldExtraW = withCritIcon ? Math.ceil(basePx * 0.08) : 0
    const contentW = iconSize + iconGap + Math.ceil(metrics.width) + boldExtraW
    const pad = Math.ceil(lineWidth + 7)
    const w = Math.max(16, contentW + pad * 2)
    const h = Math.max(16, Math.ceil(basePx * 1.45) + pad * 2)
    off.width = w
    off.height = h
    octx.font = fontStr
    octx.textAlign = "center"
    octx.textBaseline = "middle"
    octx.lineJoin = "round"
    octx.shadowBlur = 0
    octx.shadowColor = "transparent"
    if (withCritIcon && iconSize > 0) {
      drawMinimalCritIcon8(octx, pad, h * 0.5 - iconSize * 0.5, iconSize, color)
    }
    const textCx = pad + iconSize + iconGap + (metrics.width + boldExtraW) * 0.5
    octx.lineWidth = lineWidth
    octx.strokeStyle = "rgba(8, 10, 18, 0.96)"
    octx.strokeText(text, textCx, h * 0.5)
    if (withCritIcon) {
      // Subtle same-color stroke makes critical digits visibly thicker/heavier without glow
      octx.lineWidth = Math.max(1.2, basePx * 0.05)
      octx.strokeStyle = color
      octx.strokeText(text, textCx, h * 0.5)
    }
    octx.fillStyle = color
    octx.fillText(text, textCx, h * 0.5)
    if (cache.size >= 72) {
      const oldest = cache.keys().next().value
      if (oldest !== undefined) cache.delete(oldest)
    }
    const entry = { canvas: off, w, h }
    cache.set(key, entry)
    return entry
  }

  const syncSize = (force = false) => {
    const c = canvasRef.current
    if (!c) return
    if (!force && c.width > 0 && c.height > 0) return
    const rect = c.getBoundingClientRect()
    const cssW = Math.max(1, Math.round(rect.width || c.clientWidth || c.offsetWidth))
    const cssH = Math.max(1, Math.round(rect.height || c.clientHeight || c.offsetHeight))
    const rawDpr = window.devicePixelRatio || 1
    const dpr = isPerfMode() ? 1 : (cssW * cssH > 260_000 ? 1 : Math.min(rawDpr, 1.15))
    dprRef.current = dpr
    const targetW = Math.round(cssW * dpr)
    const targetH = Math.round(cssH * dpr)
    if (c.width !== targetW || c.height !== targetH) {
      c.width = targetW
      c.height = targetH
    }
  }

  const pushParticles = (
    x: number,
    y: number,
    count: number,
    color1: string,
    color2: string,
    speed: number,
    shape: ActiveParticle["shape"] = "spark",
    gravity = 0,
    dur = 420,
    sizeBase = 3,
  ) => {
    ensureArenaSettingsSynced()
    if (!cachedVfxParticles) return
    if (cachedPerfMode && count > 4) count = Math.ceil(count / 2)
    else if (cachedGraphicsQuality === "medium" && count > 6) count = Math.ceil(count * 0.65)
    const now = performance.now()
    const batch: ActiveParticle[] = []
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = speed * (0.45 + Math.random() * 0.9)
      batch.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        gravity,
        drag: 0.93,
        size: sizeBase * (0.7 + Math.random() * 0.7),
        color: i % 2 === 0 ? color1 : color2,
        shape,
        angle: a,
        spin: (Math.random() - 0.5) * 0.25,
        startMs: now,
        durationMs: dur * (0.75 + Math.random() * 0.45),
      })
    }
    partRef.current = [...partRef.current.slice(-(MAX_PARTICLES - batch.length)), ...batch]
  }

  const startLoop = () => {
    if (rafRef.current !== null) return

    const tick = (now: number) => {
      const c = canvasRef.current
      if (!c || !c.isConnected) {
        rafRef.current = null
        projRef.current = []
        waveRef.current = []
        slashRef.current = []
        partRef.current = []
        floatRef.current = []
        flashRef.current = null
        ultRef.current = null
        ambientEmbersRef.current = []
        return
      }
      if (!ctxRef.current) {
        ctxRef.current = c.getContext("2d", { alpha: true })
      }
      const ctx = ctxRef.current
      if (!ctx) {
        rafRef.current = null
        return
      }

      const dpr = dprRef.current || 1
      if (c.width === 0 || c.height === 0) {
        syncSize()
      }
      const curDpr = dprRef.current || dpr
      const cssW = c.width / curDpr
      const cssH = c.height / curDpr
      const minDim = Math.min(cssW, cssH)
      const uScale = Math.max(0.54, Math.min(1.22, minDim / 320))

      ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0)
      ctx.clearRect(0, 0, cssW, cssH)

      // -2. Chiến Hỏa (Sudden-Death Arena Burn): cached atmospheric wash & flame sprite + rising embers
      const wfStage = warFireStageRef.current
      if (wfStage > 0 && !isMotionDisabled()) {
        const perf = cachedPerfMode
        const intensity = Math.min(1, 0.34 + (wfStage / 8) * 0.66)
        const pulse = 0.90 + 0.10 * Math.sin(now * 0.0042)

        const washKey = `${Math.round(cssW)}x${Math.round(cssH)}:${wfStage}`
        if (wfWashCacheRef.current?.key !== washKey && typeof document !== "undefined") {
          const off = document.createElement("canvas")
          off.width = Math.max(1, Math.round(cssW))
          off.height = Math.max(1, Math.round(cssH))
          const octx = off.getContext("2d")
          if (octx) {
            const floorGlow = octx.createLinearGradient(0, cssH * 0.30, 0, cssH)
            floorGlow.addColorStop(0, "rgba(234, 88, 12, 0)")
            floorGlow.addColorStop(0.58, `rgba(234, 88, 12, ${(0.11 * intensity).toFixed(3)})`)
            floorGlow.addColorStop(1, `rgba(249, 115, 22, ${(0.34 * intensity).toFixed(3)})`)
            octx.fillStyle = floorGlow
            octx.fillRect(0, 0, cssW, cssH)

            const sideGlowL = octx.createLinearGradient(0, 0, cssW * 0.16, 0)
            sideGlowL.addColorStop(0, `rgba(234, 88, 12, ${(0.22 * intensity).toFixed(3)})`)
            sideGlowL.addColorStop(1, "rgba(234, 88, 12, 0)")
            octx.fillStyle = sideGlowL
            octx.fillRect(0, 0, cssW * 0.16, cssH)

            const sideGlowR = octx.createLinearGradient(cssW, 0, cssW * 0.84, 0)
            sideGlowR.addColorStop(0, `rgba(234, 88, 12, ${(0.22 * intensity).toFixed(3)})`)
            sideGlowR.addColorStop(1, "rgba(234, 88, 12, 0)")
            octx.fillStyle = sideGlowR
            octx.fillRect(cssW * 0.84, 0, cssW * 0.16, cssH)
            wfWashCacheRef.current = { key: washKey, canvas: off }
          }
        }
        if (wfWashCacheRef.current) {
          ctx.save()
          ctx.globalAlpha = pulse
          ctx.drawImage(wfWashCacheRef.current.canvas, 0, 0, cssW, cssH)
          ctx.restore()
        }

        // Flickering flame tongues stamped from 1 pre-rendered radial flame sprite
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        const flameCount = perf ? 9 : 16
        const baseH = (26 + wfStage * 4.5) * uScale
        const fw = (cssW / flameCount) * 0.92
        const flameKey = `${wfStage}:${Math.round(fw)}:${Math.round(baseH)}`
        if (wfFlameCacheRef.current?.key !== flameKey && typeof document !== "undefined") {
          const sw = Math.max(16, Math.round(fw * 2.2))
          const sh = Math.max(16, Math.round(baseH * 1.25))
          const fCanvas = document.createElement("canvas")
          fCanvas.width = sw
          fCanvas.height = sh
          const fctx = fCanvas.getContext("2d")
          if (fctx) {
            const cxF = sw * 0.5
            const fg = fctx.createRadialGradient(cxF, sh * 0.85, 2, cxF, sh * 0.65, baseH)
            fg.addColorStop(0, `rgba(254, 240, 138, ${(0.28 * intensity).toFixed(3)})`)
            fg.addColorStop(0.38, `rgba(249, 115, 22, ${(0.32 * intensity).toFixed(3)})`)
            fg.addColorStop(0.75, `rgba(220, 38, 38, ${(0.16 * intensity).toFixed(3)})`)
            fg.addColorStop(1, "rgba(220, 38, 38, 0)")
            fctx.fillStyle = fg
            fctx.beginPath()
            fctx.moveTo(cxF - fw, sh)
            fctx.quadraticCurveTo(cxF - fw * 0.45, sh - baseH * 0.58, cxF, sh - baseH)
            fctx.quadraticCurveTo(cxF + fw * 0.45, sh - baseH * 0.52, cxF + fw, sh)
            fctx.closePath()
            fctx.fill()
            wfFlameCacheRef.current = { key: flameKey, canvas: fCanvas, w: sw, h: sh }
          }
        }
        if (wfFlameCacheRef.current) {
          const fs = wfFlameCacheRef.current
          for (let i = 0; i < flameCount; i++) {
            const frac = (i + 0.5) / flameCount
            const sway = Math.sin(now * 0.0055 + i * 2.13) * 10 * uScale
            const fx = frac * cssW + sway * 0.45
            const flicker = 0.72 + 0.28 * Math.sin(now * 0.009 + i * 3.17)
            const fhScale = flicker * (0.85 + (i % 3) * 0.18)
            const drawH = fs.h * fhScale
            ctx.save()
            ctx.translate(fx, cssH + 4)
            ctx.transform(1, 0, sway * 0.012, 1, 0, 0)
            ctx.drawImage(fs.canvas, -fs.w * 0.5, -drawH, fs.w, drawH)
            ctx.restore()
          }
        }

        // Continuous rising glowing embers across the battlefield
        const targetCount = perf ? 14 : Math.min(54, 18 + wfStage * 5)
        const palette = ["#fde047", "#fb923c", "#f97316", "#fb7185"]
        const embers = ambientEmbersRef.current
        while (embers.length < targetCount) {
          embers.push({
            x: Math.random() * cssW,
            y: cssH * (0.75 + Math.random() * 0.28),
            vx: (Math.random() - 0.5) * 0.35,
            vy: -(0.65 + Math.random() * 1.15 + wfStage * 0.12) * uScale,
            size: (1.4 + Math.random() * 2.4) * uScale,
            life: Math.random() * 60,
            maxLife: 85 + Math.random() * 85,
            seed: Math.random() * Math.PI * 2,
            color: palette[Math.floor(Math.random() * palette.length)],
          })
        }

        const nextEmbers: AmbientEmber[] = []
        for (const em of embers) {
          em.life += 1
          em.x += em.vx + Math.sin(now * 0.0036 + em.seed) * 0.42 * uScale
          em.y += em.vy
          if (em.life < em.maxLife && em.y > -12) {
            nextEmbers.push(em)
            const lp = em.life / em.maxLife
            const alpha = (lp < 0.15 ? lp / 0.15 : 1 - lp) * (0.48 + 0.36 * intensity)
            ctx.globalAlpha = Math.max(0, alpha)
            ctx.fillStyle = em.color
            ctx.beginPath()
            ctx.arc(em.x, em.y, em.size * (1 - lp * 0.35), 0, Math.PI * 2)
            ctx.fill()
            // Soft warm halo around larger sparks
            if (!perf && em.size > 2.2) {
              ctx.globalAlpha = Math.max(0, alpha * 0.35)
              ctx.beginPath()
              ctx.arc(em.x, em.y, em.size * 2.1, 0, Math.PI * 2)
              ctx.fill()
            }
          }
        }
        ambientEmbersRef.current = nextEmbers
        ctx.restore()
      }

      // -1. Ultimate Cutscene Cinematic Layer (68 bespoke per-hero choreographies + boss fallbacks)
      if (ultRef.current) {
        const u = ultRef.current
        const p = Math.max(0, (now - u.startMs) / Math.max(1, u.durationMs))
        if (p >= 1) {
          ultRef.current = null
        } else {
          const env = p < 0.14 ? p / 0.14 : p > 0.82 ? Math.max(0, (1 - p) / 0.18) : 1
          renderUltimateCutscene(ctx, {
            heroUltId: u.heroUltId,
            theme: u.theme,
            freezeStyle: u.freezeStyle,
            skillId: u.skillId,
            targeting: u.targeting,
            color: u.color,
            secondaryColor: u.secondaryColor,
            casterX: u.casterX,
            casterY: u.casterY,
            targetX: u.targetX,
            targetY: u.targetY,
            targets: u.targets,
            casterSide: u.casterSide,
            seed: u.seed,
            p,
            env,
            impactStartRatio: u.impactStartRatio,
            cssW,
            cssH,
            uScale,
            minDim,
            perf: isPerfMode(),
          })
        }
      }

      // 0. Full-arena impact flash (directional radial pulse without per-frame gradient alloc)
      if (flashRef.current) {
        const fl = flashRef.current
        const p = Math.max(0, (now - fl.startMs) / Math.max(1, fl.durationMs))
        if (p >= 1) {
          flashRef.current = null
        } else {
          const baseA = Math.max(0, (1 - p) * fl.intensity)
          const rMax = Math.max(24, Math.max(cssW, cssH) * 0.65)
          ctx.save()
          ctx.globalCompositeOperation = "lighter"
          ctx.fillStyle = fl.color
          ctx.globalAlpha = baseA * 0.42
          ctx.beginPath()
          ctx.arc(cssW * 0.5, cssH * 0.45, rMax, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = baseA * 0.58
          ctx.beginPath()
          ctx.arc(cssW * 0.5, cssH * 0.45, rMax * 0.52, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }
      }

      // 1. Shockwaves (batched additive pass)
      let hasWaves = false
      if (waveRef.current.length > 0) {
        const aliveWaves: ActiveShockwave[] = []
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        for (const wv of waveRef.current) {
          const p = Math.max(0, (now - wv.startMs) / Math.max(1, wv.durationMs))
          if (p >= 1) continue
          aliveWaves.push(wv)
          const ease = Math.max(0, 1 - Math.pow(1 - Math.min(1, p), 2.4))
          const r = Math.max(0.5, 10 + wv.maxRadius * ease)
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.85
          ctx.beginPath()
          ctx.arc(wv.x, wv.y, r, 0, Math.PI * 2)
          ctx.strokeStyle = wv.color
          ctx.lineWidth = Math.max(1.4, (1 - p) * 6.5)
          ctx.stroke()

          ctx.beginPath()
          ctx.arc(wv.x, wv.y, Math.max(0.5, r * 0.68), 0, Math.PI * 2)
          ctx.strokeStyle = "#ffffff"
          ctx.globalAlpha = Math.max(0, 1 - p) * 0.52
          ctx.lineWidth = Math.max(1, (1 - p) * 2.5)
          ctx.stroke()
        }
        ctx.restore()
        waveRef.current = aliveWaves
        hasWaves = aliveWaves.length > 0
      }

      // 2. Arena-scale Slash & Skill VFX
      const aliveSlash: ActiveSlashEffect[] = []
      if (slashRef.current.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        for (const ef of slashRef.current) {
          const p = Math.max(0, (now - ef.startMs) / Math.max(1, ef.durationMs))
          if (p >= 1) continue
          aliveSlash.push(ef)

          const s = Math.max(0.1, ef.scale)
          const fade = p < 0.2 ? Math.max(0, p / 0.2) : Math.max(0, 1 - (p - 0.2) / 0.8)
          const snap = Math.max(0, 1 - Math.pow(1 - Math.min(1, p * 1.45), 3))

          ctx.setTransform(curDpr, 0, 0, curDpr, ef.x * curDpr, ef.y * curDpr)

          switch (ef.kind) {
            case "crescent": {
              const rot = (ef.seed - 0.5) * 0.85 - 0.35 * ef.dir
              ctx.rotate(rot)
              const rad = Math.max(0.5, 54 * s)
              const startA = -Math.PI * 0.58 + (1 - snap) * 0.35
              const endA   = startA + Math.PI * 1.15 * snap
              // Outer elemental sweep
              ctx.globalAlpha = fade * 0.72
              ctx.beginPath()
              ctx.arc(-10 * ef.dir, 0, rad, startA, endA)
              ctx.strokeStyle = ef.color
              ctx.lineWidth = Math.max(0.5, (1 - p * 0.5) * 14 * s)
              ctx.lineCap = "round"
              ctx.stroke()
              // White-hot blade edge
              ctx.globalAlpha = fade * 0.96
              ctx.beginPath()
              ctx.arc(-8 * ef.dir, 0, Math.max(0.5, rad * 0.98), startA + 0.08, endA)
              ctx.strokeStyle = ef.color2
              ctx.lineWidth = Math.max(0.5, (1 - p * 0.5) * 4.5 * s)
              ctx.stroke()
              break
            }

            case "cross": {
              const rad = 64 * s
              for (let k = 0; k < 2; k++) {
                const prog = Math.max(0, Math.min(1, (p - k * 0.14) / 0.78))
                if (prog <= 0) continue
                const alpha = (1 - prog) * 0.95
                const angle = (k === 0 ? -0.65 : 0.65) + (ef.seed - 0.5) * 0.25
                const len = rad * (0.55 + prog * 0.65)
                ctx.save()
                ctx.rotate(angle)
                ctx.globalAlpha = alpha * 0.65
                ctx.beginPath()
                ctx.moveTo(-len, 0)
                ctx.quadraticCurveTo(0, -10 * s, len, 0)
                ctx.quadraticCurveTo(0, 10 * s, -len, 0)
                ctx.fillStyle = ef.color
                ctx.fill()

                ctx.globalAlpha = alpha
                ctx.beginPath()
                ctx.moveTo(-len * 0.95, 0)
                ctx.lineTo(len * 0.95, 0)
                ctx.strokeStyle = "#ffffff"
                ctx.lineWidth = Math.max(1.5, (1 - prog) * 4 * s)
                ctx.lineCap = "round"
                ctx.stroke()
                ctx.restore()
              }
              // Central burst star
              ctx.globalAlpha = Math.max(0, (1 - p) * 0.8)
              ctx.beginPath()
              ctx.arc(0, 0, Math.max(0.5, (12 + 24 * snap) * s), 0, Math.PI * 2)
              ctx.fillStyle = ef.color2 + "44"
              ctx.fill()
              break
            }

            case "flurry": {
              const angles = [-0.75, 0.25, -0.25, 0.85]
              for (let i = 0; i < angles.length; i++) {
                const localP = (p - i * 0.14) / 0.45
                if (localP <= 0 || localP >= 1) continue
                const l = (45 + i * 7) * s
                ctx.save()
                ctx.translate(((i % 2) - 0.5) * 20 * s, ((i - 1.5) * 10) * s)
                ctx.rotate(angles[i])
                ctx.globalAlpha = (1 - localP) * 0.9
                ctx.beginPath()
                ctx.moveTo(-l * localP, 0)
                ctx.lineTo(l, 0)
                ctx.strokeStyle = ef.color
                ctx.lineWidth = 7 * s * (1 - localP)
                ctx.lineCap = "round"
                ctx.stroke()
                ctx.beginPath()
                ctx.moveTo(-l * localP * 0.9, 0)
                ctx.lineTo(l * 0.95, 0)
                ctx.strokeStyle = "#ffffff"
                ctx.lineWidth = 2.5 * s * (1 - localP)
                ctx.stroke()
                ctx.restore()
              }
              break
            }

            case "claws": {
              ctx.rotate(-0.55 * ef.dir)
              for (let i = -1; i <= 1; i++) {
                const offset = i * 13 * s
                const x1 = -44 * s * snap
                const x2 = 44 * s * snap
                ctx.globalAlpha = fade * 0.72
                ctx.beginPath()
                ctx.moveTo(x1, offset - 3)
                ctx.quadraticCurveTo(0, offset + 5, x2, offset - 2)
                ctx.strokeStyle = ef.color
                ctx.lineWidth = (1 - p * 0.45) * 6.5 * s
                ctx.lineCap = "round"
                ctx.stroke()

                ctx.globalAlpha = fade
                ctx.beginPath()
                ctx.moveTo(x1 * 0.85, offset - 2)
                ctx.quadraticCurveTo(0, offset + 4, x2 * 0.95, offset - 1)
                ctx.strokeStyle = "#ffffff"
                ctx.lineWidth = (1 - p * 0.45) * 2.2 * s
                ctx.stroke()
              }
              break
            }

            case "fangs": {
              const gap = (1 - Math.sin(Math.min(1, p * 1.6) * Math.PI * 0.5)) * 28 * s
              ctx.globalAlpha = fade
              for (const dirY of [-1, 1]) {
                for (const ox of [-18 * s, 0, 18 * s]) {
                  const fh = (ox === 0 ? 28 : 22) * s
                  ctx.beginPath()
                  ctx.moveTo(ox - 6 * s, dirY * gap)
                  ctx.lineTo(ox, dirY * (gap - fh))
                  ctx.lineTo(ox + 6 * s, dirY * gap)
                  ctx.closePath()
                  ctx.fillStyle = ox === 0 ? "#ffffff" : ef.color
                  ctx.fill()
                }
              }
              break
            }

            case "sky_bolt": {
              if (!ef.boltPts) {
                const pts: [number, number][] = [[(ef.seed - 0.5) * 38, -ef.y - 20]]
                const steps = 8
                for (let i = 1; i < steps; i++) {
                  const frac = i / steps
                  pts.push([
                    (ef.seed - 0.5) * 38 * (1 - frac) + (Math.random() - 0.5) * 42,
                    (-ef.y - 20) * (1 - frac),
                  ])
                }
                pts.push([0, 0])
                ef.boltPts = pts
              }
              const flashAlpha = p < 0.25 ? 1 : Math.max(0, 1 - (p - 0.25) / 0.75)
              ctx.globalAlpha = flashAlpha * 0.55
              ctx.beginPath()
              ef.boltPts.forEach(([bx, by], i) => (i === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)))
              ctx.strokeStyle = ef.color2
              ctx.lineWidth = 14 * s
              ctx.lineJoin = "round"
              ctx.lineCap = "round"
              ctx.stroke()

              ctx.globalAlpha = flashAlpha
              ctx.beginPath()
              ef.boltPts.forEach(([bx, by], i) => (i === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)))
              ctx.strokeStyle = "#ffffff"
              ctx.lineWidth = 4 * s
              ctx.stroke()

              // Ground impact circle
              ctx.globalAlpha = fade * 0.85
              ctx.beginPath()
              ctx.ellipse(0, 12 * s, Math.max(0.5, 42 * snap * s), Math.max(0.5, 14 * snap * s), 0, 0, Math.PI * 2)
              ctx.strokeStyle = ef.color
              ctx.lineWidth = 3
              ctx.stroke()
              break
            }

            case "holy_pillar": {
              const halfW = Math.max(0.5, (28 * (1 - p * 0.35)) * s)
              const topY = -ef.y - 10
              const colH = ef.y + 42 * s
              ctx.globalAlpha = fade * 0.34
              ctx.fillStyle = ef.color
              ctx.fillRect(-halfW, topY, halfW * 2, colH)
              ctx.globalAlpha = fade * 0.56
              ctx.fillRect(-halfW * 0.58, topY, halfW * 1.16, colH)
              ctx.globalAlpha = fade * 0.82
              ctx.fillStyle = "#ffffff"
              ctx.fillRect(-halfW * 0.24, topY, halfW * 0.48, colH)

              // Halo rune ring
              ctx.globalAlpha = fade * 0.9
              ctx.beginPath()
              ctx.ellipse(0, 18 * s, Math.max(0.5, 46 * snap * s), Math.max(0.5, 15 * snap * s), 0, 0, Math.PI * 2)
              ctx.strokeStyle = ef.color
              ctx.lineWidth = 3
              ctx.stroke()
              break
            }

            case "void_vortex": {
              const spin = p * Math.PI * 3
              const r = Math.max(0.5, (46 * (1 - p * 0.4) + 12 * snap) * s)
              ctx.globalAlpha = fade * 0.85
              ctx.beginPath()
              ctx.arc(0, 0, r, 0, Math.PI * 2)
              ctx.strokeStyle = ef.color
              ctx.lineWidth = 5 * s
              ctx.stroke()
              for (let i = 0; i < 3; i++) {
                const a0 = spin + (i * Math.PI * 2) / 3
                ctx.beginPath()
                ctx.arc(0, 0, Math.max(0.5, r * 0.72), a0, a0 + Math.PI * 0.45)
                ctx.strokeStyle = ef.color2
                ctx.lineWidth = 3 * s
                ctx.stroke()
              }
              ctx.beginPath()
              ctx.arc(0, 0, Math.max(0.5, r * 0.35), 0, Math.PI * 2)
              ctx.fillStyle = "#ffffff"
              ctx.globalAlpha = fade * 0.45
              ctx.fill()
              break
            }

            case "fire_burst":
            case "dragon_cone": {
              const count = ef.kind === "dragon_cone" ? 7 : 6
              const maxR = (ef.kind === "dragon_cone" ? 72 : 56) * s * snap
              ctx.globalAlpha = fade * 0.8
              for (let i = 0; i < count; i++) {
                const a = (i / count) * Math.PI * 2 + ef.seed * 6 + p * 2
                const tx = Math.cos(a) * maxR
                const ty = Math.sin(a) * maxR * 0.85
                ctx.beginPath()
                ctx.moveTo(0, 0)
                ctx.quadraticCurveTo(tx * 0.5 - 10, ty * 0.5 + 10, tx, ty)
                ctx.strokeStyle = i % 2 === 0 ? ef.color : ef.color2
                ctx.lineWidth = Math.max(0.5, (1 - p * 0.4) * 8 * s)
                ctx.lineCap = "round"
                ctx.stroke()
              }
              ctx.beginPath()
              ctx.arc(0, 0, Math.max(0.5, 26 * (1 - p * 0.3) * s), 0, Math.PI * 2)
              ctx.fillStyle = ef.color2
              ctx.globalAlpha = fade * 0.65
              ctx.fill()
              break
            }

            case "ice_burst": {
              const shards = 6
              const rad = 58 * snap * s
              ctx.globalAlpha = fade * 0.92
              for (let i = 0; i < shards; i++) {
                const a = (i / shards) * Math.PI * 2 + ef.seed
                ctx.save()
                ctx.rotate(a)
                ctx.beginPath()
                ctx.moveTo(10 * s, 0)
                ctx.lineTo(rad, -5 * s)
                ctx.lineTo(rad + 14 * s, 0)
                ctx.lineTo(rad, 5 * s)
                ctx.closePath()
                ctx.fillStyle = i % 2 === 0 ? ef.color : ef.color2
                ctx.fill()
                ctx.restore()
              }
              break
            }

            case "earth_crack": {
              ctx.globalAlpha = fade * 0.9
              for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 + ef.seed
                const r = 64 * snap * s
                ctx.beginPath()
                ctx.moveTo(0, 8 * s)
                ctx.lineTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.35 + 10 * s)
                ctx.lineTo(Math.cos(a + 0.15) * r, Math.sin(a + 0.15) * r * 0.45 + 12 * s)
                ctx.strokeStyle = i % 2 === 0 ? ef.color : ef.color2
                ctx.lineWidth = 4 * (1 - p * 0.5)
                ctx.lineCap = "round"
                ctx.stroke()
              }
              break
            }

            case "arrow_rain": {
              const dropH = Math.min(120, Math.max(55, ef.y * 0.92))
              for (let i = 0; i < 5; i++) {
                const lp = Math.max(0, Math.min(1, (p - i * 0.08) / 0.55))
                if (lp <= 0) continue
                const ox = (i - 2) * 16 * s
                const oy = -dropH * (1 - lp) + (i % 2) * 8
                ctx.save()
                ctx.translate(ox, oy)
                ctx.rotate(Math.PI * 0.42)
                ctx.globalAlpha = (1 - Math.max(0, (p - 0.5) * 2)) * 0.95
                ctx.beginPath()
                ctx.moveTo(-26 * s, 0)
                ctx.lineTo(14 * s, 0)
                ctx.strokeStyle = ef.color2
                ctx.lineWidth = 2.6 * s
                ctx.stroke()
                ctx.restore()
              }
              break
            }

            case "cannon_boom": {
              const rad = Math.max(0.5, 64 * snap * s)
              ctx.globalAlpha = fade * 0.85
              ctx.beginPath()
              ctx.arc(0, 0, rad, 0, Math.PI * 2)
              ctx.fillStyle = ef.color + "55"
              ctx.fill()
              ctx.beginPath()
              ctx.arc(0, 0, Math.max(0.5, rad * 0.55), 0, Math.PI * 2)
              ctx.fillStyle = "#ffffff"
              ctx.globalAlpha = fade * 0.75
              ctx.fill()
              break
            }

            case "poison_plume": {
              ctx.globalAlpha = fade * 0.7
              for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2 + p * 1.5
                const dist = 28 * snap * s
                ctx.beginPath()
                ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist - p * 22, Math.max(0.5, (14 + i * 3) * s), 0, Math.PI * 2)
                ctx.fillStyle = ef.color
                ctx.fill()
              }
              break
            }

            case "shield_hex": {
              const r = (36 + 10 * snap) * s
              ctx.globalAlpha = fade * 0.9
              ctx.beginPath()
              for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 - Math.PI / 6
                const hx = Math.cos(a) * r
                const hy = Math.sin(a) * r
                if (i === 0) ctx.moveTo(hx, hy)
                else ctx.lineTo(hx, hy)
              }
              ctx.closePath()
              ctx.strokeStyle = ef.color
              ctx.lineWidth = 3.5 * s
              ctx.stroke()
              ctx.fillStyle = ef.color + "28"
              ctx.fill()
              break
            }

            case "heal_aura": {
              ctx.globalAlpha = fade * 0.85
              ctx.beginPath()
              ctx.ellipse(0, 22 * s, Math.max(0.5, 40 * snap * s), Math.max(0.5, 13 * snap * s), 0, 0, Math.PI * 2)
              ctx.strokeStyle = ef.color
              ctx.lineWidth = 3
              ctx.stroke()
              // Rising "+" runes
              for (let i = -1; i <= 1; i++) {
                const py = 10 * s - p * 52 * s - Math.abs(i) * 10
                const px = i * 20 * s
                ctx.beginPath()
                ctx.moveTo(px - 5, py)
                ctx.lineTo(px + 5, py)
                ctx.moveTo(px, py - 5)
                ctx.lineTo(px, py + 5)
                ctx.strokeStyle = ef.color2
                ctx.lineWidth = 2.4
                ctx.stroke()
              }
              break
            }

            case "stun_orbit": {
              ctx.globalAlpha = fade
              for (let i = 0; i < 3; i++) {
                const a = p * Math.PI * 4 + (i * Math.PI * 2) / 3
                const sx = Math.cos(a) * 28 * s
                const sy = -36 * s + Math.sin(a) * 9 * s
                ctx.beginPath()
                ctx.arc(sx, sy, Math.max(0.5, 4 * s), 0, Math.PI * 2)
                ctx.fillStyle = ef.color
                ctx.fill()
              }
              break
            }

            case "miss_whoosh": {
              ctx.globalAlpha = fade * 0.85
              for (let i = -1; i <= 1; i++) {
                ctx.beginPath()
                ctx.moveTo(-26 * s, i * 11 * s)
                ctx.lineTo(26 * s * snap, i * 11 * s)
                ctx.strokeStyle = ef.color
                ctx.lineWidth = 2.5
                ctx.lineCap = "round"
                ctx.stroke()
              }
              break
            }

            case "death_shatter": {
              ctx.globalAlpha = fade * 0.85
              for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2 + ef.seed
                const dist = 54 * p * s
                ctx.beginPath()
                ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist - p * 26, Math.max(0.5, (6 - p * 4) * s), 0, Math.PI * 2)
                ctx.fillStyle = i % 2 === 0 ? ef.color : ef.color2
                ctx.fill()
              }
              break
            }

            default: {
              // impact_star
              ctx.globalAlpha = fade * 0.92
              for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI + ef.seed
                const len = 42 * snap * s
                ctx.beginPath()
                ctx.moveTo(-Math.cos(a) * len, -Math.sin(a) * len)
                ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len)
                ctx.strokeStyle = i % 2 === 0 ? ef.color : ef.color2
                ctx.lineWidth = Math.max(0.5, 4 * (1 - p * 0.4))
                ctx.lineCap = "round"
                ctx.stroke()
              }
              break
            }
          }
        }
        ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0)
        ctx.restore()
      }
      slashRef.current = aliveSlash

      // 3. Projectiles + auto-impact sparks on arrival
      const aliveProj: ActiveProjectile[] = []
      if (projRef.current.length > 0) {
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        for (const pr of projRef.current) {
          const rawT = Math.max(0, (now - pr.startMs) / Math.max(1, pr.durationMs))
          if (rawT >= 1) {
            if (!pr.detonated) {
              pr.detonated = true
              pushParticles(pr.toX, pr.toY, 8, pr.color, "#ffffff", 4.2, "spark", 0.08, 340, 2.8)
            }
            continue
          }
          aliveProj.push(pr)

          const t = Math.max(0, Math.min(1, rawT))
          const arcY = (pr.kind === "arrow" || pr.kind === "cannon" || pr.kind === "fireball")
            ? Math.sin(t * Math.PI) * pr.arcOffset
            : 0
          const x = pr.fromX + (pr.toX - pr.fromX) * t
          const y = pr.fromY + (pr.toY - pr.fromY) * t - arcY

          const tPrev = Math.max(0, t - 0.06)
          const arcPrev = (pr.kind === "arrow" || pr.kind === "cannon" || pr.kind === "fireball")
            ? Math.sin(tPrev * Math.PI) * pr.arcOffset
            : 0
          const px = pr.fromX + (pr.toX - pr.fromX) * tPrev
          const py = pr.fromY + (pr.toY - pr.fromY) * tPrev - arcPrev
          const angle = Math.atan2(y - py, x - px) || Math.atan2(pr.toY - pr.fromY, pr.toX - pr.fromX)

          ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0)
          ctx.globalAlpha = 1
          if (pr.kind === "lightning") {
            if (!pr.boltPts) {
              const pts: [number, number][] = [[pr.fromX, pr.fromY]]
              const steps = 7
              const dx = pr.toX - pr.fromX
              const dy = pr.toY - pr.fromY
              const nx = -dy
              const ny = dx
              const norm = Math.hypot(nx, ny) || 1
              for (let i = 1; i < steps; i++) {
                const s = i / steps
                const jitter = (Math.random() - 0.5) * 34
                pts.push([pr.fromX + dx * s + (nx / norm) * jitter, pr.fromY + dy * s + (ny / norm) * jitter])
              }
              pts.push([pr.toX, pr.toY])
              pr.boltPts = pts
            }
            const alpha = 1 - t
            ctx.globalAlpha = alpha * 0.55
            ctx.beginPath()
            pr.boltPts.forEach(([bx, by], idx) => (idx === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)))
            ctx.strokeStyle = "#38bdf8"
            ctx.lineWidth = 8
            ctx.lineJoin = "round"
            ctx.lineCap = "round"
            ctx.stroke()

            ctx.globalAlpha = alpha
            ctx.beginPath()
            pr.boltPts.forEach(([bx, by], idx) => (idx === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)))
            ctx.strokeStyle = "#fef9c3"
            ctx.lineWidth = 2.6
            ctx.stroke()
          } else if (pr.kind === "arrow") {
            ctx.translate(x, y)
            ctx.rotate(angle)
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(-44, 0)
            ctx.lineTo(8, 0)
            ctx.strokeStyle = "rgba(56, 189, 248, 0.42)"
            ctx.lineWidth = 4.2
            ctx.stroke()
            ctx.beginPath()
            ctx.moveTo(-18, 0)
            ctx.lineTo(10, 0)
            ctx.strokeStyle = "rgba(254, 240, 138, 0.96)"
            ctx.lineWidth = 2.4
            ctx.stroke()
            ctx.beginPath()
            ctx.moveTo(15, 0)
            ctx.lineTo(6, -4.5)
            ctx.lineTo(8, 0)
            ctx.lineTo(6, 4.5)
            ctx.closePath()
            ctx.fillStyle = "#ffffff"
            ctx.fill()
          } else if (pr.kind === "cannon") {
            ctx.translate(x, y)
            ctx.rotate(angle)
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(-36, 0)
            ctx.lineTo(0, 0)
            ctx.strokeStyle = "rgba(251, 146, 60, 0.48)"
            ctx.lineWidth = 8.5
            ctx.stroke()
            ctx.beginPath()
            ctx.moveTo(-14, 0)
            ctx.lineTo(0, 0)
            ctx.strokeStyle = "#fef08a"
            ctx.lineWidth = 4.2
            ctx.stroke()
            ctx.beginPath()
            ctx.arc(0, 0, 7, 0, Math.PI * 2)
            ctx.fillStyle = "#fb923c"
            ctx.fill()
            ctx.beginPath()
            ctx.arc(0, 0, 3.6, 0, Math.PI * 2)
            ctx.fillStyle = "#fef9c3"
            ctx.fill()
          } else if (pr.kind === "blade_wave" || pr.kind === "claw_slash") {
            ctx.translate(x, y)
            ctx.rotate(angle)
            const c1 = pr.kind === "claw_slash" ? "#ef4444" : pr.color
            ctx.beginPath()
            ctx.arc(0, 0, 22, -Math.PI * 0.44, Math.PI * 0.44)
            ctx.strokeStyle = c1
            ctx.lineWidth = 6.5
            ctx.lineCap = "round"
            ctx.stroke()
            ctx.beginPath()
            ctx.arc(2, 0, 20, -Math.PI * 0.36, Math.PI * 0.36)
            ctx.strokeStyle = "#ffffff"
            ctx.lineWidth = 2.4
            ctx.stroke()
          } else {
            const [outer, core] = PROJECTILE_PALETTE[pr.kind] ?? [pr.color, "#ffffff"]
            ctx.translate(x, y)
            ctx.rotate(angle)
            ctx.lineCap = "round"
            ctx.beginPath()
            ctx.moveTo(-40, 0)
            ctx.lineTo(4, 0)
            ctx.strokeStyle = outer + "66"
            ctx.lineWidth = 8.5
            ctx.stroke()
            ctx.beginPath()
            ctx.moveTo(-16, 0)
            ctx.lineTo(4, 0)
            ctx.strokeStyle = core
            ctx.lineWidth = 4
            ctx.stroke()
            ctx.beginPath()
            ctx.arc(0, 0, 11, 0, Math.PI * 2)
            ctx.fillStyle = outer + "66"
            ctx.fill()
            ctx.beginPath()
            ctx.arc(0, 0, 5.5, 0, Math.PI * 2)
            ctx.fillStyle = core
            ctx.fill()
          }
        }
        ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0)
        ctx.restore()
      }
      projRef.current = aliveProj

      // 4. Additive Sparks & Debris Particles (batched context state, transform via setTransform)
      let hasParts = false
      if (partRef.current.length > 0) {
        const aliveParts: ActiveParticle[] = []
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        ctx.lineCap = "round"
        for (const pt of partRef.current) {
          const p = Math.max(0, (now - pt.startMs) / Math.max(1, pt.durationMs))
          if (p >= 1) continue
          aliveParts.push(pt)
          pt.vx *= pt.drag
          pt.vy = pt.vy * pt.drag + pt.gravity
          pt.x += pt.vx
          pt.y += pt.vy
          pt.angle += pt.spin
          const alpha = Math.max(0, 1 - p)

          const cos = Math.cos(pt.angle) * curDpr
          const sin = Math.sin(pt.angle) * curDpr
          ctx.setTransform(cos, sin, -sin, cos, pt.x * curDpr, pt.y * curDpr)
          ctx.globalAlpha = alpha
          if (pt.shape === "spark") {
            ctx.beginPath()
            ctx.moveTo(-pt.size * 2.4, 0)
            ctx.lineTo(pt.size * 1.4, 0)
            ctx.strokeStyle = pt.color
            ctx.lineWidth = Math.max(1, pt.size * 0.6)
            ctx.stroke()
          } else if (pt.shape === "shard") {
            ctx.beginPath()
            ctx.moveTo(pt.size * 1.5, 0)
            ctx.lineTo(0, -pt.size * 0.65)
            ctx.lineTo(-pt.size * 1.5, 0)
            ctx.lineTo(0, pt.size * 0.65)
            ctx.closePath()
            ctx.fillStyle = pt.color
            ctx.fill()
          } else {
            ctx.beginPath()
            ctx.arc(0, 0, Math.max(0.6, pt.size * (1 - p * 0.45)), 0, Math.PI * 2)
            ctx.fillStyle = pt.color
            ctx.fill()
          }
        }
        ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0)
        ctx.restore()
        partRef.current = aliveParts
        hasParts = aliveParts.length > 0
      }

      // 5. Crisp Outlined Canvas Floating Damage / Heal / Dodge Text (offscreen sprite stamp)
      let hasFloats = false
      if (floatRef.current.length > 0) {
        const aliveFloats: ActiveFloatingText[] = []
        const critDrawQueue: Array<{ fl: ActiveFloatingText; p: number }> = []
        const textScale = cssH < 300 ? 0.85 : 1
        const isCritFloat = (v: ActiveFloatingText["variant"]) =>
          v === "crit" || v === "crit_physical" || v === "crit_magic" || v === "crit_true"

        const drawSingleFloat = (fl: ActiveFloatingText, p: number, isCritVariant: boolean) => {
          const popScale = Math.max(0.1, p < 0.14
            ? 0.6 + (p / 0.14) * (isCritVariant ? 0.78 : 0.72)
            : p < 0.28
              ? (isCritVariant ? 1.38 : 1.32) - ((p - 0.14) / 0.14) * (isCritVariant ? 0.38 : 0.32)
              : 1.0)
          const alpha = p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1
          const basePx = Math.round((isCritVariant ? 31 : fl.variant === "heal" ? 17 : fl.variant === "miss" ? 14 : 18) * textScale)
          const lineW = isCritVariant ? 6.2 : 3

          ctx.globalAlpha = alpha
          const atlas = isCritVariant ? null : getFloatDigitAtlas(fl.color, basePx, lineW)
          let canBlitAtlas = !!atlas
          if (atlas) {
            for (let ci = 0; ci < fl.text.length; ci++) {
              if (!atlas.glyphs[fl.text[ci]]) {
                canBlitAtlas = false
                break
              }
            }
          }
          if (atlas && canBlitAtlas) {
            let totalAdv = 0
            for (let ci = 0; ci < fl.text.length; ci++) totalAdv += atlas.glyphs[fl.text[ci]].adv
            const dh = atlas.sh * popScale
            const drawY = fl.y - dh * 0.5
            let cursorX = fl.x - (totalAdv * popScale) * 0.5
            for (let ci = 0; ci < fl.text.length; ci++) {
              const g = atlas.glyphs[fl.text[ci]]
              const dw = g.sw * popScale
              const gx = cursorX - ((g.sw - g.adv) * 0.5) * popScale
              if (fl.text[ci] !== " ") {
                ctx.drawImage(atlas.canvas, g.sx, 0, g.sw, atlas.sh, gx, drawY, dw, dh)
              }
              cursorX += g.adv * popScale
            }
          } else {
            const sprite = getFloatSprite(fl.text, fl.color, basePx, lineW, isCritVariant)
            if (sprite) {
              const dw = sprite.w * popScale
              const dh = sprite.h * popScale
              ctx.drawImage(sprite.canvas, fl.x - dw * 0.5, fl.y - dh * 0.5, dw, dh)
            } else {
              ctx.save()
              ctx.translate(fl.x, fl.y)
              ctx.scale(popScale, popScale)
              ctx.font = `${isCritVariant ? 900 : 700} ${basePx}px ${MOBA_FLOAT_FONT}`
              ctx.textAlign = "center"
              ctx.textBaseline = "middle"
              ctx.lineJoin = "round"
              ctx.lineWidth = lineW
              ctx.strokeStyle = "rgba(8, 10, 18, 0.96)"
              if (isCritVariant) {
                const iconSize = Math.round(basePx * 0.9)
                const gap = Math.max(4, Math.round(basePx * 0.18))
                const tw = ctx.measureText(fl.text).width
                const startX = -(iconSize + gap + tw) * 0.5
                drawMinimalCritIcon8(ctx, startX, -iconSize * 0.5, iconSize, fl.color)
                const tx = startX + iconSize + gap + tw * 0.5
                ctx.strokeText(fl.text, tx, 0)
                ctx.lineWidth = Math.max(1.2, basePx * 0.05)
                ctx.strokeStyle = fl.color
                ctx.strokeText(fl.text, tx, 0)
                ctx.fillStyle = fl.color
                ctx.fillText(fl.text, tx, 0)
              } else {
                ctx.strokeText(fl.text, 0, 0)
                ctx.fillStyle = fl.color
                ctx.fillText(fl.text, 0, 0)
              }
              ctx.restore()
            }
          }
        }

        ctx.save()
        ctx.setTransform(curDpr, 0, 0, curDpr, 0, 0)
        ctx.globalCompositeOperation = "source-over"
        ctx.shadowBlur = 0
        ctx.shadowColor = "transparent"
        // Pass 1: update all floats and render non-crit floats underneath
        for (const fl of floatRef.current) {
          const p = Math.max(0, (now - fl.startMs) / Math.max(1, fl.durationMs))
          if (p >= 1) continue
          aliveFloats.push(fl)

          fl.x += fl.vx
          fl.y += fl.vy
          fl.vy *= 0.94

          if (isCritFloat(fl.variant)) {
            critDrawQueue.push({ fl, p })
          } else {
            drawSingleFloat(fl, p, false)
          }
        }
        // Pass 2: always render critical damage on the topmost layer above normal damage
        for (const item of critDrawQueue) {
          drawSingleFloat(item.fl, item.p, true)
        }
        ctx.restore()
        floatRef.current = aliveFloats
        hasFloats = aliveFloats.length > 0
      }

      if (
        ultRef.current !== null ||
        aliveProj.length > 0 ||
        hasWaves ||
        aliveSlash.length > 0 ||
        hasParts ||
        hasFloats ||
        flashRef.current !== null ||
        (warFireStageRef.current > 0 && !isMotionDisabled())
      ) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = null
      }
    }

    rafRef.current = requestAnimationFrame(tick)
  }

  useEffect(() => {
    warFireStageRef.current = warFireStage
    if (warFireStage > 0) {
      if (warFireStage > prevWarFireRef.current && !isMotionDisabled()) {
        syncSize()
        const c = canvasRef.current
        const cssW = c ? c.width / dprRef.current : 640
        const cssH = c ? c.height / dprRef.current : 360
        if (!isPerfMode()) {
          flashRef.current = {
            color: "#f97316",
            intensity: 0.34,
            startMs: performance.now(),
            durationMs: 420,
          }
        }
        pushParticles(cssW * 0.5, cssH * 0.88, isPerfMode() ? 8 : 20, "#f97316", "#fde047", 5.8, "ember", -0.09, 680, 3.2)
      }
      startLoop()
    } else {
      ambientEmbersRef.current = []
    }
    prevWarFireRef.current = warFireStage
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [warFireStage])

  useEffect(() => {
    ensureArenaSettingsSynced()
    syncSize(true)
    const clearFloatFontCaches = () => {
      floatAtlasCacheRef.current.clear()
      floatSpriteCacheRef.current.clear()
    }
    const fontSet = typeof document !== "undefined" ? document.fonts : undefined
    fontSet?.ready.then(clearFloatFontCaches).catch(() => {})
    fontSet?.addEventListener?.("loadingdone", clearFloatFontCaches)
    const c = canvasRef.current
    if (!c) {
      return () => {
        fontSet?.removeEventListener?.("loadingdone", clearFloatFontCaches)
      }
    }
    const handleResize = () => syncSize(true)
    const ro = new ResizeObserver(handleResize)
    ro.observe(c)
    return () => {
      fontSet?.removeEventListener?.("loadingdone", clearFloatFontCaches)
      ro.disconnect()
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }
  }, [])

  useImperativeHandle(ref, () => ({
    launchProjectile(req: ArenaProjectileRequest) {
      if (isMotionDisabled()) return
      syncSize()
      const c = canvasRef.current
      const cssH = c ? c.height / dprRef.current : 360
      const now = performance.now()
      const durationMs = req.durationMs ?? (req.kind === "lightning" ? 190 : req.kind === "arrow" ? 175 : 215)
      const maxArc = Math.min(26, Math.max(8, cssH * 0.09))
      projRef.current = [
        ...projRef.current.slice(-(MAX_PROJECTILES - 1)),
        {
          kind: req.kind,
          fromX: req.fromX,
          fromY: req.fromY,
          toX: req.toX,
          toY: req.toY,
          startMs: now,
          durationMs,
          color: req.color ?? "#fbbf24",
          arcOffset: req.kind === "arrow" ? maxArc * (0.75 + Math.random() * 0.45) : maxArc * 0.72,
        },
      ]
      startLoop()
    },

    spawnShockwave(req: ArenaShockwaveRequest) {
      if (isMotionDisabled()) return
      syncSize()
      const c = canvasRef.current
      const cssH = c ? c.height / dprRef.current : 360
      const clampedMaxRadius = Math.min(req.maxRadius ?? 135, Math.max(64, cssH * 0.44))
      waveRef.current = [
        ...waveRef.current.slice(-(MAX_SHOCKWAVES - 1)),
        {
          x: req.x,
          y: req.y,
          color: req.color,
          startMs: performance.now(),
          durationMs: 440,
          maxRadius: clampedMaxRadius,
        },
      ]
      startLoop()
    },

    spawnEffect(req: ArenaEffectRequest) {
      if (isMotionDisabled()) return
      syncSize()
      const [c1, c2] = req.isCrit && req.tintColor ? [req.tintColor, "#ffffff"] : eventToColors(req.event, req.tintColor)
      const kind = req.isCrit && req.event === "attack" ? "cross" : eventToSlashKind(req.event)
      const unitSpan = ((req.w ?? 92) + (req.h ?? 80)) * 0.5
      const scale = Math.max(0.58, Math.min(1.32, unitSpan / 108))
      const dir = req.side === "enemy" ? -1 : 1
      const now = performance.now()
      const durMap: Partial<Record<SlashKind, number>> = {
        flurry: 520,
        sky_bolt: 440,
        holy_pillar: 520,
        void_vortex: 540,
        arrow_rain: 480,
        cross: 390,
        crescent: 320,
      }

      slashRef.current = [
        ...slashRef.current.slice(-(MAX_EFFECTS - 1)),
        {
          kind,
          x: req.x,
          y: req.y,
          scale,
          dir,
          color: c1,
          color2: c2,
          startMs: now,
          durationMs: durMap[kind] ?? 400,
          seed: Math.random(),
        },
      ]

      // Accompanying high-speed impact sparks
      const isMinor = req.event === "dot_burn" || req.event === "dot_bleed" || req.event === "dot_poison" || req.event === "miss"
      const sparkCount = req.isCrit ? 16 : isMinor ? 5 : 10
      const shape: ActiveParticle["shape"] =
        kind === "ice_burst" ? "shard" : kind === "heal_aura" || kind === "poison_plume" ? "ember" : "spark"
      pushParticles(req.x, req.y, sparkCount, c1, c2, req.isCrit ? 6.2 : 4.5, shape, kind === "heal_aura" ? -0.06 : 0.08, 400, req.isCrit ? 3.4 : 2.6)
      startLoop()
    },

    spawnFloatingText(req: ArenaFloatingTextRequest) {
      syncSize()
      const now = performance.now()
      const isCritVariant = req.variant === "crit" || req.variant === "crit_physical" || req.variant === "crit_magic" || req.variant === "crit_true"
      const nextItem: ActiveFloatingText = {
        x: req.x + (Math.random() - 0.5) * 26,
        y: req.y - 12 + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 0.45,
        vy: isCritVariant ? -1.85 : -1.35,
        text: req.text,
        color: req.color,
        variant: req.variant ?? "normal",
        startMs: now,
        durationMs: isCritVariant ? 1150 : 950,
      }
      const list = floatRef.current.slice()
      if (list.length >= MAX_FLOATS) {
        const nonCritIdx = list.findIndex(f =>
          f.variant !== "crit" && f.variant !== "crit_physical" && f.variant !== "crit_magic" && f.variant !== "crit_true"
        )
        list.splice(nonCritIdx >= 0 ? nonCritIdx : 0, 1)
      }
      list.push(nextItem)
      floatRef.current = list
      startLoop()
    },

    triggerImpactFlash(color: string, intensity = 0.28) {
      ensureArenaSettingsSynced()
      if (!cachedScreenShake || cachedMotionDisabled || cachedPerfMode) return
      syncSize()
      flashRef.current = {
        color,
        intensity,
        startMs: performance.now(),
        durationMs: 280,
      }
      startLoop()
    },

    playUltCutscene(req: ArenaUltCutsceneRequest) {
      if (isMotionDisabled()) return
      preloadUltSpriteSheet(req.heroUltId, req.theme)
      setTimeout(() => prewarmUltSpriteTint(req.heroUltId, req.color, req.theme), 0)
      syncSize()
      const now = performance.now()
      const dur = Math.max(450, Math.min(4000, req.durationMs ?? 1280))
      ultRef.current = {
        theme: req.theme,
        freezeStyle: req.freezeStyle,
        heroUltId: req.heroUltId,
        secondaryColor: req.secondaryColor,
        skillId: req.skillId ?? "",
        targeting: req.targeting,
        color: req.color,
        casterX: req.casterX,
        casterY: req.casterY,
        targetX: req.targetX ?? 0,
        targetY: req.targetY ?? 0,
        targets: req.targets,
        casterSide: req.casterSide,
        startMs: now,
        durationMs: dur,
        impactStartRatio: req.impactStartRatio,
        seed: Math.random(),
      }
      // Subtle gathering energy sparks on caster during Super Freeze charge-up
      const shape: ActiveParticle["shape"] =
        req.theme === "glacial_prison" || req.theme === "cosmic_shatter"
          ? "shard"
          : req.theme === "world_tree_bloom" || req.theme === "plague_apocalypse"
            ? "ember"
            : "spark"
      pushParticles(req.casterX || req.targetX || 0, req.casterY || req.targetY || 0, isPerfMode() ? 6 : 14, req.color, req.secondaryColor ?? "#ffffff", 4.2, shape, -0.02, 520, 2.8)
      startLoop()
    },
  }))

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="vfx-canvas pointer-events-none absolute inset-0 w-full h-full z-35"
    />
  )
})
