import type { UltCutsceneKind, UltFreezeStyle } from "./ult-cutscenes"
import { drawUltSpriteSheetFrame, computeFormationBounds, drawCachedRadialGlow } from "./ult-sprites"

export interface RenderUltContext {
  heroUltId?: string
  theme: UltCutsceneKind
  freezeStyle?: UltFreezeStyle
  skillId: string
  targeting?: "enemy" | "ally" | "self" | "all-enemies" | "all-allies"
  color: string
  secondaryColor?: string
  casterX: number
  casterY: number
  targetX: number
  targetY: number
  targets?: Array<{ x: number; y: number }>
  casterSide: "player" | "enemy"
  seed: number
  p: number // 0..1 normalized progress
  env: number // smooth fade-in/out envelope 0..1
  impactStartRatio?: number
  cssW: number
  cssH: number
  uScale: number
  minDim: number
  perf: boolean
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const win = (p: number, a: number, b: number) => clamp01((p - a) / Math.max(0.0001, b - a))

function drawStarPoly(ctx: CanvasRenderingContext2D, x: number, y: number, rOuter: number, rInner: number, pts: number, rot = 0) {
  ctx.beginPath()
  for (let i = 0; i < pts * 2; i++) {
    const a = rot + (i / (pts * 2)) * Math.PI * 2
    const r = i % 2 === 0 ? rOuter : rInner
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function drawHexagon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0) {
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    const a = rot + (i / 6) * Math.PI * 2
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

function drawSword(ctx: CanvasRenderingContext2D, len: number, width: number, bladeColor: string, edgeColor: string) {
  ctx.beginPath()
  ctx.moveTo(0, -len * 0.5)
  ctx.lineTo(width * 0.5, -len * 0.15)
  ctx.lineTo(width * 0.35, len * 0.32)
  ctx.lineTo(width * 0.9, len * 0.32)
  ctx.lineTo(width * 0.9, len * 0.4)
  ctx.lineTo(width * 0.25, len * 0.4)
  ctx.lineTo(width * 0.2, len * 0.58)
  ctx.lineTo(-width * 0.2, len * 0.58)
  ctx.lineTo(-width * 0.25, len * 0.4)
  ctx.lineTo(-width * 0.9, len * 0.4)
  ctx.lineTo(-width * 0.9, len * 0.32)
  ctx.lineTo(-width * 0.35, len * 0.32)
  ctx.lineTo(-width * 0.5, -len * 0.15)
  ctx.closePath()
  ctx.save()
  ctx.globalAlpha *= 0.42
  ctx.fillStyle = bladeColor
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = edgeColor
  ctx.lineWidth = Math.max(1.2, width * 0.16)
  ctx.stroke()
}

function drawBoltPath(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segs: number,
  jitter: number,
  seed: number,
  cOuter: string,
  cCore: string,
  wCore: number,
) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  for (let i = 1; i < segs; i++) {
    const t = i / segs
    const off = Math.sin(i * 11.7 + seed * 19.3) * jitter
    ctx.lineTo(x1 + dx * t + nx * off, y1 + dy * t + ny * off)
  }
  ctx.lineTo(x2, y2)
  ctx.strokeStyle = cOuter
  ctx.lineWidth = wCore * 3.1
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.stroke()
  ctx.strokeStyle = cCore
  ctx.lineWidth = wCore
  ctx.stroke()
}

function drawWing(ctx: CanvasRenderingContext2D, x: number, y: number, span: number, flip: 1 | -1, tilt: number, c1: string, c2: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(flip, 1)
  ctx.rotate(tilt)
  for (let f = 0; f < 5; f++) {
    const a = -0.55 + f * 0.24
    const fl = span * (1 - f * 0.12)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(Math.cos(a - 0.14) * fl * 0.55, Math.sin(a - 0.14) * fl * 0.55, Math.cos(a) * fl, Math.sin(a) * fl)
    ctx.quadraticCurveTo(Math.cos(a + 0.1) * fl * 0.55, Math.sin(a + 0.1) * fl * 0.55, 0, 4)
    ctx.closePath()
    ctx.save()
    ctx.globalAlpha *= 0.38
    ctx.fillStyle = f % 2 === 0 ? c1 : c2
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = f % 2 === 0 ? c2 : c1
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  ctx.restore()
}

function drawScrim(ctx: CanvasRenderingContext2D, rc: RenderUltContext, c1: string, c2: string) {
  const { cssW, cssH, env, p } = rc
  const freezeEnd = rc.impactStartRatio ?? 0.34
  ctx.save()
  ctx.globalCompositeOperation = "lighter"

  // Focused caster energy halo while charging during Super Freeze
  if (p < freezeEnd + 0.06 && rc.casterX > 0) {
    const freezeEnv = Math.sin(Math.min(1, p / Math.max(0.08, freezeEnd + 0.06)) * Math.PI)
    const r = Math.max(42, Math.min(cssW, cssH) * 0.23)
    ctx.globalAlpha = 0.92 * freezeEnv
    drawCachedRadialGlow(ctx, rc.casterX, rc.casterY, r, c2, c1, 0.5, 0.23, 0.12)
  }

  // Unified formation-wide atmospheric zone wash when skill unleashes (never N circles on every unit)
  if (p >= freezeEnd) {
    const glowPts =
      rc.targets && rc.targets.length > 0
        ? rc.targets.filter(pt => pt.x > 0 && pt.y > 0)
        : rc.targetX > 0
          ? [{ x: rc.targetX, y: rc.targetY }]
          : []
    if (glowPts.length > 0) {
      const form = computeFormationBounds(glowPts, rc.casterSide, rc.targeting, cssW, cssH)
      const impEnv = Math.sin(Math.min(1, (p - freezeEnd) / Math.max(0.1, 1 - freezeEnd)) * Math.PI)
      if (form.isTeamAoe) {
        const radX = Math.max(form.fw * 0.65, cssW * 0.24)
        const radY = Math.max(form.fh * 0.65, cssH * 0.34)
        ctx.save()
        ctx.translate(form.fx, form.fy)
        ctx.scale(1, Math.max(0.55, radY / Math.max(1, radX)))
        ctx.globalAlpha = 0.34 * env * impEnv
        drawCachedRadialGlow(ctx, 0, 0, radX, c1, c2, 0.58, 0.12, 0.05)
        ctx.restore()
      } else {
        const pt = glowPts[0]
        const rad = Math.max(38, Math.min(cssW, cssH) * 0.22)
        ctx.globalAlpha = 0.38 * env * impEnv
        drawCachedRadialGlow(ctx, pt.x, pt.y, rad, c1, c2, 0.6, 0.14, 0.06)
      }
    }
  }

  ctx.restore()
}

// ============================================================================
// 68 BESPOKE HERO CHOREOGRAPHIES + BOSS FALLBACKS
// ============================================================================
export function renderUltimateCutscene(ctx: CanvasRenderingContext2D, rc: RenderUltContext) {
  const { heroUltId, theme, color, secondaryColor, casterX, casterY, targetX, targetY, casterSide, seed, p, env, cssW, cssH, uScale, minDim, perf } = rc
  const c1 = color
  const c2 = secondaryColor ?? "#ffffff"
  const tx = targetX > 0 ? targetX : (casterSide === "player" ? cssW * 0.72 : cssW * 0.28)
  const ty = targetY > 0 ? targetY : cssH * 0.5
  const cx = casterX > 0 ? casterX : (casterSide === "player" ? cssW * 0.26 : cssW * 0.74)
  const cy = casterY > 0 ? casterY : cssH * 0.5
  const dir: 1 | -1 = casterSide === "enemy" ? -1 : 1
  const midX = cssW * 0.5
  const midY = cssH * 0.5
  const resolvedTargetsList =
    rc.targets && rc.targets.length > 0
      ? rc.targets.map(pt => ({
          x: pt.x > 0 ? pt.x : tx,
          y: pt.y > 0 ? pt.y : ty,
        }))
      : [{ x: tx, y: ty }]

  drawScrim(ctx, { ...rc, casterX: cx, casterY: cy, targetX: tx, targetY: ty, targets: resolvedTargetsList }, c1, c2)

  // Render 100% frame-by-frame sprite-sheet VFX
  if (drawUltSpriteSheetFrame(ctx, rc, { cx, cy, tx, ty, dir, targets: resolvedTargetsList })) {
    return
  }

  ctx.save()
  ctx.globalCompositeOperation = "lighter"

  switch (heroUltId ?? theme) {
    // 1. Borin — Twin Spinning Battleaxes + X-Cleaver Earth Cracks
    case "h_borin": {
      const spinP = win(p, 0, 0.58)
      const hitP = win(p, 0.44, 0.95)
      if (spinP > 0 && spinP < 1) {
        for (const sgn of [-1, 1]) {
          const ax = cx + (tx - cx) * Math.pow(spinP, 1.15)
          const ay = cy + (ty - cy) * spinP - Math.sin(spinP * Math.PI) * 38 * uScale * sgn
          ctx.save()
          ctx.translate(ax, ay)
          ctx.rotate(p * 16 * sgn)
          ctx.globalAlpha = env * 0.9
          ctx.beginPath()
          ctx.arc(0, -11 * uScale, 17 * uScale, -Math.PI * 0.78, Math.PI * 0.78)
          ctx.strokeStyle = sgn > 0 ? c1 : "#fef08a"
          ctx.lineWidth = Math.max(2.5, 4.5 * uScale)
          ctx.lineCap = "round"
          ctx.stroke()
          ctx.beginPath()
          ctx.arc(0, 11 * uScale, 17 * uScale, Math.PI * 0.22, Math.PI * 1.78)
          ctx.strokeStyle = sgn > 0 ? c2 : c1
          ctx.lineWidth = Math.max(2, 3.5 * uScale)
          ctx.stroke()
          ctx.restore()
        }
      }
      if (hitP > 0) {
        // Crisp X-cleave on target
        const slashLen = Math.min(54 * uScale, minDim * 0.20) * Math.min(1, hitP * 1.6)
        for (const sgn of [-1, 1]) {
          ctx.globalAlpha = (1 - hitP * 0.55) * env
          ctx.beginPath()
          ctx.moveTo(tx - slashLen, ty - slashLen * sgn)
          ctx.lineTo(tx + slashLen, ty + slashLen * sgn)
          ctx.strokeStyle = "#ffffff"
          ctx.lineWidth = Math.max(2, 4.5 * uScale * (1 - hitP * 0.5))
          ctx.lineCap = "round"
          ctx.stroke()
        }
        // Compact molten earth cracks
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.35
          const len = Math.min(62 * uScale, minDim * 0.26) * hitP
          ctx.globalAlpha = (1 - hitP * 0.55) * env
          ctx.beginPath()
          ctx.moveTo(tx, ty)
          ctx.lineTo(tx + Math.cos(a) * len * 0.55, ty + Math.sin(a) * len * 0.4 + 5 * uScale)
          ctx.lineTo(tx + Math.cos(a) * len, ty + Math.sin(a) * len * 0.65)
          ctx.strokeStyle = k % 2 === 0 ? c1 : "#fde047"
          ctx.lineWidth = Math.max(1.8, 3.8 * uScale * (1 - hitP * 0.5))
          ctx.stroke()
        }
      }
      break
    }

    // 2. Lyrra — Curved Wind Ribbon Vortex -> 9 Converging Leaf-Wind Arrows
    case "h_lyrra": {
      const bowP = win(p, 0, 0.38)
      if (bowP > 0) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.globalAlpha = 0.85 * env * (1 - win(p, 0.5, 0.85) * 0.7)
        ctx.beginPath()
        ctx.arc(0, 0, 34 * uScale * bowP, -Math.PI * 0.48, Math.PI * 0.48, dir < 0)
        ctx.strokeStyle = c1
        ctx.lineWidth = Math.max(2.2, 3.6 * uScale)
        ctx.stroke()
        ctx.restore()
      }
      const n = perf ? 5 : 9
      for (let i = 0; i < n; i++) {
        const ap = win(p, 0.16 + i * 0.04, 0.68 + i * 0.03)
        if (ap <= 0 || ap >= 1) continue
        const sy = cy + (i - (n - 1) / 2) * 14 * uScale
        const x = cx + (tx - cx) * ap
        const y = sy + (ty - sy) * ap - Math.sin(ap * Math.PI) * (i - (n - 1) / 2) * 10 * uScale
        ctx.globalAlpha = env
        ctx.beginPath()
        ctx.moveTo(x - 32 * uScale * dir, y)
        ctx.lineTo(x, y)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = Math.max(2, 3.2 * uScale)
        ctx.lineCap = "round"
        ctx.stroke()
      }
      const burst = win(p, 0.48, 0.98)
      if (burst > 0) {
        ctx.globalAlpha = (1 - burst) * 0.82 * env
        ctx.beginPath()
        ctx.arc(tx, ty, burst * Math.min(58 * uScale, minDim * 0.24), 0, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.8 * uScale
        ctx.stroke()
      }
      break
    }

    // 3. Grom — Spectral Wolf Jaws Snapping on Target + Compact Howl Rings
    case "h_grom": {
      const open = Math.min(1, p / 0.32)
      const bite = win(p, 0.38, 0.66)
      const fade = 1 - win(p, 0.7, 1)
      const gap = (1 - bite) * 40 * uScale * open
      for (const sgn of [-1, 1]) {
        ctx.save()
        ctx.translate(tx, ty + sgn * gap)
        ctx.globalAlpha = 0.88 * fade * env
        ctx.beginPath()
        for (let f = -2; f <= 2; f++) {
          const fx = f * 13 * uScale
          ctx.moveTo(fx - 5 * uScale, sgn * 12 * uScale)
          ctx.lineTo(fx, -sgn * 13 * uScale)
          ctx.lineTo(fx + 5 * uScale, sgn * 12 * uScale)
        }
        ctx.save()
        ctx.globalAlpha *= 0.45
        ctx.fillStyle = sgn < 0 ? c2 : c1
        ctx.fill()
        ctx.restore()
        ctx.strokeStyle = "#ffffff"
        ctx.lineWidth = 1.6 * uScale
        ctx.stroke()
        ctx.restore()
      }
      for (let r = 0; r < 3; r++) {
        const rp = win(p, 0.14 + r * 0.14, 0.72 + r * 0.1)
        if (rp <= 0) continue
        ctx.globalAlpha = (1 - rp) * 0.72 * env
        ctx.beginPath()
        ctx.arc(cx, cy, rp * Math.min(72 * uScale, minDim * 0.28), 0, Math.PI * 2)
        ctx.strokeStyle = c1
        ctx.lineWidth = 2.4 * uScale
        ctx.stroke()
      }
      break
    }

    // 4. Mirelle — Floating Open Grimoire + Tri-Color Spiral Star-Bolts
    case "h_mirelle": {
      const open = win(p, 0, 0.32)
      ctx.save()
      ctx.translate(cx, cy - 16 * uScale)
      ctx.globalAlpha = 0.88 * env
      for (const sgn of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(0, 12 * uScale)
        ctx.lineTo(sgn * 28 * uScale * open, 5 * uScale)
        ctx.lineTo(sgn * 24 * uScale * open, -22 * uScale)
        ctx.lineTo(0, -14 * uScale)
        ctx.closePath()
        ctx.strokeStyle = sgn > 0 ? c1 : c2
        ctx.lineWidth = 2.2 * uScale
        ctx.stroke()
      }
      ctx.restore()
      const orbs = ["#f97316", "#38bdf8", "#fde047"]
      orbs.forEach((col, i) => {
        const op = win(p, 0.22 + i * 0.09, 0.84)
        if (op <= 0) return
        const ang = op * 11 + (i * Math.PI * 2) / 3
        const ox = cx + (tx - cx) * op + Math.cos(ang) * 20 * uScale * (1 - op)
        const oy = cy + (ty - cy) * op + Math.sin(ang) * 20 * uScale * (1 - op)
        ctx.globalAlpha = env * 0.92
        drawStarPoly(ctx, ox, oy, 9.5 * uScale, 4 * uScale, 4, ang)
        ctx.fillStyle = col
        ctx.fill()
      })
      const nova = win(p, 0.56, 0.98)
      if (nova > 0) {
        ctx.globalAlpha = (1 - nova) * 0.8 * env
        ctx.beginPath()
        ctx.arc(tx, ty, nova * Math.min(54 * uScale, minDim * 0.22), 0, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.6 * uScale
        ctx.stroke()
      }
      break
    }

    // 5. Otto — Advancing Iron Phalanx Hex-Shield Wall + Ram Shockwave
    case "h_otto": {
      const marchP = win(p, 0.08, 0.72)
      const wallX = cx + (tx - cx) * Math.min(0.86, marchP)
      const wallY = cy + (ty - cy) * Math.min(0.86, marchP)
      ctx.globalAlpha = 0.88 * env
      for (let row = -1; row <= 1; row++) {
        const hx = wallX - Math.abs(row) * 12 * uScale * dir
        const hy = wallY + row * 28 * uScale
        drawHexagon(ctx, hx, hy, 18 * uScale, Math.PI / 6)
        ctx.save()
        ctx.globalAlpha *= 0.28
        ctx.fillStyle = row === 0 ? c2 : c1
        ctx.fill()
        ctx.restore()
        ctx.strokeStyle = row === 0 ? c2 : c1
        ctx.lineWidth = Math.max(2.2, 3.5 * uScale)
        ctx.stroke()
      }
      if (marchP > 0.65) {
        const bp = win(p, 0.62, 1)
        ctx.globalAlpha = (1 - bp) * 0.9 * env
        ctx.beginPath()
        ctx.arc(tx, ty, bp * Math.min(64 * uScale, minDim * 0.26), -Math.PI * 0.45, Math.PI * 0.45, dir < 0)
        ctx.strokeStyle = c2
        ctx.lineWidth = 5 * uScale
        ctx.stroke()
      }
      break
    }

    // 6. Zara — Giant Crescent Moon + 6 Inward-Converging Stealth Kunai
    case "h_zara": {
      const moonP = win(p, 0, 0.45)
      ctx.save()
      ctx.translate(tx, ty - 24 * uScale)
      ctx.globalAlpha = 0.88 * env
      ctx.beginPath()
      ctx.arc(0, 0, 36 * uScale * moonP, -Math.PI * 0.3, Math.PI * 1.1)
      ctx.strokeStyle = c1
      ctx.lineWidth = 4.2 * uScale
      ctx.lineCap = "round"
      ctx.stroke()
      ctx.restore()
      const kp = win(p, 0.22, 0.78)
      if (kp > 0) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + 0.4
          const dist = (1 - kp) * Math.min(74 * uScale, minDim * 0.28)
          const kx = tx + Math.cos(a) * dist
          const ky = ty + Math.sin(a) * dist
          ctx.save()
          ctx.translate(kx, ky)
          ctx.rotate(a + Math.PI)
          ctx.globalAlpha = env * 0.92
          ctx.beginPath()
          ctx.moveTo(13 * uScale, 0)
          ctx.lineTo(-9 * uScale, -4 * uScale)
          ctx.lineTo(-9 * uScale, 4 * uScale)
          ctx.closePath()
          ctx.fillStyle = k % 2 === 0 ? c1 : c2
          ctx.fill()
          ctx.restore()
        }
      }
      break
    }

    // 7. Thalas — Twin Fire & Ice Ribbon Helix -> Volcanic Magma Pillars
    case "h_thalas": {
      const hxP = win(p, 0.05, 0.65)
      const steps = perf ? 14 : 24
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath()
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * hxP
          const x = cx + (tx - cx) * t
          const y = cy + (ty - cy) * t + Math.sin(t * 14 + strand * Math.PI) * 26 * uScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.globalAlpha = 0.9 * env
        ctx.strokeStyle = strand === 0 ? c1 : c2
        ctx.lineWidth = Math.max(3, 5 * uScale)
        ctx.stroke()
      }
      const erupt = win(p, 0.52, 0.95)
      if (erupt > 0) {
        for (let k = -1; k <= 1; k++) {
          const px = tx + k * 24 * uScale
          const ph = Math.sin(erupt * Math.PI) * (58 - Math.abs(k) * 14) * uScale
          const baseY = ty + 18 * uScale
          ctx.globalAlpha = 0.48 * env
          ctx.fillStyle = c1
          ctx.fillRect(px - 6 * uScale, baseY - ph, 12 * uScale, ph)
          ctx.globalAlpha = 0.68 * env
          ctx.fillStyle = k === 0 ? "#fef08a" : c2
          ctx.fillRect(px - 3.6 * uScale, baseY - ph * 0.62, 7.2 * uScale, ph * 0.62)
        }
      }
      break
    }

    // 8. Ravi — High Golden Tiger Comet Pounce + 5 Wide Tiger Claw Gouges
    case "h_ravi": {
      const pounce = win(p, 0.05, 0.45)
      const arcX = cx + (tx - cx) * pounce
      const arcY = cy + (ty - cy) * pounce - Math.sin(pounce * Math.PI) * cssH * 0.34
      if (pounce > 0 && pounce < 1) {
        ctx.globalAlpha = env
        ctx.beginPath()
        ctx.arc(arcX, arcY, 16 * uScale, 0, Math.PI * 2)
        ctx.fillStyle = c1
        ctx.fill()
      }
      const clawP = win(p, 0.36, 0.85)
      if (clawP > 0) {
        for (let k = -2; k <= 2; k++) {
          const off = k * 14 * uScale
          ctx.globalAlpha = (1 - clawP * 0.35) * env
          ctx.beginPath()
          ctx.moveTo(tx - 58 * uScale * dir, ty - 42 * uScale + off)
          ctx.lineTo(tx - 58 * uScale * dir + 116 * uScale * dir * clawP, ty - 42 * uScale + 84 * uScale * clawP + off)
          ctx.strokeStyle = Math.abs(k) % 2 === 0 ? c1 : c2
          ctx.lineWidth = Math.max(2.5, (k === 0 ? 6.5 : 4) * uScale)
          ctx.lineCap = "round"
          ctx.stroke()
        }
      }
      break
    }

    // 9. Ember — Optical Sniper Scope Zoom + 5-Bounce Ricochet Bullet
    case "h_ember": {
      const lock = win(p, 0, 0.38)
      const r = 46 * uScale * (1.5 - lock * 0.8)
      ctx.save()
      ctx.translate(tx, ty)
      ctx.rotate(lock * 1.5)
      ctx.globalAlpha = 0.9 * env
      ctx.strokeStyle = c2
      ctx.lineWidth = 2 * uScale
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      ctx.moveTo(-r * 1.3, 0); ctx.lineTo(r * 1.3, 0)
      ctx.moveTo(0, -r * 1.3); ctx.lineTo(0, r * 1.3)
      ctx.stroke()
      ctx.restore()
      const shot = win(p, 0.35, 0.9)
      if (shot > 0) {
        const pts: [number, number][] = [
          [cx, cy],
          [tx, ty - 38 * uScale],
          [tx - 45 * uScale * dir, ty + 32 * uScale],
          [tx + 30 * uScale * dir, ty - 18 * uScale],
          [tx, ty + 10 * uScale],
        ]
        const seg = Math.min(pts.length - 2, Math.floor(shot * (pts.length - 1)))
        ctx.globalAlpha = env
        ctx.beginPath()
        for (let i = 0; i <= seg + 1; i++) {
          if (i === 0) ctx.moveTo(pts[0][0], pts[0][1])
          else ctx.lineTo(pts[i][0], pts[i][1])
        }
        ctx.strokeStyle = c1
        ctx.lineWidth = 3.6 * uScale
        ctx.stroke()
      }
      break
    }

    // 10. Aelinor (h_priestess) — 5 Waxing-to-Full Silver Lunar Crescents
    case "h_priestess": {
      const phaseP = win(p, 0.05, 0.7)
      const xs = [-2, -1, 0, 1, 2]
      xs.forEach((idx, i) => {
        const mx = midX + idx * Math.min(54, cssW * 0.12)
        const my = cssH * 0.28 + Math.abs(idx) * 10 * uScale
        const mp = clamp01(phaseP * 1.4 - i * 0.12)
        if (mp <= 0) return
        ctx.globalAlpha = mp * env * 0.9
        ctx.beginPath()
        ctx.arc(mx, my, (14 + (2 - Math.abs(idx)) * 4) * uScale, 0, Math.PI * 2)
        ctx.strokeStyle = idx === 0 ? c2 : c1
        ctx.lineWidth = 2.6 * uScale
        ctx.stroke()
      })
      const beam = win(p, 0.32, 0.9)
      if (beam > 0) {
        const bx = cx
        const topY = Math.max(12, cy - 88 * uScale)
        const botY = Math.min(cssH - 12, cy + 44 * uScale)
        const beamEnv = Math.sin(beam * Math.PI) * env
        ctx.globalAlpha = 0.28 * beamEnv
        ctx.fillStyle = c1
        ctx.fillRect(bx - 22 * uScale, topY, 44 * uScale, botY - topY)
        ctx.globalAlpha = 0.78 * beamEnv
        drawCachedRadialGlow(ctx, bx, cy, 52 * uScale, c2, c1, 0.55, 0.67, 0.27)
      }
      break
    }

    // 11. Kael — Thundercloud Anvil + Sleek Vertical Lightning Halberd Drop
    case "h_kael": {
      const dropP = win(p, 0.14, 0.58)
      const spearY = Math.max(12, ty - 92 * uScale) + dropP * Math.min(92 * uScale, ty - 12)
      ctx.save()
      ctx.translate(tx, spearY)
      ctx.globalAlpha = env * (1 - win(p, 0.72, 1) * 0.7)
      drawSword(ctx, 94 * uScale, 14 * uScale, c1, "#ffffff")
      ctx.restore()
      if (p > 0.40) {
        const bp = win(p, 0.40, 0.98)
        for (let i = -1; i <= 1; i++) {
          ctx.globalAlpha = (1 - bp) * env
          drawBoltPath(ctx, tx, ty - 38 * uScale, tx + i * 48 * uScale, Math.min(cssH - 8, ty + 34 * uScale), 5, 11 * uScale, seed + i, c2, c1, 2.2 * uScale)
        }
        ctx.globalAlpha = (1 - bp) * 0.85 * env
        ctx.beginPath()
        ctx.arc(tx, ty, bp * Math.min(54 * uScale, minDim * 0.22), 0, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.6 * uScale
        ctx.stroke()
      }
      break
    }

    // 12. Nyx — 4-Corner Diamond Shadow Blink Trails
    case "h_nyx": {
      const box = 64 * uScale
      const corners: [number, number][] = [
        [tx, ty - box],
        [tx + box, ty],
        [tx, ty + box],
        [tx - box, ty],
        [tx, ty - box],
      ]
      const segP = win(p, 0.1, 0.75) * 4
      ctx.globalAlpha = 0.92 * env
      for (let i = 0; i < 4; i++) {
        const sp = clamp01(segP - i)
        if (sp <= 0) continue
        const [x1, y1] = corners[i]
        const [x2, y2] = corners[i + 1]
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x1 + (x2 - x1) * sp, y1 + (y2 - y1) * sp)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = Math.max(3, 6 * uScale)
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 13. Ozric — 12-Petal Geometric Ice Mandala + Colossal Falling Crystal Obelisk
    case "h_ozric": {
      const open = win(p, 0, 0.4)
      ctx.save()
      ctx.translate(tx, cssH * 0.22)
      ctx.rotate(p * 2.2)
      ctx.globalAlpha = 0.86 * env
      for (let k = 0; k < 12; k++) {
        ctx.rotate(Math.PI / 6)
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(44 * uScale * open, 0)
        ctx.strokeStyle = k % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2 * uScale
        ctx.stroke()
      }
      ctx.restore()
      const fall = win(p, 0.35, 0.78)
      if (fall > 0) {
        const oy = -40 * uScale + fall * (ty + 40 * uScale)
        ctx.globalAlpha = env * 0.92
        ctx.beginPath()
        ctx.moveTo(tx, oy + 42 * uScale)
        ctx.lineTo(tx - 18 * uScale, oy - 34 * uScale)
        ctx.lineTo(tx + 18 * uScale, oy - 34 * uScale)
        ctx.closePath()
        ctx.fillStyle = c1
        ctx.fill()
      }
      break
    }

    // 14. Vex — Cyber Mechanical Wings + 6 Hovering Drone Target Lasers
    case "h_vex": {
      const open = win(p, 0, 0.35)
      drawWing(ctx, cx, cy, 56 * uScale * open, 1, -0.2, c1, "#0ea5e9")
      drawWing(ctx, cx, cy, 56 * uScale * open, -1, 0.2, c1, "#0ea5e9")
      const droneCount = perf ? 4 : 6
      for (let i = 0; i < droneCount; i++) {
        const dx = cx + (i - (droneCount - 1) / 2) * 28 * uScale
        const dy = Math.max(18, cy - 58 * uScale - (i % 2) * 16 * uScale)
        ctx.globalAlpha = 0.9 * env
        drawHexagon(ctx, dx, dy, 7 * uScale, p * 4)
        ctx.strokeStyle = c1
        ctx.lineWidth = 2 * uScale
        ctx.stroke()
        if (p > 0.34 && p < 0.85) {
          ctx.beginPath()
          ctx.moveTo(dx, dy)
          ctx.lineTo(tx + ((i % 3) - 1) * 18 * uScale, ty + ((i % 2) - 0.5) * 18 * uScale)
          ctx.strokeStyle = i % 2 === 0 ? c2 : c1
          ctx.lineWidth = 2.2 * uScale
          ctx.stroke()
        }
      }
      break
    }

    // 15. Morgath — 4 Rising Spectral Tombstones + Glowing Soul Chains
    case "h_morgath": {
      const rise = win(p, 0.1, 0.5)
      const positions = [-1.5, -0.5, 0.5, 1.5].map(k => [tx + k * 28 * uScale, ty + (Math.abs(k) > 1 ? 12 : -8) * uScale] as [number, number])
      positions.forEach(([px, py]) => {
        const h = 36 * uScale * rise
        ctx.globalAlpha = 0.85 * env
        ctx.strokeStyle = c1
        ctx.lineWidth = 2.2 * uScale
        ctx.beginPath()
        ctx.roundRect(px - 10 * uScale, py - h, 20 * uScale, h, [9 * uScale, 9 * uScale, 0, 0])
        ctx.save()
        ctx.globalAlpha *= 0.25
        ctx.fillStyle = c1
        ctx.fill()
        ctx.restore()
        ctx.stroke()
      })
      if (p > 0.42) {
        ctx.globalAlpha = 0.85 * env
        ctx.beginPath()
        positions.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py - 18 * uScale) : ctx.lineTo(px, py - 18 * uScale)))
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.4 * uScale
        ctx.stroke()
      }
      break
    }

