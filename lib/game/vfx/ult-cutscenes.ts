import type { SoundName } from "@/hooks/use-sound"

export type UltCutsceneKind =
  | "thunder_oath"
  | "void_eclipse"
  | "glacial_prison"
  | "dragon_ascension"
  | "starfall_constellation"
  | "divine_ascension"
  | "orbital_railgun"
  | "time_singularity"
  | "infinite_blade"
  | "naval_broadside"
  | "leviathan_tsunami"
  | "world_tree_bloom"
  | "plague_apocalypse"
  | "abyssal_scythe"
  | "cosmic_shatter"
  | "crimson_frenzy"

export type CutInLayout =
  | "manga_slash"
  | "sniper_hud"
  | "imperial_crest"
  | "abyss_rift"
  | "tidal_crest"
  | "arcane_grimoire"
  | "cyber_glitch"
  | "dragon_jaw"
  | "chrono_astrolabe"
  | "plague_seal"
  | "pirate_wanted"
  | "navy_salute"
  | "celestial_halo"
  | "feral_claw"

export type UltFreezeStyle =
  | "crimson"
  | "void"
  | "glacial"
  | "cyber"
  | "celestial"
  | "nature"
  | "thunder"
  | "solar"

export interface HeroUltProfile {
  heroId: string
  cutInLayout: CutInLayout
  primaryColor: string
  secondaryColor: string
  subtitle: string
  badgeLabel: string
  sfx: SoundName
  fallbackTheme: UltCutsceneKind
  freezeStyle?: UltFreezeStyle
}

