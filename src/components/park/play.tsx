/**
 * Park in the app, its first door: three on three against the computer's teams. Only where the arcade look is on (the site admin), from
 * Gameday's basketball page. The menu, the courts and playing with friends come in its place later (BB Players/PARK.md).
 */
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Check } from "lucide-react";
import { Sheet } from "@/components/gameday/parts";
import { useGameClothes, useParkClothes } from "@/components/park/clothes/in-game";
import { isPaused, usePause } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { setParkCourt, type ParkCourt } from "@/lib/park/court";
import { ParkGame, type ParkSave } from "@/lib/park/game/game";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";
import {
  beaten,
  countGame,
  cutOff,
  dropCutOff,
  keepCutOff,
  keepLast,
  lastTeam,
  phone,
  recordOf,
  winByTwo,
  type ParkRecord,
} from "@/lib/park/kept";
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
/** The last basket has this long to itself before the end is said. */
const LAST_LOOK = 2000;
/** The court's own thumb buttons and the name over his head (which stays where the game left him), gone once it is over. */
const OVER =
  '.nbp-arcade :is(.nbp-shoot, [aria-label="Switch player"], [aria-label="Dribble move"], .nbp-you) { visibility: hidden }';
/** The rules of the court: with his first game, and at the end of the page after that. */
const RULES =
  "You and two teammates. First to 21, win by two. After a basket the ball is checked at the top. After a rebound or a steal on defense, take it back past the arc before you score.";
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
  /** A game the phone cut off, being carried on. */
  const [on, setOn] = useState<(ParkSave & { seed: number }) | null>(null);
  const done = useCallback(() => (setOn(null), setFoe("")), []);
  // (Read again every time he comes back from a game.)
  const record = useMemo<ParkRecord>(() => (foe ? {} : recordOf(phone())), [foe]);
  const cut = useMemo(() => (foe ? null : cutOff(phone())), [foe]);
  const last = useMemo(() => (foe ? "" : lastTeam(phone())), [foe]);
  const next = parkTeam(last);
  /** A new game: whatever was cut off is over with. */
  const play = (id: string) => {
    dropCutOff(phone());
    keepLast(phone(), id);
    setFoe(id);
  };
  if (foe) return <Game foe={foe} court={court} from={on} onDone={done} />;
  if (friends)
    return (
      <Suspense fallback={null}>
        <Friends onClose={() => setFriends(false)} />
      </Suspense>
    );
  return (
    <Sheet title="Park: 3 on 3" onClose={onClose}>
      {cut && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[15px] font-bold leading-snug">
            Your game against {parkTeam(cut.foe).name}: {cut.save.score[0]} to {cut.save.score[1]}
          </p>
          <button
            type="button"
            onClick={() => {
              setCourt(cut.court);
              setOn({ ...cut.save, seed: cut.seed });
              setFoe(cut.foe);
            }}
            className="rx-cta mt-3"
          >
            Keep playing
          </button>
          <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
            It starts with a check at the top. A new game takes its place.
          </p>
        </div>
      )}
      {/* Who he is and his closet go here, in one small row. */}
      {/* (A game to go on with is against the team he played last: once is enough.) */}
      {!cut && (
        <div className="mt-4 rounded-2xl border border-border bg-surface p-4">
          <p className="text-[13px] leading-none text-muted-foreground">
            {last ? "Last time you played" : "Start with"}
          </p>
          <p className="mt-2 font-display text-3xl leading-none">{next.name}</p>
          {!last && <p className="mt-2 text-[14px] leading-snug">{RULES}</p>}
          <button type="button" onClick={() => play(next.id)} className="rx-cta mt-3">
            {last ? "Play them again" : "Play"}
          </button>
        </div>
      )}
      <button type="button" onClick={() => setFriends(true)} className="rx-alt mt-3">
        With friends
      </button>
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
      <p className="mt-4 text-[13px] font-bold tracking-wide text-muted-foreground">ALL TEAMS</p>
      <div className="mt-2 grid gap-3">
        {PARK_TEAMS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => play(t.id)}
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
            {!!record[t.id]?.[0] && (
              <span className="mt-2 flex items-center gap-1.5 text-[14px] font-bold leading-none text-success">
                <Check className="h-4 w-4" aria-hidden />
                {beaten(record[t.id]![0])}
              </span>
            )}
            <span className="mt-2 block text-[14px] leading-snug">{t.strength}</span>
            <span className="mt-1 block text-[14px] leading-snug text-muted-foreground">
              Beat them: {t.weakness}
            </span>
          </button>
        ))}
      </div>
      {last && <p className="mt-5 text-[14px] leading-snug text-muted-foreground">{RULES}</p>}
    </Sheet>
  );
}

