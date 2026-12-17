"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { createPortal } from "react-dom"
import {
  useGameSelector,
  useGameActions,
  applyBannerGateToRates,
  getUnlockedSummonMaxRarity,
  SUMMON_GATE_STAGE,
  SUMMON_COST_GEM,
  SUMMON_COST_GOLD,
  MAX_HERO_ROSTER,
} from "@/lib/game/state/store"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { HEROES_BY_RARITY, HEROES_BY_ID } from "@/lib/game/data/heroes"
import {
  HERO_GACHA_RATES,
  HERO_GACHA_RATES_GOLD,
  RARITY_LABEL,
  RARITY_ORDER,
  RARITY_TEXT_CLASS,
  rarityRank,
} from "@/lib/game/data/rarity"
import type { Rarity } from "@/lib/game/types"
import { Gem, Sparkles, Coins, Star, ShieldAlert, Lock } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RollRevealModal } from "@/components/game/roll-reveal-modal"
import { preloadGemCathedralAssets } from "@/components/game/gem-single-summon-cutscene"
import { preloadGoldTavernAssets } from "@/components/game/gold-single-summon-cutscene"
import { RealmBanner } from "@/components/game/realm-banner"
import { INDIE_ART, IndieCornerOrnaments } from "@/components/game/indie-art"
import { resolveHeroAvatarSrc } from "@/lib/game/avatar/resolve-avatar"
import type { RollResult } from "@/components/game/roll-reveal-modal"

export function RecruitTab() {
  const gems = useGameSelector(s => s.gems)
  const gold = useGameSelector(s => s.gold)
  const { playSound } = useSound()
  const [bannerTab, setBannerTab] = useState<"gem" | "gold">("gem")

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="recruit"
        compact
        title="Đài Triệu Hồi Tinh Tú"
        icon={<Sparkles className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/35 bg-[#141724]/90 p-0.5">
              <button
                type="button"
                onClick={() => { playSound("ui_click"); setBannerTab("gem") }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer",
                  bannerTab === "gem"
                    ? "bg-[#7ab6e8]/20 text-[#a8d0ee] border border-[#7ab6e8]/50"
                    : "text-[#cfc7b8] hover:text-[#f8f1e0]",
                )}
              >
                <Gem className="size-3.5 text-[#7ab6e8]" />
                Vực Tinh Tú
              </button>
              <button
                type="button"
                onClick={() => { playSound("ui_click"); setBannerTab("gold") }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer",
                  bannerTab === "gold"
                    ? "bg-[#e2b154]/22 text-[#f8de7e] border border-[#e2b154]/50"
                    : "text-[#cfc7b8] hover:text-[#f8f1e0]",
                )}
              >
                <Coins className="size-3.5 text-[#e2b154]" />
                Quán Lữ Hành
              </button>
            </div>
            <span className="rounded-lg border border-[#7ab6e8]/40 bg-[#7ab6e8]/15 px-2.5 py-1 font-mono text-xs font-extrabold text-[#a8d0ee]">
              {gems.toLocaleString()}💎
            </span>
            <span className="rounded-lg border border-[#e2b154]/40 bg-[#e2b154]/15 px-2.5 py-1 font-mono text-xs font-extrabold text-[#f8de7e]">
              {gold.toLocaleString()}🪙
            </span>
          </div>
        }
      />

      <div className="lg:flex-1 lg:min-h-0 flex flex-col">
        {bannerTab === "gem" ? <GemBanner /> : <GoldBanner />}
      </div>
    </div>
  )
}

