import type { Passive, Skill } from "@/lib/game/types"

// ============================================================
// Skill database — referenced by heroes via id.
// effects[] applied in order. Damage uses caster.stats[stat] * scale.
// ============================================================

export const SKILLS: Record<string, Skill> = {
  // ---------- Generic Physical ----------
  slash: {
    id: "slash",
    name: "Chém Dũng Mãnh",
    description: "Chém đối thủ gây 130% sát thương vật lý.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 4.55, stat: "atk", type: "physical" } }],
    tier: 1,
  },
  doubleStrike: {
    id: "doubleStrike",
    name: "Song Đả",
    description: "Hai đòn liên tiếp, mỗi đòn 80% sát thương vật lý.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 2.8, stat: "atk", type: "physical", hits: 2 } }],
    tier: 1,
  },
  whirlwind: {
    id: "whirlwind",
    name: "Lốc Xoáy Thép",
    description: "Quét tất cả kẻ địch với 120% ATK và tạo khiên 15% HP bản thân trong 2 lượt.",
    cooldown: 4,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 4.2, stat: "atk", type: "physical" } },
      { status: { kind: "shield", value: 0.15, turns: 2, name: "Khiên Gió", target: "self" } },
    ],
    tier: 2,
  },
  executioner: {
    id: "executioner",
    name: "Đoạn Hồn Trảm",
    description: "Đòn xử trảm 220% ATK, +50% với địch dưới 40% HP.",
    cooldown: 5,
    targeting: "enemy",
    effects: [{ damage: { scale: 7.7, stat: "atk", type: "physical" } }],
    tier: 3,
    evolvesTo: "executioner_evo",
  },
  bleedSlash: {
    id: "bleedSlash",
    name: "Vết Cắt Tử Thần",
    description: "100% ATK + bleed 30% ATK/turn trong 3 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 3.5, stat: "atk", type: "physical" } },
      { status: { kind: "bleed", value: 60, turns: 3, name: "Chảy Máu" } },
    ],
    tier: 2,
    evolvesTo: "bleedSlash_evo",
  },

  // ---------- Assassin ----------
  shadowStrike: {
    id: "shadowStrike",
    name: "Ám Sát",
    description: "150% ATK, +30% chí mạng cho đòn này.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 5.25, stat: "atk", type: "physical" } }],
    tier: 1,
  },
  bladeDance: {
    id: "bladeDance",
    name: "Vũ Điệu Lưỡi Kiếm",
    description: "3 đòn mỗi đòn 70% ATK.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 2.45, stat: "atk", type: "physical", hits: 3 } }],
    tier: 2,
    evolvesTo: "bladeDance_evo",
  },
  deathMark: {
    id: "deathMark",
    name: "✦ Tử Ấn Đoạn Mệnh",
    description: "Tối thượng — Đánh dấu giảm 35% DEF/RES (2 lượt) và nổ sát thương kết liễu 180% ATK (+tối đa 80% theo HP đã mất của địch).",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 6.3, stat: "atk", type: "physical" } },
      { status: { kind: "defDown", value: 35, turns: 2, name: "Dấu Tử Thần" } },
      { status: { kind: "resDown", value: 35, turns: 2, name: "Dấu Tử Thần" } },
    ],
    tier: 3,
    evolvesTo: "deathMark_evo",
  },
  finalEclipse: {
    id: "finalEclipse",
    name: "Nguyệt Thực Cuối Cùng",
    description: "260% ATK, không né được. Hồi 100% sát thương gây ra cho bản thân.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 9.1, stat: "atk", type: "physical" } },
      { heal: { scale: 2.89, stat: "atk" } },
    ],
    tier: 3,
  },

  // ---------- Mage ----------
  fireball: {
    id: "fireball",
    name: "Cầu Lửa",
    description: "140% MAG + áp burn 20% MAG/turn (2 lượt).",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 4.9, stat: "mag", type: "magic" } },
      { status: { kind: "burn", value: 70, turns: 2, name: "Bỏng" } },
    ],
    tier: 1,
  },
  arcaneBolt: {
    id: "arcaneBolt",
    name: "Tinh Thuật Đạn",
    description: "120% MAG cho 1 mục tiêu.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 4.2, stat: "mag", type: "magic" } }],
    tier: 1,
  },
  iceLance: {
    id: "iceLance",
    name: "Băng Phong Thương",
    description: "130% MAG + giảm SPD 30% trong 2 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 4.55, stat: "mag", type: "magic" } },
      { status: { kind: "spdDown", value: 30, turns: 2, name: "Đóng Băng" } },
    ],
    tier: 2,
  },
  meteor: {
    id: "meteor",
    name: "✦ Thiên Thạch",
    description: "Tối thượng — 150% MAG lên toàn bộ kẻ địch + áp Bỏng nhẹ (2 lượt).",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.25, stat: "mag", type: "magic" } },
      { status: { kind: "burn", value: 45, turns: 2, name: "Bỏng Thiên Thạch" } },
    ],
    tier: 3,
  },
  arcaneNova: {
    id: "arcaneNova",
    name: "Tinh Tú Bùng Nổ",
    description: "240% MAG cho 1 mục tiêu, không thể chặn.",
    cooldown: 5,
    targeting: "enemy",
    effects: [{ damage: { scale: 8.4, stat: "mag", type: "magic" } }],
    tier: 3,
  },
  chainLightning: {
    id: "chainLightning",
    name: "Sấm Liên Hoàn",
    description: "100% MAG mỗi địch (toàn bộ).",
    cooldown: 4,
    targeting: "all-enemies",
    effects: [{ damage: { scale: 3.5, stat: "mag", type: "magic" } }],
    tier: 2,
  },

  // ---------- Marksman ----------
  pierceShot: {
    id: "pierceShot",
    name: "Phá Giáp Tiễn",
    description: "120% ATK sát thương chuẩn (xuyên DEF).",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 2.5, stat: "atk", type: "true" } }],
    tier: 1,
  },
  rapidFire: {
    id: "rapidFire",
    name: "Bắn Nhanh",
    description: "4 đòn mỗi đòn 55% ATK.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 1.93, stat: "atk", type: "physical", hits: 4 } }],
    tier: 2,
    evolvesTo: "rapidFire_evo",
  },
  volley: {
    id: "volley",
    name: "Mưa Tên",
    description: "120% ATK lên toàn bộ địch.",
    cooldown: 4,
    targeting: "all-enemies",
    ultimate: true,
    effects: [{ damage: { scale: 4.2, stat: "atk", type: "physical" } }],
    tier: 2,
  },
  trueShot: {
    id: "trueShot",
    name: "Tiễn Chính Tâm",
    description: "220% ATK chuẩn, không thể né.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [{ damage: { scale: 5.1, stat: "atk", type: "true" } }],
    tier: 3,
  },

  // ---------- Tank ----------
  shieldBash: {
    id: "shieldBash",
    name: "Khiên Đả",
    description: "100% ATK + làm choáng 1 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 3.5, stat: "atk", type: "physical" } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Choáng" } },
    ],
    tier: 1,
  },
  ironBulwark: {
    id: "ironBulwark",
    name: "Thành Thép",
    description: "Gây 100% DEF vật lý lên 1 địch + Khiên 30% HP, +50% DEF & phản 25% sát thương trong 3 lượt.",
    cooldown: 5,
    targeting: "self",
    effects: [
      { status: { kind: "shield", value: 0.3, turns: 3, name: "Khiên Thép" } },
      { status: { kind: "defUp", value: 50, turns: 3, name: "Cường Phòng" } },
    ],
    tier: 2,
  },
  taunt: {
    id: "taunt",
    name: "Thách Đấu",
    description: "Tạo khiên 20% HP, giảm 20% sát thương nhận, +80% DEF & buộc địch tấn công mình (2 lượt).",
    cooldown: 5,
    targeting: "self",
    ultimate: true,
    effects: [
      { status: { kind: "shield", value: 0.2, turns: 2, name: "Khiên Thách Đấu" } },
      { status: { kind: "defUp", value: 80, turns: 2, name: "Khiêu Khích" } },
      { status: { kind: "taunt" as const, value: 1, turns: 2, name: "Khiêu Khích" } },
    ],
    tier: 2,
  },
  earthquake: {
    id: "earthquake",
    name: "Địa Chấn",
    description: "150% ATK toàn bộ + làm chậm SPD 25% (2 lượt).",
    cooldown: 6,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 5.25, stat: "atk", type: "physical" } },
      { status: { kind: "spdDown", value: 25, turns: 2, name: "Choáng Đất" } },
    ],
    tier: 3,
  },

  // ---------- Support ----------
  heal: {
    id: "heal",
    name: "Hồi Phục",
    description: "Hồi 160% MAG HP cho 1 đồng minh.",
    cooldown: 4,
    targeting: "ally",
    effects: [{ heal: { scale: 2.49, stat: "mag" } }],
    tier: 1,
  },
  groupHeal: {
    id: "groupHeal",
    name: "✦ Ân Sủng Toàn Đội",
    description: "Tối thượng — Hồi 110% MAG HP cho tất cả đồng minh và giải 1 hiệu ứng xấu.",
    cooldown: 6,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { heal: { scale: 1.75, stat: "mag" } },
      { cleanse: true },
    ],
    tier: 3,
    evolvesTo: "groupHeal_evo",
  },
  blessing: {
    id: "blessing",
    name: "Ban Phước",
    description: "Toàn đội +25% ATK & +15% MAG trong 3 lượt.",
    cooldown: 5,
    targeting: "all-allies",
    effects: [{ status: { kind: "atkUp", value: 25, turns: 3, name: "Ban Phước" } }],
    tier: 2,
  },
  cleanse: {
    id: "cleanse",
    name: "Thanh Tẩy",
    description: "Hồi 100% MAG + xoá hiệu ứng xấu.",
    cooldown: 4,
    targeting: "ally",
    effects: [
      { heal: { scale: 1.56, stat: "mag" } },
      { cleanse: true },
    ],
    tier: 2,
  },

  // ---------- Signature / Legendary+ ----------
  dragonRoar: {
    id: "dragonRoar",
    name: "Rống Của Long Tổ",
    description: "Toàn đội +40% ATK & 30% HP, địch -25% DEF (3 lượt).",
    cooldown: 6,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { status: { kind: "atkUp", value: 40, turns: 3, name: "Long Uy" } },
      { status: { kind: "regen", value: 0.1, turns: 3, name: "Long Khí" } },
      { status: { kind: "defDown", value: 25, turns: 3, name: "Long Uy — Yếu Giáp", target: "all-enemies" as const } },
    ],
    tier: 3,
  },
  dragonBreath: {
    id: "dragonBreath",
    name: "Long Diệm Phun Trào",
    description: "200% MAG toàn bộ địch + burn 30% MAG/turn (3 lượt).",
    cooldown: 6,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 7.0, stat: "mag", type: "magic" } },
      { status: { kind: "burn", value: 85, turns: 3, name: "Long Diệm" } },
    ],
    tier: 3,
    evolvesTo: "dragonBreath_evo",
  },
  voidRift: {
    id: "voidRift",
    name: "Khe Hư Vô",
    description: "210% MAG sát thương chuẩn, giảm 1 CD toàn đội.",
    cooldown: 6,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 5.25, stat: "mag", type: "true" } },
      { cooldownReductionAll: 1 },
    ],
    tier: 3,
  },
  judgment: {
    id: "judgment",
    name: "Phán Quyết",
    description: "300% MAG sát thương chuẩn lên 1 mục tiêu.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [{ damage: { scale: 7.5, stat: "mag", type: "true" } }],
    tier: 3,
  },
  resurrection: {
    id: "resurrection",
    name: "Phục Sinh",
    description: "Hồi 100% HP cho đồng minh và miễn nhiễm 1 lượt.",
    cooldown: 7,
    targeting: "ally",
    ultimate: true,
    effects: [
      { heal: { scale: 3.33, stat: "mag" } },
      { status: { kind: "shield", value: 0.4, turns: 2, name: "Linh Quang" } },
    ],
    tier: 3,
  },
  cyberRailgun: {
    id: "cyberRailgun",
    name: "Pháo Ray Xuyên Giáp",
    description: "270% ATK chuẩn, +50% sát thương với địch còn full HP.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [{ damage: { scale: 6.75, stat: "atk", type: "true" } }],
    tier: 3,
  },
  cyberOverdrive: {
    id: "cyberOverdrive",
    name: "Quá Tải Hệ Thống",
    description: "Bản thân +60% SPD và +30% ATK trong 3 lượt.",
    cooldown: 5,
    targeting: "self",
    effects: [
      { status: { kind: "spdUp", value: 60, turns: 3, name: "Tăng Tốc" } },
      { status: { kind: "atkUp", value: 30, turns: 3, name: "Quá Tải" } },
    ],
    tier: 2,
  },
  poisonDart: {
    id: "poisonDart",
    name: "Phi Tiêu Độc",
    description: "90% ATK + poison 25% ATK/turn (3 lượt).",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 3.15, stat: "atk", type: "physical" } },
      { status: { kind: "poison", value: 42, turns: 3, name: "Trúng Độc" } },
    ],
    tier: 2,
  },
  soulDrain: {
    id: "soulDrain",
    name: "Hút Hồn",
    description: "145% MAG, hút 60% sát thương gây ra thành HP.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 5.05, stat: "mag", type: "magic" } }],
    tier: 2,
    evolvesTo: "soulDrain_evo",
  },
  iceAge: {
    id: "iceAge",
    name: "Kỷ Băng Hà",
    description: "190% MAG toàn đội địch + đóng băng (stun) 1 lượt.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 6.65, stat: "mag", type: "magic" } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Đóng Băng" } },
    ],
    tier: 3,
  },
  feralLeap: {
    id: "feralLeap",
    name: "Lao Hoang Dã",
    description: "160% ATK + bản thân +30% Crit (2 lượt).",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 5.6, stat: "atk", type: "physical" } },
    ],
    tier: 2,
  },
  outlawAmbush: {
    id: "outlawAmbush",
    name: "Phục Kích Băng Đảng",
    description: "200% ATK lên địch yếu nhất, không tốn lượt nếu giết được.",
    cooldown: 5,
    targeting: "enemy",
    effects: [{ damage: { scale: 7.0, stat: "atk", type: "physical" } }],
    tier: 3,
  },
  starfall: {
    id: "starfall",
    name: "Sao Băng Giáng",
    description: "320% MAG lên 1 địch, có 50% gây stun 1 lượt.",
    cooldown: 7,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 11.2, stat: "mag", type: "magic" } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Choáng Sao" } },
    ],
    tier: 3,
    evolvesTo: "starfall_evo",
  },

  // ============================================================
  // Evolved Skills (unlocked when base skill reaches lv 5)
  // ============================================================
  slash_evo: {
    id: "slash_evo",
    name: "⚡ Chém Thần Vũ",
    description: "Tiến hóa từ Chém Dũng Mãnh — 200% ATK + bleed 25%/turn 2 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 7.0, stat: "atk", type: "physical" } },
      { status: { kind: "bleed", value: 50, turns: 2, name: "Chém Thần" } },
    ],
    tier: 1,
    special: true,
  },
  fireball_evo: {
    id: "fireball_evo",
    name: "⚡ Địa Ngục Hỏa",
    description: "Tiến hóa từ Cầu Lửa — 180% MAG đơn mục tiêu + cháy lan 50% sang các địch khác + Bỏng 2 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 6.3, stat: "mag", type: "magic" } },
      { status: { kind: "burn", value: 75, turns: 2, name: "Địa Ngục Lửa" } },
    ],
    tier: 1,
    special: true,
  },
  shadowStrike_evo: {
    id: "shadowStrike_evo",
    name: "⚡ Tử Thần Ám Sát",
    description: "Tiến hóa từ Ám Sát — 190% ATK (+30% Crit) + áp Dấu Tử (-35% DEF, 2 lượt).",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 6.65, stat: "atk", type: "physical" } },
      { status: { kind: "defDown", value: 35, turns: 2, name: "Dấu Tử Thần" } },
    ],
    tier: 1,
    special: true,
  },
  heal_evo: {
    id: "heal_evo",
    name: "⚡ Phục Hồi Thiêng Liêng",
    description: "Tiến hóa từ Hồi Phục — Hồi 160% MAG + regen 8% HP/turn 3 lượt.",
    cooldown: 4,
    targeting: "ally",
    effects: [
      { heal: { scale: 3.56, stat: "mag" } },
      { status: { kind: "regen", value: 0.08, turns: 3, name: "Phục Hồi Thiêng" } },
    ],
    tier: 1,
    special: true,
  },
  shieldBash_evo: {
    id: "shieldBash_evo",
    name: "⚡ Khiên Đả Hủy Diệt",
    description: "Tiến hóa từ Khiên Đả — 180% ATK + stun 2 lượt + DEF Up 60%.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 6.3, stat: "atk", type: "physical" } },
      { status: { kind: "stun", value: 1, turns: 2, name: "Choáng Nặng" } },
      { status: { kind: "defUp", value: 60, turns: 2, name: "Thép Phòng", target: "self" } },
    ],
    tier: 1,
    special: true,
  },
  pierceShot_evo: {
    id: "pierceShot_evo",
    name: "⚡ Tên Xuyên Thần",
    description: "Tiến hóa từ Phá Giáp Tiễn — 180% ATK sát thương chuẩn đơn mục tiêu.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 4.1, stat: "atk", type: "true" } },
    ],
    tier: 1,
    special: true,
  },
  starfall_evo: {
    id: "starfall_evo",
    name: "⚡ Thiên Hà Sụp Đổ",
    description: "Tiến hóa từ Sao Băng Giáng — 500% MAG lên 1 địch, stun 2 lượt.",
    cooldown: 7,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 17.5, stat: "mag", type: "magic" } },
      { status: { kind: "stun", value: 1, turns: 2, name: "Choáng Thiên Hà" } },
    ],
    tier: 3,
    special: true,
  },

  // ============================================================
  // Special Skills (bonus for specific heroes or items)
  // ============================================================
  voidPulse: {
    id: "voidPulse",
    name: "✦ Xung Hư Không",
    description: "Kỹ năng đặc biệt — 180% MAG chuẩn toàn địch + giảm 1 CD toàn đội.",
    cooldown: 5,
    ultimate: true,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 4.5, stat: "mag", type: "true" } },
      { cooldownReductionAll: 1 },
    ],
    tier: 3,
    special: true,
  },
  soulRend: {
    id: "soulRend",
    name: "✦ Xé Linh Hồn",
    description: "Kỹ năng đặc biệt — 250% ATK + hồi máu 80% sát thương gây ra cho bản thân.",
    cooldown: 5,
    targeting: "enemy",
    effects: [
      { damage: { scale: 8.75, stat: "atk", type: "physical" } },
      { heal: { scale: 3.11, stat: "atk" } },
    ],
    ultimate: true,
    tier: 3,
    special: true,
  },
  divineWrath: {
    id: "divineWrath",
    name: "✦ Thịnh Nộ Thần Linh",
    description: "Kỹ năng đặc biệt — 200% MAG toàn đội địch + ban phước +50% ATK toàn đội 3 lượt.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.0, stat: "mag", type: "true" } },
      { status: { kind: "atkUp", value: 50, turns: 3, name: "Thịnh Nộ", target: "self" } },
    ],
    tier: 3,
    special: true,
  },
  bloodFrenzy: {
    id: "bloodFrenzy",
    name: "✦ Điên Cuồng Huyết",
    description: "Kỹ năng đặc biệt — Bản thân +80% ATK, +50% SPD, hồi 8% HP/lượt trong 3 lượt.",
    cooldown: 6,
    targeting: "self",
    effects: [
      // FIX v44: +80% ATK → +50% (80 kết hợp blessing/synergy = +180% total ATK)
      { status: { kind: "atkUp", value: 50, turns: 3, name: "Huyết Cuồng" } },
      { status: { kind: "spdUp", value: 50, turns: 3, name: "Tốc Huyết" } },
      { status: { kind: "regen", value: 0.08, turns: 3, name: "Huyết Sinh" } },
    ],
    tier: 3,
    special: true,
  },

  // ── PHANTOM SKILLS ───────────────────────────────────────────
  phantomStep: {
    id: "phantomStep",
    name: "Bước Ma",
    description: "Thoát xác — bản thân +45% EVA trong 2 lượt rồi đánh 130% MAG phép.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 4.55, stat: "mag", type: "magic" } },
    ],
    tier: 2,
  },
  phantomEcho: {
    id: "phantomEcho",
    name: "Tiếng Vọng Huyễn Ảnh",
    description: "Phản chiếu tâm trí — 180% MAG vào 1 mục tiêu. Nếu mục tiêu đang buff, sát thương tăng 50%.",
    cooldown: 4,
    targeting: "enemy",
    effects: [{ damage: { scale: 6.3, stat: "mag", type: "magic" } }],
    tier: 2,
  },
  mirrorRealm: {
    id: "mirrorRealm",
    name: "✦ Lãnh Địa Gương Vỡ",
    description: "Tối thượng — tạo 3 phân thân ảo trong 2 lượt, mỗi phân thân đánh 80% MAG vào kẻ địch ngẫu nhiên mỗi lượt (tổng 6 đòn).",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 2.8, stat: "mag", type: "magic", hits: 3 } },
      { status: { kind: "defDown", value: 20, turns: 2, name: "Gương Vỡ" } },
    ],
    tier: 3,
    special: true,
  },
  stormEclipse: {
    id: "stormEclipse",
    name: "✦ Nhật Thực Bão Tố",
    description: "Huyễn Ma + Phong Bão hợp nhất — 300% ATK chân thực + áp Chảy Máu + giảm SPD 40% toàn địch 3 lượt.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 7.5, stat: "atk", type: "true" } },
      { status: { kind: "bleed", value: 72, turns: 3, name: "Bão Cắt" } },
      { status: { kind: "spdDown", value: 40, turns: 3, name: "Trói Bão" } },
    ],
    tier: 3,
    special: true,
  },

  // ── PLAGUE SKILLS ────────────────────────────────────────────
  plagueCloud: {
    id: "plagueCloud",
    name: "Mây Độc",
    description: "Bung mây dịch — 90% MAG + áp Độc 20% MAG/lượt (3 lượt) lên tất cả địch.",
    cooldown: 4,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 3.15, stat: "mag", type: "magic" } },
      { status: { kind: "poison", value: 36, turns: 3, name: "Dịch Độc" } },
    ],
    tier: 2,
  },
  plaguePulse: {
    id: "plaguePulse",
    name: "Xung Dịch Hạch",
    description: "Phát xung bệnh — 100% ATK + áp Độc lên tất cả địch trong tầm. Bản thân hồi 5% HP mỗi địch nhiễm độc.",
    cooldown: 4,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 3.5, stat: "atk", type: "physical" } },
      { status: { kind: "poison", value: 30, turns: 3, name: "Lây Lan" } },
    ],
    tier: 2,
  },
  plagueNova: {
    id: "plagueNova",
    name: "✦ Đại Bùng Phát Dịch",
    description: "Tối thượng — 150% MAG lên toàn địch + áp Độc 25% MAG/lượt (3 lượt). Địch đang có Độc nhận thêm 35% sát thương.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.25, stat: "mag", type: "magic" } },
      { status: { kind: "poison", value: 45, turns: 3, name: "Đại Dịch" } },
    ],
    tier: 3,
  },
  pestilenceField: {
    id: "pestilenceField",
    name: "✦ Cánh Đồng Bệnh Hoạn",
    description: "Tối thượng — 110% MAG chân thực + toàn đội địch nhiễm Độc + Bỏng đồng thời 3 lượt. Bản thân hồi 20% HP.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 2.5, stat: "mag", type: "true" } },
      { status: { kind: "poison", value: 44, turns: 3, name: "Dịch Cánh Đồng" } },
      { status: { kind: "burn", value: 55, turns: 3, name: "Lửa Dịch" } },
      { heal: { scale: 0.2, stat: "hp" } },
    ],
    tier: 3,
  },
  pandemicWave: {
    id: "pandemicWave",
    name: "✦ Sóng Đại Dịch",
    description: "Thiên khải — toàn đội địch: Độc + Bỏng + giảm ATK 30% (5 lượt). Đồng thời hồi đồng đội yếu nhất 40% HP.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { status: { kind: "poison", value: 58, turns: 5, name: "Đại Dịch Hoành Hành" } },
      { status: { kind: "burn", value: 50, turns: 5, name: "Bỏng Dịch" } },
      { status: { kind: "atkDown", value: 30, turns: 5, name: "Suy Kiệt" } },
    ],
    tier: 3,
    special: true,
  },

  // ── STORM SKILLS ─────────────────────────────────────────────
  galeShot: {
    id: "galeShot",
    name: "Đạn Gió Xoáy",
    description: "Bắn 2 phát có sức gió — 100% ATK/phát, mỗi phát giảm 15% SPD mục tiêu (2 lượt).",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 3.5, stat: "atk", type: "physical", hits: 2 } },
      { status: { kind: "spdDown", value: 15, turns: 2, name: "Gió Cắt" } },
    ],
    tier: 1,
  },
  galeSlash: {
    id: "galeSlash",
    name: "Chém Lốc Phong",
    description: "Xông vào như lốc xoáy — 170% ATK vật lý. Sau đòn này, SPD bản thân +30% trong 2 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 5.95, stat: "atk", type: "physical" } },
      { status: { kind: "spdUp", value: 30, turns: 2, name: "Phong Tốc", target: "self" } },
    ],
    tier: 2,
  },
  stormBarrage: {
    id: "stormBarrage",
    name: "Mưa Bão Đạn",
    description: "5 đạn bão tố — mỗi đạn 65% ATK ngẫu nhiên lên địch bất kỳ.",
    cooldown: 4,
    targeting: "all-enemies",
    effects: [{ damage: { scale: 2.27, stat: "atk", type: "physical", hits: 5 } }],
    tier: 2,
  },
  cycloneStrike: {
    id: "cycloneStrike",
    name: "Cú Đánh Lốc Xoáy",
    description: "Xuyên phòng — 220% ATK chân thực vào 1 mục tiêu. Toàn bộ kẻ địch bị giảm 25% SPD trong 2 lượt.",
    cooldown: 5,
    targeting: "enemy",
    effects: [
      { damage: { scale: 3.12, stat: "atk", type: "true" } },
      { status: { kind: "spdDown", value: 25, turns: 2, name: "Lốc Hút", target: "all-enemies" } },
    ],
    tier: 3,
  },
  thunderCyclone: {
    id: "thunderCyclone",
    name: "✦ Lốc Xoáy Thiên Lôi",
    description: "Tối thượng — 280% ATK vật lý lên 1 mục tiêu + 100% ATK cho tất cả kẻ địch xung quanh. Áp Stun 1 lượt.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 9.8, stat: "atk", type: "physical" } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Sét Đánh" } },
    ],
    tier: 3,
  },
  tempestBlast: {
    id: "tempestBlast",
    name: "✦ Bão Lửa Tận Thế",
    description: "Tối thượng — combo bão + sét: 200% ATK vào tất cả địch. Các đòn tiếp theo trong lượt này +50% ATK.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 7.0, stat: "atk", type: "physical" } },
      { status: { kind: "atkUp", value: 50, turns: 2, name: "Bão Khí", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  bladeDance_evo: {
    id: "bladeDance_evo",
    name: "⚡ Vũ Điệu Tử Thần",
    description: "Tiến hóa từ Vũ Điệu Lưỡi Đao — 4 đòn x55% ATK, gây chảy máu nhẹ 2 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 1.93, stat: "atk", type: "physical", hits: 4 } },
      { status: { kind: "bleed", value: 35, turns: 2, name: "Lưỡi Vũ Điệu" } },
    ],
    tier: 2,
    special: true,
  },
  dragonBreath_evo: {
    id: "dragonBreath_evo",
    name: "⚡ Thần Long Hỏa Ngục",
    description: "Tiến hóa từ Rồng Phun Lửa — 320% MAG toàn địch + burn 50% MAG/lượt 3 lượt.",
    cooldown: 5,
    targeting: "all-enemies",
    effects: [
      { damage: { scale: 11.2, stat: "mag", type: "magic" } },
      { status: { kind: "burn", value: 120, turns: 3, name: "Rồng Thiêu" } },
    ],
    tier: 2,
    special: true,
  },
  groupHeal_evo: {
    id: "groupHeal_evo",
    name: "⚡ Ánh Sáng Hồi Sinh",
    description: "Tiến hóa từ Ân Sủng Toàn Đội — Hồi 90% MAG HP toàn đội + regen 5% HP/lượt 3 lượt.",
    cooldown: 5,
    targeting: "all-allies",
    effects: [
      { heal: { scale: 2.8, stat: "mag" } },
      { status: { kind: "regen", value: 0.05, turns: 3, name: "Thánh Ân" } },
    ],
    tier: 2,
    special: true,
  },
  executioner_evo: {
    id: "executioner_evo",
    name: "⚡ Lưỡi Kiếm Phán Xét",
    description: "Tiến hóa từ Pháp Trường — 300% ATK, nếu địch HP < 30% thì instant kill.",
    cooldown: 5,
    targeting: "enemy",
    effects: [
      { damage: { scale: 10.5, stat: "atk", type: "physical" } },
    ],
    tier: 2,
    special: true,
  },
  deathMark_evo: {
    id: "deathMark_evo",
    name: "⚡ Hắc Ấn Tử Vong",
    description: "Tối thượng — Giảm 45% DEF/RES 3 lượt, đồng đội gây thêm 20% sát thương và nổ 195% ATK kết liễu.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 6.8, stat: "atk", type: "physical" } },
      { status: { kind: "defDown", value: 45, turns: 3, name: "Hắc Ấn" } },
      { status: { kind: "resDown", value: 45, turns: 3, name: "Hắc Ấn" } },
    ],
    tier: 3,
    special: true,
  },
  rapidFire_evo: {
    id: "rapidFire_evo",
    name: "⚡ Bão Đạn Thần Tốc",
    description: "Tiến hóa từ Xạ Kích Liên Hoàn — 5 đòn x50% ATK đơn mục tiêu.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 1.75, stat: "atk", type: "physical", hits: 5 } },
    ],
    tier: 2,
    special: true,
  },
  bleedSlash_evo: {
    id: "bleedSlash_evo",
    name: "⚡ Lưỡi Đao Máu Đỏ",
    description: "Tiến hóa từ Chém Gây Chảy Máu — 170% ATK + Chảy Máu 55/lượt (3 lượt).",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 5.95, stat: "atk", type: "physical" } },
      { status: { kind: "bleed", value: 55, turns: 3, name: "Máu Không Cầm" } },
    ],
    tier: 2,
    special: true,
  },
  soulDrain_evo: {
    id: "soulDrain_evo",
    name: "⚡ Hút Hồn Tuyệt Đối",
    description: "Tiến hóa từ Hút Hồn — 160% MAG + hút 60% sát thương gây ra + Câm lặng 1 lượt.",
    cooldown: 4,
    targeting: "enemy",
    effects: [
      { damage: { scale: 5.6, stat: "mag", type: "magic" } },
      { status: { kind: "silence", value: 1, turns: 1, name: "Im Lặng" } },
    ],
    tier: 2,
    special: true,
  },

  // ============================================================
  // SIGNATURE SKILLS — Epic+ Unique (1 per hero, thematic, MOBA-inspired)
  // ============================================================

  // ── KAEL Thiên Lôi ─────────────────────────────────────────
  thunderOath: {
    id: "thunderOath",
    name: "⚡ Thề Ước Thiên Lôi",
    description: "Kael thề với bầu trời — bản thân miễn chịu sát thương 1 lượt, sau đó phóng điện 240% ATK+MAG vào 1 địch, lan sang tất cả địch 80% sát thương. Stun 1 lượt.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 8.4, stat: "atk", type: "magic" } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Sét Thề" } },
      { status: { kind: "defUp", value: 50, turns: 1, name: "Miễn Sát Thương", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── NYX Vũ Bóng ────────────────────────────────────────────
  voidEclipse: {
    id: "voidEclipse",
    name: "✦ Nhật Thực Hư Vô",
    description: "Nyx hòa vào bóng tối — tàng hình 1 lượt, rồi xuất hiện tấn công mục tiêu có HP thấp nhất 320% ATK, hút sống 120% sát thương gây ra, áp Dấu Tử 2 lượt.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 11.2, stat: "atk", type: "physical" } },
      { heal: { scale: 3.56, stat: "atk" } },
      { status: { kind: "defDown", value: 50, turns: 2, name: "Dấu Hư Vô" } },
    ],
    tier: 3,
    special: true,
  },

  // ── OZRIC Mắt Bão ──────────────────────────────────────────
  glacialPrison: {
    id: "glacialPrison",
    name: "✦ Ngục Băng Hà",
    description: "Ozric triệu hồi cột băng giam cầm — đóng băng 1 địch (stun 2 lượt), sau đó nổ tung gây 300% MAG lên toàn địch. Địch bị đóng băng nhận thêm 80% sát thương.",
    cooldown: 7,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 10.5, stat: "mag", type: "magic" } },
      { status: { kind: "stun", value: 1, turns: 2, name: "Ngục Băng" } },
    ],
    tier: 3,
    special: true,
  },

  // ── VEX Cánh Sắt ───────────────────────────────────────────
  droneSalvo: {
    id: "droneSalvo",
    name: "✦ Bầy Drone Tử Thần",
    description: "Vex triển khai 6 drone tự động — tấn công ngẫu nhiên 6 lần (50% ATK/lần), mỗi đòn có 40% áp Stun 1 lượt. Sau khi tất cả drone khai hỏa, bản thân tích năng lượng +20.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 1.05, stat: "atk", type: "true", hits: 6 } },
      { status: { kind: "spdDown", value: 20, turns: 2, name: "Nhiễu Loạn Điện Tử" } },
    ],
    tier: 3,
    special: true,
  },

  // ── MORGATH Vĩnh Cửu ───────────────────────────────────────
  tombCurse: {
    id: "tombCurse",
    name: "✦ Lời Nguyền Lăng Mộ",
    description: "Morgath cắm cờ nguyền — giảm ATK và SPD tất cả địch 40% trong 3 lượt, đồng thời tạo khiên 50% HP cho bản thân. Địch tấn công Morgath khi có khiên bị phản Độc.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { status: { kind: "atkDown", value: 40, turns: 3, name: "Lời Nguyền Cổ" } },
      { status: { kind: "spdDown", value: 40, turns: 3, name: "Trói Buộc" } },
      { status: { kind: "shield", value: 0.5, turns: 3, name: "Khiên Lăng Mộ", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── SERAPHINE Bình Minh ────────────────────────────────────
  divineAscension: {
    id: "divineAscension",
    name: "✦ Thăng Thiên Thần Thánh",
    description: "Seraphine triệu hồi ánh sáng trừng phạt — hồi 200% MAG HP toàn đội, tạo khiên 25% HP cho tất cả, đồng thời giáng 160% MAG lên 1 địch mạnh nhất. Tất cả hồi sống 1 lần trong 3 lượt.",
    cooldown: 7,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { heal: { scale: 3.11, stat: "mag" } },
      { status: { kind: "shield", value: 0.25, turns: 2, name: "Ánh Bình Minh" } },
      { status: { kind: "regen", value: 0.08, turns: 3, name: "Ân Sủng Thần" } },
    ],
    tier: 3,
    special: true,
  },

  // ── DRAKTHAR Long Nhãn ─────────────────────────────────────
  ancestralRage: {
    id: "ancestralRage",
    name: "✦ Thịnh Nộ Tổ Long",
    description: "Drakthar giải phóng hình dạng rồng trong 3 lượt — ATK và MAG +60%, miễn né, mỗi đòn đánh thường trong trạng thái này gây thêm 80% MAG lửa rồng. Kết thúc: vảy rồng nổ tung 150% ATK toàn địch.",
    cooldown: 7,
    targeting: "self",
    ultimate: true,
    effects: [
      { status: { kind: "atkUp", value: 60, turns: 3, name: "Hình Long" } },
      { status: { kind: "regen", value: 0.1, turns: 3, name: "Vảy Tái Sinh" } },
    ],
    tier: 3,
    special: true,
  },

  // ── VELKA Tử Thi Vũ ────────────────────────────────────────
  undyingDance: {
    id: "undyingDance",
    name: "✦ Vũ Điệu Bất Tử",
    description: "Velka nhảy múa giữa cái chết — triệu hồi 3 bóng ma (mỗi bóng hút hồn 80% MAG vào địch ngẫu nhiên, 3 lượt). Mỗi địch chết trong thời gian này hồi Velka 15% HP và tăng MAG +10% (tối đa 3 lần).",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 2.8, stat: "mag", type: "magic", hits: 3 } },
      { status: { kind: "poison", value: 50, turns: 3, name: "Hồn Ma Độc" } },
    ],
    tier: 3,
    special: true,
  },

  // ── SILVANIR Cung Sao ──────────────────────────────────────
  constellationArrow: {
    id: "constellationArrow",
    name: "✦ Tiễn Thiên Hà",
    description: "Silvanir bắn mũi tên ánh sao — xuyên qua toàn bộ hàng địch (280% ATK chuẩn), mỗi địch trúng bị đánh dấu 'Sao Tắt': lần bị tấn công tiếp theo nhận thêm 60% sát thương trong 2 lượt.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.75, stat: "atk", type: "true" } },
      { status: { kind: "defDown", value: 60, turns: 2, name: "Sao Tắt" } },
    ],
    tier: 3,
    special: true,
  },

  // ── KAZUMI Lưỡi Mưa ────────────────────────────────────────
  rainDeath: {
    id: "rainDeath",
    name: "✦ Vũ Kiếm Đoạt Mệnh",
    description: "Kazumi nhân bản 5 lần trong chớp mắt — mỗi phân thân chọn 1 mục tiêu ngẫu nhiên đánh 90% ATK (5 đòn độc lập, mỗi đòn tính crit riêng). Toàn bộ đòn trong kỹ năng này +20% crit chance.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 3.15, stat: "atk", type: "physical", hits: 5 } },
      { status: { kind: "bleed", value: 45, turns: 3, name: "Mưa Kiếm" } },
    ],
    tier: 3,
    special: true,
  },

  // ── ZERATHUS Hủy Thế ───────────────────────────────────────
  oblivionPulse: {
    id: "oblivionPulse",
    name: "✦ Xung Hư Diệt",
    description: "Zerathus xóa bỏ sự tồn tại — toàn địch nhận 350% MAG sát thương chuẩn, xóa mọi buff đang có. Với mỗi buff bị xóa, Zerathus hồi 1 CD ngẫu nhiên. Mục tiêu bị xóa nhiều buff nhất bị Silence 2 lượt.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.75, stat: "mag", type: "true" } },
      { cooldownReductionAll: 1 },
      { status: { kind: "spdDown", value: 30, turns: 2, name: "Hư Vô Hóa" } },
    ],
    tier: 3,
    special: true,
  },

  // ── ORIN Lưỡi Vô Cực ──────────────────────────────────────
  infiniteBlade: {
    id: "infiniteBlade",
    name: "✦ Lưỡi Kiếm Vô Hạn",
    description: "Orin chém theo đường vô hạn — đánh 3 đòn vào 3 địch khác nhau (200% ATK/đòn). Sau kỹ năng, với mỗi kẻ địch bị hạ trong trận đấu này, ATK Orin tăng 5% (tối đa 30%). Không thể bị chặn hay né.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 4.25, stat: "atk", type: "true", hits: 3 } },
      { status: { kind: "atkUp", value: 20, turns: 99, name: "Vô Hạn Sát Ý", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── XARA Bóng Quỷ ──────────────────────────────────────────
  demonFlicker: {
    id: "demonFlicker",
    name: "✦ Nhấp Nháy Quỷ Sứ",
    description: "Xara dịch chuyển tức thời 4 lần — mỗi lần teleport đến địch ngẫu nhiên và chém 110% ATK (4 đòn, tính crit độc lập). Sau combo, mỗi đòn chí mạng trong kỹ năng này trả lại 5 năng lượng.",
    cooldown: 5,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 3.85, stat: "atk", type: "physical", hits: 4 } },
      { status: { kind: "atkUp", value: 40, turns: 2, name: "Quỷ Khát", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── TIANLONG Vạn Cổ ────────────────────────────────────────
  primordalCoil: {
    id: "primordalCoil",
    name: "✦ Cuộn Mình Thái Sơ",
    description: "Tianlong cuộn mình bảo vệ đội — tạo khiên 40% HP cho tất cả đồng minh trong 3 lượt, đồng thời giải phóng hơi thở rồng cổ đại 220% ATK+MAG lên toàn địch. Địch tấn công ai có khiên này nhận 50% sát thương phản đòn.",
    cooldown: 7,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { status: { kind: "shield", value: 0.4, turns: 3, name: "Giáp Long" } },
      { damage: { scale: 7.7, stat: "atk", type: "magic" } },
    ],
    tier: 3,
    special: true,
  },

  // ── RIVEN Tỷ Hạt ───────────────────────────────────────────
  singularityCollapse: {
    id: "singularityCollapse",
    name: "✦ Sụp Đổ Kỳ Dị",
    description: "Riven tạo điểm kỳ dị — hút tất cả địch vào trung tâm rồi nổ tung: 280% MAG sát thương chuẩn toàn địch, giảm toàn bộ CD hiện tại của đồng đội thêm 2. Địch bị hút sẽ bị Stun 1 lượt.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.75, stat: "mag", type: "true" } },
      { cooldownReductionAll: 2 },
      { status: { kind: "stun", value: 1, turns: 1, name: "Hút Hấp Dẫn" } },
    ],
    tier: 3,
    special: true,
  },

  // ── AURION Bình Minh Vô Tận ────────────────────────────────
  dawnRebirth: {
    id: "dawnRebirth",
    name: "✦ Bình Minh Tái Tạo",
    description: "Aurion thắp lại mặt trời — hồi sống TOÀN BỘ đồng minh đã chết (với 50% HP), hồi 150% MAG HP cho đồng minh còn sống, tạo khiên 30% HP toàn đội trong 2 lượt. Chỉ hoạt động 1 lần/trận.",
    cooldown: 8,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { heal: { scale: 2.33, stat: "mag" } },
      { status: { kind: "shield", value: 0.3, turns: 2, name: "Ánh Bình Minh" } },
      { status: { kind: "regen", value: 0.1, turns: 3, name: "Tái Sinh Quang" } },
    ],
    tier: 3,
    special: true,
  },

  // ── MORWEN Vực Tối ─────────────────────────────────────────
  abyssalHarvest: {
    id: "abyssalHarvest",
    name: "✦ Thu Hoạch Vực Sâu",
    description: "Morwen gặt linh hồn — đánh địch có HP thấp nhất 400% ATK (không thể né), nếu giết được ngay lập tức tấn công tiếp địch thứ hai với 300% ATK. Mỗi lần giết nạp đầy 30 năng lượng và tăng Lifesteal +15% trong 2 lượt.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 14.0, stat: "atk", type: "physical" } },
      { heal: { scale: 3.33, stat: "atk" } },
      { status: { kind: "atkUp", value: 30, turns: 2, name: "Thu Hoạch", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── AETHERION Vô Hạn ───────────────────────────────────────
  cosmicShatter: {
    id: "cosmicShatter",
    name: "✦ Vỡ Vụn Vũ Trụ",
    description: "Aetherion đập vũ trụ vỡ tan — 350% ATK+MAG lên toàn địch (loại true), xóa toàn bộ khiên của địch, giảm DEF+RES toàn địch 30% trong 3 lượt. Bản thân hồi 30% HP tối đa.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 5.75, stat: "atk", type: "true" } },
      { status: { kind: "defDown", value: 30, turns: 3, name: "Không Gian Vỡ" } },
      { heal: { scale: 0.105, stat: "hp" } },
    ],
    tier: 3,
    special: true,
  },

  // ── CALIX Mã Nguồn ─────────────────────────────────────────
  infiniteLoop: {
    id: "infiniteLoop",
    name: "✦ Vòng Lặp Vô Tận",
    description: "Calix tính toán đường đạn lý tưởng — bắn 1 viên đạn xuyên qua tất cả địch 3 lần liên tiếp (120% ATK chuẩn/lần xuyên qua). Mỗi lần vòng lặp hoàn thành, Calix có 50% hành động thêm 1 lượt.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 2.5, stat: "atk", type: "true", hits: 3 } },
      { status: { kind: "spdUp", value: 50, turns: 2, name: "Vòng Lặp", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── YGGDRA Cây Vũ Trụ ─────────────────────────────────────
  worldTreeBloom: {
    id: "worldTreeBloom",
    name: "✦ Khai Hoa Thế Giới",
    description: "Yggdra nở rộ sức sống — hồi 200% MAG HP toàn đội, tạo rừng cây bảo vệ: tất cả đồng minh có regen 12% HP/lượt và giảm 30% sát thương nhận trong 3 lượt. Địch cuối mỗi lượt trong vùng ảnh hưởng bị áp Poison.",
    cooldown: 7,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { heal: { scale: 3.11, stat: "mag" } },
      { status: { kind: "regen", value: 0.12, turns: 3, name: "Sức Sống Thế Giới" } },
      { status: { kind: "defUp", value: 30, turns: 3, name: "Giáp Cây" } },
    ],
    tier: 3,
    special: true,
  },

  // ── ZEPHYR Lưỡi Gió ────────────────────────────────────────
  hurricaneBarrage: {
    id: "hurricaneBarrage",
    name: "✦ Xạ Kích Cuồng Phong",
    description: "Zephyr bắn trong trạng thái bão — 8 phát đạn ngẫu nhiên (60% ATK/phát), mỗi phát có 50% giảm SPD mục tiêu 20% (2 lượt). SPD Zephyr tăng 5% cho mỗi phát trúng, tồn tại đến cuối trận.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 2.1, stat: "atk", type: "physical", hits: 8 } },
      { status: { kind: "spdDown", value: 20, turns: 2, name: "Gió Bẫy" } },
    ],
    tier: 3,
    special: true,
  },

  // ── LYNX Bóng Đêm ──────────────────────────────────────────
  phaseKill: {
    id: "phaseKill",
    name: "✦ Sát Thương Pha Không Gian",
    description: "Lynx bước qua chiều không gian — tàng hình hoàn toàn 1 lượt (miễn nhận sát thương), rồi xuất hiện chém 350% ATK vật lý mục tiêu thấp HP nhất, không thể né hay chặn. Nếu giết được, tàng hình lại 1 lượt.",
    cooldown: 7,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 5.75, stat: "atk", type: "true" } },
      { status: { kind: "spdUp", value: 60, turns: 1, name: "Bước Pha", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── PESTIS Hủ Thân ─────────────────────────────────────────
  plagueExplosion: {
    id: "plagueExplosion",
    name: "✦ Vụ Nổ Dịch Hạch",
    description: "Pestis phát nổ thân xác dịch — nhận 20% HP hiện tại làm sát thương cho bản thân, đổi lại gây 300% của số HP đó lên toàn địch (true damage). Toàn địch nhiễm Độc nặng + Bỏng 5 lượt. Bản thân phục hồi toàn bộ HP vừa mất.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 4.25, stat: "atk", type: "true" } },
      { status: { kind: "poison", value: 70, turns: 5, name: "Đại Nổ Dịch" } },
      { status: { kind: "burn", value: 60, turns: 5, name: "Lửa Thối Rữa" } },
    ],
    tier: 3,
    special: true,
  },

  // ── RAIJIN Thiên Lôi Phong ─────────────────────────────────
  stormKing: {
    id: "stormKing",
    name: "✦ Vương Bão Sấm Sét",
    description: "Raijin thăng thiên vương bão — gọi sấm sét đánh 5 lần liên tiếp vào 5 địch khác nhau (180% ATK+MAG/lần), mỗi đòn áp Stun 1 lượt. Bản thân +50% SPD và miễn mọi hiệu ứng chậm trong 3 lượt.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 6.3, stat: "atk", type: "magic", hits: 5 } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Sét Vương" } },
      { status: { kind: "spdUp", value: 50, turns: 3, name: "Bão Sấm", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── SPECTRA Hư Ảnh ─────────────────────────────────────────
  infiniteMirror: {
    id: "infiniteMirror",
    name: "✦ Gương Vô Hạn",
    description: "Spectra tạo vũ trụ gương — sao chép kỹ năng mạnh nhất của 1 địch rồi sử dụng ngay với 150% hiệu lực, sau đó phóng 260% MAG vào địch đó. Kỹ năng bị sao chép không thể dùng lại 2 lượt.",
    cooldown: 7,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 9.1, stat: "mag", type: "magic" } },
      { status: { kind: "spdDown", value: 30, turns: 2, name: "Gương Khóa" } },
    ],
    tier: 3,
    special: true,
  },

  // ── TYPHON Bão Khổng Lồ ────────────────────────────────────
  vortexCannon: {
    id: "vortexCannon",
    name: "✦ Pháo Lốc Xoáy",
    description: "Typhon bắn lốc xoáy railgun — viên đạn xoáy xuyên qua toàn địch (300% ATK chuẩn), tạo lốc xoáy kéo tất cả địch về phía nhau, giảm DEF 35% và Stun 1 lượt. Bản thân +30% SPD đến cuối trận.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 4.25, stat: "atk", type: "true" } },
      { status: { kind: "defDown", value: 35, turns: 2, name: "Lốc Hút" } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Tâm Lốc" } },
    ],
    tier: 3,
    special: true,
  },

  // ── NEMESIS PLAGUE ─────────────────────────────────────────
  apotheosisPlague: {
    id: "apotheosisPlague",
    name: "✦ Thần Hóa Đại Dịch",
    description: "Nemesis hóa thần — toàn bộ Độc và Bỏng của đội nhân đôi hiệu lực trong 4 lượt, hồi toàn đội 15% HP/lượt, đồng thời phong tỏa hồi phục địch (khả năng hồi máu địch giảm 80% trong 4 lượt).",
    cooldown: 7,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { heal: { scale: 0.045, stat: "hp" } },
      { status: { kind: "regen", value: 0.15, turns: 4, name: "Ân Sủng Dịch" } },
      { status: { kind: "atkDown", value: 30, turns: 4, name: "Phong Tỏa Hồi", target: "all-enemies" } },
    ],
    tier: 3,
    special: true,
  },

  // ── MIRAGE Bão Ảo ──────────────────────────────────────────
  phantomTempest: {
    id: "phantomTempest",
    name: "✦ Bão Ảo Tuyệt Đối",
    description: "Mirage dùng gió tạo nghìn phân thân — nhân bản 8 lần tấn công 8 địch ngẫu nhiên (130% ATK chân thực/phân thân, mỗi lần tính crit riêng). EVA Mirage đạt 100% trong lượt này. Mỗi đòn né được phản đòn 120% ATK.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 2.5, stat: "atk", type: "true", hits: 8 } },
      { status: { kind: "spdUp", value: 80, turns: 1, name: "Bão Phân Thân", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── SCALEBREAKER Hồng Diệm ────────────────────────────────
  dragonSlayer: {
    id: "dragonSlayer",
    name: "✦ Thiên Khắc Long Sát",
    description: "Scalebreaker kích hoạt bản năng thợ săn rồng — đánh 280% ATK mục tiêu mạnh nhất, nếu mục tiêu có nguồn gốc Dragon/Ancient thì gây thêm 150% ATK bonus. Sau kỹ năng, toàn đội +25% ATK trong 3 lượt.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 5.75, stat: "atk", type: "true" } },
      { status: { kind: "atkUp", value: 25, turns: 3, name: "Khắc Long", target: "all-allies" } },
    ],
    tier: 3,
    special: true,
  },

  // ── WYRMCALLER Hỏa Linh ────────────────────────────────────
  dragonSummon: {
    id: "dragonSummon",
    name: "✦ Triệu Hồi Rồng Cổ",
    description: "Wyrmcaller triệu hồi rồng tổ tiên — rồng phun lửa 280% MAG toàn địch + burn 40% MAG/lượt 4 lượt, đồng thời tất cả đồng đội Dragon/Elemental nhận +40% ATK và MAG trong 3 lượt.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 9.8, stat: "mag", type: "magic" } },
      { status: { kind: "burn", value: 100, turns: 4, name: "Long Diệm Cổ" } },
      { status: { kind: "atkUp", value: 40, turns: 3, name: "Long Huyết Tộc", target: "all-allies" } },
    ],
    tier: 3,
    special: true,
  },

  // ── CARRIER Ký Sinh ────────────────────────────────────────
  infestationBurst: {
    id: "infestationBurst",
    name: "✦ Bùng Phát Ký Sinh",
    description: "Carrier giải phóng ký sinh nội tạng — nhận 15% HP làm sát thương bản thân, đổi lại phóng virus vào toàn địch: 200% ATK + Độc nặng 5 lượt. Virus nhân đôi khi địch đang có Độc sẵn. Hồi lại 100% HP vừa mất.",
    cooldown: 6,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 7.0, stat: "atk", type: "physical" } },
      { status: { kind: "poison", value: 65, turns: 5, name: "Virus Ký Sinh" } },
    ],
    tier: 3,
    special: true,
  },

  // ── THORNMAW Gai Nhọn ──────────────────────────────────────
  ironNest: {
    id: "ironNest",
    name: "✦ Tổ Thép Bất Khả Xâm",
    description: "Thornmaw trải cánh thành tổ pháo đài — toàn đội nhận khiên 35% HP và DEF +50% trong 3 lượt. Bất kỳ địch nào tấn công khi khiên còn tồn tại bị phản đòn 100% ATK vật lý. Thornmaw mỗi lượt hồi 8% HP.",
    cooldown: 7,
    targeting: "all-allies",
    ultimate: true,
    effects: [
      { status: { kind: "shield", value: 0.35, turns: 3, name: "Tổ Sắt" } },
      { status: { kind: "defUp", value: 50, turns: 3, name: "Lông Giáp" } },
      { status: { kind: "regen", value: 0.08, turns: 3, name: "Tái Sinh Lông", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── GHOSTCODE Mã Bóng ──────────────────────────────────────
  cyberGhost: {
    id: "cyberGhost",
    name: "✦ Ma Mã Xâm Nhập",
    description: "Ghostcode cài virus vào thực tại — xâm nhập hệ thống 1 địch mạnh nhất: đánh cắp 50% ATK/MAG của địch đó cho đội trong 3 lượt, đồng thời tất cả đồng đội hồi 5 năng lượng và reset CD skill 1.",
    cooldown: 7,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { status: { kind: "atkDown", value: 50, turns: 3, name: "Mã Ăn Cắp" } },
      { status: { kind: "atkUp", value: 50, turns: 3, name: "Tải Lên", target: "all-allies" } },
      { cooldownReductionAll: 1 },
    ],
    tier: 3,
    special: true,
  },

  // ── WRAITHBLADE Hồn Kiếm ───────────────────────────────────
  soulSever: {
    id: "soulSever",
    name: "✦ Chém Đoạt Bóng",
    description: "Wraithblade chém xuyên linh hồn — 260% ATK chân thực vào 1 địch, đánh cắp bóng của chúng: địch bị giảm 30% tất cả chỉ số trong 3 lượt, bản thân nhận +30% tất cả chỉ số tương ứng trong 3 lượt.",
    cooldown: 6,
    targeting: "enemy",
    ultimate: true,
    effects: [
      { damage: { scale: 6.5, stat: "atk", type: "true" } },
      { status: { kind: "defDown", value: 30, turns: 3, name: "Mất Bóng" } },
      { status: { kind: "atkUp", value: 30, turns: 3, name: "Bóng Đánh Cắp", target: "self" } },
    ],
    tier: 3,
    special: true,
  },

  // ── TEMPESTRIX Lốc Tố ──────────────────────────────────────
  stormSong: {
    id: "stormSong",
    name: "✦ Bài Ca Phong Bão",
    description: "Tempestrix cất giọng hát gọi bão — mọi kẻ địch bị Stun 1 lượt đầu khi tiếng hát vang lên, sau đó sét đánh 3 lần vào 3 địch ngẫu nhiên (220% MAG/lần). Đồng đội Storm/Elemental nhận +40% SPD trong 3 lượt.",
    cooldown: 7,
    targeting: "all-enemies",
    ultimate: true,
    effects: [
      { damage: { scale: 7.7, stat: "mag", type: "magic", hits: 3 } },
      { status: { kind: "stun", value: 1, turns: 1, name: "Tiếng Hát Sấm" } },
      { status: { kind: "spdUp", value: 40, turns: 3, name: "Bão Đồng Tâm", target: "all-allies" } },
    ],
    tier: 3,
    special: true,
  },
}

// Evolution map: base skill id -> evolved skill id
export const SKILL_EVOLUTION_MAP: Record<string, string> = {
  slash: "slash_evo",
  fireball: "fireball_evo",
  shadowStrike: "shadowStrike_evo",
  heal: "heal_evo",
  shieldBash: "shieldBash_evo",
  pierceShot: "pierceShot_evo",
  starfall: "starfall_evo",
  bladeDance: "bladeDance_evo",
  dragonBreath: "dragonBreath_evo",
  groupHeal: "groupHeal_evo",
  executioner: "executioner_evo",
  deathMark: "deathMark_evo",
  rapidFire: "rapidFire_evo",
  bleedSlash: "bleedSlash_evo",
  soulDrain: "soulDrain_evo",
}

// Skill level requirements per skill index (hero must be this level to upgrade to that level)
// skillIndex 0,1 = regular skills; index 2 = ultimate
export const SKILL_LEVEL_REQUIREMENTS: Record<number, number[]> = {
  0: [1, 5, 10, 20, 35],  // lv1-5 requires hero lv 1,5,10,20,35
  1: [1, 7, 15, 25, 40],
  2: [1, 10, 20, 35, 50],
}

// ============================================================
// Passives (signature)
// ============================================================
export const PASSIVES: Record<string, Passive> = {
  ironWill: {
    id: "ironWill",
    name: "Ý Chí Sắt",
    description: "+15% DEF & RES cố định.",
    modifier: { def: 0.15, res: 0.15 },
  },
  florenWalker: {
    id: "florenWalker",
    name: "Lãng Khách Bất Diệt",
    description: "Mỗi khi Floren dùng Chiêu 1 hoặc đánh thường, hồi 4% HP tối đa.",
    signatureId: "floren-regen-on-attack",
  },
  bloodthirst: {
    id: "bloodthirst",
    name: "Khát Máu",
    description: "+7% Lifesteal.",
    modifier: { lifesteal: 7 },
  },
  arcaneAffinity: {
    id: "arcaneAffinity",
    name: "Hòa Hợp Phép Thuật",
    description: "+20% MAG.",
    modifier: { mag: 0.2 },
  },
  swiftStrike: {
    id: "swiftStrike",
    name: "Tốc Đả",
    description: "+25% SPD, +10% ACC.",
    modifier: { spd: 0.25, acc: 10 },
  },
  fortress: {
    id: "fortress",
    name: "Pháo Đài",
    description: "+20% HP, +18% DEF.",
    modifier: { hp: 0.2, def: 0.18 },
  },
  guardianAura: {
    id: "guardianAura",
    name: "Hào Quang Bảo Hộ",
    description: "Toàn đội +10% RES. Đầu trận (đội ≥2) tạo Khiên 18% HP & -18% sát thương cho đồng minh (8% khiên khi đứng 1 mình). Mỗi lượt hồi 11% HP đồng minh (2% bản thân). Khi dùng Hồi Phục/Ban Phước: phóng Quang Phán 305% MAG lên 1 địch và bảo hộ thêm đồng đội.",
    modifier: { res: 0.1 },
    signatureId: "team-regen",
  },
  shadowblade: {
    id: "shadowblade",
    name: "Bóng Đêm",
    description: "+12% Crit, +12% CritDmg.",
    modifier: { crit: 12, critDmg: 12 },
  },
  feralInstinct: {
    id: "feralInstinct",
    name: "Bản Năng Hoang Dã",
    description: "+10% ATK, +8% Lifesteal.",
    modifier: { atk: 0.1, lifesteal: 8 },
  },
  cyberCore: {
    id: "cyberCore",
    name: "Lõi Năng Lượng",
    description: "+15% ATK, +15% SPD, miễn poison.",
    modifier: { atk: 0.15, spd: 0.15 },
  },
  ancientSage: {
    id: "ancientSage",
    name: "Hiền Triết Cổ Đại",
    description: "+25% MAG, đầu trận giảm 1 CD toàn đội.",
    modifier: { mag: 0.25 },
    signatureId: "ancient-cdr",
  },
  elementalSurge: {
    id: "elementalSurge",
    name: "Năng Lượng Nguyên Tố",
    description: "+14% MAG, đánh thường áp Bỏng 10%. Khi có ≥2 địch, kỹ năng tấn công bùng Cộng Hưởng Lửa lan 95% MAG sang các địch còn lại và áp Bỏng.",
    modifier: { mag: 0.14 },
    signatureId: "elem-passive-burn",
  },
  dragonHeart: {
    id: "dragonHeart",
    name: "Tim Rồng",
    description: "+25% ATK, +25% MAG.",
    modifier: { atk: 0.25, mag: 0.25 },
  },
  demonPact: {
    id: "demonPact",
    name: "Khế Ước Quỷ",
    description: "+30% Lifesteal, mỗi đòn đánh áp burn nhẹ.",
    modifier: { lifesteal: 30 },
    signatureId: "demon-passive-burn",
  },
  divineBlessing: {
    id: "divineBlessing",
    name: "Ân Sủng Thiêng Liêng",
    description: "Khiên 20% HP đầu trận, +20% RES.",
    modifier: { res: 0.2 },
    signatureId: "celestial-shield",
  },
  riskTaker: {
    id: "riskTaker",
    name: "Liều Lĩnh",
    description: "+30% Crit, +20% ATK, -10% DEF.",
    modifier: { crit: 30, atk: 0.2, def: -0.1 },
  },
  undyingSoul: {
    id: "undyingSoul",
    name: "Linh Hồn Bất Tử",
    description: "Khi tử trận lần đầu, hồi sinh với 30% HP.",
    modifier: {},
    signatureId: "undead-revive",
  },
  marksmanship: {
    id: "marksmanship",
    name: "Thiện Xạ",
    description: "+15% ATK, +15% SPD, +10% ACC.",
    modifier: { atk: 0.15, spd: 0.15, acc: 10 },
  },
  spellweaver: {
    id: "spellweaver",
    name: "Thợ Dệt Phép",
    description: "+30% MAG, kỹ năng phép có 20% CDR sau khi crit.",
    modifier: { mag: 0.3 },
  },
  bulwark: {
    id: "bulwark",
    name: "Bức Tường Sống",
    description: "+40% HP, +30% DEF, -15% SPD.",
    modifier: { hp: 0.4, def: 0.3, spd: -0.15 },
  },
  // ── NEW PASSIVES ─────────────────────────────────────────────
  ghostVeil: {
    id: "ghostVeil",
    name: "Màn Huyễn Ma",
    description: "+16% EVA. Đầu trận (đội ≥2) tạo Khiên 20% HP, -14% sát thương & +10% EVA toàn đội. Đầu lượt khi có đồng minh, đồng minh nhận -18% sát thương, hồi 10% HP toàn đội (+5% & Khiên 20% HP cho người thấp nhất, bản thân hồi 3%) và +10% EVA. Khi HP < 40%, thoát xác 1 lượt.",
    modifier: { eva: 16 },
    signatureId: "ghost-veil",
  },
  infectiousAura: {
    id: "infectiousAura",
    name: "Hào Quang Lây Nhiễm",
    description: "+20% MAG. Khi tấn công thường, 25% áp Độc nhẹ. Khi có ≥2 địch, kỹ năng gây sát thương lan Dịch Hạch 44% MAG AoE + Độc 2 lượt.",
    modifier: { mag: 0.2 },
    signatureId: "infectious-aura",
  },
  plagueHost: {
    id: "plagueHost",
    name: "Thân Xác Dịch Hạch",
    description: "+30% HP, +20% DEF. Miễn nhiễm mọi Độc/Bỏng. Khi nhận sát thương, 20% phản Độc lại kẻ tấn công.",
    modifier: { hp: 0.3, def: 0.2 },
    signatureId: "plague-host",
  },
  epidemicGod: {
    id: "epidemicGod",
    name: "Thần Đại Dịch",
    description: "+35% MAG. Độc và Bỏng của đội gây thêm 30% sát thương. Khi kẻ địch chết do Độc/Bỏng, đồng đội yếu nhất hồi 10% HP.",
    modifier: { mag: 0.35 },
    signatureId: "epidemic-god",
  },
  windRider: {
    id: "windRider",
    name: "Cưỡi Gió",
    description: "+20% SPD. Mỗi lượt cộng thêm 2% SPD (tối đa 10 lần). Khi SPD >200, đánh thường thêm 1 đòn phụ 50% ATK.",
    modifier: { spd: 0.2 },
    signatureId: "wind-rider",
  },
  stormChaser: {
    id: "stormChaser",
    name: "Kẻ Săn Bão",
    description: "+25% SPD, +15% ACC. Mỗi khi tốc độ vượt đối thủ >50 điểm, sát thương tăng 20%.",
    modifier: { spd: 0.25, acc: 15 },
    signatureId: "storm-chaser",
  },
  mirrorSoul: {
    id: "mirrorSoul",
    name: "Linh Hồn Gương Vỡ",
    description: "+30% EVA, +20% MAG. Khi né thành công, ngay lập tức tích năng lượng +15. Mỗi lần né tích lũy 5% MAG (tối đa 5 lần).",
    modifier: { eva: 30, mag: 0.2 },
    signatureId: "mirror-soul",
  },
  etherealStorm: {
    id: "etherealStorm",
    name: "Bão Hư Vô",
    description: "+40% EVA, +30% SPD. Khi né thành công, đòn phản công ngay 80% ATK chân thực. Miễn nhiễm Stun.",
    modifier: { eva: 40, spd: 0.3 },
    signatureId: "ethereal-storm",
  },

  // ── UNIQUE PASSIVES FOR EPIC+ ──────────────────────────────

  // KAEL — Nội Tại: Dẫn Lôi
  lightningRod: {
    id: "lightningRod",
    name: "⚡ Thần Thể Dẫn Điện",
    description: "Mỗi lần bị tấn công, hấp thụ sét — tích 1 lớp Tĩnh Điện (tối đa 5). Khi đánh thường hoặc dùng kỹ năng, xả hết Tĩnh Điện: mỗi lớp gây thêm 20% ATK+MAG sát thương sét lên mục tiêu. +15% ATK, +15% MAG.",
    modifier: { atk: 0.15, mag: 0.15 },
    signatureId: "lightning-rod",
  },

  // NYX — Nội Tại: Hư Vô Sát
  voidPredator: {
    id: "voidPredator",
    name: "✦ Săn Mồi Hư Vô",
    description: "+30% ATK, +20% Crit. Khi Nyx giết địch, ngay lập tức hồi 20% HP tối đa và ẩn thân 1 lượt. Nếu crit khi từ tàng hình, sát thương nhân đôi.",
    modifier: { atk: 0.3, crit: 20 },
    signatureId: "void-predator",
  },

  // OZRIC — Nội Tại: Mắt Bão Băng
  stormEye: {
    id: "stormEye",
    name: "✦ Mắt Bão Cổ Đại",
    description: "+30% MAG. Khi dùng kỹ năng Băng/Sét, tạo 1 Vòng Bão Xung quanh bản thân: giảm SPD địch 20% và phản 60% MAG lên kẻ tấn công Ozric trong 1 lượt. Mỗi 3 kỹ năng dùng, hồi 1 CD ngẫu nhiên.",
    modifier: { mag: 0.3 },
    signatureId: "storm-eye",
  },

  // VEX — Nội Tại: Giao Thức Chiến Đấu
  combatProtocol: {
    id: "combatProtocol",
    name: "⚡ Giao Thức Chiến Đấu",
    description: "+20% ATK, +20% SPD. Mỗi lần dùng kỹ năng, ATK tăng thêm 5% vĩnh viễn (tối đa 25%). Khi năng lượng đầy, tự động kích hoạt shield 20% HP trước khi dùng ultimate.",
    modifier: { atk: 0.2, spd: 0.2 },
    signatureId: "combat-protocol",
  },

  // MORGATH — Nội Tại: Thần Chết Bất Diệt
  deathlessGuard: {
    id: "deathlessGuard",
    name: "✦ Vệ Binh Bất Diệt",
    description: "+40% HP, +25% DEF. Khi HP xuống dưới 30%, kích hoạt Lời Nguyền Cổ Đại: miễn 1 đòn chết người, phản Độc nặng lên kẻ vừa tấn công, và tự hồi 25% HP. Chỉ 1 lần/trận.",
    modifier: { hp: 0.4, def: 0.25 },
    signatureId: "deathless-guard",
  },

  // SERAPHINE — Nội Tại: Ánh Sáng Tuyệt Đối
  absoluteLight: {
    id: "absoluteLight",
    name: "✦ Ánh Sáng Tuyệt Đối",
    description: "+25% MAG, +20% RES. Mỗi lần hồi máu cho đồng minh, bản thân cũng hồi 8% lượng đó. Khi đồng minh gần chết (HP < 20%), kỹ năng hồi của Seraphine tự động kích hoạt hết CD và ưu tiên mục tiêu đó.",
    modifier: { mag: 0.25, res: 0.2 },
    signatureId: "absolute-light",
  },

  // DRAKTHAR — Nội Tại: Huyết Mạch Rồng Thần
  dragonbloodHeir: {
    id: "dragonbloodHeir",
    name: "✦ Huyết Mạch Đại Long",
    description: "+30% ATK, +20% MAG. Mỗi lượt đang ở trạng thái sinh tồn (<50% HP), vảy rồng cứng hơn: DEF và RES tăng 15% (xếp chồng, tối đa 5 lần). Khi dùng ultimate, xóa toàn bộ hiệu ứng xấu.",
    modifier: { atk: 0.3, mag: 0.2 },
    signatureId: "dragonblood-heir",
  },

  // VELKA — Nội Tại: Nghệ Thuật Tử Thi
  necrodancer: {
    id: "necrodancer",
    name: "✦ Vũ Công Tử Thi",
    description: "+30% MAG, +15% Lifesteal. Mỗi lần kẻ địch chết trong trận, Velka tích 1 Linh Hồn (tối đa 5): mỗi Linh Hồn tăng 6% MAG. Khi có 5 Linh Hồn, kỹ năng của Velka hồi máu thêm 50% sát thương gây ra.",
    modifier: { mag: 0.3, lifesteal: 15 },
    signatureId: "necrodancer",
  },

  // SILVANIR — Nội Tại: Thiên Nhân Xạ Thủ
  celestialAim: {
    id: "celestialAim",
    name: "✦ Nhắm Bắn Thiên Nhân",
    description: "+20% ATK, +20% Crit, +20% ACC. Crit đầu tiên mỗi lượt gây thêm 80% ATK bonus. Khi không bị tấn công trong lượt trước, lượt này tất cả kỹ năng crit 100%.",
    modifier: { atk: 0.2, crit: 20, acc: 20 },
    signatureId: "celestial-aim",
  },

  // KAZUMI — Nội Tại: Mưa Kiếm Vô Ảnh
  rainbladeMaster: {
    id: "rainbladeMaster",
    name: "✦ Mưa Kiếm Vô Ảnh",
    description: "+25% ATK, +25% SPD. Kỹ năng multi-hit của Kazumi có thêm 1 đòn phụ 50% ATK mỗi khi crit. Khi chuỗi crit liên tiếp ≥3 đòn, ATK tăng 30% cho đến cuối lượt.",
    modifier: { atk: 0.25, spd: 0.25 },
    signatureId: "rainblade-master",
  },

  // ZERATHUS — Nội Tại: Hư Diệt Cổ Đại
  ancientAnnihilator: {
    id: "ancientAnnihilator",
    name: "✦ Kẻ Hủy Diệt Cổ Đại",
    description: "+35% MAG. Đầu mỗi lượt, 1 buff ngẫu nhiên của 1 địch ngẫu nhiên bị xóa (Zerathus hồi 8% HP khi xóa thành công). Kỹ năng Hư Vô của Zerathus xuyên qua mọi khiên.",
    modifier: { mag: 0.35 },
    signatureId: "ancient-annihilator",
  },

  // ORIN — Nội Tại: Kiếm Ý Vô Biên
  boundlessSwordWill: {
    id: "boundlessSwordWill",
    name: "✦ Kiếm Ý Vô Biên",
    description: "+25% ATK, +20% CritDmg. Mỗi kẻ địch đã hạ gục trong trận, ATK Orin tăng 8% (vĩnh viễn). Khi HP < 50%, nhận thêm 20% sát thương và 15% tốc độ — chiến đấu mạnh hơn khi gần chết.",
    modifier: { atk: 0.25, critDmg: 20 },
    signatureId: "boundless-sword-will",
  },

  // XARA — Nội Tại: Dịch Chuyển Quỷ
  demonTeleport: {
    id: "demonTeleport",
    name: "✦ Dịch Chuyển Quỷ Sứ",
    description: "+25% ATK, +20% Crit. Sau mỗi lần dùng kỹ năng, Xara tự động dịch chuyển sang địch ngẫu nhiên và đánh thường miễn phí 1 lần. Khi crit, đòn đánh miễn phí này cũng kích hoạt thêm 1 lần nữa.",
    // FIX v44: Giảm +35%→+25% ATK, +30%→+20% Crit để tránh crit overflow khi stack với synergy
    modifier: { atk: 0.25, crit: 20 },
    signatureId: "demon-teleport",
  },

  // TIANLONG — Nội Tại: Áp Chế Nguyên Sơ
  primordialDominance: {
    id: "primordialDominance",
    name: "✦ Uy Quyền Thái Sơ",
    description: "+35% HP, +25% DEF. Tianlong tỏa uy rồng cổ — địch đầu mỗi lượt có 30% bị làm chậm SPD 20% (không thể chống lại). Khi nhận sát thương >20% HP một lần, phản đòn 120% ATK+MAG ngay lập tức.",
    modifier: { hp: 0.35, def: 0.25 },
    signatureId: "primordial-dominance",
  },

  // RIVEN — Nội Tại: Hằng Số Vỡ Vụn
  constantCollapse: {
    id: "constantCollapse",
    name: "✦ Hằng Số Vỡ Vụn",
    description: "+35% MAG, +15% SPD. Kỹ năng của Riven bỏ qua 20% RES địch. Mỗi khi dùng kỹ năng magic lần thứ 3 liên tiếp, phát động thêm 1 kỹ năng yếu nhất tự động (60% hiệu lực) miễn phí.",
    modifier: { mag: 0.35, spd: 0.15 },
    signatureId: "constant-collapse",
  },

  // AURION — Nội Tại: Ánh Sáng Nguyên Thủy
  primordialLight: {
    id: "primordialLight",
    name: "✦ Ánh Sáng Nguyên Thủy",
    description: "+30% MAG, +25% RES. Đầu trận, tất cả đồng đội nhận 1 lớp Miễn Chết (hồi sống với 1% HP khi chết lần đầu). Mỗi khi Aurion hồi cho ai, xóa 1 hiệu ứng xấu ngẫu nhiên khỏi họ.",
    modifier: { mag: 0.3, res: 0.25 },
    signatureId: "primordial-light",
  },

  // MORWEN — Nội Tại: Bóng Đêm Vĩnh Hằng
  eternalDarkness: {
    id: "eternalDarkness",
    name: "✦ Bóng Đêm Vĩnh Hằng",
    description: "+30% ATK, +20% Lifesteal. Mỗi đòn crit của Morwen hút thêm 15% max HP địch. Khi giết địch, Morwen hồi sống với 25% HP nếu đó là lần chết đầu tiên trong trận — nhưng hình thức hắc ám: miễn Stun và tăng 30% ATK trong 2 lượt.",
    // FIX v44: Giảm ATK 40→30%, Lifesteal 25→20% — cùng với abyssalHarvest scale 14.0 cần kiềm chế
    modifier: { atk: 0.3, lifesteal: 20 },
    signatureId: "eternal-darkness",
  },

  // AETHERION — Nội Tại: Vô Hạn Nguyên Tố
  infiniteElement: {
    id: "infiniteElement",
    name: "✦ Nguyên Tố Vô Hạn",
    description: "+30% ATK, +30% MAG. Kỹ năng của Aetherion luân phiên giữa Lửa, Băng, Sét — mỗi nguyên tố có hiệu ứng phụ riêng (Lửa: Burn, Băng: Slow, Sét: Stun). Mỗi lần chuyển nguyên tố, hồi 5% HP.",
    modifier: { atk: 0.3, mag: 0.3 },
    signatureId: "infinite-element",
  },

  // CALIX — Nội Tại: Siêu Tính Toán
  hyperCalculation: {
    id: "hyperCalculation",
    name: "⚡ Siêu Tính Toán",
    description: "+25% ATK, +20% Crit. Calix tính trước mọi đường đạn — ACC luôn đạt 100%. Mỗi lần đánh thường, tích 1 lớp Tính Toán (tối đa 5): kỹ năng tiếp theo được buff 20%/lớp. Khi dùng ultimate, tiêu hết Tính Toán để tăng sát thương.",
    modifier: { atk: 0.25, crit: 20, acc: 20 },
    signatureId: "hyper-calculation",
  },

  // YGGDRA — Nội Tại: Nguồn Cội Vũ Trụ
  cosmicRoot: {
    id: "cosmicRoot",
    name: "✦ Nguồn Cội Vũ Trụ",
    description: "+40% HP, +25% MAG. Đầu mỗi lượt, hồi 5% HP toàn đội. Khi Yggdra bị tấn công, 30% cơ hội rễ cây giam chân kẻ tấn công (Stun 1 lượt). Địch trên sân chứa >3 hiệu ứng xấu nhận thêm 25% sát thương từ Yggdra.",
    modifier: { hp: 0.4, mag: 0.25 },
    signatureId: "cosmic-root",
  },

  // ZEPHYR — Nội Tại: Cưỡi Gió Hóa Bão
  windBreaker: {
    id: "windBreaker",
    name: "⚡ Phá Vỡ Gió Cản",
    description: "+25% SPD, +20% ATK. Zephyr không thể bị làm chậm SPD khi SPD > 200. Mỗi lượt, nếu Zephyr hành động trước toàn bộ địch, đòn đánh thường đầu tiên gây thêm 60% ATK và giảm 1 CD.",
    modifier: { spd: 0.25, atk: 0.2 },
    signatureId: "wind-breaker",
  },

  // LYNX — Nội Tại: Ảo Ảnh Sát Thủ
  illusoryKiller: {
    id: "illusoryKiller",
    name: "✦ Sát Thủ Ảo Ảnh",
    description: "+30% ATK, +30% EVA, +20% Crit. Khi Lynx né thành công, tích 1 lớp Ảo Ảnh (tối đa 3): crit chance +10%/lớp. Khi đủ 3 lớp, đòn tiếp theo tự động crit và gây thêm 100% ATK.",
    modifier: { atk: 0.3, eva: 30, crit: 20 },
    signatureId: "illusory-killer",
  },

  // PESTIS — Nội Tại: Thân Xác Dịch Bất Tử
  plagueTitan: {
    id: "plagueTitan",
    name: "✦ Thân Xác Dịch Bất Tử",
    description: "+45% HP, +30% DEF. Miễn nhiễm Độc, Bỏng, Chảy Máu. Khi bị tấn công, 25% phản Độc nặng lên kẻ tấn công. HP Pestis không thể xuống dưới 1 trong lượt đầu tiên bị tấn công mỗi khi HP > 50%.",
    modifier: { hp: 0.45, def: 0.3 },
    signatureId: "plague-titan",
  },

  // RAIJIN — Nội Tại: Thiên Lôi Bá Vương
  thunderLord: {
    id: "thunderLord",
    name: "✦ Bá Chủ Thiên Lôi",
    description: "+25% ATK, +25% MAG, +20% SPD. Khi dùng kỹ năng liên quan Sấm/Bão, 40% chance sét trời giáng thêm 100% MAG vào 1 địch ngẫu nhiên miễn phí. Sau mỗi ultimate, toàn đội Storm/Elemental được buff +30% ATK trong 2 lượt.",
    modifier: { atk: 0.25, mag: 0.25, spd: 0.2 },
    signatureId: "thunder-lord",
  },

  // SPECTRA — Nội Tại: Linh Hồn Vô Số
  infiniteSoul: {
    id: "infiniteSoul",
    name: "✦ Vô Số Linh Hồn",
    description: "+30% MAG, +25% EVA. Khi Spectra né thành công, ngay lập tức hành động thêm 1 kỹ năng bất kỳ đang sẵn sàng (không tiêu CD thêm). Mỗi lần né, MAG tăng 5% trong 2 lượt (xếp chồng tối đa 3 lần).",
    modifier: { mag: 0.3, eva: 25 },
    signatureId: "infinite-soul",
  },

  // TYPHON — Nội Tại: Hợp Thể Bão Lửa
  stormFusion: {
    id: "stormFusion",
    name: "✦ Hợp Thể Bão Điện",
    description: "+30% ATK, +20% SPD. Đạn của Typhon luôn mang điện tích — 30% cơ hội mỗi đòn kéo theo 1 đòn phụ 60% ATK sét lên địch ngẫu nhiên. Khi bắn >3 đòn một lượt, tất cả đòn sau đòn thứ 3 gây thêm 20% sát thương.",
    modifier: { atk: 0.3, spd: 0.2 },
    signatureId: "storm-fusion",
  },

  // NEMESIS PLAGUE — Nội Tại: Mẹ Đại Dịch
  plagueMatriarch: {
    id: "plagueMatriarch",
    name: "✦ Mẫu Thần Đại Dịch",
    description: "+40% MAG. Độc và Bỏng của toàn đội gây thêm 25% sát thương. Khi địch chết do Độc/Bỏng, hồi đồng đội yếu nhất 15% HP và tích 1 lớp Thần Hóa: mỗi lớp tăng 5% hiệu lực hồi của Nemesis (tối đa 5 lớp).",
    modifier: { mag: 0.4 },
    signatureId: "plague-matriarch",
  },

  // MIRAGE — Nội Tại: Bóng Ma Bão Tố
  stormPhantom: {
    id: "stormPhantom",
    name: "✦ Bóng Ma Bão Tố",
    description: "+45% EVA, +35% SPD. Khi né thành công, phản đòn 100% ATK chân thực VÀ tàng hình 1 lượt. Mỗi lần tàng hình, tích 1 lớp Bão (tối đa 3): đòn ra khỏi tàng hình mang thêm 50%/lớp sát thương bonus.",
    modifier: { eva: 45, spd: 0.35 },
    signatureId: "storm-phantom",
  },

  // SCALEBREAKER — Nội Tại: Khắc Tinh Long Tộc
  dragonbane: {
    id: "dragonbane",
    name: "✦ Thiên Khắc Long Tộc",
    description: "+25% ATK, +20% Crit. Sát thương lên địch Dragon/Ancient tăng 50%. Khi hạ địch Dragon/Ancient, hồi 30% HP và tăng ATK +10% vĩnh viễn (tối đa 30%). Liều lĩnh: mỗi khi HP giảm, ATK tăng 5% (tối đa 25%).",
    modifier: { atk: 0.25, crit: 20 },
    signatureId: "dragonbane",
  },

  // WYRMCALLER — Nội Tại: Ngữ Long Sư
  wyrmwhisperer: {
    id: "wyrmwhisperer",
    name: "✦ Ngữ Long Sư",
    description: "+30% MAG. Tất cả kỹ năng có từ 'Rồng' hoặc 'Long' trong tên có hiệu lực +30%. Đầu trận, tất cả đồng đội Dragon/Elemental nhận +20% ATK và MAG. Khi Wyrmcaller dùng ultimate, giảm CD tất cả kỹ năng Dragon/Long 1 lượt.",
    modifier: { mag: 0.3 },
    signatureId: "wyrmwhisperer",
  },

  // CARRIER — Nội Tại: Vật Chủ Hoàn Hảo
  perfectHost: {
    id: "perfectHost",
    name: "✦ Vật Chủ Hoàn Hảo",
    description: "+25% HP, +20% ATK. Miễn nhiễm Độc và Bỏng — thay vào đó chúng trở thành buff hồi máu 5% HP/lượt. Mỗi lần Carrier dùng kỹ năng Plague, lan Độc sang 1 địch ngẫu nhiên chưa nhiễm.",
    modifier: { hp: 0.25, atk: 0.2 },
    signatureId: "perfect-host",
  },

  // THORNMAW — Nội Tại: Áo Giáp Gai Thép
  thornArmor: {
    id: "thornArmor",
    name: "✦ Áo Giáp Gai Thép",
    description: "+40% HP, +30% DEF. Mỗi đòn nhận được, 30% sát thương đó phản lại kẻ tấn công (vật lý). Khi HP > 60%, miễn Stun. Khi dùng kỹ năng phòng thủ, hồi máu thêm 5% HP toàn đội.",
    modifier: { hp: 0.4, def: 0.3 },
    signatureId: "thorn-armor",
  },

  // GHOSTCODE — Nội Tại: Tồn Tại Nhị Chiều
  dualExistence: {
    id: "dualExistence",
    name: "⚡ Tồn Tại Nhị Chiều",
    description: "+25% MAG, +25% EVA. Ghostcode tồn tại cả kỹ thuật số lẫn vật lý — 30% đòn tấn công vào Ghostcode đi vào chiều số (né hoàn toàn). Khi né, ngay lập tức hồi 1 kỹ năng ngẫu nhiên của đồng minh cần nhất.",
    modifier: { mag: 0.25, eva: 25 },
    signatureId: "dual-existence",
  },

  // WRAITHBLADE — Nội Tại: Kiếm Ma Song Thể
  wraithedge: {
    id: "wraithedge",
    name: "✦ Kiếm Ma Song Thể",
    description: "+25% ATK, +20% EVA, +15% Lifesteal. Mỗi đòn vật lý của Wraithblade kéo theo 1 đòn ảnh hồn 40% ATK (magic, không thể né). Khi HP < 40%, bóng ma tách khỏi người — bóng ma tự động đánh thêm 1 đòn 60% ATK mỗi lượt.",
    modifier: { atk: 0.25, eva: 20, lifesteal: 15 },
    signatureId: "wraithblade-edge",
  },

  // TEMPESTRIX — Nội Tại: Giọng Hát Phong Thần
  stormsong: {
    id: "stormsong",
    name: "✦ Giọng Hát Phong Thần",
    description: "+30% MAG, +20% SPD. Đầu mỗi lượt, bài hát của Tempestrix áp 1 debuff ngẫu nhiên (Slow/Burn/Poison) lên 1 địch ngẫu nhiên miễn phí. Khi dùng kỹ năng Bão/Sét, đồng đội Storm/Elemental nhận thêm 20% SPD trong 1 lượt.",
    modifier: { mag: 0.3, spd: 0.2 },
    signatureId: "stormsong",
  },

  // KSAN — Nội Tại: Bất Khuất (Dạng Khiên) / Hóa Kiếm (Dạng Kiếm)
  ksanBatKhuat: {
    id: "ksanBatKhuat",
    name: "🛡 Bất Khuất / 🗡 Hóa Kiếm",
    description: "DẠNG KHIÊN — Cấp Cứu: Khi HP < 50% hoặc nhận >30% HP tối đa 1 đòn (1 lần): Miễn mọi CC 2 round, hồi 20% HP, bất tử. Phản Uy: Kẻ tấn công Ksan bị -30% Công 3 lượt (cộng dồn). CƠ CHẾ HÓA KIẾM: HP < 20% hoặc sau 6 lượt → Phá Khiên Hóa Kiếm. DẠNG KIẾM — Đòn thường AoE 1 hàng, dame = Thủ+30%HP tối đa, bỏ qua 50% giáp. +30% Hút Máu+Hồi Phục. Hành động mỗi 5 lượt đội địch.",
    signatureId: "ksan-batkhuat",
  },
}

// ============================================================
// Skill unlock condition checker
// ============================================================
import type { OwnedHero, SkillUnlockCondition } from "@/lib/game/types"

export function checkSkillUnlockCondition(
  condition: SkillUnlockCondition,
  hero: OwnedHero,
  battlesWon: number,
): boolean {
  switch (condition.type) {
    case "twoSkillsMaxLevel":
      return hero.skillLevels.filter((lv) => lv >= 5).length >= 2
    case "heroLevel":
      return hero.level >= condition.level
    case "allSkillsLevel":
      return hero.skillLevels.every((lv) => lv >= condition.level)
    case "battlesWon":
      return battlesWon >= condition.count
    case "skillCombo":
      // Each named skill must be at level >= 3
      return condition.skillIds.every((sid, i) => {
        // Map skillId to index via skills array (we check base skills only)
        // We check if any of the hero's skill slots contains this skillId at lv3+
        return true // simplified — real impl would need template lookup; UI handles display
      })
    default:
      return false
  }
}

export function getUnlockConditionText(condition: SkillUnlockCondition): string {
  switch (condition.type) {
    case "twoSkillsMaxLevel": return "Đạt lv.MAX 2 kỹ năng bất kỳ"
    case "heroLevel": return `Anh hùng đạt Lv.${condition.level}`
    case "allSkillsLevel": return `Tất cả kỹ năng đạt Lv.${condition.level}`
    case "battlesWon": return `Thắng ${condition.count} trận`
    case "skillCombo": return `Combo: ${condition.skillIds.join(" + ")} đạt Lv.3`
    default: return "Điều kiện ẩn"
  }
}

// ============================================================
// BONUS SKILLS — Unique creative mechanics per hero
// ============================================================

// ── BORIN (human warrior) ──────────────────────────────────
// Already has executioner, bleedSlash as bonus. Add 2 more:
// (bonusSkills already defined in heroes.ts, these are the skill defs)

// Borin bonus skill 1: "Đất Sụp" — AOE taunt + next hit on Borin is countered
// (already has executioner + bleedSlash defined above)

// ── LYRRA (human marksman) ────────────────────────────────
Object.assign(SKILLS, {
  windArrow: {
    id: "windArrow",
    name: "Tên Cuồng Phong",
    description: "Bắn tên xuyên gió — 110% ATK cho tất cả địch trong hàng. Địch trúng bị giảm ACC 25% trong 2 lượt.",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 3.85, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "spdDown" as const, value: 20, turns: 2, name: "Mù Gió" } },
    ],
    tier: 2 as const,
  },
  phantomArrow: {
    id: "phantomArrow",
    name: "Tiễn Ảo Hình",
    description: "Bắn 3 ảnh phân thân — mỗi mũi tên 60% ATK, mỗi đòn có 40% né miễn phí trong lượt này.",
    cooldown: 5,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 2.1, stat: "atk" as const, type: "physical" as const, hits: 3 } }],
    tier: 3 as const,
  },
  // GROM bonus skills
  packHowl: {
    id: "packHowl",
    name: "Hú Gọi Bầy",
    description: "Hú lên! Toàn đội +20% ATK và +15% SPD trong 3 lượt. Bản thân hồi 15% HP.",
    cooldown: 5,
    targeting: "all-allies" as const,
    effects: [
      { status: { kind: "atkUp" as const, value: 20, turns: 3, name: "Sức Mạnh Bầy Sói", target: "all-allies" as const } },
      { heal: { scale: 0.045, stat: "hp" as const } },
    ],
    tier: 2 as const,
  },
  berserkerRage: {
    id: "berserkerRage",
    name: "Điên Cuồng Thú Hoang",
    description: "Chuyển toàn bộ DEF thành ATK trong 2 lượt. Đánh 240% ATK với crit +50%, rồi trả lại DEF ban đầu.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 8.4, stat: "atk" as const, type: "physical" as const } }],
    tier: 3 as const,
  },
  // MIRELLE bonus skills
  manaShatter: {
    id: "manaShatter",
    name: "Nổ Tung Phép Thuật",
    description: "Khống chế — áp Stun 1 lượt lên 1 địch + 120% MAG. Nếu mục tiêu đang có buff, sát thương +50%.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.2, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Phép Nổ" } },
    ],
    tier: 2 as const,
  },
  spellMirror: {
    id: "spellMirror",
    name: "Gương Phản Phép",
    description: "Tạo lá chắn 80% MAG phản lại toàn bộ phép magic nhận được trong 2 lượt tiếp theo.",
    cooldown: 5,
    targeting: "self" as const,
    effects: [
      { status: { kind: "shield" as const, value: 0.20, turns: 2, name: "Gương Phép" } },
    ],
    tier: 2 as const,
  },
  // OTTO bonus skills
  immovableStance: {
    id: "immovableStance",
    name: "Tư Thế Bất Động",
    description: "2 lượt không thể bị knockback, stun, hay giảm chỉ số. Nhận -30% sát thương. Phản đòn 40% ATK với mọi đòn vật lý nhận.",
    cooldown: 5,
    targeting: "self" as const,
    effects: [
      { status: { kind: "defUp" as const, value: 30, turns: 2, name: "Tư Thế Sắt" } },
    ],
    tier: 2 as const,
  },
  fortressBreaker: {
    id: "fortressBreaker",
    name: "Thành Trì Sụp Đổ",
    description: "Dùng khiên tấn công — 180% ATK chân thực. Nếu địch có DEF > 100, gây thêm 1% HP tối đa của địch như true damage.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 4.5, stat: "atk" as const, type: "true" as const } }],
    tier: 3 as const,
  },
  // ZARA bonus skills
  smokeBomb: {
    id: "smokeBomb",
    name: "Bom Khói",
    description: "Ném bom khói — bản thân ẩn thân 1 lượt (không thể bị nhắm đơn mục tiêu, giảm 40% sát thương AoE). Toàn bộ địch giảm ACC 35% trong 2 lượt.",
    cooldown: 4,
    targeting: "self" as const,
    effects: [],
    tier: 2 as const,
  },
  venomBlade: {
    id: "venomBlade",
    name: "Lưỡi Độc Nha",
    description: "Tẩm độc lưỡi dao — 3 đòn 90% ATK mỗi đòn. Mỗi đòn có 60% áp Poison 2 lượt. Hút 30% sát thương gây ra.",
    cooldown: 5,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 3.15, stat: "atk" as const, type: "physical" as const, hits: 3 } },
      { status: { kind: "poison" as const, value: 28, turns: 2, name: "Nọc Độc" } },
    ],
    tier: 3 as const,
  },
  // THALAS bonus skills
  infernalCore: {
    id: "infernalCore",
    name: "Lõi Địa Ngục",
    description: "Bùng cháy từ bên trong — 200% MAG lên 1 địch. Nếu địch đang Burn, tăng +40% sát thương và lan 130% MAG sang địch kề.",
    cooldown: 5,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 7.0, stat: "mag" as const, type: "magic" as const } }],
    tier: 3 as const,
  },
  glacialTrap: {
    id: "glacialTrap",
    name: "Bẫy Băng Sơn",
    description: "Cài bẫy — gây 125% MAG lạnh + giảm 40% SPD 3 lượt; địch đánh bản thân lần tới nhận 115% MAG lạnh phản lại.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.4, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "spdDown" as const, value: 40, turns: 3, name: "Băng Chậm" } },
    ],
    tier: 2 as const,
  },
  // RAVI bonus skills
  tigerPounce: {
    id: "tigerPounce",
    name: "Hổ Vồ Mồi",
    description: "Nhảy vào địch thấp máu nhất — 180% ATK + hút 25% sát thương (khi có ≥2 địch, gầm vang 63% ATK AoE & -20% ATK 2 lượt). Nếu địch chết, ngay lập tức hành động thêm 1 lần.",
    cooldown: 4,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 6.3, stat: "atk" as const, type: "physical" as const } }],
    tier: 3 as const,
  },
  woundDeepen: {
    id: "woundDeepen",
    name: "Xé Toạc Vết Thương",
    description: "Xé rộng vết chảy máu — nếu địch đang Bleed, đòn này gây 160% ATK và bleed nổ tung (gây ngay 3 lượt còn lại).",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [{ damage: { scale: 5.6, stat: "atk" as const, type: "physical" as const } }],
    tier: 2 as const,
  },
  // EMBER bonus skills
  scatterBomb: {
    id: "scatterBomb",
    name: "Bom Nổ Văng",
    description: "Bắn bom nổ mảnh — 156% ATK lên tất cả địch, -25% DEF 2 lượt và 70% nhận thêm Bleed 2 lượt.",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 5.45, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "defDown" as const, value: 25, turns: 2, name: "Mảnh Vỡ Giáp" } },
      { status: { kind: "bleed" as const, value: 40, turns: 2, name: "Mảnh Bom" } },
    ],
    tier: 2 as const,
  },
  deadEyeShot: {
    id: "deadEyeShot",
    name: "Mắt Chết",
    description: "Ngắm kỹ (giảm 15% SPD) rồi bắn phát chí tử: 260% ATK chân thực.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 6.5, stat: "atk" as const, type: "true" as const } }],
    tier: 3 as const,
  },
  // AELINOR bonus skills
  prayerShield: {
    id: "prayerShield",
    name: "Khiên Cầu Nguyện",
    description: "Trao khiên thiêng cho đồng minh ít máu nhất: Hấp thụ 35% HP tối đa, +25% DEF (3 lượt) và hồi 10% HP.",
    cooldown: 4,
    targeting: "ally" as const,
    effects: [
      { status: { kind: "shield" as const, value: 0.35, turns: 3, name: "Khiên Cầu" } },
      { status: { kind: "defUp" as const, value: 25, turns: 3, name: "Phước Khiên" } },
      { heal: { scale: 0.10, stat: "hp" as const } },
    ],
    tier: 2 as const,
  },
  moonlightSurge: {
    id: "moonlightSurge",
    name: "Vầng Trăng Bùng Nổ",
    description: "Kêu gọi ánh trăng — gây 90% MAG lên toàn địch, hồi 25% HP & Khiên 15% HP toàn đội, +15% SPD 2 lượt, +30% MAG bản thân và thanh tẩy 1 debuff.",
    cooldown: 6,
    targeting: "all-allies" as const,
    ultimate: true as const,
    effects: [
      { heal: { scale: 0.25, stat: "hp" as const } },
      { status: { kind: "shield" as const, value: 0.15, turns: 2, name: "Khiên Ánh Trăng" } },
      { status: { kind: "spdUp" as const, value: 15, turns: 2, name: "Ánh Trăng" } },
      { cleanse: true },
    ],
    tier: 3 as const,
  },
  // KAEL bonus skills
  thunderMantle: {
    id: "thunderMantle",
    name: "Áo Giáp Sấm",
    description: "Bao phủ bản thân bằng sét — mọi kẻ địch tấn công nhận 80% MAG sát thương phản ngược. Kéo dài 3 lượt.",
    cooldown: 5,
    targeting: "self" as const,
    effects: [
      { status: { kind: "defUp" as const, value: 20, turns: 3, name: "Sấm Giáp" } },
    ],
    tier: 2 as const,
  },
  stormjudgment: {
    id: "stormjudgment",
    name: "Phán Xét Sấm Thiên",
    description: "Triệu hồi sấm từ trời — 250% ATK+MAG hỗn hợp lên 1 địch. Áp Stun 1 lượt. Nếu địch đang Stun, sát thương +80%.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 6.25, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Phán Xét" } },
    ],
    tier: 3 as const,
  },
  // NYX bonus skills
  nightmareStep: {
    id: "nightmareStep",
    name: "Bước Ác Mộng",
    description: "Thoát vào bóng tối — vô hình 1 lượt + SPD +50%. Đòn kế tiếp sau vô hình đảm bảo crit và +80% ATK.",
    cooldown: 4,
    targeting: "self" as const,
    effects: [
      { status: { kind: "spdUp" as const, value: 50, turns: 1, name: "Bóng Đêm" } },
    ],
    tier: 2 as const,
  },
  soulHarvest: {
    id: "soulHarvest",
    name: "Thu Hoạch Linh Hồn",
    description: "Mỗi kẻ địch đã chết trong trận: bản thân tăng 15% ATK vĩnh viễn (tối đa 5 lần). Kích hoạt ngay và khi địch ngã.",
    cooldown: 4,
    targeting: "self" as const,
    effects: [],
    tier: 1 as const,
    special: true as const,
  },
  // OZRIC bonus skills
  frozenField: {
    id: "frozenField",
    name: "Cánh Đồng Đóng Băng",
    description: "Đóng băng toàn bộ chiến trường 2 lượt: tất cả địch giảm SPD 50% và nhận thêm 25% sát thương phép.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    effects: [
      { status: { kind: "spdDown" as const, value: 50, turns: 2, name: "Đồng Băng" } },
    ],
    tier: 3 as const,
  },
  absoluteZero: {
    id: "absoluteZero",
    name: "Tuyệt Đối Không",
    description: "Lạnh tuyệt đối — 1 địch bị Stun 2 lượt hoàn toàn + 220% MAG. Cooldown giảm 2 nếu địch chết.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 7.7, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "stun" as const, value: 2, turns: 2, name: "Đóng Băng Tuyệt Đối" } },
    ],
    tier: 3 as const,
  },
  // VEX bonus skills
  nanotechStrike: {
    id: "nanotechStrike",
    name: "Đòn Nano Công Nghệ",
    description: "Tiêm nano vào địch — 120% ATK. Mỗi lượt sau địch mất 5% HP tối đa (không thể chết từ hiệu ứng này, 4 lượt).",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 2.5, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "poison" as const, value: 40, turns: 4, name: "Nano Ký Sinh" } },
    ],
    tier: 2 as const,
  },
  overclock: {
    id: "overclock",
    name: "Quá Tải Hệ Thống",
    description: "Ép CPU — ATK tăng 60%, SPD tăng 40% trong 3 lượt. Sau đó -20% ATK lượt thứ 4 (quá nhiệt).",
    cooldown: 6,
    ultimate: true,
    targeting: "self" as const,
    effects: [
      // FIX v44: atkUp 60→40% để không overflow khi stack với bloodFrenzy/dragonRoar
      { status: { kind: "atkUp" as const, value: 40, turns: 3, name: "Quá Tải" } },
      { status: { kind: "spdUp" as const, value: 40, turns: 3, name: "Tốc Độ Cao" } },
      { status: { kind: "atkDown" as const, value: 20, turns: 4, name: "Quá Nhiệt" } },
    ],
    tier: 2 as const,
  },
  // MORGATH bonus skills
  soulChain: {
    id: "soulChain",
    name: "Xích Linh Hồn",
    description: "Xiềng 1 địch bằng linh hồn cổ — địch đó mất 30% ATK và bị buộc phải tấn công Morgath trong 2 lượt.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { status: { kind: "atkDown" as const, value: 30, turns: 2, name: "Xích Hồn" } },
    ],
    tier: 2 as const,
  },
  graveTide: {
    id: "graveTide",
    name: "Sóng Lăng Mộ",
    description: "Gọi sóng xác chết — 150% ATK chân thực lên tất cả địch. Mỗi địch chết trong trận: Morgath hồi thêm 5% HP tối đa.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 3.75, stat: "atk" as const, type: "true" as const } }],
    tier: 3 as const,
  },
  // SERAPHINE bonus skills
  holyBarrier: {
    id: "holyBarrier",
    name: "Hàng Rào Thánh",
    description: "Tạo hàng rào thiêng — toàn đội nhận khiên 20% HP tối đa. Nếu địch dùng Ultimate, khiên nhân đôi.",
    cooldown: 5,
    targeting: "all-allies" as const,
    effects: [
      { status: { kind: "shield" as const, value: 0.25, turns: 3, name: "Hàng Rào Thánh" } },
    ],
    tier: 2 as const,
  },
  divineStrike: {
    id: "divineStrike",
    name: "Đòn Thần Thánh",
    description: "Thiên thần trừng phạt — 200% MAG chân thực lên 1 địch. Nếu địch HP < 50%, gây thêm 150% MAG + heal đồng đội yếu nhất 25% HP.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 4.25, stat: "mag" as const, type: "true" as const } }],
    tier: 3 as const,
  },
  // DRAKTHAR bonus skills
  dragonScaleMoult: {
    id: "dragonScaleMoult",
    name: "Lột Xác Rồng",
    description: "Lột lớp vảy — hồi sinh 20% HP. Trong 2 lượt tiếp theo nhận -50% sát thương. Khi hiệu ứng hết, vảy mới +15% DEF vĩnh viễn (tối đa 3 lần).",
    cooldown: 6,
    targeting: "self" as const,
    effects: [
      { heal: { scale: 0.06, stat: "hp" as const } },
      { status: { kind: "defUp" as const, value: 50, turns: 2, name: "Vảy Rồng Mới" } },
    ],
    tier: 2 as const,
  },
  ancientDragonRoar: {
    id: "ancientDragonRoar",
    name: "Tiếng Gầm Thái Cổ",
    description: "Gầm vang trời — toàn bộ địch giảm 40% ATK và DEF trong 3 lượt. Toàn đội tăng 25% ATK trong 3 lượt.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { status: { kind: "atkDown" as const, value: 40, turns: 3, name: "Sợ Hãi" } },
      { status: { kind: "defDown" as const, value: 40, turns: 3, name: "Lung Lay" } },
    ],
    tier: 3 as const,
  },
  // VELKA bonus skills
  undeadArmy: {
    id: "undeadArmy",
    name: "Đội Quân Tử Thi",
    description: "Triệu xác chết đồng đội đã ngã — mỗi đồng minh chết tăng 20% MAG và hút thêm 5% sinh lực cho Velka trong trận này.",
    cooldown: 4,
    targeting: "self" as const,
    effects: [
      { status: { kind: "atkUp" as const, value: 20, turns: 4, name: "Quân Đội Tử Thi" } },
    ],
    tier: 2 as const,
  },
  doomCurse: {
    id: "doomCurse",
    name: "Lời Nguyền Tử Thần",
    description: "Nguyền 1 địch: áp Độc nặng 4 lượt và giảm ATK 30% trong 4 lượt. Địch không thể hồi phục khi mang nguyền.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [
      { status: { kind: "poison" as const, value: 80, turns: 4, name: "Lời Nguyền" } },
      { status: { kind: "atkDown" as const, value: 30, turns: 4, name: "Suy Yếu Nguyền" } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  // SILVANIR bonus skills
  starRain: {
    id: "starRain",
    name: "Mưa Sao Băng",
    description: "Bắn 8 tên sao — mỗi tên 45% ATK ngẫu nhiên lên địch bất kỳ. Mỗi crit tăng SPD bản thân 5% (lượt này).",
    cooldown: 5,
    targeting: "all-enemies" as const,
    effects: [{ damage: { scale: 1.57, stat: "atk" as const, type: "physical" as const, hits: 8 } }],
    tier: 2 as const,
  },
  constellationArrow: {
    id: "constellationArrow",
    name: "Tên Chòm Sao",
    description: "Bắn qua tất cả thực tại — 350% ATK chân thực lên 1 địch. Không thể né, không thể chặn. Cooldown giảm 1 mỗi khi địch chết trong trận.",
    cooldown: 7,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 5.75, stat: "atk" as const, type: "true" as const } }],
    tier: 3 as const,
  },
  // KAZUMI bonus skills
  mirrorKill: {
    id: "mirrorKill",
    name: "Giết Bóng Gương",
    description: "Tạo phân thân — đánh cùng mục tiêu 2 lần đồng thời, mỗi đòn 90% ATK. Đòn thứ 2 không thể bị né.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [{ damage: { scale: 3.15, stat: "atk" as const, type: "physical" as const, hits: 2 } }],
    tier: 2 as const,
  },
  rainDeath: {
    id: "rainDeath",
    name: "Vũ Khúc Lưỡi Mưa",
    description: "Hoà vào cơn mưa — đánh cả đội địch 1 lần 120% ATK. Nếu bất kỳ địch nào chết, Kazumi ẩn thân 1 lượt ngay sau.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [{ damage: { scale: 4.2, stat: "atk" as const, type: "physical" as const } }],
    tier: 3 as const,
  },

  // ============================================================
  // FLOREN WALKER (h_florenwalker) skills
  // ============================================================
  florenJab: {
    id: "florenJab",
    name: "Tam Tiêm Liên Hoàn",
    description: "Chọc 3 phát liên tiếp vào 1 mục tiêu, mỗi phát gây 84% ATK sát thương vật lý (tổng 252% ATK).",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [{ damage: { scale: 2.95, stat: "atk" as const, type: "physical" as const, hits: 3 } }],
    tier: 1 as const,
  },
  florenSlash: {
    id: "florenSlash",
    name: "Đại Trảm Hủy Diệt",
    description: "Chém 1 địch gây 110% ATK sát thương chuẩn + thêm 1% HP tối đa của địch như sát thương chân thực. Sát thương bonus scale theo ATK bản thân (mỗi 100 ATK vượt 200, +0.5% HP tối đa thêm, tối đa 5%).",
    cooldown: 5,
    targeting: "enemy" as const,
    effects: [{ damage: { scale: 2.38, stat: "atk" as const, type: "true" as const } }],
    tier: 2 as const,
  },
  florenImmunity: {
    id: "florenImmunity",
    name: "Miễn Nhiệm Tuyệt Đối",
    description: "Bản thân miễn nhiễm mọi hiệu ứng khống chế (Stun, Slow, Silence) và tăng ATK 40% trong 4 lượt.",
    cooldown: 6,
    targeting: "self" as const,
    ultimate: true as const,
    effects: [
      { status: { kind: "atkUp" as const, value: 40, turns: 4, name: "Miễn Nhiệm", target: "self" as const } },
    ],
    tier: 3 as const,
  },

  // ============================================================
  // KSAN — DẠNG KHIÊN (Shield Form)
  // ============================================================
  ksanThethy: {
    id: "ksanThethy",
    name: "Thế Thủ",
    description: "Buff bản thân + tướng cùng hàng 120% DEF và 30% HP tối đa trong 3 round. CD 4 round.",
    cooldown: 4,
    targeting: "self" as const,
    effects: [
      { status: { kind: "defUp" as const, value: 120, turns: 3, name: "Thế Thủ", target: "self" as const } },
    ],
    tier: 1 as const,
    special: true as const,
  },
  ksanAnhHungKhien: {
    id: "ksanAnhHungKhien",
    name: "Anh Hùng Khiên",
    description: "Lao đến choáng 2 kẻ địch ngẫu nhiên bất kể hàng trong 3 lượt hành động, không thể né. CD 5 round.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    effects: [
      { status: { kind: "stun" as const, value: 0, turns: 3, name: "Anh Hùng Khiên — Choáng", target: "all-enemies" as const } },
    ],
    tier: 2 as const,
    special: true as const,
  },
  ksanBucTuongPhongHo: {
    id: "ksanBucTuongPhongHo",
    name: "Bức Tường Phòng Hộ",
    description: "Buff bản thân + 2 đồng minh thấp máu nhất 60% DEF, 30% EVA trong 3 round.",
    cooldown: 5,
    targeting: "self" as const,
    effects: [
      { status: { kind: "defUp" as const, value: 60, turns: 3, name: "Bức Tường Phòng Hộ", target: "self" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  ksanKhienThanh: {
    id: "ksanKhienThanh",
    name: "Khiên Thánh",
    description: "Tạo Bức Tường Thánh — hấp thụ toàn bộ sát thương nhận vào của team bằng giáp ảo 60% HP Ksan. Tường tồn tại 3 round hoặc đến khi vỡ.",
    cooldown: 7,
    targeting: "self" as const,
    ultimate: true as const,
    effects: [
      { status: { kind: "shield" as const, value: 0.6, turns: 3, name: "Khiên Thánh", target: "self" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },

  // ============================================================
  // KSAN — DẠNG KIẾM (Sword Form)
  // ============================================================
  ksanInovar: {
    id: "ksanInovar",
    name: "Inovar",
    description: "Lao chém 2 mục tiêu ngẫu nhiên, mỗi mục tiêu chịu 190% Công cơ bản sát thương chuẩn (DEF + 30% HP tối đa, không thể chí mạng), có thể hút máu. CD 2 round.",
    cooldown: 2,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 1.9, stat: "def" as const, type: "true" as const } },
    ],
    tier: 1 as const,
    special: true as const,
  },
  ksanChanBoDe: {
    id: "ksanChanBoDe",
    name: "Chan Bố Đê",
    description: "Tấn công tinh thần 3 kẻ địch nhiều máu nhất, gây 150% Công cơ bản sát thương chuẩn và giảm 20% toàn bộ chỉ số trong 3 lượt — không thể thanh tẩy. CD 4 round.",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 1.5, stat: "def" as const, type: "true" as const } },
      { status: { kind: "defDown" as const, value: 20, turns: 3, name: "Chan Bố Đê — Yếu Thủ", target: "all-enemies" as const } },
      { status: { kind: "atkDown" as const, value: 20, turns: 3, name: "Chan Bố Đê — Yếu Công", target: "all-enemies" as const } },
      { status: { kind: "spdDown" as const, value: 20, turns: 3, name: "Chan Bố Đê — Yếu Tốc", target: "all-enemies" as const } },
    ],
    tier: 2 as const,
    special: true as const,
  },
  ksanDapVoNitro: {
    id: "ksanDapVoNitro",
    name: "Đập Vỡ Nitro",
    description: "Dồn toàn bộ kiếm khí đập xuống toàn đội địch gây 300% Công cơ bản sát thương chuẩn (không thể chí mạng). CD 5 round.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 3.0, stat: "def" as const, type: "true" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },

  // ============================================================
  // 🏴‍☠️ CƯỚP BIỂN (PIRATE) SKILLS
  // ============================================================
  cutlassSlash: {
    id: "cutlassSlash",
    name: "Chém Kiếm Cong",
    description: "Chém cong 140% ATK vật lý. Nếu crit, tích ngay 1 Doubloon thêm.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [{ damage: { scale: 4.9, stat: "atk" as const, type: "physical" as const } }],
    tier: 1 as const,
  },
  cannonBlast: {
    id: "cannonBlast",
    name: "Khai Hỏa Pháo Hạm",
    description: "Bắn đạn pháo 164% ATK True vào 1 địch. Sóng xung kích gây 134% ATK vật lý lên các địch còn lại. Áp -20% DEF 2 lượt.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.1, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "defDown" as const, value: 20, turns: 2, name: "Giáp Bể" } },
    ],
    tier: 2 as const,
  },
  grapplingHook: {
    id: "grapplingHook",
    name: "Móc Câu Cướp Tàu",
    description: "Phóng móc câu — Stun 1 địch 1 lượt rồi chém 120% ATK. Nếu địch đang có buff, cướp 1 buff ngẫu nhiên 2 lượt.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.2, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Móc Câu Trói" } },
    ],
    tier: 2 as const,
  },
  powderKeg: {
    id: "powderKeg",
    name: "✦ Thùng Thuốc Súng",
    description: "Tối thượng — Ném thùng thuốc súng gây 145% ATK AoE toàn địch + Burn 25% ATK/lượt trong 3 lượt.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 5.05, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "burn" as const, value: 55, turns: 3, name: "Lửa Thuốc Súng" } },
    ],
    tier: 3 as const,
  },
  drunkenBrawl: {
    id: "drunkenBrawl",
    name: "✦ Đánh Nhau Say Rượu",
    description: "Tối thượng — Múa kiếm 5 đòn x60% ATK vào địch ngẫu nhiên. Mỗi đòn crit có 40% đánh thêm đòn phụ 35% ATK.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 2.1, stat: "atk" as const, type: "physical" as const, hits: 5 } },
    ],
    tier: 3 as const,
  },
  plunderAll: {
    id: "plunderAll",
    name: "✦ Cướp Sạch Toàn Đội",
    description: "Cướp TẤT CẢ buff địch cho toàn đội 3 lượt. Sau đó đánh 220% ATK True vào địch mạnh nhất. Mỗi buff cướp = +10 ATK vĩnh viễn toàn đội.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 5.5, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "atkUp" as const, value: 40, turns: 3, name: "Chiến Lợi Phẩm", target: "all-allies" as const } },
      { status: { kind: "defDown" as const, value: 40, turns: 3, name: "Bị Cướp" } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  blackFlag: {
    id: "blackFlag",
    name: "✦ Cờ Đen Thần Chết",
    description: "Kéo cờ đen — toàn địch giảm 35% ATK/MAG trong 4 lượt. Mỗi crit của Cướp Biển trong 4 lượt đó tích thêm 2 Doubloon. Bản thân +50% SPD 1 lượt.",
    cooldown: 7,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { status: { kind: "atkDown" as const, value: 35, turns: 4, name: "Bóng Cờ Đen" } },
      { status: { kind: "spdUp" as const, value: 50, turns: 1, name: "Thoát Xác", target: "self" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  pirateKingDive: {
    id: "pirateKingDive",
    name: "✦ Lặn Của Hải Vương",
    description: "Nhảy xuống đại dương rồi trồi lên — 400% ATK True vào địch HP cao nhất, phá mọi khiên. Nếu kill: hồi toàn HP bản thân + toàn đội +30% ATK còn lại trận.",
    cooldown: 7,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 10.0, stat: "atk" as const, type: "true" as const } },
      // FIX v44: turns 99→5 — atkUp vĩnh viễn (+30% stacks với mọi buff khác vô hạn)
      { status: { kind: "atkUp" as const, value: 30, turns: 5, name: "Vương Hải", target: "self" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  maelstromBomb: {
    id: "maelstromBomb",
    name: "✦ Bom Xoáy Đại Dương",
    description: "Tạo lốc nước — Stun toàn địch 1 lượt, nổ tung 300% ATK AoE. Địch đang stun nhận thêm 80% sát thương. Toàn đội Cướp Biển +25% SPD trong 3 lượt.",
    cooldown: 7,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 7.5, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Xoáy Đại Dương" } },
      { status: { kind: "spdUp" as const, value: 25, turns: 3, name: "Bão Biển", target: "all-allies" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },

  // ============================================================
  // 🧜 NHÂN NGƯ (MERFOLK) SKILLS
  // ============================================================
  tidalStrike: {
    id: "tidalStrike",
    name: "Đòn Triều Dâng",
    description: "Đánh kèm sóng biển — 131% MAG phép + hồi bản thân 3% HP. Tích 1 Triều thêm.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.6, stat: "mag" as const, type: "magic" as const } },
      { heal: { scale: 0.03, stat: "hp" as const } },
    ],
    tier: 1 as const,
  },
  coralBarrier: {
    id: "coralBarrier",
    name: "Tường San Hô",
    description: "Khiên 30% HP toàn đội 2 lượt. Địch phá khiên nhận phản đòn 45% MAG. +30% DEF 2 lượt. Tích 2 Triều.",
    cooldown: 5,
    targeting: "all-allies" as const,
    effects: [
      { status: { kind: "shield" as const, value: 0.30, turns: 2, name: "San Hô Thần" } },
      { status: { kind: "defUp" as const, value: 30, turns: 2, name: "Giáp Biển", target: "all-allies" as const } },
    ],
    tier: 2 as const,
  },
  inkCloud: {
    id: "inkCloud",
    name: "Màn Mực Đen",
    description: "Phun mực bạch tuộc — toàn địch -40% ACC và -20% DEF trong 3 lượt. Địch bị mù nhận thêm 30% sát thương phép. Tích 1 Triều.",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { status: { kind: "spdDown" as const, value: 20, turns: 3, name: "Mù Mực" } },
      { status: { kind: "defDown" as const, value: 20, turns: 3, name: "Ngập Mực" } },
    ],
    tier: 2 as const,
  },
  abyssalSong: {
    id: "abyssalSong",
    name: "Khúc Ca Vực Sâu",
    description: "Tiếng hát vực sâu — Stun 1 lượt 3 địch ngẫu nhiên + hồi 15% HP toàn đội. Mỗi địch Stun tích 1 Triều cho đội.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    effects: [
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Mê Hát" } },
      { heal: { scale: 0.045, stat: "hp" as const } },
    ],
    tier: 2 as const,
  },
  deepCurrentDash: {
    id: "deepCurrentDash",
    name: "Lao Theo Hải Lưu",
    description: "Phóng theo dòng hải lưu — 180% ATK vật lý + Poison 55/lượt 3 lượt. Bản thân +30% SPD 2 lượt. Tích 1 Triều.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 6.3, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "poison" as const, value: 55, turns: 3, name: "Độc Muối" } },
      { status: { kind: "spdUp" as const, value: 30, turns: 2, name: "Hải Lưu", target: "self" as const } },
    ],
    tier: 2 as const,
  },
  scaleArmorBuff: {
    id: "scaleArmorBuff",
    name: "Giáp Vảy Hải Long",
    description: "Phủ vảy rồng biển — DEF+RES +60% trong 3 lượt. Mỗi đòn nhận hồi 5% HP tối đa. Tích 2 Triều.",
    cooldown: 5,
    targeting: "self" as const,
    effects: [
      { status: { kind: "defUp" as const, value: 60, turns: 3, name: "Vảy Long Hải" } },
      { status: { kind: "regen" as const, value: 0.05, turns: 3, name: "Tái Sinh Vảy" } },
    ],
    tier: 2 as const,
  },
  tsunamiRoar: {
    id: "tsunamiRoar",
    name: "✦ Sóng Thần Phẫn Nộ",
    description: "Giải phóng toàn Triều — mỗi Triều = +20% MAG bonus (tối đa +200%). Gây 250%+bonus MAG AoE + hồi 20% HP toàn đội. Nếu ≥8 Triều: Stun toàn địch 1 lượt.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 8.75, stat: "mag" as const, type: "magic" as const } },
      { heal: { scale: 0.06, stat: "hp" as const } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Sóng Cuốn" } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  seaSerpentSummon: {
    id: "seaSerpentSummon",
    name: "✦ Triệu Hồi Rắn Biển Cổ Đại",
    description: "Gọi Leviathan — rắn biển quét toàn địch 3 lần 120% MAG True/lần + Poison nặng 70/lượt 5 lượt toàn địch. Toàn đội Nhân Ngư +40% DEF 3 lượt.",
    cooldown: 7,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 2.5, stat: "mag" as const, type: "true" as const } },
      { status: { kind: "poison" as const, value: 70, turns: 5, name: "Nọc Leviathan" } },
      { status: { kind: "defUp" as const, value: 40, turns: 3, name: "Giáp Rắn Biển", target: "all-allies" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  tidalResurgence: {
    id: "tidalResurgence",
    name: "✦ Hồi Sinh Đại Triều",
    description: "Nhân Ngư hợp lực — hồi sinh 1 đồng minh đã ngã với 35% HP, hồi 25% HP toàn đội sống, giảm 35% sát thương nhận 3 lượt. Tích đầy Triều ngay lập tức.",
    cooldown: 8,
    targeting: "all-allies" as const,
    ultimate: true as const,
    effects: [
      { heal: { scale: 0.25, stat: "hp" as const } },
      { status: { kind: "defUp" as const, value: 35, turns: 3, name: "Trường Sóng" } },
      { status: { kind: "regen" as const, value: 0.08, turns: 3, name: "Triều Hồi" } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  depthChargeStrike: {
    id: "depthChargeStrike",
    name: "✦ Đòn Bom Tầng Sâu",
    description: "Lặn xuống vực sâu rồi bắn lên — 225% ATK True vào 1 địch, phá khiên và giảm 50% DEF 3 lượt. Hồi bản thân 12% HP, tích 5 Triều, giảm 1 CD khi hạ gục.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 5.0, stat: "atk" as const, type: "true" as const } },
      { heal: { scale: 0.12, stat: "hp" as const } },
      { status: { kind: "defDown" as const, value: 50, turns: 3, name: "Vỡ Giáp Tầng Sâu" } },
    ],
    tier: 3 as const,
    special: true as const,
  },

  // ============================================================
  // ⚓ HẢI QUÂN (NAVY) SKILLS
  // ============================================================
  disciplinedStrike: {
    id: "disciplinedStrike",
    name: "Đòn Kỷ Luật",
    description: "150% ATK vật lý. Nếu đứng sau 1 tank Hải Quân, +40% sát thương. Sau đòn: toàn đội +10% DEF 2 lượt.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 5.25, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "defUp" as const, value: 10, turns: 2, name: "Đội Hình", target: "all-allies" as const } },
    ],
    tier: 1 as const,
  },
  broadsideCannon: {
    id: "broadsideCannon",
    name: "Pháo Mạn Tàu",
    description: "Bắn pháo từ sườn tàu — 95% ATK ×3 địch ngẫu nhiên, mỗi đạn giảm -12% DEF (2 lượt) và 25% Stun 1 lượt.",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 3.32, stat: "atk" as const, type: "physical" as const, hits: 3 } },
      { status: { kind: "defDown" as const, value: 12, turns: 2, name: "Giáp Bể Pháo" } },
    ],
    tier: 2 as const,
  },
  navalBlockade: {
    id: "navalBlockade",
    name: "Phong Tỏa Hải Cảng",
    description: "Dàn trận phong tỏa — toàn địch -35% SPD 3 lượt + không thể dùng Ultimate 1 lượt. Toàn đội +20% DEF.",
    cooldown: 5,
    targeting: "all-enemies" as const,
    effects: [
      { status: { kind: "spdDown" as const, value: 35, turns: 3, name: "Phong Tỏa" } },
      { status: { kind: "defUp" as const, value: 20, turns: 3, name: "Trận Phong Tỏa", target: "all-allies" as const } },
    ],
    tier: 2 as const,
  },
  ironDiscipline: {
    id: "ironDiscipline",
    name: "Kỷ Luật Thép",
    description: "Hô lệnh toàn quân — toàn đội +30% ATK và +25% DEF 3 lượt. Bản thân hồi 20% HP. Kích hoạt ngay 1 Volley Pháo Hạm miễn phí.",
    cooldown: 6,
    targeting: "all-allies" as const,
    effects: [
      { status: { kind: "atkUp" as const, value: 30, turns: 3, name: "Lệnh Xung Trận" } },
      { status: { kind: "defUp" as const, value: 25, turns: 3, name: "Giáp Kỷ Luật" } },
      { status: { kind: "shield" as const, value: 0.2, turns: 2, name: "Khiên Đô Đốc" } },
    ],
    tier: 2 as const,
  },
  anchorSmash: {
    id: "anchorSmash",
    name: "Đập Mỏ Neo",
    description: "Quật mỏ neo khổng lồ — 200% ATK True lên 1 địch, -50% DEF 3 lượt, Stun 1 lượt. Không thể né hay chặn.",
    cooldown: 5,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.25, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "defDown" as const, value: 50, turns: 3, name: "Giáp Vỡ Neo" } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Choáng Neo" } },
    ],
    tier: 2 as const,
  },
  fullBroadside: {
    id: "fullBroadside",
    name: "✦ Toàn Lực Khai Hỏa",
    description: "Toàn bộ tàu chiến đồng loạt bắn — 4 loạt x110% ATK vật lý vào địch ngẫu nhiên, sau đó 180% ATK True vào địch HP cao nhất và -30% DEF toàn địch 3 lượt.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 3.85, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "defDown" as const, value: 30, turns: 3, name: "Bị Pháo Tàn Phá" } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  admiralCommand: {
    id: "admiralCommand",
    name: "✦ Lệnh Đô Đốc Tổng Tấn Công",
    description: "Đô Đốc ra lệnh: toàn đội +60% ATK và +70% SPD 2 lượt. Bản thân đánh 280% ATK True vào địch mạnh nhất. Toàn đội miễn CC 2 lượt.",
    cooldown: 7,
    targeting: "all-allies" as const,
    ultimate: true as const,
    effects: [
      // FIX v44: atkUp 60→40%, spdUp 70→40% — tránh Hải Quân burst 2× damage trong 2 lượt
      { status: { kind: "atkUp" as const, value: 40, turns: 2, name: "Lệnh Tổng Công" } },
      { status: { kind: "spdUp" as const, value: 40, turns: 2, name: "Xung Trận Toàn Quân" } },
      { damage: { scale: 7.0, stat: "atk" as const, type: "true" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  siegeBombardment: {
    id: "siegeBombardment",
    name: "✦ Pháo Kích Vây Hãm",
    description: "Gọi hạm đội pháo kích — 5 vòng pháo x120% ATK True toàn địch. Mỗi vòng địch -10% DEF thêm (tối đa -50%). Toàn đội +30% ATK còn lại trận.",
    cooldown: 7,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 2.5, stat: "atk" as const, type: "true" as const } },
      // FIX v44: turns 99→5 — debuff/buff vĩnh viễn stack không giới hạn
      { status: { kind: "defDown" as const, value: 40, turns: 5, name: "Giáp Pháo Kích" } },
      { status: { kind: "atkUp" as const, value: 30, turns: 5, name: "Hào Khí Chiến Thắng", target: "all-allies" as const } },
    ],
    tier: 3 as const,
    special: true as const,
  },
  navalRamming: {
    id: "navalRamming",
    name: "✦ Húc Tàu Tử Thần",
    description: "Đâm mũi tàu thép vào địch — 180% ATK True + thêm 4% HP tối đa địch (tối đa 2× DEF), phá mọi khiên, -45% DEF 3 lượt + Stun 1 lượt.",
    cooldown: 6,
    targeting: "enemy" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 4.5, stat: "atk" as const, type: "true" as const } },
      { status: { kind: "defDown" as const, value: 45, turns: 3, name: "Giáp Vỡ Va Chạm" } },
      { status: { kind: "stun" as const, value: 1, turns: 1, name: "Choáng Đâm Tàu" } },
    ],
    tier: 3 as const,
    special: true as const,
  },

  // ============================================================
  // RARE HERO KIT OVERHAUL SKILLS (Wave 1)
  // ============================================================
  ricochetSlug: {
    id: "ricochetSlug",
    name: "Đạn Xuyên Nảy",
    description: "Bắn đạn nặng 103% ATK (+20% Chí mạng), phá 25% DEF 2 lượt và nảy sang tối đa 3 địch khác gây 123% ATK kèm -20% DEF 2 lượt.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 3.6, stat: "atk" as const, type: "physical" as const } },
      { status: { kind: "defDown" as const, value: 25, turns: 2, name: "Đạn Xuyên Giáp" } },
    ],
    tier: 2 as const,
  },
  soulSiphon: {
    id: "soulSiphon",
    name: "Hấp Hồn Kết Nối",
    description: "Rút sinh lực 1 địch gây 123% MAG phép, hồi máu đồng minh thấp % HP nhất bằng 60% sát thương + 16% HP tối đa (đồng minh khác hồi 7% HP; tự hồi 10% sát thương khi đánh đơn).",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 4.3, stat: "mag" as const, type: "magic" as const } },
      { heal: { scale: 0.16, stat: "hp" as const } },
    ],
    tier: 1 as const,
  },
  phantomShroud: {
    id: "phantomShroud",
    name: "Màn Sương Linh Hồn",
    description: "Che chở toàn đội bằng +28% Né (3 lượt), Khiên 30% HP (22% khi đánh đơn, 3 lượt), +20% ATK & DEF cho đồng minh (2 lượt), thanh tẩy 1 debuff và hồi 16% HP đồng đội (bản thân 5%).",
    cooldown: 4,
    targeting: "all-allies" as const,
    effects: [
      { heal: { scale: 0.16, stat: "hp" as const } },
      { status: { kind: "shield" as const, value: 0.30, turns: 3, name: "Màn Sương Linh Hồn" } },
      { cleanse: true },
    ],
    tier: 2 as const,
  },
  spiritRequiem: {
    id: "spiritRequiem",
    name: "✦ Khúc Chiêu Hồn",
    description: "Tối thượng — Gây 110% MAG lên toàn địch kèm giảm 30% ATK 2 lượt, đồng thời tăng +15% SPD và hồi 22% HP + 215% MAG cho toàn đội (5% HP khi đánh đơn).",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 3.85, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "atkDown" as const, value: 30, turns: 2, name: "Hồn Ca Tĩnh Lặng" } },
      { heal: { scale: 0.22, stat: "hp" as const } },
    ],
    tier: 3 as const,
  },
  blightDetonation: {
    id: "blightDetonation",
    name: "Bùng Phát Ô Uế",
    description: "150% MAG phép lên 1 địch, áp Độc 3 lượt và Giảm 50% Hồi Máu 2 lượt. Nếu địch đã có Độc, kích nổ ngay 1.5× sát thương Độc.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 5.25, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "poison" as const, value: 40, turns: 3, name: "Ô Uế Bùng Phát" } },
    ],
    tier: 2 as const,
  },
  necroticPulse: {
    id: "necroticPulse",
    name: "Xung Tử Khí",
    description: "Gây 149% MAG phép lên toàn địch (77% khi chỉ có 1 địch), giảm 25% ATK 2 lượt + Độc 3 lượt.",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 5.2, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "atkDown" as const, value: 25, turns: 2, name: "Tử Khí Suy Yếu" } },
      { status: { kind: "poison" as const, value: 36, turns: 3, name: "Độc Tử Khí" } },
    ],
    tier: 1 as const,
  },
  graveyardMiasma: {
    id: "graveyardMiasma",
    name: "✦ Chướng Khí Nghĩa Địa",
    description: "Tối thượng — 177% MAG lên toàn địch, áp Độc nặng 3 lượt và -30% RES 3 lượt.",
    cooldown: 6,
    targeting: "all-enemies" as const,
    ultimate: true as const,
    effects: [
      { damage: { scale: 6.2, stat: "mag" as const, type: "magic" as const } },
      { status: { kind: "poison" as const, value: 50, turns: 3, name: "Chướng Khí" } },
      { status: { kind: "resDown" as const, value: 30, turns: 3, name: "Mục Rữa" } },
    ],
    tier: 3 as const,
  },
  grapeShot: {
    id: "grapeShot",
    name: "Đạn Chùm Nổ",
    description: "Bắn 4 loạt đạn ria x67% ATK vật lý (50% khi chỉ có 1 địch) lên địch ngẫu nhiên, áp Cháy 2 lượt (địch đã Cháy nhận thêm 20% sát thương).",
    cooldown: 4,
    targeting: "all-enemies" as const,
    effects: [
      { damage: { scale: 2.35, stat: "atk" as const, type: "physical" as const, hits: 4 } },
      { status: { kind: "burn" as const, value: 35, turns: 2, name: "Cháy Đạn Chùm" } },
    ],
    tier: 2 as const,
  },
  riptideCleaver: {
    id: "riptideCleaver",
    name: "Trảm Sóng Dữ",
    description: "Chém 110% ATK vật lý (tối đa +20% theo % HP đã mất của bản thân), hồi 2% HP và tích 1 Triều.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 3.85, stat: "atk" as const, type: "physical" as const } },
      { heal: { scale: 0.02, stat: "hp" as const } },
    ],
    tier: 1 as const,
  },
  armorPiercingShell: {
    id: "armorPiercingShell",
    name: "Đạn Pháo Xuyên Giáp",
    description: "Bắn đạn xuyên giáp gây 72% ATK True lên 1 địch (+20% nếu địch đang Giảm Giáp), đồng thời xuyên qua trúng toàn bộ địch còn lại gây 140% ATK True & -25% DEF 2 lượt khi có ≥2 địch.",
    cooldown: 4,
    targeting: "enemy" as const,
    effects: [
      { damage: { scale: 1.8, stat: "atk" as const, type: "true" as const } },
    ],
    tier: 2 as const,
  },
})

