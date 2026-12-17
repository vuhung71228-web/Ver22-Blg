"use client"

import { useLayoutEffect, useRef, useState, useMemo, useCallback } from "react"
import {
  SKILL_TREE,
  SKILL_TREE_BY_ID,
  canLearnNode,
  type SkillTreeNode,
} from "@/lib/game/data/skill-tree"
import {
  BRANCH_META,
  getBranchAccent,
  getBranchLabel,
  getBranchRelatedHybrids,
  getBranchTierRows,
  getNodeQuickSummary,
  getPrereqNodes,
  type BranchTabId,
  type MainBranch,
} from "./tree-layout"
import { cn } from "@/lib/utils"
import {
  CheckCircle2,
  Crown,
  Flame,
  Clock,
  Ghost,
  Leaf,
  Lock,
  Plus,
  Shield,
  Skull,
  Sparkles,
  Sword,
  GitMerge,
  ArrowUpRight,
} from "lucide-react"

export const BRANCH_ICON: Record<MainBranch, React.ElementType> = {
  commander: Crown,
  chronomancer: Clock,
  paladin: Shield,
  druid: Leaf,
  berserker: Sword,
  warlock: Skull,
  phantom: Ghost,
  elementalist: Flame,
}

type EdgeLine = {
  key: string
  d: string
  learned: boolean
  canLearn: boolean
  highlighted: boolean
  color: string
}

