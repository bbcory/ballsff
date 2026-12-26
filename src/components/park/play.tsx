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
import { Check, ChevronRight, User } from "lucide-react";
import { Sheet } from "@/components/gameday/parts";
import { useDressed, useParkClothes } from "@/components/park/clothes/in-game";
import { gameOutfits, gymOutfits, myOutfit } from "@/components/park/clothes/mine";
import type { Me } from "@/components/park/menu/closet";
import { warmPark } from "@/components/park/warm";
import { isPaused, usePause } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { setParkCourt, type ParkCourt } from "@/lib/park/court";
import { ParkGame, type ParkSave } from "@/lib/park/game/game";
import {
  gymAfter,
  gymGame,
  gymRun,
  parkPicks,
  parkSquadFor,
  type GymRun,
  type ParkPick,
} from "@/lib/park/game/squad";
import { PARK_TEAMS, parkTeam } from "@/lib/park/game/teams";
import type { CareerPlayer } from "@/lib/career/contract";
import { loadCareer } from "@/lib/career/store";
import {
  beaten,
  beatenTeams,
  countGame,
  cutOff,
  dropCutOff,
  GYM,
  keepCutOff,
  keepLast,
  keepYou,
  lastTeam,
  phone,
  recordOf,
  whoIsYou,
  winByTwo,
  type ParkRecord,
} from "@/lib/park/kept";
import { CALLS, type PPlayer } from "@/lib/rebuild/nba/play/sim";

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

/** What he wears: his player stands there and tries it on. (Brings the 3D with it.) */
const Closet = lazy(() =>
  import("@/components/park/menu/closet").then((m) => ({ default: m.Closet })),
);
const closetMan = (slot: number | null): Promise<Me> =>
  Promise.all([
    import("@/components/park/menu/closet"),
    parkSquadFor(slot).catch(() => parkSquadFor(null)),
  ]).then(([m, squad]) => m.meOf(squad[0]!));

/** His career player, drawn. (Brings the 3D with it, so only where there is one.) */
const Face = lazy(() => import("@/components/career/figure").then((m) => ({ default: m.Figure })));

