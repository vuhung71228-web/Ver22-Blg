"use client"

import { useMemo, useState } from "react"
import {
  useGameSelector,
  useGameActions,
  computeHeroStats,
  getUnlockedTeamSlots,
  getTeamSlotUnlockStage,
} from "@/lib/game/state/store"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ALL_ORIGINS, SYNERGY_BY_TRAIT, TRAIT_LABEL, ROLE_LABEL, computeSynergies } from "@/lib/game/data/factions"
import { PASSIVES, SKILLS } from "@/lib/game/data/skills"
import { ORDER_INNATES } from "@/lib/game/data/order-innates"
import { getBlessingMeta } from "@/lib/game/data/blessings-meta"
import { RARITY_TEXT_CLASS, RARITY_BG_CLASS, RARITY_LABEL } from "@/lib/game/data/rarity"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { HeroCard } from "@/components/game/hero-card"
import { HeroFilterBar } from "@/components/game/hero-filter-bar"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard } from "@/components/game/indie-art"
import {
  DEFAULT_HERO_FILTER,
  filterAndSortHeroes,
  getHeroEquipCount,
  type HeroFilterState,
} from "@/lib/game/hero-filter"
import {
  ChevronDown, ChevronUp, Swords, Trophy, Users, Eye, Info, Shield,
  Crosshair, RefreshCw, Search, Skull, Zap, FlaskConical, Star, Sparkles, Flame, AlertTriangle,
  ArrowLeftRight, Wand2, Trash2, X, GripVertical, Check, PackageCheck,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { ActiveEvent, BattleRow, Origin, OwnedHero, Trait } from "@/lib/game/types"
import { useSound } from "@/hooks/use-sound"

const EMPTY_EVENTS: ActiveEvent[] = []
// ── Enemy Preview Panel ──────────────────────────────────────────────────────
function EnemyPreviewPanel({ stage, scoutedStage }: { stage: number; scoutedStage: number | null }) {
  // Read cached team from store so scout and combat always show the same enemies
  const previewTeam = useGameSelector(s => s.cachedEnemyTeam)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  // Can re-scout only if haven't scouted this stage yet, OR already won after scouting
  // scoutedStage === stage means: scouted but not yet won → block re-scout
  const canRescout = scoutedStage !== stage

  const generate = () => {
    playSound("ui_click")
    setLoading(true)
    setExpanded(null)
    // Dispatch generates a fresh team for currentStage and caches it in the store.
    // buildCombatState will then use this exact same cached team when combat starts.
    setTimeout(() => {
      dispatch({ type: "SCOUT_STAGE" })
      setLoading(false)
    }, 350)
  }

  const enemyTpls = (previewTeam ?? [])
    .map(h => HEROES_BY_ID[h.templateId])
    .filter(Boolean)

  const synergies = useMemo(() => computeSynergies(enemyTpls), [previewTeam])

  const ROLE_COLOR: Record<string, string> = {
    warrior:  "text-[#e8a87c]",
    mage:     "text-[#7ab6e8]",
    assassin: "text-[#e05d4e]",
    tank:     "text-[#7ab6e8]",
    marksman: "text-[#6ec89a]",
    support:  "text-[#e2b154]",
  }
  const ROLE_ICON: Record<string, string> = {
    warrior: "⚔", mage: "✦", assassin: "🗡", tank: "🛡", marksman: "🎯", support: "💚",
  }

  return (
    <Card className="ornate-border border-[#e05d4e]/35 bg-gradient-to-br from-[#23151d]/95 via-[#181928]/95 to-[#121420]/95">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="font-fantasy text-base flex items-center gap-2 text-rose-200">
            <span className="grid place-items-center size-7 rounded-lg bg-rose-500/20 border border-rose-400/45 text-rose-300">
              <Search className="size-4" />
            </span>
            Thám Thính Địch Thủ
          </CardTitle>
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs btn-crimson disabled:opacity-40 disabled:cursor-not-allowed"
            onClick={generate}
            disabled={loading || (!!previewTeam && !canRescout)}
            title={!!previewTeam && !canRescout ? "Chỉ có thể thám thính lại tầng đã chinh phục" : undefined}
          >
            {loading
              ? <RefreshCw className="size-3.5 animate-spin" />
              : <Eye className="size-3.5" />}
            {previewTeam ? "Thám Thính Lại" : "Thám Thính"}
          </Button>
        </div>

        {previewTeam && !canRescout && (
          <p className="text-[10px] text-amber-400/80 flex items-center gap-1 mt-0.5">
            🔒 Thám thính lại chỉ khả dụng sau khi chinh phục tầng này
          </p>
        )}
      </CardHeader>

      <CardContent>
        {!previewTeam && !loading && (
          <div className="rounded-md border border-[#f1e5c6]/22 bg-[#121c28]/48 py-10 px-3 text-center">
            <div className="mx-auto mb-2.5 size-9 rounded-full border border-[#f1e5c6]/25 bg-[#1b2736]/55 grid place-items-center">
              <Search className="size-4 text-[#ead9ae]/70" />
            </div>
            <p className="text-sm text-[#e6e9ee]">Chưa thám thính tầng này</p>
            {stage >= 5 && (
              <p className="text-[10px] text-sky-300/80 mt-2">✦ Tầng {stage} — địch có thể mang Chúc Phúc hoặc Khế Ước!</p>
            )}
          </div>
        )}

        {loading && (
          <div className="py-10 text-center text-muted-foreground">
            <RefreshCw className="size-6 mx-auto mb-2 animate-spin text-red-400" />
            <p className="text-sm">Đang trinh sát...</p>
          </div>
        )}

        {previewTeam && !loading && (
          <div className="space-y-3">
            {/* ── Blessing/pact summary ── */}
            {(() => {
              const bpCount = previewTeam.filter(h => h.blessingPactId).length
              const blessingCount = previewTeam.filter(h => {
                const bp = getBlessingMeta(h.blessingPactId)
                return bp?.kind === "blessing"
              }).length
              const pactCount = bpCount - blessingCount
              if (bpCount === 0) return (
                <p className="text-[10px] text-muted-foreground/60 text-center py-1">
                  Chưa có Chúc Phúc hay Khế Ước ở tầng này.
                </p>
              )
              return (
                <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                  <span className="text-[10px] text-muted-foreground flex-1">Chúc Phúc &amp; Khế Ước địch:</span>
                  {blessingCount > 0 && (
                    <span className="text-[10px] font-bold text-[#7ab6e8] flex items-center gap-1">
                      <Sparkles className="size-3" /> ×{blessingCount} Chúc Phúc
                    </span>
                  )}
                  {pactCount > 0 && (
                    <span className="text-[10px] font-bold text-[#e0715b] flex items-center gap-1">
                      <Flame className="size-3" /> ×{pactCount} Khế Ước
                    </span>
                  )}
                </div>
              )
            })()}

            {/* ── Enemy cards ── */}
            <div className="grid gap-2">
              {previewTeam.map((owned) => {
                const tpl = HEROES_BY_ID[owned.templateId]
                if (!tpl) return null
                const stats   = computeHeroStats(owned, tpl)
                const passive = PASSIVES[tpl.passive]
                const isOpen  = expanded === owned.uid
                const rarityBg = RARITY_BG_CLASS[tpl.rarity] ?? ""

                return (
                  <div
                    key={owned.uid}
                    className={cn("rounded-xl border transition-all overflow-hidden", rarityBg)}
                  >
                    {/* ── Collapsed header ── */}
                    <button
                      type="button"
                      className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-white/5 transition-colors"
                      onClick={() => { playSound("ui_click"); setExpanded(isOpen ? null : owned.uid) }}
                    >
                      {/* Rarity badge */}
                      <span className={cn(
                        "text-[10px] font-sans font-bold uppercase px-1.5 py-0.5 rounded border shrink-0",
                        RARITY_TEXT_CLASS[tpl.rarity],
                        "border-current/40 bg-current/10"
                      )}>
                        {RARITY_LABEL[tpl.rarity]}
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn("font-sans font-bold text-sm leading-none", RARITY_TEXT_CLASS[tpl.rarity])}>
                            {tpl.name}
                          </span>
                          <span className={cn("text-[10px] font-medium", ROLE_COLOR[tpl.role] ?? "text-muted-foreground")}>
                            {ROLE_ICON[tpl.role]} {ROLE_LABEL[tpl.role as keyof typeof ROLE_LABEL] ?? tpl.role}
                          </span>
                          {owned.blessingPactId && (() => {
                            const bp = getBlessingMeta(owned.blessingPactId)
                            if (!bp) return null
                            const isBlessing = bp.kind === "blessing"
                            return (
                              <span className={cn(
                                "text-[10px] px-1.5 py-0.5 rounded border font-bold flex items-center gap-0.5",
                                isBlessing
                                  ? "border-sky-400/50 bg-sky-400/15 text-sky-300"
                                  : "border-red-500/50 bg-red-500/15 text-red-300"
                              )}>
                                {isBlessing ? "✦" : "🔥"} {isBlessing ? "Chúc Phúc" : "Khế Ước"} B{bp.tier}
                              </span>
                            )
                          })()}
                        </div>
                        <div className="flex flex-wrap gap-2 mt-1 text-[10px] text-muted-foreground tabular-nums">
                          <span>Cấp {owned.level}</span>
                          <span>❤ {stats.hp.toLocaleString()}</span>
                          {stats.atk > 0 && <span>⚔ {stats.atk}</span>}
                          {stats.mag > 0 && <span>✦ {stats.mag}</span>}
                          <span>🛡 {stats.def}</span>
                          <span>⚡ {stats.spd}</span>
                        </div>
                      </div>

                      <ChevronDown className={cn(
                        "size-4 text-muted-foreground transition-transform shrink-0",
                        isOpen && "rotate-180"
                      )} />
                    </button>

                    {/* ── Expanded detail ── */}
                    {isOpen && (
                      <div className="border-t border-white/10 px-3 pb-4 pt-3 space-y-4">
                        {/* Full stats */}
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2">Chỉ Số</p>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 text-[10px]">
                            {([
                              ["Máu", stats.hp.toLocaleString()],
                              ["Công", stats.atk],
                              ["Phép", stats.mag],
                              ["Giáp", stats.def],
                              ["Kháng", stats.res],
                              ["Tốc", stats.spd],
                              ["Chí mạng", `${stats.crit}%`],
                              ["ST CM", `${stats.critDmg}%`],
                              ["Hút máu", `${stats.lifesteal}%`],
                            ] as [string, string | number][]).map(([k, v]) => (
                              <div key={k} className="flex flex-col items-center rounded border border-white/10 bg-black/20 px-2 py-1.5">
                                <span className="text-muted-foreground text-[10px]">{k}</span>
                                <span className="font-mono font-bold text-[11px]">{v}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Skills */}
                        <div>
                          <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 flex items-center gap-1">
                            <Zap className="size-3" /> Kỹ Năng
                          </p>
                          <div className="space-y-1.5">
                            {tpl.skills.map((sid, i) => {
                              const skill = SKILLS[sid]
                              if (!skill) return null
                              const isUlt = i === 2
                              const maxScale = skill.effects
                                .flatMap(ef => [ef.damage?.scale ?? 0, ef.heal?.scale ?? 0])
                                .filter(Boolean)
                              const topScale = maxScale.length ? Math.max(...maxScale) : null

                              return (
                                <div key={sid} className={cn(
                                  "rounded-lg border px-3 py-2",
                                  isUlt
                                    ? "border-yellow-500/40 bg-yellow-500/10"
                                    : "border-white/10 bg-black/20"
                                )}>
                                  <div className="flex items-center gap-2 mb-0.5">
                                    <span className={cn(
                                      "text-[10px] font-bold uppercase px-1.5 py-0.5 rounded",
                                      isUlt
                                        ? "bg-yellow-500/30 text-yellow-300"
                                        : "bg-primary/20 text-primary"
                                    )}>
                                      {isUlt ? "Tuyệt Kỹ" : `Chiêu ${i + 1}`}
                                    </span>
                                    <span className="font-sans text-[11px] font-bold">{skill.name}</span>
                                    <div className="ml-auto flex items-center gap-2 text-[10px] text-muted-foreground">
                                      {topScale && <span className="text-emerald-400">×{topScale.toFixed(1)}</span>}
                                      <span>Hồi: {skill.cooldown}</span>
                                    </div>
                                  </div>
                                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                                    {skill.description}
                                  </p>
                                </div>
                              )
                            })}
                          </div>
                        </div>

                        {/* Passive */}
                        {passive && (
                          <div className="rounded-lg border border-amber-500/35 bg-amber-500/8 px-3 py-2">
                            <p className="text-[10px] font-bold text-amber-300 flex items-center gap-1.5 mb-0.5">
                              <Star className="size-3" /> Nội Tại: {passive.name}
                            </p>
                            <p className="text-[10px] text-muted-foreground leading-relaxed">{passive.description}</p>
                          </div>
                        )}

                        {/* Order Innate */}
                        {tpl.orderInnate && (() => {
                          const oi = tpl.orderInnate!
                          const ek = (oi.effect as any).kind as string
                          const mechIcon =
                            ek === "reduceCooldown" ? "⏱️" :
                            ek === "shareEnergy"    ? "⚡→" :
                            ek === "hpToEnergy"     ? "🩸⚡" :
                            ek === "regenOnRow"     ? "💚" :
                            ek === "tauntSelf"      ? "📣" :
                            ek === "resetSkill"     ? "🔄" :
                            ek === "stackRegen"     ? "💚×" :
                            ek === "echoEnergy"     ? "🔋" :
                            ek === "transferShield" ? "🛡️→" :
                            ek === "multi"          ? "✨" : "⚡"
                          return (
                            <div className="rounded-lg border border-cyan-500/35 bg-cyan-500/8 px-3 py-2 space-y-0.5">
                              <p className="text-[10px] font-bold text-cyan-300 flex items-center gap-1.5">
                                {mechIcon} {oi.name}
                              </p>
                              <p className="text-[10px] text-muted-foreground leading-relaxed">{oi.description}</p>
                            </div>
                          )
                        })()}

                        {/* Blessing / Pact */}
                        {(() => {
                          const bp = owned.blessingPactId ? getBlessingMeta(owned.blessingPactId) : null
                          if (!bp) return null
                          const isBlessing = bp.kind === "blessing"
                          return (
                            <div className={cn(
                              "rounded-lg border px-3 py-2 space-y-1",
                              isBlessing
                                ? "border-sky-400/40 bg-sky-950/40"
                                : "border-red-500/40 bg-red-950/40"
                            )}>
                              <p className={cn(
                                "text-[10px] font-bold flex items-center gap-1.5",
                                isBlessing ? "text-sky-300" : "text-red-300"
                              )}>
                                {isBlessing
                                  ? <Sparkles className="size-3" />
                                  : <Flame className="size-3" />}
                                {isBlessing ? "Chúc Phúc" : "Khế Ước"} — Bậc {bp.tier}: {bp.name}
                              </p>
                              <p className="text-[10px] text-muted-foreground leading-relaxed">{bp.description}</p>
                              {(bp as any).curseSuffix && (
                                <p className="text-[10px] text-red-400/80 italic">{(bp as any).curseSuffix}</p>
                              )}
                            </div>
                          )
                        })()}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* ── Enemy synergies ── */}
            {synergies.length > 0 && (
              <div className="rounded-lg border border-red-500/25 bg-red-500/8 p-3 space-y-2">
                <p className="text-[10px] uppercase tracking-widest text-red-400 flex items-center gap-1.5">
                  <Skull className="size-3" /> Hệ Tộc Kẻ Địch ({synergies.length})
                </p>
                <div className="grid gap-1.5">
                  {synergies.map(s => {
                    const def = SYNERGY_BY_TRAIT[s.trait as Trait]
                    const tierIdx = def.tiers.findIndex(t => t === s.tier) + 1
                    return (
                      <div key={s.trait} className="flex items-start gap-2 text-[10px]">
                        <span className="text-red-300 font-bold font-sans whitespace-nowrap shrink-0">
                          {def.name} ×{s.count}
                          <span className="ml-1 text-[10px] text-red-400/70">[Bậc {tierIdx}]</span>
                        </span>
                        <span className="text-muted-foreground">{s.tier.description}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground/50 italic text-center pt-1">
              ✅ Đây là đội địch thật — nhấn "Thám Thính Lại" để làm mới hoặc vào trận ngay
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
// TACTICAL ANALYSIS PANEL
// Phân tích đội hình địch vs ta — gợi ý chiến thuật, điểm mạnh/yếu, counter
// ─────────────────────────────────────────────────────────────────────────────

function TacticalAnalysisPanel({ stage }: { stage: number }) {
  const cachedEnemyTeam = useGameSelector(s => s.cachedEnemyTeam)
  const team = useGameSelector(s => s.team)
  const heroes = useGameSelector(s => s.heroes)
  const teamRowsRaw = useGameSelector(s => s.teamRows)
  const { playSound } = useSound()
  const [open, setOpen] = useState(false)

  const previewTeam = cachedEnemyTeam
  const teamHeroes  = team.map(id => id ? heroes.find(h => h.uid === id) ?? null : null).filter(Boolean) as NonNullable<ReturnType<typeof heroes.find>>[]
  const teamRows    = teamRowsRaw?.length === 6 ? teamRowsRaw : Array(6).fill("back") as BattleRow[]

  const analysis = useMemo(() => {
    if (!previewTeam || teamHeroes.length === 0) return null

    // ── Build enemy profile ────────────────────────────────────────────────
    const enemyTpls = previewTeam.map(h => HEROES_BY_ID[h.templateId]).filter(Boolean)
    const enemyRoles = enemyTpls.map(t => t.role)
    const enemyHasHealer  = enemyRoles.includes("support")
    const enemyHasAssassin= enemyRoles.includes("assassin")
    const enemyHasTank    = enemyRoles.includes("tank")
    const enemyHasMage    = enemyRoles.includes("mage")
    const enemyHasMarksman= enemyRoles.includes("marksman")
    const enemyAvgLevel   = previewTeam.reduce((s, h) => s + h.level, 0) / previewTeam.length
    const enemySynergies  = computeSynergies(enemyTpls)
    const enemyHasBurst   = enemyTpls.some(t => t.build === "burst")
    const enemyHasAtkSpeed = enemyTpls.some(t => t.build === "attack-speed")
    const enemyDotCount   = previewTeam.filter(h => {
      const tpl = HEROES_BY_ID[h.templateId]
      return tpl?.role === "mage" || tpl?.role === "support"
    }).length

    // ── Build our profile ─────────────────────────────────────────────────
    const myTpls   = teamHeroes.map(h => HEROES_BY_ID[h.templateId]).filter(Boolean)
    const myRoles  = myTpls.map(t => t.role)
    const myHasHealer   = myRoles.includes("support")
    const myHasTank     = myRoles.includes("tank")
    const myHasAssassin = myRoles.includes("assassin")
    const myHasMage     = myRoles.includes("mage")
    const myFrontCount  = teamHeroes.filter((_, i) => {
      const slot = team.findIndex(id => id === teamHeroes[i]?.uid)
      return slot >= 0 && teamRows[slot] === "front"
    }).length
    const myAvgLevel    = teamHeroes.reduce((s, h) => s + h.level, 0) / teamHeroes.length
    const mySynergies   = computeSynergies(myTpls)
    const myHasBurst    = myTpls.some(t => t.build === "burst")

    // ── Level comparison ──────────────────────────────────────────────────
    const levelDelta = myAvgLevel - enemyAvgLevel
    const levelAdvantage: "strong" | "even" | "weak" =
      levelDelta > 5 ? "strong" : levelDelta < -5 ? "weak" : "even"

    // ── Threats ─────────────────────────────────────────────────────────────
    const threats: { icon: string; text: string; severity: "high" | "medium" | "low" }[] = []

    if (enemyHasAssassin && myFrontCount < 2)
      threats.push({ icon: "🗡", text: "Sát Thủ địch sẽ xuyên thẳng hàng sau — cần thêm Vệ Binh phía trước!", severity: "high" })
    if (enemyHasAssassin && !myHasTank)
      threats.push({ icon: "🛡", text: "Không có Vệ Binh — Sát Thủ địch sẽ hạ gục xạ thủ/pháp sư của bạn.", severity: "high" })
    if (enemyHasHealer && !myHasMage && !myHasAssassin)
      threats.push({ icon: "💚", text: "Địch có Trợ Thủ hồi máu — thiếu Pháp Sư/Sát Thủ để tiêu diệt nhanh!", severity: "high" })
    if (enemyHasBurst && !myHasTank)
      threats.push({ icon: "💥", text: "Địch dồn sát thương mạnh — thiếu Vệ Binh sẽ vỡ đội hình sớm.", severity: "high" })
    if (enemyHasMage && myFrontCount === 0)
      threats.push({ icon: "✦", text: "Không có hàng trước — Pháp Sư địch đánh toàn đội sẽ quét sạch hàng sau.", severity: "high" })
    if (enemyHasMarksman && !myHasTank)
      threats.push({ icon: "🎯", text: "Xạ Thủ địch gây sát thương liên tục — cần Vệ Binh chắn đòn.", severity: "medium" })
    if (enemyHasAtkSpeed)
      threats.push({ icon: "⚡", text: "Địch tốc độ cao — sẽ hành động trước. Ưu tiên đặt Vệ Binh hàng đầu.", severity: "medium" })
    if (levelAdvantage === "weak")
      threats.push({ icon: "📉", text: `Ta yếu hơn địch ~${Math.abs(Math.round(levelDelta))} cấp — địch có chỉ số vượt trội.`, severity: "medium" })
    if (enemySynergies.length >= 3)
      threats.push({ icon: "🔗", text: `Địch có ${enemySynergies.length} hệ tộc hoạt động — cộng hưởng mạnh, khó phá vỡ.`, severity: "medium" })
    if (enemyDotCount >= 2)
      threats.push({ icon: "☠", text: "Nhiều đơn vị gây sát thương theo lượt — đội thiếu Trợ Thủ sẽ hao máu dần.", severity: "medium" })

    // ── Advantages ──────────────────────────────────────────────────────────
    const advantages: { icon: string; text: string }[] = []

    if (myHasHealer && enemyHasAssassin)
      advantages.push({ icon: "💊", text: "Có Trợ Thủ — hồi máu giữ đội sống sót qua đợt dồn sát thương của Sát Thủ." })
    if (myHasTank && enemyHasAssassin)
      advantages.push({ icon: "🛡", text: "Vệ Binh hàng trước chặn Sát Thủ địch — bảo vệ tốt hàng sau." })
    if (myHasAssassin && enemyHasHealer)
      advantages.push({ icon: "🗡", text: "Sát Thủ của ta sẽ hạ Trợ Thủ địch trong lượt đầu — chặn hồi máu." })
    if (myHasMage && enemyHasTank)
      advantages.push({ icon: "✦", text: "Pháp Sư gây sát thương phép — xuyên qua giáp Vệ Binh địch hiệu quả." })
    if (myHasBurst && !enemyHasHealer)
      advantages.push({ icon: "💥", text: "Đội dồn sát thương mạnh và địch không có hồi máu — hạ từng mục tiêu nhanh." })
    if (levelAdvantage === "strong")
      advantages.push({ icon: "📈", text: `Cấp độ cao hơn địch ~${Math.round(levelDelta)} — chỉ số áp đảo.` })
    if (mySynergies.length >= 3)
      advantages.push({ icon: "🔗", text: `${mySynergies.length} hệ tộc hoạt động — cộng hưởng tăng sức mạnh đáng kể.` })
    if (myFrontCount >= 2 && enemyHasAssassin)
      advantages.push({ icon: "🏰", text: "Hàng trước dày — Sát Thủ địch khó xuyên để đánh hàng sau." })

    // ── Counter suggestions ──────────────────────────────────────────────────
    const counters: string[] = []

    if (enemyHasHealer)
      counters.push("Ưu tiên tiêu diệt Trợ Thủ địch trước — không để chúng hồi máu liên tục")
    if (enemyHasAssassin && myFrontCount < 2)
      counters.push("Chuyển thêm 1 tướng lên hàng trước để bảo vệ hàng sau khỏi Sát Thủ")
    if (enemyHasTank && myHasMage)
      counters.push("Dùng Pháp Sư tấn công Vệ Binh địch — phép thuật xuyên giáp hiệu quả hơn vật lý")
    if (enemyHasBurst && myHasHealer)
      counters.push("Giữ chiêu hồi của Trợ Thủ để cứu tướng quan trọng sau đợt dồn sát thương đầu")
    if (enemySynergies.some(s => s.trait === "undead" || s.trait === "demon"))
      counters.push("Địch có tộc Bất Tử / Ác Ma: họ mạnh hơn khi máu thấp — kết liễu nhanh, tránh kéo dài")
    if (!myHasHealer && enemyDotCount > 1)
      counters.push("Không có hồi máu — dùng bình hồi phục trong trận để chống sát thương theo lượt")

    // ── Formation score ────────────────────────────────────────────────────
    let score = 50
    if (myHasTank)           score += 10
    if (myHasHealer)         score += 10
    if (myFrontCount >= 2)   score += 8
    if (myFrontCount === 0)  score -= 20
    if (mySynergies.length >= 2) score += 8
    if (mySynergies.length >= 4) score += 7
    if (myHasAssassin && enemyHasHealer) score += 5
    if (myHasMage && enemyHasTank) score += 5
    if (threats.some(t => t.severity === "high")) score -= threats.filter(t => t.severity === "high").length * 8
    if (levelAdvantage === "strong") score += 10
    if (levelAdvantage === "weak")   score -= 10
    score = Math.max(5, Math.min(99, score))

    const scoreLabel =
      score >= 80 ? "Xuất Sắc" :
      score >= 65 ? "Tốt" :
      score >= 50 ? "Ổn" :
      score >= 35 ? "Yếu" : "Nguy Hiểm"
    const scoreColor =
      score >= 80 ? "text-emerald-400" :
      score >= 65 ? "text-green-400" :
      score >= 50 ? "text-yellow-400" :
      score >= 35 ? "text-orange-400" : "text-red-400"
    const scoreBg =
      score >= 80 ? "border-emerald-500/40 bg-emerald-950/20" :
      score >= 65 ? "border-green-500/40 bg-green-950/20" :
      score >= 50 ? "border-yellow-500/40 bg-yellow-950/20" :
      score >= 35 ? "border-orange-500/40 bg-orange-950/20" : "border-red-500/50 bg-red-950/30"

    return { threats, advantages, counters, score, scoreLabel, scoreColor, scoreBg, levelAdvantage, levelDelta: Math.round(levelDelta) }
  }, [previewTeam, teamHeroes, teamRows, team])

  if (!previewTeam || !analysis) return null

  return (
    <Card className="ornate-border border-[#7ab6e8]/35 bg-gradient-to-br from-[#161c2c]/95 via-[#171928]/95 to-[#121420]/95">
      <div
        role="button"
        tabIndex={0}
        className="w-full cursor-pointer text-left"
        onClick={() => { playSound("ui_click"); setOpen(o => !o) }}
        onKeyDown={e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            playSound("ui_click")
            setOpen(o => !o)
          }
        }}
      >
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="font-fantasy text-base flex items-center gap-2 text-[#c8e3f9]">
              <span className="grid place-items-center size-7 rounded-lg bg-[#7ab6e8]/20 border border-[#7ab6e8]/45 text-[#7ab6e8]">
                <Star className="size-4" />
              </span>
              Phân Tích Chiến Thuật
            </CardTitle>
            <div className="flex items-center gap-2">
              {/* Formation score badge */}
              <div className={`rounded-lg border px-2.5 py-1 text-center min-w-[72px] ${analysis.scoreBg}`}>
                <div className={`font-mono tabular-nums font-bold text-base leading-none ${analysis.scoreColor}`}>{analysis.score}</div>
                <div className={`text-[10px] ${analysis.scoreColor} opacity-85`}>{analysis.scoreLabel}</div>
              </div>
              <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
            </div>
          </div>
          {!open && (
            <p className="text-[10px] text-slate-300/80 text-left">
              {analysis.threats.length > 0
                ? `⚠ ${analysis.threats.filter(t => t.severity === "high").length} nguy cơ cao · ${analysis.threats.filter(t => t.severity === "medium").length} trung bình`
                : "✅ Đội hình phù hợp — không có nguy cơ lớn"}
              {" · "}
              {analysis.advantages.length} lợi thế · Nhấn để xem chi tiết
            </p>
          )}
        </CardHeader>
      </div>

      {open && (
        <CardContent className="space-y-3 pt-0">

          {/* Level comparison */}
          <div className={`flex items-center justify-between rounded-lg border px-3 py-2 text-[11px] ${
            analysis.levelAdvantage === "strong" ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
            : analysis.levelAdvantage === "weak"  ? "border-rose-400/45 bg-rose-500/15 text-rose-200"
            : "border-sky-400/35 bg-sky-500/15 text-sky-200"
          }`}>
            <span className="font-bold">
              {analysis.levelAdvantage === "strong" ? "📈 Áp đảo cấp độ"
               : analysis.levelAdvantage === "weak" ? "📉 Yếu hơn về cấp độ"
               : "⚖ Cân bằng cấp độ"}
            </span>
            <span className="opacity-70">
              {analysis.levelDelta > 0 ? `+${analysis.levelDelta}` : analysis.levelDelta} cấp so với địch
            </span>
          </div>

          {/* Threats */}
          {analysis.threats.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-widest text-red-400 flex items-center gap-1">
                <AlertTriangle className="size-3" /> Nguy Cơ
              </p>
              {analysis.threats.map((t, i) => (
                <div key={i} className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                  t.severity === "high"
                    ? "border-red-500/50 bg-red-950/25 text-red-200"
                    : "border-orange-500/35 bg-orange-950/15 text-orange-200"
                }`}>
                  <span className="shrink-0 mt-0.5">{t.icon}</span>
                  <span>{t.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Advantages */}
          {analysis.advantages.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-widest text-emerald-400 flex items-center gap-1">
                <Sparkles className="size-3" /> Lợi Thế
              </p>
              {analysis.advantages.map((a, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/15 px-2.5 py-2 text-[11px] text-emerald-200">
                  <span className="shrink-0 mt-0.5">{a.icon}</span>
                  <span>{a.text}</span>
                </div>
              ))}
            </div>
          )}

          {/* Counter tips */}
          {analysis.counters.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] uppercase tracking-widest text-[#7ab6e8] flex items-center gap-1">
                <Info className="size-3" /> Gợi Ý Chiến Thuật
              </p>
              {analysis.counters.map((c, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg border border-[#7ab6e8]/30 bg-[#131d2c]/60 px-2.5 py-2 text-[11px] text-[#d5e9fa]">
                  <span className="shrink-0 mt-0.5">💡</span>
                  <span>{c}</span>
                </div>
              ))}
            </div>
          )}

          {analysis.threats.length === 0 && analysis.counters.length === 0 && (
            <p className="text-center text-[11px] text-emerald-400/80 py-2">
              ✅ Đội hình phù hợp với trận này — không phát hiện nguy cơ lớn.
            </p>
          )}
        </CardContent>
      )}
    </Card>
  )
}

// ─────────────────────────────────────────────────────────────────────────────

export function BattleTab() {
  const team = useGameSelector(s => s.team)
  const heroes = useGameSelector(s => s.heroes)
  const teamRowsRaw = useGameSelector(s => s.teamRows)
  const teamReserveRaw = useGameSelector(s => s.teamReserve)
  const teamReserveRowsRaw = useGameSelector(s => s.teamReserveRows)
  const currentStage = useGameSelector(s => s.currentStage)
  const highestStage = useGameSelector(s => s.highestStage)
  const cachedEnemyTeam = useGameSelector(s => s.cachedEnemyTeam)
  const activeEvents = useGameSelector(s => s.activeEvents ?? EMPTY_EVENTS)
  const battlesWon = useGameSelector(s => s.battlesWon)
  const totalRolls = useGameSelector(s => s.totalRolls)
  const totalDigs = useGameSelector(s => s.totalDigs)
  const winStreak = useGameSelector(s => s.winStreak ?? 0)
  const perfectStreak = useGameSelector(s => s.perfectStreak ?? 0)
  const streakLastStage = useGameSelector(s => (s as any).streakLastStage ?? -1)
  const streakSameStageCount = useGameSelector(s => (s as any).streakSameStageCount ?? 0)
  const inventory = useGameSelector(s => s.inventory)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const accountLevel = useGameSelector(s => s.level ?? 1)
  const scoutedStage = useGameSelector(s => s.scoutedStage ?? null)
  const { dispatch, startCombat, startWatchCombat, setTeamRow, setReserveSlot, setReserveRow } = useGameActions()
  const { playSound } = useSound()

  const [pickerSlot, setPickerSlot] = useState<number | null>(null)
  const [reservePickerSlot, setReservePickerSlot] = useState<number | null>(null)
  const [formationView, setFormationView] = useState<"main" | "reserve">("main")
  const [heroFilter, setHeroFilter] = useState<HeroFilterState>(DEFAULT_HERO_FILTER)
  const [swapSource, setSwapSource] = useState<{ area: "main" | "reserve"; slot: number } | null>(null)
  const [dragSource, setDragSource] = useState<{ area: "main" | "reserve"; slot: number } | null>(null)
  const [dragOverTarget, setDragOverTarget] = useState<{ area: "main" | "reserve"; slot: number } | null>(null)

  const unlockedSlots = getUnlockedTeamSlots(clearedStage)
  const nextUnlockStage = unlockedSlots < 6 ? getTeamSlotUnlockStage(unlockedSlots) : null
  const teamHeroes = team.map((id) =>
    id ? heroes.find((h) => h.uid === id) : null,
  )
  const teamRows: BattleRow[] = teamRowsRaw?.length === 6
    ? teamRowsRaw
    : Array(6).fill("back")

  const teamTpls = teamHeroes
    .filter((h): h is NonNullable<typeof h> => !!h)
    .map((h) => HEROES_BY_ID[h.templateId])

  const synergies = useMemo(() => computeSynergies(teamTpls), [teamTpls])

  const availableOrigins = useMemo(() => {
    const set = new Set<Origin>()
    for (const h of heroes) {
      const tpl = HEROES_BY_ID[h.templateId]
      if (tpl) tpl.origins.forEach(o => set.add(o))
    }
    return ALL_ORIGINS.filter(o => set.has(o))
  }, [heroes])

  const progression = useMemo(
    () => ({ clearedStage, accountLevel }),
    [clearedStage, accountLevel],
  )

  const filteredHeroes = useMemo(
    () => filterAndSortHeroes(heroes, heroFilter, inventory, progression),
    [heroes, heroFilter, inventory, progression],
  )

  const counts: Record<string, number> = {}
  for (const t of teamTpls) {
    counts[t.role] = (counts[t.role] || 0) + 1
    for (const o of t.origins) counts[o] = (counts[o] || 0) + 1
  }
  const allCounts = Object.entries(counts).sort((a, b) => b[1] - a[1])

  const canWatch = clearedStage > 0 && currentStage <= clearedStage
  const hasTeam = !teamHeroes.every((h) => !h)
  const filledIndices = team.map((id, i) => id ? i : -1).filter(i => i >= 0)
  const hasFront = filledIndices.some(i => teamRows[i] === "front")

  function canGoBack(slotIdx: number): boolean {
    const uid = team[slotIdx]
    if (!uid) return true
    const owned = heroes.find(h => h.uid === uid)
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    return tpl?.range !== "melee"
  }

  function handleRowToggle(slotIdx: number) {
    const current = teamRows[slotIdx]
    const next: BattleRow = current === "front" ? "back" : "front"
    if (next === "back" && !canGoBack(slotIdx)) return
    playSound("ui_click")
    setTeamRow(slotIdx, next)
  }

  const frontSlots = [0, 1, 2, 3, 4, 5].filter(i => teamRows[i] === "front")
  const backSlots = [0, 1, 2, 3, 4, 5].filter(i => teamRows[i] === "back")

  // Reserve data
  const teamReserve = teamReserveRaw?.length === 4 ? teamReserveRaw : [null, null, null, null]
  const teamReserveRows: BattleRow[] = teamReserveRowsRaw?.length === 4
    ? teamReserveRowsRaw
    : ["front", "front", "back", "back"]
  const reserveHeroes = teamReserve.map(id => id ? heroes.find(h => h.uid === id) ?? null : null)

  // All uids currently in team or reserve (prevent duplicates)
  const allTeamUids = new Set([...team, ...teamReserve].filter(Boolean) as string[])

  function canReserveGoBack(slotIdx: number): boolean {
    const uid = teamReserve[slotIdx]
    if (!uid) return true
    const owned = heroes.find(h => h.uid === uid)
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    return tpl?.range !== "melee"
  }

  function handleReserveRowToggle(slotIdx: number) {
    const current = teamReserveRows[slotIdx]
    const next: BattleRow = current === "front" ? "back" : "front"
    if (next === "back" && !canReserveGoBack(slotIdx)) return
    playSound("ui_click")
    setReserveRow(slotIdx, next)
  }

  const executeSwap = (
    fromArea: "main" | "reserve",
    fromSlot: number,
    toArea: "main" | "reserve",
    toSlot: number,
  ) => {
    if (fromArea === toArea && fromSlot === toSlot) return
    if ((fromArea === "main" && fromSlot >= unlockedSlots) || (toArea === "main" && toSlot >= unlockedSlots)) {
      return
    }
    playSound("item_equip")
    dispatch({
      type: "SWAP_TEAM_SLOTS",
      fromArea,
      fromSlot,
      toArea,
      toSlot,
    })
    setSwapSource(null)
  }

  const handleAutoArrangeRowsAndFill = (fillEmpty: boolean) => {
    const MAX_LEVEL_GAP = 20
    const maxSlots = unlockedSlots
    const reserveSet = new Set(teamReserve.filter(Boolean) as string[])

    const selected: OwnedHero[] = []
    for (let i = 0; i < maxSlots; i++) {
      const id = team[i]
      if (!id) continue
      const h = heroes.find(x => x.uid === id)
      if (h) selected.push(h)
    }

    if (fillEmpty && selected.length < maxSlots) {
      const pool = filteredHeroes.length > 0 ? filteredHeroes : filterAndSortHeroes(heroes, DEFAULT_HERO_FILTER, inventory, progression)
      const anchor = selected[0] ?? pool.find(h => !reserveSet.has(h.uid))
      for (const candidate of pool) {
        if (selected.length >= maxSlots) break
        if (reserveSet.has(candidate.uid)) continue
        if (selected.some(s => s.uid === candidate.uid)) continue
        if (anchor && Math.abs(candidate.level - anchor.level) > MAX_LEVEL_GAP) continue
        selected.push(candidate)
      }
    }

    if (selected.length === 0) return

    const wantsFront = (h: OwnedHero) => {
      const tpl = HEROES_BY_ID[h.templateId]
      if (!tpl) return true
      return tpl.range === "melee" || tpl.role === "tank" || tpl.role === "warrior"
    }

    const frontList = selected.filter(wantsFront)
    const backList = selected.filter(h => !wantsFront(h))

    // Ensure at least 1 unit stands in Front Row
    if (frontList.length === 0 && backList.length > 0) {
      frontList.push(backList.shift()!)
    }

    const nextTeam: (string | null)[] = Array(6).fill(null)
    const nextRows: BattleRow[] = Array(6).fill("back")
    const frontSlotOrder = [0, 2, 3, 1, 4, 5].filter(i => i < maxSlots)
    const backSlotOrder = [1, 4, 5, 0, 2, 3].filter(i => i < maxSlots)

    let slotCursor = 0
    for (const h of frontList) {
      while (slotCursor < frontSlotOrder.length && nextTeam[frontSlotOrder[slotCursor]] !== null) {
        slotCursor++
      }
      const idx = frontSlotOrder[slotCursor]
      if (idx !== undefined) {
        nextTeam[idx] = h.uid
        nextRows[idx] = "front"
      }
    }
    let backCursor = 0
    for (const h of backList) {
      while (backCursor < backSlotOrder.length && nextTeam[backSlotOrder[backCursor]] !== null) {
        backCursor++
      }
      const idx = backSlotOrder[backCursor]
      if (idx !== undefined) {
        nextTeam[idx] = h.uid
        nextRows[idx] = "back"
      }
    }

    playSound("item_equip")
    dispatch({ type: "SET_TEAM_FORMATION", team: nextTeam, teamRows: nextRows })
    setSwapSource(null)
  }

  const handleClearTeam = () => {
    playSound("ui_click")
    dispatch({
      type: "SET_TEAM_FORMATION",
      team: Array(6).fill(null),
      teamRows: [...teamRows],
    })
    setSwapSource(null)
  }

  const handlePickHeroForMainSlot = (slot: number, heroUid: string) => {
    const existingIdx = team.indexOf(heroUid)
    if (existingIdx !== -1 && existingIdx !== slot) {
      executeSwap("main", existingIdx, "main", slot)
      setPickerSlot(null)
      return
    }
    playSound("item_equip")
    dispatch({ type: "SET_TEAM_SLOT", slot, uid: heroUid })
    // Rapid-fill UX: jump automatically to next empty unlocked slot in the same/remaining team
    const maxSlots = unlockedSlots
    let nextEmpty: number | null = null
    for (let offset = 1; offset < maxSlots; offset++) {
      const cand = (slot + offset) % maxSlots
      if (!team[cand] && cand !== slot) {
        nextEmpty = cand
        break
      }
    }
    setPickerSlot(nextEmpty)
  }

  const reserveSlotLabel = (i: number) => i < 2 ? "Dự bị hàng trước" : "Dự bị hàng sau"

  function ReserveSlotCard({ i }: { i: number }) {
    const owned = reserveHeroes[i]
    const row = teamReserveRows[i]
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    const isMelee = tpl?.range === "melee"
    const isFrontReserve = i < 2
    const equipCount = owned ? getHeroEquipCount(owned) : 0
    const isSwapPicked = swapSource?.area === "reserve" && swapSource.slot === i
    const isDragTarget = dragOverTarget?.area === "reserve" && dragOverTarget.slot === i

    return (
      <div
        className="flex flex-col gap-1"
        draggable={!!owned}
        onDragStart={(e) => {
          if (!owned) return
          setDragSource({ area: "reserve", slot: i })
          e.dataTransfer.effectAllowed = "move"
          e.dataTransfer.setData("text/plain", `reserve:${i}`)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          e.dataTransfer.dropEffect = "move"
          if (!isDragTarget) setDragOverTarget({ area: "reserve", slot: i })
        }}
        onDragLeave={() => {
          if (isDragTarget) setDragOverTarget(null)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragOverTarget(null)
          if (dragSource) {
            executeSwap(dragSource.area, dragSource.slot, "reserve", i)
            setDragSource(null)
          }
        }}
        onDragEnd={() => {
          setDragSource(null)
          setDragOverTarget(null)
        }}
      >
        <div
          className={cn(
            "relative min-h-[118px] rounded-md border transition-all p-1 flex flex-col",
            owned
              ? "border-[#f1e5c6]/38 bg-[#1b2736]/56"
              : "border-[#f1e5c6]/22 hover:border-[#f1e5c6]/48 bg-[#121a25]/50 hover:bg-[#192534]/58",
            reservePickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
            isSwapPicked && "border-amber-300 ring-2 ring-amber-300/70 bg-amber-400/12",
            swapSource && !isSwapPicked && "border-emerald-300/70 hover:border-emerald-200",
            isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
          )}
        >
          {owned ? (
            <>
              <HeroCard
                hero={owned}
                compact
                vertical
                showStats={false}
                onClick={() => {
                  if (swapSource) {
                    if (isSwapPicked) {
                      playSound("ui_click")
                      setSwapSource(null)
                    } else {
                      executeSwap(swapSource.area, swapSource.slot, "reserve", i)
                    }
                    return
                  }
                  playSound("ui_click")
                  setReservePickerSlot(reservePickerSlot === i ? null : i)
                }}
              />
              {equipCount > 0 && (
                <span
                  title={`Đang trang bị ${equipCount}/3 món`}
                  className={cn(
                    "absolute top-1 right-6 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border pointer-events-none",
                    equipCount === 3
                      ? "bg-emerald-950/90 border-emerald-400/60 text-emerald-300"
                      : "bg-amber-950/90 border-amber-400/50 text-amber-200",
                  )}
                >
                  ⚙{equipCount}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  playSound("ui_click")
                  setReserveSlot(i, null)
                  if (isSwapPicked) setSwapSource(null)
                }}
                title="Gỡ khỏi dự bị"
                aria-label="Gỡ khỏi dự bị"
                className="absolute top-1 right-1 z-20 size-4.5 rounded bg-rose-950/90 border border-rose-400/50 text-rose-200 hover:bg-rose-700 grid place-items-center cursor-pointer"
              >
                <X className="size-2.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (swapSource) {
                  executeSwap(swapSource.area, swapSource.slot, "reserve", i)
                  return
                }
                playSound("ui_click")
                setReservePickerSlot(reservePickerSlot === i ? null : i)
              }}
              className="flex-1 grid place-items-center text-muted-foreground/75 p-1 cursor-pointer"
            >
              <div className="text-center">
                <span aria-hidden className="block size-2.5 mx-auto mb-2 rotate-45 border border-[#f1e5c6]/42" />
                <p className="text-[10px] leading-tight text-[#c4cdd7]">
                  {swapSource ? "Đặt vào đây" : reserveSlotLabel(i)}
                </p>
              </div>
            </button>
          )}
        </div>

        {owned && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleReserveRowToggle(i)}
              title={isMelee ? "Cận chiến: chỉ hàng trước" : `Thay thế cho hàng ${row === "front" ? "trước" : "sau"}`}
              className={cn(
                "flex-1 text-[10px] rounded px-1 py-0.5 flex items-center justify-center gap-0.5 transition-colors font-medium whitespace-nowrap cursor-pointer",
                isFrontReserve
                  ? "bg-orange-500/20 border border-orange-500/50 text-orange-300"
                  : "bg-blue-500/20 border border-blue-500/50 text-blue-300",
                isMelee && "opacity-60 cursor-not-allowed",
              )}
            >
              {isFrontReserve ? (
                <><Swords className="size-2.5 shrink-0" /> Trước</>
              ) : (
                <><Crosshair className="size-2.5 shrink-0" /> Sau</>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setSwapSource(isSwapPicked ? null : { area: "reserve", slot: i })
              }}
              title="Đổi vị trí với ô khác"
              aria-label="Đổi vị trí"
              className={cn(
                "px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer",
                isSwapPicked
                  ? "bg-amber-400/28 border-amber-300 text-amber-100"
                  : "bg-[#192534]/75 border-[#f1e5c6]/28 text-[#dce2ea] hover:border-[#f5e7c2]/65",
              )}
            >
              <ArrowLeftRight className="size-2.5" />
            </button>
          </div>
        )}
      </div>
    )
  }

  function SlotCard({ i }: { i: number }) {
    const owned = teamHeroes[i]
    const row = teamRows[i]
    const tpl = owned ? HEROES_BY_ID[owned.templateId] : null
    const isMelee = tpl?.range === "melee"
    const unlockStage = getTeamSlotUnlockStage(i)
    const isSlotLocked = i >= unlockedSlots
    const equipCount = owned ? getHeroEquipCount(owned) : 0
    const isSwapPicked = swapSource?.area === "main" && swapSource.slot === i
    const isDragTarget = dragOverTarget?.area === "main" && dragOverTarget.slot === i

    return (
      <div
        className="flex flex-col gap-1"
        draggable={!isSlotLocked && !!owned}
        onDragStart={(e) => {
          if (isSlotLocked || !owned) return
          setDragSource({ area: "main", slot: i })
          e.dataTransfer.effectAllowed = "move"
          e.dataTransfer.setData("text/plain", `main:${i}`)
        }}
        onDragOver={(e) => {
          if (isSlotLocked) return
          e.preventDefault()
          e.dataTransfer.dropEffect = "move"
          if (!isDragTarget) setDragOverTarget({ area: "main", slot: i })
        }}
        onDragLeave={() => {
          if (isDragTarget) setDragOverTarget(null)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragOverTarget(null)
          if (isSlotLocked || !dragSource) return
          executeSwap(dragSource.area, dragSource.slot, "main", i)
          setDragSource(null)
        }}
        onDragEnd={() => {
          setDragSource(null)
          setDragOverTarget(null)
        }}
      >
        {!isSlotLocked && owned ? (
          <div
            className={cn(
              "relative min-h-[118px] rounded-md border transition-all p-1 border-[#f1e5c6]/38 bg-[#1b2736]/56 flex",
              pickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
              isSwapPicked && "border-amber-300 ring-2 ring-amber-300/75 bg-amber-400/12",
              swapSource && !isSwapPicked && "border-emerald-300/70 hover:border-emerald-200",
              isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
            )}
          >
            <HeroCard
              hero={owned}
              compact
              vertical
              showStats={false}
              onClick={() => {
                if (swapSource) {
                  if (isSwapPicked) {
                    playSound("ui_click")
                    setSwapSource(null)
                  } else {
                    executeSwap(swapSource.area, swapSource.slot, "main", i)
                  }
                  return
                }
                playSound("ui_click")
                setPickerSlot(pickerSlot === i ? null : i)
              }}
            />
            {equipCount > 0 && (
              <span
                title={`Đang trang bị ${equipCount}/3 món`}
                className={cn(
                  "absolute top-1 right-6 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border pointer-events-none",
                  equipCount === 3
                    ? "bg-emerald-950/90 border-emerald-400/60 text-emerald-300"
                    : "bg-amber-950/90 border-amber-400/50 text-amber-200",
                )}
              >
                ⚙{equipCount}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                playSound("ui_click")
                dispatch({ type: "SET_TEAM_SLOT", slot: i, uid: null })
                if (isSwapPicked) setSwapSource(null)
              }}
              title="Gỡ tướng khỏi đội"
              aria-label="Gỡ tướng khỏi đội"
              className="absolute top-1 right-1 z-20 size-4.5 rounded bg-rose-950/90 border border-rose-400/50 text-rose-200 hover:bg-rose-700 grid place-items-center cursor-pointer"
            >
              <X className="size-2.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (isSlotLocked) return
              if (swapSource) {
                executeSwap(swapSource.area, swapSource.slot, "main", i)
                return
              }
              playSound("ui_click")
              setPickerSlot(pickerSlot === i ? null : i)
            }}
            className={cn(
              "min-h-[118px] rounded-md border transition-all p-1.5",
              isSlotLocked && "opacity-45 cursor-not-allowed border-[#f1e5c6]/14 bg-[#101822]/42",
              !isSlotLocked && "border-[#f1e5c6]/22 hover:border-[#f1e5c6]/50 bg-[#121a25]/52 hover:bg-[#192534]/60 cursor-pointer",
              pickerSlot === i && "border-[#f5e7c2] ring-2 ring-[#f5e7c2]/45",
              !isSlotLocked && swapSource && "border-emerald-300/70 hover:bg-emerald-400/12",
              !isSlotLocked && isDragTarget && "border-sky-300 ring-2 ring-sky-300/60 bg-sky-400/12 scale-[1.02]",
            )}
          >
            {isSlotLocked ? (
              <div className="h-full grid place-items-center text-[#9aa7b6]/70">
                <div className="text-center">
                  <Shield className="size-3.5 mx-auto mb-1 opacity-55" />
                  <p className="text-[10px]">Mở tầng {unlockStage}</p>
                </div>
              </div>
            ) : (
              <div className="h-full grid place-items-center text-[#c7d0da]/85">
                <div className="text-center">
                  <span aria-hidden className="block size-2.5 mx-auto mb-2 rotate-45 border border-[#f1e5c6]/42" />
                  <p className="text-[10.5px] font-medium tracking-wide">
                    {swapSource ? "Đặt vào đây" : `+ Ô ${i + 1}`}
                  </p>
                </div>
              </div>
            )}
          </button>
        )}

        {!isSlotLocked && owned && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleRowToggle(i)}
              title={isMelee ? "Cận chiến: chỉ hàng trước" : `Chuyển sang hàng ${row === "front" ? "sau" : "trước"}`}
              className={cn(
                "flex-1 text-[10px] rounded px-1 py-0.5 flex items-center justify-center gap-0.5 transition-colors font-medium whitespace-nowrap cursor-pointer",
                row === "front"
                  ? "bg-orange-500/20 border border-orange-500/50 text-orange-300"
                  : "bg-blue-500/20 border border-blue-500/50 text-blue-300",
                isMelee && "opacity-60 cursor-not-allowed",
              )}
            >
              {row === "front" ? (
                <><Swords className="size-2.5 shrink-0" /> Trước</>
              ) : (
                <><Crosshair className="size-2.5 shrink-0" /> Sau</>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                playSound("ui_click")
                setSwapSource(isSwapPicked ? null : { area: "main", slot: i })
              }}
              title="Đổi vị trí với ô khác"
              aria-label="Đổi vị trí"
              className={cn(
                "px-1.5 py-0.5 rounded border text-[10px] transition-colors cursor-pointer",
                isSwapPicked
                  ? "bg-amber-500/30 border-amber-400 text-amber-200"
                  : "bg-[#141724] border-[#c79a4b]/35 text-[#d7cfc0] hover:border-amber-400",
              )}
            >
              <ArrowLeftRight className="size-2.5" />
            </button>
          </div>
        )}
      </div>
    )
  }

  const stageTierDesc =
    currentStage <= 8 ? "Quái Thường · Khởi đầu"
    : currentStage <= 28 ? "Quái Hiếm xuất hiện"
    : currentStage <= 65 ? "Quái Sử Thi · Thử thách"
    : currentStage <= 115 ? "Huyền Thoại xuất hiện"
    : currentStage <= 180 ? "Thần Thoại & Tinh Tú"
    : currentStage <= 250 ? "Thiên Giới tràn ngập!"
    : "Hỗn Mang Nguyên Thủy"

  return (
    <div className="tab-workspace">
      {/* Compact Top Command Bar */}
      <RealmBanner
        theme="battle"
        compact
        title={`Tháp Aetheria · Tầng ${currentStage}`}
        subtitle={`${stageTierDesc} · Kỷ lục T${highestStage} · Phạt thua -${(50 + currentStage * 10).toLocaleString()}🪙`}
        icon={<Swords className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            {/* Event alert indicators */}
            {activeEvents.slice(0, 2).map(ae => (
              <span
                key={ae.eventId}
                className="text-[10px] font-semibold px-2 py-1 rounded-md border border-rose-400/50 bg-rose-950/75 text-rose-200"
              >
                {ae.eventId === "blood_moon" ? "🩸 Trăng Máu" : ae.eventId === "war_economy" ? "💣 Chiến Tranh" : ae.eventId === "black_market" ? "🕵️ Chợ Đen" : ae.eventId}
              </span>
            ))}

            {/* Stage Stepper — Frosted Mist Pill (Sample 2) */}
            <div className="btn-mist-pill flex items-center gap-0.5 p-0.5 h-8">
              <Button
                variant="ghost"
                size="icon"
                className="size-6.5 rounded-full text-[#f4e8c9] hover:bg-[#f1e5c6]/16 hover:text-[#fffaf0]"
                onClick={() => { playSound("ui_click"); dispatch({ type: "SET_STAGE", stage: currentStage - 1 }) }}
                disabled={currentStage <= 1}
                aria-label="Giảm tầng"
              >
                <ChevronDown className="size-3.5" />
              </Button>
              <span className="px-2 font-sans font-bold text-sm text-[#faf3e0] tabular-nums min-w-[60px] text-center">
                Tầng {currentStage}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="size-6.5 rounded-full text-[#f4e8c9] hover:bg-[#f1e5c6]/16 hover:text-[#fffaf0]"
                onClick={() => { playSound("ui_click"); dispatch({ type: "SET_STAGE", stage: currentStage + 1 }) }}
                disabled={currentStage >= clearedStage + 1}
                aria-label="Tăng tầng"
              >
                <ChevronUp className="size-3.5" />
              </Button>
            </div>

            <Button
              size="sm"
              className="btn-gold font-sans text-xs sm:text-sm font-bold tracking-[0.04em] px-4 h-8 gap-1.5"
              onClick={() => { playSound("ui_click"); startCombat() }}
              disabled={!hasTeam || !hasFront}
            >
              <Swords className="size-3.5" />
              <span>XUẤT TRẬN</span>
            </Button>

            <Button
              size="sm"
              className={cn(
                "font-sans text-xs font-bold tracking-[0.03em] h-8 px-3.5 rounded-full",
                canWatch && hasFront
                  ? "btn-cyan"
                  : "btn-mist-pill opacity-55 cursor-not-allowed"
              )}
              onClick={() => { if (canWatch && hasFront) { playSound("ui_click"); startWatchCombat() } }}
              disabled={!hasTeam || !canWatch || !hasFront}
            >
              <Eye className="size-3.5 mr-1" />
              XEM AI
            </Button>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {currentStage <= clearedStage ? (
            <span className="text-[10px] text-emerald-200 font-semibold">
              ✓ Đã chinh phục (Chơi lại thưởng ½ · AI khả dụng)
            </span>
          ) : currentStage === clearedStage + 1 ? (
            <span className="text-[10px] text-amber-200 font-semibold">
              ⚔ Tầng mới — thắng để mở tầng {currentStage + 1}
            </span>
          ) : (
            <span className="text-[10px] text-rose-200 font-semibold">
              🔒 Chinh phục tầng {clearedStage + 1} trước
            </span>
          )}
          {hasTeam && !hasFront && (
            <span className="text-[10px] text-amber-300 font-bold ml-2">
              ⚠ Cần ít nhất 1 tướng ở hàng trước!
            </span>
          )}
        </div>
      </RealmBanner>

      {/* 3-PANE HORIZONTAL TACTICAL ARENA */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
        {/* LEFT PANE: Campaign Diorama, Metrics, Streak & Synergies */}
        <div className="md:col-span-5 lg:col-span-3 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <IndieSceneCard
            art="worldMap"
            eyebrow="Hải Trình Chiến Dịch"
            title={`Ải ${currentStage} · ${stageTierDesc}`}
            subtitle={`Đã mở đến tầng ${clearedStage + 1} · Kỷ lục T${highestStage}`}
            heightClass="min-h-[104px] shrink-0"
          />

          <Card className="ornate-border shrink-0">
            <CardHeader className="py-2.5 px-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="font-fantasy text-sm flex items-center gap-1.5 text-[#e8cf97]">
                  <Trophy className="size-4 text-[#e2b154]" />
                  Chiến Dịch
                </CardTitle>
                <span className="text-[11px] font-bold text-[#7ab6e8] font-mono">
                  {teamHeroes.filter(Boolean).length}/{unlockedSlots} Tướng
                </span>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-2.5">
              <div className="grid grid-cols-3 divide-x divide-[#f1e5c6]/22 text-center border-y border-[#f1e5c6]/16 py-2 bg-[#121c28]/36">
                <Stat label="Thắng" value={battlesWon} tone="emerald" />
                <Stat label="Triệu Hồi" value={totalRolls} tone="cyan" />
                <Stat label="Đào Kho" value={totalDigs} tone="amber" />
              </div>

              {(() => {
                const activeTeamHeroes = heroes.filter(h => team.includes(h.uid))
                const playerAvgLv  = activeTeamHeroes.length > 0
                  ? activeTeamHeroes.reduce((s, h) => s + h.level, 0) / activeTeamHeroes.length : 1
                const enemyLv      = Math.max(1, Math.floor(currentStage * 1.3))
                const ratio        = enemyLv / playerAvgLv
                const isChallenge  = ratio >= 0.75
                const pct          = Math.round(ratio * 100)

                const isSameStage  = currentStage === streakLastStage
                const newSameCount = isSameStage ? streakSameStageCount + 1 : 1
                const farmWarning  = isSameStage && newSameCount >= 2
                const isFarming    = newSameCount > 2

                const breakReason: string | null =
                  !isChallenge ? `Tầng quá dễ (địch cấp ${Math.round(enemyLv)} / ta cấp ${Math.round(playerAvgLv)} — ${pct}%)` :
                  isFarming ? `Đánh lại tầng ${currentStage} quá 2 lần liên tiếp` :
                  null

                const willBreak = breakReason !== null && winStreak > 0

                return (
                  <div className="space-y-1.5">
                    <div className={cn(
                      "rounded-lg px-2.5 py-2 text-[10px] border space-y-0.5",
                      willBreak
                        ? "border-rose-400/55 bg-rose-500/15 text-rose-200"
                        : breakReason
                        ? "border-slate-500/40 bg-slate-800/45 text-slate-300"
                        : farmWarning && winStreak > 0
                        ? "border-amber-400/55 bg-amber-500/15 text-amber-200"
                        : isChallenge
                        ? "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
                        : "border-slate-500/40 bg-slate-800/45 text-slate-300",
                    )}>
                      <div className="flex items-center justify-between gap-1 font-bold">
                        <span>
                          {willBreak ? "💔 Sẽ MẤT chuỗi!" :
                           breakReason && winStreak === 0 ? "⛔ Không tính chuỗi thắng" :
                           farmWarning && winStreak > 0 ? "⚠️ Lần đánh lại cuối!" :
                           "✅ Tầng tính chuỗi thắng"}
                        </span>
                        <span className="font-mono opacity-85">{pct}%</span>
                      </div>
                      {breakReason && <div className="opacity-85">{breakReason}</div>}
                    </div>

                    {(winStreak > 0 || perfectStreak > 0) && (
                      <div className="grid grid-cols-2 gap-1.5">
                        {winStreak >= 1 && (
                          <div className={cn("rounded-lg border px-2 py-1.5 text-center border-amber-400/50 bg-amber-500/15 text-amber-200", willBreak && "opacity-50 line-through")}>
                            <div className="font-bold text-xs">🔥 Chuỗi ×{winStreak}</div>
                            <div className="text-[10px] opacity-85">
                              {winStreak >= 18 ? "×2.60🪙" : winStreak >= 12 ? "×2.00🪙" : winStreak >= 8 ? "×1.60🪙" : winStreak >= 5 ? "×1.30🪙" : `${5 - winStreak} nữa → +30%`}
                            </div>
                          </div>
                        )}
                        {perfectStreak >= 1 && (
                          <div className={cn("rounded-lg border px-2 py-1.5 text-center border-cyan-400/50 bg-cyan-500/15 text-cyan-200", willBreak && "opacity-50")}>
                            <div className="font-bold text-xs">⭐ Hoàn hảo ×{perfectStreak}</div>
                            <div className="text-[10px] opacity-85">
                              {perfectStreak >= 5 ? `+${Math.floor(perfectStreak / 5)}💎` : `${5 - perfectStreak} nữa → 💎`}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })()}
            </CardContent>
          </Card>

          <Card className="ornate-border border-emerald-400/35">
            <CardHeader className="py-2.5 px-3">
              <CardTitle className="font-fantasy flex items-center gap-1.5 text-sm text-emerald-200">
                <Sparkles className="size-4 text-emerald-300" />
                Hệ Tộc ({synergies.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 space-y-2">
              {synergies.length === 0 && (
                <p className="text-[11px] text-slate-300/75 italic">
                  Ghép 2+ tướng cùng tộc hoặc vai trò để kích hoạt cộng hưởng đội hình.
                </p>
              )}
              {synergies.map((s) => {
                const def = SYNERGY_BY_TRAIT[s.trait as Trait]
                return (
                  <div key={s.trait} className="rounded-lg border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-transparent p-2">
                    <div className="flex items-center justify-between">
                      <span className="font-sans font-bold text-xs text-amber-300">{def.name} ×{s.count}</span>
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                        Bậc {def.tiers.findIndex((t) => t === s.tier) + 1}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-200/85 mt-0.5 leading-snug">{s.tier.description}</p>
                  </div>
                )
              })}
              {allCounts.length > synergies.length && (
                <div className="border-t border-sky-400/20 pt-1.5">
                  <p className="text-[10px] uppercase tracking-wider text-sky-300/80 font-bold mb-1">Gần kích hoạt</p>
                  <div className="flex flex-wrap gap-1">
                    {allCounts
                      .filter(([t, c]) => c < 2 || !synergies.find((s) => s.trait === t))
                      .slice(0, 6)
                      .map(([t, c]) => (
                        <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200">
                          {TRAIT_LABEL[t as keyof typeof TRAIT_LABEL]} ×{c}
                        </span>
                      ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* CENTER PANE: Horizontal Left-to-Right Formation & Reserve Bench */}
        <Card className="md:col-span-7 lg:col-span-5 xl:col-span-6 ornate-border flex flex-col lg:min-h-0 lg:overflow-hidden">
          <CardHeader className="py-2.5 px-3.5 border-b border-[#f1e5c6]/20 shrink-0 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-[#f1e5c6]/16 pb-1.5">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => { playSound("ui_click"); setFormationView("main"); setSwapSource(null) }}
                  className={cn(
                    "pb-1.5 -mb-[7px] text-xs sm:text-[13px] font-sans font-bold border-b-2 transition-colors cursor-pointer",
                    formationView === "main"
                      ? "border-[#f4e7c5] text-[#fcf6e4]"
                      : "border-transparent text-[#bac4d0] hover:text-[#f5eedc]",
                  )}
                >
                  Đội Hình Chính ({teamHeroes.filter(Boolean).length}/{unlockedSlots})
                </button>
                <button
                  type="button"
                  onClick={() => { playSound("ui_click"); setFormationView("reserve"); setSwapSource(null) }}
                  className={cn(
                    "pb-1.5 -mb-[7px] text-xs sm:text-[13px] font-sans font-bold border-b-2 transition-colors cursor-pointer",
                    formationView === "reserve"
                      ? "border-[#7ab6e8] text-[#e4f1fc]"
                      : "border-transparent text-[#bac4d0] hover:text-[#f5eedc]",
                  )}
                >
                  Hàng Dự Bị ({reserveHeroes.filter(Boolean).length}/4)
                </button>
              </div>

              {formationView === "main" && (
                <div className="flex flex-wrap items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6.5 px-2 text-[11px] rounded-full text-[#f2e2b8] hover:bg-[#f1e5c6]/12 hover:text-[#fff9ea]"
                    onClick={() => handleAutoArrangeRowsAndFill(true)}
                    disabled={heroes.length === 0}
                    title="Tự động điền ô trống bằng tướng đang lọc/xếp tốt nhất và xếp hàng Trước/Sau hợp lý"
                  >
                    <Wand2 className="size-3 mr-1" />
                    Tự xếp đội hình
                  </Button>
                  {hasTeam && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6.5 px-2 text-[11px] rounded-full text-[#a6d4f4] hover:bg-[#8ec8f2]/12 hover:text-[#def1ff]"
                      onClick={() => handleAutoArrangeRowsAndFill(false)}
                      title="Sắp xếp lại hàng Trước/Sau cho các tướng hiện có trong đội"
                    >
                      <ArrowLeftRight className="size-3 mr-1" />
                      Tối ưu hàng
                    </Button>
                  )}
                  {hasTeam && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6.5 px-2 text-[11px] rounded-full text-[#f2a49a] hover:bg-rose-400/12 hover:text-rose-100"
                      onClick={handleClearTeam}
                      title="Xóa hết tướng khỏi đội hình chính"
                    >
                      <Trash2 className="size-3 mr-1" />
                      Xóa hết
                    </Button>
                  )}
                </div>
              )}
            </div>

            {swapSource ? (
              <div className="flex items-center justify-between w-full gap-2 rounded-md border border-amber-400/60 bg-amber-500/15 px-2.5 py-1 text-[10.5px] text-amber-200">
                <span>
                  ⇄ Đổi vị trí <strong>{swapSource.area === "main" ? `Ô ${swapSource.slot + 1}` : `Dự bị #${swapSource.slot + 1}`}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSwapSource(null)}
                  className="px-1.5 py-0.5 rounded bg-amber-950/60 border border-amber-400/40 text-[10px] hover:bg-amber-900 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            ) : formationView === "main" && nextUnlockStage !== null ? (
              <p className="text-[10.5px] text-[#b9b4aa]">Slot {unlockedSlots + 1} mở sau tầng {nextUnlockStage}</p>
            ) : null}
          </CardHeader>

          <CardContent className="p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto space-y-2.5">
            {formationView === "main" ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {/* BACK ROW (Left column facing right) */}
                  <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#9acde8]/55 bg-[#121c28]/42 p-2.5 flex flex-col">
                    <p className="text-[10px] text-[#b4dbf4] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                      <Crosshair className="size-3 text-[#8ec8ee]" /> Hàng Sau
                      <span className="ml-auto font-normal normal-case tracking-normal text-[#9bc9e8]/80">Đánh 30%</span>
                    </p>
                    <div className="grid grid-cols-3 gap-2 min-h-[118px] flex-1">
                      {backSlots.map(i => <SlotCard key={i} i={i} />)}
                      {backSlots.length === 0 && (
                        <p className="col-span-3 text-center text-xs text-[#b4bfcc]/75 py-8 italic">
                          Chưa có tướng ở hàng sau
                        </p>
                      )}
                    </div>
                  </div>

                  {/* FRONT ROW (Right column facing enemy) */}
                  <div className={cn("rounded-md border p-2.5 flex flex-col", hasTeam && !hasFront ? "border-[#ecd9a8]/65 bg-[#e2b154]/12" : "border-[#f1e5c6]/14 border-t-[#ecd9a8]/58 bg-[#121c28]/42")}>
                    <p className="text-[10px] text-[#f3e5c0] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1.5">
                      <Swords className="size-3 text-[#ecd8a4]" /> Hàng Trước
                      {hasTeam && !hasFront && (
                        <span className="ml-1 text-[#f3d98b] normal-case tracking-normal font-semibold">⚠ Cần ≥1!</span>
                      )}
                      <span className="ml-auto font-normal normal-case tracking-normal text-[#eadbb2]/80">Đánh 70%</span>
                    </p>
                    <div className="grid grid-cols-3 gap-2 min-h-[118px] flex-1">
                      {frontSlots.map(i => <SlotCard key={i} i={i} />)}
                      {frontSlots.length === 0 && (
                        <p className={cn("col-span-3 text-center text-xs py-8 italic", hasTeam ? "text-[#f2da92]/90" : "text-[#b4bfcc]/75")}>
                          {hasTeam ? "⚠ Hàng trước trống!" : "Chưa có tướng ở hàng trước"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Main Picker */}
                {pickerSlot !== null ? (() => {
                  const MAX_LEVEL_GAP = 20
                  const existingTeamHeroes = team
                    .map((id, i) => i === pickerSlot ? null : id ? heroes.find(x => x.uid === id) ?? null : null)
                    .filter(Boolean) as typeof heroes
                  const pickerCandidates = filteredHeroes.filter(
                    h => !(teamReserve.includes(h.uid) && team[pickerSlot] !== h.uid),
                  )
                  return (
                    <div className="p-2.5 rounded-xl bg-[#121624] border border-[#c79a4b]/50 space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <p className="font-sans font-bold text-xs sm:text-sm text-[#f5eedc]">
                            Chọn tướng cho Ô {pickerSlot + 1}
                          </p>
                          <span className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded font-semibold",
                            teamRows[pickerSlot] === "front"
                              ? "bg-orange-500/20 text-orange-300 border border-orange-400/40"
                              : "bg-blue-500/20 text-blue-300 border border-blue-400/40",
                          )}>
                            {teamRows[pickerSlot] === "front" ? "Hàng trước" : "Hàng sau"}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {team[pickerSlot] && (
                            <Button size="sm" variant="outline" className="h-6 px-2 text-xs"
                              onClick={() => { playSound("ui_click"); dispatch({ type: "SET_TEAM_SLOT", slot: pickerSlot, uid: null }) }}>
                              Bỏ trống
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-emerald-300 hover:bg-emerald-500/15" onClick={() => { playSound("ui_click"); setPickerSlot(null) }}>
                            <Check className="size-3 mr-1" />
                            Xong
                          </Button>
                        </div>
                      </div>

                      <HeroFilterBar
                        value={heroFilter}
                        onChange={setHeroFilter}
                        totalCount={heroes.length}
                        matchedCount={pickerCandidates.length}
                        availableOrigins={availableOrigins}
                      />

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[320px] overflow-y-auto pr-1">
                        {pickerCandidates.length === 0 && (
                          <p className="col-span-full text-center text-xs text-muted-foreground py-6">
                            {heroes.length === 0 ? "Chưa có anh hùng nào." : "Không có tướng nào khớp bộ lọc hiện tại."}
                          </p>
                        )}
                        {pickerCandidates.map((h) => {
                          const tpl = HEROES_BY_ID[h.templateId]
                          const inSlotIdx = team.indexOf(h.uid)
                          const isCurrentSlot = inSlotIdx === pickerSlot
                          const inOtherMainSlot = inSlotIdx !== -1 && !isCurrentSlot
                          const willAutoFront = tpl?.range === "melee" && teamRows[pickerSlot] === "back"
                          const levelGapViolator = existingTeamHeroes.find(existing => Math.abs(existing.level - h.level) > MAX_LEVEL_GAP)
                          const hasLevelGap = !!levelGapViolator && !inOtherMainSlot
                          const equipCount = getHeroEquipCount(h)
                          return (
                            <div key={h.uid} className={cn("relative content-auto", hasLevelGap && "opacity-50")}>
                              <HeroCard
                                hero={h}
                                compact
                                showStats={false}
                                selected={isCurrentSlot}
                                onClick={() => {
                                  if (!hasLevelGap) {
                                    handlePickHeroForMainSlot(pickerSlot, h.uid)
                                  }
                                }}
                              />
                              <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-1 pointer-events-none">
                                {equipCount > 0 && (
                                  <span className={cn(
                                    "px-1 py-0.2 rounded text-[10px] font-bold font-mono border",
                                    equipCount === 3
                                      ? "bg-emerald-950/95 border-emerald-400/60 text-emerald-300"
                                      : "bg-amber-950/95 border-amber-400/50 text-amber-200",
                                  )}>
                                    ⚙{equipCount}/3
                                  </span>
                                )}
                                {inOtherMainSlot && (
                                  <span className="px-1 py-0.2 rounded text-[10px] font-bold bg-sky-950/95 border border-sky-400/60 text-sky-200">
                                    ⇄ Ô {inSlotIdx + 1}
                                  </span>
                                )}
                              </div>
                              {willAutoFront && !hasLevelGap && (
                                <div className="mt-0.5 text-center pointer-events-none">
                                  <span className="text-[10px] text-orange-300 font-medium">⚔ Tự xếp hàng trước</span>
                                </div>
                              )}
                              {hasLevelGap && (
                                <div className="absolute inset-0 flex items-end justify-center rounded-xl cursor-not-allowed">
                                  <div className="w-full bg-red-950/90 rounded-b-xl px-1 py-0.5 text-center">
                                    <p className="text-[10px] text-red-300">Chênh {Math.abs((levelGapViolator?.level ?? 0) - h.level)} cấp</p>
                                  </div>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })() : (
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs shrink-0 border-[#c79a4b]/45 text-[#e8cf97]"
                      onClick={() => {
                        playSound("ui_click")
                        const maxSlots = unlockedSlots
                        const firstEmpty = team.findIndex((id, idx) => idx < maxSlots && !id)
                        setPickerSlot(firstEmpty >= 0 ? firstEmpty : 0)
                      }}
                    >
                      <Search className="size-3 mr-1" />
                      Chọn tướng
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#9acde8]/55 bg-[#121c28]/42 p-2.5">
                    <p className="text-[10px] text-[#b4dbf4] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1">
                      <Crosshair className="size-3 text-[#8ec8ee]" /> Dự Bị Hàng Sau (2)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[2, 3].map(i => <ReserveSlotCard key={i} i={i} />)}
                    </div>
                  </div>
                  <div className="rounded-md border border-[#f1e5c6]/14 border-t-[#ecd9a8]/58 bg-[#121c28]/42 p-2.5">
                    <p className="text-[10px] text-[#f3e5c0] font-semibold uppercase tracking-[0.14em] mb-2 flex items-center gap-1">
                      <Swords className="size-3 text-[#ecd8a4]" /> Dự Bị Hàng Trước (2)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {[0, 1].map(i => <ReserveSlotCard key={i} i={i} />)}
                    </div>
                  </div>
                </div>



                {reservePickerSlot !== null && (() => {
                  const reserveCandidates = filteredHeroes.filter(
                    h => !allTeamUids.has(h.uid) || teamReserve[reservePickerSlot] === h.uid,
                  )
                  return (
                    <div className="p-2.5 rounded-md bg-[#14202e]/78 border border-[#f1e5c6]/32 space-y-2.5">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <p className="font-sans font-bold text-xs sm:text-sm text-[#f5eedc]">
                          Chọn tướng dự bị — {reserveSlotLabel(reservePickerSlot)}
                        </p>
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" className="h-6 px-2 text-xs"
                            onClick={() => { playSound("ui_click"); setReserveSlot(reservePickerSlot, null); setReservePickerSlot(null) }}>
                            Bỏ trống
                          </Button>
                          <Button size="sm" variant="ghost" className="h-6 px-2 text-xs text-emerald-300" onClick={() => { playSound("ui_click"); setReservePickerSlot(null) }}>
                            <Check className="size-3 mr-1" />
                            Xong
                          </Button>
                        </div>
                      </div>

                      <HeroFilterBar
                        value={heroFilter}
                        onChange={setHeroFilter}
                        totalCount={heroes.length}
                        matchedCount={reserveCandidates.length}
                        availableOrigins={availableOrigins}
                      />

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[300px] overflow-y-auto pr-1">
                        {reserveCandidates.length === 0 && (
                          <p className="col-span-full text-center text-xs text-muted-foreground py-6">
                            {heroes.length === 0 ? "Chưa có anh hùng nào." : "Không có tướng dự bị phù hợp bộ lọc."}
                          </p>
                        )}
                        {reserveCandidates.map((h) => {
                          const tpl = HEROES_BY_ID[h.templateId]
                          const willAutoFront = tpl?.range === "melee" && reservePickerSlot >= 2
                          const equipCount = getHeroEquipCount(h)
                          return (
                            <div key={h.uid} className="relative">
                              <HeroCard
                                hero={h}
                                compact
                                showStats={false}
                                selected={teamReserve[reservePickerSlot] === h.uid}
                                onClick={() => { playSound("item_equip"); setReserveSlot(reservePickerSlot, h.uid); setReservePickerSlot(null) }}
                              />
                              {equipCount > 0 && (
                                <span className={cn(
                                  "absolute top-1.5 right-1.5 z-20 px-1 py-0.2 rounded text-[10px] font-bold font-mono border pointer-events-none",
                                  equipCount === 3
                                    ? "bg-emerald-950/95 border-emerald-400/60 text-emerald-300"
                                    : "bg-amber-950/95 border-amber-400/50 text-amber-200",
                                )}>
                                  ⚙{equipCount}/3
                                </span>
                              )}
                              {willAutoFront && (
                                <div className="mt-0.5 text-center pointer-events-none">
                                  <p className="text-[10px] text-orange-300">⚔ Tự xếp dự bị trước</p>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })()}
              </>
            )}
          </CardContent>
        </Card>

        {/* RIGHT PANE: Enemy Scout & Tactical Analysis */}
        <div className="md:col-span-12 lg:col-span-4 xl:col-span-3 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <EnemyPreviewPanel stage={currentStage} scoutedStage={scoutedStage} />
          {cachedEnemyTeam && <TacticalAnalysisPanel stage={currentStage} />}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, tone = "amber" }: { label: string; value: number | string; tone?: "emerald" | "cyan" | "amber" }) {
  const toneMap = {
    emerald: "text-[#8bdcb2]",
    cyan:    "text-[#95ccf4]",
    amber:   "text-[#f6e8c2]",
  }[tone]
  return (
    <div className="py-1 px-2">
      <p className="text-[10px] uppercase tracking-[0.12em] text-[#bac4d0]/88 font-medium">{label}</p>
      <p className={cn("font-mono font-bold text-lg tabular-nums mt-0.5 leading-tight", toneMap)}>{value}</p>
    </div>
  )
}
