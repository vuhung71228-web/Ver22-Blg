"use client"

import { useState, useRef, useEffect } from "react"
import { useGameSelector, useGameActions, BLESSINGS, PACTS, ALL_BLESSINGS_BY_ID } from "@/lib/game/state/store"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import type { BlessingPact } from "@/lib/game/data/blessings"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Sparkles, Gem, Coins, Star, Skull,
  ChevronDown, ChevronUp, Users, Flame, Info, Feather,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { RollRevealModal } from "@/components/game/roll-reveal-modal"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieCornerOrnaments, IndieEmptyVignette } from "@/components/game/indie-art"
import { resolveHeroAvatarSrc, getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import type { RollResult } from "@/components/game/roll-reveal-modal"
import { useSound } from "@/hooks/use-sound"

const TIER_LABEL = { 1: "Cơ Bản", 2: "Nâng Cao", 3: "Đỉnh Cao" } as const
const TIER_COLOR = {
  1: "text-[#7ab6e8] border-[#7ab6e8]/45 bg-[#7ab6e8]/10",
  2: "text-[#e8a87c] border-[#e8a87c]/45 bg-[#e8a87c]/10",
  3: "text-[#e2b154] border-[#e2b154]/50 bg-[#e2b154]/10",
} as const

function ShardIcon({ kind }: { kind: "blessing" | "pact" }) {
  return kind === "blessing"
    ? <Feather className="size-4 text-[#7ab6e8]" />
    : <Skull className="size-4 text-[#e0715b]" />
}

function RollPanel() {
  const blessingShards = useGameSelector(s => s.blessingShards ?? 0)
  const pactShards = useGameSelector(s => s.pactShards ?? 0)
  const gems = useGameSelector(s => s.gems)
  const gold = useGameSelector(s => s.gold)
  const luckBuff = useGameSelector(s => s.luckBuff)
  const { rollShardsWithGems, rollShardsWithGold } = useGameActions()
  const { playSound } = useSound()
  const [shardReveal, setShardReveal] = useState<RollResult[] | null>(null)

  const prevBRef = useRef(blessingShards)
  const prevPRef = useRef(pactShards)
  const waitingRef = useRef(false)

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const gainB = blessingShards - prevBRef.current
    const gainP = pactShards - prevPRef.current
    if (gainB <= 0 && gainP <= 0) return
    setShardReveal([
      ...Array.from({ length: Math.max(0, gainB) }, () => ({ id: "blessing", name: "Mảnh Thiên Thần", rarity: "rare" as const })),
      ...Array.from({ length: Math.max(0, gainP) }, () => ({ id: "pact", name: "Mảnh Ác Quỷ", rarity: "epic" as const })),
    ])
  }, [blessingShards, pactShards])

  function handleRollGems() {
    playSound("summon")
    prevBRef.current = blessingShards
    prevPRef.current = pactShards
    waitingRef.current = true
    rollShardsWithGems()
  }

  function handleRollGold() {
    playSound("summon")
    prevBRef.current = blessingShards
    prevPRef.current = pactShards
    waitingRef.current = true
    rollShardsWithGold()
  }

  return (
    <>
      {shardReveal && <RollRevealModal results={shardReveal} mode="shard" onClose={() => setShardReveal(null)} />}
      <IndieSceneCard
        art="tavernAltar"
        tone="brass"
        eyebrow="Nghi Thức Thánh Điện"
        title="Lễ Chúc Phúc & Ký Khế Ước"
        rightSlot={
          luckBuff ? (
            <span className="text-[11px] font-semibold text-[#e2b154] bg-[#141724]/90 border border-[#e2b154]/45 rounded-lg px-2 py-1">
              ✨ May Mắn +{[0, 25, 50, 75][luckBuff.tier]}% · {luckBuff.rollsLeft} lần
            </span>
          ) : null
        }
      >
        <div className="space-y-3 pt-1">
          {/* Current shards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#7ab6e8]/45 bg-[#121828]/90 p-2.5 flex items-center gap-2.5">
              <div className="size-10 rounded-full bg-[#7ab6e8]/12 border border-[#7ab6e8]/45 flex items-center justify-center shrink-0 p-1">
                <img src="/images/currency_blessing.png" alt="Mảnh Thiên Thần" className="w-full h-full object-contain drop-shadow-[0_1px_6px_rgba(245,222,155,0.45)]" draggable={false} />
              </div>
              <div>
                <div className="font-display text-lg font-black text-[#f4ecd8] tabular-nums">{blessingShards ?? 0}</div>
                <div className="text-[10px] text-[#7ab6e8]">Mảnh Thiên Thần</div>
              </div>
            </div>
            <div className="rounded-xl border border-[#e0715b]/45 bg-[#1d1420]/90 p-2.5 flex items-center gap-2.5">
              <div className="size-10 rounded-full bg-[#e0715b]/12 border border-[#e0715b]/45 flex items-center justify-center shrink-0 p-1">
                <img src="/images/currency_pact.png" alt="Mảnh Ác Quỷ" className="w-full h-full object-contain drop-shadow-[0_1px_6px_rgba(235,88,88,0.48)]" draggable={false} />
              </div>
              <div>
                <div className="font-display text-lg font-black text-[#f4ecd8] tabular-nums">{pactShards ?? 0}</div>
                <div className="text-[10px] text-[#e0715b]">Mảnh Ác Quỷ</div>
              </div>
            </div>
          </div>

          {/* Twin Altar Roll Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[#7ab6e8]/40 bg-[#121626]/90 p-3 space-y-2 text-center">
              <div className="mx-auto size-9 rounded-full bg-[#7ab6e8]/15 border border-[#7ab6e8]/50 flex items-center justify-center">
                <Sparkles className="size-4 text-[#7ab6e8]" />
              </div>
              <div>
                <div className="font-sans text-xs font-bold text-[#f4ecd8]">Lễ Thiên Đường</div>
                <div className="text-[10px] text-[#b9b4aa]">2–8 mảnh · 60% Thiên Thần</div>
              </div>
              <Button
                size="sm"
                className="w-full btn-cyan text-xs h-7 gap-1"
                onClick={handleRollGems}
                disabled={gems < 50}
              >
                <Gem className="size-3" />
                50 💎
              </Button>
            </div>
            <div className="rounded-xl border border-[#e0715b]/40 bg-[#1c141e]/90 p-3 space-y-2 text-center">
              <div className="mx-auto size-9 rounded-full bg-[#e0715b]/15 border border-[#e0715b]/50 flex items-center justify-center">
                <Flame className="size-4 text-[#e0715b]" />
              </div>
              <div>
                <div className="font-sans text-xs font-bold text-[#f4ecd8]">Lễ Địa Ngục</div>
                <div className="text-[10px] text-[#b9b4aa]">1–4 mảnh · 50% Ác Quỷ</div>
              </div>
              <Button
                size="sm"
                className="w-full btn-crimson text-xs h-7 gap-1"
                onClick={handleRollGold}
                disabled={gold < 1000}
              >
                <Coins className="size-3" />
                1000 🪙
              </Button>
            </div>
          </div>

          <details className="text-[11px] text-[#c7c0b2]">
            <summary className="cursor-pointer hover:text-[#f4ecd8] transition-colors flex items-center gap-1">
              <Info className="size-3 text-[#e2b154]" /> Tỉ lệ nhận mảnh nghi thức
            </summary>
            <div className="mt-1.5 pl-2 space-y-0.5 text-[10px] text-[#b9b4aa]">
              <div>Lễ Thiên Đường: 2 (20%) · 3 (30%) · 4 (25%) · 5 (15%) · 6 (6%) · 7 (3%) · 8 (1%)</div>
              <div>Lễ Địa Ngục: 1 (50%) · 2 (30%) · 3 (15%) · 4 (5%)</div>
            </div>
          </details>
        </div>
      </IndieSceneCard>
    </>
  )
}

function BlessingCard({
  bp,
  selectedHeroUid,
}: {
  bp: BlessingPact
  selectedHeroUid: string | null
}) {
  const { equipBlessingPact } = useGameActions()
  const { playSound } = useSound()
  const state = useGameSelector(s => s)
  const [expanded, setExpanded] = useState(false)

  const isBlessing = bp.kind === "blessing"
  const shardKey = isBlessing ? "blessingShards" : "pactShards"
  const currentShards = state[shardKey] ?? 0
  const canAfford = currentShards >= bp.shardCost

  const teamUids = state.team.filter(Boolean) as string[]
  const equippedOn = state.heroes.find(h => teamUids.includes(h.uid) && h.blessingPactId === bp.id)
  const selectedHero = selectedHeroUid ? state.heroes.find(h => h.uid === selectedHeroUid) : null
  const alreadyOnSelected = selectedHero?.blessingPactId === bp.id

  function handleEquip() {
    if (!selectedHeroUid) return
    playSound("item_equip")
    equipBlessingPact(selectedHeroUid, bp.id)
  }

  return (
    <div
      className={cn(
        "rounded-xl border transition-all duration-200 overflow-hidden bg-[#151824]/95",
        isBlessing
          ? "border-[#7ab6e8]/30 hover:border-[#7ab6e8]/60"
          : "border-[#e0715b]/30 hover:border-[#e0715b]/60",
        equippedOn && (isBlessing ? "ring-1 ring-[#7ab6e8]/55" : "ring-1 ring-[#e0715b]/55")
      )}
    >
      <div
        className={cn(
          "p-3 border-b border-[#c79a4b]/15",
          isBlessing
            ? "bg-gradient-to-r from-[#7ab6e8]/12 to-transparent"
            : "bg-gradient-to-r from-[#e0715b]/12 to-transparent"
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShardIcon kind={bp.kind} />
            <div className="min-w-0">
              <div className="font-display font-bold text-sm leading-tight text-[#f8f1e0]">{bp.name}</div>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap text-[10px]">
                <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0 h-4 border", TIER_COLOR[bp.tier])}>
                  {TIER_LABEL[bp.tier]}
                </Badge>
                <span className={isBlessing ? "text-[#7ab6e8]" : "text-[#e0715b]"}>
                  {bp.kind === "blessing" ? "✦ Chúc Phúc" : "☠ Khế Ước"}
                </span>
              </div>
            </div>
          </div>
          <div
            className={cn(
              "shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border tabular-nums",
              canAfford
                ? isBlessing
                  ? "bg-[#7ab6e8]/15 text-[#7ab6e8] border-[#7ab6e8]/45"
                  : "bg-[#e0715b]/15 text-[#e0715b] border-[#e0715b]/45"
                : "bg-[#121522] text-[#8e887d] border-[#c79a4b]/20"
            )}
          >
            <ShardIcon kind={bp.kind} />
            {bp.shardCost}
          </div>
        </div>

        <div className="text-frame-prose px-2.5 py-2 mt-2.5">
          <p className="text-[12px] text-[#e5decb] leading-relaxed">{bp.description}</p>
        </div>
        {bp.curseSuffix && (
          <div className="text-frame-crimson px-2.5 py-1.5 mt-1.5">
            <p className="text-[11px] text-[#f29f95] italic leading-snug">⚠ {bp.curseSuffix}</p>
          </div>
        )}
      </div>

      <div className="px-3 pb-3 pt-2 space-y-2">
        <button
          className="text-[11px] text-[#b9b4aa] hover:text-[#f4ecd8] flex items-center gap-1 transition-colors cursor-pointer"
          onClick={() => { playSound("ui_click"); setExpanded(v => !v) }}
        >
          {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
          Truyền Thuyết & Chi Tiết
        </button>
        {expanded && (
          <div className="text-frame-lore px-3 py-2">
            <p className="text-[11px] text-[#d7cfc0] italic leading-relaxed">
              &ldquo;{bp.lore}&rdquo;
            </p>
          </div>
        )}

        {equippedOn && (
          <div className="text-[11px] text-[#b9b4aa] flex items-center gap-1">
            <Users className="size-3 text-[#e2b154]" />
            Đang trang bị cho:{" "}
            <span className="font-semibold text-[#f4ecd8]">
              {HEROES_BY_ID[equippedOn.templateId]?.name ?? "?"}
            </span>
          </div>
        )}

        {selectedHeroUid && !alreadyOnSelected && (
          <Button
            size="sm"
            variant={canAfford ? "default" : "outline"}
            disabled={!canAfford || !!equippedOn}
            className={cn(
              "w-full text-xs h-7",
              canAfford && !equippedOn && isBlessing
                ? "btn-cyan"
                : canAfford && !equippedOn
                  ? "btn-crimson"
                  : ""
            )}
            onClick={handleEquip}
          >
            {equippedOn
              ? "Đã trang bị cho tướng khác"
              : !canAfford
                ? `Cần thêm ${bp.shardCost - currentShards} mảnh`
                : `Khắc ấn cho ${HEROES_BY_ID[selectedHero?.templateId ?? ""]?.name ?? "tướng"}`}
          </Button>
        )}
        {alreadyOnSelected && (
          <div className="text-[11px] text-[#6ec89a] text-center flex items-center justify-center gap-1 font-medium">
            <Star className="size-3" /> Đang trang bị cho tướng này
          </div>
        )}
      </div>
    </div>
  )
}

function HeroSelector({
  selectedUid,
  onSelect,
}: {
  selectedUid: string | null
  onSelect: (uid: string) => void
}) {
  const team = useGameSelector(s => s.team)
  const heroes = useGameSelector(s => s.heroes)
  const { unequipBlessingPact } = useGameActions()
  const { playSound } = useSound()
  const teamHeroes = team
    .map(uid => uid ? heroes.find(h => h.uid === uid) : null)
    .filter(Boolean)

  if (teamHeroes.length === 0) {
    return (
      <IndieEmptyVignette
        variant="sword"
        title="Chưa Có Tướng Trong Đội Hình"
        subtitle="Hãy sắp xếp anh hùng vào đội hình chiến đấu trước khi ban Chúc Phúc hoặc ký Khế Ước."
      />
    )
  }

  return (
    <Card className="indie-parchment-panel relative border-[#c79a4b]/35">
      <IndieCornerOrnaments tone="brass" />
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-sans font-bold flex items-center gap-2 text-[#f4ecd8]">
          <Users className="size-4 text-[#e2b154]" />
          Chọn Tướng Tiếp Nhận Khế Ước
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {teamHeroes.map(hero => {
          if (!hero) return null
          const tpl = HEROES_BY_ID[hero.templateId]
          if (!tpl) return null
          const bp = hero.blessingPactId ? ALL_BLESSINGS_BY_ID[hero.blessingPactId] : null
          const isSelected = selectedUid === hero.uid
          const avatarSrc = resolveHeroAvatarSrc(hero.templateId)

          return (
            <div
              key={hero.uid}
              className={cn(
                "relative rounded-xl border p-2.5 cursor-pointer transition-all text-center flex flex-col items-center gap-1",
                isSelected
                  ? "border-[#e2b154] bg-[#e2b154]/14 shadow-[0_0_14px_rgba(226,177,84,0.25)]"
                  : "border-[#c79a4b]/25 bg-[#121522]/85 hover:border-[#e2b154]/55"
              )}
              onClick={() => { playSound("ui_click"); onSelect(hero.uid) }}
            >
              {avatarSrc && (
                <div
                  className={cn(
                    "size-10 rounded-full overflow-hidden border bg-[#0e101a]",
                    isSelected ? "border-[#e2b154]" : "border-[#c79a4b]/35"
                  )}
                >
                  <img
                    src={avatarSrc}
                    alt={tpl.name}
                    referrerPolicy="no-referrer"
                    className={getHeroAvatarImgClass(hero.templateId)}
                  />
                </div>
              )}
              <div className="text-xs font-sans font-semibold truncate max-w-full text-[#f4ecd8]">{tpl.name}</div>
              <div className="text-[10px] text-[#b9b4aa]">Cấp {hero.level}</div>
              {bp && (
                <div className="mt-0.5 flex items-center justify-center gap-1 text-[#d7cfc0]">
                  <ShardIcon kind={bp.kind} />
                  <span className="text-[10px] truncate max-w-[74px]">{bp.name}</span>
                </div>
              )}
              {bp && isSelected && (
                <button
                  className="absolute -top-1.5 -right-1.5 bg-[#e05d4e] text-white rounded-full text-[10px] w-4 h-4 flex items-center justify-center hover:bg-red-400 cursor-pointer"
                  onClick={e => { e.stopPropagation(); playSound("ui_click"); unequipBlessingPact(hero.uid) }}
                  title="Gỡ nội tại"
                >
                  ×
                </button>
              )}
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}

function BlessingListPanel({ selectedHeroUid }: { selectedHeroUid: string | null }) {
  const { playSound } = useSound()
  const [tierFilter, setTierFilter] = useState<1 | 2 | 3 | null>(null)
  const filtered = BLESSINGS.filter(b => tierFilter === null || b.tier === tierFilter)

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-medium text-[#ede6d6] drop-shadow-[0_1px_5px_rgba(8,13,21,0.88)]">Bậc:</span>
        {([null, 1, 2, 3] as const).map(t => (
          <button
            key={String(t)}
            onClick={() => { playSound("ui_click"); setTierFilter(t) }}
            className={cn(
              "text-[11px] px-2.5 py-0.5 rounded-full border backdrop-blur-sm transition-colors cursor-pointer",
              tierFilter === t
                ? "bg-[#23415c]/88 text-[#bce0ff] border-[#8cc6f2]/70 font-semibold shadow-sm"
                : "bg-[#162130]/76 border-[#f1e5c6]/28 text-[#e5dfd0] hover:bg-[#1f2e42]/86 hover:border-[#f1e5c6]/56"
            )}
          >
            {t === null ? "Tất Cả" : TIER_LABEL[t]}
          </button>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-2.5">
        {filtered.map(bp => (
          <BlessingCard key={bp.id} bp={bp} selectedHeroUid={selectedHeroUid} />
        ))}
      </div>
    </div>
  )
}

function PactListPanel({ selectedHeroUid }: { selectedHeroUid: string | null }) {
  const { playSound } = useSound()
  const [tierFilter, setTierFilter] = useState<1 | 2 | 3 | null>(null)
  const filtered = PACTS.filter(p => tierFilter === null || p.tier === tierFilter)

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs font-medium text-[#ede6d6] drop-shadow-[0_1px_5px_rgba(8,13,21,0.88)]">Bậc:</span>
        {([null, 1, 2, 3] as const).map(t => (
          <button
            key={String(t)}
            onClick={() => { playSound("ui_click"); setTierFilter(t) }}
            className={cn(
              "text-[11px] px-2.5 py-0.5 rounded-full border backdrop-blur-sm transition-colors cursor-pointer",
              tierFilter === t
                ? "bg-[#4f2424]/88 text-[#ffc6ba] border-[#e88a78]/70 font-semibold shadow-sm"
                : "bg-[#162130]/76 border-[#f1e5c6]/28 text-[#e5dfd0] hover:bg-[#1f2e42]/86 hover:border-[#f1e5c6]/56"
            )}
          >
            {t === null ? "Tất Cả" : TIER_LABEL[t]}
          </button>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-2.5">
        {filtered.map(bp => (
          <BlessingCard key={bp.id} bp={bp} selectedHeroUid={selectedHeroUid} />
        ))}
      </div>
    </div>
  )
}

export function BlessingPactTab() {
  const state = useGameSelector(s => s)
  const { playSound } = useSound()
  const [selectedHeroUid, setSelectedHeroUid] = useState<string | null>(null)

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="blessings"
        compact
        title="Thánh Điện Khế Ước"
        icon={<Sparkles className="size-4" />}
        right={
          <div className="flex flex-wrap items-center gap-2 text-xs rounded-lg border border-[#c79a4b]/35 bg-[#151824]/90 px-3 py-1.5 tabular-nums">
            <span className="text-[#7ab6e8] font-semibold">Thiên Thần: {state.blessingShards ?? 0}</span>
            <span className="text-[#c79a4b]/45" aria-hidden>·</span>
            <span className="text-[#e0715b] font-semibold">Ác Quỷ: {state.pactShards ?? 0}</span>
          </div>
        }
      />

      {/* Horizontal Twin Shrines Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 lg:flex-1 lg:min-h-0">
        {/* Left: Altar Diorama + Hero Selector */}
        <div className="md:col-span-5 flex flex-col gap-2.5 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <RollPanel />
          <HeroSelector selectedUid={selectedHeroUid} onSelect={setSelectedHeroUid} />
          {selectedHeroUid === null && (
            <div className="text-xs text-[#b9b4aa] text-center py-1">
              ↑ Chọn một anh hùng ở trên để khắc Chúc Phúc hoặc Khế Ước
            </div>
          )}
        </div>

        {/* Right: Blessings / Pacts Codex */}
        <div className="md:col-span-7 flex flex-col lg:min-h-0 lg:overflow-hidden">
          <Tabs defaultValue="blessings" onValueChange={() => playSound("ui_click")} className="flex flex-col lg:flex-1 lg:min-h-0">
            <TabsList className="bg-[#151824] border border-[#c79a4b]/35 p-1 shrink-0 w-fit">
              <TabsTrigger value="blessings" className="font-sans font-semibold gap-1.5 data-[state=active]:bg-[#7ab6e8]/18 data-[state=active]:text-[#f8f1e0]">
                <Feather className="size-3.5 text-[#7ab6e8]" />
                Chúc Phúc ({BLESSINGS.length})
              </TabsTrigger>
              <TabsTrigger value="pacts" className="font-sans font-semibold gap-1.5 data-[state=active]:bg-[#e0715b]/18 data-[state=active]:text-[#f8f1e0]">
                <Skull className="size-3.5 text-[#e0715b]" />
                Khế Ước ({PACTS.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="blessings" className="mt-2.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 space-y-2.5">
              <div className="text-frame-azure p-3 text-xs text-[#d7cfc0] leading-relaxed">
                <Feather className="size-3.5 inline mr-1.5 text-[#7ab6e8]" />
                <strong className="text-[#f4ecd8]">Chúc Phúc Thiên Thần</strong> — Nội tại thuần lợi tăng cường cơ chế chiến đấu. Mỗi tướng giữ 1 ấn ký duy nhất, không trùng trong đội.
              </div>
              <BlessingListPanel selectedHeroUid={selectedHeroUid} />
            </TabsContent>

            <TabsContent value="pacts" className="mt-2.5 lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 space-y-2.5">
              <div className="text-frame-crimson p-3 text-xs text-[#d7cfc0] leading-relaxed">
                <Skull className="size-3.5 inline mr-1.5 text-[#e0715b]" />
                <strong className="text-[#f4ecd8]">Khế Ước Ác Quỷ</strong> — Nội tại hai mặt: sức mạnh vượt ngưỡng đi kèm cái giá đánh đổi.
              </div>
              <PactListPanel selectedHeroUid={selectedHeroUid} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  )
}
