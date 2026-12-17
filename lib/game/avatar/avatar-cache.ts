/**
 * Avatar Cache — Real hero artwork + richly illustrated SVG hero crests.
 */

export type AvatarRequest = {
  templateId: string
  name: string
  role: string
  rarity: string
  origins: string[]
  isEnemy?: boolean
  flavor?: string
}

const memCache: Record<string, string> = {}

const REAL_HERO_IMAGES: Record<string, string> = {
  "h_abyssalwitch": "/avatars/cache/h_abyssalwitch.webp",
  "h_admiral_vayne": "/avatars/cache/h_admiral_vayne.webp",
  "h_aetherion": "/avatars/cache/h_aetherion.webp",
  "h_aurion": "/avatars/cache/h_aurion.webp",
  "h_borin": "/avatars/cache/h_borin.webp",
  "h_calix": "/avatars/cache/h_calix.webp",
  "h_carrier": "/avatars/cache/h_carrier.webp",
  "h_commodore_steel": "/avatars/cache/h_commodore_steel.webp",
  "h_coralwarden": "/avatars/cache/h_coralwarden.webp",
  "h_deckguard_ferro": "/avatars/cache/h_deckguard_ferro.webp",
  "h_deepstrike": "/avatars/cache/h_deepstrike.webp",
  "h_drakthar": "/avatars/cache/h_drakthar.webp",
  "h_dreadnought_kira": "/avatars/cache/h_dreadnought_kira.webp",
  "h_ember": "/avatars/cache/h_ember.webp",
  "h_florenwalker": "/avatars/cache/h_florenwalker.webp",
  "h_ghostcode": "/avatars/cache/h_ghostcode.webp",
  "h_grom": "/avatars/cache/h_grom.webp",
  "h_kael": "/avatars/cache/h_kael.webp",
  "h_kazumi": "/avatars/cache/h_kazumi.webp",
  "h_ksan": "/avatars/cache/h_ksan.webp",
  "h_leviathan_rex": "/avatars/cache/h_leviathan_rex.webp",
  "h_lynx": "/avatars/cache/h_lynx.webp",
  "h_lyrra": "/avatars/cache/h_lyrra.webp",
  "h_mirage": "/avatars/cache/h_mirage.webp",
  "h_mirelle": "/avatars/cache/h_mirelle.webp",
  "h_morbus": "/avatars/cache/h_morbus.webp",
  "h_morgath": "/avatars/cache/h_morgath.webp",
  "h_morwen": "/avatars/cache/h_morwen.webp",
  "h_nemesis_plague": "/avatars/cache/h_nemesis_plague.webp",
  "h_nyx": "/avatars/cache/h_nyx.webp",
  "h_orin": "/avatars/cache/h_orin.webp",
  "h_otto": "/avatars/cache/h_otto.webp",
  "h_ozric": "/avatars/cache/h_ozric.webp",
  "h_pestis": "/avatars/cache/h_pestis.webp",
  "h_priestess": "/avatars/cache/h_priestess.webp",
  "h_raijin": "/avatars/cache/h_raijin.webp",
  "h_ravi": "/avatars/cache/h_ravi.webp",
  "h_rifleman_cross": "/avatars/cache/h_rifleman_cross.webp",
  "h_riven": "/avatars/cache/h_riven.webp",
  "h_rotweaver": "/avatars/cache/h_rotweaver.webp",
  "h_scalebreaker": "/avatars/cache/h_scalebreaker.webp",
  "h_seraphine": "/avatars/cache/h_seraphine.webp",
  "h_shipsurgeon": "/avatars/cache/h_shipsurgeon.webp",
  "h_silvanir": "/avatars/cache/h_silvanir.webp",
  "h_spectra": "/avatars/cache/h_spectra.webp",
  "h_tempestrix": "/avatars/cache/h_tempestrix.webp",
  "h_thalas": "/avatars/cache/h_thalas.webp",
  "h_thornmaw": "/avatars/cache/h_thornmaw.webp",
  "h_tianlong": "/avatars/cache/h_tianlong.webp",
  "h_tideblade": "/avatars/cache/h_tideblade.webp",
  "h_tideguard": "/avatars/cache/h_tideguard.webp",
  "h_typhon": "/avatars/cache/h_typhon.webp",
  "h_velka": "/avatars/cache/h_velka.webp",
  "h_vesper": "/avatars/cache/h_vesper.webp",
  "h_vex": "/avatars/cache/h_vex.webp",
  "h_wraithblade": "/avatars/cache/h_wraithblade.webp",
  "h_wyrmcaller": "/avatars/cache/h_wyrmcaller.webp",
  "h_xara": "/avatars/cache/h_xara.webp",
  "h_yggdra": "/avatars/cache/h_yggdra.webp",
  "h_zara": "/avatars/cache/h_zara.webp",
  "h_zephyr": "/avatars/cache/h_zephyr.webp",
  "h_zerathus": "/avatars/cache/h_zerathus.webp",
}

