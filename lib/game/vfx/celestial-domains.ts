import { HEROES_BY_ID } from "@/lib/game/data/heroes"

export type CelestialDomainAmbientKind =
  | "world_tree_leaves"
  | "dawn_feathers"
  | "blood_petals"
  | "cosmic_stardust"
  | "cyber_glyphs"
  | "toxic_spores"
  | "phantom_shards"

export interface CelestialDomainSpec {
  heroId: string
  domainName: string
  bgSrc: string
  scrimTopColor: string
  scrimBottomColor: string
  impactFlashColor: string
  impactRimColor: string
  ambientKind: CelestialDomainAmbientKind
  particleColors: string[]
  particleCount: number
}

export interface UltTimingConfig {
  freezeMs: number
  flashLeadMs: number
  cutsceneDurMs: number
  impactDelayMs: number
  holdMs: number
  domainSustainMs: number
  isCelestial: boolean
}

export const CELESTIAL_DOMAINS: Record<string, CelestialDomainSpec> = {
  h_yggdra: {
    heroId: "h_yggdra",
    domainName: "Thế Giới Thụ · Cây Vũ Trụ",
    bgSrc: "/images/domains/h_yggdra.webp",
    scrimTopColor: "rgba(6, 22, 18, 0.24)",
    scrimBottomColor: "rgba(6, 18, 14, 0.54)",
    impactFlashColor: "#86efac",
    impactRimColor: "#fde047",
    ambientKind: "world_tree_leaves",
    particleColors: ["#4ade80", "#86efac", "#bef264", "#fde047", "#34d399"],
    particleCount: 58,
  },
  h_aurion: {
    heroId: "h_aurion",
    domainName: "Thánh Điện Bình Minh Vô Tận",
    bgSrc: "/images/domains/h_aurion.webp",
    scrimTopColor: "rgba(28, 18, 6, 0.22)",
    scrimBottomColor: "rgba(18, 12, 6, 0.52)",
    impactFlashColor: "#fef08a",
    impactRimColor: "#ffffff",
    ambientKind: "dawn_feathers",
    particleColors: ["#fef08a", "#fbbf24", "#fde68a", "#ffffff", "#fb923c"],
    particleCount: 50,
  },
  h_morwen: {
    heroId: "h_morwen",
    domainName: "Nguyệt Thực Vực Tối",
    bgSrc: "/images/domains/h_morwen.webp",
    scrimTopColor: "rgba(22, 6, 16, 0.24)",
    scrimBottomColor: "rgba(14, 4, 12, 0.56)",
    impactFlashColor: "#fb7185",
    impactRimColor: "#f43f5e",
    ambientKind: "blood_petals",
    particleColors: ["#f43f5e", "#fb7185", "#be123c", "#fda4af", "#c084fc"],
    particleCount: 54,
  },
  h_aetherion: {
    heroId: "h_aetherion",
    domainName: "Tinh Vân Long Thần Vũ Trụ",
    bgSrc: "/images/domains/h_aetherion.webp",
    scrimTopColor: "rgba(8, 12, 32, 0.24)",
    scrimBottomColor: "rgba(8, 10, 24, 0.54)",
    impactFlashColor: "#7dd3fc",
    impactRimColor: "#fbbf24",
    ambientKind: "cosmic_stardust",
    particleColors: ["#38bdf8", "#fde047", "#c084fc", "#f97316", "#e0f2fe"],
    particleCount: 62,
  },
  h_calix: {
    heroId: "h_calix",
    domainName: "Ma Trận Mã Nguồn Vô Tận",
    bgSrc: "/images/domains/h_calix.webp",
    scrimTopColor: "rgba(4, 16, 28, 0.26)",
    scrimBottomColor: "rgba(4, 10, 22, 0.56)",
    impactFlashColor: "#22d3ee",
    impactRimColor: "#34d399",
    ambientKind: "cyber_glyphs",
    particleColors: ["#22d3ee", "#34d399", "#38bdf8", "#a7f3d0", "#ffffff"],
    particleCount: 56,
  },
  h_nemesis_plague: {
    heroId: "h_nemesis_plague",
    domainName: "Vườn Bào Tử Đại Dịch",
    bgSrc: "/images/domains/h_nemesis_plague.webp",
    scrimTopColor: "rgba(6, 20, 12, 0.24)",
    scrimBottomColor: "rgba(4, 14, 10, 0.56)",
    impactFlashColor: "#a3e635",
    impactRimColor: "#c084fc",
    ambientKind: "toxic_spores",
    particleColors: ["#a3e635", "#4ade80", "#bef264", "#c084fc", "#86efac"],
    particleCount: 54,
  },
  h_mirage: {
    heroId: "h_mirage",
    domainName: "Huyễn Cảnh Bão Ảo Vô Hình",
    bgSrc: "/images/domains/h_mirage.webp",
    scrimTopColor: "rgba(18, 10, 32, 0.24)",
    scrimBottomColor: "rgba(10, 6, 22, 0.56)",
    impactFlashColor: "#c4b5fd",
    impactRimColor: "#38bdf8",
    ambientKind: "phantom_shards",
    particleColors: ["#c4b5fd", "#a78bfa", "#38bdf8", "#e9d5ff", "#ffffff"],
    particleCount: 56,
  },
}

