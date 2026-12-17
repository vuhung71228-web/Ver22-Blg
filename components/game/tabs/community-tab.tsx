"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { toast } from "sonner"
import { supabase } from "@/lib/game/services/cloud-save"
import {
  sendPvpInvite, respondPvpInvite,
  subscribeToPvpInvites, fetchPendingInvites, fetchInviteById,
  type PvpInvite,
} from "@/lib/game/services/pvp"
import {
  createPvpSession, fetchPvpSession, findLatestPvpSession,
  type PvpSession,
} from "@/lib/game/services/pvp-session"
import { buildPvpCombatState } from "@/lib/game/engine/combat"
import { HEROES_BY_ID } from "@/lib/game/data/heroes"
import { RARITY_TEXT_CLASS, RARITY_BG_CLASS, RARITY_LABEL } from "@/lib/game/data/rarity"
import { useGameSelector, useGameActions } from "@/lib/game/state/store"
import { useSound } from "@/hooks/use-sound"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieEmptyVignette, IndieCornerOrnaments } from "@/components/game/indie-art"
import {
  Users, Search, Trophy, Swords, Star, ChevronLeft,
  Shield, Zap, Crown, TrendingUp, Ghost, Loader2,
  Globe, Clock, X, Check, Sword,
} from "lucide-react"
import type { BattleRow, GameState, OwnedHero, Rarity } from "@/lib/game/types"

interface PlayerEntry {
  username: string
  level: number
  highestStage: number
  battlesWon: number
  towerRecord: number
  heroCount: number
  topHeroes: OwnedHero[]
  saveData: GameState
}

function heroRarity(h: OwnedHero): Rarity {
  return (HEROES_BY_ID[h.templateId]?.rarity ?? "common") as Rarity
}

function getRarityPower(r: Rarity): number {
  const order: Rarity[] = [
    "common", "rare", "epic", "legendary",
    "mythic", "celestial", "transcendent", "divine", "primordial",
  ]
  return order.indexOf(r)
}

function getTopHeroes(heroes: OwnedHero[], count = 5): OwnedHero[] {
  return [...heroes]
    .sort((a, b) => {
      const rDiff = getRarityPower(heroRarity(b)) - getRarityPower(heroRarity(a))
      return rDiff !== 0 ? rDiff : b.level - a.level
    })
    .slice(0, count)
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M"
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K"
  return String(n)
}

function getTeamHeroes(gs: GameState): OwnedHero[] {
  return (gs.team ?? [])
    .filter((uid): uid is string => !!uid)
    .map(uid => gs.heroes.find(h => h.uid === uid))
    .filter((h): h is OwnedHero => !!h)
}

function getTeamWithRows(gs: GameState): { heroes: OwnedHero[]; rows: BattleRow[] } {
  const heroes: OwnedHero[] = []
  const rows: BattleRow[] = []
  const team = gs.team ?? []
  const teamRows = gs.teamRows ?? []
  for (let i = 0; i < team.length; i++) {
    const uid = team[i]
    if (!uid) continue
    const hero = gs.heroes.find(h => h.uid === uid)
    if (!hero) continue
    const tpl = HEROES_BY_ID[hero.templateId]
    const rawRow = teamRows[i] ?? (tpl?.range === "melee" ? "front" : "back")
    heroes.push(hero)
    rows.push((tpl?.range === "melee" ? "front" : rawRow) as BattleRow)
  }
  return { heroes, rows }
}

function validateOwnTeamForPvp(gs: GameState): string | null {
  const team = gs.team ?? []
  const filled = team.filter((u): u is string => !!u)
  if (filled.length === 0) return "Hãy chọn ít nhất 1 anh hùng vào đội trước khi PvP."
  const teamRows = gs.teamRows ?? []
  const hasFront = team.some((u, i) => !!u && teamRows[i] === "front")
  if (!hasFront) return "Đội hình phải có ít nhất 1 tướng ở hàng trước!"
  return null
}

