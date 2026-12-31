/**
 * Park in the app, its first door: three on three against the computer's teams. Only where the arcade look is on (the site admin), from
 * Gameday's basketball page. The menu, the courts and playing with friends come in its place later (BB Players/PARK.md).
 */
import { AfterShow } from "@/components/rebuild/nba/gameday/after-show";
import { cityInvited } from "@/lib/city/friends-invite";
import { CITY_FRIENDS } from "@/lib/park/net/city-friends-switch";
import { invited } from "@/lib/park/net/invite";
import { cageTwoOn } from "@/lib/park/net/cage-two";
import { pairsOn } from "@/lib/park/game/pairs";
import { townOn } from "@/lib/park/town";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { readyTapes } from "@/components/rebuild/gameday/audio/play";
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
import { Sheet } from "@/components/gameday/parts";
import { CageOne } from "@/components/park/cage-one";
import { CagePairs } from "@/components/park/cage-pairs";
import { useDressed, useParkClothes } from "@/components/park/clothes/in-game";
import { gameOutfits, gymOutfits, myOutfit } from "@/components/park/clothes/mine";
import type { Me } from "@/components/park/menu/closet";
import { warmPark } from "@/components/park/warm";
import { courtAhead, holdAhead } from "@/components/park/court-ahead";
import { cageCard } from "@/components/park/menu/cage-card";
import { ParkSide } from "@/components/park/menu/park-side";
import { useYou, YouCard } from "@/components/park/you";
import { hoopTips } from "@/components/rebuild/gameday/loading-tip";
import { gameBack, gameNext, gameStart } from "@/components/rebuild/start";
import { startUp } from "@/lib/rebuild/start-load";
import { parkStart } from "@/components/rebuild/start/plain";
import { isPaused, usePause } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { ownerOf, setParkCourt, type ParkCourt } from "@/lib/park/court";
import { ParkGame, type ParkSave } from "@/lib/park/game/game";
import { numberOf, oneMan } from "@/lib/park/game/one";
import {
  gymAfter,
  gymGame,
  gymRun,
  parkSquadFor,
  type GymRun,
} from "@/lib/park/game/squad";
import { PARK_TEAMS, parkTeam } from "@/lib/park/game/teams";
import { didToday } from "@/lib/city/coins";
import { firstBasket, firstDone,
  beaten,
  beatenTeams,
  countGame,
  cutOff,
  dropCutOff,
  GYM,
  keepCutOff,
  keepLast,
  lastTeam,
  phone,
  recordOf,
  winByTwo,
  type ParkRecord,
} from "@/lib/park/kept";
import { pieceWon } from "@/lib/park/team-pieces";
import { billOf } from "@/components/park/menu/bill";
import { remembers, type MetTeam } from "@/lib/city/remembers";
import { keepDunkedOn, keepLastScore, lastScore, metLast } from "@/lib/park/last-score";
import { keptOne } from "@/lib/park/one-kept";
import { cutGym, dropGym, keepGym, type GymCut } from "@/lib/park/gym-kept";
import { GymCarry } from "./gym-carry";
import { habitOfHis, knownMen } from "@/lib/park/one-known";
import { CALLS, type PPlayer } from "@/lib/rebuild/nba/play/sim";

// With friends (up to three phones in one game). Loaded only when somebody asks for it.
const Friends = lazy(async () => {
  const [{ ParkFriends }, { supabaseWire }, { useAuth }] = await Promise.all([
    import("@/components/park/friends"),
    import("@/lib/park/net/supabase-wire"),
    import("@/lib/auth"),
  ]);
  return {
    default: function FriendsDoor({ onClose, one }: { onClose: () => void; /** ONE ON ONE at the Cage against a friend (lib/park/net/cage-two.ts). */ one?: boolean }) {
      const { profile } = useAuth();
      return (
        <ParkFriends
          one={one}
          onClose={onClose}
          makeWire={supabaseWire}
          name={profile?.display_name || profile?.username || "Player"}
        />
      );
    },
  };
});

