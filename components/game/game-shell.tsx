"use client"

import { useGameSelector, usePersistableState } from "@/lib/game/state/store"
import { checkObjectiveCompletion } from "@/lib/game/data/quests"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Swords, Sparkles, ShoppingBag, Backpack,
  Users, Brain, Scroll, Feather, Skull, Castle, CalendarDays, Globe,
  BookOpen, ScrollText, GitBranch, Lock, RotateCw, X, PanelLeftClose, PanelLeftOpen, Target,
} from "lucide-react"
import { Header } from "./header"
import { CombatScreen } from "./combat-screen"
import { AetheriaArtMonogram, AetheriaArtTitle } from "./aetheria-logo"
import dynamic from "next/dynamic"
import { cn } from "@/lib/utils"
import { getMusicMuted, getMusicVolume, useMusicPlayer, useSound } from "@/hooks/use-sound"
import { getSharedPortalAudio } from "@/lib/game/audio/portal-audio"
import type { ActiveEvent } from "@/lib/game/types"
import lobbyMistBridgeBg from "@/src/assets/images/lobby_mist_bridge_bg_1796961599947.jpg"

const EMPTY_EVENTS: ActiveEvent[] = []

function TabLoading() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="flex flex-col items-center gap-3">
        <div className="game-spinner" />
        <span className="text-xs text-[#d7cfc0] font-medium tracking-wide">Đang mở bản đồ khu vực...</span>
      </div>
    </div>
  )
}

const BattleTab       = dynamic(() => import("./tabs/battle-tab").then(m => m.BattleTab),       { loading: TabLoading, ssr: false })
const RecruitTab      = dynamic(() => import("./tabs/recruit-tab").then(m => m.RecruitTab),     { loading: TabLoading, ssr: false })
const ShopTab         = dynamic(() => import("./tabs/shop-tab").then(m => m.ShopTab),           { loading: TabLoading, ssr: false })
const InventoryTab    = dynamic(() => import("./tabs/inventory-tab").then(m => m.InventoryTab), { loading: TabLoading, ssr: false })
const HeroesTab       = dynamic(() => import("./tabs/heroes-tab").then(m => m.HeroesTab),       { loading: TabLoading, ssr: false })
const StatsTab        = dynamic(() => import("./tabs/stats-tab").then(m => m.StatsTab),         { loading: TabLoading, ssr: false })
const SkillTreeTab    = dynamic(() => import("./tabs/skill-tree-tab").then(m => m.SkillTreeTab), { loading: TabLoading, ssr: false })
const QuestTab        = dynamic(() => import("./tabs/quest-tab").then(m => m.QuestTab),         { loading: TabLoading, ssr: false })
const BlessingPactTab = dynamic(() => import("./tabs/blessing-pact-tab").then(m => m.BlessingPactTab), { loading: TabLoading, ssr: false })
const RaidTab         = dynamic(() => import("./tabs/raid-tab").then(m => m.RaidTab),           { loading: TabLoading, ssr: false })
const TowerTab        = dynamic(() => import("./tabs/tower-tab").then(m => m.TowerTab),         { loading: TabLoading, ssr: false })
const EventTab        = dynamic(() => import("./tabs/event-tab").then(m => m.EventTab),         { loading: TabLoading, ssr: false })
const CommunityTab    = dynamic(() => import("./tabs/community-tab").then(m => m.CommunityTab), { loading: TabLoading, ssr: false })
const CodexTab        = dynamic(() => import("./tabs/codex-tab").then(m => m.CodexTab),         { loading: TabLoading, ssr: false })
const BattleLogTab    = dynamic(() => import("./tabs/battle-log-tab").then(m => m.BattleLogTab),{ loading: TabLoading, ssr: false })
const TrainingTab     = dynamic(() => import("./tabs/training-tab").then(m => m.TrainingTab),   { loading: TabLoading, ssr: false })

type TabId =
  | "battle" | "recruit" | "shop" | "inventory" | "heroes"
  | "codex" | "stats" | "skilltree" | "quests" | "blessings"
  | "raid" | "tower" | "training" | "events" | "battlelog" | "community"

interface TabDef {
  id: TabId
  label: string
  icon: React.ElementType
  iconColor: string
  iconBg: string
  activeClass: string
  barColor: string
  tabBg: string
  group: "main" | "manage" | "content" | "extra"
}

