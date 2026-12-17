import type { ItemTemplate, Rarity, ShopKind } from "@/lib/game/types"
import { SHOP_RARITY_WEIGHTS, rarityRank } from "@/lib/game/data/rarity"
import { getUnlockedShopMaxRarity } from "@/lib/game/progression"

// ============================================================
// Weapons (atk / mag focused)
// ============================================================
const WEAPONS: ItemTemplate[] = [
  // Common — cầu nối Lv.1–15: flat nhẹ + statMult ~0.08, chỉ số phụ tối đa 3–5
  { id: "w_shortsword", name: "Đoản Kiếm Sắt", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 10, crit: 4, critDmg: 8 }, statMult: { atk: 0.08 }, description: "Đoản kiếm rèn từ thép thô.", basePrice: 440 },
  { id: "w_woodbow", name: "Cung Gỗ Du", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 8, spd: 5, crit: 3 }, statMult: { atk: 0.07 }, description: "Cung làm từ gỗ du, nhẹ và êm.", basePrice: 440 },
  { id: "w_appstaff", name: "Trượng Học Việc", kind: "equip", slot: "weapon", rarity: "common", stats: { mag: 10, res: 6 }, statMult: { mag: 0.08 }, description: "Trượng dành cho học trò pháp sư.", basePrice: 480 },
  { id: "w_irondagger", name: "Đoản Chủy Thép", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 8, crit: 5, spd: 4 }, statMult: { atk: 0.07 }, description: "Đoản kiếm nhẹ và sắc bén — vũ khí ưa thích của thích khách.", basePrice: 460 },
  { id: "w_woodclub", name: "Chùy Gỗ Sồi", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 12, hp: 50 }, statMult: { atk: 0.08, hp: 0.03 }, description: "Chùy gỗ sồi nguyên khối — nặng tay.", basePrice: 440 },
  { id: "w_bonewand", name: "Pháp Trượng Bạch Cốt", kind: "equip", slot: "weapon", rarity: "common", stats: { mag: 10, crit: 4, critDmg: 6 }, statMult: { mag: 0.08 }, description: "Pháp trượng chạm khắc từ xương ma thú cổ.", basePrice: 460 },

  // Rare — flat vừa + statMult ~0.16, tách biệt rõ vai trò
  { id: "w_steelblade", name: "Lưỡi Thép Gấp", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 18, crit: 6, critDmg: 10 }, statMult: { atk: 0.16 }, description: "Lưỡi thép cuộn xếp 32 lớp.", basePrice: 1400 },
  { id: "w_arcanewand", name: "Tinh Tú Pháp Trượng", kind: "equip", slot: "weapon", rarity: "rare", stats: { mag: 18, crit: 5, critDmg: 10 }, statMult: { mag: 0.16 }, description: "Đầu trượng khảm tinh thể thiên thạch lấp lánh.", basePrice: 1400 },
  { id: "w_huntbow", name: "Cung Săn Bạch Liên", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 14, spd: 7, crit: 5 }, statMult: { atk: 0.14 }, description: "Cung của thợ săn cao cấp.", basePrice: 1450, passive: { kind: "onHit", status: "bleed", chance: 0.25, value: 0.045, turns: 3, name: "Vết Cắt", description: "25% gây Chảy Máu (4.5% HP/lượt, 3 lượt) khi đánh thường" } },
  { id: "w_flameblade", name: "Lưỡi Hỏa Diệm", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 14, mag: 10 }, statMult: { atk: 0.12, mag: 0.08 }, description: "Lưỡi kiếm cháy âm ỉ.", basePrice: 1450, passive: { kind: "onHit", status: "burn", chance: 0.25, value: 0.045, turns: 2, name: "Bỏng Lửa", description: "25% gây Bỏng (4.5% HP/lượt, 2 lượt) khi đánh thường" } },
  { id: "w_venomtooth", name: "Nanh Độc Đầm Lầy", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 14, crit: 5, acc: 6 }, statMult: { atk: 0.14 }, description: "Răng tẩm độc của Quái Đầm Lầy.", basePrice: 1480, passive: { kind: "onHit", status: "poison", chance: 0.25, value: 0.035, turns: 3, name: "Độc Hắc", description: "25% gây Độc (3.5% HP/lượt, 3 lượt) khi đánh thường" } },
  { id: "w_thundermace", name: "Lôi Chùy Phá Quân", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 15, hp: 70 }, statMult: { atk: 0.13, hp: 0.05 }, description: "Chùy nạm sét, đôi khi giật điện.", basePrice: 1500, passive: { kind: "onHit", status: "stun", chance: 0.12, value: 1, turns: 1, name: "Choáng Sét", description: "12% gây Choáng 1 lượt khi đánh thường" } },

  // Epic — statMult ~0.28, chỉ số phụ cô đọng & chuyên biệt vai trò
  { id: "w_dragonfang", name: "Răng Long Tộc", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 7, lifesteal: 5 }, statMult: { atk: 0.28 }, description: "Răng nanh của Long Tộc cổ — hút huyết nhẹ nhưng đánh đổi sát thương thuần.", basePrice: 3800 },
  { id: "w_voidstaff", name: "Trượng Hư Vô", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 7, critDmg: 10 }, statMult: { mag: 0.29, res: 0.11 }, description: "Đầu trượng nuốt cả ánh sáng — khuếch đại pháp lực tiềm ẩn.", basePrice: 3800 },
  { id: "w_executioner", name: "Đại Đao Đoạt Mệnh", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 8, critDmg: 14 }, statMult: { atk: 0.27 }, description: "Đại đao lưỡi rộng — kết liễu kẻ địch suy yếu.", basePrice: 4000, passive: { kind: "execute", threshold: 0.32, bonus: 0.55, description: "+55% sát thương lên kẻ địch dưới 32% HP" } },
  { id: "w_frostlance", name: "Giáo Băng Cực", kind: "equip", slot: "weapon", rarity: "epic", stats: { spd: 7, acc: 8 }, statMult: { atk: 0.25, mag: 0.11 }, description: "Đầu giáo phát ra hơi lạnh làm chậm đối thủ.", basePrice: 3950, passive: { kind: "onHit", status: "spdDown" as const, chance: 0.30, value: 20, turns: 2, name: "Băng Hàn", description: "30% giảm 20% SPD đối thủ trong 2 lượt" } },
  { id: "w_runehammer", name: "Búa Khắc Văn", kind: "equip", slot: "weapon", rarity: "epic", stats: { lifesteal: 4 }, statMult: { atk: 0.25, hp: 0.11, def: 0.13 }, description: "Búa hiệp sĩ phong ấn — bền bỉ và phá giáp.", basePrice: 3900, passive: { kind: "onHit", status: "defDown", chance: 0.4, value: 25, turns: 2, name: "Vỡ Giáp", description: "40% phá giáp 25% mục tiêu" } },

  // Legendary — statMult ~0.40
  { id: "w_sunblade", name: "Lưỡi Mặt Trời", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 10, lifesteal: 5 }, statMult: { atk: 0.36, mag: 0.12 }, description: "Một mảnh sao đã rơi xuống — toả sáng theo sức mạnh người cầm.", basePrice: 8500, passive: { kind: "onHit", status: "burn", chance: 0.35, value: 0.06, turns: 3, name: "Hỏa Hồn", description: "35% Bỏng 6% HP/lượt × 3" } },
  { id: "w_moonglaive", name: "Liềm Nguyệt Quang", kind: "equip", slot: "weapon", rarity: "legendary", stats: { spd: 12, crit: 11 }, statMult: { atk: 0.36 }, description: "Liềm bằng ánh trăng — tốc độ và vết cắt chí mạng.", basePrice: 8500, passive: { kind: "onHit", status: "bleed", chance: 0.45, value: 0.055, turns: 3, name: "Trăng Cứa", description: "45% Chảy Máu 5.5% HP/lượt × 3" } },
  { id: "w_stormcaller", name: "Trượng Hô Bão", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 10, critDmg: 14, spd: 8 }, statMult: { mag: 0.38, atk: 0.08 }, description: "Trượng triệu hồi bão tố.", basePrice: 8500, passive: { kind: "onHit", status: "stun", chance: 0.14, value: 1, turns: 1, name: "Sét Hô", description: "14% Choáng 1 lượt" } },
  { id: "w_sunderaxe", name: "Chiến Phủ Phá Giáp", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 9, lifesteal: 6 }, statMult: { atk: 0.38, def: 0.14 }, description: "Mỗi đòn đánh phá vỡ lớp giáp đối thủ.", basePrice: 9000, passive: { kind: "armorBreak", pct: 0.18, chance: 0.60, description: "60% phá 18% DEF đối thủ khi đánh thường (3 lượt)" } },
  { id: "w_nullblade", name: "Đoạn Giáp Ma Kiếm", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 11, critDmg: 14, spd: 8 }, statMult: { atk: 0.37, mag: 0.15 }, description: "Lưỡi kiếm làm tan chảy cả giáp lẫn kháng phép.", basePrice: 9400, passive: { kind: "armorBreak", pct: 0.20, chance: 0.55, description: "55% phá 20% DEF/RES đối thủ" } },
  { id: "w_vitalblade", name: "Huyết Mạch Chiến Kiếm", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 8, lifesteal: 6 }, statMult: { atk: 0.30, hp: 0.16 }, description: "Kiếm kết nối sinh lực với sức mạnh — máu nhiều thì đánh mạnh.", basePrice: 8800, passive: { kind: "statAmplify", baseStat: "hp", targetStat: "atk", pct: 0.008, description: "+0.8% HP gốc cộng vào ATK (hero máu nhiều đánh mạnh hơn)" } },

  // Mythic — statMult ~0.58
  { id: "w_godreaver", name: "Lưỡi Diệt Thần", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 14, critDmg: 22, lifesteal: 7 }, statMult: { atk: 0.54 }, description: "Đã uống máu của ba vị thần — kết liễu mục tiêu thấp máu.", basePrice: 18000, passive: { kind: "execute", threshold: 0.35, bonus: 0.72, description: "+72% sát thương dưới 35% HP" } },
  { id: "w_chaosrend", name: "Móng Hỗn Mang", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 13, spd: 12, acc: 10 }, statMult: { atk: 0.52, mag: 0.22 }, description: "Móng vuốt từ Hỗn Mang Cổ Đại.", basePrice: 18000, passive: { kind: "onHit", status: "poison", chance: 0.34, value: 0.04, turns: 3, name: "Độc Hỗn Mang", description: "34% Độc 4% HP/lượt × 3" } },
  { id: "w_crescentblade", name: "Bán Nguyệt Thánh Đao", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 14, critDmg: 18, spd: 10 }, statMult: { atk: 0.54, mag: 0.18 }, description: "Lưỡi kiếm lớn mạnh theo sức mạnh bẩm sinh của người cầm.", basePrice: 25000, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 0.045, maxStacks: 10, description: "+4.5% ATK gốc mỗi lượt (tối đa 10 lần)" } },
  { id: "w_abyssal", name: "Kiếm Vực Thẳm Vô Tận", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 14, critDmg: 16, lifesteal: 8 }, statMult: { atk: 0.54 }, description: "Vũ khí thần thoại cực kì hiếm.", basePrice: 28000, passive: { kind: "armorBreak", pct: 0.26, chance: 0.70, description: "70% phá 26% DEF đối thủ" } },
  { id: "w_paradoxstaff", name: "Trượng Nghịch Đảo Thực Tại", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 12, critDmg: 18, spd: 10 }, statMult: { mag: 0.34, res: 0.24 }, description: "Trượng phá vỡ quy luật — phòng thủ của ta là vũ khí của ta.", basePrice: 20000, passive: { kind: "statAmplify", baseStat: "res", targetStat: "mag", pct: 0.40, description: "+40% RES gốc cộng vào MAG (xây full-RES để tối đa hoá)" } },

  // Celestial — statMult ~0.80
  { id: "w_starforge", name: "Tinh Thần Chú Kiếm", kind: "equip", slot: "weapon", rarity: "celestial", stats: { crit: 18, critDmg: 25, spd: 14 }, statMult: { atk: 0.80, mag: 0.25 }, description: "Vũ khí được rèn ở trung tâm vũ trụ.", basePrice: 60000, passive: { kind: "execute", threshold: 0.36, bonus: 0.65, description: "+65% sát thương dưới 36% HP" } },

  // ── VŨ KHÍ MỚI — Cơ Chế Đặc Biệt ───────────────────────────

  // Epic
  { id: "w_warbounty", name: "Đao Săn Thưởng", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 8, spd: 6 }, statMult: { atk: 0.25 }, description: "Mỗi kẻ địch bị hạ thêm sức mạnh.", basePrice: 4150, passive: { kind: "bounty", goldPerKill: 25, statBonus: "atk", bonusPerKill: 0.06, maxKills: 5, description: "+25 vàng và +6% ATK gốc mỗi khi hạ địch (tối đa 5 lần)" } },
  { id: "w_soulcapacitor", name: "Tụ Hồn Pháp Khí", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 7 }, statMult: { mag: 0.27, hp: 0.12, res: 0.14 }, description: "Vũ khí kỳ lạ — hấp thụ sát thương nhận vào thành năng lượng.", basePrice: 4050, passive: { kind: "manaShield", dmgToEnergy: 0.22, maxPct: 0.50, description: "22% sát thương nhận về chuyển thành năng lượng (tối đa 50% HP/trận)" } },

  // Legendary
  { id: "w_voidmirror", name: "Gương Hư Không", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 10, critDmg: 14, eva: 8 }, statMult: { mag: 0.38, res: 0.18 }, description: "Gương phản chiếu cả phép và vật lý.", basePrice: 8800, passive: { kind: "mirrorShield", reflectMag: 0.20, reflectPhys: 0.12, description: "Phản 20% sát thương phép và 12% vật lý" } },
  { id: "w_headhunter", name: "Đại Đao Đoạt Thủ", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 11, critDmg: 18, spd: 8 }, statMult: { atk: 0.38 }, description: "Đại đao của thợ săn tiền thưởng khét tiếng.", basePrice: 9400, passive: { kind: "bounty", goldPerKill: 60, statBonus: "crit", bonusPerKill: 4, maxKills: 6, description: "+60 vàng và +4% Crit vĩnh viễn mỗi khi hạ địch (tối đa 6 lần)" } },

  // Mythic
  { id: "w_voidabsorber", name: "Kiếm Hút Hư Không", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 12, lifesteal: 8, spd: 10 }, statMult: { atk: 0.54, mag: 0.20 }, description: "Vũ khí huyền năng hút năng lượng từ mọi đòn tấn công nhận vào.", basePrice: 20000, passive: { kind: "manaShield", dmgToEnergy: 0.25, maxPct: 0.8, description: "25% sát thương nhận về → năng lượng (tối đa 80% HP mỗi trận)" } },
  { id: "w_reflectionstaff", name: "Kính Ảnh Thánh Trượng", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 12, critDmg: 16, spd: 10 }, statMult: { mag: 0.58, res: 0.26, hp: 0.14 }, description: "Trượng của Đại Pháp Sư Gương — phản chiếu cả vũ trụ.", basePrice: 22000, passive: { kind: "mirrorShield", reflectMag: 0.30, reflectPhys: 0.18, description: "Phản 30% phép và 18% vật lý" } },

  // Celestial
  { id: "w_godslayer", name: "Kiếm Tru Thần Thiên Cổ", kind: "equip", slot: "weapon", rarity: "celestial", stats: { crit: 17, critDmg: 26, spd: 14, lifesteal: 5 }, statMult: { atk: 0.82, mag: 0.25 }, description: "Được rèn riêng để giết thần — tích lũy uy lực theo từng mạng hạ.", basePrice: 65000, passive: { kind: "bounty", goldPerKill: 150, statBonus: "atk", bonusPerKill: 0.08, maxKills: 8, description: "+150 vàng và +8% ATK gốc mỗi khi hạ địch (tối đa 8 lần)" } },

  // Transcendent — statMult ~1.06 (vượt Celestial)
  { id: "w_souldrain", name: "Lưỡi Hút Hồn Vô Tận", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 16, lifesteal: 14, spd: 14 }, statMult: { atk: 0.94, hp: 0.16 }, description: "Lưỡi kiếm hút cạn sinh lực và công kích đối thủ — thuế hồi phục nên ATK thuần thấp hơn.", basePrice: 108000, passive: { kind: "soulDrain", energySteal: 8, statSteal: "atk", stealPct: 0.035, description: "Mỗi đòn đánh: cướp 8 năng lượng + 3.5% ATK từ kẻ địch" } },
  { id: "w_chainlightning", name: "Thần Sét Liên Hoàn", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 15, critDmg: 18, spd: 15 }, statMult: { atk: 0.88, mag: 0.30 }, description: "Sét liên hoàn — đánh đổi sát thương đơn mục tiêu để lan điện sang 2 kẻ địch.", basePrice: 115000, passive: { kind: "chainLightning", targets: 2, dmgPct: 0.40, stunChance: 0.18, description: "Đòn đánh truyền 40% sát thương sang 2 kẻ địch khác. 18% stun" } },
  { id: "w_echoblade", name: "Hồi Âm Không Gian Kiếm", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 18, critDmg: 28, spd: 16 }, statMult: { atk: 1.04 }, description: "Đòn chém vang vọng trong không gian.", basePrice: 120000, passive: { kind: "echoStrike", echoPct: 0.50, echoDelay: 1, description: "Sau mỗi đòn đánh thường, cuối lượt sau kẻ địch nhận thêm 50% sát thương" } },

  // Divine — statMult ~1.38
  { id: "w_judgment", name: "Kiếm Phán Xét Vĩnh Hằng", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 20, critDmg: 30, spd: 18, lifesteal: 8 }, statMult: { atk: 1.36, mag: 0.35 }, description: "Kiếm tích tụ năng lượng từng lượt.", basePrice: 210000, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 0.035, maxStacks: 20, description: "+3.5% ATK gốc mỗi lượt (tối đa 20 lượt = +70% ATK)" } },
  { id: "w_realityfracture", name: "Đao Bẻ Gãy Thực Tại", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 22, critDmg: 34, spd: 20 }, statMult: { atk: 1.38 }, description: "Lưỡi dao rạch toạc không gian — thuần sát thương xuyên giáp, không hút máu.", basePrice: 225000, passive: { kind: "armorBreak", pct: 1.0, chance: 0.25, description: "25% đòn đánh hoàn toàn xuyên thủng mọi DEF/RES (True Damage)" } },
  { id: "w_twinsoul", name: "Song Linh Sát Thần", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 24, critDmg: 36, spd: 18 }, statMult: { atk: 1.36, mag: 0.35 }, description: "Hai linh hồn trong một lưỡi kiếm — chuyên bùng nổ chí mạng.", basePrice: 240000, passive: { kind: "echoStrike", echoPct: 0.55, echoDelay: 0, description: "Mỗi lần CRIT: ngay lập tức tạo đòn bóng ma 55% sát thương" } },

  // Primordial — statMult ~1.75
  { id: "w_worldender", name: "Lưỡi Khai Tận Thế", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 26, critDmg: 42, spd: 22, lifesteal: 8 }, statMult: { atk: 1.76, mag: 0.55 }, description: "Vũ khí nguyên thủy nhất — kết liễu mục tiêu trọng thương.", basePrice: 520000, passive: { kind: "execute", threshold: 0.42, bonus: 1.15, description: "Kẻ địch dưới 42% HP nhận +115% sát thương. Mỗi 5 lượt: giáng đòn kết liễu lên kẻ địch HP thấp nhất" } },
  { id: "w_omega", name: "Omega Chung Kết Kiếm", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 22, critDmg: 30, spd: 20 }, statMult: { atk: 1.56, mag: 0.55 }, description: "Vũ khí cuối cùng — lan sát thương diện rộng, đánh đổi hút máu.", basePrice: 580000, passive: { kind: "chainLightning", targets: 3, dmgPct: 0.60, stunChance: 0.25, description: "Mọi đòn đánh lan sang 3 kẻ địch (60% sát thương). 25% stun." } },

  // ── NEW UNIQUE WEAPONS — statMult + cơ chế độc đáo ──────────────────
  // Transcendent
  { id: "w_frenzyblade", name: "Cuồng Đao Bất Diệt", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { spd: 24, crit: 18, critDmg: 16 }, statMult: { atk: 0.90 }, description: "Càng đánh càng nhanh — liên kích vô hạn, đánh đổi sát thương gốc & hút máu.", basePrice: 118000, passive: { kind: "frenzySword", spdPerHit: 9, description: "+9 SPD mỗi lần đánh thường (tối đa 360 SPD)." } },
  { id: "w_deathrune", name: "Đao Khắc Tử Thần Ấn", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 20, critDmg: 30, spd: 14, lifesteal: 8 }, statMult: { atk: 1.04 }, description: "Mỗi đòn chém lên kẻ sắp chết đều tích nạp năng lượng vô hạn.", basePrice: 112000, passive: { kind: "deathMark", threshold: 0.40, dmgAmp: 0.85, description: "Kẻ địch dưới 40% HP nhận +85% sát thương, người đánh hồi đầy năng lượng." } },
  { id: "w_bloodoath", name: "Đao Giao Ước Máu", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 18, critDmg: 26, lifesteal: 14, spd: 14 }, statMult: { atk: 1.12, mag: 0.30 }, description: "Đổi máu lấy sức mạnh — áp dụng cho cả đánh thường lẫn kỹ năng.", basePrice: 115000, passive: { kind: "bloodPact", hpCostPct: 0.04, dmgBonus: 0.34, description: "-4% HP mỗi lượt. Đổi lấy +34% sát thương cộng dồn (tối đa 3 stacks = +102%)." } },
  { id: "w_stormbolt", name: "Đao Sét Liên Hoàn Thiên Khải", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 14, critDmg: 16, spd: 14 }, statMult: { atk: 0.86, mag: 0.30 }, description: "Mỗi đòn đánh bắn thêm tia sét sang kẻ địch ngẫu nhiên (không hút máu).", basePrice: 110000, passive: { kind: "stormStrike", chainChance: 0.65, dmgDecay: 0.52, description: "65% đòn đánh thường bắn thêm sét sang kẻ địch ngẫu nhiên khác (52% sát thương)." } },
  { id: "w_cursedge", name: "Kiếm Nguyền Cổ Đại", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 20, critDmg: 30, lifesteal: 10, spd: 14 }, statMult: { atk: 1.06 }, description: "Gây sát thương khổng lồ nhưng cũng tự thương chính mình.", basePrice: 116000, passive: { kind: "cursedBlade", selfDmgPct: 0.08, dmgMult: 1.60, description: "×1.60 tổng sát thương. Mỗi đòn tự nhận 8% lượng đó (tối đa 25% HP tối đa)." } },
  { id: "w_souldrain_t", name: "Lưỡi Hút Linh Hồn", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 20, critDmg: 24, lifesteal: 6, spd: 20 }, statMult: { atk: 0.88, mag: 0.42 }, description: "Thiên hướng thích khách/lai phép — ra đòn nhanh và bòn rút năng lượng địch mạnh hơn.", basePrice: 108000, passive: { kind: "soulDrain", energySteal: 14, statSteal: "atk", stealPct: 0.025, description: "Mỗi đòn đánh cướp 2.5% ATK từ kẻ địch + 14 NL (tích lũy đến hết trận)." } },
  // Divine
  { id: "w_divinefrenz", name: "Vô Tận Thần Cuồng Đao", kind: "equip", slot: "weapon", rarity: "divine", stats: { spd: 28, crit: 20, critDmg: 20 }, statMult: { atk: 1.18 }, description: "Phiên bản thần thánh — liên kích vô hạn với tốc độ phi thường.", basePrice: 215000, passive: { kind: "frenzySword", spdPerHit: 10, description: "+10 SPD mỗi lần đánh thường (tối đa 360 SPD)." } },
  { id: "w_timewarpblade", name: "Kiếm Bẻ Cong Thời Gian", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 16, critDmg: 22, spd: 16 }, statMult: { atk: 1.14, mag: 0.35 }, description: "Mỗi kỹ năng sử dụng kéo thời gian đồng đội về phía trước — thuế hỗ trợ giảm chỉ số cá nhân.", basePrice: 228000, passive: { kind: "timeWarp", cdFlatReduction: 1, description: "Sau mỗi kỹ năng (kể cả ult), giảm 1 lượt CD tất cả kỹ năng của đồng đội." } },
  { id: "w_echoblade_divine", name: "Thiên Âm Cộng Hưởng Kiếm", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 22, critDmg: 32, spd: 18, lifesteal: 8 }, statMult: { atk: 1.38 }, description: "Mỗi đòn chém vang vọng ngay lập tức — không thể né tránh.", basePrice: 222000, passive: { kind: "echoStrike", echoPct: 0.70, echoDelay: 0, description: "50% cơ hội lặp lại đòn đánh thường với 70% sát thương (true damage)." } },
  { id: "w_deathrune_divine", name: "Thánh Ấn Đoạt Mệnh Đao", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 24, critDmg: 34, spd: 20, lifesteal: 10 }, statMult: { atk: 1.38 }, description: "Tử Thần Ấn cấp thần thánh — kẻ dưới ngưỡng máu bị nghiền nát.", basePrice: 232000, passive: { kind: "deathMark", threshold: 0.42, dmgAmp: 0.90, description: "Kẻ địch dưới 42% HP nhận +90% sát thương, người đánh hồi đầy năng lượng." } },
  { id: "w_bloodpact_divine", name: "Đao Giao Ước Thần Huyết", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 20, critDmg: 32, lifesteal: 16, spd: 18 }, statMult: { atk: 1.44, mag: 0.40 }, description: "Giao ước bằng sinh mệnh thần thánh — tăng mạnh cả kỹ năng lẫn đòn thường.", basePrice: 235000, passive: { kind: "bloodPact", hpCostPct: 0.05, dmgBonus: 0.36, description: "-5% HP mỗi lượt. Đổi lấy +36% sát thương cộng dồn (tối đa 3 stacks = +108%)." } },
  // Primordial
  { id: "w_primalfrenzy", name: "Hỗn Mang Nguyên Cuồng Đao", kind: "equip", slot: "weapon", rarity: "primordial", stats: { spd: 34, crit: 24, critDmg: 26 }, statMult: { atk: 1.48 }, description: "Đánh không ngừng cho đến khi kẻ địch tan biến (thuế tốc độ: không hút máu).", basePrice: 560000, passive: { kind: "frenzySword", spdPerHit: 14, description: "+14 SPD mỗi lần đánh thường." } },
  { id: "w_primordialoath", name: "Đao Giao Ước Nguyên Huyết", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 24, critDmg: 38, lifesteal: 18, spd: 20 }, statMult: { atk: 1.82, mag: 0.65 }, description: "Sức mạnh vô biên đổi bằng sinh mệnh — khuếch đại cả kỹ năng.", basePrice: 575000, passive: { kind: "bloodPact", hpCostPct: 0.06, dmgBonus: 0.48, description: "-6% HP mỗi lượt. Đổi lấy +48% sát thương cộng dồn (tối đa 3 stacks = +144%)." } },
  { id: "w_primalstorm", name: "Nguyên Thủy Lôi Đình Đao", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 22, critDmg: 28, spd: 21 }, statMult: { atk: 1.64, mag: 0.55 }, description: "Sét nguyên thủy đánh lan liên hoàn — đánh đổi hút máu để cân bằng AoE.", basePrice: 565000, passive: { kind: "stormStrike", chainChance: 0.85, dmgDecay: 0.65, description: "85% đòn đánh thường bắn thêm sét sang kẻ địch ngẫu nhiên (65% sát thương)." } },

  // ══════════════════════════════════════════════════════════════════════
  // VŨ KHÍ MỚI — CƠ CHẾ ĐỘC ĐÁO + statMult theo role
  // ══════════════════════════════════════════════════════════════════════

  // ── COMMON ────────────────────────────────────────────────────────────
  { id: "w_bruteaxe", name: "Rìu Thiết Phá Xương", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 10, hp: 40 }, statMult: { atk: 0.07, hp: 0.03 }, description: "Rìu thô sơ rèn từ sắt nặng — đủ sức làm chấn động khớp xương địch.", basePrice: 420, passive: { kind: "onHit", status: "spdDown", chance: 0.25, value: 14, turns: 2, name: "Bầm Tím", description: "25% giảm 14% SPD địch 2 lượt khi đánh thường" } },
  { id: "w_channelwand", name: "Pháp Trượng Tụ Khí", kind: "equip", slot: "weapon", rarity: "common", stats: { mag: 8, res: 5 }, statMult: { mag: 0.07, res: 0.04 }, description: "Thân trượng rỗng bên trong — hấp thụ nguyên khí trời đất từng lượt một.", basePrice: 450, passive: { kind: "manaRegen", amount: 8, description: "+8 năng lượng mỗi lượt" } },
  { id: "w_mirrordagger", name: "Dao Gương Ảo Ảnh", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 7, crit: 5, spd: 4 }, statMult: { atk: 0.07 }, description: "Lưỡi dao mài từ mảnh gương ma thuật — phản chiếu điểm yếu kẻ địch.", basePrice: 470, passive: { kind: "onHit", status: "defDown", chance: 0.25, value: 12, turns: 1, name: "Vết Gương", description: "25% giảm 12% DEF địch 1 lượt — tiếp đó đòn đánh gây nhiều sát thương hơn" } },
  { id: "w_guardsworn", name: "Kiếm Thề Hộ Vệ", kind: "equip", slot: "weapon", rarity: "common", stats: { atk: 8, def: 6, hp: 45 }, statMult: { atk: 0.06, def: 0.05, hp: 0.04 }, description: "Kiếm của lính canh trung thành — từng nhát chém đổi lấy sức sống.", basePrice: 440, passive: { kind: "regen", pct: 0.01, description: "Hồi 1% HP mỗi lượt" } },

  // ── RARE ──────────────────────────────────────────────────────────────
  { id: "w_vitalbreaker", name: "Huyết Chiến Trọng Chùy", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 15, hp: 80 }, statMult: { atk: 0.14, hp: 0.08 }, description: "Trọng chùy hút sinh khí từ kẻ ngã xuống — chiến binh tự phục hồi qua giao tranh.", basePrice: 1420, passive: { kind: "bounty", goldPerKill: 0, statBonus: "hp", bonusPerKill: 100, description: "Mỗi kill: hồi 100 HP ngay lập tức" } },
  { id: "w_resonancebow", name: "Nỏ Cộng Hưởng Cơ Học", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 14, spd: 6, crit: 5 }, statMult: { atk: 0.14 }, description: "Nỏ cơ học tích lũy rung động — càng đánh lâu càng tăng sát thương.", basePrice: 1460, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 10, maxStacks: 3, description: "+10 ATK mỗi lượt (tối đa 3 chồng)" } },
  { id: "w_shardstaff", name: "Trượng Phân Mảnh Tinh Thể", kind: "equip", slot: "weapon", rarity: "rare", stats: { mag: 12, crit: 4 }, statMult: { mag: 0.12 }, description: "Đầu trượng gắn tinh thể vỡ — phép thuật phân mảnh sang kẻ địch lân cận.", basePrice: 1450, passive: { kind: "chainLightning", targets: 1, dmgPct: 0.35, stunChance: 0.0, description: "30% kỹ năng phép lan thêm 35% sát thương sang 1 địch ngẫu nhiên" } },
  { id: "w_silentedge", name: "Kiếm Bóng Tối Im Lặng", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 14, crit: 6, eva: 5 }, statMult: { atk: 0.13 }, description: "Lưỡi kiếm bọc vải tối — không tiếng động, không dấu vết, chỉ có kết quả.", basePrice: 1480, passive: { kind: "deathMark", threshold: 0.99, dmgAmp: 0.30, description: "Khi địch đang mang ≥1 debuff: +30% sát thương cho mọi đòn đánh" } },
  { id: "w_shieldchant", name: "Trượng Khiên Linh Hộ", kind: "equip", slot: "weapon", rarity: "rare", stats: { mag: 15, res: 12, hp: 90 }, statMult: { mag: 0.14, hp: 0.07, res: 0.08 }, description: "Trượng cầu nguyện — mỗi đòn đánh gửi lời hộ trì đến đồng đội đang nguy.", basePrice: 1450, passive: { kind: "battleStart", effect: "shield", value: 0.10, turns: 99, description: "Vào trận: tạo khiên 10% HP cho bản thân. 25% khi đánh: tạo thêm khiên 3% HP cho đồng đội HP thấp nhất" } },
  { id: "w_counterfist", name: "Chùy Lò Xo Phản Chấn", kind: "equip", slot: "weapon", rarity: "rare", stats: { atk: 15, def: 12, hp: 75 }, statMult: { atk: 0.14, def: 0.08, hp: 0.05 }, description: "Chùy có cơ cấu lò xo bên trong — đòn tấn công địch kích hoạt cú phản chấn tức thì.", basePrice: 1470, passive: { kind: "counterstrike", pct: 0.35, chance: 0.22, description: "22% khi bị tấn công vật lý: phản công tức thì với 35% sát thương nhận về" } },

  // ── EPIC ──────────────────────────────────────────────────────────────
  { id: "w_veteranblade", name: "Đại Kiếm Ký Ức Chiến Trường", kind: "equip", slot: "weapon", rarity: "epic", stats: { lifesteal: 4, spd: 5 }, statMult: { atk: 0.27, hp: 0.12, def: 0.10 }, description: "Lưỡi kiếm của cựu chiến binh — ghi nhớ từng trận đánh, từng vết thương.", basePrice: 3900, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 0.045, maxStacks: 6, description: "+4.5% ATK gốc mỗi lượt tồn tại (tối đa 6 lần = +27% ATK)" } },
  { id: "w_twinblade", name: "Song Dao Sinh Tử", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 9, critDmg: 10, spd: 7 }, statMult: { atk: 0.26 }, description: "Hai dao từ một thỏi thép — crit một lần, trúng hai lần.", basePrice: 4000, passive: { kind: "echoStrike", echoPct: 0.28, echoDelay: 0, description: "Mỗi lần CRIT: ngay lập tức tung thêm đòn thứ 2 với 28% sát thương" } },
  { id: "w_heatblast", name: "Trượng Viêm Nhật Bộc Phát", kind: "equip", slot: "weapon", rarity: "epic", stats: { crit: 8, critDmg: 12, spd: 5 }, statMult: { mag: 0.30, res: 0.10 }, description: "Lõi trượng chứa nhiệt mặt trời — nhiệt độ và phép thuật cộng hưởng.", basePrice: 4020, passive: { kind: "onHit", status: "burn", chance: 0.40, value: 0.055, turns: 2, name: "Nhiệt Cộng Hưởng", description: "40% Bỏng 5.5%/lượt×2. Khi địch đang Bỏng: phép gây +20% sát thương vào đó" } },
  { id: "w_warlance", name: "Giáo Thần Vệ Trận", kind: "equip", slot: "weapon", rarity: "epic", stats: { spd: 5 }, statMult: { atk: 0.25, hp: 0.14, def: 0.12 }, description: "Giáo của vệ thần chiến trận — mỗi đòn đánh che chắn cho đồng đội phía sau.", basePrice: 3920, passive: { kind: "lifeLink", pct: 0.08, description: "Mỗi đòn đánh thường: tạo khiên 8% HP tối đa cho đồng đội HP% thấp nhất (tối đa 1 lần/vòng)" } },
  { id: "w_silentbow", name: "Nỏ Im Lặng Huyết Thệ", kind: "equip", slot: "weapon", rarity: "epic", stats: { spd: 8, crit: 7, acc: 8 }, statMult: { atk: 0.25 }, description: "Mũi tên phủ bùa im lặng — khóa họng kẻ địch trước khi họ kịp hét.", basePrice: 3980, passive: { kind: "onHit", status: "silence", chance: 0.14, value: 1, turns: 1, name: "Im Lặng Huyết", description: "14% gây Silence 1 lượt (địch không thể dùng kỹ năng, chỉ đánh thường)" } },

  // ── LEGENDARY unique ───────────────────────────────────────────────────
  { id: "w_absorbhammer", name: "Chiến Búa Hấp Lực", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 8 }, statMult: { atk: 0.36, hp: 0.18, def: 0.16 }, description: "Chiến búa tôi luyện qua hàng nghìn trận chiến — mỗi đòn địch giáng xuống lại tiếp thêm uy lực.", basePrice: 8900, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 0.04, maxStacks: 8, description: "Mỗi lần bị tấn công: +4% ATK gốc vĩnh viễn (tối đa 8 lần = +32% ATK)" } },
  { id: "w_critstorm", name: "Lôi Kích Tuyệt Mệnh Kiếm", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 12, critDmg: 16, spd: 10 }, statMult: { atk: 0.37 }, description: "Mỗi cú chí mạng tích điện — đủ 3 lần, phóng sét hủy diệt.", basePrice: 9100, passive: { kind: "bounty", goldPerKill: 0, statBonus: "crit", bonusPerKill: 4, description: "Mỗi CRIT liên tiếp: +4 Crit% tạm thời (reset khi không crit). Sau 3 CRIT liên tiếp: giáng 140% ATK sét chuẩn" } },
  { id: "w_yinyang", name: "Trượng Âm Dương Thiên Địa", kind: "equip", slot: "weapon", rarity: "legendary", stats: { crit: 10, critDmg: 14, spd: 8 }, statMult: { mag: 0.38, res: 0.14 }, description: "Trượng chứa hai nguồn lực đối nghịch — luân phiên Lửa và Băng.", basePrice: 9000, passive: { kind: "onHit", status: "burn", chance: 0.40, value: 0.045, turns: 2, name: "Âm Dương Hoán Đổi", description: "Luân phiên mỗi lượt: [Lửa] 40% Bỏng 4.5%×2 lượt / [Băng] 16% đóng băng địch 1 lượt" } },
  { id: "w_markerbow", name: "Huyết Ấn Thần Cung", kind: "equip", slot: "weapon", rarity: "legendary", stats: { spd: 11, crit: 11, critDmg: 14 }, statMult: { atk: 0.36 }, description: "Mỗi mũi tên đầu tiên khắc dấu huyết — mũi thứ hai xé toang vết thương.", basePrice: 9250, passive: { kind: "onHit", status: "bleed", chance: 0.34, value: 0.045, turns: 3, name: "Dấu Huyết", description: "34% gây Chảy Máu 4.5%/lượt×3. Đòn vào địch đang Chảy Máu: gây thêm 4% HP tối đa địch" } },
  { id: "w_allywand", name: "Thánh Trượng Đồng Minh", kind: "equip", slot: "weapon", rarity: "legendary", stats: { spd: 9, crit: 8 }, statMult: { mag: 0.36, hp: 0.14, res: 0.18 }, description: "Pháp trượng kết nối ý chí cả đội — mỗi kỹ năng đồng đội được thiên khí gia hộ.", basePrice: 8800, passive: { kind: "manaRegen", amount: 16, description: "+16 NL/lượt. Khi BẤT KỲ đồng đội dùng kỹ năng: 30% người đó nhận +25% ATK trong 2 lượt" } },

  // ── MYTHIC unique ───────────────────────────────────────────────────────
  { id: "w_dominionblade", name: "Đại Kiếm Vong Quốc Bá Vương", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 14, critDmg: 20, spd: 12 }, statMult: { atk: 0.56, hp: 0.16 }, description: "Kiếm của bá vương đã diệt cả vương triều — tự kích hoạt tuyệt kỹ liên tục.", basePrice: 19500, passive: { kind: "autoUlt", energyPerTurn: 22, description: "+22 NL/lượt. Khi đầy NL: tự tung ult" } },
  { id: "w_deathpoint", name: "Dao Tử Huyệt Huyền Khí", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 15, critDmg: 22, spd: 14 }, statMult: { atk: 0.54 }, description: "Điểm chết được khắc trên lưỡi dao — đâm trúng, mọi hồi phục đều vô nghĩa.", basePrice: 19000, passive: { kind: "onHit", status: "poison", chance: 0.18, value: 0.03, turns: 2, name: "Tử Huyệt", description: "18% gây Tử Huyệt 2 lượt: chặn hồi HP (regen, lifesteal, shield vô hiệu) + 3% HP/lượt" } },
  { id: "w_piercingbow", name: "Xuyên Phá Thần Cung", kind: "equip", slot: "weapon", rarity: "mythic", stats: { spd: 12, crit: 14, critDmg: 16 }, statMult: { atk: 0.48 }, description: "Mũi tên xuyên qua 3 kẻ địch — giảm ATK thuần & bỏ hút máu để cân bằng AoE.", basePrice: 20500, passive: { kind: "chainLightning", targets: 3, dmgPct: 0.55, stunChance: 0.16, description: "Mọi đòn đánh thường xuyên qua địch kế: giảm dần theo 55%, 16% gây Chảy Máu" } },
  { id: "w_soulswap", name: "Trượng Hoán Mệnh Sinh Tử", kind: "equip", slot: "weapon", rarity: "mythic", stats: { crit: 10, spd: 10 }, statMult: { mag: 0.62, hp: 0.24, res: 0.22 }, description: "Trượng ký giao ước sinh tử — khi đồng đội ngã xuống, người cầm trượng đứng dậy thay.", basePrice: 19500, passive: { kind: "lifeLink", pct: 0.5, description: "Khi đồng đội chết lần đầu trong trận: truyền sinh lực cứu sống họ (1 lần/trận)" } },

  // ── CELESTIAL unique ────────────────────────────────────────────────────
  { id: "w_earthpulse", name: "Rìu Địa Mạch Thiên Cổ", kind: "equip", slot: "weapon", rarity: "celestial", stats: { crit: 13, critDmg: 16, spd: 10, lifesteal: 6 }, statMult: { atk: 0.68, hp: 0.20, def: 0.18 }, description: "Rìu gắn kết với long mạch đất — lan rung chấn diện rộng.", basePrice: 62000, passive: { kind: "chainLightning", targets: 3, dmgPct: 0.36, stunChance: 0.15, description: "Mọi đòn đánh thường: lan rung chấn 36% sát thương sang 3 địch. 15% mỗi kẻ bị choáng 1 lượt" } },
  { id: "w_galaxystaff", name: "Trượng Thiên Hà Vô Tận", kind: "equip", slot: "weapon", rarity: "celestial", stats: { crit: 16, critDmg: 24, spd: 14 }, statMult: { mag: 0.80, res: 0.20 }, description: "Trượng chứa cả thiên hà — mỗi lượt lại sáng rực thêm một ngôi sao.", basePrice: 63000, passive: { kind: "scalingPerTurn", stat: "mag", amountPerTurn: 0.04, maxStacks: 12, description: "+4% MAG gốc/lượt (tối đa 12 lượt = +48% MAG)" } },

  // ── TRANSCENDENT unique — statMult ~1.06 ────────────────────────────────
  { id: "w_painconverter", name: "Kiếm Nghịch Thương Huyết Lực", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 14, critDmg: 18, spd: 14 }, statMult: { atk: 0.96, hp: 0.22, def: 0.20 }, description: "Kiếm của vị thần chịu đựng — chuyển hóa 20% sát thương nhận về thành ATK và năng lượng.", basePrice: 110000, passive: { kind: "manaShield", dmgToEnergy: 0.20, maxPct: 0.8, description: "20% sát thương nhận về → tăng ATK (tối đa +60% ATK gốc) và hồi năng lượng (tối đa 80% HP/trận)" } },
  { id: "w_phantomclone", name: "Kiếm Nhân Bản Hư Ảo", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 20, critDmg: 28, spd: 18, eva: 12 }, statMult: { atk: 1.02 }, description: "Kẻ tấn công hay bóng ma? Cả hai đều thật — và cả hai đều giết.", basePrice: 117000, passive: { kind: "echoStrike", echoPct: 0.75, echoDelay: 0, description: "30% khi đánh: bóng ma xuất hiện tung thêm 75% sát thương" } },
  { id: "w_timereverse", name: "Trượng Nghịch Thời Hỗn Mang", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { crit: 16, critDmg: 22, spd: 16 }, statMult: { mag: 1.02, res: 0.26 }, description: "Trượng đảo ngược dòng thời gian — địch dùng kỹ năng là địch mất thêm thời gian.", basePrice: 118000, passive: { kind: "timeWarp", cdFlatReduction: 1, description: "Khi địch dùng kỹ năng: 25% tăng +1 CD (+2 CD với ult). Đồng đội giảm 1 CD mỗi khi ta dùng kỹ năng" } },
  { id: "w_delaybow", name: "Định Mệnh Tử Cung", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { spd: 20, crit: 20, critDmg: 28 }, statMult: { atk: 1.02 }, description: "Mũi tên đánh dấu tương lai — 1 lượt sau, số mệnh kẻ địch được chốt.", basePrice: 113000, passive: { kind: "echoStrike", echoPct: 0.95, echoDelay: 1, description: "Mỗi đòn đánh thường: cuối lượt sau địch nhận thêm 95% sát thương đó" } },
  { id: "w_guardretribute", name: "Chiến Búa Vệ Thần Phẫn Nộ", kind: "equip", slot: "weapon", rarity: "transcendent", stats: { lifesteal: 8, spd: 12 }, statMult: { atk: 0.94, hp: 0.30, def: 0.28 }, description: "Búa của vị thần bảo hộ — sẵn sàng trừng phạt kẻ tấn công đội hình.", basePrice: 115000, passive: { kind: "counterstrike", pct: 0.65, chance: 0.5, description: "Khi đồng đội nhận ≥20% HP sát thương 1 đòn (50%, 60% ATK) hoặc bản thân bị đánh (30%, 70% ATK): phản kích" } },

  // ── DIVINE unique — statMult ~1.38 ──────────────────────────────────────
  { id: "w_symbioblade", name: "Kiếm Đồng Tâm Hiệp Lực", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 20, critDmg: 28, lifesteal: 8, spd: 16 }, statMult: { atk: 1.32, hp: 0.24, def: 0.20 }, description: "Kiếm cộng sinh với linh hồn đội — càng nhiều đồng đội, càng vô địch.", basePrice: 220000, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 0.06, maxStacks: 3, description: "+6% ATK gốc cho mỗi đồng đội còn sống (tối đa 3 = +18% ATK). Khi đồng đội chết, mất 1 tầng nhưng phản kích 120% ATK lên kẻ giết" } },
  { id: "w_spelleater", name: "Trượng Hút Thần Pháp Lực", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 18, critDmg: 24, spd: 16, lifesteal: 6 }, statMult: { mag: 1.34, res: 0.30, hp: 0.16 }, description: "Trượng ăn phép thuật — hút năng lượng và cộng MAG gốc mỗi lần chịu đòn phép.", basePrice: 225000, passive: { kind: "soulDrain", energySteal: 25, stealPct: 0.05, description: "Khi bị phép đánh: hút 25 NL từ kẻ đó + +5% MAG gốc vĩnh viễn (tối đa 5 lần)." } },
  { id: "w_lastbreath", name: "Kiếm Hơi Thở Cuối Cùng", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 22, critDmg: 34, spd: 20, lifesteal: 12 }, statMult: { atk: 1.42 }, description: "Lưỡi kiếm sáng nhất khi người cầm sắp tắt — giữa ranh giới sống chết, sức mạnh vô biên.", basePrice: 230000, passive: { kind: "bloodPact", hpCostPct: 0.04, dmgBonus: 1.25, description: "Khi HP < 38%: ×2.25 tổng sát thương. Mỗi lượt tự tiêu hao 4% HP (không thể chết từ hiệu ứng này)." } },
  { id: "w_ultrachain", name: "Quyền Trượng Thiên Phán", kind: "equip", slot: "weapon", rarity: "divine", stats: { crit: 16, critDmg: 22, spd: 16 }, statMult: { mag: 1.18, res: 0.24, hp: 0.16 }, description: "Quyền trượng cộng hưởng tuyệt kỹ đồng đội — thuế hỗ trợ giảm chỉ số cá nhân.", basePrice: 228000, passive: { kind: "timeWarp", cdFlatReduction: 1, description: "Khi BẤT KỲ đồng đội tung ult: 35% đồng đội khác giảm 1 CD ult (bản thân giảm 2). Khi ta dùng kỹ năng: giảm 1 CD đồng đội" } },

  // ── PRIMORDIAL unique — statMult ~1.75 ──────────────────────────────────
  { id: "w_heartseeker", name: "Huyết Tâm Tuyệt Tình Kiếm", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 28, critDmg: 42, spd: 24, acc: 20 }, statMult: { atk: 1.76, hp: 0.20 }, description: "Kiếm không cần lực — nó biết tim địch ở đâu và đâm thẳng vào đó.", basePrice: 555000, passive: { kind: "execute", threshold: 0.43, bonus: 1.15, description: "Địch dưới 43% HP: +115% sát thương. Bỏ qua né tránh." } },
  { id: "w_loopstaff", name: "Trượng Vòng Lặp Vĩnh Hằng", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 24, critDmg: 36, spd: 24 }, statMult: { mag: 1.72, res: 0.34 }, description: "Trượng nắm giữ bộ nhớ phép thuật — kỹ năng một lần là mãi mãi.", basePrice: 570000, passive: { kind: "autoUlt", energyPerTurn: 30, description: "Sau mỗi kỹ năng: gây thêm 50% sát thương lặp lại sau 2 lượt. +30 NL/lượt và tự động tung ult." } },
  { id: "w_shadowself", name: "Hắc Ảnh Thế Thân Nhận", kind: "equip", slot: "weapon", rarity: "primordial", stats: { crit: 18, critDmg: 26, spd: 18, eva: 14, lifesteal: 8 }, statMult: { atk: 1.38 }, description: "Khi chết, bóng ma đứng dậy — thuế hồi sinh nên ATK thuần thấp hơn cùng bậc.", basePrice: 568000, passive: { kind: "battleStart", effect: "shield", value: 0.18, turns: 99, description: "Vào trận: khiên 18% HP. Khi về 0 HP lần đầu: hồi sinh với 35% HP, đầy NL và +30% ATK." } },
]

