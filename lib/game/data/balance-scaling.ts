import type { Rarity, Role } from "@/lib/game/types"

export type CoreStatKey = "hp" | "atk" | "mag" | "def" | "res"

export const CORE_STAT_KEYS: readonly CoreStatKey[] = [
  "hp",
  "atk",
  "mag",
  "def",
  "res",
] as const

/**
 * ════════════════════════════════════════════════════════════════
 *  HỆ THỐNG CÂN BẰNG TĂNG CẤP & BẬC HIẾM TẬP TRUNG (SINGLE SOURCE OF TRUTH)
 * ════════════════════════════════════════════════════════════════
 *  Nguyên tắc thiết kế (chuẩn MOBA / Tactical RPG):
 *  1. XÓA BỎ nhân chồng 3 lớp (baseStats gốc + RARITY_GROWTH_MULT + RARITY_STAT_MULT).
 *  2. Mọi bậc hiếm có TỐC ĐỘ TĂNG CẤP (%) đồng nhất (`RARITY_LEVEL_GROWTH_MULT = 1.0`).
 *     -> Không còn cảnh Tank tăng ATK ×45 hay Celestial tăng sức mạnh gấp 44× Common.
 *  3. Tăng trưởng theo VAI TRÒ rõ ràng, giữ bản sắc chiến thuật:
 *     - Tank: HP/DEF/RES cao nhất, ATK/MAG thấp nhất.
 *     - Assassin / Marksman / Mage: sát thương chính cao nhất, HP/DEF vừa phải.
 *     - Warrior: cân bằng công – thủ.
 *     - Support: bền bỉ + hồi/buff ổn định.
 *  4. Khoảng cách giữa mỗi bậc hiếm liền kề ổn định ~+25%–28% chỉ số lõi.
 *     -> Bậc cao luôn đáng giá, nhưng bậc thấp tối ưu trang bị/đội hình/chiến thuật vẫn có đất diễn.
 *  5. Giữ lại cá tính riêng từng tướng thông qua `signatureFactor` bị khóa chặt trong [0.88, 1.14].
 */

/**
 * Chỉ số gốc chuẩn Lv.1 ở bậc `common` theo từng vai trò.
 * Tỉ lệ HP / ATK được cân chỉnh để nhịp giao tranh (TTK) đều và có chiều sâu từ Lv.1 -> Lv.100.
 */
export const ROLE_BASE_BUDGET: Record<Role, Record<CoreStatKey, number>> = {
  tank:     { hp: 5200, atk: 90,  mag: 65,  def: 190, res: 175 },
  warrior:  { hp: 4100, atk: 125, mag: 65,  def: 145, res: 125 },
  assassin: { hp: 3000, atk: 165, mag: 65,  def: 95,  res: 90  },
  marksman: { hp: 2900, atk: 160, mag: 60,  def: 90,  res: 90  },
  mage:     { hp: 3000, atk: 70,  mag: 165, def: 90,  res: 120 },
  support:  { hp: 3500, atk: 75,  mag: 135, def: 115, res: 140 },
}

/**
 * Tốc độ tăng chỉ số MỖI CẤP theo đường cong RPG 100 cấp (lãi kép theo vai trò).
 * Khác với MOBA tuyến tính (chỉ 15–18 cấp, về cuối cộng % rất nhỏ), ở đây MỖI CẤP LÊN
 * đều tăng đúng +X% trên chỉ số HIỆN TẠI cho đến Lv.100, sau đó chuyển mượt sang tuyến tính
 * để giữ ổn định nếu người chơi lên Lv.101–200.
 *
 * Công thức:
 *   - Với level <= 100:  levelFactor = (1 + rate) ^ (level - 1)
 *   - Với level >  100:  levelFactor = levelFactor(100) * (1 + 0.03 * (level - 100))
 *
 * Kiểm chứng tại Lv.100:
 * - tank:     HP ×30.1 | ATK ×11.5 | DEF ×24.9 | RES ×22.6
 * - warrior:  HP ×24.9 | ATK ×20.6 | DEF ×18.7 | RES ×16.9
 * - assassin: HP ×18.7 | ATK ×30.1 | DEF ×14.0 | RES ×14.0
 * - marksman: HP ×16.9 | ATK ×27.4 | DEF ×12.7 | RES ×12.7
 * - mage:     HP ×18.7 | MAG ×28.7 | DEF ×12.7 | RES ×18.7
 * - support:  HP ×22.6 | MAG ×20.6 | DEF ×15.4 | RES ×20.6
 */
