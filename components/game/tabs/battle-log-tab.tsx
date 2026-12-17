"use client"

import { useState } from "react"
import { useGameSelector } from "@/lib/game/state/store"
import { RARITY_TEXT_CLASS, RARITY_BG_CLASS } from "@/lib/game/data/rarity"
import type { BattleRecord, BattleHeroSnapshot, Rarity } from "@/lib/game/types"
import { cn } from "@/lib/utils"
import { useSound } from "@/hooks/use-sound"
import { RealmBanner } from "@/components/game/realm-banner"
import { IndieSceneCard, IndieEmptyVignette, IndieCornerOrnaments } from "@/components/game/indie-art"
import {
  ScrollText, Trophy, Skull, LogOut, ChevronRight,
  Sword, Shield, Clock, Coins, Gem, X, AlertTriangle, CheckCircle2,
  Users, Zap, BarChart3,
} from "lucide-react"

function formatTime(ts: number) {
  const d = new Date(ts)
  return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })
}

function ResultIcon({ result }: { result: BattleRecord["result"] }) {
  if (result === "victory") return <Trophy className="size-4 text-[#e2b154]" />
  if (result === "defeat")  return <Skull className="size-4 text-[#e0715b]" />
  return <LogOut className="size-4 text-[#b9b4aa]" />
}

function ResultLabel({ result }: { result: BattleRecord["result"] }) {
  const map = { victory: "Chiến Thắng", defeat: "Thất Bại", fled: "Bỏ Chạy" }
  const cls = { victory: "text-[#e2b154]", defeat: "text-[#e0715b]", fled: "text-[#b9b4aa]" }
  return <span className={cn("text-xs font-sans font-bold", cls[result])}>{map[result]}</span>
}

function HeroChip({ hero, showHp = false }: { hero: BattleHeroSnapshot; showHp?: boolean }) {
  const rarity = hero.rarity as Rarity
  const hpPct = hero.hpMax > 0 ? Math.round((hero.hpFinal / hero.hpMax) * 100) : 0
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-0.5 rounded-lg border p-1.5 min-w-[52px] transition-all bg-[#141724]",
        hero.dead ? "opacity-40 grayscale border-[#c79a4b]/20" : RARITY_BG_CLASS[rarity]
      )}
    >
      <div className={cn("w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border bg-[#10131e]", RARITY_BG_CLASS[rarity])}>
        {hero.dead ? "💀" : hero.name[0]}
      </div>
      <span className={cn("text-[10px] font-medium leading-tight text-center w-full truncate", RARITY_TEXT_CLASS[rarity])}>
        {hero.name}
      </span>
      {showHp && !hero.dead && (
        <div className="w-full h-1 rounded-full bg-[#0d0f18] overflow-hidden">
          <div
            className={cn("h-full rounded-full", hpPct > 50 ? "bg-[#6ec89a]" : hpPct > 25 ? "bg-[#e2b154]" : "bg-[#e0715b]")}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      )}
      {showHp && (
        <span className="text-[10px] text-[#b9b4aa] font-mono tabular-nums">{hero.dead ? "×" : `${hpPct}%`}</span>
      )}
    </div>
  )
}

function LogLine({ entry }: { entry: { id: string; text: string; kind?: string } }) {
  const kindCls: Record<string, string> = {
    damage:  "text-[#e0715b]",
    heal:    "text-[#6ec89a]",
    status:  "text-[#e2b154]",
    system:  "text-[#9f998d] text-[10px] italic",
    victory: "text-[#e2b154] font-bold",
    defeat:  "text-[#e0715b] font-bold",
    info:    "text-[#7ab6e8]",
  }
  return (
    <p className={cn("text-[11px] leading-snug py-0.5 border-b border-[#c79a4b]/10", kindCls[entry.kind ?? ""] ?? "text-[#dfd8c8]")}>
      {entry.text}
    </p>
  )
}

