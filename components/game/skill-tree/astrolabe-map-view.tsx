"use client"

import { useRef, useState, useMemo, useCallback } from "react"
import {
  SKILL_TREE,
  SKILL_TREE_BY_ID,
  BRANCH_LABEL,
  canLearnNode,
  type SkillTreeNode,
} from "@/lib/game/data/skill-tree"
import {
  ASTROLABE_BRANCH_LABELS,
  ASTROLABE_COORDS,
  getBranchAccent,
  type MainBranch,
} from "./tree-layout"
import { Button } from "@/components/ui/button"
import { ZoomIn, ZoomOut, Maximize2, Plus } from "lucide-react"

const W = 1000
const H = 1000
const PAD = 56

function tx(xPct: number) {
  return PAD + (xPct / 100) * (W - PAD * 2)
}
function ty(yPct: number) {
  return PAD + (yPct / 100) * (H - PAD * 2)
}

function getPos(node: SkillTreeNode) {
  const c = ASTROLABE_COORDS[node.id] ?? { x: node.x, y: node.y }
  return { cx: tx(c.x), cy: ty(c.y), xPct: c.x, yPct: c.y }
}

const NODE_R: Record<string, number> = { small: 12.5, medium: 17.5, large: 24 }

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function diamond(cx: number, cy: number, r: number) {
  return `${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`
}