function NodeTierCard({
  node,
  rank,
  reqOk,
  skillPoints,
  isSelected,
  isHovered,
  isConnected,
  onSelect,
  onLearn,
  onHover,
  registerRef,
}: {
  node: SkillTreeNode
  rank: number
  reqOk: boolean
  skillPoints: number
  isSelected: boolean
  isHovered: boolean
  isConnected: boolean
  onSelect: () => void
  onLearn: () => void
  onHover: (id: string | null) => void
  registerRef?: (el: HTMLDivElement | null) => void
}) {
  const accent = getBranchAccent(node.branch)
  const learned = rank > 0
  const maxed = rank >= node.maxRank
  const canLearnNow = reqOk && !maxed && skillPoints >= node.cost
  const isKeystone = node.tag === "keystone"
  const isNotable = node.tag === "notable"
  const summary = getNodeQuickSummary(node)

  return (
    <div
      ref={registerRef}
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect()
        }
      }}
      onPointerEnter={() => onHover(node.id)}
      onPointerLeave={() => onHover(null)}
      className={cn(
        "group relative rounded-xl border text-left transition-all duration-150 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e2b154]",
        isKeystone ? "p-3 min-w-[200px] sm:min-w-[228px]" : "p-2.5 min-w-[168px] sm:min-w-[192px]",
        "flex-1 max-w-[250px]",
        isSelected
          ? "bg-[#1e2438] shadow-[0_0_20px_rgba(226,177,84,0.28)]"
          : canLearnNow
          ? "bg-[#12221e] hover:bg-[#162b25]"
          : learned
          ? "bg-[#181d2e] hover:bg-[#1e2438]"
          : "bg-[#111420]/90 hover:bg-[#161a2a] opacity-80 hover:opacity-100",
      )}
      style={{
        borderColor: isSelected
          ? "#f8de7e"
          : canLearnNow
          ? "#6ec89a"
          : isConnected
          ? "#e2b154aa"
          : learned
          ? accent + "88"
          : isHovered
          ? "#c79a4b88"
          : "rgba(199, 154, 75, 0.22)",
        boxShadow: isSelected
          ? `inset 0 1px 0 rgba(248,238,214,0.16), 0 0 18px ${accent}33`
          : learned && isKeystone
          ? `inset 0 1px 0 rgba(248,238,214,0.14), 0 0 14px ${accent}25`
          : "inset 0 1px 0 rgba(248,238,214,0.06)",
      }}
    >
      {/* Top row: Emblem + Name + Rank/Action */}
      <div className="flex items-start gap-2.5">
        <div
          className={cn(
            "shrink-0 grid place-items-center border font-sans font-bold transition-transform duration-150 group-hover:scale-105",
            isKeystone
              ? "size-9 rounded-lg rotate-3"
              : isNotable
              ? "size-8 rounded-lg"
              : "size-7 rounded-full",
          )}
          style={{
            background: learned
              ? accent + "28"
              : canLearnNow
              ? "rgba(110, 200, 154, 0.16)"
              : "#0d101b",
            borderColor: learned
              ? accent
              : canLearnNow
              ? "#6ec89a"
              : "rgba(199, 154, 75, 0.30)",
            color: learned ? "#f8f1e0" : canLearnNow ? "#a6f0c6" : "#8f897e",
          }}
        >
          <span className={cn(isKeystone && "-rotate-3", "text-xs leading-none")}>
            {isKeystone ? "★" : isNotable ? "◆" : node.name[0]}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <h4
              className={cn(
                "font-display font-bold leading-tight truncate",
                isKeystone ? "text-[13px]" : "text-xs",
                learned ? "text-[#f8f1e0]" : canLearnNow ? "text-[#d2fae3]" : "text-[#b9b4aa]",
              )}
            >
              {node.name}
            </h4>
            <span
              className={cn(
                "text-[10px] font-mono font-bold tabular-nums shrink-0",
                maxed
                  ? "text-[#e2b154]"
                  : learned
                  ? "text-[#dfd6c3]"
                  : "text-[#8f897e]",
              )}
            >
              {rank}/{node.maxRank}
            </span>
          </div>

          <p className="text-[10.5px] text-[#b9b4aa] leading-snug mt-0.5 line-clamp-2">
            {summary}
          </p>
        </div>
      </div>

      {/* Bottom row: Rank segments + Cost / Quick-Learn */}
      <div className="mt-2 pt-1.5 border-t border-white/6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-1 min-w-0">
          <div className="flex gap-0.5 flex-1 max-w-[76px]">
            {Array.from({ length: node.maxRank }).map((_, i) => (
              <div
                key={i}
                className="h-1 flex-1 rounded-xs transition-colors"
                style={{
                  background:
                    i < rank
                      ? accent
                      : canLearnNow && i === rank
                      ? "#6ec89a66"
                      : "rgba(255,255,255,0.08)",
                }}
              />
            ))}
          </div>
          {!maxed && (
            <span className="text-[10px] font-mono text-[#e2b154]/90 tabular-nums whitespace-nowrap">
              {node.cost}đ
            </span>
          )}
        </div>

        {maxed ? (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-sans font-bold text-[#e2b154] whitespace-nowrap">
            <CheckCircle2 className="size-3" /> Tối đa
          </span>
        ) : canLearnNow ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onLearn()
            }}
            className="inline-flex items-center gap-0.5 rounded-md border border-[#6ec89a]/75 bg-[#1b4032] hover:bg-[#235441] px-2 py-0.5 text-[10px] font-sans font-bold text-[#c7fae0] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="size-2.5" /> Học
          </button>
        ) : !reqOk ? (
          <span className="inline-flex items-center gap-0.5 text-[10px] text-[#8f897e] whitespace-nowrap">
            <Lock className="size-2.5" /> Khóa
          </span>
        ) : (
          <span className="text-[10px] text-[#9f998d] tabular-nums whitespace-nowrap">
            Thiếu điểm
          </span>
        )}
      </div>
    </div>
  )
}