function BattleDetail({ record, onClose }: { record: BattleRecord; onClose: () => void }) {
  const [tab, setTab] = useState<"summary" | "log" | "teams">("summary")
  const { playSound } = useSound()

  const playerDead = record.playerTeam.filter(h => h.dead).length
  const enemyDead  = record.enemyTeam.filter(h => h.dead).length

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/78 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl border border-[#c79a4b]/50 bg-[#141724] shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={cn(
            "flex items-center gap-3 p-4 border-b border-[#c79a4b]/25 shrink-0",
            record.result === "victory" ? "bg-[#221d15]" : record.result === "defeat" ? "bg-[#241419]" : "bg-[#121522]"
          )}
        >
          <ResultIcon result={record.result} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <ResultLabel result={record.result} />
              <span className="text-xs text-[#b9b4aa]">
                · {record.isTower ? `Tháp Tầng ${record.towerFloor}` : record.isPvp ? "PvP" : `Ải ${record.stage}`}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-0.5 text-[10px] text-[#b9b4aa] flex-wrap tabular-nums">
              <span className="flex items-center gap-1"><Clock className="size-3 text-[#e2b154]" />{formatTime(record.timestamp)}</span>
              <span className="flex items-center gap-1"><Zap className="size-3 text-[#7ab6e8]" />{record.rounds} vòng</span>
              {record.goldDelta !== 0 && (
                <span className={cn("flex items-center gap-1", record.goldDelta > 0 ? "text-[#e2b154]" : "text-[#e0715b]")}>
                  <Coins className="size-3" />
                  {record.goldDelta > 0 ? "+" : ""}{record.goldDelta.toLocaleString()}🪙
                </span>
              )}
              {record.gemsEarned > 0 && (
                <span className="flex items-center gap-1 text-[#7ab6e8]">
                  <Gem className="size-3" />+{record.gemsEarned}💎
                </span>
              )}
            </div>
          </div>
          <button onClick={() => { playSound("ui_click"); onClose() }} className="text-[#b9b4aa] hover:text-[#f8f1e0] shrink-0 cursor-pointer">
            <X className="size-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-[#c79a4b]/20 shrink-0 bg-[#10131e]">
          {(["summary", "teams", "log"] as const).map(t => (
            <button
              key={t}
              onClick={() => { playSound("ui_click"); setTab(t) }}
              className={cn(
                "flex-1 py-2 text-xs font-sans font-semibold transition-colors cursor-pointer",
                tab === t ? "text-[#f8f1e0] border-b-2 border-[#e2b154]" : "text-[#9f998d] hover:text-[#f4ecd8]"
              )}
            >
              {t === "summary" ? "📊 Phân Tích" : t === "teams" ? "⚔️ Đội Hình" : "📜 Nhật Ký"}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === "summary" && (
            <>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Vòng Đấu", value: record.rounds, icon: <Zap className="size-3.5 text-[#e2b154]" /> },
                  { label: "Quân Ta Còn", value: `${record.playerTeam.length - playerDead}/${record.playerTeam.length}`, icon: <Users className="size-3.5 text-[#7ab6e8]" /> },
                  { label: "Địch Hạ", value: `${enemyDead}/${record.enemyTeam.length}`, icon: <Skull className="size-3.5 text-[#e0715b]" /> },
                ].map(s => (
                  <div key={s.label} className="bg-[#10131e] rounded-lg p-3 text-center border border-[#c79a4b]/25">
                    <div className="flex justify-center mb-1">{s.icon}</div>
                    <p className="text-base font-mono font-bold text-[#f8f1e0] tabular-nums">{s.value}</p>
                    <p className="text-[10px] text-[#b9b4aa]">{s.label}</p>
                  </div>
                ))}
              </div>

              {record.result === "defeat" && record.defeatReasons.length > 0 && (
                <div className="rounded-xl border border-[#e0715b]/45 bg-[#241418] p-4 space-y-2">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="size-4 text-[#e0715b]" />
                    <h3 className="text-sm font-display font-bold text-[#e0715b]">Lý Do Thất Bại</h3>
                  </div>
                  {record.defeatReasons.map((r, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="text-[#e0715b] mt-0.5 shrink-0">•</span>
                      <p className="text-xs text-[#e5decb]">{r}</p>
                    </div>
                  ))}
                </div>
              )}

              {record.result === "victory" && (
                <div className="rounded-xl border border-[#6ec89a]/45 bg-[#13221d] p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="size-4 text-[#6ec89a]" />
                    <h3 className="text-sm font-display font-bold text-[#6ec89a]">Kết Quả Chiến Thắng</h3>
                  </div>
                  <div className="flex gap-4 text-sm tabular-nums">
                    <span className="text-[#e2b154]">+{record.goldDelta.toLocaleString()}🪙</span>
                    {record.gemsEarned > 0 && <span className="text-[#7ab6e8]">+{record.gemsEarned}💎</span>}
                  </div>
                  {playerDead > 0 && (
                    <p className="text-xs text-[#c7c0b2] mt-2">
                      ⚠ {playerDead} anh hùng hi sinh trong trận này
                    </p>
                  )}
                </div>
              )}

              {record.deathOrder.length > 0 && (
                <div>
                  <h3 className="text-xs font-display font-bold text-[#b9b4aa] uppercase tracking-widest mb-2">Anh Hùng Ngã Xuống</h3>
                  <div className="space-y-1.5">
                    {record.deathOrder.map((tid, i) => {
                      const hero = record.playerTeam.find(h => h.templateId === tid)
                      const killer = record.killedBy[tid]
                      return hero ? (
                        <div key={tid} className="flex items-center gap-2 bg-[#221418] border border-[#e0715b]/25 rounded-lg px-3 py-2">
                          <span className="text-[10px] text-[#9f998d] w-4">#{i + 1}</span>
                          <span className={cn("text-xs font-medium", RARITY_TEXT_CLASS[hero.rarity as Rarity])}>{hero.name}</span>
                          {killer && (
                            <span className="text-[10px] text-[#b9b4aa] ml-auto">
                              bị hạ bởi <span className="text-[#e0715b]">{killer}</span>
                            </span>
                          )}
                        </div>
                      ) : null
                    })}
                  </div>
                </div>
              )}

              {record.synergiesUsed.length > 0 && (
                <div>
                  <h3 className="text-xs font-display font-bold text-[#b9b4aa] uppercase tracking-widest mb-2">Tộc Hệ Kích Hoạt</h3>
                  <p className="text-xs text-[#7ab6e8] leading-relaxed">
                    {[...new Set(record.synergiesUsed)].join(" · ")}
                  </p>
                </div>
              )}
            </>
          )}

          {tab === "teams" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#7ab6e8]/30 bg-[#111622] p-3">
                  <h3 className="text-xs font-display font-bold text-[#7ab6e8] uppercase tracking-widest mb-2 flex items-center gap-1.5">
                    <Shield className="size-3.5" /> Đội Của Bạn
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {record.playerTeam.map(h => <HeroChip key={h.templateId} hero={h} showHp />)}
                  </div>
                </div>
                <div className="rounded-xl border border-[#e0715b]/30 bg-[#1d1318] p-3">
                  <h3 className="text-xs font-display font-bold text-[#e0715b] uppercase tracking-widest mb-2 flex items-center gap-1.5">
                    <Sword className="size-3.5" /> Đội Địch
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {record.enemyTeam.map((h, i) => <HeroChip key={i} hero={h} showHp />)}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-display font-bold text-[#b9b4aa] uppercase tracking-widest mb-2 flex items-center gap-1.5">
                  <BarChart3 className="size-3.5 text-[#e2b154]" /> So Sánh Sức Mạnh
                </h3>
                <div className="space-y-2">
                  {[
                    {
                      label: "Máu trung bình",
                      player: Math.round(record.playerTeam.reduce((s, h) => s + h.hpMax, 0) / Math.max(1, record.playerTeam.length)),
                      enemy:  Math.round(record.enemyTeam.reduce((s, h)  => s + h.hpMax, 0)  / Math.max(1, record.enemyTeam.length)),
                    },
                    {
                      label: "Cấp trung bình",
                      player: Math.round(record.playerTeam.reduce((s, h) => s + h.level, 0) / Math.max(1, record.playerTeam.length)),
                      enemy:  Math.round(record.enemyTeam.reduce((s, h)  => s + h.level, 0)  / Math.max(1, record.enemyTeam.length)),
                    },
                  ].map(row => {
                    const total = row.player + row.enemy || 1
                    const playerPct = Math.round((row.player / total) * 100)
                    return (
                      <div key={row.label}>
                        <div className="flex justify-between text-[10px] text-[#b9b4aa] mb-1 tabular-nums">
                          <span className="text-[#7ab6e8]">{row.player.toLocaleString()}</span>
                          <span>{row.label}</span>
                          <span className="text-[#e0715b]">{row.enemy.toLocaleString()}</span>
                        </div>
                        <div className="h-2 rounded-full bg-[#0d0f18] overflow-hidden flex">
                          <div className="bg-[#7ab6e8] h-full rounded-l-full" style={{ width: `${playerPct}%` }} />
                          <div className="bg-[#e0715b] h-full rounded-r-full flex-1" />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === "log" && (
            <div>
              <p className="text-[10px] text-[#b9b4aa] mb-3 italic">
                Hiển thị {record.log.length} dòng cuối của trận đấu
              </p>
              <div className="space-y-0 bg-[#10131e] rounded-lg border border-[#c79a4b]/20 p-3 max-h-[50vh] overflow-y-auto">
                {record.log.length === 0 ? (
                  <p className="text-[#9f998d] text-xs text-center py-4">Không có dữ liệu nhật ký</p>
                ) : (
                  record.log.map(entry => <LogLine key={entry.id} entry={entry} />)
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function BattleRow({ record, onClick }: { record: BattleRecord; onClick: () => void }) {
  const playerDead = record.playerTeam.filter(h => h.dead).length

  const contextLabel = record.isTower
    ? `🏯 Tầng ${record.towerFloor}`
    : record.isPvp
      ? "⚔️ PvP"
      : `🗡️ Ải ${record.stage}`

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full rounded-xl border p-3 flex items-center gap-3 text-left transition-all hover:-translate-y-0.5 cursor-pointer",
        "bg-[#151824] hover:bg-[#1b1f2e]",
        record.result === "victory" ? "border-[#c79a4b]/40" : record.result === "defeat" ? "border-[#e0715b]/40" : "border-[#c79a4b]/20"
      )}
    >
      <div
        className={cn(
          "w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border",
          record.result === "victory"
            ? "bg-[#221d14] border-[#e2b154]/45"
            : record.result === "defeat"
              ? "bg-[#241418] border-[#e0715b]/45"
              : "bg-[#111420] border-[#c79a4b]/25"
        )}
      >
        <ResultIcon result={record.result} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <ResultLabel result={record.result} />
          <span className="text-[10px] text-[#b9b4aa]">· {contextLabel}</span>
        </div>
        <div className="flex items-center gap-2.5 mt-0.5 flex-wrap text-[10px] text-[#b9b4aa] tabular-nums">
          <span className="flex items-center gap-1"><Clock className="size-3" />{formatTime(record.timestamp)}</span>
          <span className="flex items-center gap-1"><Zap className="size-3" />{record.rounds} vòng</span>
          {record.goldDelta !== 0 && (
            <span className={record.goldDelta > 0 ? "text-[#e2b154]" : "text-[#e0715b]"}>
              {record.goldDelta > 0 ? "+" : ""}{record.goldDelta.toLocaleString()}🪙
            </span>
          )}
        </div>
        <div className="flex gap-1 mt-1.5 items-center">
          {record.playerTeam.slice(0, 6).map((h, i) => (
            <div
              key={i}
              className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border bg-[#10131e]",
                h.dead ? "opacity-35 grayscale border-[#c79a4b]/15" : RARITY_BG_CLASS[h.rarity as Rarity]
              )}
              title={h.name}
            >
              {h.dead ? "×" : h.name[0]}
            </div>
          ))}
          {playerDead > 0 && (
            <span className="text-[10px] text-[#e0715b] ml-1">({playerDead} hi sinh)</span>
          )}
        </div>
      </div>

      <ChevronRight className="size-4 text-[#b9b4aa] shrink-0" />
    </button>
  )
}

export function BattleLogTab() {
  const history = useGameSelector(s => s.battleHistory ?? [])
  const { playSound } = useSound()
  const [selected, setSelected] = useState<BattleRecord | null>(null)
  const [filterResult, setFilterResult] = useState<"all" | "victory" | "defeat">("all")

  const filtered = history.filter(r => filterResult === "all" || r.result === filterResult)

  const wins    = history.filter(r => r.result === "victory").length
  const defeats = history.filter(r => r.result === "defeat").length
  const winRate = history.length > 0 ? Math.round((wins / history.length) * 100) : 0

  return (
    <div className="tab-workspace">
      <RealmBanner
        theme="battlelog"
        compact
        title="Biên Niên Ký Chiến Trận"
        icon={<ScrollText className="size-4" />}
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 bg-[#141724] border border-[#c79a4b]/35 p-1 rounded-xl">
              {(["all", "victory", "defeat"] as const).map(f => (
                <button
                  key={f}
                  onClick={() => { playSound("ui_click"); setFilterResult(f) }}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-sans font-bold transition-colors cursor-pointer",
                    filterResult === f
                      ? f === "victory"
                        ? "bg-[#6ec89a]/20 text-[#6ec89a] border border-[#6ec89a]/50"
                        : f === "defeat"
                          ? "bg-[#e0715b]/20 text-[#e0715b] border border-[#e0715b]/50"
                          : "bg-[#e2b154]/20 text-[#f8f1e0] border border-[#e2b154]/50"
                      : "text-[#c7c0b2] hover:text-white border border-transparent"
                  )}
                >
                  {f === "all" ? "Tất Cả" : f === "victory" ? "Thắng" : "Thua"}
                </button>
              ))}
            </div>
          </div>
        }
      />

      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto pr-0.5 space-y-2.5">
        {history.length > 0 && (
          <IndieSceneCard
            art="combatBridge"
            tone="brass"
            eyebrow="Tổng Kết Chiến Trường"
            title={`${wins} Thắng · ${defeats} Thua (${winRate}%)`}
            subtitle={`${history.length} trận gần nhất`}
            heightClass="min-h-[84px]"
          >
            <div className="h-2 rounded-full bg-[#1a1418] border border-[#c79a4b]/25 overflow-hidden flex">
              <div
                className="h-full bg-[#6ec89a] transition-all duration-500"
                style={{ width: `${winRate}%` }}
              />
              <div className="h-full bg-[#e0715b] flex-1" />
            </div>
          </IndieSceneCard>
        )}

        {filtered.length === 0 ? (
          <IndieEmptyVignette
            variant="scroll"
            title={history.length === 0 ? "Chưa Có Trận Đấu Nào Được Ghi Lại" : "Không Có Trận Nào Khớp Bộ Lọc"}
            subtitle={
              history.length === 0
                ? "Biên niên ký sẽ tự động ghi chép lại diễn biến và phân tích chiến thuật kể từ trận giao tranh kế tiếp."
                : "Hãy chuyển sang bộ lọc Tất Cả để xem toàn bộ lịch sử chiến đấu."
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {filtered.map(r => (
              <BattleRow key={r.id} record={r} onClick={() => { playSound("ui_click"); setSelected(r) }} />
            ))}
          </div>
        )}
      </div>

      {selected && <BattleDetail record={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}
