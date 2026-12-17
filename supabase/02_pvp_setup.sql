-- ============================================================
-- Aetheria PvP — Supabase Setup SQL
-- Chạy trong Supabase Dashboard > SQL Editor
-- ============================================================

-- 1. Bảng lời mời PvP
CREATE TABLE IF NOT EXISTS public.pvp_invites (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_user    text NOT NULL,   -- username của người gửi
  to_user      text NOT NULL,   -- username của người nhận
  from_team    jsonb NOT NULL,  -- team (OwnedHero[]) của người gửi
  from_stats   jsonb NOT NULL,  -- playerStats của người gửi
  status       text NOT NULL DEFAULT 'pending',  -- pending | accepted | declined | expired
  session_id   uuid NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pvp_invites ADD COLUMN IF NOT EXISTS session_id uuid NULL;

-- 2. Bảng phiên đấu PvP trực tiếp
CREATE TABLE IF NOT EXISTS public.pvp_sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player1      text NOT NULL,
  player2      text NOT NULL,
  turn_owner   text NOT NULL,
  combat_state jsonb NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- 3. Tự xóa các invite cũ hơn 5 phút
CREATE OR REPLACE FUNCTION public.cleanup_pvp_invites()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  DELETE FROM public.pvp_invites
  WHERE created_at < now() - INTERVAL '5 minutes';
END;
$$;

-- 4. RLS
ALTER TABLE public.pvp_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pvp_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read pvp invites" ON public.pvp_invites;
DROP POLICY IF EXISTS "Anyone can insert pvp invites" ON public.pvp_invites;
DROP POLICY IF EXISTS "Anyone can update pvp invites" ON public.pvp_invites;

CREATE POLICY "Anyone can read pvp invites"
  ON public.pvp_invites FOR SELECT USING (true);

CREATE POLICY "Anyone can insert pvp invites"
  ON public.pvp_invites FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update pvp invites"
  ON public.pvp_invites FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Anyone can read pvp sessions" ON public.pvp_sessions;
DROP POLICY IF EXISTS "Anyone can insert pvp sessions" ON public.pvp_sessions;
DROP POLICY IF EXISTS "Anyone can update pvp sessions" ON public.pvp_sessions;

CREATE POLICY "Anyone can read pvp sessions"
  ON public.pvp_sessions FOR SELECT USING (true);

CREATE POLICY "Anyone can insert pvp sessions"
  ON public.pvp_sessions FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update pvp sessions"
  ON public.pvp_sessions FOR UPDATE USING (true);

-- 5. Enable Realtime cho bảng pvp_invites và pvp_sessions
ALTER PUBLICATION supabase_realtime ADD TABLE public.pvp_invites;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pvp_sessions;