const STEP = 1 / 60;
const US: CourtKit = {
  c: "#1d4ed8",
  c2: "#f8fafc",
  ab: "YOU",
  city: "Home court",
  name: "Your squad",
};
const GYM_KIT: CourtKit = {
  c: "#b45309",
  c2: "#fff7ed",
  ab: "GYM",
  city: "The Old Gym",
  name: "The Old Gym",
};
/** The team one level up, or none after the last (and none from the gym). */
const nextTeam = (foe: string) => PARK_TEAMS[PARK_TEAMS.findIndex((t) => t.id === foe) + 1 || 99];
const nameOf = (foe: string) => (foe === GYM ? GYM_KIT.name : parkTeam(foe).name);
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
/** Three on three. (The Old Gym is five on five, and its own way to play.) */
const COURTS: { id: Place; name: string; line: string }[] = [
  { id: "cage", name: "The Cage", line: "Street, at night" },
  { id: "shore", name: "The Shore", line: "By the water" },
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
  /** The man in the closet, while it is open. */
  const [closet, setCloset] = useState<Me | null>(null);
  // Who he is: one of his own career players on this phone, or the stand-in.
  const [picks, setPicks] = useState<ParkPick[]>([]);
  const [said, setSaid] = useState(() => whoIsYou(phone()));
  // (While he chooses: what the game and the closet will ask for is fetched ahead, quietly.)
  useEffect(() => warmPark(), []);
  useEffect(() => {
    let gone = false;
    parkPicks().then(
      (l) => !gone && setPicks(l),
      () => undefined,
    );
    return () => void (gone = true);
  }, []);
  // (Until he says otherwise he is the first of his own players. One he has deleted since is nobody.)
  const you =
    said === null ? null : (picks.find((p) => p.slot === said)?.slot ?? picks[0]?.slot ?? null);
  /** The men he plays with today, him first: read as a game opens. */
  const [men, setMen] = useState<PPlayer[] | null>(null);
  const [as, setAs] = useState<number | null>(null);
  const opens = useRef(false);
  /** A game the phone cut off, being carried on. */
  const [on, setOn] = useState<(ParkSave & { seed: number }) | null>(null);
  const done = useCallback(() => (setOn(null), setFoe("")), []);
  const enter = (id: string, slot: number | null, from: typeof on) => {
    if (opens.current) return;
    opens.current = true;
    void parkSquadFor(slot)
      .catch(() => parkSquadFor(null))
      .then((squad) => {
        opens.current = false;
        setMen(squad);
        setAs(slot);
        setOn(from);
        setFoe(id);
      });
  };
  // (Read again every time he comes back from a game.)
  const record = useMemo<ParkRecord>(() => (foe ? {} : recordOf(phone())), [foe]);
  const cut = useMemo(() => (foe ? null : cutOff(phone())), [foe]);
  const last = useMemo(() => (foe ? "" : lastTeam(phone())), [foe]);
  /** A new game: whatever was cut off is over with. */
  const play = (id: string) => {
    dropCutOff(phone());
    keepLast(phone(), id);
    enter(id, you, null);
  };
  /** What the first button plays: the next team once he has beaten the last one, else the last one again. */
  const up = last && record[last]?.[0] ? nextTeam(last) : undefined;
  const next = up && !record[up.id]?.[0] ? up : undefined;
  const first = next?.id ?? (last || PARK_TEAMS[0]!.id);
  /** Until he has played one to its end he sees the rules at the top. */
  const fresh = !Object.keys(record).length;
  if (foe && men)
    return (
      <Game
        key={foe}
        foe={foe}
        court={foe === GYM ? "gym" : court}
        men={men}
        you={as}
        from={on}
        onDone={done}
        onNext={play}
      />
    );
  if (friends)
    return (
      <Suspense fallback={null}>
        <Friends onClose={() => setFriends(false)} />
      </Suspense>
    );
  if (closet)
    return (
      <Suspense fallback={null}>
        <Closet me={closet} onClose={() => setCloset(null)} />
      </Suspense>
    );
  return (
    <Sheet title="Park" onClose={onClose}>
      {cut && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[15px] font-bold leading-snug">
            Your game against {parkTeam(cut.foe).name}: {cut.save.score[0]} to {cut.save.score[1]}
          </p>
          <button
            type="button"
            onClick={() => {
              setCourt(cut.court);
              enter(cut.foe, cut.you ?? null, { ...cut.save, seed: cut.seed });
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
      <You
        picks={picks}
        you={you}
        onPick={(slot) => {
          keepYou(phone(), slot);
          setSaid(slot);
        }}
        onCloset={() => void closetMan(you).then(setCloset, () => undefined)}
      />
      {/* (A game to go on with is against the team he played last: once is enough.) */}
      {!cut && (
        <div className="mt-4 rounded-2xl border border-border bg-surface p-4">
          <p className="text-[13px] leading-none text-muted-foreground">
            {next ? "Next up" : last ? "Last time you played" : "Start with"}
          </p>
          <p className="mt-2 font-display text-3xl leading-none">{nameOf(first)}</p>
          {fresh && <p className="mt-2 text-[14px] leading-snug">{RULES}</p>}
          <button type="button" onClick={() => play(first)} className="rx-cta mt-3">
            {next || !last ? "Play" : last === GYM ? "Play there again" : "Play them again"}
          </button>
        </div>
      )}
      <button type="button" onClick={() => setFriends(true)} className="rx-alt mt-3">
        With friends
      </button>
      <div className="mt-6 rounded-2xl border border-border bg-surface p-4">
        <h3 className="font-display text-2xl leading-none">The Old Gym: five on five</h3>
        {!!record[GYM]?.[0] && <Won n={record[GYM][0]} text={wonThere} />}
        <p className="mt-2 text-[14px] leading-snug">
          Walk in and get put on a team.{" "}
          {beatenTeams(record).length > 1 && "Two men from teams you've beaten play with you. "}
          The whole floor, first to 21, and it never stops. Win and your five stay on.
        </p>
        <button type="button" onClick={() => play(GYM)} className="rx-alt mt-3">
          Play five on five
        </button>
      </div>
      <h3 className="mt-6 font-display text-2xl leading-none">Three on three</h3>
      <p className="mt-2 text-[14px] leading-snug">Eight teams, easiest first. Play any of them.</p>
      <p className="mt-4 text-[13px] leading-none text-muted-foreground">Court</p>
      <div className="mt-2 grid grid-cols-2 gap-2" role="group" aria-label="Court">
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
      <p className="mt-4 text-[13px] leading-none text-muted-foreground">Teams</p>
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
                className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-foreground/50"
                style={{ background: t.c }}
                aria-hidden
              />
              <span className="min-w-0 flex-1">
                {t.level}. {t.name}
              </span>
              <span className="flex shrink-0 items-center gap-0.5 font-sans text-[15px] font-bold text-primary">
                Play
                <ChevronRight className="h-4 w-4" aria-hidden />
              </span>
            </span>
            {record[t.id]?.[0] ? (
              <Won n={record[t.id]![0]} text={beaten} />
            ) : (
              !!record[t.id]?.[1] && (
                <span className="mt-2 block text-[14px] font-bold leading-none text-muted-foreground">
                  {lost(record[t.id]![1])}
                </span>
              )
            )}
            <span className="mt-2 block text-[14px] leading-snug">{t.strength}</span>
            <span className="mt-1 block text-[14px] leading-snug text-muted-foreground">
              Beat them: {t.weakness}
            </span>
          </button>
        ))}
      </div>
      {!fresh && <p className="mt-5 text-[14px] leading-snug text-muted-foreground">{RULES}</p>}
    </Sheet>
  );
}