// ============================================================
// Armors (hp / def / res focused)
// ============================================================
const ARMORS: ItemTemplate[] = [
  // Common — flat nhẹ + statMult ~0.08
  { id: "a_clothrobe", name: "Áo Choàng Vải", kind: "equip", slot: "armor", rarity: "common", stats: { hp: 70, def: 8, res: 8 }, statMult: { hp: 0.08, def: 0.07, res: 0.07 }, description: "Áo choàng vải dày.", basePrice: 440 },
  { id: "a_leather", name: "Giáp Da Sói", kind: "equip", slot: "armor", rarity: "common", stats: { hp: 80, def: 12 }, statMult: { hp: 0.09, def: 0.09 }, description: "Da sói được phơi khô.", basePrice: 440 },
  { id: "a_studded", name: "Giáp Đinh Sắt", kind: "equip", slot: "armor", rarity: "common", stats: { hp: 65, def: 9, eva: 4 }, statMult: { hp: 0.07, def: 0.07 }, description: "Da gắn đinh sắt — chống đâm.", basePrice: 460 },
  { id: "a_apprenticerobe", name: "Áo Học Sĩ", kind: "equip", slot: "armor", rarity: "common", stats: { hp: 65, res: 12, mag: 6 }, statMult: { hp: 0.07, res: 0.09, mag: 0.05 }, description: "Áo của pháp sư tập sự.", basePrice: 460 },
  { id: "a_huntervest", name: "Áo Giáp Thợ Săn", kind: "equip", slot: "armor", rarity: "common", stats: { hp: 60, def: 8, spd: 5 }, statMult: { hp: 0.07, def: 0.06 }, description: "Áo giáp da nhẹ giúp thợ săn di chuyển linh hoạt.", basePrice: 460 },

  // Rare — flat vừa + statMult ~0.16
  { id: "a_chain", name: "Giáp Xích Sắt", kind: "equip", slot: "armor", rarity: "rare", stats: { hp: 160, def: 20, res: 14 }, statMult: { hp: 0.17, def: 0.16, res: 0.12 }, description: "Lưới xích thép.", basePrice: 1400 },
  { id: "a_silkrobe", name: "Áo Tơ Pháp Sư", kind: "equip", slot: "armor", rarity: "rare", stats: { hp: 135, res: 22, def: 10, mag: 12 }, statMult: { hp: 0.15, res: 0.18, mag: 0.10 }, description: "Áo dệt từ tơ pháp linh.", basePrice: 1400 },
  { id: "a_brigandine", name: "Giáp Lữ Khách", kind: "equip", slot: "armor", rarity: "rare", stats: { hp: 130, def: 16, spd: 5 }, statMult: { hp: 0.14, def: 0.14 }, description: "Giáp da bọc thép, linh hoạt.", basePrice: 1450, passive: { kind: "regen", pct: 0.010, description: "Hồi 1.0% HP mỗi lượt" } },
  { id: "a_thornmail", name: "Giáp Gai", kind: "equip", slot: "armor", rarity: "rare", stats: { hp: 145, def: 18 }, statMult: { hp: 0.16, def: 0.16 }, description: "Giáp lưng có gai.", basePrice: 1450, passive: { kind: "thorns", pct: 0.14, description: "Phản 14% sát thương vật lý nhận về kẻ tấn công" } },

  // Epic — statMult HP ~0.31, DEF/RES ~0.28
  { id: "a_plate", name: "Giáp Tấm Hiệp Sĩ", kind: "equip", slot: "armor", rarity: "epic", stats: {}, statMult: { hp: 0.38, def: 0.35, res: 0.27 }, description: "Bộ giáp thuần chống chịu — chỉ số phòng thủ cao nhất bậc Sử Thi.", basePrice: 3800 },
  { id: "a_arcanevest", name: "Áo Phù Văn Cổ", kind: "equip", slot: "armor", rarity: "epic", stats: { crit: 6 }, statMult: { hp: 0.28, res: 0.30, mag: 0.14 }, description: "Áo khắc bùa bảo hộ cho pháp sư.", basePrice: 3800, passive: { kind: "battleStart", effect: "shield", value: 0.12, turns: 99, description: "Vào trận tạo khiên 12% HP tối đa" } },
  { id: "a_phoenixmail", name: "Giáp Lửa Phượng", kind: "equip", slot: "armor", rarity: "epic", stats: { lifesteal: 4 }, statMult: { hp: 0.28, def: 0.26, res: 0.22 }, description: "Giáp dệt lông phượng hoàng.", basePrice: 3900, passive: { kind: "regen", pct: 0.014, description: "Hồi 1.4% HP mỗi lượt" } },
  { id: "a_obsidianplate", name: "Giáp Hắc Diệu", kind: "equip", slot: "armor", rarity: "epic", stats: {}, statMult: { hp: 0.32, def: 0.32, res: 0.24 }, description: "Giáp đá đen — phản đòn.", basePrice: 3900, passive: { kind: "thorns", pct: 0.24, description: "Phản 24% sát thương vật lý" } },
  { id: "a_phantom_wrap", name: "Giáp Huyễn Bào", kind: "equip", slot: "armor", rarity: "epic", stats: { eva: 9 }, statMult: { hp: 0.30, def: 0.23, res: 0.35 }, description: "Giáp dệt từ sương ma — kháng pháp biến thành giáp vật lý.", basePrice: 4000, passive: { kind: "statAmplify", baseStat: "res", targetStat: "def", pct: 0.35, description: "+35% RES gốc cộng vào DEF (build full-kháng pháp = bền cả hai loại đòn)" } },

  // Legendary — statMult HP ~0.44, DEF/RES ~0.38
  { id: "a_dragonscale", name: "Giáp Vảy Rồng", kind: "equip", slot: "armor", rarity: "legendary", stats: { lifesteal: 5 }, statMult: { hp: 0.42, def: 0.38, res: 0.30 }, description: "Vảy rồng tự hồi — bảo vệ tăng theo sức sống của người mặc.", basePrice: 8500, passive: { kind: "regen", pct: 0.016, description: "Hồi 1.6% HP mỗi lượt" } },
  { id: "a_eternalbastion", name: "Giáp Trường Tồn", kind: "equip", slot: "armor", rarity: "legendary", stats: {}, statMult: { hp: 0.46, def: 0.42, res: 0.36 }, description: "Khiên hộ thân của các vương cổ.", basePrice: 8500, passive: { kind: "battleStart", effect: "shield", value: 0.18, turns: 99, description: "Vào trận tạo khiên 18% HP tối đa" } },
  { id: "a_thornedaegis", name: "Aegis Gai Thép", kind: "equip", slot: "armor", rarity: "legendary", stats: {}, statMult: { hp: 0.46, def: 0.44, res: 0.32 }, description: "Khiên đầy gai sắc.", basePrice: 8500, passive: { kind: "thorns", pct: 0.28, description: "Phản 28% sát thương vật lý" } },
  { id: "a_ironfortress", name: "Giáp Thiết Lũy", kind: "equip", slot: "armor", rarity: "legendary", stats: {}, statMult: { hp: 0.24, def: 0.44, res: 0.22 }, description: "Giáp nặng như pháo đài — lớp giáp sắt bảo vệ ngay cả nội tạng.", basePrice: 8800, passive: { kind: "statAmplify", baseStat: "def", targetStat: "hp", pct: 6.0, description: "+600% DEF gốc cộng vào HP (càng nhiều giáp càng nhiều máu)" } },
  { id: "a_mirrorplate", name: "Giáp Gương Phản Hồn", kind: "equip", slot: "armor", rarity: "legendary", stats: {}, statMult: { hp: 0.44, def: 0.40, res: 0.32 }, description: "Giáp ma thuật — mỗi đòn tấn công đều có thể phản lại.", basePrice: 9000, passive: { kind: "counterstrike", pct: 0.42, chance: 0.45, description: "45% phản đòn 42% sát thương vật lý nhận về" } },
  { id: "a_soulshield", name: "Giáp Linh Hồn Bất Diệt", kind: "equip", slot: "armor", rarity: "legendary", stats: {}, statMult: { hp: 0.46, def: 0.38, res: 0.38 }, description: "Linh hồn của kẻ chết làm giáp.", basePrice: 9400, passive: { kind: "lifeLink", pct: 0.18, description: "Khi thành viên đồng đội chết, hồi 18% HP tối đa" } },
  { id: "a_soulweave", name: "Áo Dệt Linh Hồn", kind: "equip", slot: "armor", rarity: "legendary", stats: { eva: 8 }, statMult: { hp: 0.42, res: 0.44, def: 0.34, mag: 0.18 }, description: "Áo của đại pháp sư — hấp thụ sát thương thành năng lượng thần bí.", basePrice: 9000, passive: { kind: "manaShield", dmgToEnergy: 0.22, maxPct: 0.55, description: "22% mỗi sát thương nhận → năng lượng (tối đa 55% HP/trận)" } },

  // Mythic — statMult HP ~0.64, DEF/RES ~0.56
  { id: "a_voidplate", name: "Giáp Hư Không", kind: "equip", slot: "armor", rarity: "mythic", stats: { eva: 10 }, statMult: { hp: 0.62, def: 0.56, res: 0.52 }, description: "Mặc giáp này như đứng giữa hai thực tại.", basePrice: 18000, passive: { kind: "regen", pct: 0.016, description: "Hồi 1.6% HP mỗi lượt" } },
  { id: "a_dawnward", name: "Giáp Bình Minh", kind: "equip", slot: "armor", rarity: "mythic", stats: {}, statMult: { hp: 0.62, def: 0.56, res: 0.52 }, description: "Giáp ánh bình minh — khiên mở trận dày dặn.", basePrice: 18000, passive: { kind: "battleStart", effect: "shield", value: 0.24, turns: 99, description: "Vào trận tạo khiên 24% HP tối đa" } },
  { id: "a_vengeful", name: "Thần Giáp Phục Thù", kind: "equip", slot: "armor", rarity: "mythic", stats: { eva: 8 }, statMult: { hp: 0.64, def: 0.56, res: 0.50 }, description: "Thần giáp tàn khốc — mọi đòn đánh vào đều bị trả đũa.", basePrice: 20000, passive: { kind: "counterstrike", pct: 0.45, chance: 0.50, description: "50% phản đòn 45% sát thương nhận về — cả ma thuật" } },
  { id: "a_chronoplate", name: "Giáp Thời Gian Vĩnh Hằng", kind: "equip", slot: "armor", rarity: "mythic", stats: {}, statMult: { hp: 0.68, def: 0.62, res: 0.56 }, description: "Mỗi lượt giáp này ngày càng vững chãi hơn.", basePrice: 22000, passive: { kind: "scalingPerTurn", stat: "def", amountPerTurn: 0.05, maxStacks: 12, description: "+5% DEF gốc mỗi lượt (tối đa 12 lần = +60% DEF)" } },
  { id: "a_prismatic", name: "Giáp Lăng Kính Vạn Chiều", kind: "equip", slot: "armor", rarity: "mythic", stats: { eva: 11 }, statMult: { hp: 0.62, def: 0.54, res: 0.52 }, description: "Giáp phản chiếu mọi sát thương — cả ma thuật lẫn vũ lực.", basePrice: 21000, passive: { kind: "mirrorShield", reflectMag: 0.30, reflectPhys: 0.22, description: "Phản 30% phép và 22% vật lý. Khi phản sát thương lớn, có 35% làm choáng kẻ tấn công" } },

  // Celestial — statMult HP ~0.88, DEF/RES ~0.78 (sửa tụt bậc so với Mythic)
  { id: "a_celestial", name: "Áo Thiên Quang", kind: "equip", slot: "armor", rarity: "celestial", stats: { spd: 14, lifesteal: 6 }, statMult: { hp: 0.90, def: 0.78, res: 0.78 }, description: "Dệt từ ánh sao đầu tiên — vượt trội hoàn toàn giáp Thần Thoại.", basePrice: 60000, passive: { kind: "regen", pct: 0.022, description: "Hồi 2.2% HP mỗi lượt" } },

  // Transcendent — statMult HP ~1.16, DEF/RES ~1.04
  { id: "a_ironwrath", name: "Giáp Thịnh Nộ Sắt Thần", kind: "equip", slot: "armor", rarity: "transcendent", stats: { eva: 10 }, statMult: { hp: 1.18, def: 1.08, res: 0.98 }, description: "Giáp của thần chiến tranh — càng bị đánh càng nguy hiểm hơn.", basePrice: 105000, passive: { kind: "scalingPerTurn", stat: "def", amountPerTurn: 0.035, maxStacks: 15, description: "Mỗi lượt +3.5% DEF gốc (tối đa 15 lần = +52.5% DEF). Gai phản 25% vật lý" } },
  { id: "a_lifeanchor", name: "Giáp Neo Sinh Mệnh", kind: "equip", slot: "armor", rarity: "transcendent", stats: { lifesteal: 6 }, statMult: { hp: 1.14, def: 1.02, res: 0.98 }, description: "Neo chặt linh hồn vào thể xác — một lần trong trận sống sót thay vì bị hạ gục.", basePrice: 112000, passive: { kind: "battleStart", effect: "shield", value: 0.28, turns: 99, description: "Vào trận tạo khiên 28% HP. KHI CHẾT LẦN ĐẦU: sống với 20% HP thay vì bị hạ (1 lần/trận)" } },

  // Divine — statMult HP ~1.50, DEF/RES ~1.34
  { id: "a_fortress", name: "Thần Giáp Bất Diệt", kind: "equip", slot: "armor", rarity: "divine", stats: {}, statMult: { hp: 1.64, def: 1.54, res: 1.44 }, description: "Pháo đài di động — chuyên thuần chống chịu và phản mọi sát thương.", basePrice: 215000, passive: { kind: "thorns", pct: 0.35, description: "Phản 35% mọi sát thương. Giảm 20% sát thương nhận vào." } },
  { id: "a_soulbond", name: "Giáp Liên Kết Linh Hồn", kind: "equip", slot: "armor", rarity: "divine", stats: { lifesteal: 6 }, statMult: { hp: 1.28, def: 1.15, res: 1.12 }, description: "Giáp kết nối tâm hồn — đỡ đòn cho đồng đội nguy cấp (thuế hỗ trợ giảm giáp cá nhân).", basePrice: 230000, passive: { kind: "lifeLink", pct: 0.18, description: "Khi đồng đội dưới 25% HP, tự động đỡ 40% sát thương cho họ. Khi đồng đội chết, hồi 18% HP" } },

  // Primordial — statMult HP ~1.90, DEF/RES ~1.70
  { id: "a_nullplate", name: "Giáp Hủy Diệt Nguyên Thủy", kind: "equip", slot: "armor", rarity: "primordial", stats: { eva: 16, lifesteal: 10 }, statMult: { hp: 1.90, def: 1.72, res: 1.68 }, description: "Giáp trước khi khái niệm 'sát thương' tồn tại — mọi debuff bị lật ngược.", basePrice: 530000, passive: { kind: "mirrorShield", reflectMag: 0.42, reflectPhys: 0.32, description: "Phản 42% phép và 32% vật lý. 50% hấp thụ debuff biến thành +8% ATK/MAG (tối đa 10 lần). Regen 4% HP/lượt" } },
]