interface CrestTheme {
  bg1: string
  bg2: string
  primary: string
  accent: string
  eye: string
  armorDark: string
  armorLight: string
}

const ORIGIN_THEMES: Record<string, CrestTheme> = {
  navy:      { bg1: "#0c1b3a", bg2: "#071024", primary: "#38bdf8", accent: "#f4bc46", eye: "#7dd3fc", armorDark: "#1e3a5f", armorLight: "#60a5fa" },
  pirate:    { bg1: "#2a1215", bg2: "#10080d", primary: "#f97316", accent: "#fbbf24", eye: "#fde047", armorDark: "#451a1d", armorLight: "#d97706" },
  merfolk:   { bg1: "#092635", bg2: "#05131f", primary: "#2dd4bf", accent: "#38bdf8", eye: "#99f6e4", armorDark: "#11424e", armorLight: "#22d3ee" },
  plague:    { bg1: "#112416", bg2: "#07110a", primary: "#4ade80", accent: "#a3e635", eye: "#bef264", armorDark: "#1b3b23", armorLight: "#22c55e" },
  storm:     { bg1: "#131b3a", bg2: "#080d1e", primary: "#38bdf8", accent: "#facc15", eye: "#bae6fd", armorDark: "#1e2e5c", armorLight: "#60a5fa" },
  phantom:   { bg1: "#1c1236", bg2: "#0c071b", primary: "#c084fc", accent: "#38bdf8", eye: "#e9d5ff", armorDark: "#2e1a4a", armorLight: "#a855f7" },
  dragon:    { bg1: "#2c1118", bg2: "#12070c", primary: "#f43f5e", accent: "#f4bc46", eye: "#fde047", armorDark: "#4c1522", armorLight: "#fb7185" },
  celestial: { bg1: "#171d3d", bg2: "#0a0e22", primary: "#f4bc46", accent: "#38bdf8", eye: "#fef08a", armorDark: "#2b325c", armorLight: "#fcd34d" },
  demon:     { bg1: "#2b0c18", bg2: "#11050b", primary: "#ef4444", accent: "#f97316", eye: "#fca5a5", armorDark: "#461120", armorLight: "#f87171" },
  cyber:     { bg1: "#0d1f2d", bg2: "#060e18", primary: "#22d3ee", accent: "#f4bc46", eye: "#67e8f9", armorDark: "#163547", armorLight: "#38bdf8" },
  ancient:   { bg1: "#241b0f", bg2: "#100c07", primary: "#eab308", accent: "#f97316", eye: "#fef08a", armorDark: "#3e2e18", armorLight: "#facc15" },
  undead:    { bg1: "#16142e", bg2: "#090817", primary: "#a78bfa", accent: "#34d399", eye: "#6ee7b7", armorDark: "#25214a", armorLight: "#8b5cf6" },
}

const ROLE_THEMES: Record<string, CrestTheme> = {
  tank:     { bg1: "#0f203d", bg2: "#081022", primary: "#3b82f6", accent: "#f4bc46", eye: "#93c5fd", armorDark: "#1e3a68", armorLight: "#60a5fa" },
  warrior:  { bg1: "#2a1612", bg2: "#120908", primary: "#f97316", accent: "#fbbf24", eye: "#fde047", armorDark: "#472119", armorLight: "#fb923c" },
  assassin: { bg1: "#1e1133", bg2: "#0c0719", primary: "#c084fc", accent: "#f43f5e", eye: "#f0abfc", armorDark: "#311952", armorLight: "#a855f7" },
  marksman: { bg1: "#0d261c", bg2: "#06130e", primary: "#34d399", accent: "#f4bc46", eye: "#6ee7b7", armorDark: "#174030", armorLight: "#10b981" },
  mage:     { bg1: "#19153b", bg2: "#0a081d", primary: "#818cf8", accent: "#38bdf8", eye: "#c7d2fe", armorDark: "#2b245c", armorLight: "#6366f1" },
  support:  { bg1: "#241d0c", bg2: "#100d05", primary: "#f4bc46", accent: "#fde047", eye: "#fef9c3", armorDark: "#3f3214", armorLight: "#facc15" },
}

