"use client"

import { useEffect, useState, useRef, useMemo } from "react"
import { createPortal } from "react-dom"
import type { Rarity } from "@/lib/game/types"
import { RARITY_LABEL, RARITY_ORDER, RARITY_TEXT_CLASS } from "@/lib/game/data/rarity"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { ItemArtwork } from "@/components/game/item-artwork"
import { INDIE_ART } from "@/components/game/indie-art"
import { cn } from "@/lib/utils"
import { getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { useSound } from "@/hooks/use-sound"
import {
  GemSingleCathedralReveal,
  GemTenCathedralReveal,
} from "@/components/game/gem-single-summon-cutscene"
import { GoldTavernSingleReveal } from "@/components/game/gold-single-summon-cutscene"
import { GoldTavernTenReveal } from "@/components/game/gold-ten-summon-cutscene"
import { Sparkles, X, ChevronRight, Feather, Skull, Gem, Pickaxe, FastForward, Star } from "lucide-react"

// ─── Types ────────────────────────────────────────────────────────────────────
export interface RollResult {
  id: string
  name: string
  rarity: Rarity
  avatarSrc?: string
}

interface Props {
  results: RollResult[]
  onClose: () => void
  mode: "hero" | "shard" | "dig"
  bannerSource?: "gem" | "gold"
  rollCount?: 1 | 10
  onSceneReady?: () => void
}

// ─── Rarity config ────────────────────────────────────────────────────────────
const RARITY_GLOW: Record<Rarity, string> = {
  common:       "rgba(148,163,184,0.40)",
  rare:         "rgba(56,189,248,0.65)",
  epic:         "rgba(168,85,247,0.72)",
  legendary:    "rgba(251,191,36,0.82)",
  mythic:       "rgba(244,63,94,0.85)",
  celestial:    "rgba(34,211,238,0.88)",
  transcendent: "rgba(217,70,239,0.92)",
  divine:       "rgba(253,224,71,0.95)",
  primordial:   "rgba(251,113,133,0.98)",
}

const RARITY_HEX: Record<Rarity, string> = {
  common: "#94a3b8",
  rare: "#38bdf8",
  epic: "#c084fc",
  legendary: "#fbbf24",
  mythic: "#fb7185",
  celestial: "#22d3ee",
  transcendent: "#e879f9",
  divine: "#fde047",
  primordial: "#f43f5e",
}

const RARITY_BG: Record<Rarity, string> = {
  common:       "from-[#222636]/95 to-[#131624]",
  rare:         "from-[#1b2d47]/90 to-[#131624]",
  epic:         "from-[#2c1d42]/90 to-[#131624]",
  legendary:    "from-[#3b2912]/90 to-[#191521]",
  mythic:       "from-[#3f161e]/90 to-[#1b131d]",
  celestial:    "from-[#163447]/90 to-[#121826]",
  transcendent: "from-[#381b44]/90 to-[#191426]",
  divine:       "from-[#423212]/90 to-[#1c171f]",
  primordial:   "from-[#44131d]/90 to-[#191119]",
}

const RARITY_BORDER: Record<Rarity, string> = {
  common:       "border-slate-500/45",
  rare:         "border-sky-400/75",
  epic:         "border-purple-400/80",
  legendary:    "border-amber-400/90",
  mythic:       "border-rose-400/90",
  celestial:    "border-cyan-300/90",
  transcendent: "border-fuchsia-300/95",
  divine:       "border-yellow-200/95",
  primordial:   "border-rose-300/95",
}

const IS_RARE = (r: Rarity) =>
  ["legendary", "mythic", "celestial", "transcendent", "divine", "primordial"].includes(r)

function getBestRarity(results: RollResult[]): Rarity {
  let best: Rarity = "common"
  let bestIdx = 0
  for (const r of results) {
    const idx = RARITY_ORDER.indexOf(r.rarity)
    if (idx > bestIdx) {
      bestIdx = idx
      best = r.rarity
    }
  }
  return best
}

// ─── Particle system ──────────────────────────────────────────────────────────
function Particles({ rarity, active }: { rarity: Rarity; active: boolean }) {
  const dots = useMemo(() => {
    const count = rarity === "celestial" || rarity === "divine" || rarity === "primordial" ? 24 : rarity === "mythic" ? 18 : 14
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      x: `${10 + ((i * 37) % 80)}%`,
      y: `${12 + ((i * 53) % 76)}%`,
      dx: `${((i % 7) - 3) * 24}px`,
      dy: `${-25 - ((i * 19) % 75)}px`,
      delay: `${(i % 6) * 0.08}s`,
      dur: `${0.65 + (i % 4) * 0.16}s`,
      size: `${3 + (i % 4)}px`,
    }))
  }, [rarity])

  if (!active || !IS_RARE(rarity)) return null
  const color = RARITY_HEX[rarity] ?? "#fbbf24"
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-xl" aria-hidden>
      {dots.map((p) => (
        <div
          key={p.id}
          className="roll-particle"
          style={
            {
              "--p-color": color,
              "--p-x": p.x,
              "--p-y": p.y,
              "--p-dx": p.dx,
              "--p-dy": p.dy,
              "--p-delay": p.delay,
              "--p-dur": p.dur,
              "--p-size": p.size,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  )
}

function LightningFlash({ rarity }: { rarity: Rarity }) {
  if (!IS_RARE(rarity)) return null
  return <div className={cn("roll-lightning", `roll-lightning--${rarity}`)} aria-hidden />
}

// ─── Fullscreen Gacha Meteor / Wish Cutscene ─────────────────────────────────
function GachaWishCutscene({
  bestRarity,
  count,
  onComplete,
}: {
  bestRarity: Rarity
  count: number
  onComplete: () => void
}) {
  const [stage, setStage] = useState<"meteor" | "impact" | "beam">("meteor")
  const { playSound } = useSound()
  const hex = RARITY_HEX[bestRarity] ?? "#38bdf8"
  const isHigh = IS_RARE(bestRarity)
  const isEpic = bestRarity === "epic"

  useEffect(() => {
    playSound("gacha_meteor")
    const t1 = setTimeout(() => {
      setStage("impact")
      playSound("gacha_burst")
    }, 760)
    const t2 = setTimeout(() => {
      setStage("beam")
      if (isHigh) playSound("gacha_rare")
    }, 1120)
    const t3 = setTimeout(() => onComplete(), 1680)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      clearTimeout(t3)
    }
  }, [onComplete, playSound, isHigh])

  const meteorGradient = isHigh
    ? `linear-gradient(90deg, transparent 0%, ${hex} 55%, #ffffff 100%)`
    : isEpic
    ? "linear-gradient(90deg, transparent 0%, #a855f7 55%, #f5d0fe 100%)"
    : "linear-gradient(90deg, transparent 0%, #38bdf8 55%, #e0f2fe 100%)"

  return (
    <div
      onClick={onComplete}
      className="fixed inset-0 z-[210] bg-[#10131e] overflow-hidden select-none cursor-pointer flex items-center justify-center"
    >
      {/* Illustrated Astral Shrine panoramic art */}
      <img
        src={INDIE_ART.tavernAltar}
        alt="Đền Đài Triệu Hồi Tinh Tú"
        referrerPolicy="no-referrer"
        className={cn(
          "absolute inset-0 w-full h-full object-cover transition-all duration-700",
          stage === "meteor" ? "scale-105 opacity-75" : stage === "impact" ? "scale-115 opacity-95 brightness-125" : "scale-110 opacity-85",
        )}
      />

      {/* Dynamic rarity radial wash */}
      <div
        aria-hidden
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background:
            stage === "meteor"
              ? "radial-gradient(circle at 50% 58%, rgba(226,177,84,0.20), rgba(14,16,26,0.82) 72%)"
              : `radial-gradient(circle at 50% 50%, ${hex}aa 0%, rgba(18,20,32,0.65) 45%, rgba(12,14,22,0.92) 85%)`,
        }}
      />

      {/* Skip button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onComplete()
        }}
        className="absolute top-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-xl border border-amber-300/60 bg-black/70 px-3.5 py-2 text-xs font-sans font-bold text-amber-200 hover:bg-amber-500/25 backdrop-blur-sm cursor-pointer"
      >
        <FastForward className="size-3.5" />
        Bỏ Qua
      </button>

      {/* Center Summon Astrolabe Target */}
      <div className="relative z-10 flex items-center justify-center">
        <div
          className="relative w-36 h-36 sm:w-52 sm:h-52 [@media(max-height:500px)]:!w-32 [@media(max-height:500px)]:!h-32 flex items-center justify-center"
          style={{ filter: `drop-shadow(0 0 36px ${hex})` }}
        >
          <div
            aria-hidden
            className="absolute inset-0 rounded-full border-2 border-dashed summon-vortex-spin opacity-80"
            style={{ borderColor: hex }}
          />
          <div
            aria-hidden
            className="absolute inset-4 sm:inset-5 rounded-full border border-amber-200/70 summon-vortex-spin-r opacity-75"
          />
          <div
            aria-hidden
            className={cn(
              "absolute inset-8 sm:inset-10 rounded-full transition-all duration-300",
              stage !== "meteor" ? "scale-125" : "scale-95",
            )}
            style={{
              background: `radial-gradient(circle, #ffffff 0%, ${hex} 48%, transparent 76%)`,
              opacity: stage === "meteor" ? 0.55 : 0.95,
            }}
          />
          <Gem className="relative z-10 size-9 sm:size-12 [@media(max-height:500px)]:!size-8 text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.95)]" />
        </div>
      </div>

      {/* Shooting Star / Meteor Streak */}
      {stage === "meteor" && (
        <div
          aria-hidden
          className="absolute left-1/2 top-1/2 pointer-events-none z-20"
          style={{ animation: "kf-gacha-meteor 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards" }}
        >
          <div
            className="w-48 sm:w-80 h-2.5 rounded-full relative"
            style={{
              background: meteorGradient,
              boxShadow: `0 0 34px 8px ${hex}, 0 0 70px 16px ${hex}88`,
            }}
          >
            <div className="absolute right-0 top-1/2 -translate-y-1/2 size-6 sm:size-7 rounded-full bg-white shadow-[0_0_40px_14px_#ffffff]" />
          </div>
        </div>
      )}

      {/* Impact Shockwave + Pillar Beam */}
      {stage !== "meteor" && (
        <>
          <div
            aria-hidden
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-36 sm:size-44 rounded-full border-4 pointer-events-none z-20"
            style={{
              borderColor: hex,
              boxShadow: `0 0 60px ${hex}`,
              animation: "kf-gacha-shockwave 0.75s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            }}
          />
          <div
            aria-hidden
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-64 sm:w-[28rem] pointer-events-none z-20"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${hex}18 18%, ${hex}55 36%, ${hex}bb 46%, #ffffff 50%, ${hex}bb 54%, ${hex}55 64%, ${hex}18 82%, transparent 100%)`,
              animation: "kf-gacha-beam 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            }}
          />
          <div
            aria-hidden
            className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-12 sm:w-16 pointer-events-none z-20"
            style={{
              background: `linear-gradient(90deg, transparent 0%, ${hex}aa 25%, #ffffff 50%, ${hex}aa 75%, transparent 100%)`,
              animation: "kf-gacha-beam 0.65s cubic-bezier(0.16, 1, 0.3, 1) forwards",
            }}
          />
        </>
      )}

      {/* Whiteout Flash at end of beam */}
      {stage === "beam" && (
        <div
          aria-hidden
          className="absolute inset-0 bg-white/85 pointer-events-none z-25"
          style={{ animation: "kf-gacha-flash 0.55s ease-out forwards" }}
        />
      )}

      {/* Bottom Wish Banner */}
      <div className="absolute bottom-3 sm:bottom-6 inset-x-4 text-center z-20 pointer-events-none">
        <p
          className="font-fantasy text-lg sm:text-2xl font-black tracking-wide drop-shadow-[0_3px_14px_rgba(0,0,0,0.95)]"
          style={{ color: isHigh ? hex : "#fde68a" }}
        >
          {isHigh
            ? `✨ Ánh Sao ${RARITY_LABEL[bestRarity]} Giáng Lâm!`
            : `Đang Triệu Hồi ×${count} Anh Hùng`}
        </p>
        <p className="text-[11px] sm:text-xs text-slate-200/80 mt-0.5 sm:mt-1">
          Nhấn bất kỳ đâu để mở kết quả ngay
        </p>
      </div>
    </div>
  )
}

// ─── Single card reveal (in Multi-pull grid) ─────────────────────────────────
function RevealCard({
  result,
  revealed,
  index,
  onReveal,
}: {
  result: RollResult
  revealed: boolean
  index: number
  onReveal: () => void
}) {
  const isRare = IS_RARE(result.rarity)
  const [showParticles, setShowParticles] = useState(false)
  const [showLightning, setShowLightning] = useState(false)
  const [imgErr, setImgErr] = useState(false)

  useEffect(() => {
    if (revealed && isRare) {
      setShowLightning(true)
      const t1 = setTimeout(() => setShowLightning(false), 550)
      const t2 = setTimeout(() => setShowParticles(true), 80)
      const t3 = setTimeout(() => setShowParticles(false), 1700)
      return () => {
        clearTimeout(t1)
        clearTimeout(t2)
        clearTimeout(t3)
      }
    }
  }, [revealed, isRare])

  return (
    <button
      type="button"
      className={cn(
        "roll-card relative rounded-xl border-2 overflow-hidden cursor-pointer select-none",
        "transition-transform duration-200 active:scale-95 hover:-translate-y-0.5",
        revealed
          ? [RARITY_BORDER[result.rarity], `bg-gradient-to-b ${RARITY_BG[result.rarity]}`, "roll-card-flip-in"]
          : "border-[#c79a4b]/45 bg-gradient-to-b from-[#202436] to-[#131624] roll-card--hidden",
        revealed && isRare && "roll-card--rare",
      )}
      style={{
        animationDelay: !revealed ? `${Math.min(index, 20) * 35}ms` : undefined,
        ...(revealed && isRare
          ? { boxShadow: `0 0 28px ${RARITY_GLOW[result.rarity]}, 0 0 8px ${RARITY_GLOW[result.rarity]}` }
          : {}),
      }}
      onClick={!revealed ? onReveal : undefined}
      aria-label={revealed ? result.name : "Nhấn để lật"}
    >
      {/* Back face (unrevealed) */}
      {!revealed && (
        <div className="roll-card-back flex flex-col items-center justify-center h-full gap-1.5 p-2 relative">
          <div
            className="absolute inset-1.5 rounded-lg border pointer-events-none"
            style={{ borderColor: isRare ? `${RARITY_HEX[result.rarity]}88` : "rgba(226,177,84,0.32)" }}
          />
          <div
            className="size-8 rounded-full border flex items-center justify-center"
            style={{
              borderColor: isRare ? RARITY_HEX[result.rarity] : "rgba(226,177,84,0.5)",
              background: isRare ? `${RARITY_HEX[result.rarity]}28` : "rgba(226,177,84,0.16)",
              boxShadow: isRare ? `0 0 14px ${RARITY_HEX[result.rarity]}66` : undefined,
            }}
          >
            <Sparkles className="size-4 text-[#e2b154]" />
          </div>
          <span className="text-[10px] text-[#e8cf97] font-sans font-semibold tracking-wide">Lật Thẻ</span>
        </div>
      )}

      {/* Revealed face */}
      {revealed && (
        <div className="roll-card-front flex flex-col items-center justify-between gap-1 p-2 h-full relative">
          {showLightning && <LightningFlash rarity={result.rarity} />}
          <Particles rarity={result.rarity} active={showParticles} />
          {isRare && <div aria-hidden className="absolute inset-0 item-holo-sweep pointer-events-none" />}

          {result.avatarSrc && !imgErr ? (
            <div className={cn("roll-avatar", "roll-avatar--in", isRare && "roll-avatar--rare")}>
              <img
                src={result.avatarSrc}
                alt={result.name}
                referrerPolicy="no-referrer"
                onError={() => setImgErr(true)}
                className={getHeroAvatarImgClass(result.id)}
              />
            </div>
          ) : (
            <div
              className={cn(
                "roll-avatar roll-avatar--placeholder flex items-center justify-center text-xl",
                "roll-avatar--in",
                isRare && "roll-avatar--rare",
              )}
            >
              {result.name.slice(0, 1)}
            </div>
          )}

          <span
            className={cn(
              "roll-rarity-badge font-sans text-[10px] font-bold tracking-wide uppercase px-1.5 py-0.5 rounded bg-black/50",
              RARITY_TEXT_CLASS[result.rarity],
              "roll-badge--in",
            )}
          >
            {RARITY_LABEL[result.rarity]}
          </span>

          <span className="text-[10px] text-center leading-tight font-semibold text-white px-0.5 line-clamp-2 roll-name--in">
            {result.name}
          </span>
        </div>
      )}
    </button>
  )
}

// ─── Multi-result grid view (Landscape-friendly 5-col deck) ────────────────────
function MultiReveal({ results, onClose }: { results: RollResult[]; onClose: () => void }) {
  const [revealedSet, setRevealedSet] = useState<Set<number>>(new Set())
  const [allRevealed, setAllRevealed] = useState(false)
  const { playSound } = useSound()

  const revealAll = () => {
    const all = new Set(results.map((_, i) => i))
    setRevealedSet(all)
    setAllRevealed(true)
    playSound(results.some((r) => IS_RARE(r.rarity)) ? "gacha_rare" : "summon")
  }

  const revealOne = (i: number) => {
    const target = results[i]
    if (target) {
      playSound(IS_RARE(target.rarity) ? "gacha_rare" : "summon")
    }
    setRevealedSet((prev) => {
      const next = new Set(prev)
      next.add(i)
      if (next.size === results.length) setAllRevealed(true)
      return next
    })
  }

  const cols = results.length <= 5 ? results.length : 5

  return (
    <div className="roll-modal-content roll-modal-content--wide summon-burst">
      <div className="roll-modal-header">
        <Sparkles className="size-4 text-amber-300" />
        <span className="font-fantasy text-sm font-bold text-amber-200">
          Kết Quả Triệu Hồi ×{results.length}
        </span>
        <button className="roll-close-btn" onClick={onClose} aria-label="Đóng">
          <X className="size-4" />
        </button>
      </div>

      <div
        className="roll-grid max-h-[60dvh] overflow-y-auto pr-1"
        style={{ gridTemplateColumns: `repeat(${Math.min(cols, 5)}, 1fr)` }}
      >
        {results.map((r, i) => (
          <RevealCard
            key={i}
            result={r}
            index={i}
            revealed={revealedSet.has(i)}
            onReveal={() => revealOne(i)}
          />
        ))}
      </div>

      <div className="roll-modal-footer">
        {!allRevealed ? (
          <button className="roll-action-btn" onClick={revealAll}>
            <Sparkles className="size-4" />
            Lật Tất Cả ({results.length - revealedSet.size} thẻ)
          </button>
        ) : (
          <button className="roll-action-btn roll-action-btn--close" onClick={onClose}>
            <ChevronRight className="size-4" />
            Hoàn Tất
          </button>
        )}
        {allRevealed && (
          <div className="roll-summary">
            {RARITY_ORDER.slice()
              .reverse()
              .map((r) => {
                const count = results.filter((x) => x.rarity === r).length
                if (!count) return null
                return (
                  <span key={r} className={cn("roll-summary-badge", RARITY_TEXT_CLASS[r])}>
                    {count}× {RARITY_LABEL[r]}
                  </span>
                )
              })}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Single dramatic spotlight silhouette-to-portrait reveal ──────────────────
function SingleDramaticReveal({ result, onClose }: { result: RollResult; onClose: () => void }) {
  const [phase, setPhase] = useState<"silhouette" | "reveal" | "done">("silhouette")
  const [imgErr, setImgErr] = useState(false)
  const { playSound } = useSound()
  const isRare = IS_RARE(result.rarity)
  const hex = RARITY_HEX[result.rarity] ?? "#38bdf8"

  useEffect(() => {
    const t1 = setTimeout(() => {
      setPhase("reveal")
      playSound(isRare ? "gacha_rare" : "summon")
    }, isRare ? 520 : 300)
    const t2 = setTimeout(() => setPhase("done"), isRare ? 1150 : 750)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [isRare, playSound])

  return (
    <div className="roll-single w-full max-w-md">
      <div
        className={cn(
          "roll-single-card relative",
          RARITY_BORDER[result.rarity],
        )}
        style={{
          boxShadow: `0 0 60px ${RARITY_GLOW[result.rarity]}, inset 0 1px 0 rgba(255,255,255,0.22)`,
        }}
      >
        {/* Background pillar of light */}
        <div
          aria-hidden
          className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-36 pointer-events-none opacity-45"
          style={{
            background: `linear-gradient(180deg, ${hex}aa 0%, transparent 90%)`,
          }}
        />

        <button className="roll-close-btn roll-close-btn--abs" onClick={onClose} aria-label="Đóng">
          <X className="size-4" />
        </button>

        <Particles rarity={result.rarity} active={phase !== "silhouette"} />
        {phase === "reveal" && isRare && <LightningFlash rarity={result.rarity} />}
        {isRare && <div aria-hidden className="absolute inset-0 item-holo-sweep pointer-events-none" />}

        <div className="relative z-10 flex flex-col items-center gap-3">
          {result.avatarSrc && !imgErr ? (
            <img
              src={result.avatarSrc}
              alt={result.name}
              referrerPolicy="no-referrer"
              onError={() => setImgErr(true)}
              style={{
                color: hex,
                animation: "kf-silhouette-reveal 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards",
              }}
              className={cn(
                "roll-single-avatar shadow-[0_0_32px_rgba(251,191,36,0.5)]",
                result.id === "h_florenwalker" ? "object-[50%_18%]" : "object-center",
              )}
            />
          ) : (
            <div
              className="roll-single-avatar roll-single-avatar--placeholder text-5xl font-bold"
              style={{
                color: hex,
                animation: "kf-silhouette-reveal 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards",
              }}
            >
              {result.name.slice(0, 1)}
            </div>
          )}

          <div className={cn("transition-opacity duration-300", phase === "silhouette" ? "opacity-0" : "opacity-100")}>
            <div className="flex items-center justify-center gap-1 mb-1">
              {isRare && <Star className="size-3.5 fill-amber-300 text-amber-300" />}
              <span className={cn("roll-single-rarity font-sans font-bold tracking-wider uppercase", RARITY_TEXT_CLASS[result.rarity])}>
                {RARITY_LABEL[result.rarity]}
              </span>
              {isRare && <Star className="size-3.5 fill-amber-300 text-amber-300" />}
            </div>
            <h2 className="roll-single-name font-fantasy text-white text-2xl font-bold">{result.name}</h2>
          </div>

          {phase === "done" && (
            <button className="roll-action-btn mt-2" onClick={onClose}>
              <ChevronRight className="size-4" /> Tiếp Tục
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Shard roll reveal ─────────────────────────────────────────────────────────
function ShardReveal({ results, onClose }: { results: RollResult[]; onClose: () => void }) {
  const blessCount = results.filter((r) => r.id === "blessing").length
  const pactCount = results.filter((r) => r.id === "pact").length
  const [visible, setVisible] = useState(false)
  const { playSound } = useSound()
  useEffect(() => {
    const t = setTimeout(() => {
      setVisible(true)
      playSound("summon")
    }, 80)
    return () => clearTimeout(t)
  }, [playSound])

  return (
    <div className="roll-modal-content summon-burst">
      <div className="roll-modal-header">
        <Sparkles className="size-4 text-sky-300" />
        <span className="font-fantasy text-sm font-bold text-white">Kết Quả Lễ Cầu Phúc</span>
        <button className="roll-close-btn" onClick={onClose} aria-label="Đóng">
          <X className="size-4" />
        </button>
      </div>

      <div className={cn("roll-shard-reveal", visible && "roll-shard-reveal--in")}>
        <div className="roll-shard-item">
          <div className="size-16 rounded-2xl bg-sky-500/20 border-2 border-sky-400/70 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.45)] orb-float">
            <Feather className="size-8 text-sky-300" />
          </div>
          <div className="roll-shard-count text-sky-300">+{blessCount}</div>
          <div className="roll-shard-label">Mảnh Thiên Thần</div>
        </div>
        <div className="roll-shard-divider" />
        <div className="roll-shard-item">
          <div className="size-16 rounded-2xl bg-rose-500/20 border-2 border-rose-400/70 flex items-center justify-center shadow-[0_0_24px_rgba(244,63,94,0.45)] orb-float">
            <Skull className="size-8 text-rose-300" />
          </div>
          <div className="roll-shard-count text-rose-400">+{pactCount}</div>
          <div className="roll-shard-label">Mảnh Ác Quỷ</div>
        </div>
      </div>

      <button className="roll-action-btn mx-auto mt-1" onClick={onClose}>
        <ChevronRight className="size-4" /> Thu Nhận
      </button>
    </div>
  )
}

// ─── Dig reveal (renders bespoke ItemArtwork for each dug artifact!) ───────────
function DigReveal({ results, onClose }: { results: RollResult[]; onClose: () => void }) {
  const found = results.filter((r) => r.rarity !== ("nothing" as Rarity) && r.id !== "nothing")
  const [phase, setPhase] = useState<"digging" | "reveal">("digging")
  const { playSound } = useSound()

  useEffect(() => {
    const t = setTimeout(() => {
      setPhase("reveal")
      playSound(found.length > 0 ? "dig_found" : "dig_empty")
    }, 800)
    return () => clearTimeout(t)
  }, [found.length, playSound])

  return (
    <div className="roll-modal-content summon-burst">
      <div className="roll-modal-header">
        <Pickaxe className="size-4 text-amber-300" />
        <span className="font-fantasy text-sm font-bold text-amber-200">Kết Quả Khai Quật</span>
        <button className="roll-close-btn" onClick={onClose} aria-label="Đóng">
          <X className="size-4" />
        </button>
      </div>

      {phase === "digging" ? (
        <div className="roll-dig-anim">
          <div className="size-16 rounded-2xl border border-amber-400/50 bg-amber-500/15 flex items-center justify-center dig-pickaxe-anim shadow-[0_0_25px_rgba(251,191,36,0.35)]">
            <Pickaxe className="size-8 text-amber-300" />
          </div>
          <div className="roll-dig-dust" />
          <p className="text-xs text-amber-200 font-fantasy mt-2">Đang khai quật cổ vật dưới lòng đất...</p>
        </div>
      ) : found.length === 0 ? (
        <div className="roll-dig-empty roll-dig-empty--in text-center py-4 space-y-3">
          <p className="font-fantasy text-slate-300 text-sm">Lần đào này chỉ chạm phải đá cứng...</p>
          <button className="roll-action-btn roll-action-btn--close mx-auto" onClick={onClose}>
            <ChevronRight className="size-4" /> Đóng
          </button>
        </div>
      ) : (
        <div className="roll-dig-results roll-dig-results--in max-h-[55dvh] overflow-y-auto pr-1">
          {found.map((r, i) => {
            const tpl = ITEMS_BY_ID[r.id]
            return (
              <div
                key={i}
                className={cn(
                  "roll-dig-item relative overflow-hidden",
                  RARITY_BORDER[r.rarity],
                  IS_RARE(r.rarity) && "roll-dig-item--rare",
                )}
                style={{
                  animationDelay: `${i * 0.08}s`,
                  boxShadow: IS_RARE(r.rarity) ? `0 0 18px ${RARITY_GLOW[r.rarity]}` : undefined,
                }}
              >
                <Particles rarity={r.rarity} active={IS_RARE(r.rarity)} />
                {tpl ? (
                  <ItemArtwork item={tpl} size="sm" />
                ) : (
                  <div className="size-12 rounded-xl overflow-hidden border border-[#c79a4b]/50 bg-[#141724] shrink-0 flex items-center justify-center">
                    <Gem className="size-5 text-[#e2b154]" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className={cn("font-sans font-bold text-[11px]", RARITY_TEXT_CLASS[r.rarity])}>
                    {RARITY_LABEL[r.rarity]}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{r.name}</div>
                </div>
              </div>
            )
          })}
          <button className="roll-action-btn mx-auto mt-2" onClick={onClose}>
            <ChevronRight className="size-4" /> Thu Nhận Kho Báu
          </button>
        </div>
      )}
    </div>
  )
}

// ─── Root modal ───────────────────────────────────────────────────────────────
export function RollRevealModal({ results, onClose, mode, bannerSource, rollCount, onSceneReady }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const isSingle = results.length === 1
  const isGemSingleCathedral =
    mode === "hero" && bannerSource === "gem" && (rollCount ? rollCount === 1 : true) && isSingle
  const isGemTenCathedral =
    mode === "hero" &&
    bannerSource === "gem" &&
    (rollCount === 10 || (!rollCount && results.length === 10)) &&
    results.length === 10
  const isGoldSingleTavern =
    mode === "hero" && bannerSource === "gold" && (rollCount ? rollCount === 1 : true) && isSingle
  const isGoldTenTavern =
    mode === "hero" &&
    bannerSource === "gold" &&
    (rollCount === 10 || (!rollCount && results.length === 10)) &&
    results.length === 10
  const isCustomFullCutscene =
    isGemSingleCathedral || isGemTenCathedral || isGoldSingleTavern || isGoldTenTavern
  const bestRarity = useMemo(() => getBestRarity(results), [results])
  const [introDone, setIntroDone] = useState(mode !== "hero" || isCustomFullCutscene)

  useEffect(() => {
    if (mode !== "hero" || isCustomFullCutscene) {
      setIntroDone(true)
      return
    }
    setIntroDone(false)
  }, [isCustomFullCutscene, mode, results])

  if (isGemSingleCathedral) {
    const cathedralNode = <GemSingleCathedralReveal result={results[0]} onClose={onClose} />
    return typeof document !== "undefined" ? createPortal(cathedralNode, document.body) : cathedralNode
  }

  if (isGemTenCathedral) {
    const cathedralTenNode = <GemTenCathedralReveal results={results} onClose={onClose} />
    return typeof document !== "undefined"
      ? createPortal(cathedralTenNode, document.body)
      : cathedralTenNode
  }

  if (isGoldSingleTavern) {
    const tavernNode = <GoldTavernSingleReveal result={results[0]} onClose={onClose} onSceneReady={onSceneReady} />
    return typeof document !== "undefined" ? createPortal(tavernNode, document.body) : tavernNode
  }

  if (isGoldTenTavern) {
    const tavernTenNode = <GoldTavernTenReveal results={results} onClose={onClose} onSceneReady={onSceneReady} />
    return typeof document !== "undefined" ? createPortal(tavernTenNode, document.body) : tavernTenNode
  }

  const handleOverlay = (e: React.MouseEvent) => {
    if (e.target === overlayRef.current && introDone) onClose()
  }

  const modalNode = (
    <div ref={overlayRef} className="roll-overlay" onClick={handleOverlay}>
      {mode === "hero" && !introDone ? (
        <GachaWishCutscene
          bestRarity={bestRarity}
          count={results.length}
          onComplete={() => setIntroDone(true)}
        />
      ) : mode === "shard" ? (
        <ShardReveal results={results} onClose={onClose} />
      ) : mode === "dig" ? (
        <DigReveal results={results} onClose={onClose} />
      ) : isSingle ? (
        <SingleDramaticReveal result={results[0]} onClose={onClose} />
      ) : (
        <MultiReveal results={results} onClose={onClose} />
      )}
    </div>
  )

  return typeof document !== "undefined" ? createPortal(modalNode, document.body) : modalNode
}
