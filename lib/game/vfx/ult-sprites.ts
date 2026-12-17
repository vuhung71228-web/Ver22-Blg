import type { RenderUltContext } from "./ult-cutscene-renderer"
import { resolveUltFreezeStyle, type UltCutsceneKind } from "./ult-cutscenes"

export type UltChoreographyMotif =
  | "overhead_oval_sanctuary"
  | "caster_overhead_volley"
  | "caster_beam_sweep"
  | "overhead_sky_drop"
  | "predator_dash_slash"
  | "ground_erupt_horizon"
  | "bastion_aura"

export interface FormationBounds {
  fx: number
  fy: number
  minX: number
  maxX: number
  minY: number
  maxY: number
  fw: number
  fh: number
  isTeamAoe: boolean
  targeting: "enemy" | "ally" | "self" | "all-enemies" | "all-allies"
}

export interface UltSpriteSheetSpec {
  heroId: string
  src: string
  cols: number
  rows: number
  totalFrames: number
  blendMode: GlobalCompositeOperation
  /** "target": plays on target/formation; "caster": self-anchored; "lunge_target": forward cleave; "bridge": wide 16:9 caster-to-target projectile sheet */
  anchor: "target" | "caster" | "lunge_target" | "bridge"
  scaleMult: number
  /** Slight vertical normalized offset */
  offsetYRatio: number
  /** Normalized progress (0..1) where brief caster flash ends and on-target frame impact begins */
  impactStart?: number
  /** If true, always tint monochrome white/silver artwork with the hero's primary color */
  tintByDefault?: boolean
  /** Choreography motif breaking centered-circle symmetry */
  motif?: UltChoreographyMotif
  /** Rotate & sweep sprite along caster->target trajectory vector (for directional projectiles) */
  flightAligned?: boolean
  /** Overall translucency multiplier (0..1) so light/aura/energy overlays let heroes show through subtly */
  alphaScale?: number
  /** Extra additive ("lighter") luminance pass (0..0.5) so translucent VFX stay vivid & crisp */
  glowPass?: number
  /** Sub-frame cross-blend for 60fps fluidity (defaults true; set false for razor-sharp projectiles except tail frames) */
  smoothFrames?: boolean
}

const GLOW_SPRITE_SIZE = 128
const _radialGlowCache = new Map<string, HTMLCanvasElement>()

function normalizeColorWithAlpha(color: string, alpha: number): string {
  const c = color.trim()
  if (c.startsWith("#")) {
    let hex = c.slice(1)
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return `rgba(${r},${g},${b},${alpha})`
      }
    }
  }
  return c
}

export function drawCachedRadialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  innerColor: string,
  midColor: string,
  midStop = 0.5,
  innerAlpha = 1,
  midAlpha = 0.45,
) {
  if (radius <= 0.5) return
  const key = `${innerColor}|${midColor}|${midStop.toFixed(2)}|${innerAlpha.toFixed(2)}|${midAlpha.toFixed(2)}`
  let sprite = _radialGlowCache.get(key)
  if (!sprite && typeof document !== "undefined") {
    if (_radialGlowCache.size >= 64) {
      const firstKey = _radialGlowCache.keys().next().value
      if (firstKey !== undefined) _radialGlowCache.delete(firstKey)
    }
    sprite = document.createElement("canvas")
    sprite.width = GLOW_SPRITE_SIZE
    sprite.height = GLOW_SPRITE_SIZE
    const gctx = sprite.getContext("2d")
    if (gctx) {
      const half = GLOW_SPRITE_SIZE / 2
      const grad = gctx.createRadialGradient(half, half, 2, half, half, half)
      grad.addColorStop(0, normalizeColorWithAlpha(innerColor, innerAlpha))
      grad.addColorStop(midStop, normalizeColorWithAlpha(midColor, midAlpha))
      grad.addColorStop(1, "rgba(0,0,0,0)")
      gctx.fillStyle = grad
      gctx.fillRect(0, 0, GLOW_SPRITE_SIZE, GLOW_SPRITE_SIZE)
    }
    _radialGlowCache.set(key, sprite)
  }
  if (sprite) {
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2)
  }
}