export function isCelestialRarityHero(templateId?: string, rarity?: string): boolean {
  if (rarity === "celestial") return true
  if (templateId && HEROES_BY_ID[templateId]?.rarity === "celestial") return true
  return false
}

export function resolveCelestialDomain(
  templateId?: string,
  rarity?: string,
): CelestialDomainSpec | null {
  if (!templateId) return null
  if (!isCelestialRarityHero(templateId, rarity)) return null
  return CELESTIAL_DOMAINS[templateId] ?? null
}

/**
 * Computes ultimate animation timings:
 * Celestial ("Thiên Giới") ultimates play noticeably slower and longer so the player
 * sees the sharp Impact Frame flash, full-map domain transformation, and falling ambient particles.
 */
export function getCelestialUltTiming(
  isFastSpeed: boolean,
  isReducedMotion: boolean,
  isCelestial: boolean,
): UltTimingConfig {
  if (isReducedMotion) {
    return {
      freezeMs: 0,
      flashLeadMs: 0,
      cutsceneDurMs: isCelestial ? 1800 : 1080,
      impactDelayMs: 0,
      holdMs: 0,
      domainSustainMs: isCelestial ? 2400 : 0,
      isCelestial,
    }
  }

  if (isCelestial) {
    const freezeMs = isFastSpeed ? 380 : 580
    const flashLeadMs = isFastSpeed ? 110 : 155
    const cutsceneDurMs = isFastSpeed ? 1560 : 2350
    const impactDelayMs = Math.round(cutsceneDurMs * 0.84)
    const holdMs = cutsceneDurMs + (isFastSpeed ? 260 : 420)
    const domainSustainMs = cutsceneDurMs + (isFastSpeed ? 600 : 950)
    return {
      freezeMs,
      flashLeadMs,
      cutsceneDurMs,
      impactDelayMs,
      holdMs,
      domainSustainMs,
      isCelestial: true,
    }
  }

  const cutsceneDurMs = isFastSpeed ? 980 : 1480
  return {
    freezeMs: isFastSpeed ? 300 : 460,
    flashLeadMs: isFastSpeed ? 85 : 120,
    cutsceneDurMs,
    impactDelayMs: Math.round(cutsceneDurMs * 0.84),
    holdMs: cutsceneDurMs + (isFastSpeed ? 220 : 380),
    domainSustainMs: 0,
    isCelestial: false,
  }
}

const preloadedDomainUrls = new Set<string>()

export function preloadCelestialDomainBackdrops(heroIds: Array<string | undefined>): void {
  if (typeof window === "undefined") return
  for (const id of heroIds) {
    if (!id) continue
    const spec = CELESTIAL_DOMAINS[id]
    if (!spec || preloadedDomainUrls.has(spec.bgSrc)) continue
    preloadedDomainUrls.add(spec.bgSrc)
    const img = new Image()
    img.decoding = "async"
    img.src = spec.bgSrc
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().catch(() => undefined)
      }
    }
  }
}
