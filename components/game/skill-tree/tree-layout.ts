import {
  SKILL_TREE,
  SKILL_TREE_BY_ID,
  BRANCH_COLOR,
  BRANCH_LABEL,
  type SkillTreeNode,
} from "@/lib/game/data/skill-tree"

export type MainBranch =
  | "commander"
  | "chronomancer"
  | "paladin"
  | "druid"
  | "berserker"
  | "warlock"
  | "phantom"
  | "elementalist"

export type BranchTabId = MainBranch | "hybrid_apex"

export const MAIN_BRANCH_CLOCKWISE: MainBranch[] = [
  "commander",
  "chronomancer",
  "paladin",
  "druid",
  "berserker",
  "warlock",
  "phantom",
  "elementalist",
]

export const BRANCH_META: Record<
  MainBranch,
  {
    subtitle: string
    angleDeg: number
  }
> = {
  commander: {
    subtitle: "Tăng cường toàn đội · Vàng & Kinh nghiệm · Năng lượng",
    angleDeg: -90,
  },
  chronomancer: {
    subtitle: "Năng lượng đầu trận · Giảm hồi chiêu",
    angleDeg: -45,
  },
  paladin: {
    subtitle: "Máu & Giáp · Khiên đầu trận · Phản đòn",
    angleDeg: 0,
  },
  druid: {
    subtitle: "Sinh lực · Hồi phục mỗi lượt · Bảo hộ",
    angleDeg: 45,
  },
  berserker: {
    subtitle: "Công vật lý cực hạn · Đòn mở màn · Xử quyết",
    angleDeg: 90,
  },
  warlock: {
    subtitle: "Hút máu · Sát thương theo lượt · Hồi sinh hạ gục",
    angleDeg: 135,
  },
  phantom: {
    subtitle: "Né tránh · Chí mạng · Kết liễu",
    angleDeg: 180,
  },
  elementalist: {
    subtitle: "Sức mạnh phép · Bỏng · Độc & Chảy máu",
    angleDeg: -135,
  },
}

/** UI display color override so Hybrid reads warm antique gold instead of flat gray */
export function getBranchAccent(branch: SkillTreeNode["branch"]): string {
  if (branch === "hybrid") return "#e2b154"
  if (branch === "apex") return "#f8de7e"
  return BRANCH_COLOR[branch]
}

export function getBranchLabel(branch: SkillTreeNode["branch"]): string {
  return BRANCH_LABEL[branch]
}

/** Group a main branch's nodes cleanly into Tiers 1..5 */
export function getBranchTierRows(branch: MainBranch): SkillTreeNode[][] {
  const nodes = SKILL_TREE.filter((n) => n.branch === branch)
  const tiers: SkillTreeNode[][] = [[], [], [], [], []]
  for (const n of nodes) {
    const idx = Math.min(4, Math.max(0, n.tier - 1))
    tiers[idx].push(n)
  }
  return tiers.filter((row) => row.length > 0)
}

/** Hybrid nodes connected to a specific main branch */
export function getBranchRelatedHybrids(branch: MainBranch): SkillTreeNode[] {
  const branchIds = new Set(
    SKILL_TREE.filter((n) => n.branch === branch).map((n) => n.id),
  )
  return SKILL_TREE.filter(
    (n) =>
      n.branch === "hybrid" &&
      n.id !== "nexus" &&
      (n.requires ?? []).some((reqId) => branchIds.has(reqId)),
  )
}

/** Map a node to its natural BranchTabId for instant jump navigation */
export function getNodeTabId(node: SkillTreeNode): BranchTabId {
  if (node.branch === "hybrid" || node.branch === "apex") return "hybrid_apex"
  return node.branch
}

/** Concise 1-line summary of what 1 rank of a node gives for tree cards */
export function getNodeQuickSummary(node: SkillTreeNode): string {
  const p = node.applyPassive(1)
  const parts: string[] = []
  if (p.atkPct) parts.push(`+${Math.round(p.atkPct * 100)}% Công`)
  if (p.magPct) parts.push(`+${Math.round(p.magPct * 100)}% Phép`)
  if (p.defPct) parts.push(`+${Math.round(p.defPct * 100)}% Giáp`)
  if (p.hpPct) parts.push(`+${Math.round(p.hpPct * 100)}% Máu`)
  if (p.teamAtkPct) parts.push(`+${Math.round(p.teamAtkPct * 100)}% Công đội`)
  if (p.teamMagPct) parts.push(`+${Math.round(p.teamMagPct * 100)}% Phép đội`)
  if (p.teamHpPct) parts.push(`+${Math.round(p.teamHpPct * 100)}% Máu đội`)
  if (p.critDmgBonus) parts.push(`+${p.critDmgBonus}% ST Chí mạng`)
  if (p.critChainBonus) parts.push(`+${p.critChainBonus}% Chuỗi chí mạng`)
  if (p.evaBonus) parts.push(`+${p.evaBonus}% Né tránh`)
  if (p.lifeStealBonus) parts.push(`+${p.lifeStealBonus}% Hút máu`)
  if (p.executeDmgBonus) parts.push(`+${Math.round(p.executeDmgBonus * 100)}% Xử quyết`)
  if (p.firstHitBonus) parts.push(`+${Math.round(p.firstHitBonus * 100)}% Đòn đầu`)
  if (p.startEnergyBonus) parts.push(`+${p.startEnergyBonus} Năng lượng đầu trận`)
  if (p.ultimateCdReduce) parts.push(`-${p.ultimateCdReduce} lượt hồi chiêu`)
  if (p.dotDmgBonus) parts.push(`+${Math.round(p.dotDmgBonus * 100)}% ST theo lượt`)
  if (p.burnBonus) parts.push(`+${Math.round(p.burnBonus * 100)}% Bỏng`)
  if (p.poisonBonus) parts.push(`+${Math.round(p.poisonBonus * 100)}% Độc`)
  if (p.bleedBonus) parts.push(`+${Math.round(p.bleedBonus * 100)}% Chảy máu`)
  if (p.regenPct) parts.push(`+${Math.round(p.regenPct * 100)}% Hồi/lượt`)
  if (p.shieldPct) parts.push(`Khiên ${Math.round(p.shieldPct * 100)}%`)
  if (p.onKillHealPct) parts.push(`Hồi ${Math.round(p.onKillHealPct * 100)}% khi hạ`)
  if (p.tankRetaliatePct) {
    const dmgTxt = p.retaliateDmgPct ? ` (${Math.round(p.retaliateDmgPct * 100)}% ST)` : ""
    parts.push(`Phản ${p.tankRetaliatePct}%${dmgTxt}`)
  }
  if (p.spellbladeBonus) parts.push(`+${Math.round(p.spellbladeBonus * 100)}% Ma Kiếm`)
  if (p.allyDeathAtkBonus) parts.push(`+${p.allyDeathAtkBonus}% Công/đồng đội ngã`)
  if (p.itemSynergyBonus) parts.push(`+${Math.round(p.itemSynergyBonus * 100)}% Trang bị`)
  if (p.goldBonusPct) parts.push(`+${Math.round(p.goldBonusPct * 100)}% Vàng`)
  if (p.xpBonusPct) parts.push(`+${Math.round(p.xpBonusPct * 100)}% Kinh nghiệm`)

  if (parts.length === 0) return node.description
  return parts.slice(0, 3).join(" · ")
}