export const ULT_SPRITE_SHEETS: Record<string, UltSpriteSheetSpec> = {
  h_orin: {
    heroId: "h_orin",
    src: "/vfx/ult-sheets/h_orin.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.0,
    offsetYRatio: -0.01,
    impactStart: 0.08,
    tintByDefault: true,
    motif: "caster_overhead_volley",
    alphaScale: 0.88,
    glowPass: 0.24,
    smoothFrames: false,
  },
  h_drakthar: {
    heroId: "h_drakthar",
    src: "/vfx/ult-sheets/h_drakthar.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "caster",
    scaleMult: 1.0,
    offsetYRatio: -0.02,
    impactStart: 0.08,
    motif: "bastion_aura",
    alphaScale: 0.84,
    glowPass: 0.26,
  },
  h_seraphine: {
    heroId: "h_seraphine",
    src: "/vfx/ult-sheets/h_seraphine.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.0,
    offsetYRatio: -0.03,
    impactStart: 0.08,
    motif: "overhead_sky_drop",
    alphaScale: 0.82,
    glowPass: 0.30,
  },
  h_morwen: {
    heroId: "h_morwen",
    src: "/vfx/ult-sheets/h_morwen.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 0.98,
    offsetYRatio: -0.02,
    impactStart: 0.08,
    motif: "predator_dash_slash",
    alphaScale: 0.90,
    glowPass: 0.20,
    smoothFrames: false,
  },
  h_leviathan_rex: {
    heroId: "h_leviathan_rex",
    src: "/vfx/ult-sheets/h_leviathan_rex.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.02,
    offsetYRatio: -0.01,
    impactStart: 0.08,
    motif: "caster_beam_sweep",
    alphaScale: 0.84,
    glowPass: 0.26,
  },
  h_kael: {
    heroId: "h_kael",
    src: "/vfx/ult-sheets/h_kael.webp",
    cols: 3,
    rows: 2,
    totalFrames: 6,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.02,
    offsetYRatio: -0.02,
    impactStart: 0.08,
    motif: "overhead_sky_drop",
    alphaScale: 0.84,
    glowPass: 0.28,
  },

  // ── Starter & Common/Early Heroes (Direct On-Target Frame Impact) ──
  h_borin: {
    heroId: "h_borin",
    src: "/vfx/ult-sheets/h_borin.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "lunge_target",
    scaleMult: 0.98,
    offsetYRatio: 0,
    impactStart: 0.08,
    motif: "predator_dash_slash",
    alphaScale: 0.90,
    glowPass: 0.20,
    smoothFrames: false,
  },
  h_mirelle: {
    heroId: "h_mirelle",
    src: "/vfx/ult-sheets/h_mirelle.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.02,
    offsetYRatio: -0.02,
    impactStart: 0.08,
    motif: "caster_overhead_volley",
    alphaScale: 0.84,
    glowPass: 0.28,
  },
  h_otto: {
    heroId: "h_otto",
    src: "/vfx/ult-sheets/h_otto.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "caster",
    scaleMult: 0.96,
    offsetYRatio: 0,
    impactStart: 0.08,
    motif: "bastion_aura",
    alphaScale: 0.82,
    glowPass: 0.26,
  },
  h_lyrra: {
    heroId: "h_lyrra",
    src: "/vfx/ult-sheets/h_lyrra.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "bridge",
    scaleMult: 1.02,
    offsetYRatio: -0.03,
    impactStart: 0.30,
    motif: "caster_overhead_volley",
    alphaScale: 0.90,
    glowPass: 0.22,
    smoothFrames: false,
  },
  h_grom: {
    heroId: "h_grom",
    src: "/vfx/ult-sheets/h_grom.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "lunge_target",
    scaleMult: 1.06,
    offsetYRatio: -0.01,
    impactStart: 0.08,
    motif: "predator_dash_slash",
    alphaScale: 0.90,
    glowPass: 0.18,
    smoothFrames: false,
  },
  h_zara: {
    heroId: "h_zara",
    src: "/vfx/ult-sheets/h_zara.webp",
    cols: 3,
    rows: 3,
    totalFrames: 9,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 0.98,
    offsetYRatio: 0,
    impactStart: 0.08,
    motif: "predator_dash_slash",
    alphaScale: 0.90,
    glowPass: 0.20,
    smoothFrames: false,
  },

  // ── Batch 1 (Standardized 4x4 = 16 Frames, Transparent RGBA) ──
  h_ozric: {
    heroId: "h_ozric",
    src: "/vfx/ult-sheets/h_ozric.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.80,
    glowPass: 0.30,
  },
  h_nyx: {
    heroId: "h_nyx",
    src: "/vfx/ult-sheets/h_nyx.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.0,
    offsetYRatio: 0,
    impactStart: 0.34,
    motif: "predator_dash_slash",
    alphaScale: 0.86,
    glowPass: 0.24,
    smoothFrames: false,
  },
  h_vex: {
    heroId: "h_vex",
    src: "/vfx/ult-sheets/h_vex.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "caster_overhead_volley",
    alphaScale: 0.88,
    glowPass: 0.22,
  },
  h_silvanir: {
    heroId: "h_silvanir",
    src: "/vfx/ult-sheets/h_silvanir.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "bridge",
    scaleMult: 1.02,
    offsetYRatio: -0.03,
    impactStart: 0.30,
    motif: "caster_overhead_volley",
    alphaScale: 0.88,
    glowPass: 0.24,
    smoothFrames: false,
  },
  h_velka: {
    heroId: "h_velka",
    src: "/vfx/ult-sheets/h_velka.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.02,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "ground_erupt_horizon",
    alphaScale: 0.80,
    glowPass: 0.28,
  },
  h_yggdra: {
    heroId: "h_yggdra",
    src: "/vfx/ult-sheets/h_yggdra.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "ground_erupt_horizon",
    alphaScale: 0.82,
    glowPass: 0.28,
  },
  // ── Batch 2 (Standardized 4x4 = 16 Frames, Transparent RGBA) ──
  h_riven: {
    heroId: "h_riven",
    src: "/vfx/ult-sheets/h_riven.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.80,
    glowPass: 0.32,
  },
  h_aetherion: {
    heroId: "h_aetherion",
    src: "/vfx/ult-sheets/h_aetherion.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.06,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.80,
    glowPass: 0.32,
  },
  h_calix: {
    heroId: "h_calix",
    src: "/vfx/ult-sheets/h_calix.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "caster_beam_sweep",
    alphaScale: 0.82,
    glowPass: 0.34,
  },
  h_aurion: {
    heroId: "h_aurion",
    src: "/vfx/ult-sheets/h_aurion.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.06,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.80,
    glowPass: 0.36,
  },
  h_zerathus: {
    heroId: "h_zerathus",
    src: "/vfx/ult-sheets/h_zerathus.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "caster_beam_sweep",
    alphaScale: 0.82,
    glowPass: 0.28,
  },
  h_tianlong: {
    heroId: "h_tianlong",
    src: "/vfx/ult-sheets/h_tianlong.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "caster_beam_sweep",
    alphaScale: 0.84,
    glowPass: 0.28,
  },
  // ── Batch 3 (Standardized 4x4 = 16 Frames, Transparent RGBA) ──
  h_xara: {
    heroId: "h_xara",
    src: "/vfx/ult-sheets/h_xara.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.02,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "predator_dash_slash",
    alphaScale: 0.86,
    glowPass: 0.26,
    smoothFrames: false,
  },
  h_spectra: {
    heroId: "h_spectra",
    src: "/vfx/ult-sheets/h_spectra.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "caster_beam_sweep",
    alphaScale: 0.80,
    glowPass: 0.32,
  },
  h_typhon: {
    heroId: "h_typhon",
    src: "/vfx/ult-sheets/h_typhon.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "caster_beam_sweep",
    alphaScale: 0.82,
    glowPass: 0.30,
  },
  h_nemesis_plague: {
    heroId: "h_nemesis_plague",
    src: "/vfx/ult-sheets/h_nemesis_plague.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.02,
    offsetYRatio: 0.02,
    impactStart: 0.34,
    motif: "ground_erupt_horizon",
    alphaScale: 0.82,
    glowPass: 0.26,
  },
  h_mirage: {
    heroId: "h_mirage",
    src: "/vfx/ult-sheets/h_mirage.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.04,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "predator_dash_slash",
    alphaScale: 0.86,
    glowPass: 0.22,
    smoothFrames: false,
  },
  h_ksan: {
    heroId: "h_ksan",
    src: "/vfx/ult-sheets/h_ksan.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "caster",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "bastion_aura",
    alphaScale: 0.80,
    glowPass: 0.30,
  },
  // ── Batch 4 (Standardized 4x4 = 16 Frames, Transparent RGBA — Asymmetric & Formation-Wide) ──
  h_thalas: {
    heroId: "h_thalas",
    src: "/vfx/ult-sheets/h_thalas.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.06,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.84,
    glowPass: 0.28,
  },
  h_ravi: {
    heroId: "h_ravi",
    src: "/vfx/ult-sheets/h_ravi.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "lunge_target",
    scaleMult: 1.04,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "predator_dash_slash",
    alphaScale: 0.88,
    glowPass: 0.22,
    smoothFrames: false,
  },
  h_ember: {
    heroId: "h_ember",
    src: "/vfx/ult-sheets/h_ember.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "bridge",
    scaleMult: 1.02,
    offsetYRatio: -0.02,
    impactStart: 0.30,
    motif: "caster_overhead_volley",
    alphaScale: 0.90,
    glowPass: 0.22,
    smoothFrames: false,
  },
  h_priestess: {
    heroId: "h_priestess",
    src: "/vfx/ult-sheets/h_priestess.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.08,
    offsetYRatio: -0.04,
    impactStart: 0.34,
    motif: "overhead_oval_sanctuary",
    alphaScale: 0.85,
    glowPass: 0.34,
  },
  h_morgath: {
    heroId: "h_morgath",
    src: "/vfx/ult-sheets/h_morgath.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.05,
    offsetYRatio: 0.04,
    impactStart: 0.34,
    motif: "ground_erupt_horizon",
    alphaScale: 0.90,
    glowPass: 0.18,
    smoothFrames: false,
  },
  h_kazumi: {
    heroId: "h_kazumi",
    src: "/vfx/ult-sheets/h_kazumi.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.06,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.82,
    glowPass: 0.30,
  },

  // ── Batch 5 (Standardized 4x4 = 16 Frames, Transparent RGBA — Mythic/Legendary Pirate, Navy, Storm, Phantom, Dragon, Merfolk) ──
  h_pirateking_darios: {
    heroId: "h_pirateking_darios",
    src: "/vfx/ult-sheets/h_pirateking_darios.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.06,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.88,
    glowPass: 0.24,
    smoothFrames: false,
  },
  h_admiral_vayne: {
    heroId: "h_admiral_vayne",
    src: "/vfx/ult-sheets/h_admiral_vayne.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "bridge",
    scaleMult: 1.04,
    offsetYRatio: -0.02,
    impactStart: 0.30,
    motif: "caster_overhead_volley",
    alphaScale: 0.88,
    glowPass: 0.24,
    smoothFrames: false,
  },
  h_raijin: {
    heroId: "h_raijin",
    src: "/vfx/ult-sheets/h_raijin.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.05,
    offsetYRatio: -0.02,
    impactStart: 0.34,
    motif: "overhead_sky_drop",
    alphaScale: 0.84,
    glowPass: 0.28,
  },
  h_wraithblade: {
    heroId: "h_wraithblade",
    src: "/vfx/ult-sheets/h_wraithblade.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "lunge_target",
    scaleMult: 1.04,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "predator_dash_slash",
    alphaScale: 0.88,
    glowPass: 0.22,
    smoothFrames: false,
  },
  h_wyrmcaller: {
    heroId: "h_wyrmcaller",
    src: "/vfx/ult-sheets/h_wyrmcaller.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.05,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "caster_beam_sweep",
    alphaScale: 0.86,
    glowPass: 0.28,
  },
  h_deepstrike: {
    heroId: "h_deepstrike",
    src: "/vfx/ult-sheets/h_deepstrike.webp",
    cols: 4,
    rows: 4,
    totalFrames: 16,
    blendMode: "source-over",
    anchor: "target",
    scaleMult: 1.03,
    offsetYRatio: -0.01,
    impactStart: 0.34,
    motif: "predator_dash_slash",
    alphaScale: 0.86,
    glowPass: 0.26,
    smoothFrames: false,
  },
}

const HERO_FALLBACK_SHEET_ID: Record<string, string> = {
  // Beastkin & Fang heroes -> 4x4 Wolf Bite / Primordial Dragon sheet
  h_carrier: "h_grom",

  // Blade / Assassin / Sabre heroes -> Razor Crescent / Phantom Tempest
  h_florenwalker: "h_orin",
  h_redrogue: "h_orin",
  h_deckhand_rax: "h_orin",

  // Fortress / Shield heroes -> Bastion / Hex Barrier sheet
  h_tideguard: "h_ksan",
  h_deckguard_ferro: "h_ksan",

  // Thunder / Storm / Gun / Cyber Railgun
  h_tempestrix: "h_typhon",
  h_ghostcode: "h_calix",
  h_dreadnought_kira: "h_vex",

  // Fire / Dragon -> Fire Breath / Demon Flicker
  h_scalebreaker: "h_xara",

  // Holy / Light / Heal -> World Tree
  h_shipsurgeon: "h_yggdra",

  // Nature / Wind / Bow -> Wind Arrows & World Tree
  h_zephyr: "h_lyrra",
  h_thornmaw: "h_yggdra",

  // Arcane / Ice / Star / Cosmic -> Crystal Mirror
  h_vesper: "h_spectra",

  // Void / Plague / Necro -> Bio-Helix Plague / Soul Dance
  h_morbus: "h_nemesis_plague",
  h_pestis: "h_nemesis_plague",
  h_rotweaver: "h_velka",
  h_lynx: "h_mirage",

  // Water / Sea / Naval -> Tidal Surge / Wraith Ghost Ship
  h_coralwarden: "h_leviathan_rex",
  h_tideblade: "h_leviathan_rex",
  h_abyssalwitch: "h_leviathan_rex",
  h_ghostcaptain: "h_velka",

  // Broadside / Cannon / Explosive -> Fire X-Blast sheet
  h_ironside_belle: "h_borin",
  h_navigator_voss: "h_borin",
  h_rifleman_cross: "h_borin",
  h_commodore_steel: "h_borin",
}