const wonThere = (n: number) =>
  n === 1 ? "Won here once" : n === 2 ? "Won here twice" : `Won here ${n} times`;
const lost = (n: number) => (n === 1 ? "Lost once" : n === 2 ? "Lost twice" : `Lost ${n} times`);
function Won({ n, text }: { n: number; text: (n: number) => string }) {
  return (
    <span className="mt-2 flex items-center gap-1.5 text-[14px] font-bold leading-none text-success">
      <Check className="h-4 w-4" aria-hidden />
      {text(n)}
    </span>
  );
}

/** Him: his face, his name, who else he could be, and what he wears. */
function You({
  picks,
  you,
  onPick,
  onCloset,
}: {
  picks: ParkPick[];
  you: number | null;
  onPick: (slot: number | null) => void;
  onCloset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [man, setMan] = useState<CareerPlayer | null>(null);
  const me = picks.find((p) => p.slot === you);
  useEffect(() => {
    let gone = false;
    setMan(null);
    if (you !== null)
      loadCareer("nba", you).then(
        (s) => !gone && setMan(s?.player ?? null),
        () => undefined,
      );
    return () => void (gone = true);
  }, [you]);
  const all = [...picks.map((p) => p.slot), null];
  return (
    <div className="mt-4 rounded-2xl border border-border bg-surface p-3">
      <div className="flex items-center gap-3">
        <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-background font-display text-2xl">
          {man ? (
            <Suspense fallback={man.num}>
              <Face
                player={man}
                colors={{ c: US.c, c2: US.c2, word: "" }}
                shot="face"
                className="h-14 w-14"
              />
            </Suspense>
          ) : (
            (me?.num ?? <User className="h-7 w-7 text-muted-foreground" aria-hidden />)
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-2xl leading-none">
            {me?.name ?? "You"}
          </span>
          <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">
            {me
              ? `Your career player, ${me.pos}`
              : picks.length
                ? "A player to try it with"
                : "Make a basketball player in Career and you play as him here"}
          </span>
        </span>
      </div>
      <div className={`mt-3 grid gap-2 ${picks.length ? "grid-cols-2" : ""}`}>
        <button
          type="button"
          onClick={onCloset}
          className="min-h-11 rounded-xl border border-border px-3 text-[15px] font-bold"
        >
          Closet
        </button>
        {picks.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="min-h-11 rounded-xl border border-border px-3 text-[15px] font-bold"
          >
            Change player
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 grid gap-2" role="radiogroup" aria-label="Who you are">
          {all.map((slot) => {
            const p = picks.find((x) => x.slot === slot);
            return (
              <button
                key={slot ?? "me"}
                type="button"
                role="radio"
                aria-checked={slot === you}
                onClick={() => {
                  onPick(slot);
                  setOpen(false);
                }}
                className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3 text-left ${slot === you ? "border-primary bg-primary/15" : "border-border bg-background"}`}
              >
                <span className="min-w-0 truncate text-[15px] font-bold">{p?.name ?? "You"}</span>
                <span className="shrink-0 text-[13px] text-muted-foreground">
                  {p ? `${p.pos}, ${p.team}` : "A player to try it with"}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The court, as this team's own. (The gym is nobody's.) */
function theirCourt(foe: string, court: Place) {
  if (foe === GYM) return setParkCourt("gym");
  const t = parkTeam(foe);
  setParkCourt(court, false, { name: t.name, ab: t.ab, c: t.c, c2: t.c2 });
}

function Game({
  foe,
  court,
  men,
  you,
  from,
  onDone,
  onNext,
}: {
  /** One of the eight teams, or GYM: five on five. */
  foe: string;
  court: Place;
  /** His squad, him first. */
  men: PPlayer[];
  /** Which of his career players he is (null = the stand-in). */
  you: number | null;
  /** Carried on from here (null = a new game). */
  from: (ParkSave & { seed: number }) | null;
  onDone: () => void;
  onNext: (id: string) => void;
}) {
  const me = men[0]!;
  // The court is asked for as the game opens, so it has to be named before anything below is drawn.
  // (It is the other team's court: the place wears their name and colors.)
  const [{ seed, start, gym }, setRun] = useState(() => {
    theirCourt(foe, court);
    const seed = from?.seed ?? newSeed();
    return { seed, start: from as ParkSave | null, gym: gymRun(seed) };
  });
  // Street clothes, his from the closet. In the gym each five is in one color, worked out from the same ten men the game gets.
  useDressed(() => {
    if (foe !== GYM) return gameOutfits(foe, myOutfit(), me.id);
    const five = gymGame(me, beatenTeams(recordOf(phone())), gym, PARK_TEAMS);
    return gymOutfits(five.squad, five.them, myOutfit(), me.id);
  }, seed);
  /** Nothing moves while he is asked whether he wants to leave. */
  const hold = useRef(false);
  const [asking, setAsking] = useState(false);
  const ask = useCallback((v: boolean) => {
    hold.current = v;
    setAsking(v);
  }, []);
  useEffect(() => {
    theirCourt(foe, court);
    return () => setParkCourt(null);
  }, [foe, court]);
  /** So that a dropped app costs one play at the most. (Five on five can't be carried on: not kept.) */
  const keep = useCallback(
    (g: ParkGame) => foe !== GYM && keepCutOff(phone(), { foe, court, seed, save: g.save(), you }),
    [foe, court, seed, you],
  );
  const [shown, game] = useMemo<[OnlineGame, ParkGame]>(() => {
    const five = foe === GYM ? gymGame(me, beatenTeams(recordOf(phone())), gym, PARK_TEAMS) : null;
    const game = new ParkGame({
      seed,
      squad: five?.squad ?? men,
      seats: [five ? five.squad.findIndex((p) => p.id === me.id) : 0],
      // (A gym game still wants a team's id; it isn't used.)
      foe: five ? PARK_TEAMS[0]!.id : foe,
      ...(five ? { gym: { them: five.them } } : {}),
      ...(start
        ? { from: { v: 1, n: start.n, score: start.score, off: start.off, on: start.on } }
        : {}),
    });
    /** Kept after every basket, so a phone that drops the app loses one play at the most. */
    let score = game.sim.score[0] + game.sim.score[1];
    const sim = game.sim;
    const them: CourtKit = five
      ? GYM_KIT
      : (({ c, c2, ab, name }) => ({ c, c2, ab, city: name, name }))(parkTeam(foe));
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
      kits: [US, them],
      note: `${them.name} · first to ${sim.park!.rules.to ?? 21}`,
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
        keep(game);
      },
    };
    return [online, game];
  }, [foe, seed, start, gym, me, men, keep]);
  // (In the gym the winners stay on, and the next five come up.)
  const again = useCallback(() => {
    ask(false);
    const won = game.over && game.winner === 0;
    setRun((r) => ({ seed: newSeed(), start: null, gym: gymAfter(r.gym, won) }));
  }, [ask, game]);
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
            foe={foe}
            row={gym.wins}
            onAway={() => keep(game)}
            onLeave={leave}
            onStay={() => ask(false)}
            onAgain={again}
            onNext={onNext}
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
  foe,
  row,
  game,
  hold,
  asking,
  onAway,
  onLeave,
  onStay,
  onAgain,
  onNext,
  onTeams,
}: {
  foe: string;
  /** The gym: how many in a row his five had won before this one. */
  row: number;
  game: ParkGame;
  hold: RefObject<boolean>;
  asking: boolean;
  /** The app is going away: keep the game. */
  onAway: () => void;
  onLeave: () => void;
  onStay: () => void;
  onAgain: () => void;
  onNext: (id: string) => void;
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
        {ended && (
          <End
            foe={foe}
            row={row}
            game={game}
            onAgain={onAgain}
            onNext={onNext}
            onTeams={onTeams}
          />
        )}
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
  foe,
  row,
  game,
  onAgain,
  onNext,
  onTeams,
}: {
  foe: string;
  row: number;
  game: ParkGame;
  onAgain: () => void;
  onNext: (id: string) => void;
  onTeams: () => void;
}) {
  const won = game.winner === 0;
  const [us, them] = game.sim.score;
  // (Read, not counted, here: it was counted as the last basket went in.)
  const wins = recordOf(phone())[foe]?.[0] ?? 0;
  // A game that was carried on has only the rest of his numbers.
  const me = game.setup.from
    ? undefined
    : game.final().hl.find((l) => l.id === game.setup.squad[game.setup.seats[0] ?? 0]!.id);
  const next = won ? nextTeam(foe) : undefined;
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
          {nameOf(foe)}
          {foe === GYM
            ? won
              ? row > 0
                ? `. ${row + 1} in a row, your five stay on`
                : ". Your five stay on"
              : ". The next team takes you"
            : wins > 0 && `. ${beaten(wins)}`}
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
          {foe === GYM ? "Back to Park" : "Other teams"}
        </button>
        <button
          type="button"
          onClick={onAgain}
          className={`min-h-12 rounded-2xl font-bold ${next ? "border border-border bg-background/85 px-6" : "bg-primary px-7 text-primary-foreground"}`}
        >
          {foe !== GYM ? "Run it back" : won ? "Next five" : "Get back in"}
        </button>
        {next && (
          <button
            type="button"
            onClick={() => onNext(next.id)}
            className="min-h-12 rounded-2xl bg-primary px-6 font-bold text-primary-foreground"
          >
            Next: {next.name}
          </button>
        )}
      </div>
    </div>
  );
}