// ============================================================
// Trinkets (jewelry)
// ============================================================
const TRINKETS: ItemTemplate[] = [
  // Common — flat nhẹ + statMult ~0.06
  { id: "t_amulet", name: "Bùa May Mắn", kind: "equip", slot: "trinket", rarity: "common", stats: { crit: 3, eva: 3 }, statMult: { atk: 0.05 }, description: "Một chiếc bùa nhỏ.", basePrice: 480 },
  { id: "t_copperring", name: "Nhẫn Đồng", kind: "equip", slot: "trinket", rarity: "common", stats: { atk: 5, hp: 35 }, statMult: { atk: 0.06, hp: 0.04 }, description: "Nhẫn đồng đơn giản.", basePrice: 440 },
  { id: "t_ironpendant", name: "Mặt Dây Sắt", kind: "equip", slot: "trinket", rarity: "common", stats: { def: 7, res: 7, hp: 45 }, statMult: { hp: 0.06, def: 0.06, res: 0.06 }, description: "Mặt dây bảo hộ.", basePrice: 460 },
  { id: "t_silverearring", name: "Khuyên Bạc", kind: "equip", slot: "trinket", rarity: "common", stats: { mag: 6, acc: 5 }, statMult: { mag: 0.06 }, description: "Khuyên bạc tinh tế.", basePrice: 480 },
  { id: "t_runicstone", name: "Đá Khắc Rune", kind: "equip", slot: "trinket", rarity: "common", stats: { mag: 5, hp: 30 }, statMult: { mag: 0.06, hp: 0.04 }, description: "Đá nhỏ khắc văn cổ.", basePrice: 480 },

  // Rare — flat vừa + statMult ~0.12
  { id: "t_focusring", name: "Nhẫn Tập Trung", kind: "equip", slot: "trinket", rarity: "rare", stats: { mag: 12, acc: 8, crit: 5 }, statMult: { mag: 0.13 }, description: "Đá trung tâm phát sáng yếu.", basePrice: 1400 },
  { id: "t_bloodband", name: "Vòng Huyết Mạch", kind: "equip", slot: "trinket", rarity: "rare", stats: { atk: 10, lifesteal: 5, hp: 40 }, statMult: { atk: 0.11, hp: 0.05 }, description: "Vòng tay tẩm huyết.", basePrice: 1450 },
  { id: "t_swiftband", name: "Vòng Phong Linh", kind: "equip", slot: "trinket", rarity: "rare", stats: { atk: 9, spd: 8, eva: 5 }, statMult: { atk: 0.10 }, description: "Vòng tay nhẹ tựa lông.", basePrice: 1450 },
  { id: "t_warpendant", name: "Mặt Dây Chiến Trận", kind: "equip", slot: "trinket", rarity: "rare", stats: { atk: 10, def: 10, hp: 60 }, statMult: { atk: 0.10, hp: 0.07 }, description: "Mặt dây của lính veteran.", basePrice: 1450, passive: { kind: "battleStart", effect: "atkUp", value: 14, turns: 3, description: "Vào trận +14% ATK trong 3 lượt" } },
  { id: "t_slayer_seal", name: "Ấn Đoạt Mệnh", kind: "equip", slot: "trinket", rarity: "rare", stats: { atk: 10, crit: 5 }, statMult: { atk: 0.12 }, description: "Ấn ma thuật ghi nhận từng cái chết — trao quyền năng cho chủ nhân.", basePrice: 1500, passive: { kind: "bounty", goldPerKill: 20, statBonus: "atk", bonusPerKill: 6, maxKills: 5, description: "+20 vàng và +6 ATK vĩnh viễn mỗi khi hạ địch (tối đa 5 lần)" } },

  // Epic — statMult ~0.23
  { id: "t_swiftcloak", name: "Khuyên Phong", kind: "equip", slot: "trinket", rarity: "epic", stats: { eva: 7, crit: 6 }, statMult: { spd: 0.14, atk: 0.22 }, description: "Khuyên tai biến gió thành cánh — tốc độ thực sự xuất phát từ bản năng.", basePrice: 3800 },
  { id: "t_manaprism", name: "Lăng Kính Pháp Lực", kind: "equip", slot: "trinket", rarity: "epic", stats: { crit: 7 }, statMult: { mag: 0.24, res: 0.14 }, description: "Lăng kính tích trữ pháp lực — khuếch đại khả năng phép thuật tiềm ẩn.", basePrice: 3800, passive: { kind: "manaRegen", amount: 14, description: "+14 năng lượng mỗi lượt" } },
  { id: "t_bloodgem", name: "Huyết Ngọc Bảo Thạch", kind: "equip", slot: "trinket", rarity: "epic", stats: { lifesteal: 8, crit: 6, critDmg: 8 }, statMult: { atk: 0.21 }, description: "Viên hồng ngọc rỉ máu — chuyên hút máu, bù lại ATK thuần thấp hơn.", basePrice: 3900 },
  { id: "t_guardianbrooch", name: "Huy Hiệu Vệ Thần", kind: "equip", slot: "trinket", rarity: "epic", stats: { crit: 5 }, statMult: { hp: 0.22, def: 0.15, res: 0.15, atk: 0.19 }, description: "Huy hiệu hộ mệnh của cận vệ hoàng gia.", basePrice: 3900, passive: { kind: "battleStart", effect: "shield", value: 0.16, turns: 99, description: "Vào trận tạo khiên 16% HP" } },
  { id: "t_void_prism", name: "Lăng Kính Hư Vô", kind: "equip", slot: "trinket", rarity: "epic", stats: { crit: 6 }, statMult: { mag: 0.23, hp: 0.11, res: 0.15 }, description: "Lăng kính nuốt mọi ma thuật — kể cả ma thuật tấn công vào người đeo.", basePrice: 3950, passive: { kind: "manaShield", dmgToEnergy: 0.25, maxPct: 0.5, description: "25% sát thương phép nhận vào → năng lượng (tối đa 50% HP/trận)" } },

  // Legendary — statMult ~0.32
  { id: "t_phoenixfeather", name: "Lông Phượng Hoàng", kind: "equip", slot: "trinket", rarity: "legendary", stats: { lifesteal: 6, crit: 8 }, statMult: { hp: 0.22, mag: 0.30 }, description: "Một sợi lông từ phượng hoàng.", basePrice: 8500, passive: { kind: "regen", pct: 0.018, description: "Hồi 1.8% HP mỗi lượt" } },
  { id: "t_dragoneye", name: "Mắt Rồng Cổ", kind: "equip", slot: "trinket", rarity: "legendary", stats: { crit: 12, critDmg: 18, spd: 8 }, statMult: { atk: 0.32, mag: 0.18 }, description: "Mắt long tộc — nhìn thấu yếu điểm.", basePrice: 8500, passive: { kind: "execute", threshold: 0.30, bonus: 0.65, description: "+65% sát thương dưới 30% HP" } },
  { id: "t_stormcrown", name: "Vương Miện Phong Bão", kind: "equip", slot: "trinket", rarity: "legendary", stats: { crit: 10, eva: 8 }, statMult: { spd: 0.18, atk: 0.26, mag: 0.18 }, description: "Miện làm từ tia chớp tinh khôi — tốc độ là vũ khí.", basePrice: 8500, passive: { kind: "manaRegen", amount: 15, description: "+15 năng lượng mỗi lượt" } },
  { id: "t_windmark", name: "Dấu Phong Thần", kind: "equip", slot: "trinket", rarity: "legendary", stats: { spd: 12, eva: 9 }, statMult: { atk: 0.30 }, description: "Dấu của thần gió — kẻ nhanh nhất thường ra đòn chết người nhất.", basePrice: 8800, passive: { kind: "statAmplify", baseStat: "spd", targetStat: "crit", pct: 0.16, description: "+16% SPD gốc cộng vào Crit% (hero tốc độ cao tự nhiên crit nhiều hơn)" } },
  { id: "t_ghost_trophy", name: "Chiến Tích Huyễn Ma", kind: "equip", slot: "trinket", rarity: "legendary", stats: { eva: 10, crit: 9, critDmg: 12 }, statMult: { spd: 0.16, atk: 0.28 }, description: "Bộ sưu tập linh hồn địch thủ — mỗi linh hồn thêm sức nhanh.", basePrice: 9000, passive: { kind: "bounty", goldPerKill: 40, statBonus: "spd", bonusPerKill: 8, maxKills: 6, description: "+40 vàng và +8 SPD vĩnh viễn mỗi khi hạ địch (tối đa 6 lần)" } },

  // Mythic — statMult ~0.46
  { id: "t_voidcrown", name: "Vương Miện Hư Vô", kind: "equip", slot: "trinket", rarity: "mythic", stats: { crit: 13, critDmg: 20, spd: 12 }, statMult: { atk: 0.44, mag: 0.46 }, description: "Đeo lên đầu, bạn nghe tiếng vũ trụ.", basePrice: 18000, passive: { kind: "manaRegen", amount: 26, description: "+26 năng lượng mỗi lượt" } },
  { id: "t_souljewel", name: "Bảo Châu Linh Hồn", kind: "equip", slot: "trinket", rarity: "mythic", stats: { lifesteal: 9, crit: 10 }, statMult: { hp: 0.32, mag: 0.44 }, description: "Châu chứa nhiều linh hồn.", basePrice: 18000, passive: { kind: "regen", pct: 0.022, description: "Hồi 2.2% HP mỗi lượt" } },
  { id: "t_dualcore", name: "Lõi Song Nguyên Tố", kind: "equip", slot: "trinket", rarity: "mythic", stats: { crit: 14, critDmg: 20, spd: 10 }, statMult: { atk: 0.44, mag: 0.44 }, description: "Lõi kết hợp hai nguồn năng lượng — pháp lực và sức mạnh không còn phân biệt.", basePrice: 20000, passive: { kind: "statAmplify", baseStat: "mag", targetStat: "atk", pct: 0.28, description: "+28% MAG gốc cộng vào ATK (mage hybrid: build MAG để đánh thường mạnh hơn)" } },
  { id: "t_mirror_amulet", name: "Bùa Gương Vạn Ảnh", kind: "equip", slot: "trinket", rarity: "mythic", stats: { eva: 11, spd: 10, crit: 10, critDmg: 14 }, statMult: { res: 0.32, atk: 0.36, mag: 0.36 }, description: "Bùa ma thuật phản chiếu mọi loại sát thương — kẻ tấn công tự hại bản thân.", basePrice: 20000, passive: { kind: "mirrorShield", reflectMag: 0.24, reflectPhys: 0.18, description: "Phản 24% phép và 18% vật lý — cộng thêm vào EVA hiện có" } },

  // Celestial — statMult ~0.64
  { id: "t_eyeofcosmos", name: "Mắt Vũ Trụ", kind: "equip", slot: "trinket", rarity: "celestial", stats: { crit: 15, critDmg: 24, spd: 15, lifesteal: 6 }, statMult: { atk: 0.58, mag: 0.58 }, description: "Một mảnh nhãn cầu của Đấng Sáng Tạo.", basePrice: 60000, passive: { kind: "manaRegen", amount: 22, description: "+22 năng lượng mỗi lượt" } },
  { id: "t_pantheon_mark", name: "Thánh Ấn Thần Vực", kind: "equip", slot: "trinket", rarity: "celestial", stats: { crit: 16, critDmg: 26, spd: 16, lifesteal: 6 }, statMult: { atk: 0.66, mag: 0.66 }, description: "Mang thánh ấn này, mọi kẻ thù ngã xuống đều để lại di sản pháp lực.", basePrice: 65000, passive: { kind: "bounty", goldPerKill: 120, statBonus: "mag", bonusPerKill: 0.08, maxKills: 8, description: "+120 vàng và +8% MAG gốc mỗi khi hạ địch (tối đa 8 lần)" } },

  // Transcendent — statMult ~0.86
  { id: "t_reversal_mirror", name: "Gương Đảo Vận", kind: "equip", slot: "trinket", rarity: "transcendent", stats: { crit: 14, critDmg: 20, eva: 12 }, statMult: { hp: 0.34, mag: 0.74, atk: 0.56 }, description: "Gương huyền bí đảo ngược vận mệnh — crit nhận vào trở thành máu hồi (thuế phòng ngự giảm công).", basePrice: 102000, passive: { kind: "mirrorShield", reflectMag: 0.25, reflectPhys: 0.25, description: "Khi nhận CRIT (1 lần/vòng): giảm 50% sát thương đó và hồi 25% lượng chặn. Phản 25% mọi sát thương khác" } },
  { id: "t_temporal_gem", name: "Đá Thời Không Thất Lạc", kind: "equip", slot: "trinket", rarity: "transcendent", stats: { crit: 18, critDmg: 28, spd: 18 }, statMult: { atk: 0.86, mag: 0.86 }, description: "Viên đá kiểm soát thời gian — mỗi kẻ địch ngã xuống rút ngắn thời gian chờ.", basePrice: 110000, passive: { kind: "bounty", goldPerKill: 80, statBonus: "crit", bonusPerKill: 4, maxKills: 8, description: "Mỗi kill: -1 CD tất cả kỹ năng + +80 vàng + +4% Crit vĩnh viễn (tối đa 8 kill)" } },
  { id: "t_autoult_t", name: "Vòng Thiên Khải", kind: "equip", slot: "trinket", rarity: "transcendent", stats: { crit: 14, critDmg: 20, spd: 14 }, statMult: { atk: 0.78, mag: 0.78, hp: 0.22 }, description: "Năng lượng tự tích lũy — tuyệt kỹ tự động phóng khi đạt ngưỡng, kể cả ngoài lượt.", basePrice: 108000, passive: { kind: "autoUlt", energyPerTurn: 18, description: "+18 năng lượng mỗi lượt. Khi đầy năng lượng, tự động tung ult." } },
  { id: "t_phoenix_t", name: "Lõi Phượng Hoàng Bất Tử", kind: "equip", slot: "trinket", rarity: "transcendent", stats: { crit: 10, critDmg: 12 }, statMult: { hp: 0.65, atk: 0.50, mag: 0.50, def: 0.30, res: 0.30 }, description: "Hồi sinh một lần trong trận — thuế hồi sinh giảm chỉ số tấn công.", basePrice: 115000, passive: { kind: "phoenixCore", revivePct: 0.35, description: "Khi HP về 0 lần đầu: hồi sống với 35% HP tối đa và đầy năng lượng. Chỉ 1 lần/trận." } },

  // Divine — statMult ~1.12
  { id: "t_aether_core", name: "Lõi Thái Hư Thần Thánh", kind: "equip", slot: "trinket", rarity: "divine", stats: { crit: 20, critDmg: 30, lifesteal: 8, spd: 14 }, statMult: { atk: 1.12, mag: 1.12 }, description: "Lõi năng lượng thuần túy — đòn đánh nào cũng tích nạp năng lượng thần thánh.", basePrice: 205000, passive: { kind: "manaShield", dmgToEnergy: 0.3, maxPct: 2.0, description: "Sát thương GÂY RA nạp thêm năng lượng. Khi ≥72% năng lượng: +26% sát thương" } },
  { id: "t_supremacy_crown", name: "Vương Miện Chí Tôn", kind: "equip", slot: "trinket", rarity: "divine", stats: { crit: 22, critDmg: 34, lifesteal: 8, spd: 20 }, statMult: { atk: 1.18, mag: 1.18 }, description: "Vương miện của đấng ngồi trên tất cả — mỗi chiến thắng của đồng đội tăng sức mạnh của ta.", basePrice: 220000, passive: { kind: "scalingPerTurn", stat: "atk", amountPerTurn: 0.03, maxStacks: 12, description: "Mỗi lượt +3% ATK và +3% MAG gốc (tối đa 12 lượt). Khi ĐỒNG ĐỘI kill: +3% ATK/MAG tức thì" } },
  { id: "t_autoult_d", name: "Vương Miện Thiên Khải", kind: "equip", slot: "trinket", rarity: "divine", stats: { crit: 18, critDmg: 26, spd: 18 }, statMult: { atk: 1.04, mag: 1.04, hp: 0.28 }, description: "Vương miện thần thánh tự kích hoạt sức mạnh tối thượng liên tục.", basePrice: 215000, passive: { kind: "autoUlt", energyPerTurn: 26, description: "+26 năng lượng mỗi lượt. Khi đầy năng lượng, tự động tung ult." } },
  { id: "t_phoenix_d", name: "Ngọn Lửa Phượng Hoàng Thần Thánh", kind: "equip", slot: "trinket", rarity: "divine", stats: { crit: 12, critDmg: 16 }, statMult: { hp: 0.90, atk: 0.66, mag: 0.66, def: 0.40, res: 0.40 }, description: "Ngọn lửa thần thánh hồi sinh — đánh đổi công kích để giữ mạng.", basePrice: 220000, passive: { kind: "phoenixCore", revivePct: 0.45, description: "Khi HP về 0 lần đầu: hồi sống với 45% HP tối đa và đầy năng lượng. Chỉ 1 lần/trận." } },

  // Primordial — statMult ~1.45
  { id: "t_void_eye", name: "Mắt Hư Vô Nguyên Thủy", kind: "equip", slot: "trinket", rarity: "primordial", stats: { crit: 28, critDmg: 42, spd: 22, acc: 25 }, statMult: { atk: 1.48, mag: 1.48, hp: 0.25 }, description: "Con mắt nhìn thấy mọi điểm yếu trong vũ trụ — không thể né tránh, bùng nổ chí mạng.", basePrice: 510000, passive: { kind: "execute", threshold: 0.45, bonus: 1.15, description: "Kẻ địch dưới 45% HP nhận +115% sát thương. Bỏ qua Eva. 30% gây +50% sát thương" } },
  { id: "t_autoult_p", name: "Lõi Hỗn Nguyên Khải", kind: "equip", slot: "trinket", rarity: "primordial", stats: { crit: 22, critDmg: 34, spd: 24, lifesteal: 8 }, statMult: { atk: 1.42, mag: 1.42, hp: 0.35 }, description: "Lõi nguyên thủy liên tục giải phóng sức mạnh tối thượng — không thể kiểm soát.", basePrice: 520000, passive: { kind: "autoUlt", energyPerTurn: 45, description: "+45 năng lượng mỗi lượt. Ult tự kích hoạt liên tục." } },
  { id: "t_phoenix_p", name: "Phượng Hoàng Nguyên Thủy Bất Diệt", kind: "equip", slot: "trinket", rarity: "primordial", stats: { crit: 14, critDmg: 20, spd: 12 }, statMult: { hp: 1.20, atk: 0.88, mag: 0.88, def: 0.55, res: 0.55 }, description: "Phượng hoàng nguyên thủy — hồi sinh giữa trận, thuế công kích cân bằng.", basePrice: 530000, passive: { kind: "phoenixCore", revivePct: 0.55, description: "Khi HP về 0 lần đầu: hồi sống với 55% HP tối đa và đầy năng lượng. Chỉ 1 lần/trận." } },
]

