CREATE TABLE public.mock_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT 'Live mock draft',
  host_key text NOT NULL DEFAULT '',
  team_count integer NOT NULL DEFAULT 12,
  rounds integer NOT NULL DEFAULT 16,
  seconds_per_pick integer NOT NULL DEFAULT 60,
  ai_speed_ms integer NOT NULL DEFAULT 1500,
  status text NOT NULL DEFAULT 'lobby',
  current_overall integer NOT NULL DEFAULT 1,
  pick_deadline timestamptz,
  board jsonb NOT NULL DEFAULT '[]'::jsonb,
  noise jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mock_rooms TO anon, authenticated;
GRANT ALL ON public.mock_rooms TO service_role;
ALTER TABLE public.mock_rooms ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view mock rooms" ON public.mock_rooms FOR SELECT USING (true);

CREATE TABLE public.mock_room_seats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.mock_rooms(id) ON DELETE CASCADE,
  slot integer NOT NULL,
  team_name text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  claim_key text NOT NULL DEFAULT '',
  is_ai boolean NOT NULL DEFAULT true,
  ready boolean NOT NULL DEFAULT false,
  autopick boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, slot)
);
GRANT SELECT ON public.mock_room_seats TO anon, authenticated;
GRANT ALL ON public.mock_room_seats TO service_role;
ALTER TABLE public.mock_room_seats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view mock room seats" ON public.mock_room_seats FOR SELECT USING (true);

CREATE TABLE public.mock_room_picks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.mock_rooms(id) ON DELETE CASCADE,
  overall integer NOT NULL,
  round integer NOT NULL,
  slot integer NOT NULL,
  team_name text NOT NULL DEFAULT '',
  drafted_by text NOT NULL DEFAULT '',
  is_ai boolean NOT NULL DEFAULT false,
  player_name text NOT NULL,
  position text NOT NULL DEFAULT '',
  nfl_team text NOT NULL DEFAULT '',
  player_rank integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, overall)
);
GRANT SELECT ON public.mock_room_picks TO anon, authenticated;
GRANT ALL ON public.mock_room_picks TO service_role;
ALTER TABLE public.mock_room_picks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view mock room picks" ON public.mock_room_picks FOR SELECT USING (true);

CREATE INDEX mock_room_picks_room_idx ON public.mock_room_picks(room_id, overall);
CREATE INDEX mock_room_seats_room_idx ON public.mock_room_seats(room_id, slot);

CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;
CREATE TRIGGER update_mock_rooms_updated_at BEFORE UPDATE ON public.mock_rooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_mock_room_seats_updated_at BEFORE UPDATE ON public.mock_room_seats FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();