# What Park has to save

For the lead to take to Cory. No table is made by a chat. Each chat adds its own part.

## Clothes and the closet (Park menu)

| What | Whose | Shape | Written by |
|---|---|---|---|
| What he has on | one per player somebody made | the `Outfit` in `src/components/park/clothes/wear.ts`: names of pieces, a pattern, and colors as `#rrggbb` | the person, from the closet |
| What he owns | one row per piece | piece name, how it was earned ("beat the Night Shift"), when | only the server, after a finished game |
| How far along the next piece is | one per person and piece | games or wins counted so far | only the server |

- Another phone in the same game needs his outfit to draw him, so what he has on may be read by anybody. What he owns may not be changed from a phone.
- The server checks a saved outfit against what he owns, so nobody wears what they haven't earned.
- Small: an outfit is about 300 characters.

## Squads and inviting (Park menu, with Park online)

| What | Shape |
|---|---|
| A squad waiting together | who is in it, who asked them, which place, who is ready. Gone when the game starts or after ten quiet minutes |
| Which computer teams a squad has beaten | squad, team, date, score. Written only by the server |

## Where the clothes stand (Dec 25, 2026)

- Pieces: hoodie, T-shirt, joggers, long shorts, three hats, a chain, wristbands, five patterns, any color. A file for each piece and size.
- An outfit travels and is saved as text (`outfitText`), and comes back only through `readOutfit`, which refuses anything it doesn't know.
- The computer's eight teams each have their own (`team-outfits.ts`). Your squad wears stand-ins (`park-outfits.ts`) until closets are saved.
- A game decides once, as it opens, who wears what (`dressGame`). What isn't loaded by then is a plain uniform for that whole game.

## Several phones in one game (Park online): what the database needs for several phones in one game

Written by the Park online chat. **Nothing here has been run.** No chat changes the database: the lead takes this to Cory.
Rewards and outfits are another chat's list; this is only the room a game is played in.

### Why
`gameday_matches` has exactly two people in it (`host`, `guest`). A Park game has up to six, any of whom can become the phone that
runs the game, and each of whom reports the result separately. That needs a room with seats.

### 1. Rooms and seats
```sql
-- Park (several phones in one game). Written only by server functions (service role), like gameday_matches.
CREATE TABLE IF NOT EXISTS public.park_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport text NOT NULL CHECK (sport IN ('nba', 'nfl')),
  -- 'squad' = up to three friends against the computer; 'park' = three against three, people.
  mode text NOT NULL CHECK (mode IN ('squad', 'park')),
  code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'done', 'expired')),
  leader uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seed bigint NOT NULL,
  -- The seats in the order they are in line to run the game. Chosen by the server (at random for 'park').
  line integer[] NOT NULL DEFAULT '{}',
  -- Which computer team, which court, the rules.
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  score integer[],
  -- 'agreed', 'disputed' (the phones' reports differ: nothing counts), 'abandoned'.
  why text,
  started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS park_rooms_open_idx ON public.park_rooms (sport, mode, created_at) WHERE status = 'lobby';

CREATE TABLE IF NOT EXISTS public.park_seats (
  room_id uuid NOT NULL REFERENCES public.park_rooms(id) ON DELETE CASCADE,
  -- 0 to 2 one team, 3 to 5 the other.
  seat integer NOT NULL CHECK (seat BETWEEN 0 AND 5),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Still here, every few seconds (the same idea as gameday_matches.host_beat).
  beat jsonb,
  -- What this phone says the result was: score, whether it saw the score go backwards, its presses the host never confirmed.
  report jsonb,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, seat),
  UNIQUE (room_id, user_id)
);
CREATE INDEX IF NOT EXISTS park_seats_user_idx ON public.park_seats (user_id, joined_at DESC);

ALTER TABLE public.park_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.park_seats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.park_rooms, public.park_seats FROM anon, authenticated;
GRANT SELECT ON public.park_rooms, public.park_seats TO authenticated;
GRANT ALL ON public.park_rooms, public.park_seats TO service_role;

-- A helper so the two policies don't read each other's table through RLS.
CREATE OR REPLACE FUNCTION public.park_in_room(_room uuid) RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
  $$ SELECT EXISTS (SELECT 1 FROM public.park_seats s WHERE s.room_id = _room AND s.user_id = auth.uid()) $$;
REVOKE ALL ON FUNCTION public.park_in_room(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.park_in_room(uuid) TO authenticated;

DROP POLICY IF EXISTS "Players read their park rooms" ON public.park_rooms;
CREATE POLICY "Players read their park rooms" ON public.park_rooms FOR SELECT TO authenticated USING (public.park_in_room(id));
DROP POLICY IF EXISTS "Players read their park seats" ON public.park_seats;
CREATE POLICY "Players read their park seats" ON public.park_seats FOR SELECT TO authenticated USING (public.park_in_room(room_id));
```
Why each phone has its own row: a phone writes only its own `beat` and `report` (through a server function), so no phone can wipe
or forge another's. The server calls the result only when the reports agree (docs/park-online.md, "Cheating").

### 2. Only people in the room on its channel (optional, later)
Today a match's channel is open to anybody who knows its name, and the name is the room's id. That is the same for Park unless this
rule is added. With it, the channel is made "private" in the app and only signed-in people with a seat can listen or send.

```sql
-- Channel names: park-<room id> and park-<room id>-u<seat>.
CREATE POLICY "Park players use their room's channels" ON realtime.messages FOR ALL TO authenticated
  USING (
    realtime.messages.extension = 'broadcast'
    AND realtime.topic() LIKE 'park-%'
    AND public.park_in_room(substring(realtime.topic() from 6 for 36)::uuid)
  )
  WITH CHECK (
    realtime.messages.extension = 'broadcast'
    AND realtime.topic() LIKE 'park-%'
    AND public.park_in_room(substring(realtime.topic() from 6 for 36)::uuid)
  );
```
**Written from memory of how Supabase does this (policies on `realtime.messages`, `realtime.topic()`): check it against their current
documentation before running it.** It adds one database lookup each time a phone joins a channel, not per message. It does not stop
a person who is in the room from sending things under another seat's name; only the game running on a server stops that.

### Not needed
No new service, no paid plan, nothing stored per message: the plays still go phone to phone and are never saved.
