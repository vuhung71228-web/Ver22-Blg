import type { PlayerStats, SkillTreePassives } from "@/lib/game/types"

export type SkillTreeNode = {
  id: string
  name: string
  description: string
  lore: string
  branch:
    | "berserker"   // Chiến Binh Điên — ATK cực đoan, berserk mechanics
    | "paladin"     // Hiệp Sĩ Thánh — DEF/HP + phản đòn + hồi máu
    | "elementalist"// Pháp Sư Nguyên Tố — MAG + DoT (burn/bleed/poison)
    | "chronomancer"// Thời Gian Sư — SPD + năng lượng + cooldown
    | "phantom"     // Bóng Ma — Crit + EVA + execute
    | "druid"       // Thủ Mộc — HP% + on-kill heal + regen
    | "warlock"     // Thuật Sĩ — Lifesteal + true dmg + cursed builds
    | "commander"   // Chỉ Huy — Buff đồng đội + allyDeath + gold/xp
    | "hybrid"      // Nút chuyển tiếp lai 2 nhánh
    | "apex"        // Tối Thượng — cần nhiều hybrid
  tier: 1 | 2 | 3 | 4 | 5
  maxRank: number
  cost: number
  requires?: string[]
  x: number        // 0-100
  y: number        // 0-100
  size?: "small" | "medium" | "large"
  tag?: "passive" | "notable" | "keystone"
  applyPassive: (rank: number) => Partial<SkillTreePassives>
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const P = (delta: Partial<SkillTreePassives>): SkillTreeNode["applyPassive"] =>
  (rank) => {
    const out: Partial<SkillTreePassives> = {}
    for (const k in delta) {
      const key = k as keyof SkillTreePassives
      out[key] = (delta[key] as number) * rank
    }
    return out
  }

export const EMPTY_PASSIVES: SkillTreePassives = {
  atkPct: 0, magPct: 0, defPct: 0, hpPct: 0,
  critDmgBonus: 0, lifeStealBonus: 0, evaBonus: 0,
  executeDmgBonus: 0, firstHitBonus: 0, onKillHealPct: 0,
  critChainBonus: 0, startEnergyBonus: 0, ultimateCdReduce: 0,
  allyDeathAtkBonus: 0, allyDeathAtkMax: 0,
  goldBonusPct: 0, xpBonusPct: 0,
  spellbladeBonus: 0, tankRetaliatePct: 0, retaliateDmgPct: 0,
  dotDmgBonus: 0, burnBonus: 0, bleedBonus: 0, poisonBonus: 0,
  regenPct: 0, shieldPct: 0,
  teamAtkPct: 0, teamMagPct: 0, teamHpPct: 0,
  itemSynergyBonus: 0,
  trueStrikePct: 0,
}

/**
 * NODE LAYOUT — bánh xe 8 cánh (8 nhánh + hybrid + apex trung tâm)
 *
 * Bố cục tọa độ (x,y) trong grid 0–100:
 *
 *         [CHR]           [ELE]
 *    [CMD]      [HYB]  [HYB]     [WAR]
 * [PHN]    [HYB]   [APEX] [HYB]    [PAL]
 *    [WLK]      [HYB]  [HYB]     [DRU]
 *         [BER]           [none]
 *
 * 8 nhánh ở 8 hướng quanh tâm (50,50):
 *   Berserker  → (50, 90)   Paladin     → (90, 50)
 *   Elementalist→(10, 20)  Chronomancer → (90, 20)
 *   Phantom    → (10, 50)  Druid        → (90, 80) (merged to bottom-right)
 *   Warlock    → (10, 80)  Commander    → (50, 10)
 */

export const SKILL_TREE: SkillTreeNode[] = [

  // ════════════════════════════════════════════════════════════════════════
  // ROOT — TÂM ĐIỂM
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "nexus", name: "Tâm Điểm",
    description: "Khởi đầu của mọi con đường. +5% Vàng & +5% EXP từ mọi trận chiến.",
    lore: "Từ điểm hư không, mọi sức mạnh được sinh ra.",
    branch: "hybrid", tier: 1, maxRank: 1, cost: 0,
    x: 50, y: 50, size: "large", tag: "keystone",
    applyPassive: P({ goldBonusPct: 0.05, xpBonusPct: 0.05 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // BERSERKER — Chiến Binh Điên (đáy — ATK cực đoan, berserk)
  // Vị trí: (50, 90) → tier cao hơn ra xa hơn xuống dưới
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "ber_rage", name: "Phẫn Nộ",
    description: "+5% Công toàn đội mỗi cấp.",
    lore: "Cơn giận là thanh kiếm sắc nhất.",
    branch: "berserker", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 43, y: 64, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.05 }),
  },
  {
    id: "ber_frenzy", name: "Điên Cuồng",
    description: "+12% sát thương đòn đầu tiên mỗi trận mỗi cấp.",
    lore: "Kẻ điên cuồng không biết đau — chỉ biết tàn phá.",
    branch: "berserker", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 58, y: 64, size: "small", tag: "passive",
    applyPassive: P({ firstHitBonus: 0.12 }),
  },
  {
    id: "ber_war_cry", name: "Chiến Hô",
    description: "+7% ATK & +4% HP. Khi đồng đội chết: +20 ATK tích lũy (tối đa 6).",
    lore: "Tiếng hô vang át tiếng gươm chạm nhau.",
    branch: "berserker", tier: 2, maxRank: 3, cost: 2, requires: ["ber_rage"],
    x: 33, y: 71, size: "small", tag: "passive",
    applyPassive: (r) => ({ atkPct: 0.07 * r, hpPct: 0.04 * r, allyDeathAtkBonus: 20, allyDeathAtkMax: 6 }),
  },
  {
    id: "ber_bloodthirst", name: "Khát Máu",
    description: "+15% sát thương kết liễu (địch dưới 30% Máu) mỗi cấp.",
    lore: "Máu địch thơm hơn tất cả rượu trên đời.",
    branch: "berserker", tier: 2, maxRank: 4, cost: 2, requires: ["ber_frenzy"],
    x: 63, y: 73, size: "small", tag: "passive",
    applyPassive: P({ executeDmgBonus: 0.15 }),
  },
  {
    id: "ber_rampage", name: "Cuồng Loạn",
    description: "Crit DMG +10%. Sau mỗi kill: năng lượng +15. Mỗi cấp thêm 5%.",
    lore: "Một kẻ đứng dậy — và không ai dừng được hắn.",
    branch: "berserker", tier: 2, maxRank: 3, cost: 2, requires: ["ber_rage"],
    x: 50, y: 76, size: "small", tag: "passive",
    applyPassive: P({ critDmgBonus: 10, startEnergyBonus: 15 }),
  },
  {
    id: "ber_slaughter", name: "Thảm Sát",
    description: "+20% xử quyết. Khi kill: hồi 5% HP. Crit DMG +15%.",
    lore: "Chiến trường là bàn tiệc của kẻ điên.",
    branch: "berserker", tier: 3, maxRank: 3, cost: 3, requires: ["ber_bloodthirst", "ber_rampage"],
    x: 38, y: 86, size: "medium", tag: "notable",
    applyPassive: P({ executeDmgBonus: 0.20, onKillHealPct: 0.05, critDmgBonus: 15 }),
  },
  {
    id: "ber_undying", name: "Bất Tử Điên",
    description: "+10% ATK & mỗi đồng đội chết: +30 ATK tích lũy (tối đa 8 stack).",
    lore: "Chúng ngã xuống, hắn đứng lên — mạnh hơn, điên hơn.",
    branch: "berserker", tier: 3, maxRank: 2, cost: 3, requires: ["ber_war_cry", "ber_rampage"],
    x: 62, y: 86, size: "medium", tag: "notable",
    applyPassive: (r) => ({ atkPct: 0.10 * r, allyDeathAtkBonus: 30 * r, allyDeathAtkMax: 8 }),
  },
  {
    id: "ber_titan", name: "Titan Chiến Tranh",
    description: "+12% ATK, +30 năng lượng đầu trận, xử quyết +30%. Crit DMG +20%.",
    lore: "Hắn không phải con người nữa — hắn là cơn bão.",
    branch: "berserker", tier: 4, maxRank: 2, cost: 4, requires: ["ber_slaughter"],
    x: 38, y: 93, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.12, startEnergyBonus: 30, executeDmgBonus: 0.30, critDmgBonus: 20 }),
  },
  {
    id: "ber_warlord", name: "Thần Chiến Loạn",
    description: "KEYSTONE: +20% ATK. Mỗi kill +40 ATK tích lũy (tối đa 10). On-kill hồi 8% HP.",
    lore: "Tên hắn là nỗi kinh hoàng của chiến trường — mãi mãi.",
    branch: "berserker", tier: 4, maxRank: 1, cost: 5, requires: ["ber_undying"],
    x: 62, y: 93, size: "large", tag: "keystone",
    applyPassive: (_) => ({ atkPct: 0.20, allyDeathAtkBonus: 40, allyDeathAtkMax: 10, onKillHealPct: 0.08 }),
  },
  {
    id: "ber_legend", name: "Huyền Thoại Máu",
    description: "CAPSTONE: +25% ATK, xử quyết +50%, crit DMG +50%, +50 năng lượng đầu trận. On-kill hồi 10% HP.",
    lore: "Ngàn năm sau, người ta vẫn kể về cơn điên bất tử ấy.",
    branch: "berserker", tier: 5, maxRank: 1, cost: 8, requires: ["ber_titan", "ber_warlord"],
    x: 50, y: 97, size: "large", tag: "keystone",
    applyPassive: (_) => ({ atkPct: 0.25, executeDmgBonus: 0.50, critDmgBonus: 50, startEnergyBonus: 50, onKillHealPct: 0.10 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // PALADIN — Hiệp Sĩ Thánh (phải — DEF/HP + phản đòn + hồi đội)
  // Vị trí: (90, 50) → tier cao → xa hơn sang phải
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "pal_faith", name: "Đức Tin",
    description: "+5% Máu toàn đội mỗi cấp.",
    lore: "Đức tin là bức tường không thể phá vỡ.",
    branch: "paladin", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 65, y: 42, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.05 }),
  },
  {
    id: "pal_iron", name: "Giáp Sắt",
    description: "+4% Giáp toàn đội mỗi cấp.",
    lore: "Không có gì vượt qua được bức thành sắt.",
    branch: "paladin", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 65, y: 58, size: "small", tag: "passive",
    applyPassive: P({ defPct: 0.04 }),
  },
  {
    id: "pal_bulwark", name: "Tường Thành",
    description: "+6% Máu & +5% Giáp. Phản đòn 25% (phản 18% sát thương).",
    lore: "Kẻ nào đứng vững sẽ là kẻ chiến thắng.",
    branch: "paladin", tier: 2, maxRank: 3, cost: 2, requires: ["pal_faith"],
    x: 74, y: 36, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.06, defPct: 0.05, tankRetaliatePct: 25, retaliateDmgPct: 0.18 }),
  },
  {
    id: "pal_divine", name: "Ánh Hào Quang",
    description: "+8% Giáp. Khi hạ địch: hồi 4% Máu tối đa toàn đội.",
    lore: "Ánh sáng thánh thần chữa lành mọi vết thương.",
    branch: "paladin", tier: 2, maxRank: 3, cost: 2, requires: ["pal_iron"],
    x: 74, y: 62, size: "small", tag: "passive",
    applyPassive: P({ defPct: 0.08, onKillHealPct: 0.04 }),
  },
  {
    id: "pal_oath", name: "Lời Thề Thánh",
    description: "+5% Máu, +5% Giáp và hồi 2% Máu mỗi lượt.",
    lore: "Lời thề không thể phá vỡ — sức mạnh càng không.",
    branch: "paladin", tier: 2, maxRank: 3, cost: 2, requires: ["pal_faith", "pal_iron"],
    x: 76, y: 50, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.05, defPct: 0.05, regenPct: 0.02 }),
  },
  {
    id: "pal_sentinel", name: "Người Canh Gác",
    description: "+10% HP & +8% DEF. Phản đòn 40% (phản 28%). Regen +3%/lượt.",
    lore: "Người canh gác không ngủ — không bao giờ.",
    branch: "paladin", tier: 3, maxRank: 3, cost: 3, requires: ["pal_bulwark", "pal_oath"],
    x: 83, y: 32, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.10, defPct: 0.08, tankRetaliatePct: 40, retaliateDmgPct: 0.28, regenPct: 0.03 }),
  },
  {
    id: "pal_sacred", name: "Khiên Thần Thánh",
    description: "+8% Giáp. Đầu trận: toàn đội nhận khiên 8% Máu tối đa.",
    lore: "Thánh khiên che chở người công bình.",
    branch: "paladin", tier: 3, maxRank: 2, cost: 3, requires: ["pal_divine", "pal_oath"],
    x: 83, y: 67, size: "medium", tag: "notable",
    applyPassive: P({ defPct: 0.08, shieldPct: 0.08 }),
  },
  {
    id: "pal_fortress", name: "Pháo Đài Thánh",
    description: "+12% HP & +10% DEF. Phản đòn 50% (phản 38%). Shield đầu trận 10%.",
    lore: "Pháo đài không thể thất thủ khi người bảo vệ còn sống.",
    branch: "paladin", tier: 4, maxRank: 2, cost: 4, requires: ["pal_sentinel"],
    x: 90, y: 29, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.12, defPct: 0.10, tankRetaliatePct: 50, retaliateDmgPct: 0.38, shieldPct: 0.10 }),
  },
  {
    id: "pal_avatar", name: "Hóa Thân Thánh",
    description: "KEYSTONE: +15% HP & +12% DEF. Regen 5%/lượt. On-kill hồi 8% HP toàn đội. Shield 12%.",
    lore: "Người không còn là con người — người là ánh sáng thiêng liêng.",
    branch: "paladin", tier: 4, maxRank: 1, cost: 5, requires: ["pal_sacred"],
    x: 90, y: 67, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.15, defPct: 0.12, regenPct: 0.05, onKillHealPct: 0.08, shieldPct: 0.12 }),
  },
  {
    id: "pal_legend", name: "Thánh Bất Tử",
    description: "CAPSTONE: +25% HP, +20% DEF, phản đòn 65% (phản 50%), regen 7%/lượt, shield 15%. On-kill hồi 10% toàn đội.",
    lore: "Không còn cái chết — chỉ còn ánh sáng vĩnh cửu.",
    branch: "paladin", tier: 5, maxRank: 1, cost: 8, requires: ["pal_fortress", "pal_avatar"],
    x: 96, y: 50, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.25, defPct: 0.20, tankRetaliatePct: 65, retaliateDmgPct: 0.50, regenPct: 0.07, shieldPct: 0.15, onKillHealPct: 0.10 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // ELEMENTALIST — Pháp Sư Nguyên Tố (trên-trái — MAG + DoT)
  // Vị trí: (15, 20) → tier cao → xa hơn về trên-trái
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "ele_spark", name: "Tia Sáng",
    description: "+5% Phép toàn đội mỗi cấp.",
    lore: "Từ tia sáng nhỏ bé — bão lửa được sinh ra.",
    branch: "elementalist", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 37, y: 37, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.05 }),
  },
  {
    id: "ele_ember", name: "Tàn Lửa",
    description: "Sát thương Bỏng +8% và tổng ST theo lượt +4% mỗi cấp.",
    lore: "Tàn lửa nhỏ thiêu rụi cả cánh rừng.",
    branch: "elementalist", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 28, y: 44, size: "small", tag: "passive",
    applyPassive: P({ burnBonus: 0.08, dotDmgBonus: 0.04 }),
  },
  {
    id: "ele_toxin", name: "Độc Tố",
    description: "Độc & Chảy máu +8% và tổng ST theo lượt +4% mỗi cấp.",
    lore: "Chất độc không ồn ào — nó chỉ làm việc của mình.",
    branch: "elementalist", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 32, y: 29, size: "small", tag: "passive",
    applyPassive: P({ poisonBonus: 0.08, bleedBonus: 0.08, dotDmgBonus: 0.04 }),
  },
  {
    id: "ele_amplify", name: "Khuếch Đại",
    description: "+7% Phép & +6% ST chí mạng mỗi cấp.",
    lore: "Mọi phép thuật đều có thể mạnh hơn — nếu biết cách.",
    branch: "elementalist", tier: 2, maxRank: 4, cost: 2, requires: ["ele_spark"],
    x: 23, y: 26, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.07, critDmgBonus: 6 }),
  },
  {
    id: "ele_wildfire", name: "Ngọn Lửa Hoang",
    description: "Bỏng +15% và tổng ST theo lượt +6% mỗi cấp.",
    lore: "Lửa không có quy tắc — đó là sức mạnh của nó.",
    branch: "elementalist", tier: 2, maxRank: 3, cost: 2, requires: ["ele_ember", "ele_toxin"],
    x: 15, y: 39, size: "small", tag: "passive",
    applyPassive: P({ burnBonus: 0.15, dotDmgBonus: 0.06 }),
  },
  {
    id: "ele_venomous", name: "Nọc Cực Độc",
    description: "Độc & Chảy máu +12% và tổng ST theo lượt +8% mỗi cấp.",
    lore: "Độc tố ngấm vào máu — không có thuốc giải.",
    branch: "elementalist", tier: 2, maxRank: 3, cost: 2, requires: ["ele_toxin"],
    x: 15, y: 25, size: "small", tag: "passive",
    applyPassive: P({ poisonBonus: 0.12, bleedBonus: 0.12, dotDmgBonus: 0.08 }),
  },
  {
    id: "ele_archmage", name: "Đại Pháp Sư",
    description: "+12% MAG. Sau crit: crit chain +8% trong 2 lượt. Crit DMG +12%.",
    lore: "Kiến thức là vô hạn — sức mạnh cũng vậy.",
    branch: "elementalist", tier: 3, maxRank: 3, cost: 3, requires: ["ele_amplify", "ele_wildfire"],
    x: 13, y: 15, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.12, critChainBonus: 8, critDmgBonus: 12 }),
  },
  {
    id: "ele_plague", name: "Bệnh Dịch Nguyên Tố",
    description: "Tất cả DoT +20%. Poison+Bleed +15%. Burn +15%.",
    lore: "Khi lửa, độc và máu cùng tấn công — không ai thoát.",
    branch: "elementalist", tier: 3, maxRank: 2, cost: 3, requires: ["ele_wildfire", "ele_venomous"],
    x: 6, y: 22, size: "medium", tag: "notable",
    applyPassive: P({ dotDmgBonus: 0.20, poisonBonus: 0.15, bleedBonus: 0.15, burnBonus: 0.15 }),
  },
  {
    id: "ele_cataclysm", name: "Đại Thảm Họa",
    description: "+15% MAG. DoT +25%. Crit DMG +20%. Crit chain +15%.",
    lore: "Thiên địa vô tình — pháp thuật cũng vậy.",
    branch: "elementalist", tier: 4, maxRank: 2, cost: 4, requires: ["ele_archmage"],
    x: 8, y: 10, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.15, dotDmgBonus: 0.25, critDmgBonus: 20, critChainBonus: 15 }),
  },
  {
    id: "ele_primordial", name: "Nguyên Thủy",
    description: "KEYSTONE: +18% MAG. Tất cả DoT +40%. Burn/Poison/Bleed mỗi loại +25%.",
    lore: "Quay về nguồn gốc — nơi mọi nguyên tố đều là một.",
    branch: "elementalist", tier: 4, maxRank: 1, cost: 5, requires: ["ele_plague"],
    x: 2, y: 16, size: "large", tag: "keystone",
    applyPassive: (_) => ({ magPct: 0.18, dotDmgBonus: 0.40, burnBonus: 0.25, poisonBonus: 0.25, bleedBonus: 0.25 }),
  },
  {
    id: "ele_legend", name: "Thần Nguyên Tố",
    description: "CAPSTONE: +25% MAG, DoT +60%, Crit DMG +40%, crit chain +25%, +40 năng lượng.",
    lore: "Người không còn nói chuyện với nguyên tố — người LÀ nguyên tố.",
    branch: "elementalist", tier: 5, maxRank: 1, cost: 8, requires: ["ele_cataclysm", "ele_primordial"],
    x: 2, y: 6, size: "large", tag: "keystone",
    applyPassive: (_) => ({ magPct: 0.25, dotDmgBonus: 0.60, critDmgBonus: 40, critChainBonus: 25, startEnergyBonus: 40 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // CHRONOMANCER — Thời Gian Sư (trên-phải — SPD + năng lượng + CD)
  // Vị trí: (75, 15) → tier cao → xa hơn về phải-trên
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "chr_haste", name: "Tốc Hành",
    description: "+20 Năng lượng đầu trận toàn đội mỗi cấp.",
    lore: "Ai hành động trước — người đó nắm thắng lợi.",
    branch: "chronomancer", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 63, y: 37, size: "small", tag: "passive",
    applyPassive: P({ startEnergyBonus: 20 }),
  },
  {
    id: "chr_flow", name: "Dòng Thời Gian",
    description: "Giảm hồi chiêu mọi kỹ năng 1 lượt đầu trận mỗi cấp.",
    lore: "Thời gian không phải kẻ thù — nếu biết cách điều khiển.",
    branch: "chronomancer", tier: 1, maxRank: 3, cost: 1, requires: ["nexus"],
    x: 69, y: 29, size: "small", tag: "passive",
    applyPassive: P({ ultimateCdReduce: 1 }),
  },
  {
    id: "chr_surge", name: "Dòng Chảy Mãnh",
    description: "+25 năng lượng đầu trận & giảm CD 1 thêm mỗi cấp.",
    lore: "Thời gian không chờ đợi — hãy đuổi kịp nó.",
    branch: "chronomancer", tier: 2, maxRank: 3, cost: 2, requires: ["chr_haste", "chr_flow"],
    x: 72, y: 22, size: "small", tag: "passive",
    applyPassive: P({ startEnergyBonus: 25, ultimateCdReduce: 1 }),
  },
  {
    id: "chr_rewind", name: "Tua Ngược",
    description: "Giảm hồi chiêu mọi kỹ năng 2 lượt đầu trận mỗi cấp.",
    lore: "Đồng hồ quay ngược — ý chí thời gian không bao giờ.",
    branch: "chronomancer", tier: 2, maxRank: 2, cost: 2, requires: ["chr_flow"],
    x: 79, y: 19, size: "small", tag: "passive",
    applyPassive: P({ ultimateCdReduce: 2 }),
  },
  {
    id: "chr_overdrive", name: "Quá Tải",
    description: "+30 năng lượng đầu trận. Crit chain +10% (vì đánh nhanh liên tục).",
    lore: "Vượt quá giới hạn thời gian — đó là sức mạnh thực sự.",
    branch: "chronomancer", tier: 2, maxRank: 3, cost: 2, requires: ["chr_haste"],
    x: 60, y: 19, size: "small", tag: "passive",
    applyPassive: P({ startEnergyBonus: 30, critChainBonus: 10 }),
  },
  {
    id: "chr_temporal", name: "Thao Túng Thời Gian",
    description: "+40 năng lượng đầu trận. CD giảm 3 lượt. Crit chain +15%.",
    lore: "Người chủ thời gian không cần chờ đợi bất cứ điều gì.",
    branch: "chronomancer", tier: 3, maxRank: 2, cost: 3, requires: ["chr_surge", "chr_overdrive"],
    x: 74, y: 11, size: "medium", tag: "notable",
    applyPassive: P({ startEnergyBonus: 40, ultimateCdReduce: 3, critChainBonus: 15 }),
  },
  {
    id: "chr_eternity", name: "Vĩnh Cửu",
    description: "CD giảm 4 lượt đầu trận. +15% MAG. Crit chain +20%.",
    lore: "Người làm chủ thời gian — người ấy làm chủ tất cả.",
    branch: "chronomancer", tier: 3, maxRank: 2, cost: 3, requires: ["chr_rewind", "chr_surge"],
    x: 85, y: 16, size: "medium", tag: "notable",
    applyPassive: P({ ultimateCdReduce: 4, magPct: 0.15, critChainBonus: 20 }),
  },
  {
    id: "chr_accelerate", name: "Tăng Tốc",
    description: "+50 năng lượng đầu trận. Đòn đầu tiên +20% sát thương. Crit chain +15%.",
    lore: "Tốc độ là vũ khí tối thượng của người thông minh.",
    branch: "chronomancer", tier: 4, maxRank: 2, cost: 4, requires: ["chr_temporal"],
    x: 80, y: 7, size: "medium", tag: "notable",
    applyPassive: P({ startEnergyBonus: 50, firstHitBonus: 0.20, critChainBonus: 15 }),
  },
  {
    id: "chr_timestop", name: "Dừng Thời Gian",
    description: "KEYSTONE: CD giảm 5 lượt. +60 năng lượng. Crit chain +25%. +15% MAG.",
    lore: "Thế giới đứng lại — chỉ người này tiếp tục tiến về phía trước.",
    branch: "chronomancer", tier: 4, maxRank: 1, cost: 5, requires: ["chr_eternity"],
    x: 91, y: 11, size: "large", tag: "keystone",
    applyPassive: (_) => ({ ultimateCdReduce: 5, startEnergyBonus: 60, critChainBonus: 25, magPct: 0.15 }),
  },
  {
    id: "chr_legend", name: "Bậc Thầy Thời Gian",
    description: "CAPSTONE: CD giảm 7 lượt, +80 năng lượng, crit chain +40%, đòn đầu +30%, +20% MAG.",
    lore: "Không còn thời gian — chỉ còn ý chí.",
    branch: "chronomancer", tier: 5, maxRank: 1, cost: 8, requires: ["chr_accelerate", "chr_timestop"],
    x: 96, y: 5, size: "large", tag: "keystone",
    applyPassive: (_) => ({ ultimateCdReduce: 7, startEnergyBonus: 80, critChainBonus: 40, firstHitBonus: 0.30, magPct: 0.20 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // PHANTOM — Bóng Ma (trái — Crit + EVA + execute + lifesteal)
  // Vị trí: (10, 50) → tier cao → xa hơn sang trái
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "phn_shadow", name: "Bước Trong Bóng Tối",
    description: "+3% Né tránh toàn đội mỗi cấp.",
    lore: "Người không thể thấy — người không thể đánh.",
    branch: "phantom", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 36, y: 43, size: "small", tag: "passive",
    applyPassive: P({ evaBonus: 3 }),
  },
  {
    id: "phn_pierce", name: "Xuyên Thấu",
    description: "+8% ST chí mạng mỗi cấp.",
    lore: "Đòn đúng chỗ còn mạnh hơn trăm đòn mù quáng.",
    branch: "phantom", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 36, y: 57, size: "small", tag: "passive",
    applyPassive: P({ critDmgBonus: 8 }),
  },
  {
    id: "phn_vanish", name: "Biến Mất",
    description: "+5% Né tránh & đòn đầu tiên +15% sát thương mỗi cấp.",
    lore: "Kẻ thù không thể tránh điều họ không thể thấy.",
    branch: "phantom", tier: 2, maxRank: 3, cost: 2, requires: ["phn_shadow"],
    x: 27, y: 37, size: "small", tag: "passive",
    applyPassive: P({ evaBonus: 5, firstHitBonus: 0.15 }),
  },
  {
    id: "phn_lethal", name: "Đòn Chí Mạng",
    description: "+12% ST chí mạng & +10% kết liễu mỗi cấp.",
    lore: "Một đòn — một kẻ địch.",
    branch: "phantom", tier: 2, maxRank: 4, cost: 2, requires: ["phn_pierce"],
    x: 27, y: 62, size: "small", tag: "passive",
    applyPassive: P({ critDmgBonus: 12, executeDmgBonus: 0.10 }),
  },
  {
    id: "phn_drain", name: "Hút Hồn",
    description: "+3% Hút máu & +6% ST chí mạng mỗi cấp.",
    lore: "Sức sống của địch — thức ăn của bóng tối.",
    branch: "phantom", tier: 2, maxRank: 4, cost: 2, requires: ["phn_shadow", "phn_pierce"],
    x: 27, y: 50, size: "small", tag: "passive",
    applyPassive: P({ lifeStealBonus: 3, critDmgBonus: 6 }),
  },
  {
    id: "phn_nightmare", name: "Ác Mộng",
    description: "Xử quyết +25%. Crit DMG +20%. EVA +8%. Lifesteal +4%.",
    lore: "Bóng tối không giết chết — nó làm địch tự tiêu diệt mình.",
    branch: "phantom", tier: 3, maxRank: 3, cost: 3, requires: ["phn_vanish", "phn_drain"],
    x: 17, y: 32, size: "medium", tag: "notable",
    applyPassive: P({ executeDmgBonus: 0.25, critDmgBonus: 20, evaBonus: 8, lifeStealBonus: 4 }),
  },
  {
    id: "phn_reaper", name: "Tử Thần",
    description: "Hạ địch hồi 6% Máu, +20% kết liễu và +18% ST chí mạng.",
    lore: "Tử thần không nghỉ ngơi — hắn chỉ chuyển sang mục tiêu tiếp theo.",
    branch: "phantom", tier: 3, maxRank: 2, cost: 3, requires: ["phn_lethal", "phn_drain"],
    x: 17, y: 62, size: "medium", tag: "notable",
    applyPassive: P({ onKillHealPct: 0.06, executeDmgBonus: 0.20, critDmgBonus: 18 }),
  },
  {
    id: "phn_wraith", name: "Bóng Oan",
    description: "+10% Né tránh, +6% Hút máu và +15% chuỗi chí mạng.",
    lore: "Giữa ranh giới sống và chết — bóng oan lang thang.",
    branch: "phantom", tier: 4, maxRank: 2, cost: 4, requires: ["phn_nightmare"],
    x: 9, y: 29, size: "medium", tag: "notable",
    applyPassive: P({ evaBonus: 10, lifeStealBonus: 6, critChainBonus: 15 }),
  },
  {
    id: "phn_void", name: "Hư Không Tuyệt Đối",
    description: "KEYSTONE: +15% EVA, Crit DMG +50%, xử quyết +40%, on-kill hồi 8% HP.",
    lore: "Từ hư không mà đến — vào hư không mà về.",
    branch: "phantom", tier: 4, maxRank: 1, cost: 5, requires: ["phn_reaper"],
    x: 6, y: 55, size: "large", tag: "keystone",
    applyPassive: (_) => ({ evaBonus: 15, critDmgBonus: 50, executeDmgBonus: 0.40, onKillHealPct: 0.08 }),
  },
  {
    id: "phn_legend", name: "Bóng Đêm Vĩnh Hằng",
    description: "CAPSTONE: EVA +20%, Crit DMG +80%, lifesteal +10%, xử quyết +60%, on-kill hồi 12% HP, crit chain +30%.",
    lore: "Bóng tối không bao giờ kết thúc — nó chỉ thay hình dạng.",
    branch: "phantom", tier: 5, maxRank: 1, cost: 8, requires: ["phn_wraith", "phn_void"],
    x: 2, y: 44, size: "large", tag: "keystone",
    applyPassive: (_) => ({ evaBonus: 20, critDmgBonus: 80, lifeStealBonus: 10, executeDmgBonus: 0.60, onKillHealPct: 0.12, critChainBonus: 30 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // DRUID — Thủ Mộc (dưới-phải — HP% + heal + regen + shield)
  // Vị trí: (75, 75) → tier cao → xa hơn về phải-dưới
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "dru_roots", name: "Rễ Sâu",
    description: "+6% Máu toàn đội mỗi cấp.",
    lore: "Rễ sâu không sợ bão.",
    branch: "druid", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 62, y: 63, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.06 }),
  },
  {
    id: "dru_bloom", name: "Nở Hoa",
    description: "Hồi 2% Máu mỗi lượt toàn đội mỗi cấp.",
    lore: "Hoa nở từ đất — sức sống nở từ ý chí.",
    branch: "druid", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 68, y: 70, size: "small", tag: "passive",
    applyPassive: P({ regenPct: 0.02 }),
  },
  {
    id: "dru_grove", name: "Rừng Thánh",
    description: "+7% Máu & hồi 2% Máu mỗi lượt cho mỗi cấp.",
    lore: "Trong rừng thánh — không có cái chết, chỉ có vòng hồi sinh.",
    branch: "druid", tier: 2, maxRank: 3, cost: 2, requires: ["dru_roots", "dru_bloom"],
    x: 71, y: 77, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.07, regenPct: 0.02 }),
  },
  {
    id: "dru_vitality", name: "Sức Sống",
    description: "+8% Máu & hạ địch hồi 5% Máu toàn đội mỗi cấp.",
    lore: "Mỗi kẻ ngã xuống — đội ta đứng vững hơn.",
    branch: "druid", tier: 2, maxRank: 3, cost: 2, requires: ["dru_roots"],
    x: 79, y: 64, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.08, onKillHealPct: 0.05 }),
  },
  {
    id: "dru_bark", name: "Vỏ Cây Thiêng",
    description: "+6% Giáp & khiên đầu trận 6% Máu tối đa toàn đội.",
    lore: "Vỏ cây ngàn năm — không lưỡi gươm nào xuyên qua.",
    branch: "druid", tier: 2, maxRank: 3, cost: 2, requires: ["dru_bloom"],
    x: 79, y: 82, size: "small", tag: "passive",
    applyPassive: P({ defPct: 0.06, shieldPct: 0.06 }),
  },
  {
    id: "dru_overgrowth", name: "Sinh Trưởng Vô Hạn",
    description: "+10% Máu, hồi 4% Máu/lượt và hạ địch hồi 6% Máu toàn đội.",
    lore: "Thiên nhiên không dừng lại — bao giờ cũng sinh trưởng.",
    branch: "druid", tier: 3, maxRank: 3, cost: 3, requires: ["dru_grove", "dru_vitality"],
    x: 85, y: 75, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.10, regenPct: 0.04, onKillHealPct: 0.06 }),
  },
  {
    id: "dru_sanctuary", name: "Vùng Đất Thánh",
    description: "Khiên 10% Máu đầu trận, +8% Giáp & +6% Máu.",
    lore: "Vùng đất thánh — nơi không vũ khí nào chạm đến.",
    branch: "druid", tier: 3, maxRank: 2, cost: 3, requires: ["dru_bark", "dru_grove"],
    x: 90, y: 80, size: "medium", tag: "notable",
    applyPassive: P({ shieldPct: 0.10, defPct: 0.08, hpPct: 0.06 }),
  },
  {
    id: "dru_worldtree", name: "Cây Đời",
    description: "+12% Máu, hồi 6%/lượt, khiên 12% Máu và hạ địch hồi 8%.",
    lore: "Cây đời nối trời và đất — sức mạnh chảy qua cành lá.",
    branch: "druid", tier: 4, maxRank: 2, cost: 4, requires: ["dru_overgrowth"],
    x: 96, y: 74, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.12, regenPct: 0.06, shieldPct: 0.12, onKillHealPct: 0.08 }),
  },
  {
    id: "dru_gaia", name: "Gaia Thức Tỉnh",
    description: "KEYSTONE: +15% HP. Regen 8%/lượt. Shield 15%. On-kill hồi 10%. +10% DEF.",
    lore: "Gaia thức tỉnh — đất trời làm đồng minh.",
    branch: "druid", tier: 4, maxRank: 1, cost: 5, requires: ["dru_sanctuary"],
    x: 94, y: 87, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.15, regenPct: 0.08, shieldPct: 0.15, onKillHealPct: 0.10, defPct: 0.10 }),
  },
  {
    id: "dru_legend", name: "Sinh Mệnh Bất Diệt",
    description: "CAPSTONE: +25% HP, regen 12%/lượt, shield 20%, on-kill hồi 12%, +15% DEF.",
    lore: "Không có kết thúc — chỉ có vòng tuần hoàn bất tận.",
    branch: "druid", tier: 5, maxRank: 1, cost: 8, requires: ["dru_worldtree", "dru_gaia"],
    x: 97, y: 80, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.25, regenPct: 0.12, shieldPct: 0.20, onKillHealPct: 0.12, defPct: 0.15 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // WARLOCK — Thuật Sĩ (dưới-trái — Lifesteal + true dmg + DoT combo)
  // Vị trí: (15, 75) → tier cao → xa hơn về trái-dưới
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "wlk_pact", name: "Khế Ước Tối",
    description: "+3% Hút máu toàn đội mỗi cấp.",
    lore: "Sức mạnh có giá — nhưng ai sợ cái giá đó?",
    branch: "warlock", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 38, y: 63, size: "small", tag: "passive",
    applyPassive: P({ lifeStealBonus: 3 }),
  },
  {
    id: "wlk_curse", name: "Nguyền Rủa",
    description: "ST theo lượt +6% & +2% Hút máu mỗi cấp.",
    lore: "Lời nguyền không cần thời gian — nó đã được gieo mầm.",
    branch: "warlock", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 30, y: 67, size: "small", tag: "passive",
    applyPassive: P({ dotDmgBonus: 0.06, lifeStealBonus: 2 }),
  },
  {
    id: "wlk_leech", name: "Hút Sinh Lực",
    description: "+5% Hút máu & +6% ST chí mạng mỗi cấp.",
    lore: "Mỗi đòn đánh — sức sống địch chảy vào ta.",
    branch: "warlock", tier: 2, maxRank: 4, cost: 2, requires: ["wlk_pact"],
    x: 25, y: 74, size: "small", tag: "passive",
    applyPassive: P({ lifeStealBonus: 5, critDmgBonus: 6 }),
  },
  {
    id: "wlk_entropy", name: "Hỗn Mang",
    description: "ST theo lượt +10%, +3% Hút máu, Bỏng/Độc/Chảy máu +8%.",
    lore: "Sự hỗn loạn là bản chất của vũ trụ — và ta là chủ nhân nó.",
    branch: "warlock", tier: 2, maxRank: 3, cost: 2, requires: ["wlk_curse", "wlk_pact"],
    x: 19, y: 70, size: "small", tag: "passive",
    applyPassive: P({ dotDmgBonus: 0.10, lifeStealBonus: 3, burnBonus: 0.08, poisonBonus: 0.08, bleedBonus: 0.08 }),
  },
  {
    id: "wlk_soul_drain", name: "Hút Linh Hồn",
    description: "+6% Hút máu & hạ địch hồi 6% Máu mỗi cấp.",
    lore: "Linh hồn địch bổ dưỡng hơn bất cứ thứ gì trần thế.",
    branch: "warlock", tier: 2, maxRank: 3, cost: 2, requires: ["wlk_curse"],
    x: 14, y: 79, size: "small", tag: "passive",
    applyPassive: P({ lifeStealBonus: 6, onKillHealPct: 0.06 }),
  },
  {
    id: "wlk_corruption", name: "Ô Nhiễm",
    description: "DoT +20%. Lifesteal +5%. Mọi DoT đều tăng 15%.",
    lore: "Khi đã bị ô nhiễm — không có gì là thuần khiết nữa.",
    branch: "warlock", tier: 3, maxRank: 3, cost: 3, requires: ["wlk_leech", "wlk_entropy"],
    x: 10, y: 64, size: "medium", tag: "notable",
    applyPassive: P({ dotDmgBonus: 0.20, lifeStealBonus: 5, burnBonus: 0.15, poisonBonus: 0.15, bleedBonus: 0.15 }),
  },
  {
    id: "wlk_undead", name: "Bất Tử Tà",
    description: "Hạ địch hồi 8% Máu, +8% Hút máu và +15% kết liễu.",
    lore: "Kẻ tà không bao giờ chết — hắn chỉ hút thêm sinh lực.",
    branch: "warlock", tier: 3, maxRank: 2, cost: 3, requires: ["wlk_soul_drain", "wlk_entropy"],
    x: 5, y: 79, size: "medium", tag: "notable",
    applyPassive: P({ onKillHealPct: 0.08, lifeStealBonus: 8, executeDmgBonus: 0.15 }),
  },
  {
    id: "wlk_abyss", name: "Vực Thẳm",
    description: "+10% Hút máu, ST theo lượt +25% và +20% ST chí mạng.",
    lore: "Nhìn vào vực thẳm đủ lâu — vực thẳm sẽ nhìn lại bạn.",
    branch: "warlock", tier: 4, maxRank: 2, cost: 4, requires: ["wlk_corruption"],
    x: 4, y: 68, size: "medium", tag: "notable",
    applyPassive: P({ lifeStealBonus: 10, dotDmgBonus: 0.25, critDmgBonus: 20 }),
  },
  {
    id: "wlk_damnation", name: "Đọa Đày",
    description: "KEYSTONE: Lifesteal +15%. DoT +40%. On-kill hồi 10%. Xử quyết +25%.",
    lore: "Kẻ bị đọa đày mang sức mạnh không thể giải thích.",
    branch: "warlock", tier: 4, maxRank: 1, cost: 5, requires: ["wlk_undead"],
    x: 2, y: 85, size: "large", tag: "keystone",
    applyPassive: (_) => ({ lifeStealBonus: 15, dotDmgBonus: 0.40, onKillHealPct: 0.10, executeDmgBonus: 0.25 }),
  },
  {
    id: "wlk_legend", name: "Chúa Tể Tối Tăm",
    description: "CAPSTONE: Lifesteal +20%, DoT +60%, on-kill +15% HP, xử quyết +40%, crit DMG +40%.",
    lore: "Không còn ánh sáng nào có thể chạm đến hắn — hắn là bóng tối.",
    branch: "warlock", tier: 5, maxRank: 1, cost: 8, requires: ["wlk_abyss", "wlk_damnation"],
    x: 2, y: 62, size: "large", tag: "keystone",
    applyPassive: (_) => ({ lifeStealBonus: 20, dotDmgBonus: 0.60, onKillHealPct: 0.15, executeDmgBonus: 0.40, critDmgBonus: 40 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // COMMANDER — Chỉ Huy (trên-trung tâm — team buff + vàng/xp + synergy)
  // Vị trí: (50, 15) → tier cao → xa hơn lên trên
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "cmd_banner", name: "Chiến Cờ",
    description: "+4% Công & +3% Phép toàn đội mỗi cấp.",
    lore: "Chiến cờ bay cao — tinh thần chiến đấu không bao giờ tắt.",
    branch: "commander", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 44, y: 36, size: "small", tag: "passive",
    applyPassive: P({ teamAtkPct: 0.04, teamMagPct: 0.03 }),
  },
  {
    id: "cmd_inspire", name: "Truyền Cảm Hứng",
    description: "+5% Máu toàn đội, +8% Vàng & +8% Kinh nghiệm mỗi cấp.",
    lore: "Một lời động viên đúng lúc thay đổi cả trận chiến.",
    branch: "commander", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 56, y: 33, size: "small", tag: "passive",
    applyPassive: P({ teamHpPct: 0.05, goldBonusPct: 0.08, xpBonusPct: 0.08 }),
  },
  {
    id: "cmd_tactics", name: "Chiến Thuật",
    description: "+6% Công & Phép toàn đội, +10% Vàng mỗi cấp.",
    lore: "Chiến thuật đúng đắn đánh bại mọi sức mạnh thô bạo.",
    branch: "commander", tier: 2, maxRank: 3, cost: 2, requires: ["cmd_banner"],
    x: 38, y: 25, size: "small", tag: "passive",
    applyPassive: P({ teamAtkPct: 0.06, teamMagPct: 0.06, goldBonusPct: 0.10 }),
  },
  {
    id: "cmd_morale", name: "Tinh Thần Cao",
    description: "+8% Máu & +25 Năng lượng đầu trận toàn đội mỗi cấp.",
    lore: "Tinh thần cao làm mọi thứ có thể.",
    branch: "commander", tier: 2, maxRank: 3, cost: 2, requires: ["cmd_inspire", "cmd_banner"],
    x: 50, y: 24, size: "small", tag: "passive",
    applyPassive: P({ teamHpPct: 0.08, startEnergyBonus: 25 }),
  },
  {
    id: "cmd_spoils", name: "Chiến Lợi Phẩm",
    description: "+15% Vàng & +12% EXP mỗi cấp. +synergy item bonus 5%.",
    lore: "Kẻ chiến thắng lấy tất cả — và nhiều hơn nữa.",
    branch: "commander", tier: 2, maxRank: 3, cost: 2, requires: ["cmd_inspire"],
    x: 62, y: 25, size: "small", tag: "passive",
    applyPassive: P({ goldBonusPct: 0.15, xpBonusPct: 0.12, itemSynergyBonus: 0.05 }),
  },
  {
    id: "cmd_formation", name: "Đội Hình Vững Chắc",
    description: "+8% ATK+MAG+HP toàn đội. +30 năng lượng. +15% Vàng.",
    lore: "Đội hình vững chắc là vũ khí chiến lược mạnh nhất.",
    branch: "commander", tier: 3, maxRank: 3, cost: 3, requires: ["cmd_tactics", "cmd_morale"],
    x: 37, y: 14, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.08, teamMagPct: 0.08, teamHpPct: 0.08, startEnergyBonus: 30, goldBonusPct: 0.15 }),
  },
  {
    id: "cmd_veteran", name: "Chiến Binh Kỳ Cựu",
    description: "+20% Vàng & +20% EXP. Item synergy +8%. +10% ATK+MAG toàn đội.",
    lore: "Kinh nghiệm là giáo viên tốt nhất — và đắt nhất.",
    branch: "commander", tier: 3, maxRank: 2, cost: 3, requires: ["cmd_spoils", "cmd_morale"],
    x: 63, y: 14, size: "medium", tag: "notable",
    applyPassive: P({ goldBonusPct: 0.20, xpBonusPct: 0.20, itemSynergyBonus: 0.08, teamAtkPct: 0.10, teamMagPct: 0.10 }),
  },
  {
    id: "cmd_overlord", name: "Bá Chủ Chiến Trường",
    description: "+12% ATK+MAG+HP toàn đội. +40 năng lượng. +25% Vàng+EXP.",
    lore: "Không ai chiến thắng một mình — nhưng người Chỉ Huy quyết định tất cả.",
    branch: "commander", tier: 4, maxRank: 2, cost: 4, requires: ["cmd_formation"],
    x: 37, y: 6, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.12, teamMagPct: 0.12, teamHpPct: 0.12, startEnergyBonus: 40, goldBonusPct: 0.25, xpBonusPct: 0.25 }),
  },
  {
    id: "cmd_empire", name: "Đế Chế",
    description: "KEYSTONE: +15% ATK+MAG+HP toàn đội. Item synergy +12%. +30% Vàng+EXP.",
    lore: "Đế chế không được xây từ sức mạnh — mà từ trí tuệ và sự đoàn kết.",
    branch: "commander", tier: 4, maxRank: 1, cost: 5, requires: ["cmd_veteran"],
    x: 64, y: 6, size: "large", tag: "keystone",
    applyPassive: (_) => ({ teamAtkPct: 0.15, teamMagPct: 0.15, teamHpPct: 0.15, itemSynergyBonus: 0.12, goldBonusPct: 0.30, xpBonusPct: 0.30 }),
  },
  {
    id: "cmd_legend", name: "Huyền Thoại Đế Vương",
    description: "CAPSTONE: +20% ATK+MAG+HP toàn đội, +60 năng lượng, Item synergy +20%, +50% Vàng+EXP.",
    lore: "Tên hắn khắc lên lịch sử — không phải bằng máu, mà bằng chiến thắng.",
    branch: "commander", tier: 5, maxRank: 1, cost: 8, requires: ["cmd_overlord", "cmd_empire"],
    x: 50, y: 4, size: "large", tag: "keystone",
    applyPassive: (_) => ({ teamAtkPct: 0.20, teamMagPct: 0.20, teamHpPct: 0.20, startEnergyBonus: 60, itemSynergyBonus: 0.20, goldBonusPct: 0.50, xpBonusPct: 0.50 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // HYBRID NODES — 12 nút kết nối giữa các nhánh
  // ════════════════════════════════════════════════════════════════════════

  // Berserker × Paladin (đáy-phải)
  {
    id: "hyb_ber_pal", name: "Thần Chiến Thánh",
    description: "+10% ATK, +10% HP, +8% DEF. Phản đòn 30% (28%). On-kill hồi 5%.",
    lore: "Điên cuồng và thánh thiện — hai thái cực tạo nên siêu nhân.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ber_war_cry", "pal_faith"],
    x: 85, y: 82, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.10, hpPct: 0.10, defPct: 0.08, tankRetaliatePct: 30, retaliateDmgPct: 0.28, onKillHealPct: 0.05 }),
  },

  // Elementalist × Chronomancer (trên-giữa)
  {
    id: "hyb_ele_chr", name: "Phong Bão Thời Gian",
    description: "+12% MAG. CD giảm 2 lượt. DoT +15%. Crit chain +12%.",
    lore: "Khi pháp thuật gặp thời gian — bão tố là kết quả duy nhất.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ele_amplify", "chr_haste"],
    x: 58, y: 27, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.12, ultimateCdReduce: 2, dotDmgBonus: 0.15, critChainBonus: 12 }),
  },

  // Phantom × Warlock (trái-giữa)
  {
    id: "hyb_phn_wlk", name: "Bóng Tối Ô Nhiễm",
    description: "EVA +8%. Lifesteal +6%. DoT +15%. Xử quyết +20%. Crit DMG +15%.",
    lore: "Bóng tối thấm vào độc tố — kẻ thù không còn chỗ trốn.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["phn_shadow", "wlk_pact"],
    x: 19, y: 56, size: "medium", tag: "notable",
    applyPassive: P({ evaBonus: 8, lifeStealBonus: 6, dotDmgBonus: 0.15, executeDmgBonus: 0.20, critDmgBonus: 15 }),
  },

  // Druid × Paladin (phải-giữa)
  {
    id: "hyb_dru_pal", name: "Thánh Rừng",
    description: "+10% HP, +8% DEF. Regen +4%/lượt. Shield 8%. On-kill hồi 6%.",
    lore: "Thiên nhiên và thánh thần — cùng bảo vệ điều tốt đẹp.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["dru_roots", "pal_iron"],
    x: 84, y: 60, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.10, defPct: 0.08, regenPct: 0.04, shieldPct: 0.08, onKillHealPct: 0.06 }),
  },

  // Berserker × Warlock (đáy-trái)
  {
    id: "hyb_ber_wlk", name: "Điên Tối",
    description: "+10% ATK. Lifesteal +8%. Xử quyết +20%. DoT +12%. On-kill hồi 6%.",
    lore: "Điên cuồng và tăm tối là hai mặt của cùng một con dao.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ber_frenzy", "wlk_curse"],
    x: 22, y: 83, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.10, lifeStealBonus: 8, executeDmgBonus: 0.20, dotDmgBonus: 0.12, onKillHealPct: 0.06 }),
  },

  // Commander × Chronomancer (trên-phải)
  {
    id: "hyb_cmd_chr", name: "Chớp Nhoáng Chỉ Huy",
    description: "+8% ATK+MAG toàn đội. +40 năng lượng. CD -2. +15% Vàng+EXP.",
    lore: "Chỉ huy nhanh nhẹn biến kế hoạch thành hành động trong tích tắc.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["cmd_banner", "chr_flow"],
    x: 68, y: 24, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.08, teamMagPct: 0.08, startEnergyBonus: 40, ultimateCdReduce: 2, goldBonusPct: 0.15, xpBonusPct: 0.15 }),
  },

  // Elementalist × Phantom (trên-trái)
  {
    id: "hyb_ele_phn", name: "Bóng Nguyên Tố",
    description: "+10% MAG. EVA +8%. DoT +15%. Crit DMG +20%. Crit chain +10%.",
    lore: "Nguyên tố ẩn trong bóng tối — không thấy, không tránh được.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ele_spark", "phn_pierce"],
    x: 23, y: 44, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.10, evaBonus: 8, dotDmgBonus: 0.15, critDmgBonus: 20, critChainBonus: 10 }),
  },

  // Commander × Berserker (trên×đáy = diagonal)
  {
    id: "hyb_cmd_ber", name: "Đại Chiến Thần",
    description: "+12% ATK. +10% ATK+HP toàn đội. Mỗi đồng đội chết: +25 ATK. +15% Vàng.",
    lore: "Kẻ chỉ huy không đứng sau — hắn xông lên đầu tiên.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["cmd_banner", "ber_rage"],
    x: 50, y: 63, size: "medium", tag: "notable",
    applyPassive: (r) => ({ atkPct: 0.12 * r, teamAtkPct: 0.10 * r, teamHpPct: 0.10 * r, allyDeathAtkBonus: 25, goldBonusPct: 0.15 * r }),
  },

  // Druid × Warlock (phải×trái-dưới)
  {
    id: "hyb_dru_wlk", name: "Chu Kỳ Tử Sinh",
    description: "+8% Hút máu, hồi 4%/lượt, hạ địch hồi 8% Máu, +8% Máu.",
    lore: "Cái chết nuôi dưỡng sự sống — vòng tuần hoàn không bao giờ dừng.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["dru_bloom", "wlk_pact"],
    x: 35, y: 77, size: "medium", tag: "notable",
    applyPassive: P({ lifeStealBonus: 8, regenPct: 0.04, onKillHealPct: 0.08, hpPct: 0.08 }),
  },

  // Paladin × Chronomancer (phải×trên)
  {
    id: "hyb_pal_chr", name: "Tốc Thần Thánh",
    description: "+8% HP+DEF. +40 năng lượng. CD -2. Regen +3%/lượt. Shield 6%.",
    lore: "Tốc độ của ánh sáng, vững chắc của đức tin — kết hợp hoàn hảo.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["pal_faith", "chr_haste"],
    x: 78, y: 30, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.08, defPct: 0.08, startEnergyBonus: 40, ultimateCdReduce: 2, regenPct: 0.03, shieldPct: 0.06 }),
  },

  // Elementalist × Warlock (trái×trái-dưới)
  {
    id: "hyb_ele_wlk", name: "Phép Tà Nguyên Tố",
    description: "+10% MAG. Lifesteal +6%. DoT +20%. Burn+Poison+Bleed +12%. Crit DMG +15%.",
    lore: "Pháp thuật và tà thuật — khi kết hợp, mọi thứ bùng cháy.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ele_toxin", "wlk_curse"],
    x: 13, y: 57, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.10, lifeStealBonus: 6, dotDmgBonus: 0.20, burnBonus: 0.12, poisonBonus: 0.12, bleedBonus: 0.12, critDmgBonus: 15 }),
  },

  // Phantom × Berserker (trái×đáy)
  {
    id: "hyb_phn_ber", name: "Sát Thủ Điên",
    description: "+10% ATK. EVA +8%. Crit DMG +25%. Xử quyết +25%. On-kill hồi 5%.",
    lore: "Tốc độ của bóng đêm, điên cuồng của dã thú — bất khả kháng.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["phn_shadow", "ber_rage"],
    x: 44, y: 83, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.10, evaBonus: 8, critDmgBonus: 25, executeDmgBonus: 0.25, onKillHealPct: 0.05 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // APEX — Tối Thượng (trung tâm, cần nhiều hybrid)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "apex_ascend", name: "Thăng Thiên",
    description: "+8% ATK+MAG+DEF+HP toàn đội. +30 năng lượng. +20% Vàng+EXP. DoT +15%. Lifesteal +5%.",
    lore: "Khi mọi con đường hội tụ — siêu nhân được sinh ra.",
    branch: "apex", tier: 4, maxRank: 1, cost: 6,
    requires: ["hyb_ber_pal", "hyb_ele_chr", "hyb_phn_wlk", "hyb_dru_pal"],
    x: 44, y: 58, size: "large", tag: "keystone",
    applyPassive: (_) => ({
      teamAtkPct: 0.08, teamMagPct: 0.08, teamHpPct: 0.08, defPct: 0.08,
      startEnergyBonus: 30, goldBonusPct: 0.20, xpBonusPct: 0.20,
      dotDmgBonus: 0.15, lifeStealBonus: 5,
    }),
  },
  {
    id: "apex_transcend", name: "Siêu Việt",
    description: "+12% tất cả. +50 năng lượng. +30% Vàng+EXP. DoT +25%. Lifesteal +8%. Crit DMG +20%. On-kill hồi 8%.",
    lore: "Không còn giới hạn — chỉ còn sức mạnh thuần túy.",
    branch: "apex", tier: 5, maxRank: 3, cost: 7,
    requires: ["apex_ascend", "hyb_ber_wlk", "hyb_cmd_chr", "hyb_ele_phn"],
    x: 56, y: 58, size: "large", tag: "keystone",
    applyPassive: P({
      teamAtkPct: 0.12, teamMagPct: 0.12, teamHpPct: 0.12, defPct: 0.12,
      startEnergyBonus: 50, goldBonusPct: 0.30, xpBonusPct: 0.30,
      dotDmgBonus: 0.25, lifeStealBonus: 8, critDmgBonus: 20, onKillHealPct: 0.08,
    }),
  },
]

