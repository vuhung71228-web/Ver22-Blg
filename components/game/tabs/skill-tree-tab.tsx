"use client"

import { useState, useCallback, useMemo } from "react"
import { useGameSelector, useGameActions } from "@/lib/game/state/store"
import {
  SKILL_TREE,
  SKILL_TREE_BY_ID,
  canLearnNode,
  computeSkillTreePassives,
  type SkillTreeNode,
} from "@/lib/game/data/skill-tree"
import type { SkillTreePassives } from "@/lib/game/types"
import { useSound } from "@/hooks/use-sound"
import { Button } from "@/components/ui/button"
import { RealmBanner } from "@/components/game/realm-banner"
import {
  BranchTreeView,
  BRANCH_ICON,
} from "@/components/game/skill-tree/branch-tree-view"
import { AstrolabeMapView } from "@/components/game/skill-tree/astrolabe-map-view"
import {
  MAIN_BRANCH_CLOCKWISE,
  getBranchAccent,
  getBranchLabel,
  getChildNodes,
  getNodeQuickSummary,
  getNodeTabId,
  getPrereqNodes,
  type BranchTabId,
  type MainBranch,
} from "@/components/game/skill-tree/tree-layout"
import {
  Sparkles,
  Search,
  CheckCircle2,
  Lock,
  ArrowRight,
  Compass,
  GitBranch,
  BarChart3,
  Plus,
  X,
  GitMerge,
  Zap,
} from "lucide-react"
import { cn } from "@/lib/utils"

type ViewMode = "branch" | "map"
type RightTab = "ready" | "passives"

const PASSIVE_FIELD_META: {
  key: keyof SkillTreePassives
  label: string
  fmt: "pct" | "flat" | "pct100"
  color: string
}[] = [
  { key: "atkPct", label: "Công vật lý", fmt: "pct", color: "#e8a87c" },
  { key: "teamAtkPct", label: "Công vật lý toàn đội", fmt: "pct", color: "#e8a87c" },
  { key: "magPct", label: "Công phép", fmt: "pct", color: "#7ab6e8" },
  { key: "teamMagPct", label: "Công phép toàn đội", fmt: "pct", color: "#7ab6e8" },
  { key: "defPct", label: "Giáp", fmt: "pct", color: "#6ec89a" },
  { key: "hpPct", label: "Máu tối đa", fmt: "pct", color: "#6ec89a" },
  { key: "teamHpPct", label: "Máu toàn đội", fmt: "pct", color: "#6ec89a" },
  { key: "critDmgBonus", label: "ST Chí mạng", fmt: "flat", color: "#e2b154" },
  { key: "critChainBonus", label: "Chuỗi chí mạng", fmt: "flat", color: "#e2b154" },
  { key: "lifeStealBonus", label: "Hút máu", fmt: "flat", color: "#e05d4e" },
  { key: "evaBonus", label: "Né tránh", fmt: "flat", color: "#6ec89a" },
  { key: "dotDmgBonus", label: "ST theo lượt", fmt: "pct", color: "#e8a87c" },
  { key: "burnBonus", label: "Sát thương Bỏng", fmt: "pct", color: "#e8a87c" },
  { key: "bleedBonus", label: "Chảy máu", fmt: "pct", color: "#e05d4e" },
  { key: "poisonBonus", label: "Độc tố", fmt: "pct", color: "#6ec89a" },
  { key: "regenPct", label: "Hồi máu mỗi lượt", fmt: "pct", color: "#6ec89a" },
  { key: "shieldPct", label: "Khiên đầu trận", fmt: "pct", color: "#7ab6e8" },
  { key: "executeDmgBonus", label: "Xử quyết", fmt: "pct", color: "#e05d4e" },
  { key: "firstHitBonus", label: "Đòn mở màn", fmt: "pct", color: "#e2b154" },
  { key: "onKillHealPct", label: "Hồi máu khi hạ địch", fmt: "pct", color: "#6ec89a" },
  { key: "startEnergyBonus", label: "Năng lượng đầu trận", fmt: "flat", color: "#7ab6e8" },
  { key: "ultimateCdReduce", label: "Giảm hồi chiêu", fmt: "flat", color: "#7ab6e8" },
  { key: "allyDeathAtkBonus", label: "Công/đồng đội ngã", fmt: "pct100", color: "#e8a87c" },
  { key: "tankRetaliatePct", label: "Tỉ lệ phản đòn", fmt: "pct100", color: "#6ec89a" },
  { key: "retaliateDmgPct", label: "ST phản đòn", fmt: "pct", color: "#6ec89a" },
  { key: "spellbladeBonus", label: "Ma Kiếm", fmt: "pct", color: "#7ab6e8" },
  { key: "itemSynergyBonus", label: "Hiệu lực trang bị", fmt: "pct", color: "#e2b154" },
  { key: "goldBonusPct", label: "Vàng thưởng", fmt: "pct", color: "#e2b154" },
  { key: "xpBonusPct", label: "Kinh nghiệm thưởng", fmt: "pct", color: "#6ec89a" },
]