// ============================================================
// Potions
// ============================================================
const POTIONS: ItemTemplate[] = [
  { id: "p_minor", name: "Bình Hồi Phục Nhỏ", kind: "potion", rarity: "common", potion: { healPct: 0.3 }, description: "Hồi 30% HP cho 1 đồng minh.", basePrice: 140 },
  { id: "p_minor_mana", name: "Bình Năng Lượng Nhỏ", kind: "potion", rarity: "common", potion: { energy: 30 }, description: "Hồi 30 năng lượng cho 1 đồng minh.", basePrice: 160 },
  { id: "p_medium", name: "Bình Hồi Phục Vừa", kind: "potion", rarity: "rare", potion: { healPct: 0.55 }, description: "Hồi 55% HP cho 1 đồng minh.", basePrice: 320 },
  { id: "p_medium_mana", name: "Bình Năng Lượng Vừa", kind: "potion", rarity: "rare", potion: { energy: 60 }, description: "Hồi 60 năng lượng.", basePrice: 350 },
  { id: "p_rage", name: "Linh Đan Phẫn Nộ", kind: "potion", rarity: "rare", potion: { buff: { kind: "atkUp", value: 50, turns: 3, name: "Phẫn Nộ" } }, description: "+50% ATK trong 3 lượt.", basePrice: 400 },
  { id: "p_haste", name: "Linh Đan Thần Tốc", kind: "potion", rarity: "rare", potion: { buff: { kind: "spdUp", value: 50, turns: 3, name: "Tốc Độ" } }, description: "+50% SPD trong 3 lượt.", basePrice: 400 },
  { id: "p_iron", name: "Linh Đan Sắt Đá", kind: "potion", rarity: "rare", potion: { buff: { kind: "defUp", value: 60, turns: 3, name: "Sắt Đá" } }, description: "+60% DEF trong 3 lượt.", basePrice: 400 },
  { id: "p_major", name: "Bình Hồi Phục Lớn", kind: "potion", rarity: "epic", potion: { healPct: 0.85 }, description: "Hồi 85% HP cho 1 đồng minh.", basePrice: 750 },
  { id: "p_major_mana", name: "Bình Năng Lượng Lớn", kind: "potion", rarity: "epic", potion: { energy: 100 }, description: "Hồi đầy năng lượng.", basePrice: 900 },
  { id: "p_regen", name: "Tiên Đan Hồi Sinh", kind: "potion", rarity: "epic", potion: { buff: { kind: "regen", value: 0.1, turns: 3, name: "Hồi Sinh" } }, description: "Hồi 10% HP mỗi lượt × 3 lượt.", basePrice: 720 },
  { id: "p_shield", name: "Linh Đan Hộ Thuẫn", kind: "potion", rarity: "epic", potion: { buff: { kind: "shield", value: 0.25, turns: 99, name: "Khiên Đan" } }, description: "Tạo khiên 25% HP tối đa.", basePrice: 780 },
  { id: "p_elixir", name: "Tiên Đan Bất Tử", kind: "potion", rarity: "legendary", potion: { healPct: 1.0, energy: 100, cleanse: true }, description: "Hồi đầy HP & Năng lượng, thanh tẩy debuff.", basePrice: 2200 },
  { id: "p_godblood", name: "Huyết Thần", kind: "potion", rarity: "mythic", potion: { healPct: 1.0, energy: 100, cleanse: true, buff: { kind: "atkUp", value: 100, turns: 3, name: "Huyết Cuồng" } }, description: "Hồi đầy + +100% ATK 3 lượt.", basePrice: 5000 },
  // ── THUỐC MAY MẮN ──────────────────────────────────────────────
  { id: "p_luck_small",  name: "Thuốc May Mắn Nhỏ",  kind: "potion", rarity: "rare",      potion: {}, description: "Tăng 25% may mắn trong 100 lần roll (tướng + phúc/kèo). Dịch chuyển xác suất từ common/rare lên bậc cao hơn.",  basePrice: 900 },
  { id: "p_luck_medium", name: "Thuốc May Mắn Vừa",  kind: "potion", rarity: "epic",      potion: {}, description: "Tăng 50% may mắn trong 100 lần roll (tướng + phúc/kèo). Dịch chuyển xác suất từ common/rare lên bậc cao hơn.",  basePrice: 2400 },
  { id: "p_luck_large",  name: "Thuốc May Mắn Lớn",  kind: "potion", rarity: "legendary", potion: {}, description: "Tăng 75% may mắn trong 100 lần roll (tướng + phúc/kèo). Dịch chuyển xác suất từ common/rare lên bậc cao hơn.",  basePrice: 5500 },
]