/** The Cage, as this team's own. */
function theirCourt(foe: string, court: Place) {
  const t = parkTeam(foe);
  setParkCourt(court, false, { name: t.name, ab: t.ab, c: t.c, c2: t.c2 });
}

function Game({
  foe,
  court,
  from,
  onDone,
}: {
  foe: string;
  court: Place;
  /** Carried on from here (null = a new game). */
  from: (ParkSave & { seed: number }) | null;
  onDone: () => void;
}) {
  useGameClothes(foe);
  // The court is asked for as the game opens, so it has to be named before anything below is drawn.
  // (It is the other team's court: the place wears their name and colors.)
  const [{ seed, start }, setRun] = useState(() => {
    theirCourt(foe, court);
    return { seed: from?.seed ?? newSeed(), start: from as ParkSave | null };
  });
  /** Nothing moves while he is asked whether he wants to leave. */
  const hold = useRef(false);
  const [asking, setAsking] = useState(false);
  const ask = useCallback((v: boolean) => {
    hold.current = v;
    setAsking(v);
  }, []);
  const again = useCallback(() => {
    ask(false);
    setRun({ seed: newSeed(), start: null });
  }, [ask]);
  useEffect(() => {
    theirCourt(foe, court);
    return () => setParkCourt(null);
  }, [foe, court]);
  const [shown, game] = useMemo<[OnlineGame, ParkGame]>(() => {
    const game = new ParkGame({
      seed,
      squad: testSquad(),
      seats: [0],
      foe,
      ...(start
        ? { from: { v: 1, n: start.n, score: start.score, off: start.off, on: start.on } }
        : {}),
    });
    /** Kept after every basket, so a phone that drops the app loses one play at the most. */
    let score = game.sim.score[0] + game.sim.score[1];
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
    const online: OnlineGame = {
      sim,
      team: 0,
      pad,
      // (The end is said here, after the last basket has been seen.)
      quiet: true,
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
          ? {
              big: game.checking ? "CHECK" : game.cleared ? "SHOOT" : "TAKE IT BACK",
              top: "PASS",
              low: "MOVE",
              cards: false,
            }
          : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      frame(dt) {
        if (isPaused() || hold.current || game.over) return;
        acc += Math.min(dt, 0.1);
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          game.step();
          if (!game.over) continue;
          // Counted the moment it is won or lost, once: closing the app on the last basket doesn't take it away.
          acc = 0;
          countGame(phone(), foe, game.winner === 0);
          return;
        }
        const now = sim.score[0] + sim.score[1];
        if (now === score) return;
        score = now;
        keepCutOff(phone(), { foe, court, seed, save: game.save() });
      },
    };
    return [online, game];
  }, [foe, court, seed, start]);
  // Leaving in the middle is asked about once; after the end there is nothing to lose.
  const leave = useCallback(() => (game.over ? onDone() : ask(true)), [game, onDone, ask]);
  return (
    <NbaPractice
      key={seed}
      onClose={leave}
      online={{
        ...shown,
        over: (
          <Hud
            game={game}
            hold={hold}
            asking={asking}
            onAway={() => keepCutOff(phone(), { foe, court, seed, save: game.save() })}
            onLeave={leave}
            onStay={() => ask(false)}
            onAgain={again}
            onTeams={() => {
              // (Left on purpose: that game is not kept.)
              if (!game.over) dropCutOff(phone());
              onDone();
            }}
          />
        ),
      }}
    />
  );
}