// ── Pity bar component ────────────────────────────────────────────────────────
function PityBar({ current, hard, label, color }: { current: number; hard: number; label: string; color: string }) {
  const pct = Math.min(100, Math.round((current / hard) * 100))
  const isSoftPity = current >= Math.round(hard * 0.75)
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className={cn("font-medium", isSoftPity ? "text-[#f8de7e]" : "text-muted-foreground")}>
          {isSoftPity && "⚡ "}Bảo hiểm {label}
        </span>
        <span className={cn("font-mono font-bold", isSoftPity ? "text-[#f8de7e]" : "text-foreground")}>
          {current} / {hard}
        </span>
      </div>
      <div className="h-2 rounded-full bg-[#141724] border border-[#c79a4b]/20 overflow-hidden">
        <div
          className={cn("h-full rounded-full transition-all duration-500", color)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {isSoftPity && (
        <p className="text-[10px] text-[#e2b154]/90">Tăng tỉ lệ bảo hiểm đang bật — tỉ lệ rơi tăng dần!</p>
      )}
    </div>
  )
}

function GemBanner() {
  const gems = useGameSelector(s => s.gems)
  const luckBuff = useGameSelector(s => s.luckBuff)
  const gachaPity = useGameSelector(s => s.gachaPity)
  const heroes = useGameSelector(s => s.heroes)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const { rollHero } = useGameActions()
  const { playSound } = useSound()
  const displayRarities = RARITY_ORDER.filter((r) => HERO_GACHA_RATES[r] > 0)
  const maxSummonRarity = getUnlockedSummonMaxRarity(clearedStage)
  const maxSummonRank = rarityRank(maxSummonRarity)
  const canRollMythic = maxSummonRank >= rarityRank("mythic")
  const gatedRates = applyBannerGateToRates(HERO_GACHA_RATES, maxSummonRarity)
  const pity = gachaPity ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 }

  const [rollResults, setRollResults] = useState<RollResult[] | null>(null)
  const [lastRollCount, setLastRollCount] = useState<1 | 10>(1)
  const [portalBgOk, setPortalBgOk] = useState(true)
  const prevUidsRef = useRef<Set<string>>(new Set())
  const waitingRef = useRef(false)

  useEffect(() => {
    preloadGemCathedralAssets()
  }, [])

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const newHeroes = heroes.filter(h => !prevUidsRef.current.has(h.uid))
    if (newHeroes.length === 0) return
    setRollResults(newHeroes.map(h => {
      const tpl = HEROES_BY_ID[h.templateId]
      const tid = tpl?.id ?? h.templateId
      return {
        id: tid,
        name: tpl?.name ?? "???",
        rarity: tpl?.rarity ?? "common",
        avatarSrc: resolveHeroAvatarSrc(tid) ?? undefined,
      }
    }))
  }, [heroes])

  const handleRoll = (count: 1 | 10) => {
    if (heroes.length + count > MAX_HERO_ROSTER) {
      toast.error(
        `Kho tướng đã đầy (${heroes.length}/${MAX_HERO_ROSTER})! Hãy hi sinh hoặc bán bớt tướng ở tab Anh Hùng trước khi triệu hồi.`,
      )
      return
    }
    if (count === 1) {
      playSound("ui_click")
    } else {
      playSound("summon")
    }
    setLastRollCount(count)
    prevUidsRef.current = new Set(heroes.map(h => h.uid))
    waitingRef.current = true
    rollHero(count)
  }

  return (
    <>
    {rollResults && (
      <RollRevealModal
        results={rollResults}
        mode="hero"
        bannerSource="gem"
        rollCount={lastRollCount}
        onClose={() => setRollResults(null)}
      />
    )}
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 lg:flex-1 lg:min-h-0">
      <Card className="md:col-span-7 lg:col-span-8 ornate-border flex flex-col lg:min-h-0 lg:overflow-hidden">
        <CardHeader className="py-2 px-3.5 border-b border-white/10 shrink-0">
          <CardTitle className="font-fantasy text-sm sm:text-base flex items-center gap-2 flex-wrap">
            <Sparkles className="size-4 text-primary" />
            Cổng Triệu Hồi Anh Hùng
            {luckBuff && (
              <span className="ml-auto text-xs font-normal text-yellow-300 flex items-center gap-1 bg-yellow-500/20 border border-yellow-500/40 rounded px-2 py-0.5">
                ✨ May Mắn +{[0,25,50,75][luckBuff.tier]}% · còn {luckBuff.rollsLeft} lần
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-3.5 lg:flex-1 lg:min-h-0 flex flex-col justify-between gap-2.5 lg:overflow-y-auto">
          <div
            className="relative rounded-xl border border-[#c79a4b]/45 min-h-[120px] sm:min-h-[145px] lg:flex-1 lg:min-h-[168px] overflow-hidden flex items-end justify-center p-3.5 sm:p-5 bg-[#151824]"
          >
            {portalBgOk && (
              <img
                src={INDIE_ART.tavernAltar}
                alt="Đền Đài Triệu Hồi Tinh Tú"
                referrerPolicy="no-referrer"
                onError={() => setPortalBgOk(false)}
                className="absolute inset-0 w-full h-full object-cover opacity-85"
              />
            )}
            <div
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-[#10131e]/95 via-[#121523]/48 to-[#10131e]/25 pointer-events-none"
            />
            <IndieCornerOrnaments tone="azure" />
            <div className="relative z-10 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#7ab6e8] mb-1">
                Nghi Thức Triệu Hồi Tinh Tú
              </p>
              <p className="font-fantasy text-xl sm:text-2xl font-bold text-[#f8f1e0] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">Vực Tinh Tú</p>
              <p className="text-xs text-[#d7cfc0]/90 italic max-w-md mx-auto mt-0.5">
                Hơi thở của các vị thần đang chờ một anh hùng mới được khắc lên vũ trụ.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card/40 p-2.5 grid sm:grid-cols-2 gap-3 shrink-0">
            <PityBar
              current={pity.gemSinceLegendary}
              hard={200}
              label="Huyền Thoại (tăng từ lượt 150)"
              color="bg-rarity-legendary"
            />
            <PityBar
              current={pity.gemSinceMythic}
              hard={2000}
              label={canRollMythic ? "Thần Thoại (tăng từ lượt 1500)" : `Thần Thoại (Mở sau Ải ${SUMMON_GATE_STAGE.mythic})`}
              color="bg-rarity-mythic"
            />
          </div>

          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200/95 flex items-start gap-2 shrink-0">
            <ShieldAlert className="size-4 text-amber-300 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-semibold">
                Cổng Tinh Tú (Đã vượt Ải {clearedStage}):{" "}
                {maxSummonRank >= rarityRank("celestial")
                  ? "Đã mở toàn bộ Thần Thoại & Thiên Giới"
                  : canRollMythic
                  ? `Đã mở Thần Thoại · Thiên Giới+ mở sau Ải ${SUMMON_GATE_STAGE.celestial}`
                  : `Giới hạn tối đa Huyền Thoại · Thần Thoại mở sau Ải ${SUMMON_GATE_STAGE.mythic}, Thiên Giới mở sau Ải ${SUMMON_GATE_STAGE.celestial}`}
              </p>

            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 shrink-0">
            <Button
              size="lg"
              variant="outline"
              className="font-sans font-bold border-[#7ab6e8]/45 bg-[#7ab6e8]/15 hover:bg-[#7ab6e8]/25 text-[#d9ecfb]"
              onClick={() => handleRoll(1)}
              disabled={gems < SUMMON_COST_GEM.single}
            >
              <Gem className="size-4 mr-1.5 text-[#7ab6e8]" />
              Triệu hồi 1 — {SUMMON_COST_GEM.single} 💎
            </Button>
            <Button
              size="lg"
              className="font-sans font-bold btn-cyan"
              onClick={() => handleRoll(10)}
              disabled={gems < SUMMON_COST_GEM.ten}
            >
              <Gem className="size-4 mr-1.5" />
              Triệu hồi 10 — {SUMMON_COST_GEM.ten} 💎
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="md:col-span-5 lg:col-span-4 ornate-border flex flex-col lg:min-h-0 lg:overflow-hidden">
        <CardHeader className="py-2 px-3.5 border-b border-white/10 shrink-0">
          <CardTitle className="font-fantasy text-sm flex items-center justify-between">
            <span>Tỉ lệ rơi & Bảo hiểm</span>
            <span className="text-[11px] font-mono text-muted-foreground font-normal">
              {RARITY_ORDER.reduce((a, r) => a + (HEROES_BY_RARITY[r]?.length || 0), 0)} tướng
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto space-y-1.5">
          {displayRarities.map((r) => {
            const isLocked = rarityRank(r) > maxSummonRank
            const unlockStage = r === "mythic" ? SUMMON_GATE_STAGE.mythic : SUMMON_GATE_STAGE.celestial
            return (
              <div
                key={r}
                className={cn(
                  "flex items-center justify-between px-2.5 py-1.5 rounded border border-border bg-card/50",
                  isLocked && "opacity-60",
                )}
              >
                <span className={cn("font-sans font-bold text-xs flex items-center gap-1.5", RARITY_TEXT_CLASS[r])}>
                  {RARITY_LABEL[r]}
                  {isLocked && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-sans font-semibold text-[#e2b154]">
                      <Lock className="size-2.5" /> Ải {unlockStage}
                    </span>
                  )}
                </span>
                <span className="font-mono text-xs tabular-nums">
                  {isLocked ? "0.00%" : `${(gatedRates[r] * 100).toFixed(2)}%`}
                </span>
              </div>
            )
          })}
          <div className="mt-2 rounded border border-border bg-card/30 p-2.5 space-y-1 text-[10px] text-muted-foreground">
            <p className="font-bold text-foreground/80">Quy tắc Cổng & Bảo hiểm</p>
            <p>• Ải &lt; 10: tối đa Huyền Thoại · Ải 10+: mở Thần Thoại · Ải 25+: mở Thiên Giới+</p>
            <p>• Lượt 150–199: tăng tỉ lệ Huyền Thoại · Lượt 200: chắc chắn nhận</p>
            <p>• Lượt 1500–1999: tăng tỉ lệ Thần Thoại (sau Ải 10) · Lượt 2000: chắc chắn nhận</p>
            <p>• Triệu hồi 10: lượt cuối chắc chắn Sử Thi+</p>
            <p>• Tướng trùng hoàn trả đá quý theo độ hiếm</p>
          </div>
        </CardContent>
      </Card>
    </div>
    </>
  )
}

function GoldBanner() {
  const gold = useGameSelector(s => s.gold)
  const luckBuff = useGameSelector(s => s.luckBuff)
  const gachaPity2 = useGameSelector(s => s.gachaPity)
  const heroes = useGameSelector(s => s.heroes)
  const { rollHeroGold } = useGameActions()
  const { playSound } = useSound()
  const goldRarities: Rarity[] = ["common", "rare", "epic"]
  const pity = gachaPity2 ?? { gemSinceLegendary: 0, gemSinceMythic: 0, goldSinceEpic: 0 }

  const [rollResults, setRollResults] = useState<RollResult[] | null>(null)
  const [lastRollCount, setLastRollCount] = useState<1 | 10>(1)
  const [enteringTavern, setEnteringTavern] = useState(false)
  const [veilOpaque, setVeilOpaque] = useState(false)
  const prevUidsRef = useRef<Set<string>>(new Set())
  const waitingRef = useRef(false)
  const enterTimerRef = useRef<number | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const safetyTimerRef = useRef<number | null>(null)

  useEffect(() => {
    preloadGoldTavernAssets()
    return () => {
      if (enterTimerRef.current !== null) window.clearTimeout(enterTimerRef.current)
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
      if (safetyTimerRef.current !== null) window.clearTimeout(safetyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const newHeroes = heroes.filter(h => !prevUidsRef.current.has(h.uid))
    if (newHeroes.length === 0) {
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current)
        safetyTimerRef.current = null
      }
      setVeilOpaque(false)
      setEnteringTavern(false)
      return
    }
    setRollResults(newHeroes.map(h => {
      const tpl = HEROES_BY_ID[h.templateId]
      const tid = tpl?.id ?? h.templateId
      return {
        id: tid,
        name: tpl?.name ?? "???",
        rarity: tpl?.rarity ?? "common",
        avatarSrc: resolveHeroAvatarSrc(tid) ?? undefined,
      }
    }))
  }, [heroes])

  const handleSceneReady = useCallback(() => {
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current)
      safetyTimerRef.current = null
    }
    setVeilOpaque(false)
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
    hideTimerRef.current = window.setTimeout(() => {
      setEnteringTavern(false)
    }, 380)
  }, [])

  const handleRoll = (count: 1 | 10) => {
    if (enteringTavern) return
    if (heroes.length + count > MAX_HERO_ROSTER) {
      toast.error(
        `Kho tướng đã đầy (${heroes.length}/${MAX_HERO_ROSTER})! Hãy hi sinh hoặc bán bớt tướng ở tab Anh Hùng trước khi triệu hồi.`,
      )
      return
    }
    playSound("ui_click")
    setEnteringTavern(true)
    setVeilOpaque(false)
    if (enterTimerRef.current !== null) window.clearTimeout(enterTimerRef.current)
    if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current)
    if (safetyTimerRef.current !== null) window.clearTimeout(safetyTimerRef.current)

    // Double-RAF guarantees initial opacity-0 paint commits before transitioning to opacity-100
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setVeilOpaque(true)
      })
    })

    enterTimerRef.current = window.setTimeout(() => {
      setLastRollCount(count)
      prevUidsRef.current = new Set(heroes.map(h => h.uid))
      waitingRef.current = true
      rollHeroGold(count)
    }, 360)

    safetyTimerRef.current = window.setTimeout(() => {
      handleSceneReady()
    }, 5200)
  }

  const transitionVeil = enteringTavern ? (
    <div
      aria-hidden
      className={cn(
        "fixed inset-0 z-[10000] flex flex-col items-center justify-center bg-[#05070a] transition-opacity duration-300 ease-out select-none",
        veilOpaque ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
      )}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(226,177,84,0.14) 0%, rgba(16,22,26,0.45) 45%, rgba(5,7,10,0.96) 80%)",
        }}
      />
      <p className="relative z-10 font-fantasy text-sm sm:text-base tracking-[0.22em] uppercase text-[#e8cf97]/85 animate-pulse">
        Bước vào Quán Lữ Hành...
      </p>
    </div>
  ) : null

  return (
    <>
    {transitionVeil && typeof document !== "undefined" ? createPortal(transitionVeil, document.body) : transitionVeil}
    {rollResults && (
      <RollRevealModal
        results={rollResults}
        mode="hero"
        bannerSource="gold"
        rollCount={lastRollCount}
        onSceneReady={handleSceneReady}
        onClose={() => {
          setRollResults(null)
          setVeilOpaque(false)
          setEnteringTavern(false)
        }}
      />
    )}
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 lg:flex-1 lg:min-h-0">
      <Card className="md:col-span-7 lg:col-span-8 ornate-border flex flex-col lg:min-h-0 lg:overflow-hidden">
        <CardHeader className="py-2 px-3.5 border-b border-white/10 shrink-0">
          <CardTitle className="font-fantasy text-sm sm:text-base flex items-center gap-2 flex-wrap">
            <Star className="size-4 text-rarity-legendary" />
            Quán Lữ Hành
            {luckBuff && (
              <span className="ml-auto text-xs font-normal text-yellow-300 flex items-center gap-1 bg-yellow-500/20 border border-yellow-500/40 rounded px-2 py-0.5">
                ✨ May Mắn +{[0,25,50,75][luckBuff.tier]}% · còn {luckBuff.rollsLeft} lần
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 sm:p-3.5 lg:flex-1 lg:min-h-0 flex flex-col justify-between gap-2.5 lg:overflow-y-auto">
          <div className="relative rounded-xl border border-[#c79a4b]/45 min-h-[120px] sm:min-h-[145px] lg:flex-1 lg:min-h-[168px] overflow-hidden flex items-end justify-center p-3.5 sm:p-5 bg-[#151824]">
            <img
              src={INDIE_ART.tavernAltar}
              alt="Quán Lữ Hành"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none select-none"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#121420]/95 via-[#18151d]/52 to-transparent pointer-events-none" />
            <IndieCornerOrnaments tone="brass" />
            <div className="relative z-10 text-center">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e2b154] mb-1">
                Chiêu Mộ Bằng Vàng
              </p>
              <p className="font-fantasy text-xl sm:text-2xl font-bold text-[#f8f1e0] drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">Quán Lữ Hành</p>
              <p className="text-xs text-[#d7cfc0]/90 italic max-w-md mx-auto mt-0.5">
                Những anh hùng lang thang ghé lại quán trọ — dùng vàng để chiêu mộ họ.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card/40 p-2.5 shrink-0">
            <PityBar
              current={pity.goldSinceEpic}
              hard={50}
              label="Sử Thi (tăng từ lượt 35)"
              color="bg-rarity-epic"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 shrink-0">
            <Button
              size="lg"
              variant="outline"
              className="font-sans font-bold border-[#e2b154]/45 bg-[#e2b154]/15 hover:bg-[#e2b154]/25 text-[#f8f1e0]"
              onClick={() => handleRoll(1)}
              disabled={gold < SUMMON_COST_GOLD.single || enteringTavern}
            >
              <Coins className="size-4 mr-1.5 text-[#e2b154]" />
              Triệu hồi 1 — {SUMMON_COST_GOLD.single.toLocaleString()} 🪙
            </Button>
            <Button
              size="lg"
              className="font-sans font-bold btn-emerald"
              onClick={() => handleRoll(10)}
              disabled={gold < SUMMON_COST_GOLD.ten || enteringTavern}
            >
              <Coins className="size-4 mr-1.5" />
              Triệu hồi 10 — {SUMMON_COST_GOLD.ten.toLocaleString()} 🪙
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="md:col-span-5 lg:col-span-4 ornate-border flex flex-col lg:min-h-0 lg:overflow-hidden">
        <CardHeader className="py-2 px-3.5 border-b border-white/10 shrink-0">
          <CardTitle className="font-fantasy text-sm flex items-center gap-2">
            <Coins className="size-4 text-rarity-legendary" />
            Tỉ lệ rơi Quán Lữ Hành
          </CardTitle>
        </CardHeader>
        <CardContent className="p-2.5 sm:p-3 lg:flex-1 lg:min-h-0 lg:overflow-y-auto space-y-2">
          {goldRarities.map((r) => (
            <div
              key={r}
              className="flex items-center justify-between px-2.5 py-2 rounded border border-border bg-card/50"
            >
              <span className={cn("font-sans font-bold text-sm", RARITY_TEXT_CLASS[r])}>
                {RARITY_LABEL[r]}
              </span>
              <span className="font-mono text-sm tabular-nums">
                {(HERO_GACHA_RATES_GOLD[r] * 100).toFixed(0)}%
              </span>
            </div>
          ))}
          <div className="rounded-lg border border-[#e2b154]/30 bg-[#e2b154]/10 p-2.5 text-xs text-[#f2ebd8]">
            ⚠️ Giới hạn tối đa <span className="font-bold">Sử Thi</span> — không thể triệu hồi Huyền Thoại trở lên từ quán này.
          </div>
          <div className="text-[11px] text-muted-foreground space-y-1 pt-1">
            <p>• Lượt 35–49: tăng tỉ lệ Sử Thi (+7%/lượt)</p>
            <p>• Lượt 50: chắc chắn Sử Thi (tỉ lệ gốc 7%)</p>
            <p>• Triệu hồi 10: lượt cuối chắc chắn Hiếm+</p>
            <p>• Tướng trùng hoàn trả vàng theo độ hiếm</p>
          </div>
        </CardContent>
      </Card>
    </div>
    </>
  )
}
