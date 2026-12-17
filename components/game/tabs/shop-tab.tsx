"use client"

import { useState, useRef, useEffect } from "react"
import {
  useGameSelector,
  useGameActions,
  useDayClock,
  getEventPriceMultiplier,
  applyBannerGateToRates,
  getUnlockedSummonMaxRarity,
  getUnlockedShopMaxRarity,
  SUMMON_GATE_STAGE,
  SHOP_GATE_STAGE,
} from "@/lib/game/state/store"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  DIG_RATES,
  RARITY_BG_CLASS,
  RARITY_LABEL,
  RARITY_ORDER,
  RARITY_TEXT_CLASS,
  rarityRank,
} from "@/lib/game/data/rarity"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { getItemInstancePrice } from "@/lib/game/equip-roll"
import type { ShopKind, ShopStockItem } from "@/lib/game/types"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RollRevealModal } from "@/components/game/roll-reveal-modal"
import { RealmBanner } from "@/components/game/realm-banner"
import { ItemArtwork, resolveItemArtworkSrc } from "@/components/game/item-artwork"
import { ItemDetailPanel, ItemDescriptionPlaque } from "@/components/game/item-detail-panel"
import { INDIE_ART, IndieCornerOrnaments } from "@/components/game/indie-art"
import type { RollResult } from "@/components/game/roll-reveal-modal"
import {
  Coins,
  Sword as SwordIcon,
  Shield as ShieldIcon,
  Gem as GemIcon,
  FlaskConical,
  Pickaxe,
  Zap,
  ShoppingBag,
  Lock,
  Sparkles,
} from "lucide-react"