const THEME_FALLBACK_SHEET_ID: Record<UltCutsceneKind, string> = {
  thunder_oath: "h_kael",
  void_eclipse: "h_nyx",
  glacial_prison: "h_ozric",
  dragon_ascension: "h_drakthar",
  starfall_constellation: "h_silvanir",
  divine_ascension: "h_aurion",
  orbital_railgun: "h_calix",
  time_singularity: "h_riven",
  infinite_blade: "h_orin",
  naval_broadside: "h_borin",
  leviathan_tsunami: "h_leviathan_rex",
  world_tree_bloom: "h_yggdra",
  plague_apocalypse: "h_nemesis_plague",
  abyssal_scythe: "h_morwen",
  cosmic_shatter: "h_aetherion",
  crimson_frenzy: "h_orin",
}

interface CacheEntry {
  img: HTMLImageElement
  ready: boolean
  failed: boolean
}

const spriteCache = new Map<string, CacheEntry>()
const tintedSheetCache = new Map<string, HTMLCanvasElement>()

function resolveSheetId(heroId?: string, theme?: UltCutsceneKind): { sheetId?: string; isFallback: boolean } {
  if (heroId && ULT_SPRITE_SHEETS[heroId]) {
    return { sheetId: heroId, isFallback: false }
  }
  if (heroId && HERO_FALLBACK_SHEET_ID[heroId]) {
    return { sheetId: HERO_FALLBACK_SHEET_ID[heroId], isFallback: true }
  }
  if (theme && THEME_FALLBACK_SHEET_ID[theme]) {
    return { sheetId: THEME_FALLBACK_SHEET_ID[theme], isFallback: true }
  }
  return { sheetId: "h_orin", isFallback: true }
}

export function hasUltSpriteSheet(heroId?: string): boolean {
  return !!(heroId && ULT_SPRITE_SHEETS[heroId])
}

const pendingTintWarmups = new Map<string, Set<string>>()

export function preloadUltSpriteSheet(heroId?: string, theme?: UltCutsceneKind): void {
  if (typeof window === "undefined") return
  const { sheetId } = resolveSheetId(heroId, theme)
  if (!sheetId) return
  const spec = ULT_SPRITE_SHEETS[sheetId]
  if (!spec || spriteCache.has(sheetId)) return

  const img = new Image()
  const entry: CacheEntry = { img, ready: false, failed: false }
  spriteCache.set(sheetId, entry)

  img.decoding = "async"
  img.onload = () => {
    const markReady = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        entry.ready = true
        const queuedColors = pendingTintWarmups.get(sheetId)
        if (queuedColors && queuedColors.size > 0) {
          pendingTintWarmups.delete(sheetId)
          let idx = 0
          for (const hex of queuedColors) {
            const delay = idx * 24
            idx++
            setTimeout(() => {
              getTintedCanvas(spec.heroId, img, hex)
            }, delay)
          }
        }
      }
    }
    if (typeof img.decode === "function") {
      img.decode().then(markReady, markReady)
    } else {
      markReady()
    }
  }
  img.onerror = () => {
    entry.failed = true
    pendingTintWarmups.delete(sheetId)
  }
  img.src = spec.src
}

export function prewarmUltSpriteTint(
  heroId?: string,
  tintHex?: string,
  theme?: UltCutsceneKind,
): void {
  if (typeof window === "undefined" || !tintHex) return
  const { sheetId, isFallback } = resolveSheetId(heroId, theme)
  if (!sheetId) return
  const spec = ULT_SPRITE_SHEETS[sheetId]
  if (!spec || (!spec.tintByDefault && !isFallback)) return

  const loaded = getLoadedUltSpriteSheet(heroId, theme)
  if (loaded) {
    getTintedCanvas(loaded.spec.heroId, loaded.img, tintHex)
    return
  }

  let set = pendingTintWarmups.get(sheetId)
  if (!set) {
    set = new Set()
    pendingTintWarmups.set(sheetId, set)
  }
  set.add(tintHex)
}

export function preloadUltSpriteSheets(heroIds: Array<string | undefined>): void {
  if (typeof window === "undefined") return
  const seen = new Set<string>()
  for (const id of heroIds) {
    if (!id || seen.has(id)) continue
    seen.add(id)
    preloadUltSpriteSheet(id)
  }
}

export function prewarmCombatUltSheets(
  units: Array<{ heroId?: string; tintHex?: string; theme?: UltCutsceneKind }>,
): void {
  if (typeof window === "undefined" || !units.length) return
  const seenPrewarm = new Set<string>()
  let stagger = 0
  for (const u of units) {
    preloadUltSpriteSheet(u.heroId, u.theme)
    if (!u.tintHex) continue
    const key = `${u.heroId ?? ""}::${u.theme ?? ""}::${u.tintHex.toLowerCase()}`
    if (seenPrewarm.has(key)) continue
    seenPrewarm.add(key)
    const delay = 80 + stagger * 95
    stagger++
    const runTint = () => prewarmUltSpriteTint(u.heroId, u.tintHex, u.theme)
    setTimeout(() => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        ;(window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(runTint, { timeout: 600 })
      } else {
        runTint()
      }
    }, delay)
  }
}

export function getLoadedUltSpriteSheet(
  heroId?: string,
  theme?: UltCutsceneKind,
): { spec: UltSpriteSheetSpec; img: HTMLImageElement; isFallback: boolean } | null {
  const { sheetId, isFallback } = resolveSheetId(heroId, theme)
  if (!sheetId) return null
  const spec = ULT_SPRITE_SHEETS[sheetId]
  if (!spec) return null

  let entry = spriteCache.get(sheetId)
  if (!entry) {
    preloadUltSpriteSheet(heroId, theme)
    entry = spriteCache.get(sheetId)
  }
  if (!entry || entry.failed) return null
  if (!entry.ready && entry.img.complete && entry.img.naturalWidth > 0) {
    entry.ready = true
  }
  if (!entry.ready) return null
  return { spec, img: entry.img, isFallback }
}

function parseHexRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace("#", "")
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16)
    const g = parseInt(clean[1] + clean[1], 16)
    const b = parseInt(clean[2] + clean[2], 16)
    return Number.isNaN(r) ? null : [r, g, b]
  }
  if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16)
    const g = parseInt(clean.slice(2, 4), 16)
    const b = parseInt(clean.slice(4, 6), 16)
    return Number.isNaN(r) ? null : [r, g, b]
  }
  return null
}

const MAX_TINTED_CACHE = 12

function getTintedCanvas(
  sheetId: string,
  img: HTMLImageElement,
  tintHex: string,
): CanvasImageSource {
  if (typeof document === "undefined") return img
  const rgb = parseHexRgb(tintHex)
  if (!rgb) return img
  const key = `${sheetId}::${tintHex.toLowerCase()}`
  const cached = tintedSheetCache.get(key)
  if (cached) {
    // Refresh LRU order
    tintedSheetCache.delete(key)
    tintedSheetCache.set(key, cached)
    return cached
  }

  const natW = img.naturalWidth
  const natH = img.naturalHeight
  if (!natW || !natH) return img

  // Cap tinted offscreen canvas at 640px max dimension to slash GPU upload & fillrate cost
  const scale = Math.min(1, 640 / Math.max(natW, natH))
  const w = Math.max(1, Math.round(natW * scale))
  const h = Math.max(1, Math.round(natH * scale))

  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const tctx = canvas.getContext("2d")
  if (!tctx) return img

  // 2-pass GPU offscreen compositing (zero CPU getImageData stalls)
  tctx.drawImage(img, 0, 0, w, h)
  tctx.globalCompositeOperation = "multiply"
  tctx.fillStyle = tintHex
  tctx.fillRect(0, 0, w, h)
  tctx.globalCompositeOperation = "destination-in"
  tctx.drawImage(img, 0, 0, w, h)
  tctx.globalCompositeOperation = "source-over"

  if (tintedSheetCache.size >= MAX_TINTED_CACHE) {
    const oldestKey = tintedSheetCache.keys().next().value
    if (oldestKey !== undefined) tintedSheetCache.delete(oldestKey)
  }
  tintedSheetCache.set(key, canvas)
  return canvas
}

