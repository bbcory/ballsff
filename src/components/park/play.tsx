/**
 * Park in the app, its first door: three on three against the computer's teams. Only where the arcade look is on (the site admin), from
 * Gameday's basketball page. The menu, the courts and playing with friends come in its place later (BB Players/PARK.md).
 */
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Sheet } from "@/components/gameday/parts";
import { useGameClothes, useParkClothes } from "@/components/park/clothes/in-game";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { setParkCourt, type ParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";
import { CALLS } from "@/lib/rebuild/nba/play/sim";

// With friends (up to three phones in one game). Loaded only when somebody asks for it.
const Friends = lazy(async () => {
  const [{ ParkFriends }, { supabaseWire }, { useAuth }] = await Promise.all([
    import("@/components/park/friends"),
    import("@/lib/park/net/supabase-wire"),
    import("@/lib/auth"),
  ]);
  return {
    default: function FriendsDoor({ onClose }: { onClose: () => void }) {
      const { profile } = useAuth();
      return (
        <ParkFriends
          onClose={onClose}
          makeWire={supabaseWire}
          name={profile?.display_name || profile?.username || "Player"}
        />
      );
    },
  };
});

const STEP = 1 / 60;
const US: CourtKit = {
  c: "#1d4ed8",
  c2: "#f8fafc",
  ab: "YOU",
  city: "Home court",
  name: "Your squad",
};
const newSeed = () => Math.floor(Math.random() * 1e6);

type Place = ParkCourt["id"];
const COURTS: { id: Place; name: string; line: string }[] = [
  { id: "cage", name: "The Cage", line: "Street, at night" },
  { id: "shore", name: "The Shore", line: "By the water" },
  { id: "gym", name: "The Old Gym", line: "Wood and brick" },
];
const COURT_KEY = "bb-park-court";
const lastCourt = (): Place => {
  try {
    const id = localStorage.getItem(COURT_KEY);
    return COURTS.find((c) => c.id === id)?.id ?? "cage";
  } catch {
    return "cage";
  }
};

export function ParkPlay({ onClose }: { onClose: () => void }) {
  const [foe, setFoe] = useState("");
  useParkClothes();
  const [court, setCourt] = useState(lastCourt);
  const pick = (id: Place) => {
    setCourt(id);
    try {
      localStorage.setItem(COURT_KEY, id);
    } catch {
      /* Not remembered, still picked. */
    }
  };
  const [friends, setFriends] = useState(false);
  if (foe) return <Game foe={foe} court={court} onDone={() => setFoe("")} />;
  if (friends)
    return (
      <Suspense fallback={null}>
        <Friends onClose={() => setFriends(false)} />
      </Suspense>
    );
  return (
    <Sheet title="Park: 3 on 3" onClose={onClose}>
      <p className="text-[15px] leading-snug">
        You and two teammates. First to 21, win by two. After a basket the ball is checked at the
        top. After a rebound or a steal on defense, take it back past the arc before you score.
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Court">
        {COURTS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={court === c.id}
            onClick={() => pick(c.id)}
            className={`min-h-16 rounded-2xl border p-2 text-center ${court === c.id ? "border-primary bg-primary/15" : "border-border bg-surface"}`}
          >
            <span className="block text-[14px] font-bold leading-tight">{c.name}</span>
            <span className="mt-0.5 block text-[12px] leading-tight text-muted-foreground">
              {c.line}
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setFriends(true)}
        className="mt-4 block min-h-14 w-full rounded-2xl bg-primary px-5 text-[17px] font-bold text-primary-foreground"
      >
        With friends
      </button>
      <p className="mt-4 text-[13px] font-bold tracking-wide text-muted-foreground">
        OR ON YOUR OWN, AGAINST
      </p>
      <div className="mt-2 grid gap-3">
        {PARK_TEAMS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFoe(t.id)}
            className="block w-full rounded-2xl border border-border bg-surface p-4 text-left"
          >
            <span className="flex items-center gap-2.5 font-display text-2xl leading-none">
              <span
                className="inline-block h-3.5 w-3.5 rounded-full border border-border"
                style={{ background: t.c }}
                aria-hidden
              />
              {t.level}. {t.name}
            </span>
            <span className="mt-2 block text-[14px] leading-snug">{t.strength}</span>
            <span className="mt-1 block text-[14px] leading-snug text-muted-foreground">
              Beat them: {t.weakness}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** The Cage, as this team's own. */
function theirCourt(foe: string, court: Place) {
  const t = parkTeam(foe);
  setParkCourt(court, false, { name: t.name, ab: t.ab, c: t.c, c2: t.c2 });
}

function Game({ foe, court, onDone }: { foe: string; court: Place; onDone: () => void }) {
  useGameClothes(foe);
  // The court is asked for as the game opens, so it has to be named before anything below is drawn.
  // (It is the other team's court: the place wears their name and colors.)
  const [seed, setSeed] = useState(() => (theirCourt(foe, court), newSeed()));
  useEffect(() => {
    theirCourt(foe, court);
    return () => setParkCourt(null);
  }, [foe, court]);
  const shown = useMemo<OnlineGame>(() => {
    const game = new ParkGame({ seed, squad: testSquad(), seats: [0], foe });
    const sim = game.sim;
    const t = parkTeam(foe);
    const mine = () => ({ me: game.manOf(0), has: game.has(0) });
    const pad: Pad = {
      stick: (dx, dy) => game.stick(0, dx, dy),
      // Off the ball the big button sends him to set a screen; with it (or a loose ball) it shoots (or jumps).
      shootDown: () => (mine().has || sim.loose() ? game.shootDown(0) : game.call(0, CALLS.pick)),
      shootUp: () => game.shootUp(0),
      pass: (to = -1) => (mine().has ? game.pass(0, to) : game.call(0, CALLS.ball)),
      dribble: (kind, lr) => (mine().has ? game.dribble(0, kind, lr) : game.call(0, CALLS.cut)),
      callPlay: () => undefined,
      contest: () => game.contest(0),
      steal: () => game.steal(0),
      swap: () => game.swap(0),
      take: () => undefined,
      callCover: () => undefined,
    };
    let acc = 0;
    return {
      sim,
      team: 0,
      pad,
      kits: [US, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: t.name }],
      note: `${t.name} · first to ${sim.park!.rules.to ?? 21}`,
      final: () => sim.final(),
      career: () => {
        const { me, has } = mine();
        if (!me) return null;
        if (me.side === 1)
          return {
            big: "BLOCK",
            top: "STEAL",
            low: sim.handler()?.man !== me.i ? "TAKE" : "",
            cards: false,
          };
        return has
          ? { big: game.checking ? "CHECK" : game.cleared ? "SHOOT" : "TAKE IT BACK", top: "PASS", low: "MOVE", cards: false }
          : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      frame(dt) {
        if (isPaused() || game.over) return;
        acc += Math.min(dt, 0.1);
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          game.step();
        }
      },
      over: <Hud game={game} onAgain={() => setSeed(newSeed())} onTeams={onDone} />,
    };
  }, [foe, seed, onDone]);
  return <NbaPractice key={seed} onClose={onDone} online={shown} />;
}

/** What the court's own scoreboard doesn't say here: who has to take it back; and what's next when it is over. */
function Hud({
  game,
  onAgain,
  onTeams,
}: {
  game: ParkGame;
  onAgain: () => void;
  onTeams: () => void;
}) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((v) => v + 1), 120);
    return () => clearInterval(id);
  }, []);
  const sim = game.sim;
  if (game.over)
    return (
      <div className="absolute inset-x-0 bottom-[calc(var(--safe-bottom,0px)+14px)] z-[80] flex justify-center gap-3">
        <button
          type="button"
          onClick={onAgain}
          className="min-h-12 rounded-2xl bg-primary px-7 font-bold text-primary-foreground"
        >
          Run it back
        </button>
        <button
          type="button"
          onClick={onTeams}
          className="min-h-12 rounded-2xl border border-border bg-background/85 px-6 font-bold"
        >
          Other teams
        </button>
      </div>
    );
  if (game.cleared || game.checking || sim.phase !== "live") return null;
  return (
    <div className="pointer-events-none absolute left-3 top-[66px] z-20 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">
      {sim.offTeam === 0 ? "TAKE IT BACK PAST THE ARC" : "THEY HAVE TO TAKE IT BACK"}
    </div>
  );
}