function formatPassiveValue(
  val: number,
  fmt: "pct" | "flat" | "pct100",
): string {
  if (fmt === "pct") return `+${Math.round(val * 100)}%`
  if (fmt === "pct100") return `+${Math.round(val)}%`
  return `+${Math.round(val)}`
}

function getRankComparisonRows(node: SkillTreeNode, rank: number) {
  const cur = rank > 0 ? node.applyPassive(rank) : {}
  const next = rank < node.maxRank ? node.applyPassive(rank + 1) : null
  const rows: {
    label: string
    currentText: string
    nextText: string | null
    color: string
  }[] = []

  for (const meta of PASSIVE_FIELD_META) {
    const curVal = (cur[meta.key] as number | undefined) ?? 0
    const nextVal = next ? ((next[meta.key] as number | undefined) ?? 0) : 0
    if (curVal === 0 && nextVal === 0) continue
    rows.push({
      label: meta.label,
      currentText: curVal > 0 ? formatPassiveValue(curVal, meta.fmt) : "0",
      nextText: next ? formatPassiveValue(nextVal, meta.fmt) : null,
      color: meta.color,
    })
  }
  return rows
}

// ─── Pinned Inspector Card ────────────────────────────────────────────────────
function PinnedInspector({
  node,
  nodes,
  skillPoints,
  onLearn,
  onJumpNode,
  onClose,
}: {
  node: SkillTreeNode | null
  nodes: Record<string, number>
  skillPoints: number
  onLearn: (nodeId: string) => void
  onJumpNode: (nodeId: string) => void
  onClose: () => void
}) {
  if (!node) {
    return (
      <div className="indie-parchment-panel rounded-xl border border-[#c79a4b]/35 p-3.5 space-y-2 shrink-0">
        <div className="flex items-start gap-2.5">
          <div className="size-9 rounded-lg border border-[#e2b154]/45 bg-[#121523] grid place-items-center shrink-0">
            <Compass className="size-4.5 text-[#e2b154]" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#f8f1e0]">
              Chi Tiết Tinh Tú
            </p>
            <p className="text-[11px] text-[#b9b4aa] leading-snug mt-0.5">
              Chọn bất kỳ tinh tú nào ở khung bên trái để xem thông số từng bậc, lore và điều kiện liên kết.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const rank = nodes[node.id] || 0
  const maxed = rank >= node.maxRank
  const reqOk = canLearnNode(node, nodes)
  const canLearn = reqOk && skillPoints >= node.cost && !maxed
  const accent = getBranchAccent(node.branch)
  const reqNodes = getPrereqNodes(node)
  const childNodes = getChildNodes(node.id)
  const statRows = getRankComparisonRows(node, rank)

  return (
    <div
      className="indie-parchment-panel rounded-xl border overflow-hidden shrink-0"
      style={{ borderColor: accent + "66" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#c79a4b]/22"
        style={{
          background: `linear-gradient(90deg, ${accent}22, transparent 85%)`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="size-2.5 rounded-xs shrink-0"
            style={{ background: accent, boxShadow: `0 0 8px ${accent}88` }}
          />
          <h3 className="font-display text-sm font-bold truncate text-[#f8f1e0]">
            {node.name}
          </h3>
          {node.tier === 5 ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#f8de7e]/55 bg-[#121523]/90 text-[#f8de7e] font-bold uppercase shrink-0">
              Tuyệt Đỉnh
            </span>
          ) : node.tag === "keystone" ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#e2b154]/50 bg-[#121523]/90 text-[#e2b154] font-bold uppercase shrink-0">
              Cốt Lõi
            </span>
          ) : node.tag === "notable" ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#7ab6e8]/50 bg-[#121523]/90 text-[#7ab6e8] font-bold uppercase shrink-0">
              Tinh Tú Lớn
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-[#b9b4aa] hover:text-[#f8f1e0] hover:bg-white/5 cursor-pointer shrink-0"
          aria-label="Bỏ chọn tinh tú"
        >
          <X className="size-3.5" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-2.5">
        <div className="text-frame-prose px-3 py-2">
          <p className="text-xs text-[#ece5d3] leading-relaxed">
            {node.description}
          </p>
        </div>

        {/* Stat Comparison (Current -> Next Rank) */}
        {statRows.length > 0 && (rank > 0 || node.maxRank > 1) && (
          <div className="space-y-1">
            <p className="text-[10px] text-[#9f998d] uppercase tracking-wider font-sans font-semibold">
              {maxed
                ? "Tổng hiệu ứng đang kích hoạt"
                : rank > 0
                ? `Hiệu ứng (Cấp ${rank} → ${rank + 1})`
                : "Hiệu ứng khi khai mở (Cấp 1)"}
            </p>
            <div className="grid grid-cols-1 gap-1">
              {statRows.slice(0, 4).map((r) => (
                <div
                  key={r.label}
                  className="item-stat-plate flex items-center justify-between px-2.5 py-1 text-[11px]"
                >
                  <span className="text-[#cfc7b8]">{r.label}</span>
                  <span className="font-mono font-bold tabular-nums flex items-center gap-1.5">
                    {rank > 0 && (
                      <span style={{ color: r.color }}>{r.currentText}</span>
                    )}
                    {r.nextText && (
                      <>
                        {rank > 0 && (
                          <ArrowRight className="size-2.5 text-[#8f897e]" />
                        )}
                        <span className="text-[#6ec89a]">{r.nextText}</span>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {node.lore && (
          <div className="text-frame-lore px-3 py-2">
            <p className="text-[10.5px] italic text-[#c4bcac] leading-snug">
              &ldquo;{node.lore}&rdquo;
            </p>
          </div>
        )}

        {/* Branch + Rank progress */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#b9b4aa]">
              Nhánh:{" "}
              <span className="font-semibold" style={{ color: accent }}>
                {getBranchLabel(node.branch)}
              </span>{" "}
              · Bậc {node.tier}
            </span>
            <span className="text-[#b9b4aa] tabular-nums">
              Cấp: <span className="text-[#f8f1e0] font-bold">{rank}</span>/
              {node.maxRank}
            </span>
          </div>
          <div className="flex gap-1">
            {Array.from({ length: node.maxRank }).map((_, i) => (
              <div
                key={i}
                className="h-1.5 flex-1 rounded-xs transition-colors"
                style={{
                  background:
                    i < rank
                      ? accent
                      : canLearn && i === rank
                      ? "#6ec89a66"
                      : accent + "24",
                }}
              />
            ))}
          </div>
        </div>

        {/* Clickable Prerequisites */}
        {reqNodes.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] text-[#9f998d] uppercase tracking-wider font-sans font-semibold">
              Tiên quyết
            </p>
            <div className="flex flex-wrap gap-1">
              {reqNodes.map((rn) => {
                const met = (nodes[rn.id] || 0) >= 1
                return (
                  <button
                    key={rn.id}
                    type="button"
                    onClick={() => onJumpNode(rn.id)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer whitespace-nowrap",
                      met
                        ? "border-[#6ec89a]/45 bg-[#12211b] text-[#a6f0c6] hover:border-[#6ec89a]"
                        : "border-[#e05d4e]/45 bg-[#251519] text-[#f2a096] hover:border-[#e05d4e]",
                    )}
                  >
                    {met ? (
                      <CheckCircle2 className="size-2.5 shrink-0" />
                    ) : (
                      <Lock className="size-2.5 shrink-0" />
                    )}
                    <span>{rn.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Clickable Unlocks */}
        {childNodes.length > 0 && (
          <div className="space-y-1">
            <p className="text-[10px] text-[#9f998d] uppercase tracking-wider font-sans font-semibold">
              Mở khóa tiếp
            </p>
            <div className="flex flex-wrap gap-1">
              {childNodes.slice(0, 6).map((cnNode) => {
                const learnedChild = (nodes[cnNode.id] || 0) > 0
                return (
                  <button
                    key={cnNode.id}
                    type="button"
                    onClick={() => onJumpNode(cnNode.id)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer whitespace-nowrap",
                      learnedChild
                        ? "border-[#e2b154]/55 bg-[#221d14] text-[#f8de7e]"
                        : "border-[#c79a4b]/25 bg-[#121523] hover:border-[#e2b154]/60 text-[#d7cfc0]",
                    )}
                  >
                    <ArrowRight className="size-2.5 text-[#e2b154] shrink-0" />
                    <span>{cnNode.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* Learn CTA */}
        {!maxed ? (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#c79a4b]/20">
            <span className="text-[11px] text-[#b9b4aa] tabular-nums">
              Chi phí:{" "}
              <span className="font-mono font-bold text-[#e2b154]">
                {node.cost === 0 ? "Miễn phí" : `${node.cost} điểm`}
              </span>
            </span>
            <Button
              size="sm"
              disabled={!canLearn}
              onClick={() => onLearn(node.id)}
              className={cn(
                "font-sans font-semibold text-xs h-8 px-3.5 whitespace-nowrap cursor-pointer",
                canLearn
                  ? "btn-gold"
                  : "border border-white/10 bg-[#1a1f32] text-[#9f998d]",
              )}
            >
              {canLearn
                ? rank > 0
                  ? `Nâng Cấp (${node.cost}đ)`
                  : `Khai Mở (${node.cost}đ)`
                : !reqOk
                ? "Chưa mở tiên quyết"
                : `Thiếu điểm (${skillPoints}/${node.cost})`}
            </Button>
          </div>
        ) : (
          <div className="text-frame-lore py-1.5 text-center text-xs font-sans font-bold text-[#e2b154]">
            ✦ Đã Đạt Cấp Tối Đa ✦
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Passive summary ──────────────────────────────────────────────────────────
function PassivesSummary({ nodes }: { nodes: Record<string, number> }) {
  const stp = computeSkillTreePassives(nodes)
  const activeStats = PASSIVE_FIELD_META.filter((m) => (stp[m.key] ?? 0) !== 0)

  if (activeStats.length === 0) {
    return (
      <div className="indie-parchment-panel rounded-xl border border-[#c79a4b]/25 p-4 text-center space-y-1.5">
        <Sparkles className="size-5 text-[#e2b154]/70 mx-auto" />
        <p className="font-display text-xs font-bold text-[#f5eedc]">
          Chưa Có Hiệu Ứng Tinh Tú
        </p>
        <p className="text-[11px] text-[#9f998d] leading-snug">
          Khai mở Tâm Điểm (miễn phí) rồi chọn tinh tú đầu tiên để nhận chỉ số vĩnh viễn cho toàn đội.
        </p>
      </div>
    )
  }

  return (
    <div className="indie-parchment-panel rounded-xl border border-[#c79a4b]/30 p-3 space-y-2">
      <p className="text-[10px] uppercase tracking-wider text-[#e2b154] font-sans font-bold flex items-center gap-1.5">
        <Sparkles className="size-3 text-[#e2b154]" /> Hiệu ứng tinh tú đang kích hoạt ({activeStats.length})
      </p>
      <div className="grid grid-cols-2 gap-1.5">
        {activeStats.map((m) => (
          <div
            key={m.key}
            className="item-stat-plate flex items-center justify-between py-1.5 px-2.5"
          >
            <span className="text-[10.5px] text-[#b9b4aa] truncate pr-1">
              {m.label}
            </span>
            <span
              className="text-[10.5px] font-mono font-bold tabular-nums shrink-0"
              style={{ color: m.color }}
            >
              {formatPassiveValue(stp[m.key], m.fmt)}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export function SkillTreeTab() {
  const skillPoints = useGameSelector((s) => s.skillPoints)
  const skillTree = useGameSelector((s) => s.skillTree)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const nodes = skillTree.nodes

  const [viewMode, setViewMode] = useState<ViewMode>("branch")
  const [activeBranchTab, setActiveBranchTab] = useState<BranchTabId>("berserker")
  const [mapFilterBranch, setMapFilterBranch] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>("nexus")
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [onlyLearnable, setOnlyLearnable] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [rightTab, setRightTab] = useState<RightTab>("ready")

  const selectedNode = selected ? SKILL_TREE_BY_ID[selected] ?? null : null

  const learnableNodes = useMemo(() => {
    return SKILL_TREE.filter((n) => {
      const r = nodes[n.id] || 0
      return r < n.maxRank && canLearnNode(n, nodes) && skillPoints >= n.cost
    })
  }, [nodes, skillPoints])

  const learnablePerTab = useMemo(() => {
    const counts: Record<BranchTabId, number> = {
      commander: 0,
      chronomancer: 0,
      paladin: 0,
      druid: 0,
      berserker: 0,
      warlock: 0,
      phantom: 0,
      elementalist: 0,
      hybrid_apex: 0,
    }
    for (const n of learnableNodes) {
      counts[getNodeTabId(n)] += 1
    }
    return counts
  }, [learnableNodes])

  const handleSelectNode = useCallback(
    (nodeId: string) => {
      playSound("ui_click")
      setSelected(nodeId)
    },
    [playSound],
  )

  const handleJumpNode = useCallback(
    (nodeId: string) => {
      const target = SKILL_TREE_BY_ID[nodeId]
      if (!target) return
      playSound("ui_click")
      setSelected(nodeId)
      setOnlyLearnable(false)
      setSearchQuery("")
      if (target.id !== "nexus") {
        const tabId = getNodeTabId(target)
        setActiveBranchTab(tabId)
        if (viewMode === "map") {
          setMapFilterBranch(
            target.branch === "hybrid" || target.branch === "apex"
              ? null
              : target.branch,
          )
        }
      }
    },
    [playSound, viewMode],
  )

  const handleLearn = useCallback(
    (nodeId: string) => {
      const node = SKILL_TREE_BY_ID[nodeId]
      if (!node) return
      const rank = nodes[nodeId] || 0
      if (rank >= node.maxRank || !canLearnNode(node, nodes) || skillPoints < node.cost)
        return
      playSound("levelup")
      dispatch({ type: "LEARN_NODE", nodeId })
      setSelected(nodeId)
    },
    [dispatch, nodes, skillPoints, playSound],
  )

  const handleSelectMapBranchLabel = useCallback(
    (branch: MainBranch) => {
      playSound("ui_click")
      setMapFilterBranch((prev) => (prev === branch ? null : branch))
      const firstNode = SKILL_TREE.find((n) => n.branch === branch)
      if (firstNode) setSelected(firstNode.id)
    },
    [playSound],
  )

  const totalLearned = SKILL_TREE.filter(
    (n) => (nodes[n.id] || 0) > 0 && n.id !== "nexus",
  ).length
  const totalNodes = SKILL_TREE.filter((n) => n.id !== "nexus").length
  const nexusLearned = (nodes["nexus"] || 0) >= 1

  const hybridApexNodes = useMemo(
    () =>
      SKILL_TREE.filter(
        (n) => (n.branch === "hybrid" && n.id !== "nexus") || n.branch === "apex",
      ),
    [],
  )
  const hybridApexLearned = hybridApexNodes.filter(
    (n) => (nodes[n.id] || 0) > 0,
  ).length

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="skilltree"
        compact
        title="Tinh Bàn Thiên Phú"
        icon={<Sparkles className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-lg border border-[#6ec89a]/45 bg-[#11221c]/90 px-2.5 py-1 text-xs tabular-nums whitespace-nowrap">
              <span className="text-[#b9b4aa]">Điểm:</span>{" "}
              <span className="font-mono font-extrabold text-[#6ec89a]">
                {skillPoints}
              </span>
            </div>
            <div className="rounded-lg border border-[#c79a4b]/40 bg-[#121523]/90 px-2.5 py-1 text-xs tabular-nums whitespace-nowrap">
              <span className="text-[#b9b4aa]">Đã mở:</span>{" "}
              <span className="font-mono font-extrabold text-[#e2b154]">
                {totalLearned}/{totalNodes}
              </span>
            </div>

            {/* Dual-View Mode Switcher */}
            <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/40 bg-[#121523]/95 p-0.5">
              <button
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setViewMode("branch")
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap",
                  viewMode === "branch"
                    ? "bg-[#e2b154]/22 text-[#f8de7e] border border-[#e2b154]/50"
                    : "text-[#b9b4aa] hover:text-[#f8f1e0]",
                )}
              >
                <GitBranch className="size-3.5" />
                Cây Theo Nhánh
              </button>
              <button
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setViewMode("map")
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap",
                  viewMode === "map"
                    ? "bg-[#e2b154]/22 text-[#f8de7e] border border-[#e2b154]/50"
                    : "text-[#b9b4aa] hover:text-[#f8f1e0]",
                )}
              >
                <Compass className="size-3.5" />
                Bản Đồ Chòm Sao
              </button>
            </div>
          </div>
        }
      />

      {/* Branch Selector Strip + Search / Quick Filter */}
      <div className="shrink-0 flex flex-col xl:flex-row xl:items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {viewMode === "map" && (
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setMapFilterBranch(null)
              }}
              className={cn(
                "shrink-0 text-[11px] px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap font-sans cursor-pointer",
                mapFilterBranch === null
                  ? "border-[#e2b154]/70 bg-[#e2b154]/15 text-[#f8f1e0] font-semibold"
                  : "border-[#c79a4b]/25 bg-[#141724] text-[#b9b4aa] hover:text-[#f8f1e0]",
              )}
            >
              Tất cả
            </button>
          )}

          {MAIN_BRANCH_CLOCKWISE.map((b) => {
            const Icon = BRANCH_ICON[b]
            const c = getBranchAccent(b)
            const bNodes = SKILL_TREE.filter((n) => n.branch === b)
            const learned = bNodes.filter((n) => (nodes[n.id] || 0) > 0).length
            const readyCount = learnablePerTab[b]
            const active =
              viewMode === "branch"
                ? !onlyLearnable && !searchQuery.trim() && activeBranchTab === b
                : mapFilterBranch === b

            return (
              <button
                key={b}
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  if (viewMode === "branch") {
                    setActiveBranchTab(b)
                    setOnlyLearnable(false)
                    setSearchQuery("")
                    if (bNodes[0]) setSelected(bNodes[0].id)
                  } else {
                    setMapFilterBranch((prev) => (prev === b ? null : b))
                  }
                }}
                className={cn(
                  "shrink-0 text-[11px] px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap font-sans cursor-pointer flex items-center gap-1.5 tabular-nums",
                  active
                    ? "text-[#f8f1e0] font-semibold"
                    : "border-[#c79a4b]/20 bg-[#141724] text-[#b9b4aa] hover:text-[#f8f1e0]",
                )}
                style={
                  active
                    ? { background: c + "26", borderColor: c + "aa" }
                    : undefined
                }
              >
                <Icon className="size-3 shrink-0" style={{ color: c }} />
                <span>{getBranchLabel(b)}</span>
                <span className="text-[10px] font-mono opacity-75">
                  {learned}/{bNodes.length}
                </span>
                {readyCount > 0 && (
                  <span className="text-[10px] font-mono font-bold text-[#6ec89a]">
                    +{readyCount}
                  </span>
                )}
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => {
              playSound("ui_click")
              if (viewMode === "branch") {
                setActiveBranchTab("hybrid_apex")
                setOnlyLearnable(false)
                setSearchQuery("")
                setSelected("apex_ascend")
              } else {
                setMapFilterBranch((prev) =>
                  prev === "hybrid" ? "apex" : prev === "apex" ? null : "hybrid",
                )
              }
            }}
            className={cn(
              "text-[11px] px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap font-sans cursor-pointer flex items-center gap-1.5 tabular-nums",
              (viewMode === "branch" &&
                !onlyLearnable &&
                !searchQuery.trim() &&
                activeBranchTab === "hybrid_apex") ||
                (viewMode === "map" &&
                  (mapFilterBranch === "hybrid" || mapFilterBranch === "apex"))
                ? "border-[#e2b154]/85 bg-[#e2b154]/18 text-[#f8de7e] font-semibold"
                : "border-[#c79a4b]/20 bg-[#141724] text-[#b9b4aa] hover:text-[#f8f1e0]",
            )}
          >
            <GitMerge className="size-3 text-[#e2b154] shrink-0" />
            <span>Giao Thoa · Tối Thượng</span>
            <span className="text-[10px] font-mono opacity-75">
              {hybridApexLearned}/{hybridApexNodes.length}
            </span>
            {learnablePerTab.hybrid_apex > 0 && (
              <span className="text-[10px] font-mono font-bold text-[#6ec89a]">
                +{learnablePerTab.hybrid_apex}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playSound("ui_click")
              setOnlyLearnable((v) => !v)
            }}
            className={cn(
              "text-[11px] px-2.5 py-1 rounded-lg border transition-colors whitespace-nowrap cursor-pointer tabular-nums font-medium",
              onlyLearnable
                ? "border-[#6ec89a]/75 bg-[#12261e] text-[#a6f0c6] font-semibold"
                : "border-[#c79a4b]/25 bg-[#141724] text-[#b9b4aa] hover:text-[#f8f1e0]",
            )}
          >
            Có thể học ({learnableNodes.length})
          </button>
          <div className="relative w-44 sm:w-52">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#e2b154]/75 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tinh tú, chỉ số..."
              className="w-full rounded-lg border border-[#c79a4b]/30 bg-[#121523] pl-8 pr-6 py-1 text-[11px] text-[#f5eedc] placeholder:text-[#8f897e] focus:outline-none focus:border-[#e2b154]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setSearchQuery("")
                }}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[#9f998d] hover:text-[#f8f1e0] cursor-pointer"
                aria-label="Xóa tìm kiếm"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 2-Column Workspace */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
        {/* Left: Primary Skill Tree View */}
        <div className="md:col-span-7 lg:col-span-8 min-h-[420px] lg:min-h-0 lg:h-full">
          {viewMode === "branch" ? (
            <BranchTreeView
              activeTab={activeBranchTab}
              nodes={nodes}
              skillPoints={skillPoints}
              selectedId={selected}
              hoveredId={hoveredId}
              onlyLearnable={onlyLearnable}
              searchQuery={searchQuery}
              onSelectNode={handleSelectNode}
              onHoverNode={setHoveredId}
              onLearnNode={handleLearn}
              onJumpNode={handleJumpNode}
            />
          ) : (
            <AstrolabeMapView
              nodes={nodes}
              skillPoints={skillPoints}
              selectedId={selected}
              hoveredId={hoveredId}
              filterBranch={mapFilterBranch}
              onlyLearnable={onlyLearnable}
              searchQuery={searchQuery}
              onSelectNode={handleSelectNode}
              onHoverNode={setHoveredId}
              onLearnNode={handleLearn}
              onSelectBranchLabel={handleSelectMapBranchLabel}
            />
          )}
        </div>

        {/* Right: Pinned Inspector + Quick-Learn / Passives */}
        <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <PinnedInspector
            node={selectedNode}
            nodes={nodes}
            skillPoints={skillPoints}
            onLearn={handleLearn}
            onJumpNode={handleJumpNode}
            onClose={() => {
              playSound("ui_click")
              setSelected(null)
            }}
          />

          {/* Switcher between Ready-to-learn and Total Stats */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#c79a4b]/30 bg-[#141724] p-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setRightTab("ready")
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums",
                rightTab === "ready"
                  ? "bg-[#6ec89a]/16 text-[#a6f0c6] border border-[#6ec89a]/45"
                  : "text-[#b9b4aa] hover:text-[#f8f1e0]",
              )}
            >
              <Zap className="size-3.5 text-[#6ec89a]" />
              Có Thể Học ({learnableNodes.length})
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setRightTab("passives")
              }}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-[11px] font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap",
                rightTab === "passives"
                  ? "bg-[#e2b154]/18 text-[#f8f1e0] border border-[#e2b154]/45"
                  : "text-[#b9b4aa] hover:text-[#f8f1e0]",
              )}
            >
              <BarChart3 className="size-3.5 text-[#e2b154]" />
              Tổng Chỉ Số
            </button>
          </div>

          {rightTab === "ready" ? (
            <div className="indie-parchment-panel rounded-xl border border-[#c79a4b]/30 p-3 space-y-2">
              {!nexusLearned && SKILL_TREE_BY_ID["nexus"] && (
                <div className="text-frame-lore p-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-xs font-bold text-[#f8de7e]">
                      ✦ Kích hoạt Tâm Điểm
                    </p>
                    <p className="text-[10.5px] text-[#cfc7b8] truncate">
                      Mở khóa toàn bộ 8 nhánh (0 điểm)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLearn("nexus")}
                    className="btn-gold rounded-md px-2.5 py-1 text-[11px] font-sans font-bold shrink-0 cursor-pointer"
                  >
                    Mở ngay
                  </button>
                </div>
              )}

              {learnableNodes.length === 0 ? (
                <div className="text-center py-4 space-y-1">
                  <p className="font-display text-xs font-bold text-[#f5eedc]">
                    {skillPoints === 0
                      ? "Đã dùng hết Điểm Tinh Tú"
                      : "Chưa có nút đủ điều kiện"}
                  </p>
                  <p className="text-[11px] text-[#9f998d] leading-snug">
                    {skillPoints === 0
                      ? "Lên cấp nhân vật qua chiến đấu để nhận thêm Điểm Tinh Tú."
                      : "Tích thêm điểm để mở các nút bậc cao hơn."}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {learnableNodes
                    .filter((n) => n.id !== "nexus" || nexusLearned)
                    .slice(0, 10)
                    .map((n) => {
                      const rank = nodes[n.id] || 0
                      const accent = getBranchAccent(n.branch)
                      return (
                        <div
                          key={n.id}
                          onClick={() => handleJumpNode(n.id)}
                          className={cn(
                            "item-stat-plate p-2 flex items-center justify-between gap-2 cursor-pointer transition-colors hover:border-[#e2b154]/55",
                            selected === n.id && "border-[#f8de7e]/75 bg-[#1d2336]",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="size-2 rounded-xs shrink-0"
                                style={{ background: accent }}
                              />
                              <span className="font-display text-xs font-bold text-[#f8f1e0] truncate">
                                {n.name}
                              </span>
                              <span className="text-[10px] font-mono text-[#b9b4aa] tabular-nums shrink-0">
                                {rank}/{n.maxRank}
                              </span>
                            </div>
                            <p className="text-[10.5px] text-[#b9b4aa] truncate mt-0.5">
                              {getBranchLabel(n.branch)} · {getNodeQuickSummary(n)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleLearn(n.id)
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#6ec89a]/75 bg-[#1b4032] hover:bg-[#235441] px-2 py-1 text-[10.5px] font-sans font-bold text-[#c7fae0] shrink-0 cursor-pointer tabular-nums"
                          >
                            <Plus className="size-3" /> {n.cost}đ
                          </button>
                        </div>
                      )
                    })}
                  {learnableNodes.length > 10 && (
                    <button
                      type="button"
                      onClick={() => {
                        playSound("ui_click")
                        setViewMode("branch")
                        setOnlyLearnable(true)
                      }}
                      className="w-full text-center text-[11px] font-sans font-semibold text-[#6ec89a] hover:underline py-1 cursor-pointer"
                    >
                      Xem tất cả {learnableNodes.length} tinh tú có thể học →
                    </button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <PassivesSummary nodes={nodes} />
          )}
        </div>
      </div>
    </div>
  )
}