// ── Lookup & helpers ──────────────────────────────────────────────────────────
export const SKILL_TREE_BY_ID: Record<string, SkillTreeNode> =
  SKILL_TREE.reduce((acc, n) => ((acc[n.id] = n), acc), {} as Record<string, SkillTreeNode>)

export const BRANCH_LABEL: Record<SkillTreeNode["branch"], string> = {
  berserker: "Chiến Binh Điên", paladin: "Hiệp Sĩ Thánh",
  elementalist: "Pháp Sư Nguyên Tố", chronomancer: "Thời Gian Sư",
  phantom: "Bóng Ma", druid: "Thủ Mộc",
  warlock: "Thuật Sĩ", commander: "Chỉ Huy",
  hybrid: "Giao Thoa", apex: "Tối Thượng",
}

export const BRANCH_COLOR: Record<SkillTreeNode["branch"], string> = {
  berserker: "#ef4444",    // red
  paladin: "#f59e0b",      // amber
  elementalist: "#3b82f6", // blue
  chronomancer: "#06b6d4", // cyan
  phantom: "#8b5cf6",      // violet
  druid: "#22c55e",        // green
  warlock: "#a855f7",      // purple
  commander: "#f97316",    // orange
  hybrid: "#e2e8f0",       // light gray
  apex: "#ec4899",         // pink
}

export function computeSkillTreePassives(nodes: Record<string, number>): SkillTreePassives {
  const result = { ...EMPTY_PASSIVES }
  for (const id in nodes) {
    const node = SKILL_TREE_BY_ID[id]
    if (!node) continue
    const rank = nodes[id]
    if (rank <= 0) continue
    const delta = node.applyPassive(rank)
    for (const k in delta) {
      const key = k as keyof SkillTreePassives
      const cur = result[key] as number
      result[key] = cur + (delta[key] as number) as any
    }
  }
  return result
}

export function computePlayerStatsFromTree(_nodes: Record<string, number>): PlayerStats {
  return { attackBonus: 0, defenseBonus: 0, hpBonus: 0, magicBonus: 0, speedBonus: 0, critBonus: 0 }
}

export function canLearnNode(node: SkillTreeNode, currentNodes: Record<string, number>): boolean {
  if (!node.requires) return true
  return node.requires.every((r) => (currentNodes[r] || 0) >= 1)
}