// ── Symmetrical Polar Astrolabe Coordinates (0–100 space, center 50,50) ──────

const TIER_RADIUS: Record<number, number> = {
  1: 17.2,
  2: 25.0,
  3: 33.2,
  4: 40.5,
  5: 46.5,
}

const HYBRID_POLAR: Record<string, { angleDeg: number; radius: number }> = {
  hyb_ele_chr: { angleDeg: -112.5, radius: 29.0 },
  hyb_cmd_chr: { angleDeg: -67.5, radius: 29.0 },
  hyb_cmd_ber: { angleDeg: -67.5, radius: 37.5 },
  hyb_pal_chr: { angleDeg: -22.5, radius: 29.0 },
  hyb_dru_pal: { angleDeg: 22.5, radius: 29.0 },
  hyb_ber_pal: { angleDeg: 67.5, radius: 29.0 },
  hyb_dru_wlk: { angleDeg: 67.5, radius: 37.5 },
  hyb_ber_wlk: { angleDeg: 112.5, radius: 29.0 },
  hyb_phn_ber: { angleDeg: 112.5, radius: 37.5 },
  hyb_phn_wlk: { angleDeg: 157.5, radius: 29.0 },
  hyb_ele_phn: { angleDeg: -157.5, radius: 29.0 },
  hyb_ele_wlk: { angleDeg: -157.5, radius: 37.5 },
}

function buildAstrolabeCoords(): Record<string, { x: number; y: number }> {
  const coords: Record<string, { x: number; y: number }> = {
    nexus: { x: 50, y: 50 },
    apex_ascend: { x: 41.4, y: 50 },
    apex_transcend: { x: 58.6, y: 50 },
  }

  for (const branch of MAIN_BRANCH_CLOCKWISE) {
    const baseAngle = BRANCH_META[branch].angleDeg
    const tierRows = getBranchTierRows(branch)
    for (const row of tierRows) {
      const tier = row[0].tier
      const r = TIER_RADIUS[tier] ?? 30
      const count = row.length
      const spread = tier <= 2 ? 10.5 : 7.5
      row.forEach((node, idx) => {
        const offset = count === 1 ? 0 : (idx - (count - 1) / 2) * spread
        const rad = ((baseAngle + offset) * Math.PI) / 180
        coords[node.id] = {
          x: +(50 + r * Math.cos(rad)).toFixed(2),
          y: +(50 + r * Math.sin(rad)).toFixed(2),
        }
      })
    }
  }

  for (const [id, spec] of Object.entries(HYBRID_POLAR)) {
    const rad = (spec.angleDeg * Math.PI) / 180
    coords[id] = {
      x: +(50 + spec.radius * Math.cos(rad)).toFixed(2),
      y: +(50 + spec.radius * Math.sin(rad)).toFixed(2),
    }
  }

  // Fallback for any future node
  for (const n of SKILL_TREE) {
    if (!coords[n.id]) {
      coords[n.id] = { x: n.x, y: n.y }
    }
  }

  return coords
}

export const ASTROLABE_COORDS = buildAstrolabeCoords()

/** Branch anchor positions placed cleanly outside Tier 5 */
export const ASTROLABE_BRANCH_LABELS: {
  branch: MainBranch
  x: number
  y: number
}[] = MAIN_BRANCH_CLOCKWISE.map((branch) => {
  const rad = (BRANCH_META[branch].angleDeg * Math.PI) / 180
  return {
    branch,
    x: +(50 + 51.8 * Math.cos(rad)).toFixed(2),
    y: +(50 + 51.8 * Math.sin(rad)).toFixed(2),
  }
})

export function getPrereqNodes(node: SkillTreeNode): SkillTreeNode[] {
  return (node.requires ?? [])
    .map((id) => SKILL_TREE_BY_ID[id])
    .filter(Boolean)
}

export function getChildNodes(nodeId: string): SkillTreeNode[] {
  return SKILL_TREE.filter((n) => n.requires?.includes(nodeId))
}
