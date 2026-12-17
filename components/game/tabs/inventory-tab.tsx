"use client"

import { useMemo, useState } from "react"
import { useGameSelector, useGameActions, resolveHeroProgressionSeal } from "@/lib/game/state/store"
import { ITEMS_BY_ID } from "@/lib/game/data/items"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { ROLE_LABEL } from "@/lib/game/data/factions"
import {
  RARITY_BG_CLASS,
  RARITY_LABEL,
  RARITY_TEXT_CLASS,
  rarityRank,
} from "@/lib/game/data/rarity"
import {
  computeSlotStatDiff,
  getEquippedInventoryMap,
  scoreItemForHero,
} from "@/lib/game/equip-score"
import { getItemInstancePrice, getItemSellPrice } from "@/lib/game/equip-roll"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { RealmBanner } from "@/components/game/realm-banner"
import { ItemArtwork } from "@/components/game/item-artwork"
import { ItemDetailPanel, ItemDescriptionPlaque } from "@/components/game/item-detail-panel"
import { IndieEmptyVignette } from "@/components/game/indie-art"
import { resolveHeroAvatarSrc, getHeroAvatarImgClass } from "@/lib/game/avatar/resolve-avatar"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import type { EquipSlot, InventoryItem, ItemTemplate, Rarity } from "@/lib/game/types"
import { toast } from "sonner"
import {
  Backpack,
  Check,
  Coins,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

const LUCK_POTION_IDS = new Set(["p_luck_small", "p_luck_medium", "p_luck_large"])
const LUCK_POTION_TIER: Record<string, 1 | 2 | 3> = {
  p_luck_small: 1,
  p_luck_medium: 2,
  p_luck_large: 3,
}

type SortMode = "rarity" | "price" | "quantity" | "name"
type EquipFilter = "all" | "unequipped" | "equipped"

function normalizeText(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim()
}

function EquipToHeroModal({
  inv,
  item,
  onClose,
}: {
  inv: InventoryItem
  item: ItemTemplate
  onClose: () => void
}) {
  const heroes = useGameSelector((s) => s.heroes)
  const inventory = useGameSelector((s) => s.inventory)
  const team = useGameSelector((s) => s.team)
  const clearedStage = useGameSelector((s) => s.clearedStage ?? 0)
  const accountLevel = useGameSelector((s) => s.level ?? 1)
  const { dispatch } = useGameActions()
  const { playSound } = useSound()
  const [heroSearch, setHeroSearch] = useState("")

  const progression = useMemo(
    () => ({ clearedStage, accountLevel }),
    [clearedStage, accountLevel],
  )

  const slot = item.slot as EquipSlot
  const teamSet = useMemo(() => new Set(team.filter(Boolean) as string[]), [team])
  const equippedMap = useMemo(() => getEquippedInventoryMap(heroes), [heroes])
  const currentOwner = equippedMap.get(inv.uid)

  const heroRows = useMemo(() => {
    const q = normalizeText(heroSearch)
    return heroes
      .map((h) => {
        const tpl = HEROES_BY_ID[h.templateId]
        if (!tpl) return null
        if (q) {
          const hay = normalizeText(`${tpl.name} ${ROLE_LABEL[tpl.role]} ${RARITY_LABEL[tpl.rarity]}`)
          if (!hay.includes(q)) return null
        }
        const isOnTeam = teamSet.has(h.uid)
        const isCurrentOwner = currentOwner?.heroUid === h.uid
        const curItemId = h.equipment?.[slot] ?? null
        const curInvUid = h.equipmentInvUid?.[slot] ?? null
        const curTpl = curItemId ? ITEMS_BY_ID[curItemId] : null
        const curScore = curItemId
          ? scoreItemForHero(h, tpl, inventory, slot, curItemId, curInvUid, progression)
          : -1
        const newScore = scoreItemForHero(h, tpl, inventory, slot, item.id, inv.uid, progression)
        const diffs = isCurrentOwner
          ? []
          : computeSlotStatDiff(h, tpl, inventory, slot, item.id, inv.uid, progression)
        const isUpgrade = !isCurrentOwner && (!curItemId || newScore > curScore + 2)
        const seal = resolveHeroProgressionSeal(h, tpl.rarity, progression)
        const itemOverTier = rarityRank(item.rarity) > rarityRank(seal.effectiveRarity)
        return {
          hero: h,
          tpl,
          isOnTeam,
          isCurrentOwner,
          curTpl,
          diffs,
          newScore,
          curScore,
          isUpgrade,
          itemOverTier,
          effectiveRarity: seal.effectiveRarity,
        }
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => {
        if (a.isCurrentOwner !== b.isCurrentOwner) return a.isCurrentOwner ? -1 : 1
        if (a.isOnTeam !== b.isOnTeam) return a.isOnTeam ? -1 : 1
        if (a.isUpgrade !== b.isUpgrade) return a.isUpgrade ? -1 : 1
        return b.newScore - a.newScore
      })
  }, [heroes, heroSearch, teamSet, currentOwner, slot, inventory, item.id, item.rarity, inv.uid, progression])

  const slotLabel = slot === "weapon" ? "Vũ Khí" : slot === "armor" ? "Giáp" : "Trang Sức"

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border-2 border-[#c79a4b]/60 bg-[#121522] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#c79a4b]/25 bg-[#171b2c] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ItemArtwork item={item} size="sm" />
            <div className="min-w-0">
              <h3 className={cn("font-fantasy font-bold text-sm sm:text-base truncate", RARITY_TEXT_CLASS[item.rarity])}>
                Trang bị {item.name}
              </h3>
              <p className="text-[11px] text-[#cfc7b8]">
                Ô {slotLabel} · Chọn anh hùng để mặc trực tiếp (xem trước chênh lệch chỉ số)
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="size-8 p-0 text-[#cfc7b8] hover:text-white shrink-0"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="px-4 py-2.5 border-b border-[#c79a4b]/15 bg-[#141827] flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="size-3.5 text-[#9f998d] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={heroSearch}
              onChange={(e) => setHeroSearch(e.target.value)}
              placeholder="Tìm tên anh hùng hoặc vai trò..."
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-[#c79a4b]/30 bg-[#0e111b] text-xs text-[#f4ecd8] placeholder:text-[#7e786c] focus:outline-none focus:border-[#e2b154]"
            />
          </div>
          <span className="text-[11px] text-[#b9b4aa] shrink-0 font-mono">{heroRows.length} tướng</span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2">
          {heroRows.length === 0 ? (
            <p className="text-center text-xs text-[#9f998d] py-8">Không tìm thấy anh hùng phù hợp.</p>
          ) : (
            heroRows.map(({ hero, tpl, isOnTeam, isCurrentOwner, curTpl, diffs, isUpgrade, itemOverTier, effectiveRarity }) => {
              const avatarSrc = resolveHeroAvatarSrc(tpl.id)
              return (
                <div
                  key={hero.uid}
                  className={cn(
                    "rounded-xl border p-2.5 flex items-center justify-between gap-2.5 transition-colors",
                    isCurrentOwner
                      ? "border-[#6ec89a]/55 bg-[#14231e]"
                      : isUpgrade
                      ? "border-[#e2b154]/45 bg-[#181b2a] hover:border-[#e2b154]/80"
                      : "border-[#c79a4b]/25 bg-[#151824]/90 hover:border-[#c79a4b]/55",
                  )}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="size-10 rounded-lg border border-[#c79a4b]/40 bg-[#0f121d] overflow-hidden shrink-0 flex items-center justify-center">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={tpl.name}
                          className={getHeroAvatarImgClass(tpl.id)}
                        />
                      ) : (
                        <Users className="size-4 text-[#e2b154]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={cn("font-fantasy font-bold text-xs sm:text-sm", RARITY_TEXT_CLASS[tpl.rarity])}>
                          {tpl.name}
                        </span>
                        <span className="text-[10px] font-mono text-[#e8cf97]">Cấp {hero.level}</span>
                        <span className="text-[10px] text-[#9f998d]">· {ROLE_LABEL[tpl.role]}</span>
                        {isOnTeam && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#7ab6e8]/20 text-[#9fd0f5] border border-[#7ab6e8]/40">
                            Đội hình
                          </span>
                        )}
                        {isUpgrade && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#6ec89a]/15 text-[#6ec89a] border border-[#6ec89a]/40">
                            Nâng cấp
                          </span>
                        )}
                        {itemOverTier && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-[#e2b154]/15 text-[#e2b154] border border-[#e2b154]/40">
                            Giảm lực theo ấn ({RARITY_LABEL[effectiveRarity]})
                          </span>
                        )}
                      </div>

                      <p className="text-[10.5px] text-[#b9b4aa] mt-0.5 truncate">
                        Hiện tại:{" "}
                        {curTpl ? (
                          <span className={cn("font-semibold", RARITY_TEXT_CLASS[curTpl.rarity])}>
                            {curTpl.name}
                          </span>
                        ) : (
                          <span className="text-[#9f998d] italic">Ô {slotLabel} trống</span>
                        )}
                      </p>

                      {!isCurrentOwner && diffs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {diffs.slice(0, 6).map((d) => (
                            <span
                              key={d.key}
                              className={cn(
                                "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border tabular-nums",
                                d.delta > 0
                                  ? "bg-[#6ec89a]/15 text-[#6ec89a] border-[#6ec89a]/35"
                                  : "bg-[#e05d4e]/15 text-[#e05d4e] border-[#e05d4e]/35",
                              )}
                            >
                              {d.delta > 0 ? "+" : ""}
                              {d.delta.toLocaleString()}
                              {d.isPct ? "%" : ""} {d.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {isCurrentOwner ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 px-2.5 text-xs shrink-0 border-amber-400/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                      onClick={() => {
                        playSound("ui_click")
                        dispatch({ type: "EQUIP_ITEM", heroUid: hero.uid, slot, itemId: null })
                        toast.info(`Đã tháo ${item.name} khỏi ${tpl.name}.`)
                      }}
                    >
                      Đang mặc · Tháo
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      className={cn("h-7 px-3 text-xs shrink-0", isUpgrade ? "btn-emerald" : "btn-gold")}
                      onClick={() => {
                        playSound("item_equip")
                        dispatch({
                          type: "EQUIP_ITEM",
                          heroUid: hero.uid,
                          slot,
                          itemId: item.id,
                          invUid: inv.uid,
                        })
                        toast.success(`Đã trang bị ${item.name} cho ${tpl.name}!`)
                        onClose()
                      }}
                    >
                      <ShieldCheck className="size-3.5 mr-1" />
                      Mặc
                    </Button>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

export function InventoryTab() {
  const inventory = useGameSelector((s) => s.inventory)
  const heroes = useGameSelector((s) => s.heroes)
  const luckBuff = useGameSelector((s) => s.luckBuff)
  const { sellItem, sellItemsBulk, toggleItemLock, useLuckPotion } = useGameActions()
  const { playSound } = useSound()

  const [filterKind, setFilterKind] = useState<"all" | "equip" | "potion" | "artifact">("all")
  const [equipFilter, setEquipFilter] = useState<EquipFilter>("all")
  const [sortMode, setSortMode] = useState<SortMode>("rarity")
  const [searchQuery, setSearchQuery] = useState("")
  const [bulkMode, setBulkMode] = useState(false)
  const [selectedUids, setSelectedUids] = useState<Set<string>>(new Set())
  const [equipModalUid, setEquipModalUid] = useState<string | null>(null)

  const totalUnits = inventory.reduce((s, i) => s + i.quantity, 0)
  const equippedMap = useMemo(() => getEquippedInventoryMap(heroes), [heroes])

  const equipModalEntry = useMemo(() => {
    if (!equipModalUid) return null
    const inv = inventory.find((i) => i.uid === equipModalUid)
    if (!inv) return null
    const item = ITEMS_BY_ID[inv.itemId]
    if (!item || item.kind !== "equip" || !item.slot) return null
    return { inv, item }
  }, [equipModalUid, inventory])

  const filteredEntries = useMemo(() => {
    const q = normalizeText(searchQuery)
    const list = inventory
      .map((inv) => ({ inv, item: ITEMS_BY_ID[inv.itemId] }))
      .filter(({ inv, item }) => {
        if (!item) return false
        if (filterKind !== "all" && item.kind !== filterKind) return false
        const isEquipped = equippedMap.has(inv.uid)
        if (equipFilter === "equipped" && !isEquipped) return false
        if (equipFilter === "unequipped" && isEquipped) return false
        if (q) {
          const hay = normalizeText(`${item.name} ${item.description} ${RARITY_LABEL[item.rarity]}`)
          if (!hay.includes(q)) return false
        }
        return true
      })

    list.sort((a, b) => {
      if (sortMode === "rarity") {
        const diff = rarityRank(b.item.rarity) - rarityRank(a.item.rarity)
        if (diff !== 0) return diff
        return getItemInstancePrice(b.item, b.inv) - getItemInstancePrice(a.item, a.inv)
      }
      if (sortMode === "price") {
        return getItemInstancePrice(b.item, b.inv) - getItemInstancePrice(a.item, a.inv)
      }
      if (sortMode === "quantity") {
        return b.inv.quantity - a.inv.quantity
      }
      return a.item.name.localeCompare(b.item.name, "vi")
    })

    return list
  }, [inventory, filterKind, equipFilter, searchQuery, sortMode, equippedMap])

  // Group filtered items
  const groups = useMemo(() => {
    const map: Record<string, Array<{ inv: InventoryItem; item: ItemTemplate }>> = {}
    for (const entry of filteredEntries) {
      const it = entry.item
      const key =
        it.kind === "equip"
          ? `Trang Bị · ${it.slot === "weapon" ? "Vũ Khí" : it.slot === "armor" ? "Giáp" : "Trang Sức"}`
          : it.kind === "potion"
          ? "Bình Thuốc"
          : it.kind === "artifact"
          ? "Cổ Vật"
          : "Vật Liệu"
      map[key] = map[key] || []
      map[key].push(entry)
    }
    return map
  }, [filteredEntries])

  const toggleSelect = (uid: string) => {
    playSound("ui_click")
    setSelectedUids((prev) => {
      const next = new Set(prev)
      if (next.has(uid)) next.delete(uid)
      else next.add(uid)
      return next
    })
  }

  const selectByRarity = (rarity: Rarity) => {
    playSound("ui_click")
    setSelectedUids((prev) => {
      const next = new Set(prev)
      for (const { inv, item } of filteredEntries) {
        if (item.rarity !== rarity) continue
        if (inv.locked || equippedMap.has(inv.uid)) continue
        next.add(inv.uid)
      }
      return next
    })
  }

  const selectedSummary = useMemo(() => {
    let itemsCount = 0
    let goldGain = 0
    for (const inv of inventory) {
      if (!selectedUids.has(inv.uid) || inv.locked || equippedMap.has(inv.uid)) continue
      const it = ITEMS_BY_ID[inv.itemId]
      if (!it) continue
      itemsCount += inv.quantity
      goldGain += getItemSellPrice(it, inv) * inv.quantity
    }
    return { itemsCount, goldGain }
  }, [inventory, selectedUids, equippedMap])

  const handleConfirmBulkSell = () => {
    if (selectedSummary.itemsCount <= 0) return
    playSound("coin")
    sellItemsBulk([...selectedUids])
    setSelectedUids(new Set())
    setBulkMode(false)
  }

  const headerBanner = (
    <RealmBanner
      theme="inventory"
      compact
      title="Kho Báu & Cổ Vật"
      icon={<Backpack className="size-3.5" />}
      right={
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/35 bg-[#141724]/90 p-0.5">
            {([
              ["all", "Tất Cả"],
              ["equip", "Trang Bị"],
              ["potion", "Thuốc"],
              ["artifact", "Cổ Vật"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setFilterKind(key)
                }}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-sans font-bold transition-colors cursor-pointer",
                  filterKind === key
                    ? "bg-[#6ec89a]/20 text-[#96e0b7] border border-[#6ec89a]/45"
                    : "text-[#cfc7b8] hover:text-[#f8f1e0]",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="rounded-lg border border-[#6ec89a]/40 bg-[#6ec89a]/15 px-2.5 py-1 font-mono text-xs font-extrabold text-[#96e0b7]">
            {inventory.length} loại · {totalUnits} món
          </span>
        </div>
      }
    />
  )

  if (inventory.length === 0) {
    return (
      <div className="tab-workspace">
        {headerBanner}
        <div className="flex-1 flex items-center justify-center">
          <IndieEmptyVignette
            variant="chest"
            title="Kho Báu Đang Trống"
            subtitle="Hãy ghé Chợ Hoàng Gia mua trang bị hoặc khai quật cổ vật để lấp đầy rương châu báu."
          />
        </div>
      </div>
    )
  }

  return (
    <div className="tab-workspace">
      {headerBanner}

      {equipModalEntry && (
        <EquipToHeroModal
          inv={equipModalEntry.inv}
          item={equipModalEntry.item}
          onClose={() => setEquipModalUid(null)}
        />
      )}

      {/* Search, Filter, Sort & Bulk Sell Controls */}
      <div className="rounded-xl border border-[#c79a4b]/30 bg-[#141724]/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search className="size-3.5 text-[#9f998d] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, hiệu ứng, độ hiếm..."
              className="w-full h-7.5 pl-8 pr-2.5 rounded-lg border border-[#c79a4b]/30 bg-[#0e111b] text-xs text-[#f4ecd8] placeholder:text-[#7e786c] focus:outline-none focus:border-[#e2b154]"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-[#c79a4b]/25 bg-[#0e111b] p-0.5 text-[11px]">
            {([
              ["all", "Tất cả"],
              ["unequipped", "Chưa mặc"],
              ["equipped", "Đang mặc"],
            ] as const).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  playSound("ui_click")
                  setEquipFilter(k)
                }}
                className={cn(
                  "px-2 py-0.5 rounded-md transition-colors cursor-pointer",
                  equipFilter === k
                    ? "bg-[#e2b154]/20 text-[#f8de7e] font-bold"
                    : "text-[#b9b4aa] hover:text-[#f4ecd8]",
                )}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            value={sortMode}
            onChange={(e) => {
              playSound("ui_click")
              setSortMode(e.target.value as SortMode)
            }}
            className="h-7.5 rounded-lg border border-[#c79a4b]/30 bg-[#0e111b] px-2 text-xs text-[#e8cf97] focus:outline-none focus:border-[#e2b154]"
            aria-label="Sắp xếp kho đồ"
          >
            <option value="rarity">Xếp: Độ hiếm</option>
            <option value="price">Xếp: Giá trị</option>
            <option value="quantity">Xếp: Số lượng</option>
            <option value="name">Xếp: Tên A–Z</option>
          </select>
        </div>

        <Button
          size="sm"
          variant={bulkMode ? "destructive" : "outline"}
          className={cn(
            "h-7.5 px-3 text-xs shrink-0",
            !bulkMode && "border-amber-400/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20",
          )}
          onClick={() => {
            playSound("ui_click")
            setBulkMode((v) => !v)
            setSelectedUids(new Set())
          }}
        >
          <Trash2 className="size-3.5 mr-1.5" />
          {bulkMode ? "Thoát Bán Nhanh" : "Bán Nhanh Hàng Loạt"}
        </Button>
      </div>

      {bulkMode && (
        <div className="rounded-xl border border-[#e05d4e]/45 bg-[#24141c]/95 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-[#f29f95] mr-1">Chọn nhanh:</span>
            {(["common", "rare", "epic"] as const).map((r) => (
              <Button
                key={r}
                size="sm"
                variant="outline"
                className="h-6 px-2 text-[11px] border-[#c79a4b]/40 bg-[#141724] text-[#e8cf97]"
                onClick={() => selectByRarity(r)}
              >
                + {RARITY_LABEL[r]}
              </Button>
            ))}
            {selectedUids.size > 0 && (
              <Button
                size="sm"
                variant="ghost"
                className="h-6 px-2 text-[11px] text-[#cfc7b8]"
                onClick={() => {
                  playSound("ui_click")
                  setSelectedUids(new Set())
                }}
              >
                Bỏ chọn
              </Button>
            )}
            <span className="text-[11px] text-[#b9b4aa] ml-1">
              (Đồ đã khóa hoặc đang mặc tự động được giữ lại)
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
              {selectedSummary.itemsCount > 0
                ? `${selectedSummary.itemsCount} món · +${selectedSummary.goldGain.toLocaleString()}🪙`
                : "Chưa chọn món nào"}
            </span>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-7 px-3 text-xs"
                  disabled={selectedSummary.itemsCount === 0}
                  onClick={() => playSound("ui_click")}
                >
                  Bán ({selectedSummary.itemsCount})
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="font-fantasy">
                    Xác nhận bán {selectedSummary.itemsCount} vật phẩm?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Bạn sẽ thu về{" "}
                    <strong className="text-[#e2b154]">
                      {selectedSummary.goldGain.toLocaleString()} vàng
                    </strong>
                    . Toàn bộ vật phẩm đang khóa hoặc đang được anh hùng mặc sẽ không bị bán.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel onClick={() => playSound("ui_click")}>Hủy</AlertDialogCancel>
                  <AlertDialogAction onClick={handleConfirmBulkSell}>
                    Xác Nhận Bán
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      )}

      {luckBuff && (
        <div className="rounded-xl border border-[#e2b154]/55 bg-gradient-to-r from-[#e2b154]/18 via-[#e2b154]/8 to-transparent px-3.5 py-2 flex items-center gap-3 shrink-0">
          <Sparkles className="size-4 text-[#e2b154] shrink-0" />
          <p className="font-sans font-bold text-xs text-[#f8de7e]">
            ✨ May Mắn đang hoạt động! +{[0, 25, 50, 75][luckBuff.tier]}% · còn{" "}
            <span className="text-[#e2b154]">{luckBuff.rollsLeft}</span> lượt triệu hồi
          </p>
        </div>
      )}

      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 space-y-3">
        {Object.entries(groups).length === 0 ? (
          <IndieEmptyVignette
            variant="chest"
            title="Không Có Vật Phẩm Phù Hợp"
            subtitle="Chưa có món đồ nào khớp bộ lọc hoặc từ khóa tìm kiếm bạn đang chọn."
          />
        ) : (
          Object.entries(groups).map(([group, entries]) => (
            <Card key={group} className="ornate-border border-[#c79a4b]/30">
              <CardHeader className="py-2.5 px-3.5 border-b border-[#c79a4b]/20">
                <CardTitle className="font-fantasy text-sm text-[#e8cf97] flex items-center gap-2">
                  <Backpack className="size-4 text-[#e2b154] shrink-0" />
                  {group}
                  <span className="text-xs font-mono text-[#6ec89a]">({entries.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2.5 sm:p-3">
                <div className="grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                  {entries.map(({ inv, item: it }) => {
                    const isLuckPotion = LUCK_POTION_IDS.has(inv.itemId)
                    const tier = LUCK_POTION_TIER[inv.itemId]
                    const owner = equippedMap.get(inv.uid)
                    const isProtected = !!inv.locked || !!owner
                    const isSelected = selectedUids.has(inv.uid)
                    const unitPrice = getItemSellPrice(it, inv)
                    const slotTag =
                      it.kind === "equip"
                        ? it.slot === "weapon"
                          ? "Vũ Khí"
                          : it.slot === "armor"
                          ? "Giáp"
                          : "Trang Sức"
                        : it.kind === "potion"
                        ? "Dược Phẩm"
                        : it.kind === "artifact"
                        ? "Cổ Vật"
                        : "Vật Liệu"

                    return (
                      <div
                        key={inv.uid}
                        onClick={() => {
                          if (bulkMode && !isProtected) toggleSelect(inv.uid)
                        }}
                        className={cn(
                          "item-card-frame relative rounded-xl border-2 p-3 transition-all duration-150 flex flex-col justify-between",
                          RARITY_BG_CLASS[it.rarity],
                          bulkMode && !isProtected && "cursor-pointer hover:-translate-y-0.5",
                          bulkMode && isProtected && "opacity-65",
                          bulkMode && isSelected && "ring-2 ring-rose-400 border-rose-400!",
                        )}
                      >
                        <div>
                          <div className="flex items-start gap-2.5">
                            <ItemArtwork item={it} size="md" />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-1">
                                <h4
                                  className={cn(
                                    "font-fantasy font-bold text-sm leading-tight",
                                    RARITY_TEXT_CLASS[it.rarity],
                                  )}
                                >
                                  {isLuckPotion && "✨ "}
                                  {it.name}
                                </h4>
                                <div className="flex items-center gap-1 shrink-0">
                                  {bulkMode && !isProtected && (
                                    <span
                                      className={cn(
                                        "size-5 rounded-md border flex items-center justify-center",
                                        isSelected
                                          ? "bg-rose-500 border-rose-300 text-white"
                                          : "bg-[#121522] border-[#c79a4b]/40 text-transparent",
                                      )}
                                    >
                                      <Check className="size-3" />
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      playSound("ui_click")
                                      toggleItemLock(inv.uid)
                                    }}
                                    title={inv.locked ? "Mở khóa vật phẩm" : "Khóa vật phẩm (tránh bán nhầm)"}
                                    className={cn(
                                      "size-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer",
                                      inv.locked
                                        ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                                        : "border-[#c79a4b]/25 bg-[#121522]/80 text-[#9f998d] hover:text-[#f8de7e]",
                                    )}
                                  >
                                    {inv.locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
                                  </button>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 mt-1 flex-wrap text-[10px]">
                                <span
                                  className={cn(
                                    "font-sans font-bold uppercase tracking-wider",
                                    RARITY_TEXT_CLASS[it.rarity],
                                  )}
                                >
                                  {RARITY_LABEL[it.rarity]}
                                </span>
                                <span className="text-[#c79a4b]/45" aria-hidden>·</span>
                                <span className="text-[#b9b4aa]">{slotTag}</span>
                                <span className="text-[#c79a4b]/45" aria-hidden>·</span>
                                <span className="font-mono font-bold text-[#e8cf97]">×{inv.quantity}</span>
                              </div>

                              {owner && (
                                <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-[#7ab6e8]/45 bg-[#7ab6e8]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#a8d0ee]">
                                  <UserCheck className="size-3 shrink-0" />
                                  <span className="truncate">Đang mặc: {owner.heroName}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          <ItemDescriptionPlaque description={it.description} className="mt-2.5" />

                          <ItemDetailPanel
                            item={it}
                            innate={inv.innate}
                            rolledStats={inv.rolledStats}
                            rolledStatMult={inv.rolledStatMult}
                            rolledPrice={inv.rolledPrice}
                            hideDescription
                            className="mt-2"
                          />
                        </div>

                        <div
                          className="mt-3 pt-2.5 border-t border-[#c79a4b]/20 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 text-amber-300 font-bold text-xs tabular-nums">
                              <Coins className="size-3.5" />
                              <span className="font-mono">{unitPrice.toLocaleString()}</span>
                              <span className="text-[#9f998d] font-normal">/cái</span>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap justify-end">
                              {it.kind === "equip" && it.slot && (
                                <Button
                                  size="sm"
                                  className="btn-cyan text-xs px-2.5 h-7"
                                  onClick={() => {
                                    playSound("ui_click")
                                    setEquipModalUid(inv.uid)
                                  }}
                                >
                                  <Users className="size-3 mr-1" />
                                  {owner ? "Đổi tướng" : "Mặc cho tướng"}
                                </Button>
                              )}
                              {isLuckPotion && (
                                <Button
                                  size="sm"
                                  className="btn-gold text-xs px-2.5 h-7"
                                  onClick={() => {
                                    playSound("treasure")
                                    useLuckPotion(inv.uid, tier)
                                  }}
                                >
                                  <Sparkles className="size-3 mr-1" />
                                  Dùng
                                </Button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isProtected}
                              title={
                                inv.locked
                                  ? "Vật phẩm đang khóa"
                                  : owner
                                  ? `Đang được ${owner.heroName} trang bị`
                                  : "Bán 1 cái"
                              }
                              className="h-6.5 px-2.5 text-[11px] border-[#6ec89a]/45 bg-[#6ec89a]/15 text-[#96e0b7] hover:bg-[#6ec89a]/25 disabled:opacity-45"
                              onClick={() => {
                                playSound("coin")
                                sellItem(inv.uid, 1)
                              }}
                            >
                              {inv.quantity > 1 ? "Bán 1" : "Bán"}
                            </Button>
                            {inv.quantity > 1 && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isProtected}
                                title={
                                  inv.locked
                                    ? "Vật phẩm đang khóa"
                                    : owner
                                    ? `Đang được ${owner.heroName} trang bị`
                                    : `Bán tất cả ×${inv.quantity} (+${(unitPrice * inv.quantity).toLocaleString()}🪙)`
                                }
                                className="h-6.5 px-2 text-[11px] border-amber-400/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-45"
                                onClick={() => {
                                  playSound("coin")
                                  sellItem(inv.uid, inv.quantity)
                                }}
                              >
                                Bán hết (×{inv.quantity})
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