export const RPG_COMPOUND_SOFT_CAP_LEVEL = 100
export const RPG_POST_CAP_LINEAR_RATE = 0.03

export const ROLE_GROWTH_PCT_PER_LEVEL: Record<Role, Record<CoreStatKey, number>> = {
  tank:     { hp: 0.035,  atk: 0.025,  mag: 0.025,  def: 0.033,  res: 0.032 },
  warrior:  { hp: 0.033,  atk: 0.031,  mag: 0.026,  def: 0.030,  res: 0.029 },
  assassin: { hp: 0.030,  atk: 0.035,  mag: 0.026,  def: 0.027,  res: 0.027 },
  marksman: { hp: 0.029,  atk: 0.034,  mag: 0.025,  def: 0.026,  res: 0.026 },
  mage:     { hp: 0.030,  atk: 0.024,  mag: 0.0345, def: 0.026,  res: 0.030 },
  support:  { hp: 0.032,  atk: 0.025,  mag: 0.031,  def: 0.028,  res: 0.031 },
}

/**
 * HỆ SỐ SỨC MẠNH DUY NHẤT THEO BẬC HIẾM (áp dụng cho 5 chỉ số lõi: hp, atk, mag, def, res).
 * Bước nhảy mỗi bậc rất đều (~+25% đến +28%), không còn vọt +106% / +227% / +151%.
 *
 * So với mốc Common (1.00):
 * - Rare:         ×1.25  (+25% vs Common)
 * - Epic:         ×1.58  (+26% vs Rare)
 * - Legendary:    ×2.00  (+27% vs Epic)
 * - Mythic:       ×2.55  (+28% vs Legendary)
 * - Celestial:    ×3.25  (+27% vs Mythic)      [cũ: ~44× Common!]
 * - Transcendent: ×4.15  (+28% vs Celestial)
 * - Divine:       ×5.30  (+28% vs Transcendent)
 * - Primordial:   ×6.80  (+28% vs Divine)
 */
export const RARITY_POWER_MULT: Record<Rarity, number> = {
  common:       1.00,
  rare:         1.25,
  epic:         1.58,
  legendary:    2.00,
  mythic:       2.55,
  celestial:    3.25,
  transcendent: 4.15,
  divine:       5.30,
  primordial:   6.80,
}

/**
 * Alias tương thích cho các loại quái (ví dụ "uncommon").
 */
export const RARITY_POWER_MULT_EXT: Record<string, number> = {
  ...RARITY_POWER_MULT,
  uncommon: RARITY_POWER_MULT.rare,
}

/**
 * Khóa tốc độ tăng cấp (%) đồng đều 1.00 cho MỌI bậc hiếm để tránh double-dipping.
 */
export const RARITY_LEVEL_GROWTH_MULT = 1.0

/**
 * Xuyên giáp/kháng phép tự nhiên theo bậc hiếm (đã làm mượt, không còn bỏ qua tới 50% DEF).
 */
export const SMOOTHED_NATURAL_DEF_PEN: Record<string, number> = {
  common:       0.00,
  rare:         0.02,
  uncommon:     0.02,
  epic:         0.04,
  legendary:    0.07,
  mythic:       0.10,
  celestial:    0.14,
  transcendent: 0.18,
  divine:       0.22,
  primordial:   0.26,
}