function HybridBridgeCard({
  node,
  nodes,
  skillPoints,
  isSelected,
  onSelect,
  onLearn,
  onJumpNode,
}: {
  node: SkillTreeNode
  nodes: Record<string, number>
  skillPoints: number
  isSelected: boolean
  onSelect: () => void
  onLearn: () => void
  onJumpNode: (nodeId: string) => void
}) {
  const rank = nodes[node.id] || 0
  const maxed = rank >= node.maxRank
  const reqOk = canLearnNode(node, nodes)
  const canLearnNow = reqOk && !maxed && skillPoints >= node.cost
  const reqs = getPrereqNodes(node)
  const accent = getBranchAccent(node.branch)

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onSelect()
        }
      }}
      className={cn(
        "rounded-xl border p-3 text-left transition-all duration-150 cursor-pointer flex flex-col justify-between gap-2",
        isSelected
          ? "border-[#f8de7e] bg-[#1e2336] shadow-[0_0_16px_rgba(226,177,84,0.22)]"
          : canLearnNow
          ? "border-[#6ec89a]/70 bg-[#12221e] hover:border-[#6ec89a]"
          : rank > 0
          ? "border-[#e2b154]/50 bg-[#181c2b]"
          : "border-[#c79a4b]/22 bg-[#121522]/90 hover:border-[#c79a4b]/45",
      )}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="size-6 rounded-md border grid place-items-center shrink-0 text-[11px]"
              style={{
                borderColor: accent + "88",
                background: accent + "22",
                color: accent,
              }}
            >
              <GitMerge className="size-3.5" />
            </span>
            <div className="min-w-0">
              <h4 className="font-display text-xs font-bold text-[#f8f1e0] truncate">
                {node.name}
              </h4>
              <p className="text-[10px] text-[#b9b4aa]">
                {getBranchLabel(node.branch)} · {node.cost} điểm
              </p>
            </div>
          </div>
          <span className="text-[10.5px] font-mono font-bold text-[#e2b154] tabular-nums shrink-0">
            {rank}/{node.maxRank}
          </span>
        </div>

        <p className="text-[11px] text-[#dfd6c3] leading-relaxed mt-2">
          {node.description}
        </p>

        {/* Clickable Prereq Chips */}
        <div className="flex flex-wrap gap-1 mt-2">
          {reqs.map((rn) => {
            const met = (nodes[rn.id] || 0) >= 1
            const rnAccent = getBranchAccent(rn.branch)
            return (
              <button
                key={rn.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onJumpNode(rn.id)
                }}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] transition-colors cursor-pointer",
                  met
                    ? "border-[#6ec89a]/45 bg-[#12241d] text-[#a6f0c6] hover:border-[#6ec89a]"
                    : "border-[#c79a4b]/25 bg-[#10131e] text-[#b9b4aa] hover:border-[#e2b154]/60 hover:text-[#f8f1e0]",
                )}
              >
                <span
                  className="size-1.5 rounded-xs shrink-0"
                  style={{ background: rnAccent }}
                />
                <span>{rn.name}</span>
                {met ? (
                  <CheckCircle2 className="size-2.5 text-[#6ec89a] shrink-0" />
                ) : (
                  <ArrowUpRight className="size-2.5 opacity-60 shrink-0" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/6">
        <div className="flex gap-1 flex-1 max-w-[90px]">
          {Array.from({ length: node.maxRank }).map((_, i) => (
            <div
              key={i}
              className="h-1 flex-1 rounded-xs"
              style={{ background: i < rank ? accent : "rgba(255,255,255,0.08)" }}
            />
          ))}
        </div>
        {maxed ? (
          <span className="text-[10px] font-sans font-bold text-[#e2b154]">
            ✦ Tối đa
          </span>
        ) : canLearnNow ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onLearn()
            }}
            className="inline-flex items-center gap-1 rounded-md border border-[#6ec89a]/75 bg-[#1b4032] hover:bg-[#235441] px-2.5 py-1 text-[10.5px] font-sans font-bold text-[#c7fae0] transition-colors cursor-pointer"
          >
            <Plus className="size-3" /> Học ({node.cost}đ)
          </button>
        ) : (
          <span className="text-[10px] text-[#8f897e]">
            {reqOk ? `Cần ${node.cost} điểm` : "Chưa đủ điều kiện"}
          </span>
        )}
      </div>
    </div>
  )
}