export function ShopTab() {
  const gold = useGameSelector(s => s.gold)
  const { playSound } = useSound()
  const { currentDay, countdown } = useDayClock()

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="shop"
        compact
        title="Chợ Hoàng Gia & Lò Rèn"
        icon={<ShoppingBag className="size-3.5" />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1 text-xs backdrop-blur-sm">
              <span className="text-slate-300">Vàng:</span>{" "}
              <span className="font-mono font-extrabold text-amber-300">{gold.toLocaleString()}🪙</span>
            </div>
            <div className="rounded-lg border border-[#6ec89a]/45 bg-[#6ec89a]/15 px-2.5 py-1 text-xs backdrop-blur-sm">
              <span className="text-[#cfc7b8]">Ngày {currentDay} · Làm mới:</span>{" "}
              <span className="font-mono font-extrabold text-[#6ec89a] tabular-nums">{countdown}</span>
            </div>
          </div>
        }
      />

      <Tabs defaultValue="weapon" onValueChange={() => playSound("ui_click")} className="lg:flex-1 lg:min-h-0 flex flex-col gap-2">
        <TabsList className="flex flex-nowrap overflow-x-auto max-w-full justify-start h-auto gap-1 bg-card/60 ornate-border p-1 shrink-0">
          <TabsTrigger value="weapon" className="font-sans font-semibold text-xs h-7 px-2.5">
            <SwordIcon className="size-3.5 mr-1" />
            Vũ Khí
          </TabsTrigger>
          <TabsTrigger value="armor" className="font-sans font-semibold text-xs h-7 px-2.5">
            <ShieldIcon className="size-3.5 mr-1" />
            Giáp
          </TabsTrigger>
          <TabsTrigger value="trinket" className="font-sans font-semibold text-xs h-7 px-2.5">
            <GemIcon className="size-3.5 mr-1" />
            Trang Sức
          </TabsTrigger>
          <TabsTrigger value="potion" className="font-sans font-semibold text-xs h-7 px-2.5">
            <FlaskConical className="size-3.5 mr-1" />
            Thuốc
          </TabsTrigger>
          <TabsTrigger value="dig" className="font-sans font-semibold text-xs h-7 px-2.5">
            <Pickaxe className="size-3.5 mr-1" />
            Đào Cổ Vật
          </TabsTrigger>
          <TabsTrigger value="premium" className="font-sans font-semibold text-xs h-7 px-2.5">
            <Sparkles className="size-3.5 mr-1" />
            Huyền Bảo
          </TabsTrigger>
        </TabsList>

        <TabsContent value="weapon" className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 mt-0">
          <ShopGrid kind="weapon" title="Cửa Hàng Vũ Khí" />
        </TabsContent>
        <TabsContent value="armor" className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 mt-0">
          <ShopGrid kind="armor" title="Cửa Hàng Giáp" />
        </TabsContent>
        <TabsContent value="trinket" className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 mt-0">
          <ShopGrid kind="trinket" title="Cửa Hàng Trang Sức" />
        </TabsContent>
        <TabsContent value="potion" className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 mt-0">
          <ShopGrid kind="potion" title="Cửa Hàng Thuốc" />
        </TabsContent>
        <TabsContent value="dig" className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 mt-0">
          <DigSite />
        </TabsContent>
        <TabsContent value="premium" className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 mt-0">
          <PremiumShop />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ShopGrid({ kind, title }: { kind: ShopKind; title: string }) {
  const stock = useGameSelector(s => s.shopStock?.[kind])
  const gold = useGameSelector(s => s.gold)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const { buyShopItem } = useGameActions()
  const { playSound } = useSound()
  const { currentDay, countdown } = useDayClock()
  const _activeEvents = useGameSelector(s => s.activeEvents ?? [])
  const state = { activeEvents: _activeEvents } as any
  const maxShopRarity = getUnlockedShopMaxRarity(clearedStage)
  const nextShopGate =
    clearedStage < SHOP_GATE_STAGE.epic
      ? { rarity: "epic" as const, stage: SHOP_GATE_STAGE.epic }
      : clearedStage < SHOP_GATE_STAGE.legendary
      ? { rarity: "legendary" as const, stage: SHOP_GATE_STAGE.legendary }
      : clearedStage < SHOP_GATE_STAGE.mythic
      ? { rarity: "mythic" as const, stage: SHOP_GATE_STAGE.mythic }
      : clearedStage < SHOP_GATE_STAGE.celestial
      ? { rarity: "celestial" as const, stage: SHOP_GATE_STAGE.celestial }
      : null

  if (!stock) {
    return (
      <Card className="ornate-border">
        <CardContent className="py-8 text-center text-muted-foreground">
          Đang tải cửa hàng...
        </CardContent>
      </Card>
    )
  }

  const items = stock.items
  const priceMult = getEventPriceMultiplier(state)

  return (
    <Card className="ornate-border">
      <CardHeader className="py-2.5 px-4 border-b border-white/10">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="font-fantasy text-sm flex items-center gap-2">
            <ShoppingBag className="size-4" />
            {title}
            <span className={cn("text-[10px] font-sans font-semibold px-1.5 py-0.5 rounded border border-border bg-card/60", RARITY_TEXT_CLASS[maxShopRarity])}>
              Tối đa {RARITY_LABEL[maxShopRarity]}
            </span>
          </CardTitle>
          <div className="text-[11px] text-muted-foreground">
            Ngày {currentDay} · Tự làm mới sau <span className="font-mono font-bold text-primary tabular-nums">{countdown}</span>
            {nextShopGate && (
              <span className="ml-2 text-amber-300/90">
                · Mở {RARITY_LABEL[nextShopGate.rarity]} sau ải {nextShopGate.stage}
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-2.5 sm:p-3">
        <div className="grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
          {items.map((si, idx) => (
            <ShopItemCard
              key={`${si.itemId}-${idx}`}
              stockItem={si}
              gold={gold}
              priceMult={priceMult}
              onBuy={() => {
                playSound("buy")
                setTimeout(() => playSound("coin"), 85)
                buyShopItem(kind, idx)
              }}
            />
          ))}
          {items.length === 0 && (
            <p className="col-span-full text-center text-muted-foreground py-6 text-sm">
              Hết hàng — chờ làm mới kho để nhận hàng mới.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function ShopItemCard({
  stockItem,
  gold,
  priceMult = 1,
  onBuy,
}: {
  stockItem: ShopStockItem
  gold: number
  priceMult?: number
  onBuy: () => void
}) {
  const item = ITEMS_BY_ID[stockItem.itemId]
  if (!item) return null
  const soldOut = stockItem.stock <= 0
  const hasInnate = !!stockItem.innate
  const finalPrice = Math.round(getItemInstancePrice(item, stockItem) * priceMult)
  const isPriceInflated = priceMult > 1

  const slotTag =
    item.kind === "equip"
      ? item.slot === "weapon"
        ? "Vũ Khí"
        : item.slot === "armor"
        ? "Giáp"
        : "Trang Sức"
      : item.kind === "potion"
      ? "Dược Phẩm"
      : item.kind === "artifact"
      ? "Cổ Vật"
      : "Vật Liệu"

  return (
    <div
      className={cn(
        "item-card-frame rounded-xl border-2 p-3 relative flex flex-col justify-between transition-transform duration-150 hover:-translate-y-0.5",
        RARITY_BG_CLASS[item.rarity],
        soldOut && "opacity-50",
      )}
    >
      <div>
        {hasInnate && (
          <span
            className="absolute top-2.5 right-2.5 size-5 rounded-md border border-amber-400/50 bg-amber-500/15 flex items-center justify-center"
            title="Có nội tại ngẫu nhiên"
          >
            <Zap className="size-3 text-amber-300" />
          </span>
        )}
        <div className={cn("flex items-start gap-2.5", hasInnate && "pr-6")}>
          <ItemArtwork item={item} size="md" />
          <div className="flex-1 min-w-0">
            <h4
              className={cn(
                "font-fantasy font-bold text-sm leading-tight",
                RARITY_TEXT_CLASS[item.rarity],
              )}
            >
              {item.name}
            </h4>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[10px]">
              <span className={cn("font-sans font-bold uppercase tracking-wider", RARITY_TEXT_CLASS[item.rarity])}>
                {RARITY_LABEL[item.rarity]}
              </span>
              <span className="text-[#c79a4b]/45" aria-hidden>·</span>
              <span className="text-[#b9b4aa]">{slotTag}</span>
            </div>
          </div>
        </div>

        <ItemDescriptionPlaque description={item.description} className="mt-2.5" />

        <ItemDetailPanel
          item={item}
          innate={stockItem.innate}
          rolledStats={stockItem.rolledStats}
          rolledStatMult={stockItem.rolledStatMult}
          rolledPrice={stockItem.rolledPrice}
          hideDescription
          className="mt-2"
        />
      </div>

      <div className="mt-3 pt-2.5 border-t border-[#c79a4b]/20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 text-rarity-legendary font-bold tabular-nums">
          <Coins className="size-4 shrink-0" />
          <span className="font-mono text-sm">{finalPrice.toLocaleString()}</span>
          {isPriceInflated && (
            <span className="text-[10px] text-[#e05d4e] font-semibold ml-0.5">+25%</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-[10px] font-mono tabular-nums",
              soldOut ? "text-destructive" : stockItem.stock <= 1 ? "text-amber-300" : "text-[#b9b4aa]",
            )}
          >
            {soldOut ? "Hết" : item.kind === "equip" ? "×1" : `×${stockItem.stock}`}
          </span>
          <Button
            size="sm"
            className={gold >= finalPrice && !soldOut ? "btn-gold px-3.5 h-7 text-xs" : "h-7 text-xs"}
            onClick={onBuy}
            disabled={gold < finalPrice || soldOut}
          >
            Mua
          </Button>
        </div>
      </div>
    </div>
  )
}

function DigSite() {
  const gold = useGameSelector(s => s.gold)
  const inventory = useGameSelector(s => s.inventory)
  const clearedStage = useGameSelector(s => s.clearedStage ?? 0)
  const { digArtifact } = useGameActions()
  const { playSound } = useSound()
  const [digging, setDigging] = useState(false)
  const [digReveal, setDigReveal] = useState<RollResult[] | null>(null)
  const maxDigRarity = getUnlockedSummonMaxRarity(clearedStage)
  const maxDigRank = rarityRank(maxDigRarity)
  const gatedDigRates = applyBannerGateToRates(DIG_RATES, maxDigRarity)

  const prevUidsRef = useRef<Set<string>>(new Set())
  const waitingRef = useRef(false)

  useEffect(() => {
    if (!waitingRef.current) return
    waitingRef.current = false
    const newItems: RollResult[] = inventory
      .filter(i => !prevUidsRef.current.has(i.uid))
      .flatMap(i => {
        const item = ITEMS_BY_ID[i.itemId]
        if (!item || item.kind !== "artifact") return []
        return Array.from({ length: i.quantity }, () => ({
          id: item.id,
          name: item.name,
          rarity: item.rarity,
          avatarSrc: resolveItemArtworkSrc(item),
        }))
      })
    setDigReveal(newItems.length > 0 ? newItems : [{ id: "nothing", name: "Không tìm thấy gì", rarity: "common" as const }])
  }, [inventory])

  const handleDig = (count: 1 | 10 | 100) => {
    prevUidsRef.current = new Set(inventory.map(i => i.uid))
    waitingRef.current = true
    setDigging(true)
    playSound("dig_pickaxe")
    setTimeout(() => {
      digArtifact(count)
      setDigging(false)
    }, count === 1 ? 900 : 400)
  }

  return (
    <>
    {digReveal && <RollRevealModal results={digReveal} mode="dig" onClose={() => setDigReveal(null)} />}
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
      <Card className="md:col-span-7 lg:col-span-8 ornate-border">
        <CardHeader className="py-2 px-3.5 border-b border-white/10">
          <CardTitle className="font-fantasy text-sm flex items-center gap-2">
            <Pickaxe className="size-4 text-primary" />
            Khu Khai Quật Cổ Vật
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 space-y-2.5">
          <div
            className={cn(
              "relative h-36 md:h-44 lg:h-52 rounded-xl border border-[#c79a4b]/45 flex items-end justify-center p-4 overflow-hidden bg-[#151824]",
              digging && "dig-site-active",
            )}
          >
            <img
              src={INDIE_ART.forgeVault}
              alt="Khu Khai Quật Cổ Vật"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-75 pointer-events-none select-none"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#121420]/95 via-[#141724]/52 to-transparent pointer-events-none" />
            <IndieCornerOrnaments tone="jade" />
            {digging && <div className="dig-site-dust" />}
            <div className="text-center z-10">
              <Pickaxe
                className={cn(
                  "size-9 mx-auto text-[#e2b154] drop-shadow-[0_2px_10px_rgba(226,177,84,0.5)]",
                  digging && "dig-pickaxe-anim",
                )}
              />
              <p className="font-fantasy text-lg font-bold mt-1 text-[#f8f1e0]">
                {digging ? "Đang khai quật..." : "Đào sâu vào lòng đất"}
              </p>
              <div className="text-frame-lore px-3 py-1.5 mt-1.5 max-w-md mx-auto">
                <p className="text-xs text-[#dfd6c3] italic">
                  Có thể tìm thấy cổ vật truyền thuyết hoặc kho báu của các vị thần.
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {([1, 10, 100] as const).map((count) => (
              <Button
                key={count}
                size="lg"
                className={cn(
                  "font-sans font-semibold",
                  count === 100 ? "btn-gold" : count === 10 ? "btn-emerald" : "btn-cyan"
                )}
                disabled={gold < 60 * count || digging}
                onClick={() => handleDig(count)}
              >
                <Coins className="size-4 mr-1.5" />
                {count === 1 ? `Đào — 60 🪙` : `Đào ×${count} — ${(60 * count).toLocaleString()} 🪙`}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="md:col-span-5 lg:col-span-4 ornate-border">
        <CardHeader className="py-2.5 px-4 border-b border-white/10">
          <CardTitle className="font-fantasy text-sm">Tỉ lệ khai quật</CardTitle>
        </CardHeader>
        <CardContent className="p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded border border-border bg-card/50">
            <span className="text-muted-foreground">Không có gì</span>
            <span className="font-mono">{(gatedDigRates.nothing * 100).toFixed(0)}%</span>
          </div>
          {RARITY_ORDER.map((r) => {
            const isLocked = rarityRank(r) > maxDigRank
            const unlockStage = r === "mythic" ? SUMMON_GATE_STAGE.mythic : SUMMON_GATE_STAGE.celestial
            return (
              <div
                key={r}
                className={cn(
                  "flex items-center justify-between px-2.5 py-1.5 rounded border border-border bg-card/50",
                  isLocked && "opacity-60",
                )}
              >
                <span className={cn("font-sans font-bold flex items-center gap-1.5", RARITY_TEXT_CLASS[r])}>
                  {RARITY_LABEL[r]}
                  {isLocked && (
                    <span className="text-[10px] font-sans font-semibold text-amber-300">
                      🔒 Ải {unlockStage}
                    </span>
                  )}
                </span>
                <span className="font-mono">
                  {isLocked ? "0.0%" : `${(gatedDigRates[r] * 100).toFixed(1)}%`}
                </span>
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
    </>
  )
}

// ============================================================
// Premium Shop — Cửa Hàng Huyền Bảo
// ============================================================
function PremiumShop() {
  const level = useGameSelector(s => s.level)
  const towerRecord = useGameSelector(s => s.towerRecord ?? 0)
  const gold = useGameSelector(s => s.gold)
  const premiumShopStock = useGameSelector(s => s.premiumShopStock)
  const activeEvents = useGameSelector(s => s.activeEvents)
  const { buyPremiumShopItem, restockPremiumShop } = useGameActions()
  const { playSound } = useSound()
  const { currentDay, countdown } = useDayClock()

  let tier: 1 | 2 | 3 | null = null
  if (level >= 100 && towerRecord >= 60) tier = 3
  else if (level >= 70 && towerRecord >= 40) tier = 2
  else if (level >= 50) tier = 1

  // ── Locked state ────────────────────────────────────────
  if (tier === null) {
    return (
      <Card className="ornate-border">
        <CardContent className="py-12 flex flex-col items-center gap-4">
          <div className="size-20 rounded-2xl bg-gradient-to-br from-[#e2b154]/20 via-[#2a212e]/60 to-[#141724] border-2 border-[#c79a4b]/50 shadow-[0_0_24px_rgba(226,177,84,0.28)] flex items-center justify-center orb-float">
            <Lock className="size-8 text-[#e2b154]" />
          </div>
          <div className="text-center space-y-2">
            <h3 className="font-fantasy text-xl font-bold text-[#f4ecd8]">Cửa Hàng Huyền Bảo</h3>
            <div className="text-frame-lore px-4 py-2.5 max-w-md mx-auto">
              <p className="text-xs sm:text-sm text-[#d7cfc0] leading-relaxed">
                Cửa hàng bí ẩn chỉ bán trang bị cực phẩm. Đạt đủ điều kiện để mở khóa.
              </p>
            </div>
          </div>
          <div className="w-full max-w-sm space-y-2 text-sm">
            {[
              { req: "Cấp 50", met: level >= 50, cur: level, max: 50, info: "60% Huyền Thoại · 30% Thần Thoại · 10% Siêu Việt" },
              { req: "Cấp 70 + Tầng 40", met: level >= 70 && towerRecord >= 40, cur: Math.min(level, 70), max: 70, info: "60% Thần Thoại · 35% Siêu Việt · 5% Thần Thánh" },
              { req: "Cấp 100 + Tầng 60", met: level >= 100 && towerRecord >= 60, cur: Math.min(level, 100), max: 100, info: "65% Siêu Việt · 34% Thần Thánh · 1% Nguyên Thủy" },
            ].map(({ req, met, info }) => (
              <div key={req} className={cn(
                "flex flex-col gap-0.5 px-3 py-2 rounded-lg border text-xs",
                met ? "border-[#6ec89a]/50 bg-[#6ec89a]/10 text-[#6ec89a]" : "border-border bg-card/40 text-muted-foreground"
              )}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{met ? "✅" : "🔒"} {req}</span>
                  <span className={met ? "text-[#6ec89a]" : "text-muted-foreground"}>{met ? "Đạt" : `${level}/${req.includes("50") ? 50 : req.includes("70") ? 70 : 100}`}</span>
                </div>
                <span className="text-muted-foreground italic">{info}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  const stock = premiumShopStock

  const tierConfig = {
    1: { label: "Bậc 1 · Huyền Thoại", desc: "60% Huyền Thoại · 30% Thần Thoại · 10% Siêu Việt", border: "border-[#e2b154]/60", text: "text-[#e2b154]", glow: "from-[#e2b154]/14 to-[#e8a87c]/10", next: level < 70 || towerRecord < 40 ? `Bậc 2: Cần Cấp 70 + Tầng 40 (hiện: Cấp ${level}, Tầng ${towerRecord})` : null },
    2: { label: "Bậc 2 · Thần Thoại", desc: "60% Thần Thoại · 35% Siêu Việt · 5% Thần Thánh", border: "border-[#7ab6e8]/60", text: "text-[#7ab6e8]", glow: "from-[#7ab6e8]/14 to-[#6ec89a]/10", next: level < 100 || towerRecord < 60 ? `Bậc 3: Cần Cấp 100 + Tầng 60 (hiện: Cấp ${level}, Tầng ${towerRecord})` : null },
    3: { label: "Bậc 3 · Nguyên Thủy", desc: "65% Siêu Việt · 34% Thần Thánh · 1% Nguyên Thủy", border: "border-[#e8a87c]/60", text: "text-[#e8a87c]", glow: "from-[#e8a87c]/16 to-[#e2b154]/10", next: null },
  }[tier]

  return (
    <Card className={cn("ornate-border border-2", tierConfig.border)}>
      <CardHeader className="pb-2">
        <div className={cn("rounded-xl p-3 bg-gradient-to-r mb-1", tierConfig.glow)}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className={cn("font-fantasy flex items-center gap-2 text-base", tierConfig.text)}>
              <Sparkles className="size-5" />
              Cửa Hàng Huyền Bảo
              <span className="text-xs font-sans font-medium opacity-85 border border-current/40 px-2 py-0.5 rounded">
                {tierConfig.label}
              </span>
            </CardTitle>
            <div className="text-xs text-muted-foreground bg-card/60 px-2 py-1 rounded border border-border">
              📅 Ngày {currentDay} · Làm mới sau <span className={cn("font-mono font-bold tabular-nums", tierConfig.text)}>{countdown}</span>
            </div>
          </div>
          <div className="text-frame-prose px-3 py-2 mt-2">
            <p className="text-xs text-[#dfd6c3]">{tierConfig.desc}</p>
          </div>
        </div>
        {tierConfig.next && (
          <div className="text-frame-lore px-3 py-1.5 mt-1">
            <p className="text-[11px] text-[#d7cfc0] italic">🔒 {tierConfig.next}</p>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {!stock ? (
          <div className="py-8 text-center text-muted-foreground text-sm">Đang tải...</div>
        ) : (
          <div className="grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
            {stock.items.map((si, idx) => (
              <ShopItemCard
                key={`premium-${si.itemId}-${idx}`}
                stockItem={si}
                gold={gold}
                onBuy={() => {
                  playSound("buy")
                  setTimeout(() => playSound("coin"), 85)
                  buyPremiumShopItem(idx)
                }}
              />
            ))}
            {stock.items.length === 0 && (
              <p className="col-span-4 text-center text-muted-foreground py-8 text-sm">
                Hết hàng — nhấn làm mới để lấy hàng mới.
              </p>
            )}
          </div>
        )}
        <div className="mt-4 flex justify-end">
          <Button
            variant="outline"
            size="sm"
            className={cn("font-sans font-semibold gap-1.5 border", tierConfig.border, tierConfig.text)}
            onClick={() => {
              playSound("ui_click")
              restockPremiumShop()
            }}
          >
            <Sparkles className="size-3.5" />
            Làm Mới Huyền Bảo
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