// ============================================================
// Artifacts (only obtainable via digging)
// ============================================================
const ARTIFACTS: ItemTemplate[] = [
  { id: "art_shard", name: "Mảnh Đá Cổ", kind: "artifact", rarity: "common", description: "Mảnh đá phát sáng yếu.", basePrice: 120 },
  { id: "art_coin", name: "Đồng Tiền Cổ", kind: "artifact", rarity: "rare", description: "Đồng tiền của một đế chế đã sụp đổ.", basePrice: 500 },
  { id: "art_scroll", name: "Cuộn Giấy Cổ Đại", kind: "artifact", rarity: "epic", description: "Bùa chú cổ.", basePrice: 1800 },
  { id: "art_relic", name: "Di Vật Hoàng Tộc", kind: "artifact", rarity: "legendary", description: "Vật trang sức của vị vua đã chết.", basePrice: 5500 },
  { id: "art_godshard", name: "Mảnh Linh Hồn Thần", kind: "artifact", rarity: "mythic", description: "Một mảnh linh hồn còn rung động.", basePrice: 18000 },
  { id: "art_cosmicegg", name: "Trứng Vũ Trụ", kind: "artifact", rarity: "celestial", description: "Bên trong ẩn chứa một vũ trụ sơ khai đang thành hình.", basePrice: 80000 },
  { id: "art_timecrystal", name: "Tinh Thể Thời Gian", kind: "artifact", rarity: "transcendent", description: "Tinh thể đóng băng một khoảnh khắc vĩnh cửu.", basePrice: 200000 },
  { id: "art_soulflame", name: "Ngọn Lửa Linh Hồn Vũ Trụ", kind: "artifact", rarity: "divine", description: "Ngọn lửa không bao giờ tắt từ nguồn gốc vũ trụ.", basePrice: 450000 },
  { id: "art_genesis", name: "Hạt Giống Sáng Thế", kind: "artifact", rarity: "primordial", description: "Hạt giống chứa toàn bộ mọi khả năng tồn tại.", basePrice: 1000000 },
]