export function BranchTreeView({
  activeTab,
  nodes,
  skillPoints,
  selectedId,
  hoveredId,
  onlyLearnable,
  searchQuery,
  onSelectNode,
  onHoverNode,
  onLearnNode,
  onJumpNode,
}: {
  activeTab: BranchTabId
  nodes: Record<string, number>
  skillPoints: number
  selectedId: string | null
  hoveredId: string | null
  onlyLearnable: boolean
  searchQuery: string
  onSelectNode: (id: string) => void
  onHoverNode: (id: string | null) => void
  onLearnNode: (id: string) => void
  onJumpNode: (id: string) => void
}) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const nodeRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const [edgeLines, setEdgeLines] = useState<EdgeLine[]>([])

  const nexusLearned = (nodes["nexus"] || 0) >= 1
  const nexusNode = SKILL_TREE_BY_ID["nexus"]

  const isFilteredListMode = onlyLearnable || searchQuery.trim().length > 0

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return SKILL_TREE.filter((n) => {
      const rank = nodes[n.id] || 0
      const canL = rank < n.maxRank && canLearnNode(n, nodes) && skillPoints >= n.cost
      if (onlyLearnable && !canL) return false
      if (q) {
        const hay = `${n.name} ${n.description} ${getBranchLabel(n.branch)}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [nodes, onlyLearnable, searchQuery, skillPoints])

  const branchTiers = useMemo(() => {
    if (activeTab === "hybrid_apex") return []
    return getBranchTierRows(activeTab)
  }, [activeTab])

  const branchRelatedHybrids = useMemo(() => {
    if (activeTab === "hybrid_apex") return []
    return getBranchRelatedHybrids(activeTab)
  }, [activeTab])

  const branchNodeIds = useMemo(() => {
    if (activeTab === "hybrid_apex") return new Set<string>()
    return new Set(SKILL_TREE.filter((n) => n.branch === activeTab).map((n) => n.id))
  }, [activeTab])

  const focusId = hoveredId ?? selectedId

  const connectedSet = useMemo(() => {
    const s = new Set<string>()
    if (!focusId) return s
    const fn = SKILL_TREE_BY_ID[focusId]
    if (!fn) return s
    for (const r of fn.requires ?? []) s.add(r)
    for (const n of SKILL_TREE) {
      if (n.requires?.includes(focusId)) s.add(n.id)
    }
    return s
  }, [focusId])

  const registerNodeRef = useCallback(
    (id: string) => (el: HTMLDivElement | null) => {
      nodeRefs.current[id] = el
    },
    [],
  )

  const measureEdges = useCallback(() => {
    const box = containerRef.current
    if (!box || activeTab === "hybrid_apex" || isFilteredListMode) {
      setEdgeLines([])
      return
    }
    const boxRect = box.getBoundingClientRect()
    const next: EdgeLine[] = []
    const color = getBranchAccent(activeTab)

    for (const row of branchTiers) {
      for (const child of row) {
        const childEl = nodeRefs.current[child.id]
        if (!childEl) continue
        const cRect = childEl.getBoundingClientRect()
        const x2 = cRect.left - boxRect.left + cRect.width / 2
        const y2 = cRect.top - boxRect.top

        for (const reqId of child.requires ?? []) {
          if (!branchNodeIds.has(reqId)) continue
          const parentEl = nodeRefs.current[reqId]
          if (!parentEl) continue
          const pRect = parentEl.getBoundingClientRect()
          const x1 = pRect.left - boxRect.left + pRect.width / 2
          const y1 = pRect.top - boxRect.top + pRect.height
          const dy = Math.max(18, (y2 - y1) * 0.55)
          const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${(y1 + dy).toFixed(1)}, ${x2.toFixed(1)} ${(y2 - dy).toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`

          const parentRank = nodes[reqId] || 0
          const childRank = nodes[child.id] || 0
          const learned = parentRank > 0 && childRank > 0
          const canL =
            canLearnNode(child, nodes) &&
            skillPoints >= child.cost &&
            childRank < child.maxRank
          const highlighted = focusId === reqId || focusId === child.id

          next.push({
            key: `${reqId}->${child.id}`,
            d,
            learned,
            canLearn: canL,
            highlighted,
            color,
          })
        }
      }
    }

    setEdgeLines(next)
  }, [activeTab, isFilteredListMode, branchTiers, branchNodeIds, nodes, skillPoints, focusId])

  useLayoutEffect(() => {
    measureEdges()
    const box = containerRef.current
    if (!box || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => measureEdges())
    ro.observe(box)
    return () => ro.disconnect()
  }, [measureEdges])

  // ── 1. Search / Ready-to-learn Quick View ───────────────────────────────────
  if (isFilteredListMode) {
    return (
      <div className="rounded-xl border border-[#c79a4b]/35 bg-[#10131f]/95 p-3.5 sm:p-4 space-y-3 h-full overflow-y-auto">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#c79a4b]/20">
          <div>
            <h3 className="font-display text-sm font-bold text-[#f8f1e0]">
              {onlyLearnable ? "Tinh Tú Có Thể Khai Mở Ngay" : "Kết Quả Tìm Kiếm"}
            </h3>
            <p className="text-[11px] text-[#b9b4aa]">
              Tìm thấy {filteredNodes.length} tinh tú phù hợp · Nhấn{" "}
              <strong className="text-[#6ec89a]">+ Học</strong> để nâng cấp ngay
            </p>
          </div>
        </div>

        {filteredNodes.length === 0 ? (
          <div className="text-frame-lore p-6 text-center space-y-1.5">
            <Sparkles className="size-6 text-[#e2b154]/70 mx-auto" />
            <p className="font-display text-sm font-bold text-[#f8f1e0]">
              Không có tinh tú phù hợp
            </p>
            <p className="text-xs text-[#b9b4aa]">
              {onlyLearnable
                ? skillPoints === 0
                  ? "Bạn đã dùng hết Điểm Tinh Tú. Lên cấp nhân vật để nhận thêm điểm."
                  : "Chưa đủ điểm hoặc chưa mở nút tiên quyết cho tinh tú tiếp theo."
                : "Thử từ khóa khác (ví dụ: Công, Máu, Vàng, Hồi máu, Chí mạng...)."}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {filteredNodes.map((n) => {
              const rank = nodes[n.id] || 0
              const reqOk = canLearnNode(n, nodes)
              const maxed = rank >= n.maxRank
              const canLearnNow = reqOk && !maxed && skillPoints >= n.cost
              const accent = getBranchAccent(n.branch)
              return (
                <div
                  key={n.id}
                  onClick={() => onJumpNode(n.id)}
                  className={cn(
                    "rounded-xl border p-3 cursor-pointer transition-all flex flex-col justify-between gap-2",
                    selectedId === n.id
                      ? "border-[#f8de7e] bg-[#1e2438]"
                      : canLearnNow
                      ? "border-[#6ec89a]/65 bg-[#12221e] hover:border-[#6ec89a]"
                      : "border-[#c79a4b]/25 bg-[#151824] hover:border-[#e2b154]/60",
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-sans font-bold uppercase tracking-wider"
                        style={{ color: accent }}
                      >
                        {getBranchLabel(n.branch)} · Bậc {n.tier}
                      </span>
                      <span className="text-[10px] font-mono text-[#e2b154] tabular-nums">
                        {rank}/{n.maxRank}
                      </span>
                    </div>
                    <h4 className="font-display text-xs font-bold text-[#f8f1e0] mt-1">
                      {n.name}
                    </h4>
                    <p className="text-[11px] text-[#cfc7b8] mt-1 leading-snug">
                      {n.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/6">
                    <span className="text-[10px] font-mono text-[#b9b4aa] tabular-nums">
                      Chi phí: <strong className="text-[#e2b154]">{n.cost}đ</strong>
                    </span>
                    {canLearnNow ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onLearnNode(n.id)
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-[#6ec89a]/75 bg-[#1b4032] hover:bg-[#235441] px-2.5 py-0.5 text-[10.5px] font-sans font-bold text-[#c7fae0] cursor-pointer"
                      >
                        <Plus className="size-3" /> Học ngay
                      </button>
                    ) : (
                      <span className="text-[10px] text-[#8f897e]">
                        Nhấn để xem trên cây
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // ── 2. Hybrid & Apex Dedicated Tab ──────────────────────────────────────────
  if (activeTab === "hybrid_apex") {
    const apexNodes = SKILL_TREE.filter((n) => n.branch === "apex")
    const hybridNodes = SKILL_TREE.filter(
      (n) => n.branch === "hybrid" && n.id !== "nexus",
    )

    return (
      <div className="rounded-xl border border-[#c79a4b]/35 bg-[#10131f]/95 p-3.5 sm:p-4 space-y-4 h-full overflow-y-auto">
        {!nexusLearned && nexusNode && (
          <div className="text-frame-lore p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-xs font-bold text-[#f8de7e]">
                ✦ Khai Mở Tâm Điểm Trước Khi Bắt Đầu
              </p>
              <p className="text-[11px] text-[#d7cfc0]">
                {nexusNode.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onLearnNode("nexus")}
              className="btn-gold rounded-lg px-3 py-1.5 text-xs font-sans font-bold cursor-pointer"
            >
              Kích Hoạt Miễn Phí (0đ)
            </button>
          </div>
        )}

        {/* Apex Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#f8de7e]/25 pb-1.5">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-[#f8de7e]" />
              <h3 className="font-display text-sm font-bold text-[#f8de7e]">
                Đỉnh Cao Tối Thượng
              </h3>
            </div>
            <span className="text-[11px] text-[#b9b4aa]">
              Hội tụ từ các tinh tú Giao Thoa
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {apexNodes.map((n) => (
              <HybridBridgeCard
                key={n.id}
                node={n}
                nodes={nodes}
                skillPoints={skillPoints}
                isSelected={selectedId === n.id}
                onSelect={() => onSelectNode(n.id)}
                onLearn={() => onLearnNode(n.id)}
                onJumpNode={onJumpNode}
              />
            ))}
          </div>
        </div>

        {/* Hybrid Section */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between border-b border-[#e2b154]/25 pb-1.5">
            <div className="flex items-center gap-2">
              <GitMerge className="size-4 text-[#e2b154]" />
              <h3 className="font-display text-sm font-bold text-[#e8cf97]">
                12 Tinh Tú Giao Thoa
              </h3>
            </div>
            <span className="text-[11px] text-[#b9b4aa]">
              Kết nối sức mạnh giữa hai nhánh
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {hybridNodes.map((n) => (
              <HybridBridgeCard
                key={n.id}
                node={n}
                nodes={nodes}
                skillPoints={skillPoints}
                isSelected={selectedId === n.id}
                onSelect={() => onSelectNode(n.id)}
                onLearn={() => onLearnNode(n.id)}
                onJumpNode={onJumpNode}
              />
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ── 3. Main Branch 5-Tier Tree View ─────────────────────────────────────────
  const branchAccent = getBranchAccent(activeTab)
  const BranchIcon = BRANCH_ICON[activeTab]
  const branchNodes = SKILL_TREE.filter((n) => n.branch === activeTab)
  const learnedCount = branchNodes.filter((n) => (nodes[n.id] || 0) > 0).length

  return (
    <div className="rounded-xl border border-[#c79a4b]/35 bg-[#10131f]/95 flex flex-col h-full overflow-y-auto">
      {/* Branch Banner Header */}
      <div
        className="px-4 py-3 border-b border-[#c79a4b]/20 flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{
          background: `radial-gradient(ellipse 80% 120% at 15% 0%, ${branchAccent}1c, transparent 70%)`,
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="size-9 rounded-lg border grid place-items-center shrink-0"
            style={{
              borderColor: branchAccent + "88",
              background: branchAccent + "20",
              color: branchAccent,
            }}
          >
            <BranchIcon className="size-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-[#f8f1e0] leading-tight">
              Nhánh {getBranchLabel(activeTab)}
            </h3>
            <p className="text-[11px] text-[#b9b4aa]">
              {BRANCH_META[activeTab].subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {nexusNode && (
            <button
              type="button"
              onClick={() =>
                nexusLearned ? onSelectNode("nexus") : onLearnNode("nexus")
              }
              className={cn(
                "rounded-lg border px-2.5 py-1 text-[11px] font-sans font-semibold transition-colors cursor-pointer whitespace-nowrap",
                nexusLearned
                  ? "border-[#e2b154]/40 bg-[#171b2b] text-[#e8cf97] hover:border-[#e2b154]"
                  : "btn-gold",
              )}
            >
              {nexusLearned ? "✦ Tâm Điểm: Đã mở" : "✦ Kích hoạt Tâm Điểm (0đ)"}
            </button>
          )}
          <div className="text-right tabular-nums">
            <span className="text-[11px] text-[#b9b4aa]">Tiến độ nhánh: </span>
            <span className="font-mono text-xs font-bold" style={{ color: branchAccent }}>
              {learnedCount}/{branchNodes.length}
            </span>
          </div>
        </div>
      </div>

      {/* Warning banner if Nexus not yet activated */}
      {!nexusLearned && (
        <div className="mx-3.5 mt-3 text-frame-lore px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-xs text-[#dfd6c3]">
            Hãy kích hoạt <strong className="text-[#f8de7e]">Tâm Điểm</strong> (miễn phí) để mở đường vào các tinh tú Bậc 1 của nhánh này.
          </p>
          <button
            type="button"
            onClick={() => onLearnNode("nexus")}
            className="btn-gold rounded-lg px-3 py-1 text-xs font-sans font-bold cursor-pointer"
          >
            Khai Mở Tâm Điểm
          </button>
        </div>
      )}

      {/* 5-Tier Tree Diagram with SVG Bezier Connectors */}
      <div ref={containerRef} className="relative px-3 sm:px-5 py-4 space-y-6">
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          {edgeLines.map((edge) => (
            <path
              key={edge.key}
              d={edge.d}
              fill="none"
              stroke={
                edge.highlighted
                  ? "#f8de7e"
                  : edge.learned
                  ? edge.color
                  : edge.canLearn
                  ? "#6ec89a"
                  : "#2a334e"
              }
              strokeWidth={edge.highlighted ? 2.8 : edge.learned ? 2.2 : 1.5}
              strokeOpacity={
                edge.highlighted ? 0.95 : edge.learned ? 0.85 : edge.canLearn ? 0.75 : 0.65
              }
              strokeDasharray={edge.learned || edge.highlighted ? undefined : "5 4"}
              strokeLinecap="round"
            />
          ))}
        </svg>

        {branchTiers.map((row) => {
          const tier = row[0].tier
          const tierName =
            tier === 5
              ? "Bậc 5 · Tuyệt Đỉnh"
              : tier === 4
              ? "Bậc 4 · Tinh Tú Cốt Lõi"
              : tier === 3
              ? "Bậc 3 · Tinh Tú Lớn"
              : `Bậc ${tier}`

          return (
            <div key={tier} className="relative z-10 space-y-2">
              <div className="flex items-center gap-2">
                <span className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-[#9f998d] whitespace-nowrap">
                  {tierName}
                </span>
                <div className="h-px flex-1 bg-[#c79a4b]/15" />
              </div>

              <div className="flex flex-wrap items-stretch justify-center gap-3">
                {row.map((node) => (
                  <NodeTierCard
                    key={node.id}
                    node={node}
                    rank={nodes[node.id] || 0}
                    reqOk={canLearnNode(node, nodes)}
                    skillPoints={skillPoints}
                    isSelected={selectedId === node.id}
                    isHovered={hoveredId === node.id}
                    isConnected={connectedSet.has(node.id)}
                    onSelect={() => onSelectNode(node.id)}
                    onLearn={() => onLearnNode(node.id)}
                    onHover={onHoverNode}
                    registerRef={registerNodeRef(node.id)}
                  />
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Connected Cross-Branch Hybrid Satellites */}
      {branchRelatedHybrids.length > 0 && (
        <div className="px-3 sm:px-5 pb-4 pt-2 border-t border-[#c79a4b]/20 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#e2b154] flex items-center gap-1.5">
              <GitMerge className="size-3.5" />
              Tinh Tú Giao Thoa Liên Kết ({branchRelatedHybrids.length})
            </span>
            <span className="text-[10.5px] text-[#9f998d]">
              Nhấn thẻ điều kiện để nhảy sang nhánh kết hợp
            </span>
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {branchRelatedHybrids.map((hn) => (
              <HybridBridgeCard
                key={hn.id}
                node={hn}
                nodes={nodes}
                skillPoints={skillPoints}
                isSelected={selectedId === hn.id}
                onSelect={() => onSelectNode(hn.id)}
                onLearn={() => onLearnNode(hn.id)}
                onJumpNode={onJumpNode}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