/** The town, walked (town-screen.tsx). Behind its own switch, off: lib/park/town.ts. Nothing of it is fetched before he opens it. */
const TownScreen = lazy(() => import("@/components/park/town-screen").then((m) => ({ default: m.TownScreen })));
/** What he wears: his player stands there and tries it on. (Brings the 3D with it.) */
const Closet = lazy(() =>
  import("@/components/park/menu/closet").then((m) => ({ default: m.Closet })),
);
const closetMan = (slot: number | null): Promise<Me> =>
  Promise.all([
    import("@/components/park/menu/closet"),
    parkSquadFor(slot).catch(() => parkSquadFor(null)),
  ]).then(([m, squad]) => m.meOf(squad[0]!));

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
  '.nbp-arcade :is(.nbp-shoot, [aria-label="Switch player"], [aria-label="Dribble move"], [aria-label="Call for the ball"], .nbp-you) { visibility: hidden }';
/** The rules of the court, at the end of the page. */
const RULES =
  "You and two teammates. First to 21, win by two. Twelve seconds to shoot. After a basket the ball is checked at the top. After a rebound or a steal on defense, take it back past the arc before you score.";
/** The same in a line, before his first game, and what the gym is. */
const FIRST = "You and two teammates. First to 21, win by two.";
const GYM_LINE = "Five on five, the whole floor. Win and your five stay on.";
const newSeed = () => Math.floor(Math.random() * 1e6);