function eightPointStar(cx: number, cy: number, outerR: number, innerR: number) {
  const pts: string[] = []
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = (i * Math.PI) / 8 - Math.PI / 2
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`)
  }
  return pts.join(" ")
}

function RankArc({
  cx,
  cy,
  r,
  rank,
  maxRank,
  color,
}: {
  cx: number
  cy: number
  r: number
  rank: number
  maxRank: number
  color: string
}) {
  const totalAngle = 270
  const gapAngle = maxRank > 1 ? (360 - totalAngle) / (maxRank - 1) : 0
  const segAngle = (totalAngle - gapAngle * (maxRank - 1)) / maxRank
  return (
    <>
      {Array.from({ length: maxRank }).map((_, i) => {
        const s = -225 + i * (segAngle + gapAngle)
        const e = s + segAngle - 2
        const sp = polar(cx, cy, r, s)
        const ep = polar(cx, cy, r, e)
        return (
          <path
            key={i}
            d={`M ${sp.x} ${sp.y} A ${r} ${r} 0 0 1 ${ep.x} ${ep.y}`}
            stroke={i < rank ? color : color + "2a"}
            strokeWidth={2.4}
            fill="none"
            strokeLinecap="round"
          />
        )
      })}
    </>
  )
}

function curvedEdgePath(from: SkillTreeNode, to: SkillTreeNode): string {
  const p1 = getPos(from)
  const p2 = getPos(to)
  const mx = (p1.cx + p2.cx) / 2
  const my = (p1.cy + p2.cy) / 2
  // Slight pull toward/around center (500,500) so cross edges arc gracefully
  const vx = mx - W / 2
  const vy = my - H / 2
  const len = Math.hypot(vx, vy) || 1
  const dx = p2.cx - p1.cx
  const dy = p2.cy - p1.cy
  const isCross = from.branch !== to.branch && from.id !== "nexus"
  const bow = isCross ? 26 : 10
  const qx = mx + (vx / len) * bow + (-dy / (Math.hypot(dx, dy) || 1)) * (isCross ? 12 : 0)
  const qy = my + (vy / len) * bow + (dx / (Math.hypot(dx, dy) || 1)) * (isCross ? 12 : 0)
  return `M ${p1.cx.toFixed(1)} ${p1.cy.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${p2.cx.toFixed(1)} ${p2.cy.toFixed(1)}`
}

export function AstrolabeMapView({
  nodes,
  skillPoints,
  selectedId,
  hoveredId,
  filterBranch,
  onlyLearnable,
  searchQuery,
  onSelectNode,
  onHoverNode,
  onLearnNode,
  onSelectBranchLabel,
}: {
  nodes: Record<string, number>
  skillPoints: number
  selectedId: string | null
  hoveredId: string | null
  filterBranch: string | null
  onlyLearnable: boolean
  searchQuery: string
  onSelectNode: (id: string) => void
  onHoverNode: (id: string | null) => void
  onLearnNode: (id: string) => void
  onSelectBranchLabel: (branch: MainBranch) => void
}) {
  const [zoom, setZoom] = useState(0.95)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(false)
  const dragStart = useRef<{ mx: number; my: number; px: number; py: number; moved: boolean } | null>(null)

  const edges = useMemo(() => {
    const list: { from: SkillTreeNode; to: SkillTreeNode; isCross: boolean }[] = []
    for (const node of SKILL_TREE) {
      for (const reqId of node.requires ?? []) {
        const from = SKILL_TREE_BY_ID[reqId]
        if (from) {
          const isCross =
            node.branch === "hybrid" ||
            node.branch === "apex" ||
            (from.branch !== node.branch && from.id !== "nexus")
          list.push({ from, to: node, isCross })
        }
      }
    }
    return list
  }, [])

  const learnableIdSet = useMemo(() => {
    const s = new Set<string>()
    for (const n of SKILL_TREE) {
      const r = nodes[n.id] || 0
      if (r < n.maxRank && canLearnNode(n, nodes) && skillPoints >= n.cost) {
        s.add(n.id)
      }
    }
    return s
  }, [nodes, skillPoints])

  const matchingIdSet = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const hasFilter = !!filterBranch || onlyLearnable || q.length > 0
    if (!hasFilter) return null
    const set = new Set<string>()
    for (const n of SKILL_TREE) {
      if (filterBranch && n.branch !== filterBranch && n.id !== "nexus") continue
      if (onlyLearnable && !learnableIdSet.has(n.id)) continue
      if (q) {
        const hay = `${n.name} ${n.description} ${BRANCH_LABEL[n.branch]}`.toLowerCase()
        if (!hay.includes(q)) continue
      }
      set.add(n.id)
    }
    return set
  }, [filterBranch, onlyLearnable, searchQuery, learnableIdSet])

  const focusNodeId = hoveredId ?? selectedId

  const connectedIdSet = useMemo(() => {
    const set = new Set<string>()
    if (!focusNodeId) return set
    const focusNode = SKILL_TREE_BY_ID[focusNodeId]
    if (!focusNode) return set
    for (const req of focusNode.requires ?? []) set.add(req)
    for (const n of SKILL_TREE) {
      if (n.requires?.includes(focusNodeId)) set.add(n.id)
    }
    return set
  }, [focusNodeId])

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest(".node-g, .sector-lbl")) return
    setDragging(true)
    dragStart.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging || !dragStart.current) return
    const dx = e.clientX - dragStart.current.mx
    const dy = e.clientY - dragStart.current.my
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragStart.current.moved = true
    setPan({ x: dragStart.current.px + dx, y: dragStart.current.py + dy })
  }
  const onPointerUp = () => {
    setDragging(false)
    dragStart.current = null
  }
  const onWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    setZoom((z) => Math.min(2.4, Math.max(0.55, +(z - e.deltaY * 0.001).toFixed(2))))
  }, [])

  const hoveredNode = hoveredId ? SKILL_TREE_BY_ID[hoveredId] ?? null : null
  const activeNode = hoveredNode ?? (selectedId ? SKILL_TREE_BY_ID[selectedId] ?? null : null)
  const canQuickLearnActive =
    activeNode &&
    (nodes[activeNode.id] || 0) < activeNode.maxRank &&
    canLearnNode(activeNode, nodes) &&
    skillPoints >= activeNode.cost

  return (
    <div
      className="relative rounded-xl border border-[#c79a4b]/40 bg-[#0d101b] overflow-hidden min-h-[360px] lg:h-full shadow-[inset_0_0_55px_rgba(4,6,12,0.92)] select-none touch-none"
      style={{ cursor: dragging ? "grabbing" : "grab" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      {/* Astrolabe Radial Backdrop */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none">
        <defs>
          <radialGradient id="astrolabeBgRefined" cx="50%" cy="50%">
            <stop offset="0%" stopColor="#1b2136" />
            <stop offset="58%" stopColor="#111524" />
            <stop offset="100%" stopColor="#090b14" />
          </radialGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#astrolabeBgRefined)" />
      </svg>

      {/* Main Constellation SVG */}
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox={`0 0 ${W} ${H}`}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: "center center",
          transition: dragging ? "none" : "transform 0.14s ease-out",
        }}
      >
        {/* Symmetrical Concentric Tier Rings & 8 Sector Rays */}
        <g pointerEvents="none">
          {[17.2, 25.0, 33.2, 40.5, 46.5].map((rPct, idx) => (
            <circle
              key={rPct}
              cx={W / 2}
              cy={H / 2}
              r={(rPct / 100) * (W - PAD * 2)}
              fill="none"
              stroke="#c79a4b"
              strokeOpacity={idx % 2 === 0 ? 0.14 : 0.08}
              strokeWidth={1}
              strokeDasharray={idx === 0 || idx === 4 ? "4 5" : undefined}
            />
          ))}
          {Array.from({ length: 8 }).map((_, i) => {
            const deg = -90 + i * 45 + 22.5
            const p1 = polar(W / 2, H / 2, 72, deg)
            const p2 = polar(W / 2, H / 2, 435, deg)
            return (
              <line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#c79a4b"
                strokeOpacity={0.09}
                strokeWidth={1}
              />
            )
          })}
          {Array.from({ length: 24 }).map((_, i) => {
            const deg = i * 15
            const p1 = polar(W / 2, H / 2, 444, deg)
            const p2 = polar(W / 2, H / 2, i % 3 === 0 ? 458 : 451, deg)
            return (
              <line
                key={i}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke="#c79a4b"
                strokeOpacity={0.28}
                strokeWidth={i % 3 === 0 ? 1.5 : 0.9}
              />
            )
          })}
        </g>

        {/* Clickable Branch Sector Labels */}
        <g>
          {ASTROLABE_BRANCH_LABELS.map(({ branch, x, y }) => {
            const color = getBranchAccent(branch)
            const active = filterBranch === branch
            return (
              <text
                key={branch}
                x={tx(x)}
                y={ty(y)}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={10.5}
                fontWeight="bold"
                fontFamily="var(--font-sans)"
                letterSpacing="0.8"
                fill={color}
                opacity={filterBranch && !active ? 0.25 : 0.88}
                className="sector-lbl cursor-pointer"
                style={{ userSelect: "none", paintOrder: "stroke", stroke: "#0b0d17", strokeWidth: 4 }}
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectBranchLabel(branch)
                }}
              >
                {BRANCH_LABEL[branch].toUpperCase()}
              </text>
            )
          })}
        </g>

        {/* Curved Edges (cross-branch hybrid lines whisper-quiet unless focused!) */}
        {edges.map(({ from, to, isCross }) => {
          const toRank = nodes[to.id] || 0
          const fromRank = nodes[from.id] || 0
          const learned = toRank > 0 && fromRank > 0
          const canL = canLearnNode(to, nodes) && skillPoints >= to.cost && toRank < to.maxRank
          const highlighted =
            !!focusNodeId && (from.id === focusNodeId || to.id === focusNodeId)
          const dimmed =
            !!matchingIdSet && (!matchingIdSet.has(from.id) || !matchingIdSet.has(to.id))
          const color = getBranchAccent(to.branch)

          const baseOpacity = isCross
            ? highlighted
              ? 0.95
              : learned
              ? 0.42
              : 0.08
            : highlighted
            ? 0.95
            : learned
            ? 0.85
            : canL
            ? 0.72
            : 0.45

          return (
            <path
              key={`${from.id}-${to.id}`}
              d={curvedEdgePath(from, to)}
              fill="none"
              stroke={
                highlighted
                  ? "#f8de7e"
                  : learned
                  ? color
                  : canL
                  ? "#6ec89a"
                  : "#2b334f"
              }
              strokeOpacity={dimmed && !highlighted ? 0.08 : baseOpacity}
              strokeWidth={highlighted ? 2.8 : learned ? 2.1 : canL ? 1.8 : 1.15}
              strokeDasharray={learned || highlighted ? undefined : "4 4"}
              strokeLinecap="round"
            />
          )
        })}

        {/* Nodes */}
        {SKILL_TREE.map((node) => {
          const { cx, cy } = getPos(node)
          const r = NODE_R[node.size ?? "small"]
          const rank = nodes[node.id] || 0
          const learned = rank > 0
          const maxed = rank >= node.maxRank
          const canL = canLearnNode(node, nodes) && skillPoints >= node.cost && !maxed
          const isSelected = selectedId === node.id
          const isHovered = hoveredId === node.id
          const isConnected = connectedIdSet.has(node.id)
          const dimmed = !!matchingIdSet && !matchingIdSet.has(node.id)
          const color = getBranchAccent(node.branch)
          const isNexus = node.id === "nexus"
          const isApex = node.branch === "apex"
          const isKeystone = node.tag === "keystone"
          const isNotable = node.tag === "notable"

          return (
            <g
              key={node.id}
              className="node-g"
              style={{
                cursor: "pointer",
                opacity: dimmed && !isSelected && !isConnected ? 0.16 : 1,
                transition: "opacity 0.18s",
              }}
              onPointerEnter={() => onHoverNode(node.id)}
              onPointerLeave={() => onHoverNode(null)}
              onClick={(e) => {
                e.stopPropagation()
                onSelectNode(node.id)
              }}
              onDoubleClick={(e) => {
                e.stopPropagation()
                if (canL) onLearnNode(node.id)
              }}
            >
              <circle cx={cx} cy={cy} r={r + 7} fill="transparent" />

              {!maxed && canL && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r + 4.5}
                  fill="none"
                  stroke="#6ec89a"
                  strokeWidth={1.8}
                  strokeDasharray="3.5 2.5"
                />
              )}

              {isConnected && !isSelected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r + 4.5}
                  fill="none"
                  stroke="#f8de7e"
                  strokeWidth={1.3}
                  opacity={0.7}
                />
              )}

              {(isSelected || isHovered) && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r + 6.5}
                  fill="none"
                  stroke={isSelected ? "#f8de7e" : "#e2b154"}
                  strokeWidth={isSelected ? 2.4 : 1.5}
                />
              )}

              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={learned ? color + "32" : canL ? "#162925" : "#0e1322"}
                stroke={learned ? color : canL ? "#6ec89a" : isHovered ? "#e2b154" : "#2d3652"}
                strokeWidth={learned ? (isKeystone ? 2.4 : 1.8) : canL ? 1.8 : 1.3}
              />

              {isNotable && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r - 3.8}
                  fill="none"
                  stroke={learned ? color + "88" : color + "33"}
                  strokeWidth={0.9}
                />
              )}

              {isNexus ? (
                <polygon
                  points={eightPointStar(cx, cy, r - 4, (r - 4) * 0.42)}
                  fill={learned ? "#f8de7e44" : "#e2b15422"}
                  stroke="#f8de7e"
                  strokeWidth={1}
                />
              ) : isKeystone ? (
                <polygon
                  points={diamond(cx, cy, r - 4.5)}
                  fill={learned ? color + "34" : "none"}
                  stroke={learned ? color + "aa" : color + "44"}
                  strokeWidth={0.9}
                />
              ) : null}

              {!isNexus && !isApex && node.maxRank > 1 && rank > 0 && (
                <RankArc
                  cx={cx}
                  cy={cy}
                  r={r + 2}
                  rank={rank}
                  maxRank={node.maxRank}
                  color={color}
                />
              )}

              <text
                x={cx}
                y={cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isNexus ? 12 : isKeystone ? 10.5 : 8.5}
                fontWeight="bold"
                fontFamily="var(--font-sans)"
                fill={learned ? "#f8f1e0" : canL ? "#a6f0c6" : "#738099"}
                style={{ userSelect: "none" }}
              >
                {isNexus ? "✦" : isApex ? "★" : node.name[0]}
              </text>

              {learned && rank > 0 && !isNexus && (
                <g>
                  <circle
                    cx={cx + r - 2}
                    cy={cy - r + 2}
                    r={5.2}
                    fill="#0d101b"
                    stroke={color}
                    strokeWidth={1}
                  />
                  <text
                    x={cx + r - 2}
                    y={cy - r + 2.2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={6}
                    fontWeight="bold"
                    fill="#f8f1e0"
                    style={{ userSelect: "none" }}
                  >
                    {rank}
                  </text>
                </g>
              )}
            </g>
          )
        })}

        {/* Crisp Legible Labels for Keystones, Notables & Focused Nodes */}
        <g pointerEvents="none">
          {SKILL_TREE.filter(
            (n) =>
              n.tag === "keystone" ||
              n.tag === "notable" ||
              n.size === "large" ||
              n.id === hoveredId ||
              n.id === selectedId,
          ).map((node) => {
            const { cx, cy } = getPos(node)
            const r = NODE_R[node.size ?? "small"]
            const rank = nodes[node.id] || 0
            const color = getBranchAccent(node.branch)
            const dimmed = !!matchingIdSet && !matchingIdSet.has(node.id)
            const shortName = node.name.length > 14 ? node.name.slice(0, 13) + "…" : node.name
            return (
              <text
                key={node.id}
                x={cx}
                y={cy + r + 10.5}
                textAnchor="middle"
                fontSize={7.8}
                fontWeight="bold"
                fontFamily="var(--font-sans)"
                fill={rank > 0 || selectedId === node.id ? "#f8f1e0" : color}
                opacity={dimmed ? 0.14 : rank > 0 || hoveredId === node.id ? 0.96 : 0.72}
                style={{
                  userSelect: "none",
                  paintOrder: "stroke",
                  stroke: "#090b14",
                  strokeWidth: 3.4,
                  strokeLinejoin: "round",
                }}
              >
                {shortName}
              </text>
            )
          })}
        </g>
      </svg>

      {/* Top-Left Active / Hovered Quick Strip */}
      {activeNode && (
        <div className="absolute top-2.5 left-2.5 z-20 rounded-xl border border-[#c79a4b]/45 bg-[#121523]/92 px-3 py-2 backdrop-blur-sm max-w-[270px] space-y-1">
          <div className="flex items-center gap-1.5">
            <span
              className="size-2 rounded-xs shrink-0"
              style={{ background: getBranchAccent(activeNode.branch) }}
            />
            <span className="font-display text-xs font-bold text-[#f8f1e0] truncate">
              {activeNode.name}
            </span>
            <span className="text-[10px] font-mono text-[#e2b154] ml-auto tabular-nums">
              {nodes[activeNode.id] || 0}/{activeNode.maxRank}
            </span>
          </div>
          <p className="text-[10.5px] text-[#cfc7b8] line-clamp-2 leading-snug">
            {activeNode.description}
          </p>
          {canQuickLearnActive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onLearnNode(activeNode.id)
              }}
              className="inline-flex items-center gap-1 rounded-md border border-[#6ec89a]/75 bg-[#1b4032] hover:bg-[#235441] px-2 py-0.5 text-[10px] font-sans font-bold text-[#c7fae0] cursor-pointer"
            >
              <Plus className="size-2.5" /> Học ngay ({activeNode.cost}đ)
            </button>
          )}
        </div>
      )}

      {/* Top-Right Zoom Controls */}
      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 rounded-lg border border-[#c79a4b]/35 bg-[#121523]/92 p-1">
        <Button
          size="icon"
          variant="ghost"
          className="size-6 text-[#e2b154] hover:bg-[#e2b154]/15"
          onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.15).toFixed(2)))}
          aria-label="Phóng to"
        >
          <ZoomIn className="size-3.5" />
        </Button>
        <span className="text-[10px] font-mono text-[#b9b4aa] px-1 tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <Button
          size="icon"
          variant="ghost"
          className="size-6 text-[#e2b154] hover:bg-[#e2b154]/15"
          onClick={() => setZoom((z) => Math.max(0.55, +(z - 0.15).toFixed(2)))}
          aria-label="Thu nhỏ"
        >
          <ZoomOut className="size-3.5" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="size-6 text-[#e2b154] hover:bg-[#e2b154]/15"
          onClick={() => {
            setZoom(0.95)
            setPan({ x: 0, y: 0 })
          }}
          aria-label="Đặt lại góc nhìn"
        >
          <Maximize2 className="size-3.5" />
        </Button>
      </div>

      {/* Bottom Legend */}
      <div className="pointer-events-none absolute bottom-2.5 left-2.5 hidden sm:flex items-center gap-3 rounded-lg border border-[#c79a4b]/25 bg-[#121523]/90 px-2.5 py-1 text-[10px] text-[#b9b4aa]">
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-xs bg-[#6ec89a]" /> Có thể học
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="size-2 rounded-xs bg-[#e2b154]" /> Đã mở
        </span>
        <span className="text-[#8f897e]">Kéo di chuyển · Cuộn zoom · Nhấp đúp để học</span>
      </div>
    </div>
  )
}