function HeroChip({ hero }: { hero: OwnedHero }) {
  const tpl = HEROES_BY_ID[hero.templateId]
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium bg-[#121522] ${RARITY_BG_CLASS[heroRarity(hero)]} ${RARITY_TEXT_CLASS[heroRarity(hero)]}`}>
      <span className="font-sans font-semibold">{tpl?.name ?? hero.templateId}</span>
      <span className="opacity-75 font-mono tabular-nums">Cấp {hero.level}</span>
    </span>
  )
}

function StatBox({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-[#c79a4b]/25 bg-[#121522] px-3 py-2 min-w-[76px]">
      <span className="text-[#e2b154] mb-0.5">{icon}</span>
      <span className="font-mono text-base font-bold text-[#f8f1e0] tabular-nums">{value}</span>
      <span className="text-[10px] text-[#b9b4aa] uppercase tracking-wide">{label}</span>
    </div>
  )
}

function InviteNotification({ invite, onAccept, onDecline }: {
  invite: PvpInvite
  onAccept: () => void
  onDecline: () => void
}) {
  return (
    <div className="rounded-xl border border-[#e2b154]/60 bg-[#221c15] p-3.5 shrink-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="font-display text-sm font-bold text-[#e2b154] flex items-center gap-2">
            <Sword className="size-4 shrink-0" /> Lời Thách Đấu PvP!
          </p>
          <p className="text-xs text-[#c7c0b2] mt-0.5">
            <span className="text-[#f8f1e0] font-semibold">{invite.from_user}</span> mời bạn giao đấu trực tiếp
          </p>
          <div className="flex flex-wrap gap-1 mt-2">
            {getTopHeroes(invite.from_team, 4).map(h => <HeroChip key={h.uid} hero={h} />)}
          </div>
        </div>
        <div className="flex flex-col gap-1.5 shrink-0">
          <Button size="sm" onClick={onAccept} className="btn-emerald font-sans font-semibold text-xs h-7">
            <Check className="size-3 mr-1" /> Chấp nhận
          </Button>
          <Button size="sm" variant="outline" onClick={onDecline} className="font-sans font-semibold text-xs h-7 border-[#e0715b]/50 text-[#e0715b] hover:bg-[#e0715b]/12">
            <X className="size-3 mr-1" /> Từ chối
          </Button>
        </div>
      </div>
    </div>
  )
}

function PlayerCard({ player, rank, onView, onChallenge, currentUser, pendingTo }: {
  player: PlayerEntry; rank: number
  onView: () => void; onChallenge: () => void
  currentUser: string; pendingTo: string | null
}) {
  const rankColors = ["text-[#e2b154]", "text-[#d7cfc0]", "text-amber-600"]
  const rankIcons = ["👑", "🥈", "🥉"]
  const isMe = player.username === currentUser
  const isSending = pendingTo === player.username

  return (
    <Card className="indie-parchment-panel border-[#c79a4b]/30 hover:border-[#e2b154]/60 transition-colors">
      <CardContent className="p-3.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer" onClick={onView}>
            <span className={`font-display text-xl font-bold shrink-0 ${rankColors[rank] ?? "text-[#9f998d]"}`}>
              {rank < 3 ? rankIcons[rank] : `#${rank + 1}`}
            </span>
            <div className="min-w-0">
              <p className="font-display text-base font-bold truncate flex items-center gap-2 text-[#f8f1e0]">
                {player.username}
                {isMe && <Badge variant="outline" className="text-[10px] border-[#e2b154]/45 text-[#e2b154] shrink-0">Bạn</Badge>}
              </p>
              <p className="text-[10px] text-[#b9b4aa] tabular-nums">
                Cấp {player.level} · {player.heroCount} anh hùng · Ải {player.highestStage}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0 text-[11px] text-[#e0715b] tabular-nums">
            <Swords className="size-3" />
            <span>{player.highestStage}</span>
          </div>
        </div>

        {player.topHeroes.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1">
            {player.topHeroes.map(h => <HeroChip key={h.uid} hero={h} />)}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-[#c79a4b]/15">
          <Button variant="ghost" size="sm" className="text-[11px] text-[#c7c0b2] hover:text-[#f8f1e0] px-2 h-7" onClick={onView}>
            <Search className="size-3 mr-1" /> Hồ sơ
          </Button>
          {!isMe && currentUser ? (
            <Button
              size="sm"
              onClick={onChallenge}
              disabled={isSending || !!pendingTo}
              className="btn-crimson font-sans font-semibold text-xs h-7"
            >
              {isSending
                ? <><Clock className="size-3 mr-1 animate-spin" /> Đang chờ...</>
                : <><Sword className="size-3 mr-1" /> Thách Đấu</>}
            </Button>
          ) : !currentUser && !isMe ? (
            <p className="text-[10px] text-[#9f998d] italic">Đăng nhập để PvP</p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}

function PlayerDetail({ player, onBack, onChallenge, currentUser, pendingTo }: {
  player: PlayerEntry; onBack: () => void
  onChallenge: () => void; currentUser: string; pendingTo: string | null
}) {
  const gs = player.saveData
  const isMe = player.username === currentUser
  const isSending = pendingTo === player.username

  const rarityOrder: Rarity[] = [
    "primordial", "divine", "transcendent", "celestial",
    "mythic", "legendary", "epic", "rare", "common",
  ]
  const heroGroups = rarityOrder
    .map(r => ({ rarity: r, heroes: gs.heroes.filter(h => heroRarity(h) === r) }))
    .filter(g => g.heroes.length > 0)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack} className="text-[#c7c0b2] hover:text-[#f8f1e0]">
          <ChevronLeft className="size-4 mr-1" /> Quay lại Quán Rượu
        </Button>
        {!isMe && currentUser && (
          <Button
            size="sm" onClick={onChallenge}
            disabled={isSending || (!!pendingTo && !isSending)}
            className="btn-crimson font-sans font-semibold"
          >
            {isSending
              ? <><Clock className="size-3 mr-1 animate-spin" /> Chờ phản hồi...</>
              : <><Sword className="size-4 mr-1.5" /> Thách Đấu PvP</>}
          </Button>
        )}
      </div>

      <Card className="indie-parchment-panel relative border-[#c79a4b]/40">
        <IndieCornerOrnaments tone="brass" />
        <CardContent className="p-5">
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-full bg-[#e2b154]/15 border-2 border-[#e2b154]/50 flex items-center justify-center">
              <Ghost className="size-7 text-[#e2b154]" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold flex items-center gap-2 text-[#f8f1e0]">
                {player.username}
                {isMe && <Badge variant="outline" className="text-xs border-[#e2b154]/45 text-[#e2b154]">Bạn</Badge>}
              </h2>
              <p className="text-sm text-[#c7c0b2]">Cấp {player.level} · {player.heroCount} anh hùng</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <StatBox icon={<TrendingUp className="size-3.5" />} label="Ải" value={gs.highestStage} />
            <StatBox icon={<Swords className="size-3.5" />} label="Trận thắng" value={formatNumber(gs.battlesWon)} />
            <StatBox icon={<Shield className="size-3.5" />} label="Tháp" value={`Tầng ${gs.towerRecord}`} />
            <StatBox icon={<Star className="size-3.5" />} label="Tướng" value={gs.heroes.length} />
            <StatBox icon={<Zap className="size-3.5" />} label="Triệu hồi" value={formatNumber(gs.totalRolls ?? 0)} />
          </div>
        </CardContent>
      </Card>

      {gs.team?.some(Boolean) && (
        <Card className="indie-parchment-panel border-[#c79a4b]/35">
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-sm flex items-center gap-2 text-[#f4ecd8]">
              <Crown className="size-4 text-[#e2b154]" /> Đội Hình Hiện Tại
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {getTeamHeroes(gs).map(hero => {
                const tpl = HEROES_BY_ID[hero.templateId]
                return (
                  <div key={hero.uid} className={`flex flex-col items-center rounded-xl border p-3 min-w-[84px] bg-[#141724] ${RARITY_BG_CLASS[heroRarity(hero)]}`}>
                    <span className={`font-sans text-xs font-bold text-center ${RARITY_TEXT_CLASS[heroRarity(hero)]}`}>{tpl?.name ?? hero.uid}</span>
                    <span className="text-[10px] text-[#b9b4aa] mt-0.5">{RARITY_LABEL[heroRarity(hero)]}</span>
                    <span className="text-[10px] text-[#b9b4aa] font-mono tabular-nums">Cấp {hero.level}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="indie-parchment-panel border-[#c79a4b]/35">
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-sm flex items-center gap-2 text-[#f4ecd8]">
            <Users className="size-4 text-[#7ab6e8]" /> Bộ Sưu Tập ({gs.heroes.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {heroGroups.map(({ rarity, heroes }) => (
            <div key={rarity}>
              <p className={`text-[10px] font-bold uppercase tracking-wider mb-2 ${RARITY_TEXT_CLASS[rarity]}`}>
                {RARITY_LABEL[rarity]} ({heroes.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {heroes.sort((a, b) => b.level - a.level).map(h => <HeroChip key={h.uid} hero={h} />)}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

export function CommunityTab() {
  const state = useGameSelector(s => s)
  const { startPvpCombat } = useGameActions()
  const { playSound } = useSound()

  const [currentUser, setCurrentUser] = useState("")
  const currentUserRef = useRef("")
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const u = (data.user?.email ?? "").replace("@aetheria.game", "")
      setCurrentUser(u)
      currentUserRef.current = u
    })
  }, [])

  const [players, setPlayers] = useState<PlayerEntry[]>([])
  const playersRef = useRef<PlayerEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerEntry | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [pendingTo, setPendingTo] = useState<string | null>(null)
  const [incomingInvites, setIncomingInvites] = useState<PvpInvite[]>([])

  const pendingInviteId = useRef<string | null>(null)
  const pendingSentAtRef = useRef<string | null>(null)
  const launchedInviteIdsRef = useRef<Set<string>>(new Set())
  const startPvpCombatRef = useRef(startPvpCombat)
  useEffect(() => { startPvpCombatRef.current = startPvpCombat }, [startPvpCombat])
  const stateRef = useRef(state)
  useEffect(() => { stateRef.current = state }, [state])

  const launchSessionAsPlayer1 = useCallback(async (invite: PvpInvite) => {
    if (launchedInviteIdsRef.current.has(invite.id)) return

    let session: PvpSession | null = null
    if (invite.session_id) {
      session = await fetchPvpSession(invite.session_id)
    }
    if (!session) {
      session = await findLatestPvpSession(
        currentUserRef.current,
        invite.to_user,
        pendingSentAtRef.current ?? undefined
      )
    }
    if (!session) return

    launchedInviteIdsRef.current.add(invite.id)
    setPendingTo(null)
    pendingInviteId.current = null
    pendingSentAtRef.current = null

    const target = playersRef.current.find(p => p.username === invite.to_user)
    const oppHeroes: OwnedHero[] = target
      ? getTeamHeroes(target.saveData)
      : session.combat_state.units
          .filter(u => u.side === "enemy")
          .map(u => ({
            uid: u.uid,
            templateId: u.templateId,
            level: u.level,
            xp: 0,
            heroSkillPoints: 0,
            skillLevels: u.skillLevels,
            equipment: u.equipment,
          }))
    const oppStats = target?.saveData.playerStats ?? stateRef.current.playerStats

    playSound("summon")
    startPvpCombatRef.current(
      oppHeroes,
      oppStats,
      session.id,
      invite.to_user,
      currentUserRef.current,
      false,
      session.combat_state
    )
  }, [playSound])

  useEffect(() => {
    if (!currentUser) return
    fetchPendingInvites(currentUser).then(setIncomingInvites)

    const handleInviteEvent = (invite: PvpInvite) => {
      if (invite.to_user === currentUser) {
        if (invite.status === "pending") {
          setIncomingInvites(prev => [invite, ...prev.filter(i => i.id !== invite.id)])
        } else {
          setIncomingInvites(prev => prev.filter(i => i.id !== invite.id))
        }
        return
      }

      if (invite.from_user === currentUser && invite.id === pendingInviteId.current) {
        if (invite.status === "accepted") {
          void launchSessionAsPlayer1(invite)
          return
        }
        if (invite.status === "declined" || invite.status === "expired") {
          setPendingTo(null)
          pendingInviteId.current = null
          pendingSentAtRef.current = null
          if (invite.status === "declined") {
            toast.info(`${invite.to_user} đã từ chối lời thách đấu.`)
          }
        }
      }
    }

    const unsub = subscribeToPvpInvites(currentUser, handleInviteEvent)

    const pollTimer = setInterval(() => {
      fetchPendingInvites(currentUser).then(setIncomingInvites).catch(() => {})
      const outId = pendingInviteId.current
      if (outId) {
        fetchInviteById(outId).then(inv => {
          if (inv) handleInviteEvent(inv)
        }).catch(() => {})
      }
    }, 2000)

    return () => {
      clearInterval(pollTimer)
      void unsub()
    }
  }, [currentUser, launchSessionAsPlayer1])

  const fetchPlayers = useCallback(async () => {
    playSound("ui_click")
    setLoading(true)
    setError(null)
    try {
      const { data, error: dbErr } = await supabase
        .from("game_saves")
        .select("save_data, user_id")
        .order("updated_at", { ascending: false })
        .limit(100)

      if (dbErr) {
        setError(dbErr.code === "42501" || dbErr.code === "PGRST301"
          ? "Cần quyền đọc công khai. Chạy SUPABASE_PVP_SETUP.sql trong Supabase."
          : dbErr.message)
        return
      }

      const entries: PlayerEntry[] = (data ?? []).map(row => {
        const gs = row.save_data as GameState & { _username?: string }
        if (!gs || typeof gs !== "object") return null
        return {
          username: gs._username ?? `Player#${row.user_id.slice(0, 6)}`,
          level: gs.level ?? 1,
          highestStage: gs.highestStage ?? 0,
          battlesWon: gs.battlesWon ?? 0,
          towerRecord: gs.towerRecord ?? 0,
          heroCount: gs.heroes?.length ?? 0,
          topHeroes: getTopHeroes(gs.heroes ?? [], 5),
          saveData: gs,
        } as PlayerEntry
      }).filter((p): p is PlayerEntry => p !== null)

      entries.sort((a, b) =>
        b.highestStage !== a.highestStage ? b.highestStage - a.highestStage : b.battlesWon - a.battlesWon
      )
      setPlayers(entries)
      playersRef.current = entries
      setLoaded(true)
    } catch (err) {
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }, [playSound])

  const handleChallenge = useCallback(async (player: PlayerEntry) => {
    if (!currentUser || pendingTo) return
    const ownErr = validateOwnTeamForPvp(stateRef.current)
    if (ownErr) {
      toast.error(ownErr)
      return
    }
    const teamHeroes = getTeamHeroes(player.saveData)
    if (teamHeroes.length === 0) {
      toast.error(`${player.username} chưa có đội hình!`)
      return
    }

    playSound("ui_click")
    setPendingTo(player.username)
    pendingSentAtRef.current = new Date(Date.now() - 5000).toISOString()
    const myTeam = getTeamHeroes(stateRef.current)

    const result = await sendPvpInvite(currentUser, player.username, myTeam, stateRef.current.playerStats)
    if (!result.ok) {
      toast.error("Lỗi gửi lời mời: " + result.error)
      setPendingTo(null)
      pendingSentAtRef.current = null
      return
    }

    pendingInviteId.current = result.id ?? null
    toast.info(`Đã gửi lời thách đấu tới ${player.username}!`)
    setTimeout(() => {
      if (pendingInviteId.current === result.id) {
        if (result.id) void respondPvpInvite(result.id, "expired")
        setPendingTo(null)
        pendingInviteId.current = null
        pendingSentAtRef.current = null
        toast.info("Lời thách đấu đã hết hạn.")
      }
    }, 60_000)
  }, [currentUser, pendingTo, playSound])

  const handleAccept = useCallback(async (invite: PvpInvite) => {
    const myState = stateRef.current
    const ownErr = validateOwnTeamForPvp(myState)
    if (ownErr) {
      toast.error(ownErr)
      return
    }

    playSound("ui_click")
    const challengerEntry = playersRef.current.find(p => p.username === invite.from_user)
    const challengerSave = challengerEntry?.saveData
    const challengerRows = challengerSave
      ? getTeamWithRows(challengerSave).rows
      : invite.from_team.map(h => {
          const tpl = (HEROES_BY_ID as Record<string, { range?: string }>)[h.templateId]
          return (tpl?.range === "melee" ? "front" : "back") as BattleRow
        })

    const challengerState: GameState = {
      ...(challengerSave ?? myState),
      team: invite.from_team.map(h => h.uid),
      heroes: invite.from_team,
      teamRows: challengerRows,
      playerStats: invite.from_stats,
    }

    const myTeamWithRows = getTeamWithRows(myState)
    const sharedCombat = buildPvpCombatState(
      challengerState,
      myTeamWithRows.heroes,
      myState.playerStats,
      myTeamWithRows.rows
    )

    const result = await createPvpSession(invite.from_user, currentUser, sharedCombat)
    if (!result.ok || !result.id) {
      toast.error("Không thể tạo phòng PvP: " + (result.error ?? "Lỗi kết nối Supabase"))
      return
    }

    const resp = await respondPvpInvite(invite.id, "accepted", result.id)
    if (!resp.ok) {
      toast.error("Lỗi xác nhận lời mời: " + (resp.error ?? "Không xác định"))
      return
    }

    setIncomingInvites(prev => prev.filter(i => i.id !== invite.id))
    playSound("summon")
    startPvpCombatRef.current(
      invite.from_team,
      invite.from_stats,
      result.id,
      invite.from_user,
      currentUser,
      true,
      sharedCombat
    )
  }, [currentUser, playSound])

  const handleDecline = useCallback(async (invite: PvpInvite) => {
    playSound("ui_click")
    await respondPvpInvite(invite.id, "declined")
    setIncomingInvites(prev => prev.filter(i => i.id !== invite.id))
  }, [playSound])

  const handleCancelPending = useCallback(() => {
    playSound("ui_click")
    const outId = pendingInviteId.current
    if (outId) void respondPvpInvite(outId, "expired")
    setPendingTo(null)
    pendingInviteId.current = null
    pendingSentAtRef.current = null
  }, [playSound])

  const filtered = searchQuery.trim()
    ? players.filter(p => p.username.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : players

  if (selectedPlayer) {
    return (
      <div className="tab-workspace">
        {incomingInvites.map(inv => (
          <InviteNotification key={inv.id} invite={inv} onAccept={() => handleAccept(inv)} onDecline={() => handleDecline(inv)} />
        ))}
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5">
          <PlayerDetail
            player={selectedPlayer}
            onBack={() => { playSound("ui_click"); setSelectedPlayer(null) }}
            onChallenge={() => handleChallenge(selectedPlayer)}
            currentUser={currentUser} pendingTo={pendingTo}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="tab-workspace">
      {incomingInvites.map(inv => (
        <InviteNotification key={inv.id} invite={inv} onAccept={() => handleAccept(inv)} onDecline={() => handleDecline(inv)} />
      ))}

      <RealmBanner
        theme="community"
        compact
        title={
          <span className="inline-flex items-center gap-2">
            Quán Rượu & Đấu Trường PvP
            {incomingInvites.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#c94a3f] text-white text-[10px] font-bold">
                {incomingInvites.length} lời mời
              </span>
            )}
          </span>
        }
        subtitle={currentUser ? `Tài khoản: ${currentUser}` : undefined}
        icon={<Globe className="size-4" />}
        right={
          <Button onClick={fetchPlayers} disabled={loading} size="sm" className="btn-gold font-sans font-semibold shrink-0">
            {loading
              ? <><Loader2 className="size-4 mr-1.5 animate-spin" /> Đang tải...</>
              : <><Search className="size-4 mr-1.5" />{loaded ? "Làm mới" : "Tải danh sách"}</>}
          </Button>
        }
      >
        {loaded && players.length > 0 && (
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#e2b154]/80" />
            <input
              type="text"
              placeholder="Tìm kiếm chỉ huy theo tên..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full rounded-lg border border-[#c79a4b]/35 bg-[#121522]/90 pl-8 pr-3 py-1 text-xs text-[#f4ecd8] placeholder:text-[#9f998d] focus:outline-none focus:border-[#e2b154]"
            />
          </div>
        )}
      </RealmBanner>

      {pendingTo && (
        <Card className="shrink-0 border-[#e2b154]/50 bg-[#221c15]">
          <CardContent className="p-2.5 flex items-center gap-3">
            <Clock className="size-4 text-[#e2b154] shrink-0" />
            <div className="flex-1">
              <p className="text-xs text-[#f4ecd8] font-medium">
                Đang chờ <span className="font-bold text-[#e2b154]">{pendingTo}</span> chấp nhận · Hết hạn sau 60s
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="text-[#e0715b] text-xs shrink-0 h-7"
              onClick={handleCancelPending}
            >
              <X className="size-3 mr-1" /> Hủy
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 space-y-2.5">
        {error && (
          <Card className="border-[#e0715b]/45 bg-[#241418]">
            <CardContent className="p-4">
              <p className="text-sm text-[#e0715b] font-medium mb-1">Lỗi tải dữ liệu</p>
              <pre className="text-[10px] text-[#d7cfc0] whitespace-pre-wrap">{error}</pre>
            </CardContent>
          </Card>
        )}

        {!loading && !loaded && !error && (
          <IndieSceneCard
            art="tavernAltar"
            tone="brass"
            eyebrow="Hội Quán Lữ Khách"
            title="Bảng Xếp Hạng & Giao Hữu PvP"
            heightClass="min-h-[168px]"
            footerSlot={
              <Button onClick={fetchPlayers} className="btn-gold font-sans font-semibold">
                <Users className="size-4 mr-2" /> Mở Sổ Danh Sách Chỉ Huy
              </Button>
            }
          />
        )}

        {!loading && loaded && filtered.length === 0 && !error && (
          <IndieEmptyVignette
            variant="compass"
            title={searchQuery ? "Không Tìm Thấy Chỉ Huy Nào" : "Quán Rượu Chưa Có Lữ Khách Khác"}
            subtitle={searchQuery ? "Hãy kiểm tra lại tên chỉ huy cần tìm." : "Chưa có dữ liệu người chơi khác được lưu trên đám mây."}
          />
        )}

        {!error && filtered.length > 0 && (
          <>
            <div className="flex items-center justify-between px-0.5 text-[11px] text-[#b9b4aa]">
              <span className="tabular-nums">{filtered.length} chỉ huy · Xếp hạng theo Ải cao nhất</span>
              <span className="inline-flex items-center gap-1 text-[#e2b154] font-semibold tabular-nums">
                <Trophy className="size-3" /> Top {Math.min(filtered.length, 100)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {filtered.map((player, idx) => (
                <PlayerCard
                  key={player.username}
                  player={player}
                  rank={idx}
                  onView={() => { playSound("ui_click"); setSelectedPlayer(player) }}
                  onChallenge={() => handleChallenge(player)}
                  currentUser={currentUser}
                  pendingTo={pendingTo}
                />
              ))}
            </div>
          </>
        )}

        {loaded && (
          <div className="rounded-xl border border-[#c79a4b]/20 bg-[#141724] px-3 py-2">
            <p className="text-[10px] text-[#b9b4aa]">
              Đấu PvP trực tiếp theo thời gian thực.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