// ============================================================
// PASSIVES — 3 tộc hệ mới
// ============================================================
Object.assign(PASSIVES, {
  // ── CƯỚP BIỂN ────────────────────────────────────────────────
  seaDogInstinct: {
    id: "seaDogInstinct",
    name: "🏴‍☠️ Bản Năng Chó Biển",
    description: "+6% ATK, +10% Crit. Mỗi lần crit tích 1 Doubloon (+2 ATK vĩnh viễn, tối đa 8). Khi kill địch, cướp 1 buff ngẫu nhiên của họ 3 lượt.",
    modifier: { atk: 0.06, crit: 10 },
    signatureId: "sea-dog-instinct",
  },
  captainsAura: {
    id: "captainsAura",
    name: "🏴‍☠️ Hào Quang Thuyền Trưởng",
    description: "+15% ATK toàn đội, +10% SPD. Mỗi lần đội ta crit, Thuyền Trưởng tích 1 Doubloon cho TẤT CẢ đồng đội Cướp Biển. Khi có ≥5 Doubloon: giảm CD toàn đội Cướp Biển 1 lượt.",
    modifier: { atk: 0.15, spd: 0.1 },
    signatureId: "captains-aura",
  },
  marauderSoul: {
    id: "marauderSoul",
    name: "🏴‍☠️ Hồn Cướp Lưu Vong",
    description: "+25% ATK, +20% EVA. Khi HP < 50%: +40% ATK và +30% SPD còn lại trận. Lần đầu chết: hồi sinh với 20% HP và tích ngay 5 Doubloon.",
    modifier: { atk: 0.25, eva: 20 },
    signatureId: "marauder-soul",
  },
  crewBonding: {
    id: "crewBonding",
    name: "🏴‍☠️ Kết Nghĩa Thủy Thủ",
    description: "+15% DEF, +20% ATK, +10% HP. Khi đồng đội Cướp Biển bị tấn công, 25% xác suất hứng đỡ 30% sát thương thay. Mỗi khi đội ta kill địch: hồi 8% HP toàn đội.",
    modifier: { def: 0.15, atk: 0.2, hp: 0.1 },
    signatureId: "crew-bonding",
  },
  ghostShipCurse: {
    id: "ghostShipCurse",
    name: "🏴‍☠️ Lời Nguyền Tàu Ma",
    description: "+35% MAG, +20% RES, +18% EVA. Khi dùng kỹ năng, 30% có thêm đòn ma ám 80% MAG True. Khi chết: toàn địch nhận Poison+Burn 3 lượt.",
    modifier: { mag: 0.35, res: 0.2, eva: 18 },
    signatureId: "ghost-ship-curse",
  },
  pirateKingBlood: {
    id: "pirateKingBlood",
    name: "🏴‍☠️ Huyết Thống Hải Vương",
    description: "+40% ATK, +30% Crit, +20% Lifesteal. Doubloon tích gấp đôi (mỗi crit = 2). Khi Doubloon ≥10: reset về 0 và kích hoạt Vương Hải — toàn đội +50% ATK 3 lượt.",
    modifier: { atk: 0.4, crit: 30, lifesteal: 20 },
    signatureId: "pirate-king-blood",
  },

  // ── NHÂN NGƯ ─────────────────────────────────────────────────
  tidalHeart: {
    id: "tidalHeart",
    name: "🧜 Tâm Hồn Triều Dâng",
    description: "+15% MAG, +15% RES. Đầu trận (đội ≥2) tích 1 Triều, tạo Khiên 17% HP & -12% sát thương cho đồng minh; mỗi lượt hồi nhẹ 3.5% HP đồng minh & tích 2 Triều. Khi Triều ≥ 4: đồng minh hồi 12.5% HP, nhận Khiên 10% HP & +20% ATK/DEF 2 lượt (bản thân hồi 2% HP). Kỹ năng MAG thêm 4% damage/Triều.",
    modifier: { mag: 0.15, res: 0.15 },
    signatureId: "tidal-heart",
  },
  depthsGuardian: {
    id: "depthsGuardian",
    name: "🧜 Thủ Hộ Vực Sâu",
    description: "+35% HP, +30% DEF. Khi đồng minh nhận sát thương > 30% HP, tự động hứng đỡ 40% phần đó. Khi đứng HP đầy: phản 50% sát thương nhận vào kẻ tấn công.",
    modifier: { hp: 0.35, def: 0.3 },
    signatureId: "depths-guardian",
  },
  oceanSiren: {
    id: "oceanSiren",
    name: "🧜 Tiếng Hát Nàng Tiên Cá",
    description: "+30% MAG, +20% EVA. Đầu mỗi lượt, tiếng hát mê hoặc 1 địch ngẫu nhiên: -25% ATK 2 lượt. Khi hồi máu đồng minh, bản thân cũng hồi 30% lượng đó.",
    modifier: { mag: 0.3, eva: 20 },
    signatureId: "ocean-siren",
  },
  scalesMythic: {
    id: "scalesMythic",
    name: "🧜 Vảy Thần Thoại",
    description: "+9% DEF, +9% RES, +4% Lifesteal. Miễn nhiễm Poison và Burn. Mỗi đòn nhận được hồi 0.5% HP tối đa. Khi HP < 35%: nhận giảm 10% sát thương.",
    modifier: { def: 0.09, res: 0.09, lifesteal: 4 },
    signatureId: "scales-mythic",
  },
  tidecallerPact: {
    id: "tidecallerPact",
    name: "🧜 Giao Ước Triều Gọi",
    description: "+35% MAG, +20% SPD. Khi giải phóng Triều: sát thương/hồi tăng thêm 10%/Triều. Sau giải phóng không về 0 — giữ lại 3 Triều.",
    modifier: { mag: 0.35, spd: 0.2 },
    signatureId: "tidecaller-pact",
  },
  abyssLord: {
    id: "abyssLord",
    name: "🧜 Lãnh Chúa Vực Thẳm",
    description: "+40% MAG, +30% HP. Triều tích gấp đôi. Khi Triều ≥ 10: tự động bùng phát — 200% MAG AoE toàn địch + hồi 20% HP toàn đội. Địch chết bởi Poison hồi đội ta 8% HP.",
    modifier: { mag: 0.4, hp: 0.3 },
    signatureId: "abyss-lord",
  },

  // ── HẢI QUÂN ─────────────────────────────────────────────────
  navalVanguard: {
    id: "navalVanguard",
    name: "⚓ Tiền Vệ Hải Quân",
    description: "+25% DEF, +20% HP. Hứng 30% sát thương địch lên đồng đội hàng sau. Mỗi đòn hứng đỡ hồi 5% HP. Khi Volley kích hoạt, bắn thêm 2 đạn bonus 100% ATK.",
    modifier: { def: 0.25, hp: 0.2 },
    signatureId: "naval-vanguard",
  },
  gunneryOfficer: {
    id: "gunneryOfficer",
    name: "⚓ Sĩ Quan Pháo Thủ",
    description: "+14% ATK, +10% Crit. Volley kích hoạt mỗi 2 lượt (bắn thêm 2 đạn pháo 165% ATK True). Khi có ≥2 địch, mỗi lần tung chiêu tấn công bắn Loạt Pháo Yểm Trợ 118% ATK True lên toàn địch.",
    modifier: { atk: 0.14, crit: 10 },
    signatureId: "gunnery-officer",
  },
  admiralPresence: {
    id: "admiralPresence",
    name: "⚓ Oai Phong Đô Đốc",
    description: "+20% tất cả chỉ số toàn đội. Volley toàn đội +30% sát thương. Khi dùng Ultimate: kích hoạt ngay 1 Volley Đặc Biệt 150% ATK/unit Hải Quân.",
    // FIX v44: Giảm từ +20% tất cả (atk+mag+def+hp+spd = +90% pool) xuống +15% atk+hp
    // modifier +20% tất cả nhân additive với gunneryOfficer (+25%) + navy synergy (+10%) = +55% ATK từ passives
    modifier: { atk: 0.15, hp: 0.15 },
    signatureId: "admiral-presence",
  },
  ironhullBody: {
    id: "ironhullBody",
    name: "⚓ Thân Tàu Thép",
    description: "+40% HP, +35% DEF. Miễn Stun và Knockback. Khi HP > 50%: phản 25% sát thương vật lý nhận về kẻ tấn công. Volley Hải Quân có thêm 20% xuyên giáp.",
    modifier: { hp: 0.4, def: 0.35 },
    signatureId: "ironhull-body",
  },
  navyMedic: {
    id: "navyMedic",
    name: "⚓ Y Sĩ Chiến Trường",
    description: "+25% MAG, +20% RES. Sau mỗi Volley: hồi 12% HP toàn đội. Khi đồng đội Hải Quân HP < 25%: tự động hồi ngay cho họ 1 lần (mỗi trận/unit).",
    modifier: { mag: 0.25, res: 0.2 },
    signatureId: "navy-medic",
  },
  flagshipCaptain: {
    id: "flagshipCaptain",
    name: "⚓ Hạm Trưởng Kỳ Hạm",
    description: "+30% ATK, +25% DEF, +20% SPD. Volley tăng thêm 10% sát thương/unit Hải Quân còn sống. Khi 1 đồng đội Hải Quân chết: kích hoạt ngay Volley báo thù miễn phí.",
    modifier: { atk: 0.3, def: 0.25, spd: 0.2 },
    signatureId: "flagship-captain",
  },
  outlawSharpshooter: {
    id: "outlawSharpshooter",
    name: "🎯 Xạ Thủ Ngoài Vòng Pháp Luật",
    description: "+18% ATK, +15% Crit. Gây thêm 20% sát thương lên mục tiêu có >70% HP hoặc <35% HP. Khi có ≥2 địch, kỹ năng tấn công bắn Mảnh Đạn Lan gây 60% ATK vật lý lên các địch còn lại.",
    modifier: { atk: 0.18, crit: 15 },
    signatureId: "outlaw-sharpshooter",
  },
  necroticSiphon: {
    id: "necroticSiphon",
    name: "☠️ Hút Sinh Lực Tử Khí",
    description: "+15% MAG, +4% Hút Máu. Khi có ≥2 địch, mỗi kỹ năng gây sát thương lan Chướng Khí 33% MAG AoE + Độc 2 lượt. Kẻ địch mang DoT chết hồi 15% HP & +20 Năng lượng.",
    modifier: { mag: 0.15, lifesteal: 4 },
    signatureId: "necrotic-siphon",
  },
  pirateCannoneer: {
    id: "pirateCannoneer",
    name: "🏴‍☠️ Pháo Thủ Tàu Cướp",
    description: "+18% ATK, +14% Crit. Mỗi lần chí mạng tích 1 Doubloon (tối đa 6). Kỹ năng AoE gây thêm 4% sát thương mỗi Doubloon.",
    modifier: { atk: 0.18, crit: 14 },
    signatureId: "pirate-cannoneer",
  },
})