/**
 * Equipment price scaling by rarity (keeps potions & artifacts untouched).
 * Tunes early/mid tiers (Legendary/Mythic/Celestial) to match Raid Boss gold flow
 * while keeping endgame tiers (Transcendent/Divine/Primordial) as long-term sinks.
 */
const EQUIP_PRICE_MULT_BY_RARITY: Record<Rarity, number> = {
  common: 1.0,
  rare: 1.25,
  epic: 1.5,
  legendary: 2.2,
  mythic: 2.5,
  celestial: 2.0,
  transcendent: 1.5,
  divine: 1.25,
  primordial: 1.0,
}

function roundNicePrice(price: number): number {
  if (price >= 100000) return Math.round(price / 5000) * 5000
  if (price >= 10000) return Math.round(price / 500) * 500
  if (price >= 1000) return Math.round(price / 100) * 100
  return Math.round(price / 10) * 10
}

function applyEquipPricing(items: ItemTemplate[]): ItemTemplate[] {
  return items.map((it) => {
    if (it.kind !== "equip") return it
    const mult = EQUIP_PRICE_MULT_BY_RARITY[it.rarity] ?? 1
    if (mult === 1) return it
    return { ...it, basePrice: roundNicePrice(it.basePrice * mult) }
  })
}

const PRICED_WEAPONS = applyEquipPricing(WEAPONS)
const PRICED_ARMORS = applyEquipPricing(ARMORS)
const PRICED_TRINKETS = applyEquipPricing(TRINKETS)