export const HERO_ULT_CUTSCENES: Record<string, HeroUltProfile> = {
  // ── COMMON (5) ──
  h_borin: {
    heroId: "h_borin",
    cutInLayout: "feral_claw",
    primaryColor: "#f59e0b",
    secondaryColor: "#b45309",
    subtitle: "SONG PHỦ LIỆT ĐỊA TRẢM",
    badgeLabel: "BORIN · SONG PHỦ",
    sfx: "ult_axe",
    fallbackTheme: "infinite_blade",
  },
  h_lyrra: {
    heroId: "h_lyrra",
    cutInLayout: "tidal_crest",
    primaryColor: "#34d399",
    secondaryColor: "#a7f3d0",
    subtitle: "VŨ BÃO THANH PHONG TIỄN",
    badgeLabel: "LYRRA · PHONG TIỄN",
    sfx: "ult_arrow",
    fallbackTheme: "starfall_constellation",
  },
  h_grom: {
    heroId: "h_grom",
    cutInLayout: "feral_claw",
    primaryColor: "#ef4444",
    secondaryColor: "#cbd5e1",
    subtitle: "SÓI TUYẾT NGUYỆT NHA",
    badgeLabel: "GROM · LANG TỘC",
    sfx: "ult_beast",
    fallbackTheme: "crimson_frenzy",
  },
  h_mirelle: {
    heroId: "h_mirelle",
    cutInLayout: "arcane_grimoire",
    primaryColor: "#60a5fa",
    secondaryColor: "#f472b6",
    subtitle: "MA ĐIỂN TAM NGUYÊN TINH TÚ",
    badgeLabel: "MIRELLE · MA ĐIỂN",
    sfx: "ult_prism",
    fallbackTheme: "starfall_constellation",
  },
  h_otto: {
    heroId: "h_otto",
    cutInLayout: "imperial_crest",
    primaryColor: "#94a3b8",
    secondaryColor: "#fbbf24",
    subtitle: "THIẾT BÍCH TRẬN ĐỒ",
    badgeLabel: "OTTO · PHÁO ĐÀI",
    sfx: "ult_fortress",
    fallbackTheme: "crimson_frenzy",
  },

  // ── RARE (5 core + new) ──
  h_zara: {
    heroId: "h_zara",
    cutInLayout: "abyss_rift",
    primaryColor: "#c084fc",
    secondaryColor: "#e2e8f0",
    subtitle: "TRĂNG KHUYẾT LỤC PHI ĐAO",
    badgeLabel: "ZARA · HỘI TRĂNG",
    sfx: "ult_shadow",
    fallbackTheme: "void_eclipse",
  },
  h_thalas: {
    heroId: "h_thalas",
    cutInLayout: "dragon_jaw",
    primaryColor: "#fb923c",
    secondaryColor: "#38bdf8",
    subtitle: "BĂNG HỎA HỖN NGUYÊN BỘC",
    badgeLabel: "THALAS · HỎA BĂNG",
    sfx: "ult_inferno",
    fallbackTheme: "dragon_ascension",
  },
  h_ravi: {
    heroId: "h_ravi",
    cutInLayout: "feral_claw",
    primaryColor: "#fbbf24",
    secondaryColor: "#dc2626",
    subtitle: "HOÀNG HỔ NGŨ TRẢO XÉ TRỜI",
    badgeLabel: "RAVI · HỔ TỘC",
    sfx: "ult_beast",
    fallbackTheme: "crimson_frenzy",
  },
  h_ember: {
    heroId: "h_ember",
    cutInLayout: "sniper_hud",
    primaryColor: "#f97316",
    secondaryColor: "#fef08a",
    subtitle: "ĐẠN BẬT TỬ THẦN XẠ KÍCH",
    badgeLabel: "EMBER · XẠ THỦ",
    sfx: "ult_sniper",
    fallbackTheme: "starfall_constellation",
  },
  h_priestess: {
    heroId: "h_priestess",
    cutInLayout: "celestial_halo",
    primaryColor: "#e2e8f0",
    secondaryColor: "#6ee7b7",
    subtitle: "NGŨ NGUYỆT THANH TẨY",
    badgeLabel: "AELINOR · NGUYỆT QUANG",
    sfx: "ult_sanctuary",
    fallbackTheme: "divine_ascension",
  },

  // ── EPIC (5 core) ──
  h_kael: {
    heroId: "h_kael",
    cutInLayout: "manga_slash",
    primaryColor: "#fde047",
    secondaryColor: "#38bdf8",
    subtitle: "THIÊN LÔI THẦN THƯƠNG GIÁNG",
    badgeLabel: "KAEL · HOÀNG TỬ SẤM",
    sfx: "ult_thunder",
    fallbackTheme: "thunder_oath",
  },
  h_nyx: {
    heroId: "h_nyx",
    cutInLayout: "abyss_rift",
    primaryColor: "#a855f7",
    secondaryColor: "#f43f5e",
    subtitle: "HƯ VÔ TỨ HƯỚNG ĐOẠT MỆNH",
    badgeLabel: "NYX · HƯ VÔ",
    sfx: "ult_eclipse",
    fallbackTheme: "void_eclipse",
  },
  h_ozric: {
    heroId: "h_ozric",
    cutInLayout: "arcane_grimoire",
    primaryColor: "#7dd3fc",
    secondaryColor: "#e0f2fe",
    subtitle: "MẮT BÃO BĂNG TINH NGỤC",
    badgeLabel: "OZRIC · ĐẠI BĂNG",
    sfx: "ult_ice",
    fallbackTheme: "glacial_prison",
  },
  h_vex: {
    heroId: "h_vex",
    cutInLayout: "cyber_glitch",
    primaryColor: "#22d3ee",
    secondaryColor: "#f43f5e",
    subtitle: "CÁNH THÉP LỤC DRONE TẬP KÍCH",
    badgeLabel: "VEX · CYBER",
    sfx: "ult_railgun",
    fallbackTheme: "orbital_railgun",
  },
  h_morgath: {
    heroId: "h_morgath",
    cutInLayout: "abyss_rift",
    primaryColor: "#8b5cf6",
    secondaryColor: "#94a3b8",
    subtitle: "TỨ BIA CỔ MỘ HỒN XIỀNG",
    badgeLabel: "MORGATH · VĨNH CỬU",
    sfx: "ult_plague",
    fallbackTheme: "plague_apocalypse",
  },

  // ── LEGENDARY (5 core) ──
  h_seraphine: {
    heroId: "h_seraphine",
    cutInLayout: "celestial_halo",
    primaryColor: "#fde047",
    secondaryColor: "#ffffff",
    subtitle: "LỤC DỰC THÁNH KIẾM THẨM PHÁN",
    badgeLabel: "SERAPHINE · THIÊN THẦN",
    sfx: "ult_divine",
    fallbackTheme: "divine_ascension",
  },
  h_drakthar: {
    heroId: "h_drakthar",
    cutInLayout: "dragon_jaw",
    primaryColor: "#ef4444",
    secondaryColor: "#facc15",
    subtitle: "LONG NHÃN KHAI THIÊN DỰC HỎA",
    badgeLabel: "DRAKTHAR · LONG ĐẾ",
    sfx: "ult_dragon",
    fallbackTheme: "dragon_ascension",
  },
  h_velka: {
    heroId: "h_velka",
    cutInLayout: "abyss_rift",
    primaryColor: "#e11d48",
    secondaryColor: "#c084fc",
    subtitle: "VŨ ĐIỆU VONG HỒN TRIỆU THỈ",
    badgeLabel: "VELKA · BẤT TỬ",
    sfx: "ult_reaper",
    fallbackTheme: "abyssal_scythe",
  },
  h_silvanir: {
    heroId: "h_silvanir",
    cutInLayout: "sniper_hud",
    primaryColor: "#67e8f9",
    secondaryColor: "#fde047",
    subtitle: "CHÒM SAO CUNG THẦN XUYÊN THỦNG",
    badgeLabel: "SILVANIR · TINH TIỄN",
    sfx: "ult_arrow",
    fallbackTheme: "starfall_constellation",
  },
  h_kazumi: {
    heroId: "h_kazumi",
    cutInLayout: "manga_slash",
    primaryColor: "#f43f5e",
    secondaryColor: "#38bdf8",
    subtitle: "VŨ MƯA NGŨ ẢNH TRẢM",
    badgeLabel: "KAZUMI · SƯƠNG MÙ",
    sfx: "ult_blade",
    fallbackTheme: "infinite_blade",
  },

  // ── MYTHIC (5 core) ──
  h_zerathus: {
    heroId: "h_zerathus",
    cutInLayout: "abyss_rift",
    primaryColor: "#9333ea",
    secondaryColor: "#fb7185",
    subtitle: "GIẾNG HƯ VÔ PHÁ VỠ THỰC TẠI",
    badgeLabel: "ZERATHUS · HỦY THẾ",
    sfx: "ult_eclipse",
    fallbackTheme: "void_eclipse",
  },
  h_orin: {
    heroId: "h_orin",
    cutInLayout: "manga_slash",
    primaryColor: "#fbbf24",
    secondaryColor: "#e0f2fe",
    subtitle: "BÁCH KIẾM THIÊN MÔN QUY TÔNG",
    badgeLabel: "ORIN · VÔ CỰC KIẾM",
    sfx: "ult_blade",
    fallbackTheme: "infinite_blade",
  },
  h_xara: {
    heroId: "h_xara",
    cutInLayout: "feral_claw",
    primaryColor: "#e879f9",
    secondaryColor: "#ef4444",
    subtitle: "QUỶ ẤN NGŨ GIÁC THIỂM SÁT",
    badgeLabel: "XARA · VỰC SÂU",
    sfx: "ult_reaper",
    fallbackTheme: "infinite_blade",
  },
  h_tianlong: {
    heroId: "h_tianlong",
    cutInLayout: "imperial_crest",
    primaryColor: "#facc15",
    secondaryColor: "#34d399",
    subtitle: "THÁI SƠ BÀN LONG HOÀNH THIÊN",
    badgeLabel: "TIANLONG · VẠN CỔ",
    sfx: "ult_dragon",
    fallbackTheme: "time_singularity",
  },
  h_riven: {
    heroId: "h_riven",
    cutInLayout: "chrono_astrolabe",
    primaryColor: "#c084fc",
    secondaryColor: "#22d3ee",
    subtitle: "HẠT NHÂN QUỸ ĐẠO KỲ DỊ",
    badgeLabel: "RIVEN · THIÊN HÀ",
    sfx: "ult_singularity",
    fallbackTheme: "time_singularity",
  },

  // ── CELESTIAL (5 core) ──
  h_aurion: {
    heroId: "h_aurion",
    cutInLayout: "celestial_halo",
    primaryColor: "#fef08a",
    secondaryColor: "#fb923c",
    subtitle: "SONG NHẬT BÌNH MINH TÁI TẠO",
    badgeLabel: "AURION · SÁNG TẠO",
    sfx: "ult_divine",
    fallbackTheme: "divine_ascension",
  },
  h_morwen: {
    heroId: "h_morwen",
    cutInLayout: "manga_slash",
    primaryColor: "#e11d48",
    secondaryColor: "#c026d3",
    subtitle: "HUYẾT NGUYỆT ĐẠI LIỄM ĐOẠT HỒN",
    badgeLabel: "MORWEN · VỰC TỐI",
    sfx: "ult_reaper",
    fallbackTheme: "abyssal_scythe",
  },
  h_aetherion: {
    heroId: "h_aetherion",
    cutInLayout: "dragon_jaw",
    primaryColor: "#e879f9",
    secondaryColor: "#38bdf8",
    subtitle: "NGÂN HÀ TAM NGUYÊN LONG TRẢO",
    badgeLabel: "AETHERION · VÔ HẠN",
    sfx: "ult_cosmic",
    fallbackTheme: "cosmic_shatter",
  },
  h_calix: {
    heroId: "h_calix",
    cutInLayout: "cyber_glitch",
    primaryColor: "#2dd4bf",
    secondaryColor: "#38bdf8",
    subtitle: "MA TRẬN MÃ NGUỒN TAM XUNG",
    badgeLabel: "CALIX · TƯƠNG LAI",
    sfx: "ult_singularity",
    fallbackTheme: "time_singularity",
  },
  h_yggdra: {
    heroId: "h_yggdra",
    cutInLayout: "celestial_halo",
    primaryColor: "#4ade80",
    secondaryColor: "#fde047",
    subtitle: "THẾ GIỚI THỤ VẠN TINH CẦU",
    badgeLabel: "YGGDRA · CÂY VŨ TRỤ",
    sfx: "ult_nature",
    fallbackTheme: "world_tree_bloom",
  },

  // ── NEW FACTIONS & SPECIALS (18) ──
  h_vesper: {
    heroId: "h_vesper",
    cutInLayout: "arcane_grimoire",
    primaryColor: "#67e8f9",
    secondaryColor: "#a7f3d0",
    subtitle: "THẤT ĐĂNG U LINH HỘ MỆNH",
    badgeLabel: "VESPER · U HỒN",
    sfx: "ult_sanctuary",
    fallbackTheme: "world_tree_bloom",
  },
  h_morbus: {
    heroId: "h_morbus",
    cutInLayout: "plague_seal",
    primaryColor: "#4ade80",
    secondaryColor: "#a855f7",
    subtitle: "BÌNH ĐỘC GIẢ KIM PHÁT TÁN",
    badgeLabel: "MORBUS · DỊCH HẠCH",
    sfx: "ult_plague",
    fallbackTheme: "plague_apocalypse",
  },
  h_zephyr: {
    heroId: "h_zephyr",
    cutInLayout: "manga_slash",
    primaryColor: "#fbbf24",
    secondaryColor: "#22d3ee",
    subtitle: "CUỒNG SA BÁT PHONG TIỄN",
    badgeLabel: "ZEPHYR · BÃO CÁT",
    sfx: "ult_arrow",
    fallbackTheme: "starfall_constellation",
  },
  h_lynx: {
    heroId: "h_lynx",
    cutInLayout: "cyber_glitch",
    primaryColor: "#c084fc",
    secondaryColor: "#38bdf8",
    subtitle: "XÉ RÁCH KHÔNG GIAN TỬ TRẢM",
    badgeLabel: "LYNX · VÔ HÌNH",
    sfx: "ult_shadow",
    fallbackTheme: "infinite_blade",
  },
  h_pestis: {
    heroId: "h_pestis",
    cutInLayout: "plague_seal",
    primaryColor: "#22c55e",
    secondaryColor: "#f43f5e",
    subtitle: "HUYẾT MẠCH DỊCH TÂM NỔ TUNG",
    badgeLabel: "PESTIS · HỦ THÂN",
    sfx: "ult_plague",
    fallbackTheme: "plague_apocalypse",
  },
  h_raijin: {
    heroId: "h_raijin",
    cutInLayout: "imperial_crest",
    primaryColor: "#fde047",
    secondaryColor: "#60a5fa",
    subtitle: "LỤC TRỐNG LÔI CÔNG NGŨ SÉT",
    badgeLabel: "RAIJIN · BÃO SẤM",
    sfx: "ult_thunder",
    fallbackTheme: "thunder_oath",
  },
  h_spectra: {
    heroId: "h_spectra",
    cutInLayout: "arcane_grimoire",
    primaryColor: "#67e8f9",
    secondaryColor: "#f472b6",
    subtitle: "VẠN HOA KÍNH QUANG PHẢN XẠ",
    badgeLabel: "SPECTRA · ẢO KÍNH",
    sfx: "ult_prism",
    fallbackTheme: "orbital_railgun",
  },
  h_typhon: {
    heroId: "h_typhon",
    cutInLayout: "sniper_hud",
    primaryColor: "#f59e0b",
    secondaryColor: "#22d3ee",
    subtitle: "ĐẠI PHÁO LỐC XOÁY SIÊU THANH",
    badgeLabel: "TYPHON · LỐC XOÁY",
    sfx: "ult_tempest",
    fallbackTheme: "naval_broadside",
  },
  h_nemesis_plague: {
    heroId: "h_nemesis_plague",
    cutInLayout: "plague_seal",
    primaryColor: "#a3e635",
    secondaryColor: "#c026d3",
    subtitle: "XOẮN KÉP TẾ BÀO ĐẠI DỊCH",
    badgeLabel: "NEMESIS · DỊCH THẦN",
    sfx: "ult_plague",
    fallbackTheme: "plague_apocalypse",
  },
  h_mirage: {
    heroId: "h_mirage",
    cutInLayout: "manga_slash",
    primaryColor: "#818cf8",
    secondaryColor: "#38bdf8",
    subtitle: "BÁT ẢNH CUỒNG PHONG HỢP KÍCH",
    badgeLabel: "MIRAGE · BÃO ẢO",
    sfx: "ult_tempest",
    fallbackTheme: "thunder_oath",
  },
  h_scalebreaker: {
    heroId: "h_scalebreaker",
    cutInLayout: "dragon_jaw",
    primaryColor: "#dc2626",
    secondaryColor: "#fb923c",
    subtitle: "XIỀNG LAO ĐỒ LONG PHÁ VẢY",
    badgeLabel: "SCALEBREAKER · ĐỒ LONG",
    sfx: "ult_dragon",
    fallbackTheme: "dragon_ascension",
  },
  h_wyrmcaller: {
    heroId: "h_wyrmcaller",
    cutInLayout: "arcane_grimoire",
    primaryColor: "#f59e0b",
    secondaryColor: "#ef4444",
    subtitle: "SONG LONG HỎA NGỤC TRIỆU HỒI",
    badgeLabel: "WYRMCALLER · HỎA LINH",
    sfx: "ult_dragon",
    fallbackTheme: "dragon_ascension",
  },
  h_rotweaver: {
    heroId: "h_rotweaver",
    cutInLayout: "plague_seal",
    primaryColor: "#84cc16",
    secondaryColor: "#9333ea",
    subtitle: "CỐT TRẢO MỤC NÁT LAN TRÀN",
    badgeLabel: "ROTWEAVER · CỐT ĐỘC",
    sfx: "ult_plague",
    fallbackTheme: "plague_apocalypse",
  },
  h_carrier: {
    heroId: "h_carrier",
    cutInLayout: "feral_claw",
    primaryColor: "#22c55e",
    secondaryColor: "#ef4444",
    subtitle: "BẦY KÝ SINH HUYẾT TRẢO",
    badgeLabel: "CARRIER · KÝ SINH",
    sfx: "ult_plague",
    fallbackTheme: "plague_apocalypse",
  },
  h_thornmaw: {
    heroId: "h_thornmaw",
    cutInLayout: "imperial_crest",
    primaryColor: "#94a3b8",
    secondaryColor: "#f59e0b",
    subtitle: "THIẾT DỰC PHÁO ĐÀI BÃO LÔNG",
    badgeLabel: "THORNMAW · TỔ SẮT",
    sfx: "ult_fortress",
    fallbackTheme: "crimson_frenzy",
  },
  h_ghostcode: {
    heroId: "h_ghostcode",
    cutInLayout: "cyber_glitch",
    primaryColor: "#67e8f9",
    secondaryColor: "#8b5cf6",
    subtitle: "KHỐI MẠNG ĐÁNH CẮP DỮ LIỆU",
    badgeLabel: "GHOSTCODE · HACKER",
    sfx: "ult_railgun",
    fallbackTheme: "orbital_railgun",
  },
  h_wraithblade: {
    heroId: "h_wraithblade",
    cutInLayout: "abyss_rift",
    primaryColor: "#e879f9",
    secondaryColor: "#38bdf8",
    subtitle: "CỰ KIẾM U HỒN ĐOẠN BÓNG",
    badgeLabel: "WRAITHBLADE · HỒN KIẾM",
    sfx: "ult_reaper",
    fallbackTheme: "abyssal_scythe",
  },
  h_tempestrix: {
    heroId: "h_tempestrix",
    cutInLayout: "chrono_astrolabe",
    primaryColor: "#38bdf8",
    secondaryColor: "#fde047",
    subtitle: "THANH ÂM SÓNG ĐIỆN CUỒNG CA",
    badgeLabel: "TEMPESTRIX · LÔI CA",
    sfx: "ult_thunder",
    fallbackTheme: "thunder_oath",
  },
  h_florenwalker: {
    heroId: "h_florenwalker",
    cutInLayout: "imperial_crest",
    primaryColor: "#fde047",
    secondaryColor: "#fb7185",
    subtitle: "ĐIỆU BƯỚC LÃNG KHÁCH HOA HỒNG",
    badgeLabel: "FLOREN · CASANOVA",
    sfx: "ult_blade",
    fallbackTheme: "infinite_blade",
  },
  h_ksan: {
    heroId: "h_ksan",
    cutInLayout: "imperial_crest",
    primaryColor: "#fbbf24",
    secondaryColor: "#38bdf8",
    subtitle: "KHIÊN THÁNH TOÁI HÓA ĐẠI KIẾM",
    badgeLabel: "KSAN · BẤT KHUẤT",
    sfx: "ult_fortress",
    fallbackTheme: "crimson_frenzy",
  },

  // ── PIRATE (6) ──
  h_deckhand_rax: {
    heroId: "h_deckhand_rax",
    cutInLayout: "pirate_wanted",
    primaryColor: "#ef4444",
    secondaryColor: "#fbbf24",
    subtitle: "MÓC SẮT KÉO XÁC SONG ĐAO",
    badgeLabel: "RAX · TÀU TRỘM",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
  h_ironside_belle: {
    heroId: "h_ironside_belle",
    cutInLayout: "pirate_wanted",
    primaryColor: "#fb923c",
    secondaryColor: "#facc15",
    subtitle: "THÙNG THUỐC SÚNG MƯA VÀNG",
    badgeLabel: "BELLE · PHÁO CƯỚP",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
  h_redrogue: {
    heroId: "h_redrogue",
    cutInLayout: "pirate_wanted",
    primaryColor: "#f43f5e",
    secondaryColor: "#fbbf24",
    subtitle: "HUYẾT ĐAO ĐOẠT ẤN CHIẾN LỢI",
    badgeLabel: "REDROGUE · GƯƠM ĐỎ",
    sfx: "ult_blade",
    fallbackTheme: "naval_broadside",
  },
  h_navigator_voss: {
    heroId: "h_navigator_voss",
    cutInLayout: "chrono_astrolabe",
    primaryColor: "#fbbf24",
    secondaryColor: "#38bdf8",
    subtitle: "LA BÀN ĐỊNH VỊ ĐẠI PHÁO",
    badgeLabel: "VOSS · HOA TIÊU",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
  h_ghostcaptain: {
    heroId: "h_ghostcaptain",
    cutInLayout: "abyss_rift",
    primaryColor: "#2dd4bf",
    secondaryColor: "#c084fc",
    subtitle: "CHIẾN THUYỀN MA KHAI HỎA",
    badgeLabel: "CAPITÃO · TÀU MA",
    sfx: "ult_reaper",
    fallbackTheme: "naval_broadside",
  },
  h_pirateking_darios: {
    heroId: "h_pirateking_darios",
    cutInLayout: "pirate_wanted",
    primaryColor: "#f59e0b",
    secondaryColor: "#ef4444",
    subtitle: "HẢI VƯƠNG ĐẠI MỎ NEO GIÁNG",
    badgeLabel: "DARIOS · HẢI VƯƠNG",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },

  // ── MERFOLK (6) ──
  h_coralwarden: {
    heroId: "h_coralwarden",
    cutInLayout: "tidal_crest",
    primaryColor: "#38bdf8",
    secondaryColor: "#f472b6",
    subtitle: "SAN HÔ TRÂN CHÂU HẢI TRIỀU",
    badgeLabel: "CORALA · SAN HÔ",
    sfx: "ult_tsunami",
    fallbackTheme: "leviathan_tsunami",
  },
  h_tideblade: {
    heroId: "h_tideblade",
    cutInLayout: "tidal_crest",
    primaryColor: "#0ea5e9",
    secondaryColor: "#e0f2fe",
    subtitle: "HẢI LƯU ĐỘT KÍCH TAM XOA",
    badgeLabel: "TIDUS · HẢI LƯU",
    sfx: "ult_tsunami",
    fallbackTheme: "leviathan_tsunami",
  },
  h_abyssalwitch: {
    heroId: "h_abyssalwitch",
    cutInLayout: "abyss_rift",
    primaryColor: "#6366f1",
    secondaryColor: "#22d3ee",
    subtitle: "MỰC VỰC KRAKEN BÁCH XÚC",
    badgeLabel: "SIRENIA · MỰC VỰC",
    sfx: "ult_tsunami",
    fallbackTheme: "leviathan_tsunami",
  },
  h_tideguard: {
    heroId: "h_tideguard",
    cutInLayout: "tidal_crest",
    primaryColor: "#22d3ee",
    secondaryColor: "#34d399",
    subtitle: "LONG XÀ HỘ GIÁP THỦY CUNG",
    badgeLabel: "GARGOS · THỦY CUNG",
    sfx: "ult_tsunami",
    fallbackTheme: "leviathan_tsunami",
  },
  h_deepstrike: {
    heroId: "h_deepstrike",
    cutInLayout: "sniper_hud",
    primaryColor: "#06b6d4",
    secondaryColor: "#a855f7",
    subtitle: "ÁP LỰC VỰC THẲM THỦY LÔI",
    badgeLabel: "NYX'ALIS · VỰC SÂU",
    sfx: "ult_tsunami",
    fallbackTheme: "leviathan_tsunami",
  },
  h_leviathan_rex: {
    heroId: "h_leviathan_rex",
    cutInLayout: "dragon_jaw",
    primaryColor: "#06b6d4",
    secondaryColor: "#ffffff",
    subtitle: "LEVIATHAN HÁ MIỆNG NUỐT BIỂN",
    badgeLabel: "LEVIAX · ĐẠI VƯƠNG",
    sfx: "ult_tsunami",
    fallbackTheme: "leviathan_tsunami",
  },

  // ── NAVY (6) ──
  h_deckguard_ferro: {
    heroId: "h_deckguard_ferro",
    cutInLayout: "navy_salute",
    primaryColor: "#94a3b8",
    secondaryColor: "#38bdf8",
    subtitle: "MŨI TÀU THIẾT GIÁP XUNG PHONG",
    badgeLabel: "FERRO · TIÊN PHONG",
    sfx: "ult_fortress",
    fallbackTheme: "naval_broadside",
  },
  h_rifleman_cross: {
    heroId: "h_rifleman_cross",
    cutInLayout: "navy_salute",
    primaryColor: "#fb923c",
    secondaryColor: "#38bdf8",
    subtitle: "SONG PHÁO LIÊN THANH TẬP KÍCH",
    badgeLabel: "CROSS · PHÁO THỦ",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
  h_commodore_steel: {
    heroId: "h_commodore_steel",
    cutInLayout: "navy_salute",
    primaryColor: "#38bdf8",
    secondaryColor: "#fbbf24",
    subtitle: "HẠM ĐỘI CHỮ V ĐỒNG LOẠT",
    badgeLabel: "STEEL · HẠM TRƯỞNG",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
  h_shipsurgeon: {
    heroId: "h_shipsurgeon",
    cutInLayout: "navy_salute",
    primaryColor: "#34d399",
    secondaryColor: "#38bdf8",
    subtitle: "HẢI Y TÍN HIỆU CỨU VIỆN",
    badgeLabel: "AIDELA · Y TÁ HẠM",
    sfx: "ult_sanctuary",
    fallbackTheme: "divine_ascension",
  },
  h_dreadnought_kira: {
    heroId: "h_dreadnought_kira",
    cutInLayout: "cyber_glitch",
    primaryColor: "#38bdf8",
    secondaryColor: "#f59e0b",
    subtitle: "THIẾT GIÁP HẠM BIẾN HÌNH OANH",
    badgeLabel: "KIRA · PHÁO ĐÀI",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
  h_admiral_vayne: {
    heroId: "h_admiral_vayne",
    cutInLayout: "navy_salute",
    primaryColor: "#fbbf24",
    secondaryColor: "#38bdf8",
    subtitle: "NGŨ HẠM ĐỘI QUỸ ĐẠO KHAI HỎA",
    badgeLabel: "VAYNE · ĐÔ ĐỐC",
    sfx: "ult_naval",
    fallbackTheme: "naval_broadside",
  },
}

export function getHeroUltProfile(templateId?: string): HeroUltProfile | undefined {
  if (!templateId) return undefined
  return HERO_ULT_CUTSCENES[templateId]
}

const HERO_FREEZE_STYLE_OVERRIDES: Record<string, UltFreezeStyle> = {
  h_ozric: "glacial",
  h_nyx: "void",
  h_vex: "cyber",
  h_silvanir: "celestial",
  h_velka: "void",
  h_yggdra: "nature",
  h_riven: "celestial",
  h_aetherion: "celestial",
  h_tianlong: "thunder",
  h_xara: "void",
  h_typhon: "thunder",
  h_mirage: "thunder",
  h_ksan: "solar",
  h_aurion: "solar",
  h_drakthar: "solar",
  h_thalas: "solar",
  h_seraphine: "celestial",
  h_priestess: "celestial",
  h_mirelle: "celestial",
  h_kael: "thunder",
  h_raijin: "thunder",
  h_tempestrix: "thunder",
  h_calix: "cyber",
  h_ghostcode: "cyber",
  h_spectra: "cyber",
  h_dreadnought_kira: "cyber",
  h_vesper: "nature",
  h_lyrra: "nature",
  h_morbus: "nature",
  h_pestis: "nature",
  h_nemesis_plague: "nature",
  h_rotweaver: "nature",
  h_leviathan_rex: "glacial",
  h_coralwarden: "glacial",
  h_tideblade: "glacial",
  h_tideguard: "glacial",
  h_deepstrike: "glacial",
  h_abyssalwitch: "void",
  h_morwen: "void",
  h_zara: "void",
  h_zerathus: "void",
  h_morgath: "void",
  h_wraithblade: "void",
  h_lynx: "void",
  h_ghostcaptain: "void",
}

export function resolveUltFreezeStyle(theme?: UltCutsceneKind, heroUltId?: string): UltFreezeStyle {
  if (heroUltId) {
    const profile = HERO_ULT_CUTSCENES[heroUltId]
    if (profile?.freezeStyle) return profile.freezeStyle
    if (HERO_FREEZE_STYLE_OVERRIDES[heroUltId]) return HERO_FREEZE_STYLE_OVERRIDES[heroUltId]
  }
  switch (theme) {
    case "glacial_prison":
    case "leviathan_tsunami":
      return "glacial"
    case "void_eclipse":
    case "abyssal_scythe":
    case "time_singularity":
      return "void"
    case "orbital_railgun":
      return "cyber"
    case "starfall_constellation":
    case "divine_ascension":
    case "cosmic_shatter":
      return "celestial"
    case "world_tree_bloom":
    case "plague_apocalypse":
      return "nature"
    case "thunder_oath":
      return "thunder"
    case "dragon_ascension":
    case "naval_broadside":
      return "solar"
    case "crimson_frenzy":
    case "infinite_blade":
    default:
      return "crimson"
  }
}