    // 16. Seraphine — Translucent 6-Winged Seraph Aura + Descending Judgment Blade
    case "h_seraphine": {
      const wSpan = Math.min(72 * uScale, cssW * 0.16) * win(p, 0, 0.36)
      ctx.globalAlpha = 0.86 * env
      for (let pair = 0; pair < 3; pair++) {
        const tilt = (pair - 1) * 0.32
        drawWing(ctx, cx, cy - pair * 8 * uScale, wSpan * (1 - pair * 0.14), 1, tilt, c1, c2)
        drawWing(ctx, cx, cy - pair * 8 * uScale, wSpan * (1 - pair * 0.14), -1, -tilt, c1, c2)
      }
      const swordP = win(p, 0.26, 0.76)
      if (swordP > 0) {
        const startY = Math.max(8, ty - 95 * uScale)
        ctx.save()
        ctx.translate(tx, startY + swordP * (ty - startY))
        ctx.globalAlpha = env * (1 - win(p, 0.72, 1) * 0.65)
        drawSword(ctx, 98 * uScale, 17 * uScale, c1, "#ffffff")
        ctx.restore()
      }
      const halo = win(p, 0.52, 0.98)
      if (halo > 0) {
        ctx.globalAlpha = (1 - halo) * 0.85 * env
        ctx.beginPath()
        ctx.arc(tx, ty, halo * Math.min(58 * uScale, minDim * 0.24), 0, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.8 * uScale
        ctx.stroke()
      }
      break
    }

    // 17. Drakthar — Glowing Dragon Eye Sigil + Sweeping Fire Wings
    case "h_drakthar": {
      const eyeEnv = p < 0.45 ? win(p, 0, 0.2) : 1 - win(p, 0.45, 0.7)
      if (eyeEnv > 0) {
        ctx.save()
        ctx.translate(cx, Math.max(26, cy - 28 * uScale))
        ctx.globalAlpha = eyeEnv * 0.85
        ctx.beginPath()
        ctx.ellipse(0, 0, 34 * uScale * eyeEnv, 13 * uScale * eyeEnv, 0, 0, Math.PI * 2)
        ctx.strokeStyle = c1
        ctx.lineWidth = 2.5 * uScale
        ctx.stroke()
        ctx.beginPath()
        ctx.ellipse(0, 0, 4.5 * uScale * eyeEnv, 11 * uScale * eyeEnv, 0, 0, Math.PI * 2)
        ctx.fillStyle = c2
        ctx.fill()
        ctx.restore()
      }
      const sweep = win(p, 0.24, 0.88)
      if (sweep > 0) {
        const sx = cx + (tx - cx) * sweep
        const sy = cy + (ty - cy) * sweep
        ctx.globalAlpha = 0.88 * env
        drawWing(ctx, sx, sy, 66 * uScale, 1, -0.3 + sweep * 0.55, c1, c2)
        drawWing(ctx, sx, sy, 66 * uScale, -1, 0.3 - sweep * 0.55, c1, c2)
      }
      break
    }

    // 18. Velka — Necromantic Waltz Ribbons + Rising Spectral Soul Flames
    case "h_velka": {
      const steps = perf ? 16 : 28
      for (let r = 0; r < 2; r++) {
        ctx.beginPath()
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * win(p, 0, 0.8)
          const ang = t * Math.PI * 3.5 + r * Math.PI
          const rad = 24 * uScale + t * 92 * uScale
          const x = tx + Math.cos(ang) * rad
          const y = ty + Math.sin(ang) * rad * 0.55 - t * 28 * uScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.globalAlpha = 0.88 * env
        ctx.strokeStyle = r === 0 ? c1 : c2
        ctx.lineWidth = Math.max(2.5, 4.5 * uScale)
        ctx.stroke()
      }
      break
    }

    // 19. Silvanir — Celestial Constellation Bow -> Screen-Spanning Starlight Shaft
    case "h_silvanir": {
      const bowP = win(p, 0, 0.42)
      ctx.save()
      ctx.translate(cx, cy)
      ctx.globalAlpha = 0.9 * env
      ctx.beginPath()
      ctx.arc(0, 0, 56 * uScale * bowP, -Math.PI * 0.45, Math.PI * 0.45, dir < 0)
      ctx.strokeStyle = c1
      ctx.lineWidth = 3.2 * uScale
      ctx.stroke()
      ctx.restore()
      const ray = win(p, 0.32, 0.88)
      if (ray > 0) {
        const w = Math.sin(ray * Math.PI) * 14 * uScale
        const reachX = cx + (tx - cx) * Math.min(1.08, ray * 1.45)
        const reachY = cy + (ty - cy) * Math.min(1.08, ray * 1.45)
        ctx.lineCap = "round"
        ctx.globalAlpha = 0.55 * env
        ctx.strokeStyle = c1
        ctx.lineWidth = Math.max(2, w * 1.4)
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(reachX, reachY)
        ctx.stroke()

        ctx.globalAlpha = 0.85 * env
        ctx.strokeStyle = "#ffffff"
        ctx.lineWidth = Math.max(1.2, w * 0.56)
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(reachX, reachY)
        ctx.stroke()
      }
      break
    }

    // 20. Kazumi — Torrential Diagonal Rain + 5-Pointed Clone Pentagram Slash
    case "h_kazumi": {
      const drops = perf ? 8 : 16
      ctx.globalAlpha = 0.5 * env
      for (let i = 0; i < drops; i++) {
        const rx = ((i * 79 + p * 420) % cssW)
        const ry = ((i * 53 + p * 680) % cssH)
        ctx.beginPath()
        ctx.moveTo(rx, ry)
        ctx.lineTo(rx - 14 * uScale, ry + 28 * uScale)
        ctx.strokeStyle = c2
        ctx.lineWidth = 1.6 * uScale
        ctx.stroke()
      }
      const starP = win(p, 0.16, 0.82)
      const order = [0, 2, 4, 1, 3, 0]
      const r = 68 * uScale
      ctx.globalAlpha = 0.94 * env
      for (let i = 0; i < 5; i++) {
        const sp = clamp01(starP * 5 - i)
        if (sp <= 0) continue
        const a1 = (order[i] / 5) * Math.PI * 2 - Math.PI / 2
        const a2 = (order[i + 1] / 5) * Math.PI * 2 - Math.PI / 2
        const x1 = tx + Math.cos(a1) * r
        const y1 = ty + Math.sin(a1) * r
        const x2 = tx + Math.cos(a2) * r
        const y2 = ty + Math.sin(a2) * r
        ctx.beginPath()
        ctx.moveTo(x1, y1)
        ctx.lineTo(x1 + (x2 - x1) * sp, y1 + (y2 - y1) * sp)
        ctx.strokeStyle = i % 2 === 0 ? c1 : "#ffffff"
        ctx.lineWidth = 4 * uScale
        ctx.stroke()
      }
      break
    }

    // 21. Zerathus — Reality Shatter Cubes + Imploding Abyssal Well
    case "h_zerathus": {
      const pull = p < 0.55 ? 1 - p * 1.4 : (p - 0.55) * 2.6
      const cnt = perf ? 6 : 10
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + p * 2.5
        const d = Math.abs(pull) * minDim * 0.44
        const sx = tx + Math.cos(a) * d
        const sy = ty + Math.sin(a) * d
        ctx.save()
        ctx.translate(sx, sy)
        ctx.rotate(p * 6 + i)
        ctx.globalAlpha = 0.85 * env
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.2 * uScale
        ctx.strokeRect(-9 * uScale, -9 * uScale, 18 * uScale, 18 * uScale)
        ctx.restore()
      }
      ctx.globalAlpha = 0.9 * env
      ctx.beginPath()
      ctx.arc(tx, ty, Math.max(6, (p < 0.55 ? 28 : 64 * (p - 0.55) * 2) * uScale), 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = 4 * uScale
      ctx.stroke()
      break
    }

    // 22. Orin — Hundred-Sword Gate Radial Halo -> Sleek Excalibur Cleave
    case "h_orin": {
      const swN = perf ? 7 : 11
      const fanP = win(p, 0, 0.38)
      const fadeFan = 1 - win(p, 0.55, 0.9)
      for (let i = 0; i < swN; i++) {
        const a = -Math.PI * 0.88 + (i / (swN - 1)) * Math.PI * 0.76
        const rx = cx + Math.cos(a) * 56 * uScale * fanP
        const ry = cy + Math.sin(a) * 56 * uScale * fanP
        ctx.save()
        ctx.translate(rx, ry)
        ctx.rotate(a + Math.PI * 0.5)
        ctx.globalAlpha = 0.82 * fadeFan * env
        drawSword(ctx, 26 * uScale, 5 * uScale, c1, c2)
        ctx.restore()
      }
      const cleave = win(p, 0.36, 0.86)
      if (cleave > 0) {
        ctx.save()
        ctx.translate(tx, ty)
        ctx.rotate(-0.4 * dir + cleave * 1.2 * dir)
        ctx.globalAlpha = env * (1 - win(p, 0.74, 1) * 0.65)
        drawSword(ctx, 102 * uScale, 16 * uScale, c1, "#ffffff")
        ctx.restore()
        ctx.globalAlpha = (1 - cleave) * 0.85 * env
        ctx.beginPath()
        ctx.arc(tx, ty, 50 * uScale, -Math.PI * 0.7, -Math.PI * 0.7 + Math.PI * 1.35 * cleave)
        ctx.strokeStyle = c2
        ctx.lineWidth = 4.5 * uScale
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 23. Xara — Hellfire Pentagram Floor + Blazing Z-Flicker Bolt
    case "h_xara": {
      ctx.save()
      ctx.translate(tx, ty + 14 * uScale)
      ctx.scale(1, 0.45)
      ctx.globalAlpha = 0.8 * env
      drawStarPoly(ctx, 0, 0, 76 * uScale, 32 * uScale, 5, p * 2.2)
      ctx.strokeStyle = c2
      ctx.lineWidth = 3 * uScale
      ctx.stroke()
      ctx.restore()
      const zp = win(p, 0.25, 0.82)
      if (zp > 0) {
        const pts: [number, number][] = [
          [tx - 62 * uScale, ty - 48 * uScale],
          [tx + 54 * uScale, ty - 28 * uScale],
          [tx - 54 * uScale, ty + 24 * uScale],
          [tx + 62 * uScale, ty + 48 * uScale],
        ]
        ctx.globalAlpha = env
        ctx.beginPath()
        pts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y)
          else if (i / 3 <= zp + 0.1) ctx.lineTo(x, y)
        })
        ctx.strokeStyle = c1
        ctx.lineWidth = 6 * uScale
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 24. Tianlong — Coiling Sinuous Oriental Dragon Spine from Caster to Target
    case "h_tianlong": {
      const segs = perf ? 14 : 22
      ctx.globalAlpha = 0.9 * env
      for (let i = 0; i < segs; i++) {
        const sp = clamp01(p * 1.4 - i * 0.03)
        if (sp <= 0) continue
        const x = cx + (tx - cx) * sp
        const y = cy + (ty - cy) * sp + Math.sin(sp * Math.PI * 2.6 + i * 0.22) * Math.min(44 * uScale, cssH * 0.16)
        const r = Math.max(3.5, (1 - i / segs) * 11 * uScale)
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fillStyle = i % 3 === 0 ? c2 : c1
        ctx.fill()
      }
      break
    }

    // 25. Riven — 3 Tilted Elliptical Atom Orbits + Gravitational Core
    case "h_riven": {
      ctx.save()
      ctx.translate(tx, ty)
      const r = 68 * uScale * win(p, 0, 0.35)
      ctx.globalAlpha = 0.88 * env
      for (let k = 0; k < 3; k++) {
        ctx.save()
        ctx.rotate((k / 3) * Math.PI + p * 1.6)
        ctx.beginPath()
        ctx.ellipse(0, 0, r, r * 0.34, 0, 0, Math.PI * 2)
        ctx.strokeStyle = k % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.4 * uScale
        ctx.stroke()
        ctx.restore()
      }
      ctx.beginPath()
      ctx.arc(0, 0, 14 * uScale * (p < 0.65 ? 1 : 1.9), 0, Math.PI * 2)
      ctx.fillStyle = "#ffffff"
      ctx.fill()
      ctx.restore()
      break
    }

    // 26. Aurion — Dual Rising Suns + Horizon-Wide Dawn Halos
    case "h_aurion": {
      const rise = win(p, 0, 0.55)
      const sunY = cssH * (0.85 - rise * 0.45)
      ctx.globalAlpha = 0.9 * env
      drawCachedRadialGlow(ctx, midX, sunY, 90 * uScale, "#ffffff", c1, 0.45, 1.0, 0.72)
      for (let r = 0; r < 3; r++) {
        ctx.globalAlpha = 0.55 * env
        ctx.beginPath()
        ctx.arc(midX, sunY, (32 + r * 26) * uScale * (0.6 + rise * 0.6), Math.PI, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.5 * uScale
        ctx.stroke()
      }
      break
    }

    // 27. Morwen — Hollow Crimson Eclipse Ring + 240-Degree Reaper Scythe Sweep
    case "h_morwen": {
      const moonR = 38 * uScale * win(p, 0, 0.3)
      const moonY = Math.max(28, ty - 34 * uScale)
      ctx.globalAlpha = 0.24 * env
      ctx.beginPath()
      ctx.arc(tx, moonY, Math.max(1, moonR * 0.85), 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = Math.max(4, moonR * 0.28)
      ctx.stroke()
      ctx.globalAlpha = 0.85 * env
      ctx.beginPath()
      ctx.arc(tx, moonY, moonR, 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = 2.8 * uScale
      ctx.stroke()
      const sw = win(p, 0.22, 0.78)
      if (sw > 0) {
        const a0 = -Math.PI * 0.85
        const a1 = a0 + Math.PI * 1.4 * sw
        const rSweep = Math.min(68 * uScale, minDim * 0.28)
        ctx.beginPath()
        ctx.arc(tx, ty, rSweep, a0, a1)
        ctx.strokeStyle = c1
        ctx.lineWidth = 10 * uScale
        ctx.lineCap = "round"
        ctx.stroke()
        ctx.strokeStyle = "#fbcfe8"
        ctx.lineWidth = 3 * uScale
        ctx.stroke()
      }
      break
    }

    // 28. Aetherion — 3-Arm Tri-Elemental Galaxy Spiral (Fire/Ice/Lightning)
    case "h_aetherion": {
      const cols = ["#f97316", "#38bdf8", "#fde047"]
      const steps = perf ? 14 : 22
      ctx.save()
      ctx.translate(tx, ty)
      ctx.rotate(p * 3.2)
      cols.forEach((col, arm) => {
        ctx.beginPath()
        for (let i = 0; i <= steps; i++) {
          const t = i / steps
          const a = (arm * Math.PI * 2) / 3 + t * 2.8
          const r = t * minDim * 0.48 * win(p, 0, 0.6)
          const x = Math.cos(a) * r
          const y = Math.sin(a) * r
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.globalAlpha = 0.9 * env
        ctx.strokeStyle = col
        ctx.lineWidth = 4.2 * uScale
        ctx.stroke()
      })
      ctx.restore()
      break
    }

    // 29. Calix — Cascading Matrix Hex Columns + 3-Bounce Hyper Laser
    case "h_calix": {
      const cols = perf ? 6 : 10
      ctx.globalAlpha = 0.45 * env
      for (let i = 0; i < cols; i++) {
        const x = ((i + 0.5) / cols) * cssW
        const y = ((p * 420 + i * 70) % cssH)
        ctx.fillStyle = c1
        ctx.fillRect(x - 1.5, y - 22 * uScale, 3, 22 * uScale)
      }
      const lp = win(p, 0.25, 0.85)
      if (lp > 0) {
        ctx.globalAlpha = env
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(tx, ty - 28 * uScale)
        if (lp > 0.35) ctx.lineTo(tx - 40 * uScale * dir, ty + 28 * uScale)
        if (lp > 0.7) ctx.lineTo(tx + 20 * uScale * dir, ty)
        ctx.strokeStyle = c2
        ctx.lineWidth = 4.5 * uScale
        ctx.stroke()
      }
      break
    }

    // 30. Yggdra — Growing World Tree Trunk + Orbiting Planet Orbs
    case "h_yggdra": {
      const g = win(p, 0, 0.55)
      ctx.save()
      ctx.translate(midX, cssH * 0.86)
      ctx.globalAlpha = 0.88 * env
      for (let b = -3; b <= 3; b++) {
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(b * 10 * uScale, -cssH * 0.28 * g, b * 36 * uScale, -cssH * 0.55 * g)
        ctx.strokeStyle = b === 0 ? c2 : c1
        ctx.lineWidth = Math.max(2, (5 - Math.abs(b)) * uScale)
        ctx.stroke()
        if (g > 0.55) {
          ctx.beginPath()
          ctx.arc(b * 36 * uScale, -cssH * 0.55 * g, 7 * uScale, 0, Math.PI * 2)
          ctx.fillStyle = b % 2 === 0 ? c2 : c1
          ctx.fill()
        }
      }
      ctx.restore()
      break
    }

    // 31. Vesper — 7 Floating Ghostly Lanterns + Soft Veil Wave
    case "h_vesper": {
      for (let i = 0; i < 7; i++) {
        const lx = cssW * (0.14 + (i / 6) * 0.72)
        const ly = cssH * (0.62 - p * 0.28) + Math.sin(p * 6 + i) * 14 * uScale
        ctx.globalAlpha = 0.85 * env
        ctx.beginPath()
        ctx.roundRect(lx - 7 * uScale, ly - 10 * uScale, 14 * uScale, 20 * uScale, 5 * uScale)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2 * uScale
        ctx.stroke()
      }
      break
    }

    // 32. Morbus — Crossed Alchemy Flasks Shattering + Toxic Spore Rings
    case "h_morbus": {
      const burst = win(p, 0.38, 0.95)
      if (p < 0.45) {
        for (const sgn of [-1, 1]) {
          ctx.save()
          ctx.translate(tx + sgn * 18 * uScale, cssH * (0.1 + p * 0.8))
          ctx.rotate(sgn * 0.4 + p * 3)
          ctx.globalAlpha = env
          ctx.beginPath()
          ctx.arc(0, 6 * uScale, 11 * uScale, 0, Math.PI * 2)
          ctx.fillStyle = sgn > 0 ? c1 : c2
          ctx.fill()
          ctx.restore()
        }
      }
      if (burst > 0) {
        for (let k = 0; k < 4; k++) {
          ctx.globalAlpha = (1 - burst) * 0.8 * env
          ctx.beginPath()
          ctx.arc(tx, ty, (18 + k * 24) * uScale * burst, 0, Math.PI * 2)
          ctx.strokeStyle = k % 2 === 0 ? c1 : c2
          ctx.lineWidth = 3 * uScale
          ctx.stroke()
        }
      }
      break
    }

    // 33. Zephyr — Horizontal Desert Tornado Funnel + 8 Sand Darts
    case "h_zephyr": {
      const funP = win(p, 0.05, 0.75)
      ctx.globalAlpha = 0.8 * env
      for (let i = 0; i < 6; i++) {
        const t = i / 5
        const rx = cx + (tx - cx) * t * funP
        const ry = cy + (ty - cy) * t * funP
        ctx.beginPath()
        ctx.ellipse(rx, ry, 10 * uScale, (12 + t * 34) * uScale, 0, 0, Math.PI * 2)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.4 * uScale
        ctx.stroke()
      }
      break
    }

    // 34. Lynx — Vertical Dimension Rift Tear + Instant X-Phase Execution
    case "h_lynx": {
      const rift = p < 0.55 ? win(p, 0, 0.25) : 1 - win(p, 0.75, 1)
      ctx.globalAlpha = 0.9 * rift * env
      ctx.beginPath()
      ctx.moveTo(tx, ty - 58 * uScale)
      ctx.lineTo(tx + 10 * uScale, ty)
      ctx.lineTo(tx, ty + 58 * uScale)
      ctx.lineTo(tx - 10 * uScale, ty)
      ctx.closePath()
      ctx.save()
      ctx.globalAlpha *= 0.35
      ctx.fillStyle = c1
      ctx.fill()
      ctx.restore()
      ctx.strokeStyle = c1
      ctx.lineWidth = 2.8 * uScale
      ctx.stroke()
      if (p > 0.42) {
        const xp = win(p, 0.42, 0.78)
        for (const sgn of [-1, 1]) {
          ctx.beginPath()
          ctx.moveTo(tx - 44 * uScale, ty - sgn * 44 * uScale)
          ctx.lineTo(tx - 44 * uScale + 88 * uScale * xp, ty - sgn * 44 * uScale + sgn * 88 * uScale * xp)
          ctx.strokeStyle = c2
          ctx.lineWidth = 4 * uScale
          ctx.stroke()
        }
      }
      break
    }

    // 35. Pestis — Pulsing Bio-Core + Branching Toxic Vein Web
    case "h_pestis": {
      const pulse = 1 + Math.sin(p * Math.PI * 6) * 0.22
      ctx.globalAlpha = 0.85 * env
      ctx.beginPath()
      ctx.arc(cx, cy, 17 * uScale * pulse, 0, Math.PI * 2)
      ctx.strokeStyle = c2
      ctx.lineWidth = 2.6 * uScale
      ctx.stroke()
      const web = win(p, 0.2, 0.85)
      const reach = Math.min(84 * uScale, minDim * 0.34) * web
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.2
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.quadraticCurveTo(cx + Math.cos(a + 0.35) * reach * 0.55, cy + Math.sin(a + 0.35) * reach * 0.55, cx + Math.cos(a) * reach, cy + Math.sin(a) * reach)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.2 * uScale
        ctx.stroke()
      }
      break
    }

    // 36. Raijin — Circle of 6 Taiko Thunder Drums + 5 Simultaneous Bolts
    case "h_raijin": {
      const drumN = 6
      for (let i = 0; i < drumN; i++) {
        const a = -Math.PI * 0.9 + (i / (drumN - 1)) * Math.PI * 0.8
        const dx = cx + Math.cos(a) * 52 * uScale
        const dy = cy + Math.sin(a) * 52 * uScale
        ctx.globalAlpha = 0.9 * env
        ctx.beginPath()
        ctx.arc(dx, dy, 10 * uScale, 0, Math.PI * 2)
        ctx.strokeStyle = c1
        ctx.lineWidth = 2.5 * uScale
        ctx.stroke()
        if (p > 0.3 && p < 0.88) {
          drawBoltPath(ctx, dx, dy, tx + (i - 2.5) * 18 * uScale, ty + ((i % 2) - 0.5) * 20 * uScale, 5, 10 * uScale, seed + i, c2, c1, 2 * uScale)
        }
      }
      break
    }

    // 37. Spectra — Kaleidoscope Diamond Mirrors + Bouncing Prism Rays
    case "h_spectra": {
      const mPts: [number, number][] = [
        [midX - 90 * uScale, cssH * 0.24],
        [midX + 80 * uScale, cssH * 0.2],
        [tx + 34 * uScale, ty - 34 * uScale],
        [tx - 34 * uScale, ty + 34 * uScale],
        [tx, ty],
      ]
      ctx.globalAlpha = 0.9 * env
      mPts.forEach(([mx, my], idx) => {
        ctx.save()
        ctx.translate(mx, my)
        ctx.rotate(p * 2 + idx)
        ctx.strokeStyle = idx % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.2 * uScale
        ctx.strokeRect(-10 * uScale, -16 * uScale, 20 * uScale, 32 * uScale)
        ctx.restore()
      })
      const rp = win(p, 0.2, 0.85)
      if (rp > 0) {
        ctx.beginPath()
        mPts.forEach(([mx, my], i) => {
          if (i === 0) ctx.moveTo(cx, cy)
          if (i / mPts.length <= rp + 0.1) ctx.lineTo(mx, my)
        })
        ctx.strokeStyle = "#ffffff"
        ctx.lineWidth = 3 * uScale
        ctx.stroke()
      }
      break
    }

    // 38. Typhon — Cyclone Barrel Rings + Focused Vortex Beam
    case "h_typhon": {
      const charge = win(p, 0, 0.4)
      for (let i = 0; i < 5; i++) {
        const rx = cx + i * 20 * uScale * dir * charge
        ctx.globalAlpha = 0.85 * env
        ctx.beginPath()
        ctx.ellipse(rx, cy, 7 * uScale, (24 - i * 2.5) * uScale, 0, 0, Math.PI * 2)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.4 * uScale
        ctx.stroke()
      }
      const fire = win(p, 0.34, 0.9)
      if (fire > 0) {
        const bx = cx + (tx - cx) * Math.min(1, fire * 1.35)
        const by = cy + (ty - cy) * Math.min(1, fire * 1.35)
        const fireEnv = Math.sin(fire * Math.PI)
        const lw = Math.max(4, fireEnv * 20 * uScale)
        ctx.lineCap = "round"
        ctx.globalAlpha = fireEnv * 0.58 * env
        ctx.strokeStyle = c1
        ctx.lineWidth = lw
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(bx, by)
        ctx.stroke()

        ctx.globalAlpha = fireEnv * 0.85 * env
        ctx.strokeStyle = c2
        ctx.lineWidth = Math.max(2, lw * 0.48)
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(bx, by)
        ctx.stroke()
      }
      break
    }

    // 39. Nemesis Plague — Rotating Double-Helix DNA Bio-Strands
    case "h_nemesis_plague": {
      const pts = perf ? 14 : 22
      const reach = win(p, 0, 0.82)
      for (let s = 0; s < 2; s++) {
        ctx.beginPath()
        for (let i = 0; i <= pts; i++) {
          const t = (i / pts) * reach
          const x = cx + (tx - cx) * t
          const y = cy + (ty - cy) * t + Math.sin(t * Math.PI * 4 + p * 8 + s * Math.PI) * 26 * uScale
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.globalAlpha = 0.9 * env
        ctx.strokeStyle = s === 0 ? c1 : c2
        ctx.lineWidth = 3.2 * uScale
        ctx.stroke()
      }
      break
    }

    // 40. Mirage — 8 Phantom Clones Closing In Octagonally
    case "h_mirage": {
      const closeP = win(p, 0.1, 0.78)
      const rad = (1 - closeP * 0.75) * minDim * 0.44
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + p * 3.5
        const px = tx + Math.cos(a) * rad
        const py = ty + Math.sin(a) * rad
        ctx.globalAlpha = env * 0.88
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(tx, ty)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 2.2 * uScale
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(px, py, 7 * uScale, 0, Math.PI * 2)
        ctx.fillStyle = "#ffffff"
        ctx.fill()
      }
      break
    }

    // 41. Scalebreaker — Fiery Chain Harpoon + Dragon-Scale Shatter Shards
    case "h_scalebreaker": {
      const hp = win(p, 0, 0.48)
      const hx = cx + (tx - cx) * hp
      const hy = cy + (ty - cy) * hp
      ctx.globalAlpha = env
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(hx, hy)
      ctx.strokeStyle = c1
      ctx.lineWidth = 4 * uScale
      ctx.stroke()
      if (p > 0.45) {
        const sh = win(p, 0.45, 0.98)
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2
          drawHexagon(ctx, tx + Math.cos(a) * sh * 68 * uScale, ty + Math.sin(a) * sh * 68 * uScale, 8 * uScale, p * 4)
          ctx.fillStyle = c2
          ctx.fill()
        }
      }
      break
    }

    // 42. Wyrmcaller — Twin Crisscrossing Fire-Serpent Arcs
    case "h_wyrmcaller": {
      const wp = win(p, 0.1, 0.86)
      for (const sgn of [-1, 1]) {
        ctx.beginPath()
        for (let i = 0; i <= 16; i++) {
          const t = (i / 16) * wp
          const x = cx + (tx - cx) * t
          const y = cy + (ty - cy) * t + Math.sin(t * Math.PI * 2) * 58 * uScale * sgn
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        }
        ctx.globalAlpha = 0.92 * env
        ctx.strokeStyle = sgn > 0 ? c1 : c2
        ctx.lineWidth = 6 * uScale
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 43. Rotweaver — Rising Bone-Rib Cage Arches + Withering Tendrils
    case "h_rotweaver": {
      const rise = win(p, 0, 0.55)
      for (let k = -2; k <= 2; k++) {
        ctx.globalAlpha = 0.85 * env
        ctx.beginPath()
        ctx.arc(tx + k * 14 * uScale, ty + 18 * uScale, (28 + (2 - Math.abs(k)) * 14) * uScale * rise, Math.PI, 0)
        ctx.strokeStyle = k % 2 === 0 ? c1 : c2
        ctx.lineWidth = 3.2 * uScale
        ctx.stroke()
      }
      break
    }

    // 44. Carrier — Radial Viral Spore Burst + Crimson Beast Claw
    case "h_carrier": {
      const sp = win(p, 0.12, 0.88)
      const cnt = perf ? 8 : 14
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * Math.PI * 2 + seed
        const d = sp * minDim * 0.55
        ctx.globalAlpha = (1 - sp * 0.4) * env
        ctx.beginPath()
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5.5 * uScale, 0, Math.PI * 2)
        ctx.fillStyle = i % 2 === 0 ? c1 : c2
        ctx.fill()
      }
      break
    }

    // 45. Thornmaw — Metallic Feather Wing Fortress + Steel Quill Fan
    case "h_thornmaw": {
      drawWing(ctx, cx, cy, 56 * uScale, 1, -0.15, c1, c2)
      drawWing(ctx, cx, cy, 56 * uScale, -1, 0.15, c1, c2)
      const qp = win(p, 0.28, 0.88)
      if (qp > 0) {
        const baseA = Math.atan2(ty - cy, tx - cx)
        const dist = Math.hypot(tx - cx, ty - cy) + 28 * uScale
        for (let i = -2; i <= 2; i++) {
          const a = baseA + i * 0.12
          const qx = cx + Math.cos(a) * qp * dist
          const qy = cy + Math.sin(a) * qp * dist
          ctx.globalAlpha = env
          ctx.beginPath()
          ctx.moveTo(qx - Math.cos(a) * 18 * uScale, qy - Math.sin(a) * 18 * uScale)
          ctx.lineTo(qx, qy)
          ctx.strokeStyle = c2
          ctx.lineWidth = 2.8 * uScale
          ctx.lineCap = "round"
          ctx.stroke()
        }
      }
      break
    }

    // 46. Ghostcode — Rotating 3D Wireframe Cube + Siphon Beams Back to Caster
    case "h_ghostcode": {
      ctx.save()
      ctx.translate(tx, ty)
      const s = 32 * uScale * win(p, 0, 0.35)
      const rot = p * 3.2
      ctx.globalAlpha = 0.88 * env
      ctx.strokeStyle = c1
      ctx.lineWidth = 2.2 * uScale
      ctx.save(); ctx.rotate(rot); ctx.strokeRect(-s, -s, s * 2, s * 2); ctx.restore()
      ctx.save(); ctx.rotate(-rot * 0.7); ctx.strokeStyle = c2; ctx.strokeRect(-s * 0.72, -s * 0.72, s * 1.44, s * 1.44); ctx.restore()
      ctx.restore()
      const dp = win(p, 0.25, 0.88)
      if (dp > 0) {
        for (let i = 0; i < 4; i++) {
          const t = clamp01(dp * 1.3 - i * 0.14)
          const bx = tx + (cx - tx) * t
          const by = ty + (cy - ty) * t + Math.sin(t * Math.PI) * (i - 1.5) * 16 * uScale
          ctx.fillStyle = c1
          ctx.fillRect(bx - 5 * uScale, by - 5 * uScale, 10 * uScale, 10 * uScale)
        }
      }
      break
    }

    // 47. Wraithblade — Towering Phantom Greatsword + Ghostly Afterimage
    case "h_wraithblade": {
      const cut = win(p, 0.16, 0.72)
      for (let ghost = 0; ghost < 2; ghost++) {
        ctx.save()
        ctx.translate(tx, ty)
        ctx.rotate((-0.7 + cut * 1.5 - ghost * 0.25) * dir)
        ctx.globalAlpha = (ghost === 0 ? 0.92 : 0.42) * env
        drawSword(ctx, 156 * uScale, 24 * uScale, ghost === 0 ? c1 : c2, "#ffffff")
        ctx.restore()
      }
      break
    }

    // 48. Tempestrix — Harmonic Soundwave Arcs + Singing Storm Bolts
    case "h_tempestrix": {
      for (let w = 0; w < 4; w++) {
        const wp = win(p, w * 0.12, 0.68 + w * 0.08)
        if (wp <= 0) continue
        ctx.globalAlpha = (1 - wp) * 0.85 * env
        ctx.beginPath()
        ctx.arc(cx, cy, wp * Math.min(115 * uScale, minDim * 0.42), -Math.PI * 0.35, Math.PI * 0.35, dir < 0)
        ctx.strokeStyle = w % 2 === 0 ? c1 : c2
        ctx.lineWidth = 3.2 * uScale
        ctx.stroke()
      }
      if (p > 0.35) {
        drawBoltPath(ctx, tx, Math.max(8, ty - 90 * uScale), tx, ty, 6, 13 * uScale, seed, c1, "#ffffff", 2.6 * uScale)
      }
      break
    }

    // 49. Floren — Dancing Footstep Arc + Swirling Rose-Petal Rapier Thrust
    case "h_florenwalker": {
      const stepP = win(p, 0, 0.65)
      for (let i = 0; i < 5; i++) {
        if (i / 4 > stepP) break
        const fx = cx + (tx - cx) * (i / 4)
        const fy = cy + Math.sin(i * 1.6) * 28 * uScale
        ctx.globalAlpha = 0.78 * env
        ctx.beginPath()
        ctx.ellipse(fx, fy, 7 * uScale, 3.5 * uScale, i % 2 === 0 ? 0.3 : -0.3, 0, Math.PI * 2)
        ctx.fillStyle = c2
        ctx.fill()
      }
      if (p > 0.45) {
        const rp = win(p, 0.45, 0.9)
        ctx.globalAlpha = env
        ctx.beginPath()
        ctx.moveTo(tx - 60 * uScale * dir, ty)
        ctx.lineTo(tx + 60 * uScale * dir * rp, ty)
        ctx.strokeStyle = c1
        ctx.lineWidth = 5 * uScale
        ctx.stroke()
      }
      break
    }

    // 50. Ksan — Golden Tower Shield Shattering into Blazing Greatsword Slam
    case "h_ksan": {
      if (p < 0.46) {
        const sp = win(p, 0, 0.35)
        ctx.save()
        ctx.translate(cx, cy)
        ctx.globalAlpha = 0.92 * env
        ctx.strokeStyle = c1
        ctx.lineWidth = 4 * uScale
        ctx.strokeRect(-26 * uScale * sp, -36 * uScale * sp, 52 * uScale * sp, 72 * uScale * sp)
        ctx.restore()
      } else {
        const sw = win(p, 0.44, 0.88)
        ctx.save()
        ctx.translate(tx, ty)
        ctx.rotate((-0.8 + sw * 1.4) * dir)
        ctx.globalAlpha = env
        drawSword(ctx, 150 * uScale, 26 * uScale, c1, c2)
        ctx.restore()
      }
      break
    }

    // 51. Rax (h_deckhand_rax) — Iron Grappling Hook Line + Twin Cutlass X
    case "h_deckhand_rax": {
      const hook = win(p, 0, 0.45)
      ctx.globalAlpha = env
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.lineTo(cx + (tx - cx) * hook, cy + (ty - cy) * hook)
      ctx.strokeStyle = c2
      ctx.lineWidth = 3.2 * uScale
      ctx.stroke()
      if (p > 0.42) {
        const xp = win(p, 0.42, 0.85)
        for (const sgn of [-1, 1]) {
          ctx.beginPath()
          ctx.arc(tx, ty, 52 * uScale, sgn * 0.5 - 0.6, sgn * 0.5 - 0.6 + 1.4 * xp)
          ctx.strokeStyle = sgn > 0 ? c1 : c2
          ctx.lineWidth = 6 * uScale
          ctx.stroke()
        }
      }
      break
    }

    // 52. Belle (h_ironside_belle) — 3 Powder Kegs + Golden Doubloon Blast
    case "h_ironside_belle": {
      const kegs = [-1, 0, 1]
      if (p < 0.52) {
        kegs.forEach((k, i) => {
          const kp = win(p, i * 0.06, 0.45)
          const kx = cx + (tx + k * 24 * uScale - cx) * kp
          const ky = cy + (ty - cy) * kp - Math.sin(kp * Math.PI) * 40 * uScale
          ctx.globalAlpha = 0.88 * env
          ctx.beginPath()
          ctx.roundRect(kx - 8 * uScale, ky - 10 * uScale, 16 * uScale, 20 * uScale, 4 * uScale)
          ctx.save()
          ctx.globalAlpha *= 0.45
          ctx.fillStyle = c1
          ctx.fill()
          ctx.restore()
          ctx.strokeStyle = c2
          ctx.lineWidth = 2 * uScale
          ctx.stroke()
        })
      } else {
        const bp = win(p, 0.5, 0.96)
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + seed
          const d = bp * 68 * uScale
          ctx.globalAlpha = (1 - bp * 0.55) * env
          ctx.beginPath()
          ctx.arc(tx + Math.cos(a) * d, ty + Math.sin(a) * d, 5 * uScale, 0, Math.PI * 2)
          ctx.fillStyle = i % 2 === 0 ? c2 : c1
          ctx.fill()
        }
      }
      break
    }

    // 53. Redrogue — Crimson Sabre Arcs + Stolen Buff Emblem Siphon
    case "h_redrogue": {
      const sp = win(p, 0.1, 0.65)
      ctx.globalAlpha = 0.92 * env
      ctx.beginPath()
      ctx.arc(tx, ty, 58 * uScale, -Math.PI * 0.7, -Math.PI * 0.7 + Math.PI * 1.4 * sp)
      ctx.strokeStyle = c1
      ctx.lineWidth = 8 * uScale
      ctx.stroke()
      const orbP = win(p, 0.35, 0.9)
      if (orbP > 0) {
        for (let i = 0; i < 3; i++) {
          const t = clamp01(orbP * 1.2 - i * 0.15)
          ctx.beginPath()
          ctx.arc(tx + (cx - tx) * t, ty + (cy - ty) * t - Math.sin(t * Math.PI) * 32 * uScale, 7 * uScale, 0, Math.PI * 2)
          ctx.fillStyle = c2
          ctx.fill()
        }
      }
      break
    }

    // 54. Voss — Spinning Golden Astrolabe Compass Rose + Bomb Target X
    case "h_navigator_voss": {
      ctx.save()
      ctx.translate(tx, ty)
      ctx.rotate(p * 3)
      ctx.globalAlpha = 0.88 * env
      drawStarPoly(ctx, 0, 0, 56 * uScale, 16 * uScale, 8, 0)
      ctx.strokeStyle = c1
      ctx.lineWidth = 2.4 * uScale
      ctx.stroke()
      ctx.restore()
      break
    }

    // 55. Capitão (h_ghostcaptain) — Spectral Galleon Hull Silhouette + Phantom Salvo
    case "h_ghostcaptain": {
      const shipX = cx + (midX - cx) * win(p, 0, 0.45)
      ctx.save()
      ctx.translate(shipX, midY + 24 * uScale)
      ctx.scale(dir, 1)
      ctx.globalAlpha = 0.82 * env
      ctx.beginPath()
      ctx.moveTo(-48 * uScale, 0)
      ctx.lineTo(54 * uScale, 0)
      ctx.lineTo(36 * uScale, 24 * uScale)
      ctx.lineTo(-34 * uScale, 24 * uScale)
      ctx.closePath()
      ctx.strokeStyle = c1
      ctx.lineWidth = 3 * uScale
      ctx.stroke()
      // Mast & sail
      ctx.beginPath()
      ctx.moveTo(0, 0); ctx.lineTo(0, -52 * uScale); ctx.lineTo(30 * uScale, -24 * uScale); ctx.lineTo(0, -10 * uScale)
      ctx.strokeStyle = c2
      ctx.stroke()
      ctx.restore()
      break
    }

    // 56. Darios (h_pirateking_darios) — Sky-Splitting Giant Anchor Meteor
    case "h_pirateking_darios": {
      const drop = win(p, 0.16, 0.68)
      const ay = -50 * uScale + drop * (ty + 50 * uScale)
      ctx.save()
      ctx.translate(tx, ay)
      ctx.globalAlpha = env * 0.94
      ctx.strokeStyle = c1
      ctx.lineWidth = 5 * uScale
      ctx.beginPath()
      ctx.moveTo(0, -44 * uScale); ctx.lineTo(0, 34 * uScale)
      ctx.moveTo(-22 * uScale, -26 * uScale); ctx.lineTo(22 * uScale, -26 * uScale)
      ctx.arc(0, 8 * uScale, 28 * uScale, 0.15 * Math.PI, 0.85 * Math.PI)
      ctx.stroke()
      ctx.restore()
      break
    }

    // 57. Corala (h_coralwarden) — Blooming Crystal Coral Fans + Rising Pearl Bubbles
    case "h_coralwarden": {
      const bloom = win(p, 0, 0.55)
      for (let i = -2; i <= 2; i++) {
        const bx = cx + i * 24 * uScale
        ctx.globalAlpha = 0.85 * env
        ctx.beginPath()
        ctx.moveTo(bx, cssH * 0.85)
        ctx.lineTo(bx + i * 10 * uScale, cssH * (0.85 - 0.34 * bloom))
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 4 * uScale
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 58. Tidus (h_tideblade) — Dual S-Curved Ocean Jetstreams + Trident Thrust
    case "h_tideblade": {
      const tp = win(p, 0.1, 0.78)
      ctx.globalAlpha = 0.9 * env
      for (const sgn of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.bezierCurveTo(midX, cy - 55 * uScale * sgn, midX, ty + 55 * uScale * sgn, cx + (tx - cx) * tp, cy + (ty - cy) * tp)
        ctx.strokeStyle = sgn > 0 ? c1 : c2
        ctx.lineWidth = 4.5 * uScale
        ctx.stroke()
      }
      break
    }

    // 59. Sirenia (h_abyssalwitch) — 6 Writhing Abyssal Kraken Tentacles
    case "h_abyssalwitch": {
      const wp = win(p, 0.1, 0.85)
      for (let i = 0; i < 6; i++) {
        const bx = tx + (i - 2.5) * 28 * uScale
        ctx.globalAlpha = 0.88 * env
        ctx.beginPath()
        ctx.moveTo(bx, cssH)
        ctx.quadraticCurveTo(bx + Math.sin(p * 8 + i) * 32 * uScale, ty + 32 * uScale, tx, ty + (1 - wp) * 80 * uScale)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = Math.max(2.5, 6 * uScale * (1 - i * 0.06))
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 60. Gargos (h_tideguard) — Interlocking Aquamarine Hex Scale Dome
    case "h_tideguard": {
      const open = win(p, 0, 0.55)
      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          const hx = cx + c * 32 * uScale + (r % 2) * 16 * uScale
          const hy = cy + r * 28 * uScale
          ctx.globalAlpha = 0.78 * open * env
          drawHexagon(ctx, hx, hy, 16 * uScale * open)
          ctx.strokeStyle = (r + c) % 2 === 0 ? c1 : c2
          ctx.lineWidth = 2.2 * uScale
          ctx.stroke()
        }
      }
      break
    }

    // 61. Nyx'alis (h_deepstrike) — Submarine Sonar Pings -> Imploding Depth Charge
    case "h_deepstrike": {
      const ping = win(p, 0, 0.58)
      const rad = (1 - ping) * minDim * 0.52
      ctx.globalAlpha = 0.9 * env
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        ctx.arc(tx, ty, Math.max(4, rad + k * 18 * uScale), 0, Math.PI * 2)
        ctx.strokeStyle = k === 0 ? c2 : c1
        ctx.lineWidth = 2.5 * uScale
        ctx.stroke()
      }
      if (p > 0.56) {
        const exp = win(p, 0.56, 0.98)
        ctx.globalAlpha = (1 - exp) * env
        ctx.beginPath()
        ctx.arc(tx, ty, exp * minDim * 0.48, 0, Math.PI * 2)
        ctx.fillStyle = c1
        ctx.fill()
      }
      break
    }

    // 62. Leviax (h_leviathan_rex) — Focused Spectral Tidal Surge + Hydro Slash
    case "h_leviathan_rex": {
      const surge = win(p, 0.08, 0.85)
      const wx = cx + (tx - cx) * Math.min(1.04, surge * 1.15)
      const wy = cy + (ty - cy) * Math.min(1.04, surge * 1.15)
      const crestR = Math.min(72 * uScale, minDim * 0.28)
      ctx.globalAlpha = 0.86 * env * (1 - win(p, 0.72, 1) * 0.65)
      ctx.beginPath()
      ctx.arc(wx, wy, crestR, -Math.PI * 0.6, Math.PI * 0.6, dir < 0)
      ctx.strokeStyle = c1
      ctx.lineWidth = 10 * uScale
      ctx.lineCap = "round"
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(wx + 6 * uScale * dir, wy, crestR * 0.86, -Math.PI * 0.52, Math.PI * 0.52, dir < 0)
      ctx.strokeStyle = c2
      ctx.lineWidth = 4 * uScale
      ctx.stroke()
      if (surge > 0.55) {
        const bp = win(p, 0.55, 0.98)
        ctx.globalAlpha = (1 - bp) * 0.85 * env
        ctx.beginPath()
        ctx.arc(tx, ty, bp * Math.min(62 * uScale, minDim * 0.25), 0, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 3 * uScale
        ctx.stroke()
      }
      break
    }

    // 63. Ferro (h_deckguard_ferro) — Translucent Armored Battleship Ramming Prow
    case "h_deckguard_ferro": {
      const ram = win(p, 0.1, 0.72)
      const px = cx + (tx - cx) * ram
      ctx.save()
      ctx.translate(px, ty)
      ctx.scale(dir, 1)
      ctx.globalAlpha = 0.9 * env
      ctx.beginPath()
      ctx.moveTo(-38 * uScale, -26 * uScale)
      ctx.lineTo(36 * uScale, 0)
      ctx.lineTo(-38 * uScale, 26 * uScale)
      ctx.closePath()
      ctx.save()
      ctx.globalAlpha *= 0.35
      ctx.fillStyle = c1
      ctx.fill()
      ctx.restore()
      ctx.strokeStyle = c2
      ctx.lineWidth = 3.5 * uScale
      ctx.stroke()
      ctx.restore()
      break
    }

    // 64. Cross (h_rifleman_cross) — Twin Crossed Naval Cannons + Rapid Tracer Shells
    case "h_rifleman_cross": {
      const shots = 4
      for (let i = 0; i < shots; i++) {
        const sp = win(p, 0.12 + i * 0.14, 0.54 + i * 0.12)
        if (sp <= 0 || sp >= 1) continue
        const sy = cy + (i % 2 === 0 ? -16 : 16) * uScale
        const x = cx + (tx - cx) * sp
        const y = sy + (ty - sy) * sp
        ctx.globalAlpha = env
        ctx.beginPath()
        ctx.moveTo(x - 36 * uScale * dir, y)
        ctx.lineTo(x, y)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = 6 * uScale
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }

    // 65. Steel (h_commodore_steel) — Synchronized Admiralty V-Chevron Formation
    case "h_commodore_steel": {
      const vp = win(p, 0.1, 0.78)
      for (let k = 0; k < 3; k++) {
        const vx = cx + (tx - cx) * clamp01(vp * 1.2 - k * 0.16)
        ctx.globalAlpha = 0.9 * env
        ctx.beginPath()
        ctx.moveTo(vx - 34 * uScale * dir, midY - 48 * uScale)
        ctx.lineTo(vx + 16 * uScale * dir, midY)
        ctx.lineTo(vx - 34 * uScale * dir, midY + 48 * uScale)
        ctx.strokeStyle = k === 0 ? c2 : c1
        ctx.lineWidth = 4.5 * uScale
        ctx.stroke()
      }
      break
    }

    // 66. Aidela (h_shipsurgeon) — Glowing Medical Cross Beacon + Triage Wave Rings
    case "h_shipsurgeon": {
      const open = win(p, 0, 0.45)
      ctx.save()
      ctx.translate(cx, cy)
      ctx.globalAlpha = 0.72 * env
      ctx.strokeStyle = c1
      ctx.lineWidth = 3 * uScale
      ctx.strokeRect(-6 * uScale, -24 * uScale * open, 12 * uScale, 48 * uScale * open)
      ctx.strokeRect(-24 * uScale * open, -6 * uScale, 48 * uScale * open, 12 * uScale)
      ctx.restore()
      for (let r = 0; r < 3; r++) {
        const rp = win(p, 0.2 + r * 0.16, 0.85 + r * 0.05)
        if (rp <= 0) continue
        ctx.globalAlpha = (1 - rp) * 0.75 * env
        ctx.beginPath()
        ctx.arc(cx, cy, rp * Math.min(82 * uScale, minDim * 0.34), 0, Math.PI * 2)
        ctx.strokeStyle = c2
        ctx.lineWidth = 2.4 * uScale
        ctx.stroke()
      }
      break
    }

    // 67. Kira (h_dreadnought_kira) — Transforming Dreadnought Turret Locks + Salvo
    case "h_dreadnought_kira": {
      const lock = win(p, 0, 0.45)
      ctx.save()
      ctx.translate(cx, cy)
      ctx.globalAlpha = 0.9 * env
      for (const sgn of [-1, 1]) {
        ctx.strokeStyle = c1
        ctx.lineWidth = 3 * uScale
        ctx.strokeRect(-14 * uScale, sgn * 30 * uScale * lock - 10 * uScale, 42 * uScale, 16 * uScale)
      }
      ctx.restore()
      if (p > 0.4) {
        const sp = win(p, 0.4, 0.88)
        for (const sgn of [-1, 1]) {
          const bx = cx + (tx - cx) * sp
          const by = cy + sgn * 24 * uScale + (ty - cy - sgn * 24 * uScale) * sp
          ctx.beginPath()
          ctx.arc(bx, by, 10 * uScale, 0, Math.PI * 2)
          ctx.fillStyle = c2
          ctx.fill()
        }
      }
      break
    }

    // 68. Admiral Vayne — 5 Ghostly Horizon Battleships + Synchronized Orbital Fleet Barrage
    case "h_admiral_vayne": {
      const fleet = 5
      for (let i = 0; i < fleet; i++) {
        const fx = cssW * (0.18 + i * 0.16)
        const fy = cssH * 0.22
        ctx.globalAlpha = 0.82 * env
        ctx.beginPath()
        ctx.moveTo(fx - 20 * uScale, fy)
        ctx.lineTo(fx + 20 * uScale, fy)
        ctx.lineTo(fx + 12 * uScale, fy + 9 * uScale)
        ctx.lineTo(fx - 12 * uScale, fy + 9 * uScale)
        ctx.closePath()
        ctx.save()
        ctx.globalAlpha *= 0.35
        ctx.fillStyle = c2
        ctx.fill()
        ctx.restore()
        ctx.strokeStyle = c2
        ctx.lineWidth = 1.8 * uScale
        ctx.stroke()
        const bp = win(p, 0.25 + i * 0.06, 0.72 + i * 0.05)
        if (bp > 0 && bp < 1) {
          const sx = fx + (tx + (i - 2) * 16 * uScale - fx) * bp
          const sy = fy + 9 * uScale + (ty - fy - 9 * uScale) * bp
          ctx.beginPath()
          ctx.moveTo(fx, fy + 9 * uScale)
          ctx.lineTo(sx, sy)
          ctx.strokeStyle = c1
          ctx.lineWidth = 3.5 * uScale
          ctx.lineCap = "round"
          ctx.stroke()
        }
      }
      break
    }

    // ========================================================================
    // FALLBACK / BOSS THEMES (clean high-craft rendering)
    // ========================================================================
    case "thunder_oath": {
      for (let i = 0; i < 3; i++) {
        const bp = win(p, i * 0.2, i * 0.2 + 0.36)
        if (bp <= 0 || bp >= 1) continue
        ctx.globalAlpha = (1 - bp) * env
        drawBoltPath(ctx, tx + (i - 1) * 44 * uScale, 6, tx + (i - 1) * 20 * uScale, ty, 7, 16 * uScale, seed + i, "#38bdf8", c1, 3 * uScale)
      }
      break
    }
    case "void_eclipse": {
      const r = Math.max(16, minDim * 0.25 * win(p, 0, 0.42))
      ctx.globalAlpha = 0.9 * env
      ctx.beginPath()
      ctx.arc(midX, midY - 12 * uScale, r, 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = 4 * uScale
      ctx.stroke()
      break
    }
    case "glacial_prison": {
      const open = win(p, 0, 0.45)
      for (let i = -2; i <= 2; i++) {
        ctx.globalAlpha = 0.85 * env
        ctx.beginPath()
        ctx.moveTo(tx + i * 24 * uScale, ty + 24 * uScale)
        ctx.lineTo(tx + i * 24 * uScale - 8 * uScale, ty - 48 * uScale * open)
        ctx.lineTo(tx + i * 24 * uScale + 8 * uScale, ty + 24 * uScale)
        ctx.fillStyle = c1
        ctx.fill()
      }
      break
    }
    case "dragon_ascension": {
      const breath = win(p, 0.22, 0.88)
      const bx = cx + (tx - cx) * breath
      const by = cy + (ty - cy) * breath
      const br = Math.max(16, minDim * 0.42 * breath)
      ctx.globalAlpha = 0.88 * env
      drawCachedRadialGlow(ctx, bx, by, br, "#fef08a", c1, 0.5, 0.95, 0.78)
      break
    }
    case "abyssal_scythe": {
      const sw = win(p, 0.14, 0.76)
      ctx.globalAlpha = 0.92 * env
      ctx.beginPath()
      ctx.arc(tx, ty, minDim * 0.4, -Math.PI * 0.85, -Math.PI * 0.85 + Math.PI * 1.35 * sw)
      ctx.strokeStyle = c1
      ctx.lineWidth = 14 * uScale
      ctx.lineCap = "round"
      ctx.stroke()
      break
    }
    default: {
      // High-contrast triple slash fallback
      const tp = win(p, 0.18, 0.78)
      for (let k = -1; k <= 1; k++) {
        ctx.globalAlpha = (1 - tp * 0.3) * env
        ctx.beginPath()
        ctx.moveTo(tx - 64 * uScale * dir, ty + k * 18 * uScale - 44 * uScale)
        ctx.lineTo(tx - 64 * uScale * dir + 128 * uScale * dir * tp, ty + k * 18 * uScale - 44 * uScale + 88 * uScale * tp)
        ctx.strokeStyle = k === 0 ? "#ffffff" : c1
        ctx.lineWidth = (k === 0 ? 6 : 4) * uScale
        ctx.lineCap = "round"
        ctx.stroke()
      }
      break
    }
  }

  ctx.restore()
}