const HERO_MOTIF_OVERRIDES: Record<string, UltChoreographyMotif> = {
  // Moonlight / Veil sanctuary (only lunar & veil sanctuary casters)
  h_priestess: "overhead_oval_sanctuary",
  h_vesper: "overhead_oval_sanctuary",
  h_coralwarden: "overhead_oval_sanctuary",

  // Overhead caster summon -> panoramic 16:9 frame-by-frame arrow/volley barrage
  h_lyrra: "caster_overhead_volley",
  h_ember: "caster_overhead_volley",
  h_silvanir: "caster_overhead_volley",
  h_zephyr: "caster_overhead_volley",
  h_vex: "caster_overhead_volley",
  h_mirelle: "caster_overhead_volley",
  h_orin: "caster_overhead_volley",
  h_rifleman_cross: "caster_overhead_volley",
  h_admiral_vayne: "caster_overhead_volley",
  h_shipsurgeon: "caster_overhead_volley",

  // Caster-originating beam, tidal sweep, dragon spiral, or heavy naval broadside
  h_calix: "caster_beam_sweep",
  h_typhon: "caster_beam_sweep",
  h_zerathus: "caster_beam_sweep",
  h_tianlong: "caster_beam_sweep",
  h_leviathan_rex: "caster_beam_sweep",
  h_abyssalwitch: "caster_beam_sweep",
  h_wyrmcaller: "caster_beam_sweep",
  h_ghostcode: "caster_beam_sweep",
  h_ghostcaptain: "caster_beam_sweep",
  h_navigator_voss: "caster_beam_sweep",
  h_spectra: "caster_beam_sweep",
  h_deckguard_ferro: "caster_beam_sweep",
  h_dreadnought_kira: "caster_beam_sweep",

  // High diagonal sky-drop cataclysms (meteors, lightning, solar dawn, seraph wings, monsoon slashes, anchor drop)
  h_pirateking_darios: "overhead_sky_drop",
  h_thalas: "overhead_sky_drop",
  h_kazumi: "overhead_sky_drop",
  h_kael: "overhead_sky_drop",
  h_ozric: "overhead_sky_drop",
  h_riven: "overhead_sky_drop",
  h_aetherion: "overhead_sky_drop",
  h_aurion: "overhead_sky_drop",
  h_seraphine: "overhead_sky_drop",
  h_raijin: "overhead_sky_drop",
  h_tempestrix: "overhead_sky_drop",

  // Asymmetric predator dash / cleave arcs
  h_ravi: "predator_dash_slash",
  h_grom: "predator_dash_slash",
  h_borin: "predator_dash_slash",
  h_nyx: "predator_dash_slash",
  h_xara: "predator_dash_slash",
  h_morwen: "predator_dash_slash",
  h_zara: "predator_dash_slash",
  h_mirage: "predator_dash_slash",
  h_lynx: "predator_dash_slash",
  h_wraithblade: "predator_dash_slash",
  h_scalebreaker: "predator_dash_slash",
  h_redrogue: "predator_dash_slash",
  h_deckhand_rax: "predator_dash_slash",
  h_tideblade: "predator_dash_slash",
  h_deepstrike: "predator_dash_slash",

  // Wide ground-level haunted/plague/world-tree horizon
  h_morgath: "ground_erupt_horizon",
  h_yggdra: "ground_erupt_horizon",
  h_thornmaw: "ground_erupt_horizon",
  h_nemesis_plague: "ground_erupt_horizon",
  h_velka: "ground_erupt_horizon",
  h_morbus: "ground_erupt_horizon",
  h_pestis: "ground_erupt_horizon",
  h_rotweaver: "ground_erupt_horizon",
  h_carrier: "ground_erupt_horizon",
  h_tideguard: "ground_erupt_horizon",
  h_ironside_belle: "ground_erupt_horizon",

  // Self / allied bastion aura
  h_otto: "bastion_aura",
  h_ksan: "bastion_aura",
  h_drakthar: "bastion_aura",
  h_florenwalker: "bastion_aura",
  h_commodore_steel: "bastion_aura",
}

export function resolveUltMotif(
  heroId?: string,
  theme?: UltCutsceneKind,
  targeting?: "enemy" | "ally" | "self" | "all-enemies" | "all-allies",
): UltChoreographyMotif {
  if (targeting === "self") return "bastion_aura"
  if (heroId && HERO_MOTIF_OVERRIDES[heroId]) return HERO_MOTIF_OVERRIDES[heroId]
  if (heroId && ULT_SPRITE_SHEETS[heroId]?.motif) return ULT_SPRITE_SHEETS[heroId].motif!
  switch (theme) {
    case "divine_ascension":
      return targeting === "all-enemies" ? "overhead_sky_drop" : "overhead_oval_sanctuary"
    case "world_tree_bloom":
      return "ground_erupt_horizon"
    case "starfall_constellation":
    case "infinite_blade":
      return "caster_overhead_volley"
    case "orbital_railgun":
    case "leviathan_tsunami":
    case "naval_broadside":
    case "dragon_ascension":
      return "caster_beam_sweep"
    case "plague_apocalypse":
      return "ground_erupt_horizon"
    case "thunder_oath":
    case "glacial_prison":
    case "time_singularity":
    case "cosmic_shatter":
      return "overhead_sky_drop"
    case "void_eclipse":
    case "abyssal_scythe":
    case "crimson_frenzy":
    default:
      return "predator_dash_slash"
  }
}

export function computeFormationBounds(
  targets: Array<{ x: number; y: number }>,
  casterSide: "player" | "enemy",
  targeting: "enemy" | "ally" | "self" | "all-enemies" | "all-allies" | undefined,
  cssW: number,
  cssH: number,
): FormationBounds {
  const valid = targets.filter(pt => pt.x > 0 && pt.y > 0)
  const resolvedTargeting = targeting ?? (valid.length >= 2 ? "all-enemies" : "enemy")
  const isTeamAoe = resolvedTargeting === "all-enemies" || resolvedTargeting === "all-allies"
  const targetIsRight =
    resolvedTargeting === "all-allies" || resolvedTargeting === "ally" || resolvedTargeting === "self"
      ? casterSide === "enemy"
      : casterSide === "player"

  const defaultCX = targetIsRight ? cssW * 0.74 : cssW * 0.26
  const defaultCY = cssH * 0.52

  if (valid.length === 0) {
    const fw = isTeamAoe ? cssW * 0.36 : cssW * 0.16
    const fh = isTeamAoe ? cssH * 0.58 : cssH * 0.28
    return {
      fx: defaultCX,
      fy: defaultCY,
      minX: defaultCX - fw * 0.5,
      maxX: defaultCX + fw * 0.5,
      minY: defaultCY - fh * 0.5,
      maxY: defaultCY + fh * 0.5,
      fw,
      fh,
      isTeamAoe,
      targeting: resolvedTargeting,
    }
  }

  let minX = valid[0].x, maxX = valid[0].x
  let minY = valid[0].y, maxY = valid[0].y
  for (const pt of valid) {
    if (pt.x < minX) minX = pt.x
    if (pt.x > maxX) maxX = pt.x
    if (pt.y < minY) minY = pt.y
    if (pt.y > maxY) maxY = pt.y
  }

  let fx = (minX + maxX) * 0.5
  let fy = (minY + maxY) * 0.5
  let fw = Math.max(maxX - minX, isTeamAoe ? cssW * 0.32 : cssW * 0.14)
  let fh = Math.max(maxY - minY, isTeamAoe ? cssH * 0.54 : cssH * 0.26)

  if (isTeamAoe) {
    // Anchor generously across the target side even if only 1-2 units remain alive
    fx = fx * 0.65 + defaultCX * 0.35
    fy = fy * 0.65 + defaultCY * 0.35
    minX = Math.min(minX, fx - fw * 0.5)
    maxX = Math.max(maxX, fx + fw * 0.5)
    minY = Math.min(minY, fy - fh * 0.5)
    maxY = Math.max(maxY, fy + fh * 0.5)
    fw = maxX - minX
    fh = maxY - minY
  }

  return { fx, fy, minX, maxX, minY, maxY, fw, fh, isTeamAoe, targeting: resolvedTargeting }
}

/**
 * Asymmetric & Directional Choreography Layer:
 * - "overhead_oval_sanctuary": ONE wide oval magic circle high above the allied formation
 *   projecting ONE broad translucent sanctuary beam across all allies.
 * - "caster_overhead_volley": Arrows/bolts/swords gather ABOVE CASTER's head and streak
 *   across the arena to enemies.
 * - "caster_beam_sweep", "overhead_sky_drop", "predator_dash_slash", "ground_erupt_horizon":
 *   Map-wide directional sweep/drop/horizon effects breaking the symmetric circle motif.
 */