function hashId(str: string): number {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function buildRoleEmblemSvg(role: string, primary: string, accent: string): string {
  switch (role) {
    case "tank":
      return `
        <path d="M50 18 L72 28 L72 54 Q72 74 50 83 Q28 74 28 54 L28 28 Z" fill="rgba(10,18,36,0.65)" stroke="${accent}" stroke-width="2.2"/>
        <path d="M50 24 L65 31 L65 52 Q65 68 50 75 Q35 68 35 52 L35 31 Z" fill="${primary}" opacity="0.28"/>
        <path d="M50 26 L50 73 M34 45 L66 45" stroke="${accent}" stroke-width="2.2" stroke-linecap="round"/>`
    case "warrior":
      return `
        <path d="M26 74 L68 24 L74 26 L72 32 L32 76 Z" fill="${accent}" opacity="0.92"/>
        <path d="M74 74 L32 24 L26 26 L28 32 L68 76 Z" fill="${primary}" opacity="0.92"/>
        <circle cx="50" cy="50" r="9" fill="#0d1324" stroke="${accent}" stroke-width="2"/>`
    case "assassin":
      return `
        <path d="M50 15 L63 44 L50 84 L37 44 Z" fill="${primary}" opacity="0.9"/>
        <path d="M23 48 L45 43 L45 55 Z M77 48 L55 43 L55 55 Z" fill="${accent}" opacity="0.9"/>
        <circle cx="50" cy="46" r="4.5" fill="#fff"/>`
    case "marksman":
      return `
        <circle cx="50" cy="50" r="24" fill="none" stroke="${primary}" stroke-width="2.5" stroke-dasharray="10 4"/>
        <circle cx="50" cy="50" r="13" fill="none" stroke="${accent}" stroke-width="2"/>
        <path d="M50 18 L50 32 M50 68 L50 82 M18 50 L32 50 M68 50 L82 50" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="50" cy="50" r="4.5" fill="${accent}"/>`
    case "mage":
      return `
        <polygon points="50,16 61,39 84,50 61,61 50,84 39,61 16,50 39,39" fill="${primary}" opacity="0.32" stroke="${accent}" stroke-width="1.8"/>
        <circle cx="50" cy="50" r="11" fill="${accent}" opacity="0.95"/>
        <circle cx="50" cy="50" r="5" fill="#ffffff"/>`
    default: // support
      return `
        <path d="M50 18 C64 18 76 30 76 46 C76 64 58 76 50 82 C42 76 24 64 24 46 C24 30 36 18 50 18 Z" fill="${primary}" opacity="0.25" stroke="${accent}" stroke-width="2"/>
        <path d="M50 32 L55 44 L68 44 L58 52 L62 64 L50 56 L38 64 L42 52 L32 44 L45 44 Z" fill="${accent}"/>`
  }
}

function buildHeadgearSvg(variant: number, theme: CrestTheme): string {
  switch (variant % 4) {
    case 0: // Armored Knight / Admiral Crest
      return `
        <path d="M21 88 C23 68 35 61 50 61 C65 61 77 68 79 88 Z" fill="url(#arm${variant})" stroke="${theme.accent}" stroke-width="1.5"/>
        <path d="M35 55 L35 34 L50 22 L65 34 L65 55 L58 63 L42 63 Z" fill="${theme.armorDark}" stroke="${theme.accent}" stroke-width="1.8"/>
        <path d="M40 42 L47 45 L40 48 Z M60 42 L53 45 L60 48 Z" fill="${theme.eye}"/>
        <path d="M50 15 L55 24 L50 28 L45 24 Z" fill="${theme.accent}"/>`
    case 1: // Hooded Stalker / Mystic
      return `
        <path d="M20 88 C22 68 34 62 50 62 C66 62 78 68 80 88 Z" fill="${theme.armorDark}" stroke="${theme.primary}" stroke-width="1.5"/>
        <path d="M29 63 Q27 32 50 20 Q73 32 71 63 Q60 56 50 58 Q40 56 29 63 Z" fill="#0d1222" stroke="${theme.primary}" stroke-width="1.8"/>
        <ellipse cx="42" cy="45" rx="4" ry="2.2" fill="${theme.eye}"/>
        <ellipse cx="58" cy="45" rx="4" ry="2.2" fill="${theme.eye}"/>
        <path d="M46 27 L50 20 L54 27" fill="none" stroke="${theme.accent}" stroke-width="2"/>`
    case 2: // Horned / Dragon / Sea Sovereign
      return `
        <path d="M20 88 C23 68 35 61 50 61 C65 61 77 68 80 88 Z" fill="${theme.armorDark}" stroke="${theme.accent}" stroke-width="1.6"/>
        <path d="M33 38 C23 26 24 16 32 14 C30 22 35 28 40 31" fill="${theme.accent}"/>
        <path d="M67 38 C77 26 76 16 68 14 C70 22 65 28 60 31" fill="${theme.accent}"/>
        <circle cx="50" cy="44" r="14" fill="#10172b" stroke="${theme.primary}" stroke-width="1.8"/>
        <path d="M41 43 L48 45 L42 47 Z M59 43 L52 45 L58 47 Z" fill="${theme.eye}"/>`
    default: // Crowned / Arcane Sovereign
      return `
        <path d="M21 88 C24 68 35 62 50 62 C65 62 76 68 79 88 Z" fill="${theme.armorDark}" stroke="${theme.accent}" stroke-width="1.5"/>
        <path d="M32 34 L36 20 L44 28 L50 15 L56 28 L64 20 L68 34 Z" fill="${theme.accent}"/>
        <rect x="35" y="34" width="30" height="24" rx="10" fill="#111a30" stroke="${theme.primary}" stroke-width="1.6"/>
        <circle cx="43" cy="45" r="2.6" fill="${theme.eye}"/>
        <circle cx="57" cy="45" r="2.6" fill="${theme.eye}"/>`
  }
}

export function buildRichHeroCrestSvg(
  id: string,
  role: string,
  origins: string[] = [],
  rarity = "rare",
): string {
  const originTheme = origins.map(o => ORIGIN_THEMES[o]).find(Boolean)
  const theme = originTheme ?? ROLE_THEMES[role] ?? ROLE_THEMES.warrior
  const h = hashId(id || role)
  const uid = `c${h}`
  const isGoldTier = ["legendary", "mythic", "celestial", "transcendent", "divine", "primordial"].includes(rarity)
  const ringColor = isGoldTier ? "#f4bc46" : theme.primary

  const svg = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg${uid}" cx="50%" cy="42%" r="68%">
      <stop offset="0%" stop-color="${theme.primary}" stop-opacity="0.38"/>
      <stop offset="58%" stop-color="${theme.bg1}"/>
      <stop offset="100%" stop-color="${theme.bg2}"/>
    </radialGradient>
    <linearGradient id="arm${h % 4}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.armorLight}"/>
      <stop offset="100%" stop-color="${theme.armorDark}"/>
    </linearGradient>
  </defs>
  <rect width="100" height="100" fill="url(#bg${uid})"/>
  <circle cx="50" cy="50" r="44" fill="none" stroke="${ringColor}" stroke-width="1.6" opacity="0.55"/>
  <circle cx="50" cy="50" r="36" fill="none" stroke="${ringColor}" stroke-width="1" stroke-dasharray="4 3" opacity="0.45"/>
  <circle cx="50" cy="50" r="28" fill="${theme.primary}" opacity="0.12"/>
  <g transform="translate(50 50) scale(0.86) translate(-50 -50)">
    <g opacity="0.34">${buildRoleEmblemSvg(role, theme.primary, theme.accent)}</g>
    ${buildHeadgearSvg(h, theme)}
  </g>
  <polygon points="50,5 53,8 50,11 47,8" fill="${theme.accent}"/>
</svg>`

  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

const ROLE_SVG: Record<string, string> = {
  tank:     buildRichHeroCrestSvg("role_tank", "tank", [], "rare"),
  warrior:  buildRichHeroCrestSvg("role_warrior", "warrior", [], "rare"),
  assassin: buildRichHeroCrestSvg("role_assassin", "assassin", [], "epic"),
  marksman: buildRichHeroCrestSvg("role_marksman", "marksman", [], "rare"),
  mage:     buildRichHeroCrestSvg("role_mage", "mage", [], "epic"),
  support:  buildRichHeroCrestSvg("role_support", "support", [], "legendary"),
}

export function getAvatar(req: AvatarRequest): string | null {
  const key = `${req.templateId}_${req.rarity}_${req.isEnemy ? "e" : "h"}`
  if (memCache[key]) return memCache[key]

  const realImg = REAL_HERO_IMAGES[req.templateId]
  const imgSrc = realImg
    ?? (req.templateId ? buildRichHeroCrestSvg(req.templateId, req.role, req.origins, req.rarity) : (ROLE_SVG[req.role] ?? ROLE_SVG.warrior))
  memCache[key] = imgSrc
  return imgSrc
}

export async function preloadAvatars(requests: AvatarRequest[]): Promise<void> {
  for (const req of requests) getAvatar(req)
}

export function svgToDataUrl(src: string): string {
  return src
}