export const ITEMS: ItemTemplate[] = [
  ...PRICED_WEAPONS,
  ...PRICED_ARMORS,
  ...PRICED_TRINKETS,
  ...POTIONS,
  ...ARTIFACTS,
]

export const ITEMS_BY_ID: Record<string, ItemTemplate> = ITEMS.reduce(
  (acc, it) => {
    acc[it.id] = it
    return acc
  },
  {} as Record<string, ItemTemplate>,
)

// ============================================================
// Shop pools (which items can spawn in each shop kind)
// ============================================================
const POOLS: Record<ShopKind, ItemTemplate[]> = {
  weapon: PRICED_WEAPONS,
  armor: PRICED_ARMORS,
  trinket: PRICED_TRINKETS,
  potion: POTIONS,
}

export function shopPool(kind: ShopKind): ItemTemplate[] {
  return POOLS[kind]
}

export function pickRandomShopItems(kind: ShopKind, count: number, clearedStage = 999): { itemId: string; stock: number }[] {
  const maxRarity = getUnlockedShopMaxRarity(clearedStage)
  const maxRank = rarityRank(maxRarity)
  const fullPool = POOLS[kind]
  const eligible = fullPool.filter((it) => rarityRank(it.rarity) <= maxRank)
  const basePool = eligible.length > 0 ? eligible : fullPool

  const out: { itemId: string; stock: number }[] = []
  const pickedIds = new Set<string>()

  for (let i = 0; i < count; i++) {
    const remaining = basePool.filter((it) => !pickedIds.has(it.id))
    const pool = remaining.length > 0 ? remaining : basePool
    // weighted by rarity
    const totalWeight = pool.reduce((sum, it) => sum + (SHOP_RARITY_WEIGHTS[it.rarity] || 0), 0)
    let r = Math.random() * totalWeight
    let chosen: ItemTemplate = pool[0]
    for (const it of pool) {
      r -= SHOP_RARITY_WEIGHTS[it.rarity] || 0
      if (r <= 0) {
        chosen = it
        break
      }
    }
    pickedIds.add(chosen.id)
    // Stock: equipment always x1; luck potions: large=1, medium=3, small=5; others by rarity
    let stock: number
    if (chosen.kind === "equip") {
      stock = 1
    } else if (chosen.id === "p_luck_large") {
      stock = 1
    } else if (chosen.id === "p_luck_medium") {
      stock = 3
    } else if (chosen.id === "p_luck_small") {
      stock = 5
    } else {
      stock = chosen.rarity === "common" ? 5 : chosen.rarity === "rare" ? 4 : chosen.rarity === "epic" ? 3 : chosen.rarity === "legendary" ? 2 : 1
    }
    out.push({ itemId: chosen.id, stock })
  }
  return out
}

// ============================================================
// Innate generation for purple+ gear
// ============================================================
import type { ItemInnate, StatKey } from "@/lib/game/types"

const FLAT_INNATE_WEAPON: { stat: StatKey; label: string; min: number; max: number }[] = [
  { stat: "atk", label: "ATK", min: 8, max: 18 },
  { stat: "crit", label: "Chí Mạng", min: 2, max: 5 },
  { stat: "critDmg", label: "Sát Thương Chí Mạng", min: 4, max: 10 },
  { stat: "lifesteal", label: "Hút Máu", min: 2, max: 4 },
  { stat: "spd", label: "Tốc Độ", min: 3, max: 7 },
  { stat: "mag", label: "Phép Thuật", min: 8, max: 18 },
  { stat: "acc", label: "Chính Xác", min: 4, max: 9 },
]
const FLAT_INNATE_ARMOR: { stat: StatKey; label: string; min: number; max: number }[] = [
  { stat: "hp", label: "HP", min: 140, max: 320 },
  { stat: "def", label: "Phòng Thủ", min: 8, max: 20 },
  { stat: "res", label: "Kháng Ma", min: 8, max: 20 },
  { stat: "eva", label: "Né Tránh", min: 2, max: 5 },
  { stat: "lifesteal", label: "Hút Máu", min: 1, max: 3 },
  { stat: "spd", label: "Tốc Độ", min: 2, max: 5 },
]
const FLAT_INNATE_TRINKET: { stat: StatKey; label: string; min: number; max: number }[] = [
  { stat: "crit", label: "Chí Mạng", min: 2, max: 6 },
  { stat: "critDmg", label: "Sát Thương Chí Mạng", min: 5, max: 11 },
  { stat: "atk", label: "ATK", min: 7, max: 16 },
  { stat: "mag", label: "Phép Thuật", min: 7, max: 16 },
  { stat: "spd", label: "Tốc Độ", min: 3, max: 7 },
  { stat: "lifesteal", label: "Hút Máu", min: 2, max: 4 },
]

