import type { PlayerStats, SkillTreePassives } from "@/lib/game/types"

export type SkillTreeNode = {
  id: string
  name: string
  description: string
  lore: string
  branch:
    | "berserker"   // Chiến Binh Điên — Công vật lý, đòn mở màn, xử quyết
    | "paladin"     // Hiệp Sĩ Thánh — Máu/Giáp, khiên đầu trận, phản đòn
    | "elementalist"// Pháp Sư Nguyên Tố — Phép & Sát thương theo lượt (DoT)
    | "chronomancer"// Thời Gian Sư — Năng lượng đầu trận, giảm hồi chiêu, Ma Kiếm
    | "phantom"     // Bóng Ma — Né tránh, chí mạng, kết liễu
    | "druid"       // Thủ Mộc — Máu tối đa, hồi máu mỗi lượt, khiên
    | "warlock"     // Thuật Sĩ — Hút máu, DoT, hồi phục khi hạ địch
    | "commander"   // Chỉ Huy — Buff toàn đội, hiệu lực trang bị, Vàng & EXP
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
 * Mỗi nhánh chính có tổng 64 điểm kỹ năng (T1: 10, T2: 18, T3: 15, T4: 13, T5: 8)
 * Chỉ số được cân bằng đồng đều theo ngưỡng trần thực tế của combat engine.
 */

export const SKILL_TREE: SkillTreeNode[] = [

  // ════════════════════════════════════════════════════════════════════════
  // ROOT — TÂM ĐIỂM (0 điểm)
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
  // BERSERKER — Chiến Binh Điên (64 điểm)
  // Bản sắc: Công vật lý (+115%), Máu (+35%), Đòn đầu (+45%), Xử quyết (+75%), Phẫn nộ đồng đội ngã
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "ber_rage", name: "Phẫn Nộ",
    description: "Mỗi cấp: +5% Công vật lý & +2% Máu.",
    lore: "Cơn giận là thanh kiếm sắc nhất.",
    branch: "berserker", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 43, y: 64, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.05, hpPct: 0.02 }),
  },
  {
    id: "ber_frenzy", name: "Điên Cuồng",
    description: "+2% Công vật lý & +5% sát thương đòn đầu tiên mỗi cấp.",
    lore: "Kẻ điên cuồng không biết đau — chỉ biết tàn phá.",
    branch: "berserker", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 58, y: 64, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.02, firstHitBonus: 0.05 }),
  },
  {
    id: "ber_war_cry", name: "Chiến Hô",
    description: "Mỗi cấp: +5% Công, +5% Máu, +1% Công mỗi đồng đội ngã (tối đa 6 tầng).",
    lore: "Tiếng hô vang át tiếng gươm chạm nhau.",
    branch: "berserker", tier: 2, maxRank: 3, cost: 2, requires: ["ber_rage"],
    x: 33, y: 71, size: "small", tag: "passive",
    applyPassive: (r) => ({ atkPct: 0.05 * r, hpPct: 0.05 * r, allyDeathAtkBonus: 1 * r, allyDeathAtkMax: 6 }),
  },
  {
    id: "ber_bloodthirst", name: "Khát Máu",
    description: "Mỗi cấp: +3% Công & +8% sát thương kết liễu (địch dưới 30% Máu).",
    lore: "Máu địch thơm hơn tất cả rượu trên đời.",
    branch: "berserker", tier: 2, maxRank: 3, cost: 2, requires: ["ber_frenzy"],
    x: 63, y: 73, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.03, executeDmgBonus: 0.08 }),
  },
  {
    id: "ber_rampage", name: "Cuồng Loạn",
    description: "Mỗi cấp: +6% ST Chí mạng, +5 Năng lượng đầu trận & +3% Máu.",
    lore: "Một kẻ đứng dậy — và không ai dừng được hắn.",
    branch: "berserker", tier: 2, maxRank: 3, cost: 2, requires: ["ber_rage"],
    x: 50, y: 76, size: "small", tag: "passive",
    applyPassive: P({ critDmgBonus: 6, startEnergyBonus: 5, hpPct: 0.03 }),
  },
  {
    id: "ber_slaughter", name: "Thảm Sát",
    description: "Mỗi cấp: +3% Công, +8% xử quyết, +5% ST Chí mạng & hồi 2% Máu khi hạ địch.",
    lore: "Chiến trường là bàn tiệc của kẻ điên.",
    branch: "berserker", tier: 3, maxRank: 3, cost: 3, requires: ["ber_bloodthirst", "ber_rampage"],
    x: 38, y: 86, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.03, executeDmgBonus: 0.08, onKillHealPct: 0.02, critDmgBonus: 5 }),
  },
  {
    id: "ber_undying", name: "Bất Tử Điên",
    description: "Mỗi cấp: +6% Công, +4% Máu, +4% Giáp & +1% Công mỗi đồng đội ngã.",
    lore: "Chúng ngã xuống, hắn đứng lên — mạnh hơn, điên hơn.",
    branch: "berserker", tier: 3, maxRank: 2, cost: 3, requires: ["ber_war_cry", "ber_rampage"],
    x: 62, y: 86, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.06, hpPct: 0.04, defPct: 0.04, allyDeathAtkBonus: 1 }),
  },
  {
    id: "ber_titan", name: "Titan Chiến Tranh",
    description: "Mỗi cấp: +6% Công, +6 Năng lượng đầu trận, +7% xử quyết & +10% đòn đầu tiên.",
    lore: "Hắn không phải con người nữa — hắn là cơn bão.",
    branch: "berserker", tier: 4, maxRank: 2, cost: 4, requires: ["ber_slaughter"],
    x: 38, y: 93, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.06, startEnergyBonus: 6, executeDmgBonus: 0.07, firstHitBonus: 0.10 }),
  },
  {
    id: "ber_warlord", name: "Thần Chiến Loạn",
    description: "KEYSTONE: +8% Công, +8% Máu, +7% Giáp, +3% Công mỗi đồng đội ngã & hồi 5% Máu khi hạ địch.",
    lore: "Tên hắn là nỗi kinh hoàng của chiến trường — mãi mãi.",
    branch: "berserker", tier: 4, maxRank: 1, cost: 5, requires: ["ber_undying"],
    x: 62, y: 93, size: "large", tag: "keystone",
    applyPassive: (_) => ({ atkPct: 0.08, hpPct: 0.08, defPct: 0.07, allyDeathAtkBonus: 3, onKillHealPct: 0.05 }),
  },
  {
    id: "ber_legend", name: "Huyền Thoại Máu",
    description: "CAPSTONE: +15% Công, +13% xử quyết, +17% ST Chí mạng, +13 Năng lượng & hồi 5% Máu khi hạ địch.",
    lore: "Ngàn năm sau, người ta vẫn kể về cơn điên bất tử ấy.",
    branch: "berserker", tier: 5, maxRank: 1, cost: 8, requires: ["ber_titan", "ber_warlord"],
    x: 50, y: 97, size: "large", tag: "keystone",
    applyPassive: (_) => ({ atkPct: 0.15, executeDmgBonus: 0.13, critDmgBonus: 17, startEnergyBonus: 13, onKillHealPct: 0.05 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // PALADIN — Hiệp Sĩ Thánh (64 điểm)
  // Bản sắc: Giáp (+75%), Máu (+58%), Phản đòn (50% tỷ lệ · 25% ST), Khiên (+16%)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "pal_faith", name: "Đức Tin",
    description: "+3% Máu tối đa mỗi cấp.",
    lore: "Đức tin là bức tường không thể phá vỡ.",
    branch: "paladin", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 65, y: 42, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.03 }),
  },
  {
    id: "pal_iron", name: "Giáp Sắt",
    description: "+4% Giáp mỗi cấp.",
    lore: "Không có gì vượt qua được bức thành sắt.",
    branch: "paladin", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 65, y: 58, size: "small", tag: "passive",
    applyPassive: P({ defPct: 0.04 }),
  },
  {
    id: "pal_bulwark", name: "Tường Thành",
    description: "Mỗi cấp: +3% Máu, +3% Giáp, +4% tỷ lệ phản đòn (+2% ST phản đòn).",
    lore: "Kẻ nào đứng vững sẽ là kẻ chiến thắng.",
    branch: "paladin", tier: 2, maxRank: 3, cost: 2, requires: ["pal_faith"],
    x: 74, y: 36, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.03, defPct: 0.03, tankRetaliatePct: 4, retaliateDmgPct: 0.02 }),
  },
  {
    id: "pal_divine", name: "Ánh Hào Quang",
    description: "Mỗi cấp: +4% Giáp, khiên đầu trận +1% & hồi 2% Máu khi hạ địch.",
    lore: "Ánh sáng thánh thần chữa lành mọi vết thương.",
    branch: "paladin", tier: 2, maxRank: 3, cost: 2, requires: ["pal_iron"],
    x: 74, y: 62, size: "small", tag: "passive",
    applyPassive: P({ defPct: 0.04, onKillHealPct: 0.02, shieldPct: 0.01 }),
  },
  {
    id: "pal_oath", name: "Lời Thề Thánh",
    description: "Mỗi cấp: +3% Máu, +3% Giáp & hồi 1% Máu mỗi lượt.",
    lore: "Lời thề không thể phá vỡ — sức mạnh càng không.",
    branch: "paladin", tier: 2, maxRank: 3, cost: 2, requires: ["pal_faith", "pal_iron"],
    x: 76, y: 50, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.03, defPct: 0.03, regenPct: 0.01 }),
  },
  {
    id: "pal_sentinel", name: "Người Canh Gác",
    description: "Mỗi cấp: +3% Máu, +3% Giáp, +5% tỷ lệ phản đòn (+2% ST phản đòn).",
    lore: "Người canh gác không ngủ — không bao giờ.",
    branch: "paladin", tier: 3, maxRank: 3, cost: 3, requires: ["pal_bulwark", "pal_oath"],
    x: 83, y: 32, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.03, defPct: 0.03, tankRetaliatePct: 5, retaliateDmgPct: 0.02 }),
  },
  {
    id: "pal_sacred", name: "Khiên Thần Thánh",
    description: "Mỗi cấp: +3% Máu, +3% Giáp & khiên đầu trận +2% Máu tối đa.",
    lore: "Thánh khiên che chở người công bình.",
    branch: "paladin", tier: 3, maxRank: 2, cost: 3, requires: ["pal_divine", "pal_oath"],
    x: 83, y: 67, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.03, defPct: 0.03, shieldPct: 0.02 }),
  },
  {
    id: "pal_fortress", name: "Pháo Đài Thánh",
    description: "Mỗi cấp: +3% Máu, +4% Giáp, +6% tỷ lệ phản đòn (+3% ST phản đòn).",
    lore: "Pháo đài không thể thất thủ khi người bảo vệ còn sống.",
    branch: "paladin", tier: 4, maxRank: 2, cost: 4, requires: ["pal_sentinel"],
    x: 90, y: 29, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.03, defPct: 0.04, tankRetaliatePct: 6, retaliateDmgPct: 0.03 }),
  },
  {
    id: "pal_avatar", name: "Hóa Thân Thánh",
    description: "KEYSTONE: +4% Máu, +4% Giáp, hồi 1%/lượt, khiên 4% & hồi 3% Máu khi hạ địch.",
    lore: "Người không còn là con người — người là ánh sáng thiêng liêng.",
    branch: "paladin", tier: 4, maxRank: 1, cost: 5, requires: ["pal_sacred"],
    x: 90, y: 67, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.04, defPct: 0.04, regenPct: 0.01, onKillHealPct: 0.03, shieldPct: 0.04 }),
  },
  {
    id: "pal_legend", name: "Thánh Bất Tử",
    description: "CAPSTONE: +4% Máu, +5% Giáp, +11% tỷ lệ phản (+7% ST phản), hồi 2%/lượt, khiên 5% & hồi 3% khi hạ địch.",
    lore: "Không còn cái chết — chỉ còn ánh sáng vĩnh cửu.",
    branch: "paladin", tier: 5, maxRank: 1, cost: 8, requires: ["pal_fortress", "pal_avatar"],
    x: 96, y: 50, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.04, defPct: 0.05, tankRetaliatePct: 11, retaliateDmgPct: 0.07, regenPct: 0.02, shieldPct: 0.05, onKillHealPct: 0.03 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // ELEMENTALIST — Pháp Sư Nguyên Tố (64 điểm)
  // Bản sắc: Công phép (+125%), Máu (+45%), Giáp (+20%), ST theo lượt (+145%), Bỏng/Độc/Chảy máu (+70%)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "ele_spark", name: "Tia Sáng",
    description: "Mỗi cấp: +6% Công phép & +2% Máu.",
    lore: "Từ tia sáng nhỏ bé — bão lửa được sinh ra.",
    branch: "elementalist", tier: 1, maxRank: 4, cost: 1, requires: ["nexus"],
    x: 37, y: 37, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.06, hpPct: 0.02 }),
  },
  {
    id: "ele_ember", name: "Tàn Lửa",
    description: "Mỗi cấp: Bỏng +6%, tổng ST theo lượt +6% & +2% Máu.",
    lore: "Tàn lửa nhỏ thiêu rụi cả cánh rừng.",
    branch: "elementalist", tier: 1, maxRank: 3, cost: 1, requires: ["nexus"],
    x: 28, y: 44, size: "small", tag: "passive",
    applyPassive: P({ burnBonus: 0.06, dotDmgBonus: 0.06, hpPct: 0.02 }),
  },
  {
    id: "ele_toxin", name: "Độc Tố",
    description: "Mỗi cấp: Độc & Chảy máu +6%, tổng ST theo lượt +6%.",
    lore: "Chất độc không ồn ào — nó chỉ làm việc của mình.",
    branch: "elementalist", tier: 1, maxRank: 3, cost: 1, requires: ["nexus"],
    x: 32, y: 29, size: "small", tag: "passive",
    applyPassive: P({ poisonBonus: 0.06, bleedBonus: 0.06, dotDmgBonus: 0.06 }),
  },
  {
    id: "ele_amplify", name: "Khuếch Đại",
    description: "Mỗi cấp: +7% Công phép, +5% ST Chí mạng & +4% Máu.",
    lore: "Mọi phép thuật đều có thể mạnh hơn — nếu biết cách.",
    branch: "elementalist", tier: 2, maxRank: 3, cost: 2, requires: ["ele_spark"],
    x: 23, y: 26, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.07, critDmgBonus: 5, hpPct: 0.04 }),
  },
  {
    id: "ele_wildfire", name: "Ngọn Lửa Hoang",
    description: "Mỗi cấp: +4% Công phép, Bỏng +8% & tổng ST theo lượt +6%.",
    lore: "Lửa không có quy tắc — đó là sức mạnh của nó.",
    branch: "elementalist", tier: 2, maxRank: 3, cost: 2, requires: ["ele_ember", "ele_toxin"],
    x: 15, y: 39, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.04, burnBonus: 0.08, dotDmgBonus: 0.06 }),
  },
  {
    id: "ele_venomous", name: "Nọc Cực Độc",
    description: "Mỗi cấp: Độc & Chảy máu +8%, tổng ST theo lượt +6% & +3% Giáp.",
    lore: "Độc tố ngấm vào máu — không có thuốc giải.",
    branch: "elementalist", tier: 2, maxRank: 3, cost: 2, requires: ["ele_toxin"],
    x: 15, y: 25, size: "small", tag: "passive",
    applyPassive: P({ poisonBonus: 0.08, bleedBonus: 0.08, dotDmgBonus: 0.06, defPct: 0.03 }),
  },
  {
    id: "ele_archmage", name: "Đại Pháp Sư",
    description: "Mỗi cấp: +7% Công phép, +4% chuỗi chí mạng & +5% ST Chí mạng.",
    lore: "Kiến thức là vô hạn — sức mạnh cũng vậy.",
    branch: "elementalist", tier: 3, maxRank: 3, cost: 3, requires: ["ele_amplify", "ele_wildfire"],
    x: 13, y: 15, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.07, critChainBonus: 4, critDmgBonus: 5 }),
  },
  {
    id: "ele_plague", name: "Bệnh Dịch Nguyên Tố",
    description: "Mỗi cấp: tổng ST theo lượt +10%, Bỏng/Độc/Chảy máu +8% & +4% Máu.",
    lore: "Khi lửa, độc và máu cùng tấn công — không ai thoát.",
    branch: "elementalist", tier: 3, maxRank: 2, cost: 3, requires: ["ele_wildfire", "ele_venomous"],
    x: 6, y: 22, size: "medium", tag: "notable",
    applyPassive: P({ dotDmgBonus: 0.10, poisonBonus: 0.08, bleedBonus: 0.08, burnBonus: 0.08, hpPct: 0.04 }),
  },
  {
    id: "ele_cataclysm", name: "Đại Thảm Họa",
    description: "Mỗi cấp: +8% Công phép, +10% ST theo lượt, +5% ST CM, +4% chuỗi CM & +6 Năng lượng.",
    lore: "Thiên địa vô tình — pháp thuật cũng vậy.",
    branch: "elementalist", tier: 4, maxRank: 2, cost: 4, requires: ["ele_archmage"],
    x: 8, y: 10, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.08, dotDmgBonus: 0.10, critDmgBonus: 5, critChainBonus: 4, startEnergyBonus: 6 }),
  },
  {
    id: "ele_primordial", name: "Nguyên Thủy",
    description: "KEYSTONE: +12% Công phép, +6% Máu, +6% Giáp, +15% ST theo lượt & Bỏng/Độc/Chảy máu +12%.",
    lore: "Quay về nguồn gốc — nơi mọi nguyên tố đều là một.",
    branch: "elementalist", tier: 4, maxRank: 1, cost: 5, requires: ["ele_plague"],
    x: 2, y: 16, size: "large", tag: "keystone",
    applyPassive: (_) => ({ magPct: 0.12, hpPct: 0.06, defPct: 0.06, dotDmgBonus: 0.15, burnBonus: 0.12, poisonBonus: 0.12, bleedBonus: 0.12 }),
  },
  {
    id: "ele_legend", name: "Thần Nguyên Tố",
    description: "CAPSTONE: +19% Công phép, +5% Máu, +5% Giáp, +18% ST theo lượt, +5% ST CM, +10% chuỗi CM & +23 Năng lượng.",
    lore: "Người không còn nói chuyện với nguyên tố — người LÀ nguyên tố.",
    branch: "elementalist", tier: 5, maxRank: 1, cost: 8, requires: ["ele_cataclysm", "ele_primordial"],
    x: 2, y: 6, size: "large", tag: "keystone",
    applyPassive: (_) => ({ magPct: 0.19, hpPct: 0.05, defPct: 0.05, dotDmgBonus: 0.18, critDmgBonus: 5, critChainBonus: 10, startEnergyBonus: 23 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // CHRONOMANCER — Thời Gian Sư (64 điểm)
  // Bản sắc: Năng lượng (+75), Giảm hồi chiêu (-3), Ma Kiếm (+45%), Công phép (+95%), Máu (+45%), Giáp (+18%)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "chr_haste", name: "Tốc Hành",
    description: "Mỗi cấp: +5 Năng lượng đầu trận & +3% Máu.",
    lore: "Ai hành động trước — người đó nắm thắng lợi.",
    branch: "chronomancer", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 63, y: 37, size: "small", tag: "passive",
    applyPassive: P({ startEnergyBonus: 5, hpPct: 0.03 }),
  },
  {
    id: "chr_flow", name: "Dòng Thời Gian",
    description: "Mỗi cấp: +4% Công phép & +2% Ma Kiếm (cộng Phép thành Công).",
    lore: "Thời gian không phải kẻ thù — nếu biết cách điều khiển.",
    branch: "chronomancer", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 69, y: 29, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.04, spellbladeBonus: 0.02 }),
  },
  {
    id: "chr_surge", name: "Dòng Chảy Mãnh",
    description: "Mỗi cấp: +4 Năng lượng đầu trận, +4% chuỗi chí mạng & +4% Công phép.",
    lore: "Thời gian không chờ đợi — hãy đuổi kịp nó.",
    branch: "chronomancer", tier: 2, maxRank: 3, cost: 2, requires: ["chr_haste", "chr_flow"],
    x: 72, y: 22, size: "small", tag: "passive",
    applyPassive: P({ startEnergyBonus: 4, critChainBonus: 4, magPct: 0.04 }),
  },
  {
    id: "chr_rewind", name: "Tua Ngược",
    description: "Giảm hồi chiêu mọi kỹ năng 1 lượt (tối thiểu 1), +8% Công phép, +8% Máu, +6% Giáp & +8 Năng lượng.",
    lore: "Đồng hồ quay ngược — ý chí thời gian không bao giờ.",
    branch: "chronomancer", tier: 2, maxRank: 1, cost: 6, requires: ["chr_flow"],
    x: 79, y: 19, size: "small", tag: "notable",
    applyPassive: (_) => ({ ultimateCdReduce: 1, magPct: 0.08, hpPct: 0.08, defPct: 0.06, startEnergyBonus: 8 }),
  },
  {
    id: "chr_overdrive", name: "Quá Tải",
    description: "Mỗi cấp: +6% đòn đầu tiên, +4% chuỗi chí mạng & +3% Ma Kiếm.",
    lore: "Vượt quá giới hạn thời gian — đó là sức mạnh thực sự.",
    branch: "chronomancer", tier: 2, maxRank: 3, cost: 2, requires: ["chr_haste"],
    x: 60, y: 19, size: "small", tag: "passive",
    applyPassive: P({ firstHitBonus: 0.06, critChainBonus: 4, spellbladeBonus: 0.03 }),
  },
  {
    id: "chr_temporal", name: "Thao Túng Thời Gian",
    description: "Mỗi cấp: +4 Năng lượng đầu trận, +4% Công phép, +3% chuỗi CM & +3% Ma Kiếm.",
    lore: "Người chủ thời gian không cần chờ đợi bất cứ điều gì.",
    branch: "chronomancer", tier: 3, maxRank: 3, cost: 3, requires: ["chr_surge", "chr_overdrive"],
    x: 74, y: 11, size: "medium", tag: "notable",
    applyPassive: P({ startEnergyBonus: 4, magPct: 0.04, critChainBonus: 3, spellbladeBonus: 0.03 }),
  },
  {
    id: "chr_eternity", name: "Vĩnh Cửu",
    description: "Mỗi cấp: +7% Công phép, +6% Máu, +3% Giáp & +6% sát thương đòn đầu tiên.",
    lore: "Người làm chủ thời gian — người ấy làm chủ tất cả.",
    branch: "chronomancer", tier: 3, maxRank: 2, cost: 3, requires: ["chr_rewind", "chr_surge"],
    x: 85, y: 16, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.07, hpPct: 0.06, defPct: 0.03, firstHitBonus: 0.06 }),
  },
  {
    id: "chr_accelerate", name: "Tăng Tốc",
    description: "Mỗi cấp: +5 Năng lượng đầu trận, +8% đòn đầu tiên, +4% chuỗi CM & +3% Ma Kiếm.",
    lore: "Tốc độ là vũ khí tối thượng của người thông minh.",
    branch: "chronomancer", tier: 4, maxRank: 2, cost: 4, requires: ["chr_temporal"],
    x: 80, y: 7, size: "medium", tag: "notable",
    applyPassive: P({ startEnergyBonus: 5, firstHitBonus: 0.08, critChainBonus: 4, spellbladeBonus: 0.03 }),
  },
  {
    id: "chr_timestop", name: "Dừng Thời Gian",
    description: "KEYSTONE: Giảm thêm 1 lượt hồi chiêu, +12% Công phép, +5% Máu, +8 Năng lượng & +6% chuỗi CM.",
    lore: "Thế giới đứng lại — chỉ người này tiếp tục tiến về phía trước.",
    branch: "chronomancer", tier: 4, maxRank: 1, cost: 5, requires: ["chr_eternity"],
    x: 91, y: 11, size: "large", tag: "keystone",
    applyPassive: (_) => ({ ultimateCdReduce: 1, magPct: 0.12, hpPct: 0.05, startEnergyBonus: 8, critChainBonus: 6 }),
  },
  {
    id: "chr_legend", name: "Bậc Thầy Thời Gian",
    description: "CAPSTONE: Giảm thêm 1 lượt hồi chiêu, +17% Công phép, +5% Máu, +6% Giáp, +11% Ma Kiếm, +8% chuỗi CM & +9% đòn đầu.",
    lore: "Không còn thời gian — chỉ còn ý chí.",
    branch: "chronomancer", tier: 5, maxRank: 1, cost: 8, requires: ["chr_accelerate", "chr_timestop"],
    x: 96, y: 5, size: "large", tag: "keystone",
    applyPassive: (_) => ({ ultimateCdReduce: 1, magPct: 0.17, hpPct: 0.05, defPct: 0.06, spellbladeBonus: 0.11, critChainBonus: 8, firstHitBonus: 0.09 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // PHANTOM — Bóng Ma (64 điểm)
  // Bản sắc: Né tránh (+48% dưới trần 70%), ST Chí mạng (+75% dưới trần 260%), Xử quyết (+95%), Công (+65%), Máu (+45%)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "phn_shadow", name: "Bước Trong Bóng Tối",
    description: "Mỗi cấp: +2% Né tránh & +3% Máu.",
    lore: "Người không thể thấy — người không thể đánh.",
    branch: "phantom", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 36, y: 43, size: "small", tag: "passive",
    applyPassive: P({ evaBonus: 2, hpPct: 0.03 }),
  },
  {
    id: "phn_pierce", name: "Xuyên Thấu",
    description: "Mỗi cấp: +4% Công vật lý & +3% ST Chí mạng.",
    lore: "Đòn đúng chỗ còn mạnh hơn trăm đòn mù quáng.",
    branch: "phantom", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 36, y: 57, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.04, critDmgBonus: 3 }),
  },
  {
    id: "phn_vanish", name: "Biến Mất",
    description: "Mỗi cấp: +4% Né tránh & +8% sát thương đòn đầu tiên.",
    lore: "Kẻ thù không thể tránh điều họ không thể thấy.",
    branch: "phantom", tier: 2, maxRank: 3, cost: 2, requires: ["phn_shadow"],
    x: 27, y: 37, size: "small", tag: "passive",
    applyPassive: P({ evaBonus: 4, firstHitBonus: 0.08 }),
  },
  {
    id: "phn_lethal", name: "Đòn Chí Mạng",
    description: "Mỗi cấp: +3% Công, +5% ST Chí mạng & +8% xử quyết.",
    lore: "Một đòn — một kẻ địch.",
    branch: "phantom", tier: 2, maxRank: 3, cost: 2, requires: ["phn_pierce"],
    x: 27, y: 62, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.03, critDmgBonus: 5, executeDmgBonus: 0.08 }),
  },
  {
    id: "phn_drain", name: "Hút Hồn",
    description: "Mỗi cấp: +3% Hút máu, +3% ST Chí mạng & +4% Máu.",
    lore: "Sức sống của địch — thức ăn của bóng tối.",
    branch: "phantom", tier: 2, maxRank: 3, cost: 2, requires: ["phn_shadow", "phn_pierce"],
    x: 27, y: 50, size: "small", tag: "passive",
    applyPassive: P({ lifeStealBonus: 3, critDmgBonus: 3, hpPct: 0.04 }),
  },
  {
    id: "phn_nightmare", name: "Ác Mộng",
    description: "Mỗi cấp: +3% Công, +8% xử quyết, +3% Né tránh & +3% Hút máu.",
    lore: "Bóng tối không giết chết — nó làm địch tự tiêu diệt mình.",
    branch: "phantom", tier: 3, maxRank: 3, cost: 3, requires: ["phn_vanish", "phn_drain"],
    x: 17, y: 32, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.03, executeDmgBonus: 0.08, evaBonus: 3, lifeStealBonus: 3 }),
  },
  {
    id: "phn_reaper", name: "Tử Thần",
    description: "Mỗi cấp: +4% Máu, +9% xử quyết, +5% ST CM & hồi 4% Máu khi hạ địch.",
    lore: "Tử thần không nghỉ ngơi — hắn chỉ chuyển sang mục tiêu tiếp theo.",
    branch: "phantom", tier: 3, maxRank: 2, cost: 3, requires: ["phn_lethal", "phn_drain"],
    x: 17, y: 62, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.04, executeDmgBonus: 0.09, critDmgBonus: 5, onKillHealPct: 0.04 }),
  },
  {
    id: "phn_wraith", name: "Bóng Oan",
    description: "Mỗi cấp: +4% Công, +4% Né tránh, +3% Hút máu & +8% chuỗi chí mạng.",
    lore: "Giữa ranh giới sống và chết — bóng oan lang thang.",
    branch: "phantom", tier: 4, maxRank: 2, cost: 4, requires: ["phn_nightmare"],
    x: 9, y: 29, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.04, evaBonus: 4, lifeStealBonus: 3, critChainBonus: 8 }),
  },
  {
    id: "phn_void", name: "Hư Không Tuyệt Đối",
    description: "KEYSTONE: +4% Né tránh, +11% ST CM, +14% xử quyết, +16% đòn đầu, +5% Máu & hồi 4% Máu khi hạ địch.",
    lore: "Từ hư không mà đến — vào hư không mà về.",
    branch: "phantom", tier: 4, maxRank: 1, cost: 5, requires: ["phn_reaper"],
    x: 6, y: 55, size: "large", tag: "keystone",
    applyPassive: (_) => ({ evaBonus: 4, critDmgBonus: 11, executeDmgBonus: 0.14, firstHitBonus: 0.16, hpPct: 0.05, onKillHealPct: 0.04 }),
  },
  {
    id: "phn_legend", name: "Bóng Đêm Vĩnh Hằng",
    description: "CAPSTONE: +19% Công, +5% Máu, +5% Né, +15% ST CM, +15% xử quyết, +19% chuỗi CM & hồi 4% khi hạ địch.",
    lore: "Bóng tối không bao giờ kết thúc — nó chỉ thay hình dạng.",
    branch: "phantom", tier: 5, maxRank: 1, cost: 8, requires: ["phn_wraith", "phn_void"],
    x: 2, y: 44, size: "large", tag: "keystone",
    applyPassive: (_) => ({ atkPct: 0.19, hpPct: 0.05, evaBonus: 5, critDmgBonus: 15, executeDmgBonus: 0.15, critChainBonus: 19, onKillHealPct: 0.04 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // DRUID — Thủ Mộc (64 điểm)
  // Bản sắc: Máu tối đa (+76%), Hồi máu mỗi lượt (+12%), Khiên (+18%), Giáp (+38%), Hồi khi hạ (+18%)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "dru_roots", name: "Rễ Sâu",
    description: "+3% Máu tối đa mỗi cấp.",
    lore: "Rễ sâu không sợ bão.",
    branch: "druid", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 62, y: 63, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.03 }),
  },
  {
    id: "dru_bloom", name: "Nở Hoa",
    description: "Mỗi cấp: +1% Máu tối đa & hồi 1% Máu mỗi lượt.",
    lore: "Hoa nở từ đất — sức sống nở từ ý chí.",
    branch: "druid", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 68, y: 70, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.01, regenPct: 0.01 }),
  },
  {
    id: "dru_grove", name: "Rừng Thánh",
    description: "Mỗi cấp: +3% Máu & hồi 1% Máu mỗi lượt.",
    lore: "Trong rừng thánh — không có cái chết, chỉ có vòng hồi sinh.",
    branch: "druid", tier: 2, maxRank: 3, cost: 2, requires: ["dru_roots", "dru_bloom"],
    x: 71, y: 77, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.03, regenPct: 0.01 }),
  },
  {
    id: "dru_vitality", name: "Sức Sống",
    description: "Mỗi cấp: +4% Máu & hồi 2% Máu khi hạ địch.",
    lore: "Mỗi kẻ ngã xuống — đội ta đứng vững hơn.",
    branch: "druid", tier: 2, maxRank: 3, cost: 2, requires: ["dru_roots"],
    x: 79, y: 64, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.04, onKillHealPct: 0.02 }),
  },
  {
    id: "dru_bark", name: "Vỏ Cây Thiêng",
    description: "Mỗi cấp: +4% Giáp & khiên đầu trận 2% Máu tối đa.",
    lore: "Vỏ cây ngàn năm — không lưỡi gươm nào xuyên qua.",
    branch: "druid", tier: 2, maxRank: 3, cost: 2, requires: ["dru_bloom"],
    x: 79, y: 82, size: "small", tag: "passive",
    applyPassive: P({ defPct: 0.04, shieldPct: 0.02 }),
  },
  {
    id: "dru_overgrowth", name: "Sinh Trưởng Vô Hạn",
    description: "Mỗi cấp: +4% Máu, hồi 1%/lượt & hồi 2% Máu khi hạ địch.",
    lore: "Thiên nhiên không dừng lại — bao giờ cũng sinh trưởng.",
    branch: "druid", tier: 3, maxRank: 3, cost: 3, requires: ["dru_grove", "dru_vitality"],
    x: 85, y: 75, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.04, regenPct: 0.01, onKillHealPct: 0.02 }),
  },
  {
    id: "dru_sanctuary", name: "Vùng Đất Thánh",
    description: "Mỗi cấp: +3% Máu, +5% Giáp & khiên đầu trận 2% Máu.",
    lore: "Vùng đất thánh — nơi không vũ khí nào chạm đến.",
    branch: "druid", tier: 3, maxRank: 2, cost: 3, requires: ["dru_bark", "dru_grove"],
    x: 90, y: 80, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.03, defPct: 0.05, shieldPct: 0.02 }),
  },
  {
    id: "dru_worldtree", name: "Cây Đời",
    description: "Mỗi cấp: +4% Máu, hồi 1%/lượt, khiên 2% & hồi 1% khi hạ địch.",
    lore: "Cây đời nối trời và đất — sức mạnh chảy qua cành lá.",
    branch: "druid", tier: 4, maxRank: 2, cost: 4, requires: ["dru_overgrowth"],
    x: 96, y: 74, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.04, regenPct: 0.01, shieldPct: 0.02, onKillHealPct: 0.01 }),
  },
  {
    id: "dru_gaia", name: "Gaia Thức Tỉnh",
    description: "KEYSTONE: +5% Máu, +7% Giáp, hồi 1%/lượt, khiên 2% & hồi 2% khi hạ địch.",
    lore: "Gaia thức tỉnh — đất trời làm đồng minh.",
    branch: "druid", tier: 4, maxRank: 1, cost: 5, requires: ["dru_sanctuary"],
    x: 94, y: 87, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.05, defPct: 0.07, regenPct: 0.01, shieldPct: 0.02, onKillHealPct: 0.02 }),
  },
  {
    id: "dru_legend", name: "Sinh Mệnh Bất Diệt",
    description: "CAPSTONE: +6% Máu, +9% Giáp, hồi 1%/lượt, khiên 3% & hồi 3% khi hạ địch.",
    lore: "Không có kết thúc — chỉ có vòng tuần hoàn bất tận.",
    branch: "druid", tier: 5, maxRank: 1, cost: 8, requires: ["dru_worldtree", "dru_gaia"],
    x: 97, y: 80, size: "large", tag: "keystone",
    applyPassive: (_) => ({ hpPct: 0.06, defPct: 0.09, regenPct: 0.01, shieldPct: 0.03, onKillHealPct: 0.03 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // WARLOCK — Thuật Sĩ (64 điểm)
  // Bản sắc: Hút máu (+45%), DoT (+125%), Xử quyết (+50%), Song công Công/Phép (+50%/+70%), Máu (+55%), Giáp (+25%)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "wlk_pact", name: "Khế Ước Tối",
    description: "Mỗi cấp: +2% Hút máu & +3% Máu.",
    lore: "Sức mạnh có giá — nhưng ai sợ cái giá đó?",
    branch: "warlock", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 38, y: 63, size: "small", tag: "passive",
    applyPassive: P({ lifeStealBonus: 2, hpPct: 0.03 }),
  },
  {
    id: "wlk_curse", name: "Nguyền Rủa",
    description: "Mỗi cấp: +6% ST theo lượt & +4% Công phép.",
    lore: "Lời nguyền không cần thời gian — nó đã được gieo mầm.",
    branch: "warlock", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 30, y: 67, size: "small", tag: "passive",
    applyPassive: P({ dotDmgBonus: 0.06, magPct: 0.04 }),
  },
  {
    id: "wlk_leech", name: "Hút Sinh Lực",
    description: "Mỗi cấp: +5% Công vật lý, +3% Hút máu & +4% ST Chí mạng.",
    lore: "Mỗi đòn đánh — sức sống địch chảy vào ta.",
    branch: "warlock", tier: 2, maxRank: 3, cost: 2, requires: ["wlk_pact"],
    x: 25, y: 74, size: "small", tag: "passive",
    applyPassive: P({ atkPct: 0.05, lifeStealBonus: 3, critDmgBonus: 4 }),
  },
  {
    id: "wlk_entropy", name: "Hỗn Mang",
    description: "Mỗi cấp: +4% Công phép, +8% ST theo lượt & Bỏng/Độc/Chảy máu +5%.",
    lore: "Sự hỗn loạn là bản chất của vũ trụ — và ta là chủ nhân nó.",
    branch: "warlock", tier: 2, maxRank: 3, cost: 2, requires: ["wlk_curse", "wlk_pact"],
    x: 19, y: 70, size: "small", tag: "passive",
    applyPassive: P({ magPct: 0.04, dotDmgBonus: 0.08, burnBonus: 0.05, poisonBonus: 0.05, bleedBonus: 0.05 }),
  },
  {
    id: "wlk_soul_drain", name: "Hút Linh Hồn",
    description: "Mỗi cấp: +5% Máu, +3% Hút máu & hồi 2% Máu khi hạ địch.",
    lore: "Linh hồn địch bổ dưỡng hơn bất cứ thứ gì trần thế.",
    branch: "warlock", tier: 2, maxRank: 3, cost: 2, requires: ["wlk_curse"],
    x: 14, y: 79, size: "small", tag: "passive",
    applyPassive: P({ hpPct: 0.05, lifeStealBonus: 3, onKillHealPct: 0.02 }),
  },
  {
    id: "wlk_corruption", name: "Ô Nhiễm",
    description: "Mỗi cấp: +4% Công phép, +9% ST theo lượt & Bỏng/Độc/Chảy máu +6%.",
    lore: "Khi đã bị ô nhiễm — không có gì là thuần khiết nữa.",
    branch: "warlock", tier: 3, maxRank: 3, cost: 3, requires: ["wlk_leech", "wlk_entropy"],
    x: 10, y: 64, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.04, dotDmgBonus: 0.09, burnBonus: 0.06, poisonBonus: 0.06, bleedBonus: 0.06 }),
  },
  {
    id: "wlk_undead", name: "Bất Tử Tà",
    description: "Mỗi cấp: +5% Công, +5% Máu, +6% Giáp, +9% xử quyết & hồi 3% Máu khi hạ địch.",
    lore: "Kẻ tà không bao giờ chết — hắn chỉ hút thêm sinh lực.",
    branch: "warlock", tier: 3, maxRank: 2, cost: 3, requires: ["wlk_soul_drain", "wlk_entropy"],
    x: 5, y: 79, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.05, hpPct: 0.05, defPct: 0.06, executeDmgBonus: 0.09, onKillHealPct: 0.03 }),
  },
  {
    id: "wlk_abyss", name: "Vực Thẳm",
    description: "Mỗi cấp: +6% Công phép, +4% Hút máu, +12% ST theo lượt & +8% ST CM.",
    lore: "Nhìn vào vực thẳm đủ lâu — vực thẳm sẽ nhìn lại bạn.",
    branch: "warlock", tier: 4, maxRank: 2, cost: 4, requires: ["wlk_corruption"],
    x: 4, y: 68, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.06, lifeStealBonus: 4, dotDmgBonus: 0.12, critDmgBonus: 8 }),
  },
  {
    id: "wlk_damnation", name: "Đọa Đày",
    description: "KEYSTONE: +10% Công, +7% Máu, +13% Giáp, +4% Hút máu, +15% xử quyết & hồi 4% khi hạ địch.",
    lore: "Kẻ bị đọa đày mang sức mạnh không thể giải thích.",
    branch: "warlock", tier: 4, maxRank: 1, cost: 5, requires: ["wlk_undead"],
    x: 2, y: 85, size: "large", tag: "keystone",
    applyPassive: (_) => ({ atkPct: 0.10, hpPct: 0.07, defPct: 0.13, lifeStealBonus: 4, executeDmgBonus: 0.15, onKillHealPct: 0.04 }),
  },
  {
    id: "wlk_legend", name: "Chúa Tể Tối Tăm",
    description: "CAPSTONE: +15% Công, +14% Phép, +8% Máu, +5% Hút máu, +20% DoT, +12% Bỏng/Độc/Chảy máu, +17% xử quyết, +12% ST CM & hồi 4% khi hạ địch.",
    lore: "Không còn ánh sáng nào có thể chạm đến hắn — hắn là bóng tối.",
    branch: "warlock", tier: 5, maxRank: 1, cost: 8, requires: ["wlk_abyss", "wlk_damnation"],
    x: 2, y: 62, size: "large", tag: "keystone",
    applyPassive: (_) => ({
      atkPct: 0.15, magPct: 0.14, hpPct: 0.08, lifeStealBonus: 5,
      dotDmgBonus: 0.20, burnBonus: 0.12, poisonBonus: 0.12, bleedBonus: 0.12,
      executeDmgBonus: 0.17, critDmgBonus: 12, onKillHealPct: 0.04,
    }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // COMMANDER — Chỉ Huy (64 điểm)
  // Bản sắc: Hào quang toàn đội (+52% Công/Phép, +47% Máu), +20% Hiệu lực trang bị, +160% Vàng, +130% EXP
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "cmd_banner", name: "Chiến Cờ",
    description: "Mỗi cấp: +2% Công & +2% Phép toàn đội.",
    lore: "Chiến cờ bay cao — tinh thần chiến đấu không bao giờ tắt.",
    branch: "commander", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 44, y: 36, size: "small", tag: "passive",
    applyPassive: P({ teamAtkPct: 0.02, teamMagPct: 0.02 }),
  },
  {
    id: "cmd_inspire", name: "Truyền Cảm Hứng",
    description: "Mỗi cấp: +2% Máu toàn đội, +6% Vàng & +5% EXP.",
    lore: "Một lời động viên đúng lúc thay đổi cả trận chiến.",
    branch: "commander", tier: 1, maxRank: 5, cost: 1, requires: ["nexus"],
    x: 56, y: 33, size: "small", tag: "passive",
    applyPassive: P({ teamHpPct: 0.02, goldBonusPct: 0.06, xpBonusPct: 0.05 }),
  },
  {
    id: "cmd_tactics", name: "Chiến Thuật",
    description: "Mỗi cấp: +3% Công & Phép toàn đội, +8% Vàng.",
    lore: "Chiến thuật đúng đắn đánh bại mọi sức mạnh thô bạo.",
    branch: "commander", tier: 2, maxRank: 3, cost: 2, requires: ["cmd_banner"],
    x: 38, y: 25, size: "small", tag: "passive",
    applyPassive: P({ teamAtkPct: 0.03, teamMagPct: 0.03, goldBonusPct: 0.08 }),
  },
  {
    id: "cmd_morale", name: "Tinh Thần Cao",
    description: "Mỗi cấp: +3% Máu toàn đội & +5 Năng lượng đầu trận.",
    lore: "Tinh thần cao làm mọi thứ có thể.",
    branch: "commander", tier: 2, maxRank: 3, cost: 2, requires: ["cmd_inspire", "cmd_banner"],
    x: 50, y: 24, size: "small", tag: "passive",
    applyPassive: P({ teamHpPct: 0.03, startEnergyBonus: 5 }),
  },
  {
    id: "cmd_spoils", name: "Chiến Lợi Phẩm",
    description: "Mỗi cấp: +10% Vàng, +8% EXP & +2% hiệu lực trang bị.",
    lore: "Kẻ chiến thắng lấy tất cả — và nhiều hơn nữa.",
    branch: "commander", tier: 2, maxRank: 3, cost: 2, requires: ["cmd_inspire"],
    x: 62, y: 25, size: "small", tag: "passive",
    applyPassive: P({ goldBonusPct: 0.10, xpBonusPct: 0.08, itemSynergyBonus: 0.02 }),
  },
  {
    id: "cmd_formation", name: "Đội Hình Vững Chắc",
    description: "Mỗi cấp: +3% Công/Phép/Máu toàn đội & +4 Năng lượng đầu trận.",
    lore: "Đội hình vững chắc là vũ khí chiến lược mạnh nhất.",
    branch: "commander", tier: 3, maxRank: 3, cost: 3, requires: ["cmd_tactics", "cmd_morale"],
    x: 37, y: 14, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.03, teamMagPct: 0.03, teamHpPct: 0.03, startEnergyBonus: 4 }),
  },
  {
    id: "cmd_veteran", name: "Chiến Binh Kỳ Cựu",
    description: "Mỗi cấp: +3% Công/Phép toàn đội, +3% hiệu lực trang bị, +12% Vàng & +12% EXP.",
    lore: "Kinh nghiệm là giáo viên tốt nhất — và đắt nhất.",
    branch: "commander", tier: 3, maxRank: 2, cost: 3, requires: ["cmd_spoils", "cmd_morale"],
    x: 63, y: 14, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.03, teamMagPct: 0.03, itemSynergyBonus: 0.03, goldBonusPct: 0.12, xpBonusPct: 0.12 }),
  },
  {
    id: "cmd_overlord", name: "Bá Chủ Chiến Trường",
    description: "Mỗi cấp: +4% Công/Phép/Máu toàn đội, +5 Năng lượng & +10% Vàng/EXP.",
    lore: "Không ai chiến thắng một mình — nhưng người Chỉ Huy quyết định tất cả.",
    branch: "commander", tier: 4, maxRank: 2, cost: 4, requires: ["cmd_formation"],
    x: 37, y: 6, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.04, teamMagPct: 0.04, teamHpPct: 0.04, startEnergyBonus: 5, goldBonusPct: 0.10, xpBonusPct: 0.10 }),
  },
  {
    id: "cmd_empire", name: "Đế Chế",
    description: "KEYSTONE: +4% Công/Phép, +5% Máu toàn đội, +4% hiệu lực trang bị & +14% Vàng/EXP.",
    lore: "Đế chế không được xây từ sức mạnh — mà từ trí tuệ và sự đoàn kết.",
    branch: "commander", tier: 4, maxRank: 1, cost: 5, requires: ["cmd_veteran"],
    x: 64, y: 6, size: "large", tag: "keystone",
    applyPassive: (_) => ({ teamAtkPct: 0.04, teamMagPct: 0.04, teamHpPct: 0.05, itemSynergyBonus: 0.04, goldBonusPct: 0.14, xpBonusPct: 0.14 }),
  },
  {
    id: "cmd_legend", name: "Huyền Thoại Đế Vương",
    description: "CAPSTONE: +6% Công/Phép/Máu toàn đội, +8 Năng lượng, +4% trang bị, +18% Vàng & +23% EXP.",
    lore: "Tên hắn khắc lên lịch sử — không phải bằng máu, mà bằng chiến thắng.",
    branch: "commander", tier: 5, maxRank: 1, cost: 8, requires: ["cmd_overlord", "cmd_empire"],
    x: 50, y: 4, size: "large", tag: "keystone",
    applyPassive: (_) => ({ teamAtkPct: 0.06, teamMagPct: 0.06, teamHpPct: 0.06, startEnergyBonus: 8, itemSynergyBonus: 0.04, goldBonusPct: 0.18, xpBonusPct: 0.23 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // HYBRID NODES — 12 nút giao thoa (8 điểm mỗi nút: 2 cấp × 4 điểm)
  // ════════════════════════════════════════════════════════════════════════

  // Berserker × Paladin
  {
    id: "hyb_ber_pal", name: "Thần Chiến Thánh",
    description: "Mỗi cấp: +4% Công, +5% Máu, +5% Giáp, +6% tỷ lệ phản (+4% ST phản) & hồi 2% khi hạ địch.",
    lore: "Điên cuồng và thánh thiện — hai thái cực tạo nên siêu nhân.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ber_war_cry", "pal_faith"],
    x: 85, y: 82, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.04, hpPct: 0.05, defPct: 0.05, tankRetaliatePct: 6, retaliateDmgPct: 0.04, onKillHealPct: 0.02 }),
  },

  // Elementalist × Chronomancer
  {
    id: "hyb_ele_chr", name: "Phong Bão Thời Gian",
    description: "Mỗi cấp: +5% Phép, +10 Năng lượng đầu trận, +8% ST theo lượt, +4% chuỗi CM & +3% Ma Kiếm.",
    lore: "Khi pháp thuật gặp thời gian — bão tố là kết quả duy nhất.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ele_amplify", "chr_haste"],
    x: 58, y: 27, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.05, startEnergyBonus: 10, dotDmgBonus: 0.08, critChainBonus: 4, spellbladeBonus: 0.03 }),
  },

  // Phantom × Warlock
  {
    id: "hyb_phn_wlk", name: "Bóng Tối Ô Nhiễm",
    description: "Mỗi cấp: +3% Né, +3% Hút máu, +8% ST theo lượt, +8% xử quyết & +6% ST Chí mạng.",
    lore: "Bóng tối thấm vào độc tố — kẻ thù không còn chỗ trốn.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["phn_shadow", "wlk_pact"],
    x: 19, y: 56, size: "medium", tag: "notable",
    applyPassive: P({ evaBonus: 3, lifeStealBonus: 3, dotDmgBonus: 0.08, executeDmgBonus: 0.08, critDmgBonus: 6 }),
  },

  // Druid × Paladin
  {
    id: "hyb_dru_pal", name: "Thánh Rừng",
    description: "Mỗi cấp: +6% Máu, +6% Giáp, hồi 1%/lượt, khiên 3% & hồi 2% Máu khi hạ địch.",
    lore: "Thiên nhiên và thánh thần — cùng bảo vệ điều tốt đẹp.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["dru_roots", "pal_iron"],
    x: 84, y: 60, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.06, defPct: 0.06, regenPct: 0.01, shieldPct: 0.03, onKillHealPct: 0.02 }),
  },

  // Berserker × Warlock
  {
    id: "hyb_ber_wlk", name: "Điên Tối",
    description: "Mỗi cấp: +6% Công, +3% Hút máu, +8% xử quyết, +6% ST theo lượt & hồi 2% khi hạ địch.",
    lore: "Điên cuồng và tăm tối là hai mặt của cùng một con dao.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ber_frenzy", "wlk_curse"],
    x: 22, y: 83, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.06, lifeStealBonus: 3, executeDmgBonus: 0.08, dotDmgBonus: 0.06, onKillHealPct: 0.02 }),
  },

  // Commander × Chronomancer
  {
    id: "hyb_cmd_chr", name: "Chớp Nhoáng Chỉ Huy",
    description: "Mỗi cấp: +4% Công/Phép toàn đội, +10 Năng lượng đầu trận & +12% Vàng/EXP.",
    lore: "Chỉ huy nhanh nhẹn biến kế hoạch thành hành động trong tích tắc.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["cmd_banner", "chr_flow"],
    x: 68, y: 24, size: "medium", tag: "notable",
    applyPassive: P({ teamAtkPct: 0.04, teamMagPct: 0.04, startEnergyBonus: 10, goldBonusPct: 0.12, xpBonusPct: 0.12 }),
  },

  // Elementalist × Phantom
  {
    id: "hyb_ele_phn", name: "Bóng Nguyên Tố",
    description: "Mỗi cấp: +6% Phép, +3% Né, +8% ST theo lượt, +7% ST Chí mạng & +4% chuỗi CM.",
    lore: "Nguyên tố ẩn trong bóng tối — không thấy, không tránh được.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ele_spark", "phn_pierce"],
    x: 23, y: 44, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.06, evaBonus: 3, dotDmgBonus: 0.08, critDmgBonus: 7, critChainBonus: 4 }),
  },

  // Commander × Berserker
  {
    id: "hyb_cmd_ber", name: "Đại Chiến Thần",
    description: "Mỗi cấp: +6% Công, +4% Công/Máu toàn đội, +2% Công/đồng đội ngã & +10% Vàng.",
    lore: "Kẻ chỉ huy không đứng sau — hắn xông lên đầu tiên.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["cmd_banner", "ber_rage"],
    x: 50, y: 63, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.06, teamAtkPct: 0.04, teamHpPct: 0.04, allyDeathAtkBonus: 2, goldBonusPct: 0.10 }),
  },

  // Druid × Warlock
  {
    id: "hyb_dru_wlk", name: "Chu Kỳ Tử Sinh",
    description: "Mỗi cấp: +6% Máu, +3% Hút máu, hồi 1%/lượt & hồi 3% Máu khi hạ địch.",
    lore: "Cái chết nuôi dưỡng sự sống — vòng tuần hoàn không bao giờ dừng.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["dru_bloom", "wlk_pact"],
    x: 35, y: 77, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.06, lifeStealBonus: 3, regenPct: 0.01, onKillHealPct: 0.03 }),
  },

  // Paladin × Chronomancer
  {
    id: "hyb_pal_chr", name: "Tốc Thần Thánh",
    description: "Mỗi cấp: +5% Máu/Giáp, +10 Năng lượng đầu trận, hồi 1%/lượt, khiên 3% & +3% Ma Kiếm.",
    lore: "Tốc độ của ánh sáng, vững chắc của đức tin — kết hợp hoàn hảo.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["pal_faith", "chr_haste"],
    x: 78, y: 30, size: "medium", tag: "notable",
    applyPassive: P({ hpPct: 0.05, defPct: 0.05, startEnergyBonus: 10, regenPct: 0.01, shieldPct: 0.03, spellbladeBonus: 0.03 }),
  },

  // Elementalist × Warlock
  {
    id: "hyb_ele_wlk", name: "Phép Tà Nguyên Tố",
    description: "Mỗi cấp: +6% Phép, +3% Hút máu, +9% DoT, +6% Bỏng/Độc/Chảy máu & +5% ST Chí mạng.",
    lore: "Pháp thuật và tà thuật — khi kết hợp, mọi thứ bùng cháy.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["ele_toxin", "wlk_curse"],
    x: 13, y: 57, size: "medium", tag: "notable",
    applyPassive: P({ magPct: 0.06, lifeStealBonus: 3, dotDmgBonus: 0.09, burnBonus: 0.06, poisonBonus: 0.06, bleedBonus: 0.06, critDmgBonus: 5 }),
  },

  // Phantom × Berserker
  {
    id: "hyb_phn_ber", name: "Sát Thủ Điên",
    description: "Mỗi cấp: +6% Công, +4% Máu, +3% Né, +2% Hút máu, +8% ST Chí mạng, +9% xử quyết & hồi 2% khi hạ địch.",
    lore: "Tốc độ của bóng đêm, điên cuồng của dã thú — bất khả kháng.",
    branch: "hybrid", tier: 3, maxRank: 2, cost: 4, requires: ["phn_shadow", "ber_rage"],
    x: 44, y: 83, size: "medium", tag: "notable",
    applyPassive: P({ atkPct: 0.06, hpPct: 0.04, evaBonus: 3, lifeStealBonus: 2, critDmgBonus: 8, executeDmgBonus: 0.09, onKillHealPct: 0.02 }),
  },

  // ════════════════════════════════════════════════════════════════════════
  // APEX — Tối Thượng (27 điểm: 6 + 21)
  // ════════════════════════════════════════════════════════════════════════
  {
    id: "apex_ascend", name: "Thăng Thiên",
    description: "+8% Công/Phép/Máu toàn đội, +8% Giáp, +12 Năng lượng, +15% Vàng/EXP, +12% DoT & +4% Hút máu.",
    lore: "Khi mọi con đường hội tụ — siêu nhân được sinh ra.",
    branch: "apex", tier: 4, maxRank: 1, cost: 6,
    requires: ["hyb_ber_pal", "hyb_ele_chr", "hyb_phn_wlk", "hyb_dru_pal"],
    x: 44, y: 58, size: "large", tag: "keystone",
    applyPassive: (_) => ({
      teamAtkPct: 0.08, teamMagPct: 0.08, teamHpPct: 0.08, defPct: 0.08,
      startEnergyBonus: 12, goldBonusPct: 0.15, xpBonusPct: 0.15,
      dotDmgBonus: 0.12, lifeStealBonus: 4,
    }),
  },
  {
    id: "apex_transcend", name: "Siêu Việt",
    description: "Mỗi cấp: +6% Công/Phép/Máu toàn đội, +6% Giáp, +8 Năng lượng, +12% Vàng/EXP, +12% DoT, +3% Hút máu, +8% ST CM & hồi 3% khi hạ địch.",
    lore: "Không còn giới hạn — chỉ còn sức mạnh thuần túy.",
    branch: "apex", tier: 5, maxRank: 3, cost: 7,
    requires: ["apex_ascend", "hyb_ber_wlk", "hyb_cmd_chr", "hyb_ele_phn"],
    x: 56, y: 58, size: "large", tag: "keystone",
    applyPassive: P({
      teamAtkPct: 0.06, teamMagPct: 0.06, teamHpPct: 0.06, defPct: 0.06,
      startEnergyBonus: 8, goldBonusPct: 0.12, xpBonusPct: 0.12,
      dotDmgBonus: 0.12, lifeStealBonus: 3, critDmgBonus: 8, onKillHealPct: 0.03,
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
      if (key === "allyDeathAtkMax") {
        result[key] = Math.max(cur, delta[key] as number) as any
      } else {
        result[key] = cur + (delta[key] as number) as any
      }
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
