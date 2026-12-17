// ============================================================
// PvP Session Service — Supabase realtime turn-based sync
// ============================================================

import { supabase } from "@/lib/game/services/cloud-save"
import type { CombatState } from "@/lib/game/types"

export interface PvpSession {
  id: string
  player1: string    // challenger (sent invite) — sees their team as "player"
  player2: string    // accepter — must flip perspective
  turn_owner: string // username of who acts next
  combat_state: CombatState  // always stored in player1 POV
  updated_at: string
}

// Called by player2 (accepter) — creates the session with initial combat
export async function createPvpSession(
  player1: string,
  player2: string,
  initialCombat: CombatState
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const activeUid = initialCombat.order[initialCombat.activeUnitIndex]
  const activeUnit = initialCombat.units.find(u => u.uid === activeUid)
  const initialTurnOwner = activeUnit?.side === "enemy" ? player2 : player1

  const { data, error } = await supabase
    .from("pvp_sessions")
    .insert({
      player1,
      player2,
      turn_owner: initialTurnOwner,
      combat_state: initialCombat,
    })
    .select("id")
    .single()

  if (error) return { ok: false, error: error.message }
  return { ok: true, id: data.id }
}

// Fetch a session by ID
export async function fetchPvpSession(sessionId: string): Promise<PvpSession | null> {
  const { data, error } = await supabase
    .from("pvp_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle()

  if (error || !data) return null
  return data as PvpSession
}

// Fallback lookup when pvp_invites.session_id column is not present
export async function findLatestPvpSession(
  player1: string,
  player2: string,
  sinceIso?: string
): Promise<PvpSession | null> {
  let query = supabase
    .from("pvp_sessions")
    .select("*")
    .eq("player1", player1)
    .eq("player2", player2)
    .order("updated_at", { ascending: false })
    .limit(1)

  if (sinceIso) {
    query = query.gte("updated_at", sinceIso)
  }

  const { data, error } = await query.maybeSingle()
  if (error || !data) return null
  return data as PvpSession
}

// Push updated combat state after a player acts
// IMPORTANT: always store in player1 POV — player2 flips before calling this
export async function pushPvpTurn(
  sessionId: string,
  nextTurnOwner: string,
  newCombatState: CombatState
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase
    .from("pvp_sessions")
    .update({
      turn_owner: nextTurnOwner,
      combat_state: newCombatState,
      updated_at: new Date().toISOString(),
    })
    .eq("id", sessionId)

  if (error) return { ok: false, error: error.message }
  return { ok: true }
}

// Subscribe realtime to receive opponent's moves
export function subscribePvpSession(
  sessionId: string,
  onUpdate: (session: PvpSession) => void
) {
  const channel = supabase
    .channel(`pvp_session:${sessionId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "pvp_sessions",
        filter: `id=eq.${sessionId}`,
      },
      (payload) => onUpdate(payload.new as PvpSession)
    )
    .subscribe()

  return () => supabase.removeChannel(channel)
}