// % base-stat innate — chỉ có ở epic+, value là tỉ lệ (0.08 = 8% base stat gốc)
const PCT_INNATE_WEAPON: { stat: StatKey; label: string; min: number; max: number }[] = [
  { stat: "atk", label: "% ATK Gốc", min: 0.05, max: 0.14 },
  { stat: "mag", label: "% Phép Gốc", min: 0.05, max: 0.14 },
  { stat: "spd", label: "% SPD Gốc", min: 0.03, max: 0.09 },
  { stat: "hp",  label: "% HP Gốc",  min: 0.04, max: 0.11 },
]
const PCT_INNATE_ARMOR: { stat: StatKey; label: string; min: number; max: number }[] = [
  { stat: "hp",  label: "% HP Gốc",   min: 0.06, max: 0.16 },
  { stat: "def", label: "% Giáp Gốc", min: 0.06, max: 0.15 },
  { stat: "res", label: "% Kháng Ma Gốc", min: 0.06, max: 0.15 },
  { stat: "spd", label: "% SPD Gốc",  min: 0.03, max: 0.08 },
]
const PCT_INNATE_TRINKET: { stat: StatKey; label: string; min: number; max: number }[] = [
  { stat: "atk", label: "% ATK Gốc", min: 0.04, max: 0.13 },
  { stat: "mag", label: "% Phép Gốc", min: 0.04, max: 0.13 },
  { stat: "hp",  label: "% HP Gốc",  min: 0.04, max: 0.12 },
  { stat: "spd", label: "% SPD Gốc", min: 0.03, max: 0.09 },
  { stat: "def", label: "% Giáp Gốc", min: 0.04, max: 0.10 },
]

const INNATE_RARITIES = new Set(["epic", "legendary", "mythic", "celestial", "transcendent", "divine", "primordial"])
const CORE_INNATE_STATS = new Set<StatKey>(["hp", "atk", "mag", "def", "res"])

// Tách riêng hệ số tăng theo bậc cho chỉ số Lõi (tăng theo cấp độ RPG) và chỉ số Phụ (nén chặt)
const INNATE_CORE_FLAT_MULT: Record<string, number> = {
  epic: 2.0,
  legendary: 5.0,
  mythic: 12.0,
  celestial: 25.0,
  transcendent: 45.0,
  divine: 80.0,
  primordial: 140.0,
}

const INNATE_SEC_FLAT_MULT: Record<string, number> = {
  epic: 1.0,
  legendary: 1.15,
  mythic: 1.30,
  celestial: 1.45,
  transcendent: 1.60,
  divine: 1.80,
  primordial: 2.00,
}

const INNATE_PCT_MULT: Record<string, number> = {
  epic: 0.70,
  legendary: 0.90,
  mythic: 1.10,
  celestial: 1.30,
  transcendent: 1.50,
  divine: 1.75,
  primordial: 2.00,
}

// Xác suất roll isPct theo rarity
const PCT_CHANCE: Record<string, number> = {
  epic: 0.40,
  legendary: 0.55,
  mythic: 0.65,
  celestial: 0.75,
  transcendent: 0.80,
  divine: 0.85,
  primordial: 0.90,
}

export function generateInnate(item: ItemTemplate): ItemInnate | undefined {
  if (!item.slot || !INNATE_RARITIES.has(item.rarity)) return undefined
  const usePct = Math.random() < (PCT_CHANCE[item.rarity] ?? 0)

  if (usePct) {
    const pctPool = item.slot === "weapon" ? PCT_INNATE_WEAPON
      : item.slot === "armor" ? PCT_INNATE_ARMOR
      : PCT_INNATE_TRINKET
    const pick = pctPool[Math.floor(Math.random() * pctPool.length)]
    const pctMult = INNATE_PCT_MULT[item.rarity] ?? 1.0
    const value = Math.round((pick.min + Math.random() * (pick.max - pick.min)) * pctMult * 1000) / 1000
    return { stat: pick.stat, value, label: pick.label, isPct: true }
  } else {
    const flatPool = item.slot === "weapon" ? FLAT_INNATE_WEAPON
      : item.slot === "armor" ? FLAT_INNATE_ARMOR
      : FLAT_INNATE_TRINKET
    const pick = flatPool[Math.floor(Math.random() * flatPool.length)]
    const mult = CORE_INNATE_STATS.has(pick.stat)
      ? (INNATE_CORE_FLAT_MULT[item.rarity] ?? 1)
      : (INNATE_SEC_FLAT_MULT[item.rarity] ?? 1)
    const value = Math.round((pick.min + Math.random() * (pick.max - pick.min)) * mult)
    return { stat: pick.stat, value, label: pick.label, isPct: false }
  }
}

// Stock counts per shop on each restock
export const SHOP_STOCK_COUNT: Record<ShopKind, number> = {
  weapon: 4,
  armor: 4,
  trinket: 4,
  potion: 6,
}

// Restock every X minutes (in ms)
export const SHOP_RESTOCK_INTERVAL_MS = 5 * 60 * 1000 // 5 minutes

// Pick random artifact item of a given rarity
export function randomArtifactByRarity(rarity: Rarity): ItemTemplate | undefined {
  const list = ARTIFACTS.filter((a) => a.rarity === rarity)
  if (!list.length) return undefined
  return list[Math.floor(Math.random() * list.length)]
}

// For backwards compat
export function shopItemsForKind(kind: ShopKind): ItemTemplate[] {
  return POOLS[kind]
}

// ============================================================
// Premium Shop (Huyền Bảo) — unlocks at level 50
// ============================================================
export type PremiumShopTier = 1 | 2 | 3

export function getPremiumTier(level: number, towerRecord: number): PremiumShopTier | null {
  if (level >= 100 && towerRecord >= 60) return 3
  if (level >= 70 && towerRecord >= 40) return 2
  if (level >= 50) return 1
  return null
}

function premiumRarityWeights(tier: PremiumShopTier): Partial<Record<Rarity, number>> {
  if (tier === 1) return { legendary: 60, mythic: 30, transcendent: 10 }
  if (tier === 2) return { mythic: 60, transcendent: 35, divine: 5 }
  return { transcendent: 65, divine: 34, primordial: 1 }
}

export function pickPremiumShopItems(tier: PremiumShopTier, count: number): { itemId: string; stock: number }[] {
  const weights = premiumRarityWeights(tier)
  const eligibleRarities = new Set(Object.keys(weights) as Rarity[])
  const pool = [...PRICED_WEAPONS, ...PRICED_ARMORS, ...PRICED_TRINKETS].filter(it => eligibleRarities.has(it.rarity as Rarity))
  if (!pool.length) return []
  const out: { itemId: string; stock: number }[] = []
  for (let i = 0; i < count; i++) {
    const totalW = Object.values(weights).reduce((s, w) => s + (w ?? 0), 0)
    let rr = Math.random() * totalW
    let picked: Rarity = Object.keys(weights)[0] as Rarity
    for (const [r, w] of Object.entries(weights) as [Rarity, number][]) {
      rr -= w; if (rr <= 0) { picked = r; break }
    }
    const rPool = pool.filter(it => it.rarity === picked)
    if (!rPool.length) continue
    out.push({ itemId: rPool[Math.floor(Math.random() * rPool.length)].id, stock: 1 })
  }
  return out
}

// ============================================================
// Enemy Equipment Generator
// ============================================================
// Probability of an enemy having equipment in each slot, by stage bracket
// Stretched smoothly across 200 stages: approachable 1-9, ramps steadily 10-44, 100% 3/3 at 45+
const ENEMY_EQUIP_CHANCE: Record<"weapon" | "armor" | "trinket", (stage: number) => number> = {
  weapon:  (s) => s < 3 ? 0 : s < 12 ? 0.45 : s < 25 ? 0.72 : s < 45 ? 0.90 : 1.0,
  armor:   (s) => s < 5 ? 0 : s < 14 ? 0.35 : s < 28 ? 0.65 : s < 45 ? 0.85 : 1.0,
  trinket: (s) => s < 8 ? 0 : s < 18 ? 0.30 : s < 32 ? 0.60 : s < 45 ? 0.80 : 1.0,
}

// Rarity weights for enemy equipment by stage (200-stage curve aligned with enemy hero rarity)
function enemyEquipRarityWeights(stage: number): Record<Rarity, number> {
  if (stage < 15)  return { common: 65, rare: 30, epic: 5,  legendary: 0,  mythic: 0,  celestial: 0,  transcendent: 0,  divine: 0,  primordial: 0 }
  if (stage < 30)  return { common: 20, rare: 45, epic: 28, legendary: 7,  mythic: 0,  celestial: 0,  transcendent: 0,  divine: 0,  primordial: 0 }
  if (stage < 50)  return { common: 5,  rare: 18, epic: 42, legendary: 28, mythic: 7,  celestial: 0,  transcendent: 0,  divine: 0,  primordial: 0 }
  if (stage < 75)  return { common: 0,  rare: 0,  epic: 22, legendary: 42, mythic: 28, celestial: 8,  transcendent: 0,  divine: 0,  primordial: 0 }
  if (stage < 100) return { common: 0,  rare: 0,  epic: 5,  legendary: 22, mythic: 38, celestial: 25, transcendent: 10, divine: 0,  primordial: 0 }
  if (stage < 130) return { common: 0,  rare: 0,  epic: 0,  legendary: 6,  mythic: 22, celestial: 32, transcendent: 28, divine: 12, primordial: 0 }
  if (stage < 160) return { common: 0,  rare: 0,  epic: 0,  legendary: 0,  mythic: 8,  celestial: 20, transcendent: 32, divine: 28, primordial: 12 }
  if (stage < 190) return { common: 0,  rare: 0,  epic: 0,  legendary: 0,  mythic: 0,  celestial: 8,  transcendent: 22, divine: 35, primordial: 35 }
  if (stage < 220) return { common: 0,  rare: 0,  epic: 0,  legendary: 0,  mythic: 0,  celestial: 0,  transcendent: 10, divine: 30, primordial: 60 }
  return                  { common: 0,  rare: 0,  epic: 0,  legendary: 0,  mythic: 0,  celestial: 0,  transcendent: 0,  divine: 15, primordial: 85 }
}

function pickEnemyEquipRarity(stage: number): Rarity {
  const weights = enemyEquipRarityWeights(stage)
  const total = (Object.values(weights) as number[]).reduce((a, b) => a + b, 0)
  let r = Math.random() * total
  for (const [rarity, w] of Object.entries(weights) as [Rarity, number][]) {
    r -= w
    if (r <= 0) return rarity
  }
  return "common"
}

function scoreItemForRole(item: ItemTemplate, role?: string): number {
  if (!role) return 0
  const s = item.stats ?? {}
  const m = item.statMult ?? {}
  const hp = (s.hp ?? 0) * 0.08 + (m.hp ?? 0) * 120
  const atk = (s.atk ?? 0) * 1.2 + (m.atk ?? 0) * 140
  const mag = (s.mag ?? 0) * 1.2 + (m.mag ?? 0) * 140
  const def = (s.def ?? 0) * 1.1 + (m.def ?? 0) * 120
  const res = (s.res ?? 0) * 1.1 + (m.res ?? 0) * 120
  const spd = (s.spd ?? 0) * 1.5
  const crit = (s.crit ?? 0) * 1.8 + (s.critDmg ?? 0) * 0.8
  const ls = (s.lifesteal ?? 0) * 1.8
  const eva = (s.eva ?? 0) * 1.4

  switch (role) {
    case "tank":
      return hp * 1.4 + def * 1.6 + res * 1.5 + eva * 0.6 - crit * 0.3
    case "support":
      return hp * 1.1 + res * 1.4 + def * 1.0 + spd * 1.3 + mag * 0.8
    case "mage":
      return mag * 1.9 + crit * 1.1 + spd * 1.0 + res * 0.6 - atk * 0.5
    case "marksman":
      return atk * 1.8 + crit * 1.5 + spd * 1.3 + ls * 0.8 - mag * 0.5
    case "assassin":
      return atk * 1.7 + crit * 1.6 + spd * 1.6 + ls * 1.1 + eva * 0.7 - mag * 0.5
    case "warrior":
      return atk * 1.5 + hp * 1.0 + def * 1.0 + ls * 1.2 + crit * 0.9 - mag * 0.3
    default:
      return atk + mag + hp + def + res + spd
  }
}

/**
 * Generate role-smart equipment for an enemy hero.
 * Picks randomly from the top-matching items for the hero's role so enemies
 * don't accidentally roll junk off-role gear (e.g. pure-ATK swords on mages).
 */
export function generateEnemyEquipment(
  stage: number,
  role?: string,
): Partial<Record<"weapon" | "armor" | "trinket", string>> {
  const equipment: Partial<Record<"weapon" | "armor" | "trinket", string>> = {}
  for (const slot of ["weapon", "armor", "trinket"] as const) {
    if (Math.random() > ENEMY_EQUIP_CHANCE[slot](stage)) continue
    const rarity = pickEnemyEquipRarity(stage)
    const pool = POOLS[slot].filter((it) => it.rarity === rarity)
    if (pool.length === 0) continue
    if (!role || pool.length <= 2) {
      equipment[slot] = pool[Math.floor(Math.random() * pool.length)].id
      continue
    }
    const ranked = [...pool].sort((a, b) => scoreItemForRole(b, role) - scoreItemForRole(a, role))
    const topK = ranked.slice(0, Math.min(3, Math.max(2, Math.ceil(ranked.length * 0.4))))
    equipment[slot] = topK[Math.floor(Math.random() * topK.length)].id
  }
  return equipment
}