/** What the court's own screen doesn't say here: who has to take it back, win by two, "Leave?", and how it ended. */
function Hud({
  game,
  hold,
  asking,
  onAway,
  onLeave,
  onStay,
  onAgain,
  onTeams,
}: {
  game: ParkGame;
  hold: RefObject<boolean>;
  asking: boolean;
  /** The app is going away: keep the game. */
  onAway: () => void;
  onLeave: () => void;
  onStay: () => void;
  onAgain: () => void;
  onTeams: () => void;
}) {
  const [, tick] = useState(0);
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    const id = setInterval(() => tick((v) => v + 1), 120);
    return () => clearInterval(id);
  }, []);
  const over = game.over;
  useEffect(() => {
    if (!over) return setEnded(false);
    const id = setTimeout(() => setEnded(true), LAST_LOOK);
    return () => clearTimeout(id);
  }, [over, game]);

  // A call, the home button, the screen going dark: it waits on Pause until he taps Resume.
  const away = useRef(() => undefined as void);
  const pause = usePause(onLeave);
  away.current = () => {
    if (game.over) return;
    onAway();
    game.stick(0, 0, 0);
    if (!isPaused() && !hold.current) pause();
  };
  useEffect(() => {
    const gone = () => document.visibilityState === "hidden" && away.current();
    const left = () => away.current();
    document.addEventListener("visibilitychange", gone);
    window.addEventListener("pagehide", left);
    return () => {
      document.removeEventListener("visibilitychange", gone);
      window.removeEventListener("pagehide", left);
    };
  }, []);

  const sim = game.sim;
  if (over)
    return (
      <>
        {/* (Nothing is left to press on the court.) */}
        <style>{OVER}</style>
        {ended && <End game={game} onAgain={onAgain} onTeams={onTeams} />}
      </>
    );
  if (asking)
    return (
      <Card label="Leave?">
        <p className="font-display text-4xl leading-none">Leave?</p>
        <p className="mt-2 text-[15px] leading-snug">This game won't count.</p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onTeams}
            className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-bold"
          >
            Leave
          </button>
          <button
            type="button"
            onClick={onStay}
            className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground"
          >
            Keep playing
          </button>
        </div>
      </Card>
    );
  const back = !game.cleared && !game.checking && sim.phase === "live";
  const rules = sim.park!.rules;
  const two = winByTwo(sim.score, rules.to, rules.by);
  if (!back && !two) return null;
  return (
    <div className="pointer-events-none absolute left-3 top-[66px] z-20 flex flex-col items-start gap-1.5">
      {two && <Note>WIN BY TWO</Note>}
      {back && (
        <Note>{sim.offTeam === 0 ? "TAKE IT BACK PAST THE ARC" : "THEY HAVE TO TAKE IT BACK"}</Note>
      )}
    </div>
  );
}

function Note({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">
      {children}
    </span>
  );
}

/** Over the whole court, so no thumb still on a button presses anything under it. */
function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="dialog"
      aria-label={label}
      className="absolute inset-0 z-[70] flex items-center justify-center bg-background/75 p-4"
      style={{ touchAction: "none" }}
    >
      <div className="w-[min(420px,92%)] rounded-2xl border border-border bg-background p-5 text-center">
        {children}
      </div>
    </div>
  );
}

/** Over the top and along the bottom: what is between them is the winners putting their hands in, and everybody walking off. */
function End({
  game,
  onAgain,
  onTeams,
}: {
  game: ParkGame;
  onAgain: () => void;
  onTeams: () => void;
}) {
  const won = game.winner === 0;
  const [us, them] = game.sim.score;
  const foe = parkTeam(game.setup.foe);
  // (Read, not counted, here: it was counted as the last basket went in.)
  const wins = recordOf(phone())[foe.id]?.[0] ?? 0;
  // A game that was carried on has only the rest of his numbers.
  const me = game.setup.from
    ? undefined
    : game.final().hl.find((l) => l.id === game.setup.squad[0]!.id);
  const n = (v: number, one: string, many = one + "s") => `${v} ${v === 1 ? one : many}`;
  return (
    <div
      role="dialog"
      aria-label={won ? "You win" : "You lost"}
      className="absolute inset-0 z-[70] flex flex-col items-center justify-between p-3 pt-[58px]"
      style={{ touchAction: "none" }}
    >
      <div className="rounded-2xl border border-border bg-background/85 px-6 py-3 text-center">
        <p className="flex items-baseline justify-center gap-5 font-display text-5xl leading-none">
          <span className={won ? "text-success" : ""}>{won ? "You win" : "You lost"}</span>
          <span className="tabular-nums">
            {us} - {them}
          </span>
        </p>
        <p className="mt-1.5 text-[14px] leading-snug">
          {foe.name}
          {wins > 0 && `. ${beaten(wins)}`}
          {me && (
            <span className="text-muted-foreground">
              . You: {n(me.pts, "point")}, {n(me.orb + me.drb, "rebound")}, {n(me.ast, "assist")}
            </span>
          )}
        </p>
      </div>
      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={onTeams}
          className="min-h-12 rounded-2xl border border-border bg-background/85 px-6 font-bold"
        >
          Other teams
        </button>
        <button
          type="button"
          onClick={onAgain}
          className="min-h-12 rounded-2xl bg-primary px-7 font-bold text-primary-foreground"
        >
          Run it back
        </button>
      </div>
    </div>
  );
}