const TABS: TabDef[] = [
  {
    id: "battle", label: "Chiến Đấu", icon: Swords,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/18 border-[#e2b154]/42",
    activeClass: "bg-gradient-to-r from-[#e2b154]/24 via-[#c78b33]/12 to-transparent border-[#e2b154]/60",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-battle", group: "main",
  },
  {
    id: "heroes", label: "Anh Hùng", icon: Users,
    iconColor: "text-[#7ab6e8]", iconBg: "bg-[#7ab6e8]/16 border-[#7ab6e8]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-heroes", group: "main",
  },
  {
    id: "recruit", label: "Triệu Hồi", icon: Sparkles,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/16 border-[#e2b154]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-recruit", group: "main",
  },
  {
    id: "shop", label: "Cửa Hàng", icon: ShoppingBag,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/16 border-[#e2b154]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-shop", group: "main",
  },
  {
    id: "inventory", label: "Kho Đồ", icon: Backpack,
    iconColor: "text-[#6ec89a]", iconBg: "bg-[#6ec89a]/16 border-[#6ec89a]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-inventory", group: "main",
  },
  {
    id: "raid", label: "Đột Kích", icon: Skull,
    iconColor: "text-[#e88174]", iconBg: "bg-[#e05d4e]/16 border-[#e05d4e]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-raid", group: "extra",
  },
  {
    id: "tower", label: "Tháp Vô Tận", icon: Castle,
    iconColor: "text-[#7ab6e8]", iconBg: "bg-[#7ab6e8]/16 border-[#7ab6e8]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-tower", group: "extra",
  },
  {
    id: "training", label: "Phòng Tập", icon: Target,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/16 border-[#e2b154]/38",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-battle", group: "extra",
  },
  {
    id: "quests", label: "Nhiệm Vụ", icon: Scroll,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/15 border-[#e2b154]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-quests", group: "manage",
  },
  {
    id: "blessings", label: "Phúc & Khế Ước", icon: Feather,
    iconColor: "text-[#6ec89a]", iconBg: "bg-[#6ec89a]/15 border-[#6ec89a]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-blessings", group: "manage",
  },
  {
    id: "events", label: "Sự Kiện", icon: CalendarDays,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/15 border-[#e2b154]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-quests", group: "manage",
  },
  {
    id: "stats", label: "Chỉ Số", icon: Brain,
    iconColor: "text-[#7ab6e8]", iconBg: "bg-[#7ab6e8]/15 border-[#7ab6e8]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-stats", group: "manage",
  },
  {
    id: "skilltree", label: "Kỹ Năng", icon: GitBranch,
    iconColor: "text-[#6ec89a]", iconBg: "bg-[#6ec89a]/15 border-[#6ec89a]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-stats", group: "manage",
  },
  {
    id: "codex", label: "Thư Viện", icon: BookOpen,
    iconColor: "text-[#f8de7e]", iconBg: "bg-[#e2b154]/15 border-[#e2b154]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-heroes", group: "content",
  },
  {
    id: "battlelog", label: "Nhật Ký", icon: ScrollText,
    iconColor: "text-[#e88174]", iconBg: "bg-[#e05d4e]/15 border-[#e05d4e]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-battle", group: "content",
  },
  {
    id: "community", label: "Cộng Đồng", icon: Globe,
    iconColor: "text-[#7ab6e8]", iconBg: "bg-[#7ab6e8]/15 border-[#7ab6e8]/35",
    activeClass: "bg-gradient-to-r from-[#e2b154]/22 via-[#c78b33]/10 to-transparent border-[#e2b154]/58",
    barColor: "bg-[#e2b154]", tabBg: "tab-bg-stats", group: "content",
  },
]

const SIDEBAR_GROUPS: Array<{ key: TabDef["group"]; label: string }> = [
  { key: "main",    label: "Hành Trình" },
  { key: "extra",   label: "Thử Thách" },
  { key: "manage",  label: "Tu Luyện" },
  { key: "content", label: "Biên Niên" },
]

const TAB_CONTENT: Record<TabId, React.ElementType> = {
  battle: BattleTab, recruit: RecruitTab, shop: ShopTab,
  inventory: InventoryTab, heroes: HeroesTab, stats: StatsTab,
  skilltree: SkillTreeTab, quests: QuestTab, blessings: BlessingPactTab,
  raid: RaidTab, tower: TowerTab, training: TrainingTab, events: EventTab,
  battlelog: BattleLogTab, community: CommunityTab, codex: CodexTab,
}

export function GameShell({ onRequestLogout }: { onRequestLogout?: () => void }) {
  const [activeTab, setActiveTab] = useState<TabId>("battle")
  const [railCollapsed, setRailCollapsed] = useState(false)
  const [rotateHintDismissed, setRotateHintDismissed] = useState(false)

  const { startMusic, stopMusic } = useMusicPlayer()
  const { playSound } = useSound()
  const seenEventKeysRef = useRef<Set<string> | null>(null)
  const audioUnlockedRef = useRef(false)
  const lobbyAfterSfxUnsubRef = useRef<(() => void) | null>(null)

  const hasCombat = useGameSelector(s => !!s.combat)
  const activeTabRef = useRef<TabId>(activeTab)
  const hasCombatRef = useRef<boolean>(hasCombat)
  activeTabRef.current = activeTab
  hasCombatRef.current = hasCombat

  const getTabMusicMode = useCallback((tab: TabId) => {
    if (tab === "recruit" || tab === "blessings" || tab === "skilltree") return "sanctuary" as const
    if (tab === "shop" || tab === "inventory" || tab === "quests") return "tavern" as const
    if (tab === "tower" || tab === "raid" || tab === "events" || tab === "training") return "tower" as const
    return "lobby" as const
  }, [])

  const handleLogoutWithAudioStop = useCallback(() => {
    if (lobbyAfterSfxUnsubRef.current) {
      lobbyAfterSfxUnsubRef.current()
      lobbyAfterSfxUnsubRef.current = null
    }
    stopMusic()
    const portalAudio = getSharedPortalAudio()
    portalAudio.syncSettings(getMusicMuted(), getMusicVolume())
    portalAudio.primeOnGesture()
    portalAudio.triggerLogoutSequence()
    onRequestLogout?.()
  }, [stopMusic, onRequestLogout])

  useEffect(() => {
    const portalAudio = getSharedPortalAudio()
    const syncPortalAudio = () => {
      portalAudio.syncSettings(getMusicMuted(), getMusicVolume())
    }
    syncPortalAudio()
    window.addEventListener("aetheria-audio-changed", syncPortalAudio)

    let mounted = true
    if (portalAudio.isTransitionSfxPlaying()) {
      audioUnlockedRef.current = true
      lobbyAfterSfxUnsubRef.current = portalAudio.whenTransitionSfxDone(() => {
        lobbyAfterSfxUnsubRef.current = null
        if (mounted && !hasCombatRef.current) {
          startMusic(getTabMusicMode(activeTabRef.current))
        }
      })
    }

    return () => {
      mounted = false
      window.removeEventListener("aetheria-audio-changed", syncPortalAudio)
      if (lobbyAfterSfxUnsubRef.current) {
        lobbyAfterSfxUnsubRef.current()
        lobbyAfterSfxUnsubRef.current = null
      }
    }
  }, [getTabMusicMode, startMusic])

  useEffect(() => {
    const unlock = () => {
      if (audioUnlockedRef.current) return
      audioUnlockedRef.current = true
      if (!hasCombat) {
        startMusic(getTabMusicMode(activeTab))
      }
      window.removeEventListener("pointerdown", unlock, true)
    }
    window.addEventListener("pointerdown", unlock, true)
    return () => window.removeEventListener("pointerdown", unlock, true)
  }, [activeTab, getTabMusicMode, hasCombat, startMusic])

  useEffect(() => {
    if (!audioUnlockedRef.current || hasCombat) return
    startMusic(getTabMusicMode(activeTab))
  }, [activeTab, getTabMusicMode, hasCombat, startMusic])

  const statPoints         = useGameSelector(s => s.statPoints)
  const skillPoints        = useGameSelector(s => s.skillPoints)
  const towerState         = useGameSelector(s => s.towerState)
  const isInTower          = !!towerState
  const activeEvents       = useGameSelector(s => s.activeEvents ?? EMPTY_EVENTS)
  const battleHistoryCount = useGameSelector(s => (s.battleHistory ?? []).length)
  const heroesCount        = useGameSelector(s => s.heroes.length)
  const teamCount          = useGameSelector(s => {
    let n = 0
    for (let i = 0; i < s.team.length; i++) if (s.team[i]) n++
    return n
  })
  const currentStage       = useGameSelector(s => s.currentStage)
  const persistState       = usePersistableState()
  const claimableCount     = useMemo(() => {
    const qs = persistState.questState
    return qs
      ? (qs.active ?? []).filter(q => !q.completed && checkObjectiveCompletion(q.objective, persistState, qs)).length
      : 0
  }, [persistState])

  useEffect(() => {
    const keys = activeEvents.map((e, i) => String((e as { id?: string; title?: string }).id ?? (e as { title?: string }).title ?? i))
    if (seenEventKeysRef.current === null) {
      seenEventKeysRef.current = new Set(keys)
      return
    }
    const prev = seenEventKeysRef.current
    const hasNew = keys.some(k => !prev.has(k))
    seenEventKeysRef.current = new Set(keys)
    if (hasNew) {
      playSound("event_notify")
    }
  }, [activeEvents, playSound])

  const dots = useMemo<Partial<Record<TabId, string>>>(() => ({
    stats:     statPoints > 0          ? "bg-[#e2b154]" : "",
    skilltree: skillPoints > 0         ? "bg-[#6ec89a]" : "",
    quests:    claimableCount > 0      ? "bg-[#6ec89a]" : "",
    tower:     towerState              ? "bg-[#f0be59]" : "",
    events:    activeEvents.length > 0 ? "bg-[#e05d4e]" : "",
    battlelog: battleHistoryCount > 0  ? "bg-[#6eb5eb]" : "",
  }), [statPoints, skillPoints, claimableCount, towerState, activeEvents.length, battleHistoryCount])

  const counts = useMemo<Partial<Record<TabId, number>>>(() => ({
    stats:     statPoints > 0 ? statPoints : undefined,
    skilltree: skillPoints > 0 ? skillPoints : undefined,
    quests:    claimableCount > 0 ? claimableCount : undefined,
    events:    activeEvents.length > 0 ? activeEvents.length : undefined,
  }), [statPoints, skillPoints, claimableCount, activeEvents.length])

  const currentTabDef  = TABS.find(t => t.id === activeTab)!
  const CurrentContent = TAB_CONTENT[activeTab]

  const handleTabClick = (id: TabId) => {
    if (isInTower && id !== "tower") return
    playSound("ui_click")
    setActiveTab(id)
  }

  return (
    <div className="game-root game-root-landscape relative flex flex-row h-dvh overflow-hidden w-full">
      {/* ── FULL-BLEED PAINTERLY CANYON BRIDGE BACKDROP (Shared across all lobby tabs) ── */}
      {!hasCombat && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden">
          <img
            src={lobbyMistBridgeBg.src}
            alt=""
            className="h-full w-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(14, 22, 33, 0.42) 0%, rgba(16, 25, 37, 0.30) 38%, rgba(13, 20, 30, 0.48) 100%)",
            }}
          />
        </div>
      )}

      {/* ── UNIFIED HORIZONTAL GUILD COMMAND RAIL (Always side-docked; ultra-compact on mobile) ── */}
      <aside
        className={cn(
          "relative flex-col shrink-0 game-sidebar h-dvh z-30 select-none transition-[width] duration-200",
          railCollapsed ? "w-12" : "w-12 sm:w-[118px] lg:w-52",
          hasCombat ? "!hidden" : "flex game-sidebar-landscape",
        )}
      >
        <div className="p-1.5 sm:p-2 border-b border-[#f1e5c6]/20 bg-gradient-to-b from-[#202e40]/45 to-transparent space-y-1.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className={cn("flex items-center min-w-0", railCollapsed && "mx-auto")}>
              {railCollapsed ? (
                <AetheriaArtMonogram />
              ) : (
                <>
                  <AetheriaArtMonogram className="sm:hidden" />
                  <AetheriaArtTitle
                    variant="compact"
                    subtitle="Biên Niên Sử 2D"
                    className="hidden sm:flex items-start"
                  />
                </>
              )}
            </div>

            {!railCollapsed && (
              <button
                type="button"
                onClick={() => { playSound("ui_click"); setRailCollapsed(true) }}
                title="Thu gọn thanh bên"
                aria-label="Thu gọn thanh bên"
                className="hidden sm:grid place-items-center size-6 rounded-md text-[#b8b1a1] hover:text-[#f8de7e] hover:bg-[#e2b154]/10 shrink-0 cursor-pointer"
              >
                <PanelLeftClose className="size-3.5" />
              </button>
            )}
          </div>

          {railCollapsed && (
            <button
              type="button"
              onClick={() => { playSound("ui_click"); setRailCollapsed(false) }}
              title="Mở rộng thanh bên"
              aria-label="Mở rộng thanh bên"
              className="hidden sm:grid place-items-center w-full h-6 rounded-md text-[#b8b1a1] hover:text-[#f8de7e] hover:bg-[#e2b154]/10 cursor-pointer"
            >
              <PanelLeftOpen className="size-3.5" />
            </button>
          )}

          {!railCollapsed && (
            <div className="hidden sm:grid [@media(max-height:580px)]:hidden grid-cols-3 gap-1 rounded-md bg-[#121c28]/52 border border-[#f1e5c6]/22 py-1.5 px-1 text-center">
              <div>
                <p className="text-[10px] text-[#bac4d0] leading-none">Ải</p>
                <p className="font-mono text-[11px] font-bold text-[#f7ebd0] tabular-nums mt-0.5">{currentStage}</p>
              </div>
              <div className="border-x border-[#f1e5c6]/18">
                <p className="text-[10px] text-[#bac4d0] leading-none">Đội</p>
                <p className="font-mono text-[11px] font-bold text-[#89c6f2] tabular-nums mt-0.5">{teamCount}/6</p>
              </div>
              <div>
                <p className="text-[10px] text-[#bac4d0] leading-none">Tướng</p>
                <p className="font-mono text-[11px] font-bold text-[#86d6ad] tabular-nums mt-0.5">{heroesCount}</p>
              </div>
            </div>
          )}
        </div>

        {isInTower && !railCollapsed && (
          <div className="hidden sm:flex mx-1.5 mt-1.5 px-2 py-1 rounded-lg bg-[#172638] border border-[#7ab6e8]/45 items-center gap-1.5 text-[10px] text-[#e6f2fc]">
            <Lock className="size-3 text-[#7ab6e8] shrink-0" />
            <span className="truncate font-medium">Đang leo Tháp</span>
          </div>
        )}

        <nav className="flex-1 min-h-0 overflow-y-auto px-1 sm:px-1.5 py-1.5 space-y-1.5">
          {SIDEBAR_GROUPS.map(group => {
            const items = TABS.filter(t => t.group === group.key)
            return (
              <div key={group.key} className="space-y-0.5">
                {!railCollapsed && (
                  <div className="hidden sm:flex [@media(max-height:500px)]:hidden px-1.5 items-center gap-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#ead9ae]/78">
                      {group.label}
                    </span>
                    <div className="h-px flex-1 bg-gradient-to-r from-[#f1e5c6]/26 to-transparent" />
                  </div>
                )}
                <div className="space-y-0.5">
                  {items.map(tab => {
                    const Icon = tab.icon
                    const isActive = activeTab === tab.id
                    const disabled = isInTower && tab.id !== "tower"
                    const dot = dots[tab.id]
                    const count = counts[tab.id]
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => handleTabClick(tab.id)}
                        disabled={disabled}
                        title={tab.label}
                        className={cn(
                          "sidebar-nav-btn relative",
                          railCollapsed ? "justify-center px-1" : "justify-center sm:justify-start",
                          isActive && cn("sidebar-nav-btn--active", tab.activeClass),
                          disabled && "sidebar-nav-btn--disabled"
                        )}
                      >
                        {isActive && (
                          <span className={cn("absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full", tab.barColor)} />
                        )}
                        <span className={cn(
                          "size-5 rounded border flex items-center justify-center shrink-0 transition-transform",
                          isActive ? tab.iconBg : "bg-[#1a2635]/60 border-[#f1e5c6]/18"
                        )}>
                          <Icon className={cn("size-3", tab.iconColor)} />
                        </span>
                        {!railCollapsed && (
                          <span className="hidden sm:inline truncate flex-1 text-left">{tab.label}</span>
                        )}
                        {count !== undefined ? (
                          <span className={cn(
                            "px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums bg-[#e05d4e] text-white leading-none shadow-sm",
                            railCollapsed ? "absolute -top-0.5 right-0.5" : "hidden sm:inline-block"
                          )}>
                            {count}
                          </span>
                        ) : dot ? (
                          <span className={cn(
                            "size-1.5 rounded-full shrink-0",
                            railCollapsed ? "absolute top-1 right-1" : "hidden sm:inline-block",
                            dot
                          )} />
                        ) : null}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>
      </aside>

      {/* ── RIGHT WORKSPACE ── */}
      <div className={cn("relative z-10 flex-1 min-w-0 min-h-0 flex flex-col", hasCombat && "hidden")}>
        <Header
          activeTabLabel={currentTabDef.label}
          activeTabIcon={currentTabDef.icon}
          activeTabColor={currentTabDef.iconColor}
          onRequestLogout={onRequestLogout ? handleLogoutWithAudioStop : undefined}
        />

        <main className="game-content">
          <div className="w-full max-w-[1600px] mx-auto flex-1 min-h-0 flex flex-col px-1.5 sm:px-2.5 lg:px-4 py-1 sm:py-1.5">
            <div className={cn("tab-panel tab-bg-base", currentTabDef.tabBg)} key={activeTab}>
              {!hasCombat && <CurrentContent />}
            </div>
          </div>
        </main>
      </div>

      {hasCombat && <CombatScreen />}
    </div>
  )
}