type Place = ParkCourt["id"];
/** Three on three. (The Old Gym is five on five, and its own way to play.) */
const COURTS: { id: Place; name: string }[] = [
  { id: "cage", name: "The Cage" },
  { id: "shore", name: "The Shore" },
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

/** What the first button plays: the next team once he has beaten the last one, else the last one again. */
function upNext(record: ParkRecord, last: string) {
  const up = last && record[last]?.[0] ? nextTeam(last) : undefined;
  const next = up && !record[up.id]?.[0] ? up : undefined;
  return { next, first: next?.id ?? (last || PARK_TEAMS[0]!.id) };
}
/** Whom he meets if he walks up to the Shore now. */
export const upAtShore = () => parkTeam(cutHere("shore")?.foe ?? upNext(recordOf(phone()), lastTeam(phone())).first);
/** The game the phone cut off, if it was played at this door. */
function cutHere(at: "gym" | "shore") {
  const cut = cutOff(phone());
  return cut && (cut.foe === GYM) === (at === "gym") ? cut : null;
}
/**
 * Straight into a game, without the page in front: the city's doors open it (the Old Gym: five on five; the Shore: the next of the eight teams, or
 * the game the phone cut off). `onDone`: he has come out.
 */
export function ParkDoor({ at, onDone }: { at: "gym" | "shore"; onDone: () => void }) {
  useParkClothes();
  const { you } = useYou("nba");
  const [go, setGo] = useState<{ foe: string; men: PPlayer[]; you: number | null; from: (ParkSave & { seed: number }) | null } | null>(null);
  const began = useRef<"" | "door" | "game">("");
  const enter = useCallback(
    (foe: string, slot: number | null, from: (ParkSave & { seed: number }) | null) =>
      void parkSquadFor(slot)
        .catch(() => parkSquadFor(null))
        .then((men) => {
          const open = began.current === "game" ? gameNext : gameStart;
          began.current = "game";
          open(startOf(foe), () => setGo({ foe, men, you: slot, from }));
        }),
    [],
  );
  useEffect(() => {
    if (began.current) return;
    began.current = "door";
    const cut = cutHere(at);
    if (cut) return enter(cut.foe, cut.you ?? null, { ...cut.save, seed: cut.seed });
    const foe = at === "gym" ? GYM : upAtShore().id;
    dropCutOff(phone());
    if (foe !== GYM) keepLast(phone(), foe);
    enter(foe, you, null);
  }, [at, enter, you]);
  const next = (id: string) => (dropCutOff(phone()), keepLast(phone(), id), enter(id, go?.you ?? null, null));
  return go && <Gated key={go.foe} foe={go.foe} court={at} men={go.men} you={go.you} from={go.from} onDone={() => gameBack(onDone)} onNext={next} />;
}

export function ParkPlay({ onClose }: { onClose: () => void }) {
  const [foe, setFoe] = useState("");
  useParkClothes();
  // (The recordings, before a game is opened: the first whistle is one of them.)
  useEffect(() => void (arcadeOn() && readyTapes()), []);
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
  /** (With the friend: ONE ON ONE at the Cage against each other, and not Park with friends.) */
  const [versusOne, setVersusOne] = useState(false);
  // (And a friend's invitation to the City: straight onto their street.)
  useEffect(() => {
    if (CITY_FRIENDS.on && cityInvited()) setTown(true);
  }, []);
  // (Park online's: opened from a friend's invitation, straight to that room.)
  useEffect(() => {
    const i = invited();
    if (i?.game === "hoops" && (!i.one || cageTwoOn())) (setVersusOne(!!i.one), setFriends(true));
  }, []);
  /** The man in the closet, while it is open. */
  const [closet, setCloset] = useState<Me | null>(null);
  // Who he is: one of his own career players on this phone, or the stand-in.
  const { picks, you, choose } = useYou("nba");
  // (While he chooses: what the game and the closet will ask for is fetched ahead, quietly.)
  useEffect(() => warmPark(), []);
  /** The men he plays with today, him first: read as a game opens. */
  const [men, setMen] = useState<PPlayer[] | null>(null);
  const [as, setAs] = useState<number | null>(null);
  const opens = useRef(false);
  /** What stops the court being built ahead: called at his tap, before a game names its own court. */
  const aheadRef = useRef<() => void>(() => undefined);
  /** A game the phone cut off, being carried on. */
  const [on, setOn] = useState<(ParkSave & { seed: number }) | null>(null);
  const done = useCallback(() => gameBack(() => (setOn(null), setFoe(""))), []);
  /** ONE ON ONE at the Cage (cage-one.tsx): his player while it is open. */
  const [one, setOne] = useState<{ me: PPlayer; you: number | null } | null>(null);
  // (Read again every time he comes back from it. A game the phone cut off is his again as the player he was.)
  const row = useMemo(() => (one ? null : keptOne(phone())), [one]);
  // (A rematch he left waiting: the card is about the row it would save.)
  const line1 = row && (row.offer ? { won: row.offer, best: row.row.best } : row.row);
  const next1 = line1 && oneMan(numberOf(line1));
  const known = useMemo(() => (one ? { men: [], last: null } : knownMen(phone())), [one]);
  const beat = next1 && known.last && known.last > next1.number ? oneMan(known.last) : null;
  /** The town (town-screen.tsx), behind its switch: open or not. */
  const [town, setTown] = useState(false);
  /** TWO ON TWO at the Cage (cage-pairs.tsx), behind its switch: his player while it is open. */
  const [pairs, setPairs] = useState<{ me: PPlayer } | null>(null);
  const openPairs = () => {
    if (opens.current) return;
    opens.current = true;
    const squad = parkSquadFor(you).catch(() => parkSquadFor(null));
    gameStart(CAGE_TWO, () =>
      void squad.then((squad) => {
        opens.current = false;
        setPairs({ me: squad[0]! });
      }),
    );
  };
  const openOne = () => {
    if (opens.current) return;
    opens.current = true;
    aheadRef.current();
    const slot = row?.game ? row.game.you : you, squad = parkSquadFor(slot).catch(() => parkSquadFor(null)), man = row?.game ? oneMan(row.game.number) : (next1 ?? oneMan(1));
    gameStart(cageStart(man), () =>
      void squad.then((squad) => {
        opens.current = false;
        setOne({ me: squad[0]!, you: slot });
      }),
    );
  };
  const enter = (id: string, slot: number | null, from: typeof on) => {
    if (opens.current) return;
    opens.current = true;
    aheadRef.current();
    const squad = parkSquadFor(slot).catch(() => parkSquadFor(null));
    // (From one game to the next he holds it sideways already.)
    (foe ? gameNext : gameStart)(startOf(id), () =>
      void squad.then((squad) => {
        opens.current = false;
        setMen(squad);
        setAs(slot);
        setOn(from);
        setFoe(id);
      }),
    );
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
  const { next, first } = upNext(record, last);
  /** Until he has played one to its end he sees the rules at the top. */
  const fresh = !Object.keys(record).length;
  // (While he chooses: the court of the game the first button plays, and its men's paint, are built ahead in a picture nobody sees. court-ahead.ts.)
  useEffect(() => {
    if (foe || one || friends || closet || first === GYM) return;
    const stop = courtAhead({
      place: () => theirCourt(first, court),
      off: () => setParkCourt(null),
      game: async () => {
        const squad = await parkSquadFor(you).catch(() => parkSquadFor(null));
        const t = parkTeam(first);
        return { sim: new ParkGame({ seed: 2, squad, seats: [0], foe: first }).sim, kits: [US, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: t.name }], outfits: gameOutfits(first, myOutfit(), squad[0]!.id) };
      },
    });
    aheadRef.current = stop;
    return stop;
  }, [foe, one, friends, closet, first, court, you]);
  if (foe && men)
    return (
      <Gated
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
  if (one) return <CageOne me={one.me} you={one.you} onDone={() => gameBack(() => setOne(null))} />;
  if (pairs) return <CagePairs me={pairs.me} onDone={() => gameBack(() => setPairs(null))} />;
  if (town)
    return (
      <Suspense fallback={null}>
        <TownScreen onBack={() => setTown(false)} />
      </Suspense>
    );
  if (friends)
    return (
      <Suspense fallback={null}>
        <Friends one={versusOne} onClose={() => (setFriends(false), setVersusOne(false))} />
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
      <ParkSide
        next={{
          why: next ? "Next up" : last ? "Last time you played" : "Start with",
          name: nameOf(first),
          c: first === GYM ? undefined : parkTeam(first).c,
          line: first === GYM ? GYM_LINE : parkTeam(first).weakness,
          bill: billOf(lastScore(phone(), "hoops", first)),
          button: next || !last ? "Play" : "Play again",
          onPlay: () => play(first),
        }}
        first={fresh ? FIRST : null}
        feature={
          row && line1 && next1
            ? cageCard(line1, next1.player.n, openOne, {
                cut: row.game && (row.game.save?.score ?? [0, 0]),
                next: known.men.includes(next1.player.id) ? habitOfHis(next1.habit) : null,
                back: !!row.offer,
                ahead: beat && { name: beat.player.n, wins: beat.number - next1.number, habit: habitOfHis(beat.habit) },
              })
            : undefined
        }
        who={
          <YouCard
            slim={!!row}
            sport="nba"
            picks={picks}
            you={you}
            onPick={choose}
            onCloset={() => void closetMan(you).then(setCloset, () => undefined)}
          />
        }
        court={first === GYM ? undefined : { value: court, all: COURTS, onPick: (id) => pick(id as Place) }}
        cut={
          cut && {
            line: `${cut.save.score[0]} to ${cut.save.score[1]}, ${parkTeam(cut.foe).name}`,
            onKeep: () => {
              setCourt(cut.court);
              enter(cut.foe, cut.you ?? null, { ...cut.save, seed: cut.seed });
            },
          }
        }
        doors={[
          // (The City, walked: the town with its shops, courts and field. First, or nobody finds it (Cory, Dec 27). Only with the arcade look, and behind its own switch: lib/park/town.ts.)
          ...(townOn(arcadeOn()) ? [{ name: "The City", line: "Walk Banner Bay: courts, field, shops, your place", onOpen: () => setTown(true) }] : []),
          {
            name: "Five on five",
            line: record[GYM]?.[0] ? `The Old Gym. ${wonThere(record[GYM][0])}` : "The Old Gym, winners stay on",
            onOpen: () => play(GYM),
          },
          { name: "With friends", line: "Same team, or each other", onOpen: () => setFriends(true) },
          // (TWO ON TWO at the Cage with a mate he picks. Behind its own switch, off: lib/park/game/pairs.ts.)
          ...(pairsOn() ? [{ name: "Two on two", line: "At the Cage with a mate you pick, first to 11", onOpen: openPairs }] : []),
          // (Park online's: ONE ON ONE at the Cage against a friend, two phones. Behind its own switch, off: lib/park/net/cage-two.ts.)
          ...(cageTwoOn() ? [{ name: "One on one with a friend", line: "At the Cage, first to 7, two phones", onOpen: () => (setVersusOne(true), setFriends(true)) }] : []),
        ]}
        teams={PARK_TEAMS}
        record={record}
        onPlay={play}
        rules={`${RULES} The Old Gym: walk in and get put on a team, the whole floor, first to 21, and it never stops. Win and your five stay on.${beatenTeams(record).length > 1 ? " Two men from teams you've beaten play with you." : ""}`}
      />
    </Sheet>
  );
}

const startOf = (id: string) => (id === GYM ? GYM_START : parkStart("nba", parkTeam(id), { line: parkTeam(id).weakness, tips: hoopTips({ men: 3, park: true, swipes: false }) }));
/** The Cage against the next man of the row (also from the City's gate). */
export const cageStart = (man: ReturnType<typeof oneMan>) => parkStart("nba", { ...man.team, name: man.player.n, line: habitOfHis(man.habit) }, { head: "The Cage", me: "You", line: "First to 7", tips: ["hoops"] });
const GYM_START = parkStart("nba", { ab: "GYM", c: "#8a4b1f", c2: "#f3d9a4", name: "The Old Gym" }, { head: "Five on five", line: "First to 21, winners stay on", tips: ["hoops", "mates"] });
const CAGE_TWO = parkStart("nba", { ab: "2v2", c: "#2b3240", c2: "#ffd21f", name: "The Cage" }, { head: "Two on two", line: "First to 11", tips: ["hoops", "mates"] });
const wonThere = (n: number) =>
  n === 1 ? "Won here once" : n === 2 ? "Won here twice" : `Won here ${n} times`;
/** The court, as this team's own. (The gym is nobody's.) */
function theirCourt(foe: string, court: Place) {
  if (foe === GYM) return setParkCourt("gym");
  const t = parkTeam(foe);
  setParkCourt(court, false, ownerOf(t));
}

/** The Old Gym with a game cut off asks first; everywhere else this is the game itself. */
function Gated(props: Parameters<typeof Game>[0]) {
  const [ask, setAsk] = useState(() => (props.foe === GYM && !props.from && arcadeOn() ? cutGym(phone()) : null));
  const [carried, setCarried] = useState<Parameters<typeof Game>[0] | null>(null);
  // (The question stands in place of the game: the start scene in front of it is told, or it would wait out its cap over the question.)
  useEffect(() => void (ask && startUp()), [ask]);
  if (ask)
    return (
      <GymCarry
        score={ask.save.score}
        wins={ask.gym.wins}
        onClose={props.onDone}
        onNew={() => (dropGym(phone()), setAsk(null))}
        onCarry={() =>
          void parkSquadFor(ask.you)
            .catch(() => parkSquadFor(null))
            .then((men) => {
              setCarried({ ...props, court: ask.court, men, you: ask.you, from: { ...ask.save, seed: ask.seed, gym: ask.gym } as NonNullable<Parameters<typeof Game>[0]["from"]> });
              setAsk(null);
            })
        }
      />
    );
  return <Game {...(carried ?? props)} />;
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
    // (An even seed gives him the ball first, game.ts: for the first game he ever plays here, to try walking and shooting before anybody comes at him.)
    const some = newSeed(), seed = from?.seed ?? (Object.keys(recordOf(phone())).length ? some : some - (some % 2));
    return { seed, start: from as ParkSave | null, gym: (from as { gym?: GymCut["gym"] } | null)?.gym ?? gymRun(seed) };
  });
  // Street clothes, his from the closet. In the gym each five is in one color, worked out from the same ten men the game gets.
  useDressed(() => {
    if (foe !== GYM) return gameOutfits(foe, myOutfit(), me.id);
    const five = gymGame(me, beatenTeams(recordOf(phone())), gym, PARK_TEAMS, arcadeOn());
    return gymOutfits(five.squad, five.them, myOutfit(), me.id);
  }, seed);
  // (Nothing is fetched or built ahead under a game: warm.ts.)
  useEffect(() => holdAhead(), []);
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
  /** So that a dropped app costs one play at the most. (Five on five is kept by itself, in the new look: gym-kept.ts.) */
  const keep = useCallback(
    (g: ParkGame) => {
      if (foe !== GYM) keepCutOff(phone(), { foe, court, seed, save: g.save(), you });
      else if (arcadeOn() && !g.over) keepGym(phone(), { court, seed, save: g.save(), you, gym });
    },
    [foe, court, seed, you, gym],
  );
  const [shown, game] = useMemo<[OnlineGame, ParkGame]>(() => {
    const five = foe === GYM ? gymGame(me, beatenTeams(recordOf(phone())), gym, PARK_TEAMS, arcadeOn()) : null;
    const game = new ParkGame({
      seed,
      squad: five?.squad ?? men,
      seats: [five ? five.squad.findIndex((p) => p.id === me.id) : 0],
      // (A gym game still wants a team's id; it isn't used.)
      foe: five ? PARK_TEAMS[0]!.id : foe,
      ...(five ? { gym: { them: five.them } } : {}),
      // (Three on three: the man on the ball cuts you off, for both teams. Cory, Dec 29. Not the gym.)
      ...(!five ? { ahead: true } : {}),
      // (His five's run so far, for the drawing only: no rule reads it.)
      ...(five ? { wins: gym.wins } : {}),
      // (His very first game: a wide gold on the bar until his first basket.)
      ...(!five && firstBasket(phone(), "three", !start && !Object.keys(recordOf(phone())).length) ? { wide: true } : {}),
      ...(start
        ? { from: { v: 1, n: start.n, score: start.score, off: start.off, on: start.on, ...(start.aim ? { aim: start.aim } : {}) } }
        : {}),
    });
    /** Kept after every basket, so a phone that drops the app loses one play at the most. */
    let score = game.sim.score[0] + game.sim.score[1] + (foe === GYM ? game.sim.offTeam * 1000 : 0);
    let wide = game.wide;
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
      alone: true,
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
              // (One on one there is nobody to pass to.)
              top: sim.park!.rules.run ? "" : "PASS",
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
          if (wide && (game.over || !game.wide)) (wide = false), firstDone(phone(), "three");
          if (!game.over) continue;
          // Counted the moment it is won or lost, once: closing the app on the last basket doesn't take it away.
          acc = 0;
          if (foe === GYM) dropGym(phone());
          countGame(phone(), foe, game.winner === 0);
          didToday(`played:${foe === GYM || court === "gym" ? "old-gym" : court}`, game.winner === 0);
          if (game.winner === 0 && foe !== GYM) didToday("beat:park");
          // (And how it ended, for that team's card: his score first. Only here, so walking out or a cut-off game writes nothing.)
          keepLastScore(phone(), "hoops", foe, [sim.score[0], sim.score[1]]);
          // (And whether he dunked on one of them himself: they won't forget that one.)
          keepDunkedOn(phone(), foe, sim.events.some((ev) => ev.k === "make" && ev.over !== undefined && sim.ents[ev.e]?.pl.id === me.id));
          return;
        }
        // (In the gym a change of possession is written down too, so that closing the app doesn't give the ball back.)
        const now = sim.score[0] + sim.score[1] + (foe === GYM ? sim.offTeam * 1000 : 0);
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
              if (!game.over) foe === GYM ? dropGym(phone()) : dropCutOff(phone());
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
  // They have met before: one of theirs says so as it begins, once. (Read here, before this game writes its own end. Not in a game carried on.)
  const [met] = useState(() => (foe === GYM || game.setup.from ? null : remembers(foe as MetTeam, metLast(phone(), foe))));
  useEffect(() => {
    const id = setInterval(() => tick((v) => v + 1), 120);
    return () => clearInterval(id);
  }, []);
  const over = game.over;
  useEffect(() => {
    if (!over) return setEnded(false);
    const id = setTimeout(() => setEnded(true), arcadeOn() ? 0 : LAST_LOOK); // (new look: AfterShow waits, and a tap skips)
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
          <AfterShow ms={5200}>
          <End
            foe={foe}
            row={row}
            game={game}
            onAgain={onAgain}
            onNext={onNext}
            onTeams={onTeams}
          />
          </AfterShow>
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
  const says = met && sim.n * STEP < MET_SECS && !sim.score[0] && !sim.score[1] ? met : null;
  if (!back && !two && !says) return null;
  return (
    <div className="pointer-events-none absolute left-[max(0.75rem,var(--side-l,0px))] top-[66px] z-20 flex flex-col items-start gap-1.5">
      {two && <Note>WIN BY TWO</Note>}
      {says && (
        <p className="max-w-[250px] rounded-2xl rounded-tl-sm border border-border bg-background/90 px-3.5 py-2 text-[15px] font-semibold leading-snug">
          <span className="block text-[13px] font-bold text-foreground/70">{says.who}</span>
          {says.t}
        </p>
      )}
      {/* (His own is said at the arc: practice.tsx.) */}
      {back && sim.offTeam !== 0 && <Note>THEY HAVE TO TAKE IT BACK</Note>}
    </div>
  );
}

/** So long into the game one of theirs has his say about last time (seconds). */
const MET_SECS = 5;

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
      aria-label={won ? "You won" : "You lost"}
      className="absolute inset-0 z-[70] flex flex-col items-center justify-between p-3 pb-[max(0.75rem,calc(var(--safe-bottom,0px)+0.25rem))] pt-[58px]"
      style={{ touchAction: "none" }}
    >
      <div className="rounded-2xl border border-border bg-background/85 px-6 py-3 text-center">
        <p className="flex items-baseline justify-center gap-5 font-display text-5xl leading-none">
          <span className={won ? "text-success" : ""}>{won ? "You won" : "You lost"}</span>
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
        {arcadeOn() && won && pieceWon(foe, wins) && <p className="mt-1 text-[15px] font-bold">{pieceWon(foe, wins)!.name}: in your closet.</p>}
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
          {foe === GYM && won ? "Next five" : "Play again"}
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