/**
 * Hệ số sát thương/hồi máu kỹ năng theo bậc hiếm (đã làm mượt, đủ 9 bậc).
 */
export const SMOOTHED_RARITY_SKILL_MULT: Record<string, number> = {
  common:       1.00,
  rare:         1.02,
  uncommon:     1.02,
  epic:         1.04,
  legendary:    1.07,
  mythic:       1.10,
  celestial:    1.14,
  transcendent: 1.18,
  divine:       1.22,
  primordial:   1.26,
}

/**
 * Giới hạn hệ số cá tính riêng (signatureFactor) của từng tướng so với trung bình vai trò.
 * Đảm bảo tướng trong cùng vai trò vẫn có nét riêng (đỡ đòn dày hơn / sát thương nhỉnh hơn),
 * nhưng tuyệt đối không thể lọt chỉ số dị biệt ×2–×4 từ dữ liệu gốc.
 */
export const HERO_SIGNATURE_CLAMP = {
  min: 0.88,
  max: 1.14,
} as const

/**
 * Tính hệ số cá tính (signatureFactor) cho 1 chỉ số lõi dựa trên tỉ lệ
 * giữa chỉ số gốc của tướng so với trung bình (role, nativeRarity) trong heroes.ts.
 */
export function clampSignatureFactor(rawRatio: number): number {
  if (!Number.isFinite(rawRatio) || rawRatio <= 0) return 1
  return Math.max(HERO_SIGNATURE_CLAMP.min, Math.min(HERO_SIGNATURE_CLAMP.max, rawRatio))
}

/**
 * Tính hệ số cấp độ theo đường cong RPG 100 cấp:
 * - Lv.1 -> Lv.100: tăng lãi kép đều đặn mỗi cấp ((1 + rate) ^ (lvl - 1))
 * - Lv.101+: chuyển mượt sang tuyến tính để tránh phình số vô hạn
 */
export function computeLevelScaleFactor(level: number, growthRate: number): number {
  const safeLvl = Math.max(1, level)
  const effectiveRate = growthRate * RARITY_LEVEL_GROWTH_MULT
  if (safeLvl <= RPG_COMPOUND_SOFT_CAP_LEVEL) {
    return Math.pow(1 + effectiveRate, safeLvl - 1)
  }
  const atCap = Math.pow(1 + effectiveRate, RPG_COMPOUND_SOFT_CAP_LEVEL - 1)
  return atCap * (1 + RPG_POST_CAP_LINEAR_RATE * (safeLvl - RPG_COMPOUND_SOFT_CAP_LEVEL))
}

/**
 * Tính 1 chỉ số lõi (hp/atk/mag/def/res) chuẩn hóa cho hero ở cấp `level` và bậc hiệu lực `effectiveRarity`.
 *
 * Công thức duy nhất (single source of truth):
 *   stat = ROLE_BASE_BUDGET[role][stat]
 *        * signatureFactor
 *        * computeLevelScaleFactor(level, ROLE_GROWTH_PCT_PER_LEVEL[role][stat])
 *        * RARITY_POWER_MULT[effectiveRarity]
 */
export function computeNormalizedCoreStat(
  role: Role,
  key: CoreStatKey,
  level: number,
  effectiveRarity: Rarity,
  rawBaseValue: number,
  signatureFactor = 1,
): number {
  // Bảo toàn vai trò thuần vật lý / thuần phép: tướng có base=0 giữ nguyên 0
  if (rawBaseValue <= 0 && (key === "atk" || key === "mag")) return 0

  const growthRate = ROLE_GROWTH_PCT_PER_LEVEL[role][key]
  const rarityMult = RARITY_POWER_MULT[effectiveRarity] ?? 1
  const sig = clampSignatureFactor(signatureFactor)

  const levelFactor = computeLevelScaleFactor(level, growthRate)
  return Math.round(ROLE_BASE_BUDGET[role][key] * sig * levelFactor * rarityMult)
}