export function drawDirectionalMotifLayer(
  ctx: CanvasRenderingContext2D,
  rc: RenderUltContext,
  motif: UltChoreographyMotif,
  form: FormationBounds,
  resolvedTargets: { cx: number; cy: number; tx: number; ty: number; dir: 1 | -1; targets: Array<{ x: number; y: number }> },
  impactStart: number,
  hasSpriteSheet: boolean,
): void {
  const { p, env, cssW, cssH, minDim, color, secondaryColor, uScale, perf } = rc
  const { cx, cy, tx, ty, dir } = resolvedTargets
  const c1 = color
  const c2 = secondaryColor ?? "#ffffff"
  const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
  const win = (a: number, b: number) => clamp((p - a) / Math.max(0.001, b - a))

  ctx.save()

  if (motif === "overhead_oval_sanctuary") {
    // ONE wide perspective oval magic ring above the entire formation + ONE broad light curtain descending across all allies
    const ringOpen = win(0.10, impactStart + 0.14)
    const beamP = win(impactStart - 0.04, 0.92)
    const fadeOut = 1 - win(0.78, 1.0)
    const rx = Math.max(form.fw * 0.62, cssW * 0.21)
    const ry = Math.max(12, rx * 0.24)
    const topY = Math.max(20, form.minY - cssH * 0.13)
    const botY = Math.min(cssH - 12, form.maxY + cssH * 0.12)
    const fx = Math.max(rx + 12, Math.min(cssW - rx - 12, form.fx))

    if (beamP > 0) {
      const curtainAlpha = Math.sin(Math.min(1, beamP * 1.15) * Math.PI * 0.85) * fadeOut * env
      ctx.globalCompositeOperation = "lighter"
      // Broad volumetric sanctuary curtain descending from oval down onto whole formation (multi-pass flat fills)
      const baseCurtainAlpha = curtainAlpha * (hasSpriteSheet ? 0.56 : 0.85)
      const curtainTopY = topY + ry * 0.25
      const curtainMidY = curtainTopY + (botY - curtainTopY) * 0.55

      ctx.globalAlpha = baseCurtainAlpha * 0.24
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(fx - rx * 0.86, curtainTopY)
      ctx.lineTo(fx + rx * 0.86, curtainTopY)
      ctx.lineTo(fx + rx * 1.12, botY)
      ctx.lineTo(fx - rx * 1.12, botY)
      ctx.closePath()
      ctx.fill()

      ctx.globalAlpha = baseCurtainAlpha * 0.28
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.moveTo(fx - rx * 0.72, curtainTopY)
      ctx.lineTo(fx + rx * 0.72, curtainTopY)
      ctx.lineTo(fx + rx * 0.92, curtainMidY)
      ctx.lineTo(fx - rx * 0.92, curtainMidY)
      ctx.closePath()
      ctx.fill()

      // Soft vertical light shafts inside the curtain
      const rayCount = perf ? 3 : 5
      for (let i = 0; i < rayCount; i++) {
        const frac = (i / (rayCount - 1) - 0.5) * 1.45
        const rayX = fx + frac * rx
        const rayW = rx * (0.14 + (i % 2) * 0.08)
        const rayAlpha = curtainAlpha * (0.4 + 0.25 * Math.sin(p * 10 + i))
        ctx.globalAlpha = rayAlpha * 0.16
        ctx.fillStyle = c2
        ctx.beginPath()
        ctx.moveTo(rayX - rayW * 0.4, topY + ry * 0.2)
        ctx.lineTo(rayX + rayW * 0.4, topY + ry * 0.2)
        ctx.lineTo(rayX + rayW * 0.75, botY)
        ctx.lineTo(rayX - rayW * 0.75, botY)
        ctx.closePath()
        ctx.fill()

        ctx.globalAlpha = rayAlpha * 0.22
        ctx.fillStyle = "#ffffff"
        ctx.beginPath()
        ctx.moveTo(rayX - rayW * 0.22, topY + ry * 0.2)
        ctx.lineTo(rayX + rayW * 0.22, topY + ry * 0.2)
        ctx.lineTo(rayX + rayW * 0.42, curtainMidY)
        ctx.lineTo(rayX - rayW * 0.42, curtainMidY)
        ctx.closePath()
        ctx.fill()
      }

      // Ground sanctuary perspective ellipse under the whole squad
      ctx.globalAlpha = curtainAlpha * 0.48
      ctx.beginPath()
      ctx.ellipse(fx, botY - 8, rx * 1.05, ry * 0.9, 0, 0, Math.PI * 2)
      ctx.strokeStyle = c2
      ctx.lineWidth = Math.max(1.8, 2.5 * uScale)
      ctx.stroke()
    }

    // Overhead perspective OVAL magic circle above the entire formation
    if (ringOpen > 0) {
      const ovalAlpha = Math.min(1, ringOpen * 1.4) * fadeOut * env
      const curRx = rx * (0.45 + 0.55 * ringOpen)
      const curRy = ry * (0.45 + 0.55 * ringOpen)
      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = ovalAlpha * 0.9

      ctx.beginPath()
      ctx.ellipse(fx, topY, curRx, curRy, 0, 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = Math.max(2.2, 3.4 * uScale)
      ctx.stroke()

      ctx.beginPath()
      ctx.ellipse(fx, topY, curRx * 0.78, curRy * 0.76, 0, 0, Math.PI * 2)
      ctx.strokeStyle = c2
      ctx.lineWidth = Math.max(1.4, 2.0 * uScale)
      ctx.stroke()

      // Rotating runes around the horizontal perspective oval
      const runeCount = perf ? 8 : 14
      for (let i = 0; i < runeCount; i++) {
        const a = (i / runeCount) * Math.PI * 2 + p * 2.2
        const px = fx + Math.cos(a) * curRx * 0.89
        const py = topY + Math.sin(a) * curRy * 0.89
        ctx.beginPath()
        ctx.arc(px, py, (i % 3 === 0 ? 3.2 : 1.8) * uScale, 0, Math.PI * 2)
        ctx.fillStyle = i % 2 === 0 ? "#ffffff" : c2
        ctx.fill()
      }
    }
    ctx.restore()
    return
  }

  if (motif === "caster_overhead_volley") {
    // Summon glowing arrows/bolts/swords ABOVE THE CASTER'S HEAD, then launch across the battlefield!
    const summonP = win(0.08, impactStart + 0.08)
    const originX = cx - dir * Math.min(18, cssW * 0.025)
    const originY = Math.max(24, cy - Math.max(46, cssH * 0.16))
    const count = perf ? 5 : 9
    const targetPts: Array<{ x: number; y: number }> = form.isTeamAoe
      ? Array.from({ length: count }, (_, i) => {
          const t = count <= 1 ? 0.5 : i / (count - 1)
          const rowZig = (i % 2 === 0 ? -1 : 1) * form.fw * 0.24
          return {
            x: form.fx + rowZig,
            y: form.minY + t * Math.max(form.fh, cssH * 0.44),
          }
        })
      : [{ x: tx, y: ty }]

    // Tilted crescent launch arc hovering above the caster
    if (summonP > 0 && p < impactStart + 0.42) {
      const arcFade = p > impactStart + 0.18 ? 1 - win(impactStart + 0.18, impactStart + 0.42) : 1
      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = summonP * arcFade * env * 0.85
      ctx.save()
      ctx.translate(originX, originY)
      ctx.rotate(dir > 0 ? -0.18 : Math.PI + 0.18)
      ctx.beginPath()
      ctx.arc(0, 0, Math.max(28, minDim * 0.11) * summonP, -Math.PI * 0.44, Math.PI * 0.44)
      ctx.strokeStyle = c2
      ctx.lineWidth = Math.max(2, 3 * uScale)
      ctx.lineCap = "round"
      ctx.stroke()
      ctx.restore()
    }

    for (let i = 0; i < count; i++) {
      const fanFrac = (i / (count - 1) - 0.5)
      const hoverX = originX + dir * (6 + Math.abs(fanFrac) * 14) * uScale
      const hoverY = originY + fanFrac * Math.max(42, cssH * 0.15)
      const dest = targetPts[i % targetPts.length]
      // Overshoot slightly past single target to convey true piercing momentum
      const endX = form.isTeamAoe ? dest.x : dest.x + dir * Math.min(54, cssW * 0.08)
      const endY = form.isTeamAoe ? dest.y : dest.y + (dest.y - originY) * 0.14

      const launchStart = impactStart - 0.04 + i * 0.022
      const launchEnd = launchStart + 0.32
      const flight = win(launchStart, launchEnd)

      let px = hoverX
      let py = hoverY
      let tailLen = 18 * uScale
      let alpha = summonP * env

      const aimAngle = Math.atan2(endY - hoverY, endX - hoverX)

      if (flight > 0) {
        if (flight >= 1) continue
        const ease = 1 - Math.pow(1 - flight, 2)
        px = hoverX + (endX - hoverX) * ease
        py = hoverY + (endY - hoverY) * ease - Math.sin(flight * Math.PI) * (form.isTeamAoe ? 22 : 10) * uScale
        tailLen = (34 + flight * 26) * uScale
        alpha = (1 - win(0.75, 1.0) * 0) * (1 - Math.pow(flight, 3)) * env
      } else if (summonP <= 0) {
        continue
      }

      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = alpha * (hasSpriteSheet ? 0.82 : 0.95)
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate(aimAngle)

      // Glowing arrow / energy bolt shaft (2-pass flat strokes)
      const baseArrowAlpha = alpha * (hasSpriteSheet ? 0.82 : 0.95)
      const shaftWidth = Math.max(2.2, (i % 2 === 0 ? 3.8 : 2.8) * uScale)
      ctx.lineCap = "round"
      ctx.globalAlpha = baseArrowAlpha * 0.55
      ctx.strokeStyle = c1
      ctx.lineWidth = shaftWidth
      ctx.beginPath()
      ctx.moveTo(-tailLen, 0)
      ctx.lineTo(8 * uScale, 0)
      ctx.stroke()

      ctx.globalAlpha = baseArrowAlpha * 0.95
      ctx.strokeStyle = "#ffffff"
      ctx.lineWidth = Math.max(1.4, shaftWidth * 0.52)
      ctx.beginPath()
      ctx.moveTo(-tailLen * 0.45, 0)
      ctx.lineTo(8 * uScale, 0)
      ctx.stroke()

      // Sharp directional arrowhead chevron
      ctx.beginPath()
      ctx.moveTo(12 * uScale, 0)
      ctx.lineTo(1 * uScale, -4.5 * uScale)
      ctx.lineTo(4 * uScale, 0)
      ctx.lineTo(1 * uScale, 4.5 * uScale)
      ctx.closePath()
      ctx.fillStyle = i % 2 === 0 ? "#ffffff" : c2
      ctx.fill()

      ctx.restore()
    }
    ctx.restore()
    return
  }

  if (motif === "caster_beam_sweep") {
    // Map-crossing asymmetric beam / wave corridor firing from caster across the battlefield
    const beamP = win(impactStart - 0.05, impactStart + 0.58)
    const fade = 1 - win(0.76, 1.0)
    if (beamP > 0) {
      const reachX = cx + ((form.isTeamAoe ? form.maxX + dir * 24 : tx + dir * 40) - cx) * Math.min(1, beamP * 1.45)
      const reachY = cy + (form.fy - cy) * Math.min(1, beamP * 1.45)
      const halfStart = 8 * uScale
      const halfEnd = (form.isTeamAoe ? Math.max(form.fh * 0.44, cssH * 0.24) : Math.max(24, cssH * 0.09)) * Math.sin(Math.min(1, beamP * 1.2) * Math.PI * 0.5)

      ctx.globalCompositeOperation = "lighter"
      const beamAlpha = fade * env * (hasSpriteSheet ? 0.45 : 0.78)
      const dx = reachX - cx
      const dy = reachY - cy
      const len = Math.hypot(dx, dy) || 1
      const nx = -dy / len
      const ny = dx / len

      ctx.globalAlpha = beamAlpha * 0.4
      ctx.fillStyle = c1
      ctx.beginPath()
      ctx.moveTo(cx + nx * halfStart, cy + ny * halfStart)
      ctx.lineTo(reachX + nx * halfEnd, reachY + ny * halfEnd)
      ctx.lineTo(reachX - nx * halfEnd, reachY - ny * halfEnd)
      ctx.lineTo(cx - nx * halfStart, cy - ny * halfStart)
      ctx.closePath()
      ctx.fill()

      const coreMidX = cx + dx * 0.62
      const coreMidY = cy + dy * 0.62
      const coreHalfEnd = halfEnd * 0.46
      ctx.globalAlpha = beamAlpha * 0.58
      ctx.fillStyle = c2
      ctx.beginPath()
      ctx.moveTo(cx + nx * halfStart * 0.65, cy + ny * halfStart * 0.65)
      ctx.lineTo(coreMidX + nx * coreHalfEnd, coreMidY + ny * coreHalfEnd)
      ctx.lineTo(coreMidX - nx * coreHalfEnd, coreMidY - ny * coreHalfEnd)
      ctx.lineTo(cx - nx * halfStart * 0.65, cy - ny * halfStart * 0.65)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
    return
  }

  if (motif === "overhead_sky_drop") {
    // Asymmetric tilted sky rift high above the target/formation + diagonal streaks plunging down
    const skyP = win(impactStart - 0.1, impactStart + 0.52)
    const fade = 1 - win(0.75, 1.0)
    if (skyP > 0) {
      const skyX = form.fx - dir * cssW * 0.08
      const skyY = Math.max(18, form.minY - cssH * 0.14)
      const rx = form.isTeamAoe ? Math.max(form.fw * 0.55, cssW * 0.18) : cssW * 0.11

      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = Math.sin(Math.min(1, skyP * 1.2) * Math.PI * 0.85) * fade * env * (hasSpriteSheet ? 0.52 : 0.82)
      ctx.save()
      ctx.translate(skyX, skyY)
      ctx.rotate(dir * -0.14)
      ctx.beginPath()
      ctx.ellipse(0, 0, rx, Math.max(10, rx * 0.2), 0, 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = Math.max(2, 3 * uScale)
      ctx.stroke()
      ctx.restore()

      // Diagonal speed-lines / energy rain plunging from tilted sky rift across enemy formation
      const lineCount = perf ? 4 : 7
      for (let i = 0; i < lineCount; i++) {
        const frac = (i / (lineCount - 1) - 0.5)
        const sx = skyX + frac * rx * 1.4
        const ex = form.fx + frac * Math.max(form.fw * 0.9, cssW * 0.28) + dir * 24
        const ey = form.fy + frac * form.fh * 0.45
        const prog = clamp((p - (impactStart + i * 0.02)) / 0.34)
        if (prog <= 0 || prog >= 1) continue
        ctx.globalAlpha = Math.sin(prog * Math.PI) * fade * env * (hasSpriteSheet ? 0.48 : 0.78)
        ctx.beginPath()
        ctx.moveTo(sx + (ex - sx) * Math.max(0, prog - 0.35), skyY + (ey - skyY) * Math.max(0, prog - 0.35))
        ctx.lineTo(sx + (ex - sx) * prog, skyY + (ey - skyY) * prog)
        ctx.strokeStyle = i % 2 === 0 ? c1 : c2
        ctx.lineWidth = Math.max(1.8, 2.8 * uScale)
        ctx.lineCap = "round"
        ctx.stroke()
      }
    }
    ctx.restore()
    return
  }

  if (motif === "predator_dash_slash") {
    // High-speed asymmetric dash curve from caster across arena into enemy/formation
    const dashP = win(impactStart - 0.08, impactStart + 0.34)
    const fade = 1 - win(0.72, 1.0)
    if (dashP > 0) {
      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = Math.sin(Math.min(1, dashP) * Math.PI) * fade * env * (hasSpriteSheet ? 0.55 : 0.85)
      const ctrlX = (cx + form.fx) * 0.5
      const ctrlY = Math.min(cy, form.fy) - cssH * 0.20
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.quadraticCurveTo(ctrlX, ctrlY, form.fx, form.fy)
      ctx.strokeStyle = c1
      ctx.lineWidth = Math.max(3, 5.5 * uScale * (1 - dashP * 0.5))
      ctx.lineCap = "round"
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(cx, cy + 8 * uScale)
      ctx.quadraticCurveTo(ctrlX, ctrlY + 14 * uScale, form.fx, form.fy + 10 * uScale)
      ctx.strokeStyle = c2
      ctx.lineWidth = Math.max(1.8, 2.8 * uScale * (1 - dashP * 0.5))
      ctx.stroke()
    }
    ctx.restore()
    return
  }

  if (motif === "ground_erupt_horizon") {
    // Wide asymmetric ground-level creeping wave across the enemy formation floor
    const waveP = win(impactStart - 0.04, 0.88)
    const fade = 1 - win(0.76, 1.0)
    if (waveP > 0) {
      const groundY = Math.min(cssH - 18, form.maxY + 14)
      const rx = Math.max(form.fw * 0.65, cssW * 0.22) * Math.min(1, waveP * 1.4)
      ctx.globalCompositeOperation = "lighter"
      ctx.globalAlpha = fade * env * (hasSpriteSheet ? 0.45 : 0.72)
      ctx.beginPath()
      ctx.ellipse(form.fx, groundY, rx, Math.max(10, rx * 0.16), 0, 0, Math.PI * 2)
      ctx.strokeStyle = c1
      ctx.lineWidth = Math.max(2, 3.2 * uScale)
      ctx.stroke()
    }
    ctx.restore()
    return
  }

  ctx.restore()
}

export function computeUltSpritePlacement(params: {
  spec: Pick<UltSpriteSheetSpec, "anchor" | "scaleMult" | "offsetYRatio">
  motif: UltChoreographyMotif
  form: FormationBounds
  sw: number
  sh: number
  cx: number
  cy: number
  tx: number
  ty: number
  dir: 1 | -1
  cssW: number
  cssH: number
  minDim: number
  climaxBoost?: number
}): { drawX: number; drawY: number; drawW: number; drawH: number; rotAngle: number; scaleX: number } {
  const { spec, motif, form, sw, sh, cx, cy, tx, ty, dir, cssW, cssH, minDim, climaxBoost = 1 } = params
  let drawX: number
  let drawY: number
  let drawW: number
  let drawH: number
  let rotAngle = 0
  let scaleX: number = dir

  if (spec.anchor === "bridge") {
    // Wide 16:9 panoramic projectile sheet (arrows gather on caster side, streak across arena, burst on enemy side)
    const destX = form.isTeamAoe ? form.fx + dir * Math.min(form.fw * 0.16, cssW * 0.06) : tx
    const destY = form.isTeamAoe ? form.fy : ty
    const originY = Math.max(24, cy - Math.min(26, cssH * 0.06))
    const dx = destX - cx
    const dy = destY - originY
    const dist = Math.hypot(dx, dy)

    const maxBoxW = Math.min(cssW * 0.96, Math.max(dist * 1.34, cssW * 0.68)) * spec.scaleMult * climaxBoost
    const maxBoxH = cssH * (form.isTeamAoe ? 0.86 : 0.70) * climaxBoost
    const scale = Math.min(maxBoxW / sw, maxBoxH / sh)
    drawW = sw * scale
    drawH = sh * scale
    drawX = (cx + destX) * 0.5
    drawY = (originY + destY) * 0.5 + cssH * spec.offsetYRatio
    rotAngle = Math.atan2(dy, dx * dir)
    scaleX = dir
  } else if (form.targeting === "self" || (spec.anchor === "caster" && !form.isTeamAoe)) {
    const maxBoxW = cssW * 0.44 * climaxBoost
    const maxBoxH = Math.min(cssH * 0.72, Math.max(160, minDim * 0.54 * spec.scaleMult)) * climaxBoost
    const scale = Math.min(maxBoxW / sw, maxBoxH / sh)
    drawW = sw * scale
    drawH = sh * scale
    drawX = cx
    drawY = cy + cssH * spec.offsetYRatio
  } else if (form.isTeamAoe) {
    // ONE formation-wide effect scaled strictly uniformly by natural sprite proportions (zero horizontal/vertical stretching)
    let maxBoxW: number
    let maxBoxH: number
    if (motif === "overhead_oval_sanctuary") {
      maxBoxW = Math.min(cssW * 0.72, Math.max(form.fw * 1.50, cssW * 0.54)) * spec.scaleMult * climaxBoost
      maxBoxH = Math.min(cssH * 0.96, Math.max(form.fh * 1.42, cssH * 0.82)) * spec.scaleMult * climaxBoost
      drawX = form.fx
      drawY = form.fy + cssH * spec.offsetYRatio
    } else if (motif === "ground_erupt_horizon") {
      maxBoxW = Math.min(cssW * 0.72, Math.max(form.fw * 1.50, cssW * 0.54)) * spec.scaleMult * climaxBoost
      maxBoxH = Math.min(cssH * 0.92, Math.max(form.fh * 1.36, cssH * 0.78)) * spec.scaleMult * climaxBoost
      drawX = form.fx
      drawY = form.fy + cssH * (spec.offsetYRatio + 0.03)
    } else {
      maxBoxW = Math.min(cssW * 0.70, Math.max(form.fw * 1.46, cssW * 0.50)) * spec.scaleMult * climaxBoost
      maxBoxH = Math.min(cssH * 0.92, Math.max(form.fh * 1.36, cssH * 0.78)) * spec.scaleMult * climaxBoost
      drawX = form.fx
      drawY = form.fy + cssH * spec.offsetYRatio
    }
    const scale = Math.min(maxBoxW / sw, maxBoxH / sh)
    drawW = sw * scale
    drawH = sh * scale
  } else {
    // Single-target skill strictly preserving sprite aspect ratio
    const maxBoxW = cssW * 0.48 * climaxBoost
    const maxBoxH = Math.min(cssH * 0.76, Math.max(172, minDim * 0.58 * spec.scaleMult)) * climaxBoost
    const scale = Math.min(maxBoxW / sw, maxBoxH / sh)
    drawW = sw * scale
    drawH = sh * scale

    drawX = tx - (spec.anchor === "lunge_target" ? dir * Math.min(18, cssW * 0.025) : 0)
    drawY = ty + cssH * spec.offsetYRatio
  }

  const padX = Math.min(cssW * 0.45, drawW * 0.42)
  const padY = Math.min(cssH * 0.45, drawH * 0.42)
  drawX = Math.max(padX, Math.min(cssW - padX, drawX))
  drawY = Math.max(padY, Math.min(cssH - padY, drawY))

  return { drawX, drawY, drawW, drawH, rotAngle, scaleX }
}

/**
 * Transparent Frame-by-Frame Map VFX:
 * - Single-target skills play directly on/along the target trajectory.
 * - Multi-target AoE ("all-enemies" / "all-allies") play ONE grand map-wide / formation-wide
 *   composition spanning the entire squad (never cloning the same sprite per hero).
 */
export function drawUltSpriteSheetFrame(
  ctx: CanvasRenderingContext2D,
  rc: RenderUltContext,
  resolvedTargets: {
    cx: number
    cy: number
    tx: number
    ty: number
    dir: 1 | -1
    targets?: Array<{ x: number; y: number }>
  },
): boolean {
  const loaded = getLoadedUltSpriteSheet(rc.heroUltId, rc.theme)
  if (!loaded) return false

  const { spec, img, isFallback } = loaded
  const { p, env, cssW, cssH, minDim, color, secondaryColor } = rc
  const { cx, cy, tx, ty, dir } = resolvedTargets
  const impactStart = rc.impactStartRatio ?? spec.impactStart ?? 0.34
  const form = computeFormationBounds(
    resolvedTargets.targets ?? [{ x: tx, y: ty }],
    rc.casterSide,
    rc.targeting,
    cssW,
    cssH,
  )
  const motif = resolveUltMotif(rc.heroUltId, rc.theme, form.targeting)
  // Frame-by-frame sprite sheets render cleanly WITHOUT Canvas vector arrows/ovals overlaid on top.

  // Phase 1: Street Fighter-style Super Freeze charge-up ("gồng skill") tailored by hero freezeStyle + end-of-delay Super Flash
  if (p < impactStart) {
    const gp = Math.min(1, p / Math.max(0.05, impactStart))
    const flashSplit = 0.72
    const accent = secondaryColor ?? color
    const freezeStyle = rc.freezeStyle ?? resolveUltFreezeStyle(rc.theme, rc.heroUltId)

    ctx.save()
    ctx.globalCompositeOperation = "lighter"

    if (gp < flashSplit) {
      const cp = gp / flashSplit
      const baseR = Math.max(38, minDim * 0.16)

      if (freezeStyle === "cyber") {
        const span = baseR * (1.05 - cp * 0.48)
        const brk = span * 0.34
        ctx.globalAlpha = 0.72 + cp * 0.25
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(2, 2.5 * rc.uScale)
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            const bx = cx + sx * span
            const by = cy + sy * span
            ctx.beginPath()
            ctx.moveTo(bx - sx * brk, by)
            ctx.lineTo(bx, by)
            ctx.lineTo(bx, by - sy * brk)
            ctx.stroke()
          }
        }
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(cp * Math.PI * 0.9)
        const hr = span * 0.62
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2
          if (i === 0) ctx.moveTo(Math.cos(a) * hr, Math.sin(a) * hr)
          else ctx.lineTo(Math.cos(a) * hr, Math.sin(a) * hr)
        }
        ctx.closePath()
        ctx.strokeStyle = accent
        ctx.lineWidth = 1.8 * rc.uScale
        ctx.stroke()
        ctx.restore()
      } else if (freezeStyle === "glacial") {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(-cp * 0.75)
        const hr = Math.max(12, baseR * (0.98 - cp * 0.65))
        ctx.globalAlpha = 0.65 + cp * 0.3
        ctx.beginPath()
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2
          const px = Math.cos(a) * hr
          const py = Math.sin(a) * hr
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.closePath()
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(2, 2.8 * rc.uScale)
        ctx.stroke()
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(Math.cos(a) * hr * 0.35, Math.sin(a) * hr * 0.35)
          ctx.lineTo(Math.cos(a) * hr * 1.18, Math.sin(a) * hr * 1.18)
          ctx.strokeStyle = accent
          ctx.lineWidth = 1.6 * rc.uScale
          ctx.stroke()
        }
        ctx.restore()
      } else if (freezeStyle === "void") {
        for (let i = 0; i < 2; i++) {
          const r = Math.max(10, baseR * (0.92 - cp * 0.68 + i * 0.16))
          const startA = cp * 4.5 * (i === 0 ? 1 : -1) + i * Math.PI
          ctx.globalAlpha = 0.8
          ctx.beginPath()
          ctx.arc(cx, cy, r, startA, startA + Math.PI * 1.15)
          ctx.strokeStyle = i === 0 ? color : accent
          ctx.lineWidth = Math.max(2.2, (3.2 - cp * 0.8) * rc.uScale)
          ctx.lineCap = "round"
          ctx.stroke()
        }
      } else if (freezeStyle === "celestial" || freezeStyle === "nature") {
        const count = freezeStyle === "celestial" ? 5 : 6
        const orbitR = Math.max(10, baseR * (0.95 - cp * 0.65))
        ctx.globalAlpha = 0.78
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + cp * 2.4
          const px = cx + Math.cos(a) * orbitR
          const py = cy + Math.sin(a) * orbitR
          ctx.beginPath()
          ctx.arc(px, py, Math.max(2.5, 4.2 * rc.uScale), 0, Math.PI * 2)
          ctx.fillStyle = i % 2 === 0 ? accent : color
          ctx.fill()
        }
        ctx.beginPath()
        ctx.arc(cx, cy, orbitR, 0, Math.PI * 2)
        ctx.strokeStyle = color
        ctx.lineWidth = 1.8 * rc.uScale
        ctx.globalAlpha = 0.45 + cp * 0.35
        ctx.stroke()
      } else if (freezeStyle === "thunder") {
        const r = Math.max(12, baseR * (0.98 - cp * 0.62))
        ctx.globalAlpha = 0.85
        ctx.beginPath()
        for (let i = 0; i <= 10; i++) {
          const a = (i / 10) * Math.PI * 2 + cp * 5.0
          const jitter = i % 2 === 0 ? 1.16 : 0.78
          const px = cx + Math.cos(a) * r * jitter
          const py = cy + Math.sin(a) * r * jitter
          if (i === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.strokeStyle = color
        ctx.lineWidth = Math.max(2, 2.8 * rc.uScale)
        ctx.stroke()
      } else {
        for (let i = 0; i < 2; i++) {
          const rp = (cp + i * 0.42) % 1
          const r = Math.max(6, baseR * (1 - rp * 0.85))
          ctx.globalAlpha = Math.sin(rp * Math.PI) * 0.78
          ctx.beginPath()
          ctx.arc(cx, cy, r, 0, Math.PI * 2)
          ctx.strokeStyle = i === 0 ? accent : color
          ctx.lineWidth = Math.max(1.8, (2.6 - rp * 0.8) * rc.uScale)
          ctx.stroke()
        }
      }

      const coreR = Math.max(18, minDim * 0.08 * (0.55 + cp * 0.55))
      ctx.globalAlpha = 0.55 + cp * 0.35
      drawCachedRadialGlow(ctx, cx, cy, coreR, "#ffffff", accent, 0.42, 0.8, 0.4)
    } else {
      const fp = (gp - flashSplit) / Math.max(0.05, 1 - flashSplit)
      const flareEnv = Math.sin(fp * Math.PI)
      const armLong = Math.max(54, minDim * 0.24) * (0.65 + flareEnv * 0.55)
      const armShort = Math.max(26, minDim * 0.11) * (0.65 + flareEnv * 0.55)
      const coreR = Math.max(14, minDim * 0.055) * (0.8 + flareEnv * 0.4)

      ctx.translate(cx, cy)
      ctx.rotate((freezeStyle === "void" ? -0.45 : -0.18) + fp * 0.28)
      ctx.globalAlpha = Math.min(1, flareEnv * 1.15)

      const flareR = armLong * 0.75
      drawCachedRadialGlow(ctx, 0, 0, flareR, "#ffffff", accent, 0.35, 0.8, 0.53)

      ctx.beginPath()
      const pts = [
        [0, -armLong], [coreR * 0.36, -coreR * 0.36],
        [armLong * 1.18, 0], [coreR * 0.36, coreR * 0.36],
        [0, armLong], [-coreR * 0.36, coreR * 0.36],
        [-armLong * 1.18, 0], [-coreR * 0.36, -coreR * 0.36],
      ]
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)))
      ctx.closePath()
      ctx.fillStyle = "#ffffff"
      ctx.fill()

      ctx.rotate(freezeStyle === "cyber" ? 0.785 : 0.55)
      ctx.beginPath()
      ctx.moveTo(-armLong * 1.35, 0)
      ctx.lineTo(0, -armShort * 0.24)
      ctx.lineTo(armLong * 1.35, 0)
      ctx.lineTo(0, armShort * 0.24)
      ctx.closePath()
      ctx.fillStyle = accent
      ctx.globalAlpha = flareEnv * 0.82
      ctx.fill()

      ctx.beginPath()
      ctx.arc(0, 0, Math.max(16, minDim * (0.06 + fp * 0.14)), 0, Math.PI * 2)
      ctx.strokeStyle = freezeStyle === "glacial" || freezeStyle === "cyber" ? color : "#ffffff"
      ctx.lineWidth = Math.max(2, (3.2 - fp * 1.8) * rc.uScale)
      ctx.globalAlpha = (1 - fp) * 0.9
      ctx.stroke()
    }

    ctx.restore()
    return true
  }

  // Play all sprite-sheet frames with 60fps continuous kinetic easing + smooth sub-frame cross-blend
  const impactP = Math.min(1, Math.max(0, (p - impactStart) / Math.max(0.05, 1 - impactStart)))
  const exactFrame = Math.min(spec.totalFrames - 0.001, Math.max(0, impactP * spec.totalFrames))
  const frameIdx = Math.floor(exactFrame)
  const nextIdx = Math.min(spec.totalFrames - 1, frameIdx + 1)
  const subFrac = exactFrame - frameIdx

  const col = frameIdx % spec.cols
  const row = Math.floor(frameIdx / spec.cols)
  const nCol = nextIdx % spec.cols
  const nRow = Math.floor(nextIdx / spec.cols)

  // Tint monochrome sheets or fallback sheets to match the casting hero's color palette
  const shouldTint = !!spec.tintByDefault || isFallback
  const source: CanvasImageSource = shouldTint ? getTintedCanvas(spec.heroId, img, color) : img
  const srcW = source instanceof HTMLCanvasElement ? source.width : img.naturalWidth
  const srcH = source instanceof HTMLCanvasElement ? source.height : img.naturalHeight
  const cellW = srcW / spec.cols
  const cellH = srcH / spec.rows
  const insetX = Math.max(2, Math.round(cellW * 0.025))
  const insetY = Math.max(2, Math.round(cellH * 0.025))
  const sx = col * cellW + insetX
  const sy = row * cellH + insetY
  const nsx = nCol * cellW + insetX
  const nsy = nRow * cellH + insetY
  const sw = Math.max(1, cellW - insetX * 2)
  const sh = Math.max(1, cellH - insetY * 2)

  const midIdx = Math.floor(spec.totalFrames * 0.5)
  const isClimax = Math.abs(frameIdx - midIdx) <= Math.max(1, Math.floor(spec.totalFrames * 0.14))
  const entryEase = 0.94 + 0.08 * (1 - Math.pow(1 - Math.min(1, impactP * 2.4), 2))
  const climaxBell = Math.exp(-Math.pow((impactP - 0.48) / 0.28, 2))
  const climaxBoost = entryEase * (1 + climaxBell * (isClimax ? 0.07 : 0.04))

  const { drawX, drawY, drawW, drawH, rotAngle, scaleX } = computeUltSpritePlacement({
    spec,
    motif,
    form,
    sw,
    sh,
    cx,
    cy,
    tx,
    ty,
    dir,
    cssW,
    cssH,
    minDim,
    climaxBoost,
  })

  // Crisp translucent atmospheric shimmer behind the frame without per-frame gradient allocs
  ctx.save()
  ctx.globalCompositeOperation = "lighter"
  ctx.translate(drawX, drawY)
  ctx.scale(scaleX, 1)
  if (rotAngle !== 0) ctx.rotate(rotAngle)
  const washR = Math.max(drawW, drawH) * 0.45
  ctx.scale(spec.anchor === "bridge" ? 1.25 : form.isTeamAoe ? 1.15 : 1.0, spec.anchor === "bridge" ? 0.52 : 0.85)
  ctx.fillStyle = secondaryColor ?? color
  ctx.globalAlpha = env * (0.06 + climaxBell * 0.04)
  ctx.beginPath()
  ctx.arc(0, 0, washR, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = color
  ctx.globalAlpha = env * (0.10 + climaxBell * 0.06)
  ctx.beginPath()
  ctx.arc(0, 0, washR * 0.52, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Draw crisp translucent frame + optional smooth sub-frame cross-blend + vivid additive glowPass
  const alphaMult = spec.alphaScale ?? 1.0
  const allowCrossBlend =
    !rc.perf &&
    frameIdx < spec.totalFrames - 1 &&
    subFrac > 0.12 &&
    subFrac < 0.88 &&
    (spec.smoothFrames !== false || frameIdx >= spec.totalFrames - 3)

  ctx.save()
  ctx.translate(drawX, drawY)
  ctx.scale(scaleX, 1)
  if (rotAngle !== 0) ctx.rotate(rotAngle)
  ctx.globalCompositeOperation = spec.blendMode
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "low"

  if (allowCrossBlend) {
    ctx.globalAlpha = Math.min(1, env * alphaMult * (1 - subFrac * 0.36))
    ctx.drawImage(source, sx, sy, sw, sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH)
    ctx.globalAlpha = Math.min(1, env * alphaMult * (subFrac * 0.46))
    ctx.drawImage(source, nsx, nsy, sw, sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH)
  } else {
    ctx.globalAlpha = Math.min(1, env * alphaMult)
    ctx.drawImage(source, sx, sy, sw, sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH)
  }

  // Luminous additive highlight pass only when not already cross-blending (caps at 2 sheet draws per frame)
  if (!allowCrossBlend && (spec.glowPass ?? 0) > 0.18 && !rc.perf) {
    ctx.globalCompositeOperation = "lighter"
    ctx.globalAlpha = Math.min(1, env * spec.glowPass! * (0.9 + climaxBell * 0.2))
    ctx.drawImage(source, sx, sy, sw, sh, -drawW * 0.5, -drawH * 0.5, drawW, drawH)
  }

  ctx.restore()

  return true
}
