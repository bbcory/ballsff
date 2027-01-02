/** Career — one career, open: Home, Player, Phone, Season, Legacy, and everything that slides over them. */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { loadCareer } from "@/lib/career/store";
import { movedSince } from "@/lib/career/door";
import { longAgo, noteSeen, STALE_GAME } from "@/lib/back-after";
import { AWAY, previously, recordFor } from "@/lib/career/previously";
import { takeVisit } from "@/components/use-one-popup";
import { Previously } from "./previously";
import { decideFor } from "@/lib/career/decide";
import { holdsThePage, offPage } from "@/lib/career/off-page";
import { mainStory, type MainStory } from "@/lib/career/main-story";
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { CalendarDays, ChevronRight, House, MessageCircle, Settings2, Trophy, UserRound } from "lucide-react";
import type { CareerSport, Fact, GameAsk, GameResult, Stage, Todo } from "@/lib/career/contract";
import { act, askFor, badgeBudget, beforeGame, badgesFree, finishGame, opensAtOnce, ovrOf, reply, simGame, tableOf, type Out } from "@/lib/career/core";
import { dropNight, heldScore, keptNight, nightOf } from "@/lib/career/nba/engine/night";
import { heldScore as nflHeld, keptNight as nflKept, nightOf as nflNightOf } from "@/lib/career/nfl/engine/night";
import { loadCost } from "@/lib/career/math";
import { goalWords } from "@/lib/career/goals";
import { towardLine, type Practice } from "@/lib/career/practice";
import { offersNew } from "@/lib/career/prospect";
import { sortNight, worthAsking } from "@/lib/career/week";
import { castOf } from "@/lib/career/story/engine";
import type { Played } from "@/lib/career/story/types";
import { answered, offered } from "@/lib/career/tale/waiting";
import { CAMP } from "@/lib/career/tale/gap";
import { feelings, isTale, readsOn } from "@/lib/career/tale/engine";
import { followers } from "@/lib/career/stats";
import { toast } from "sonner";
import { CareerIntro } from "./intro";
import { AdminGift } from "./admin-link";
import { Dock, Page } from "@/components/rebuild/app/frame";
import { Sheet } from "@/components/rebuild/app/sheet";
import { Pills } from "@/components/rebuild/app/stage";
import { RebuildBar } from "@/components/rebuild/app/bar";
import { haptic } from "@/lib/haptics";
import { townOn, type CityAsk, type CitySpot } from "@/lib/park/town";
import { freePainter } from "./tale/people";
import { AfterGame } from "./after";
import { teamVars } from "./bits";
import { ContractTalks } from "./contract-talks";
import { TalksScreen } from "./talks-screen";
import { TALKS as CONTRACT_TALKS } from "@/lib/career/talks";
import { DraftNight } from "./draft-night";
import { Farewell } from "./farewell";
import { SeasonPage } from "./season-page";
import { recapOf, shutRecap } from "@/lib/career/recap";
import { ArcadePlace, useArcade } from "./arcade-place";
import { Figure, FiguresOff, FiguresStill } from "./figure";
import { HisFigure } from "./his-figure";
import { GameShell } from "./game-shell";
import { ArcadeHome } from "./home";
import { headerRoom } from "./home-colors";
import "@/components/rebuild/app/poster.css";
import "./menus.css";
import { gameBack, gameStart } from "@/components/rebuild/start";
import { careerStart } from "@/components/rebuild/start/info";
import { soloStart } from "@/components/rebuild/start/plain";
import { RideAndSeat, SeatAhead } from "./seat";
import { rideFor, type RideMessage } from "@/lib/career/tale/ride";
import { waitingName } from "@/lib/career/waiting-name";
import { keepSeen, rideNow, rideSeen, rideStanding } from "@/lib/career/tale/ride-now";
import { LegacyCard } from "./legacy-card";
import { LegacyTab } from "./legacy-tab";
import { PhoneTab } from "./phone-tab";
import { PlayerTab } from "./player-tab";
import { SeasonTab } from "./season-tab";
import { takeFirst } from "./tale/start-step";
import { TALKS } from "./tale/old-talk";
import { OldTalk } from "./tale/old-talk-view";
import { TaleView } from "./tale/tale-view";
import { loadDrillScreen, loadGameScreen, type DrillScreenProps, type GameScreenProps } from "./slots";
import { Face, StoryView } from "./story-view";
import { fromTown, useCareer } from "./use-career";
import { forget } from "@/lib/career/tale/in-town";
import { arriveWords } from "@/lib/career/arrive-words";
import { Arrival } from "./arrival";
import { useFirsts } from "./use-firsts";

/** A game being played by hand: if the app goes away in the middle of it, he is told what happened when he comes back. */
const PLAYING = "bb-career-playing";
const playing = (v?: string | null) => {
  try {
    if (v === undefined) return localStorage.getItem(PLAYING);
    if (v === null) localStorage.removeItem(PLAYING);
    else localStorage.setItem(PLAYING, v);
  } catch {
    /* no storage: nothing to tell him */
  }
  return null;
};

export type CareerView = "home" | "player" | "phone" | "season" | "legacy";
const TABS = [
  ["home", "Home", House],
  ["player", "Player", UserRound],
  ["phone", "Phone", MessageCircle],
  ["season", "Season", CalendarDays],
  ["legacy", "Legacy", Trophy],
] as const;
export const isView = (v: unknown): v is CareerView => TABS.some(([k]) => k === v);

/** The painter's finished wall is the last thing: whatever else is still waiting after the last game comes before it. */
const WALL = /^(nfl\.lastpanel\.a|nba\.lastsquare\.ladder)$/;

/** The City, walked, opened from his career (components/park/town-screen.tsx). Nothing of it is fetched before he opens it. */
const TownScreen = lazy(() => import("@/components/park/town-screen").then((m) => ({ default: m.TownScreen })));
/** The next thing as the City shows it: where it is and what the button there says. A game or a practice on its floor, everything else at his place. */
const cityNext = (t: Todo | undefined, sport: CareerSport): CityAsk["next"] => {
  if (!t) return null;
  const floor = sport === "nfl" ? "lot" : "gym";
  if (t.kind === "game") return { at: floor, title: t.title, go: "Play the game" };
  if (t.kind === "drill" || t.kind === "combine") return { at: floor, title: t.title, go: "Start practice" };
  return { at: "home", title: t.title, go: t.kind === "advance" || t.kind === "draft" ? "Go on" : "Decide" };
};

export function CareerApp({ sport, slot, view, go, onExit }: { sport: CareerSport; slot: number; view: CareerView; go: (v: CareerView) => void; onExit: () => void }) {
  const arcade = useArcade();
  const { state, open, again } = useCareer(sport, slot);
  useFirsts(open?.save);
  /** When he was last here, and what was waiting then: taken once, before this visit writes anything. */
  const [was, setWas] = useState<number | null>(null);
  useEffect(() => {
    if (!open || was !== null) return;
    setWas(open.save.updated);
    noteSeen(`${sport}:${slot}`, open.save.story.queue.map((q) => q.id));
  }, [open, was, sport, slot]);
  const [todo, setTodo] = useState<Todo | null>(null);
  /** The "Previously" card has been tapped away. */
  const [caughtUp, setCaughtUp] = useState(false);
  const [after, setAfter] = useState<{ ask: GameAsk; result: GameResult; out: Out; fans?: number } | null>(null);
  const [ride, setRide] = useState<{ ask: GameAsk; message: RideMessage | undefined; open: () => void } | null>(null);
  const [game, setGame] = useState<{ ask: GameAsk; todo: string; Screen: ComponentType<GameScreenProps>; resume?: boolean } | null>(null);
  const [drill, setDrill] = useState<{ todo: Todo; Screen: ComponentType<DrillScreenProps> } | null>(null);
  // (A game or a drill needs the phone's graphics now: the story's painter gives its own back.)
  useEffect(() => {
    if (game || drill) freePainter();
  }, [game, drill]);
  const [draft, setDraft] = useState(false);
  const [reading, setReading] = useState(false);
  /** Whom he told "later" since this was opened. */
  const [later, setLater] = useState<string[]>([]);
  const [did, setDid] = useState<Practice | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  /** The week the notes on screen are from: by the time they are read the world is a week on. */
  const [notesWhen, setNotesWhen] = useState("");
  /** Notes that wait until the scene in front of them has been read ("You open the season behind ..." came over the signing table). */
  const [held, setHeld] = useState<{ notes: string[]; when: string } | null>(null);
  /** What a pick's card would have said, as the first line of the talk that pick brought. */
  const [lead, setLead] = useState<{ id: string; t: string } | null>(null);
  /** Picked so far on a page where several are picked at once. */
  const [several, setSeveral] = useState<string[]>([]);
  const [menu, setMenu] = useState(false);
  /** The page of the player to open at once, when his home page sent somebody there. */
  const [first, setFirst] = useState<"badges" | "skills" | null>(null);
  useEffect(() => {
    if (view !== "player") setFirst(null);
  }, [view]);
  const [busy, setBusy] = useState(false);
  /** False once he has left (Back, a swipe): a step still running must not touch the screen. */
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => void (onScreen.current = false);
  }, []);
  const [bye, setBye] = useState<{ vote: Fact; colors: { c: string; c2: string; word: string } } | null>(null);
  const [can, setCan] = useState({ game: false, drill: false });
  useEffect(() => {
    void Promise.all([loadGameScreen(sport), loadDrillScreen(sport)]).then(([g, d]) => setCan({ game: !!g, drill: !!d }), () => undefined);
  }, [sport]);
  useEffect(() => void window.scrollTo({ top: 0 }), [view]);
  /** Made with "Play your first game": what his coach has to say about it, and then the floor. */
  const [straight, setStraight] = useState<"talk" | "play" | null>(null);
  useEffect(() => {
    if (open && takeFirst(open.save.seed)) setStraight("talk");
  }, [open]);
  /** A new career's first moment (arrival.tsx), once: before any game, and marked as had the moment it is begun (skipped or not). */
  const [arriving, setArriving] = useState(false);
  useEffect(() => {
    if (!open?.save.arrive) return;
    const { arrive: _, ...rest } = open.save;
    open.set(rest);
    // (A small-town career keeps its own first scene: its town is a long ride from Banner Bay.)
    if (!arcade || !townOn(true) || rest.player.origin === "smalltown" || open.kit.world.now(rest.world, rest.player).stage !== "hs") return;
    setStraight(null);
    setReading(false);
    setArriving(true);
  }, [open, arcade]);
  const goPlay = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (straight && !reading) goPlay.current();
  }, [straight, reading]);
  // The app closed (or the page was loaded again) in the middle of a game: nothing of that game was kept, and he is told so once.
  /** The game's todo, for the way back into it. */
  const [cut, setCut] = useState<string | null>(() => {
    const was = playing(), mine = `${sport}:${slot}:`;
    return was?.startsWith(mine) ? was.slice(mine.length) : null;
  });
  useEffect(() => {
    if (cut) playing(null);
  }, [cut]);

  // One short line goes by on its own. Anything longer waits to be read.
  const tellNotes = (ns: string[], when: string) => {
    // (On the way back to the City a passing line would be covered by it at once: it is a card then too.)
    if (ns.length === 1 && ns[0]!.length < 90 && !owed.current) toast(ns[0]);
    else if (ns.length) (setNotes(ns), setNotesWhen(when));
  };
  // What a step said waits until the scene it brought has been read, or until he goes on without reading it. (Up here with the others: every
  // render has to run the same hooks, also the ones before the career has loaded.)
  const unread = useRef(false);
  // ── the City (the career lives there; the menus stay as they are) ──
  const [city, setCity] = useState(false);
  /** What he started out in the City: where he stood, and whether it has come on screen yet. When it is over (done or backed out of) he is put back there. */
  const owed = useRef<{ spot: CitySpot | null; seen: boolean } | null>(null);
  const [cityBack, setCityBack] = useState<CitySpot | null>(null);
  /** He started the thing from the City: the way back is offered (never taken by itself: it is a load). */
  const [fromCity, setFromCity] = useState(false);
  /** After the last game everything still waiting comes, three at a time: how many of these three have been read. */
  const run = useRef(0);
  useEffect(() => void (reading || (run.current = 0)), [reading]);
  useEffect(() => {
    if (!held || reading || unread.current) return;
    tellNotes(held.notes, held.when);
    setHeld(null);
  });

  /** Something he started out in the City is on the screen. */
  // (A card that says how it went is part of it: he is taken back only once he has tapped it away.)
  const card = !!(owed.current && did);
  const away = !!(todo || drill || game || ride || after || draft || busy || bye || card || notes.length || (reading && open?.save.story.queue.length));
  useEffect(() => {
    const o = owed.current;
    if (!o) return;
    // (What was said holds him only if it is about to be shown. Behind a scene he has not opened it waits, as it always did, and he is taken
    // back: otherwise nothing is on the screen and the City never opens. Read here, after the render that worked `unread` out.)
    if (away || (held && (reading || !unread.current))) o.seen = true;
    else if (o.seen) (owed.current = null), setCityBack(o.spot), setCity(true);
  }, [away, held, reading]);
  if (!open)
    return (
      <div className="rebuild gmd rx-hub">
        <RebuildBar title="Career" onBack={onExit} />
        <main className="rx-main justify-center text-center">
          {state === "loading" ? (
            <div className="cr-wait" aria-label="Loading" />
          ) : (
            <>
              <p className="text-[15px] text-muted-foreground">{state === "missing" ? "There's no career in this spot." : state === "failed" ? "The league didn't load. Your career is safe on this phone." : "This sport isn't ready yet."}</p>
              {state === "failed" && (
                <button type="button" onClick={again} className="rx-cta mx-auto mt-5 !w-auto !px-8">
                  Try again
                </button>
              )}
            </>
          )}
        </main>
      </div>
    );
  const { kit, save, set } = open;
  const p = save.player;
  const now = kit.world.now(save.world, p);
  // (New offers rule: a stretch's offers as one count, then who pulled out, then his stars.)
  const night_: ReturnType<typeof sortNight> = offersNew() ? sortNight(notes) : { rest: notes };
  const team = now.team;
  // (Contract talks: new look, behind their switch.)
  const talks = CONTRACT_TALKS.on && arcade && todo?.kind === "contract" ? (kit.world.talks?.(save.world, p) ?? null) : null;
  const colors = { c: team?.c ?? "#2a2724", c2: team?.c2 ?? "#d9b45b", word: team?.ab ?? p.last };
  // (Off: what the new story still wants to ask waits until it is on again.)
  const known = save.storyMode === "off" ? save.story.queue.filter((q) => !isTale(q)) : save.story.queue;
  /** The longest a card's words may be to open a talk as its first line. */
  const LEAD_MAX = 230;
  /** Shown before and put off: it waits behind everything new. */
  const putOff = (q: Played, s = save) => isTale(q) && !!q.tale.brief && !!s.tale?.open.includes(q.id) && (q.at < s.story.step || later.includes(q.id));
  const over = !!arcade && now.stage === "retired";
  // (One a day: after he reads one, the others that waited stay back until the career moves on. Not once he has retired.)
  const today = over ? known : known.filter((q) => offered(save, q));
  const inTurn = [...today.filter((q) => !putOff(q)), ...today.filter((q) => putOff(q))];
  const waiting = over ? [...inTurn.filter((q) => !WALL.test(q.id)), ...inTurn.filter((q) => WALL.test(q.id))] : inTurn;
  const front = waiting[0] && readsOn(waiting[0], save);
  const led = !!front && lead?.id === `${front.id}${front.at}`;
  const scene = !front || !led ? front : isTale(front) ? { ...front, beats: [{ who: "narrator" as const, name: "", t: lead!.t, id: "narrator" }, ...front.beats] } : { ...front, beats: [{ who: "narrator" as const, name: "", t: lead!.t }, ...front.beats] };
  // What a step said waits until the scene it brought has been read, or until he goes on without reading it.
  unread.current = waiting.some((q) => !putOff(q));
  const next = now.todos[0];
  // The week's off-field answer (new look): what he picked last time comes first. Kept on the phone, not in the career.
  const weekKey = `bb-career-week:${save.sport}:${save.slot}:${save.seed}`;
  const weekly = (t: Todo) => !!arcade && t.kind === "choice" && !t.many && /choice/.test(t.id);
  const usual = (t: Todo): string | null => {
    if (!weekly(t)) return null;
    try {
      const id = localStorage.getItem(weekKey);
      return t.options?.some((o) => o.id === id && !o.locked) ? id : null;
    } catch {
      return null;
    }
  };
  const lastFirst = (t: Todo) => {
    const id = usual(t), all = t.options ?? [];
    return id ? [...all.filter((o) => o.id === id), ...all.filter((o) => o.id !== id)] : all;
  };
  const remember = (t: Todo, id: string) => {
    if (!weekly(t)) return;
    try {
      localStorage.setItem(weekKey, id);
    } catch {
      /* private mode: nothing is remembered */
    }
  };
  // The season that just ended, on its page: before anything else is looked at, never over a game or another page.
  const recap = arcade && view === "home" && !game && !drill && !todo && !bye && !reading && !busy ? recapOf(kit, save) : null;
  // A week or more away: one card says where he stands, and it is this visit's one pop-up.
  const due = arcade && !caughtUp && was !== null && longAgo(was, AWAY) && now.stage !== "retired" && view === "home" && !game && !drill && !todo && !after && !bye && !reading && !busy && !cut && !recap && takeVisit("previously");
  const catchUp = due
    ? previously({
        sport,
        stage: now.stage,
        when: now.when,
        team: now.team?.name ?? null,
        record: recordFor(kit.world.history(save.world), now, save.world),
        last: save.story.last,
        from: front && front.name && /^(scene|text|call)$/.test(front.kind) ? front.name : undefined,
        next: now.todos[0],
      })
    : null;
  const nextGame = now.todos.find((t) => t.kind === "game");
  /** The City, from any button or result of his career. */
  const openCity = () => (haptic("light"), (owed.current = null), setCityBack(null), setCity(true));
  // (The City can write this save itself: "Keep it" in the barber's chair. Then it is read again first, or the next thing he did was refused and lost.)
  const movedInTown = async () => {
    if (!(await movedSince(save, () => loadCareer(sport, slot)))) return false;
    again();
    return true;
  };
  /** What he answered out in the City comes home with him. */
  const heard = () => {
    const got = fromTown(kit, save);
    if (got.done.length) void (got.save === save ? Promise.resolve(true) : set(got.save)).then((ok) => ok && forget(got.done));
  };
  /** The game that is next: he picks how to play it, it is the big button on his home page, or a new player goes straight to it. */
  const soon = !arcade || !can.game || ride || game || drill || after ? null : todo ? (todo.kind === "game" ? todo : null) : straight ? (now.todos.find((x) => x.kind === "game") ?? null) : view === "home" && next?.kind === "game" ? next : null;
  /** Badge points he has and hasn't placed (none where the sport has no badges yet). */
  const freeBadges = arcade ? badgesFree(kit, save) : kit.engine.badges.length ? Math.max(0, badgeBudget(kit, save) - loadCost(p.loadouts[p.loadout] ?? [], p, kit.engine.badges)) : 0;

  /** `picked`: he chose something on a page (a school to visit, his top three). */
  const settle = (out: Out, picked = false) => {
    set(out.save);
    setTodo(null);
    // His last team's colors: by now he has no team.
    const vote = out.facts.find((f) => f.k === "hof");
    if (vote) return (owed.current = null), setBye({ vote, colors });
    setSeveral([]);
    // A scene that must be read now comes first: what the step said waits behind it.
    const was = new Set(save.story.queue.map((q) => `${q.id}${q.at}`));
    const fresh = out.save.storyMode === "off" ? undefined : out.save.story.queue.find((q) => !was.has(`${q.id}${q.at}`));
    if (!fresh) return tellNotes(out.notes, now.when);
    // Draft night and the way into camp open by themselves: the news of them waits until they have been read.
    if (arcade && out.save.player.sight && out.save.story.queue.some((q) => !was.has(`${q.id}${q.at}`) && opensAtOnce(q.id))) setReading(true);
    // Arcade, after a pick: the talk it brought opens at once, and what the card would have said is its first line (job 46).
    if (arcade && picked) {
      setReading(true);
      const said = out.notes.filter((n) => !/^Visited /.test(n)).join(" ");
      // (Only for a talk of the old kind, which is about the pick: a visit, the signing. The new story's moments have a place and people of their own, and a school's promise over the friend in his gym read as his.)
      if (said.length <= LEAD_MAX && !isTale(fresh)) return setLead(said ? { id: `${fresh.id}${fresh.at}`, t: said } : null);
    }
    if (out.notes.length) setHeld({ notes: out.notes, when: now.when });
  };
  /** Several picked on one page: each is done as if picked alone, one after another, and what they said comes together. */
  const doSeveral = (t: Todo, ids: string[]) =>
    work(() => {
      let s = save, out: Out | null = null;
      const notes: string[] = [], facts: Out["facts"] = [];
      for (const option of ids) {
        if (!kit.world.now(s.world, s.player).todos.find((x) => x.id === t.id)?.options?.some((o) => o.id === option && !o.locked)) break;
        out = act(kit, s, t.id, { option }, { show: !!arcade });
        s = out.save;
        notes.push(...out.notes);
        facts.push(...out.facts);
      }
      if (out) settle({ ...out, notes, facts }, true);
    });
  /** Some steps play out a whole league's week or summer. The waiting sign gets on screen before the work starts; it only fades in if the work is slow. */
  const work = (f: () => void) => {
    if (busy) return;
    setBusy(true);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        try {
          f();
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
        } finally {
          setBusy(false);
        }
      }),
    );
  };
  /** Basketball's arcade game: the coach's minutes follow how he plays (lib/career/nba/world/minutes.ts). */
  const earn = { earn: sport === "nba" && !!arcade };
  /** A practice, played or skipped: what it brought stands on his home page until he does the next thing. */
  const practised = (t: Todo, score: number, skipped = false) => {
    if (!arcade || t.kind !== "drill") return doTodo(t, { score });
    work(() => {
      const out = act(kit, save, t.id, { score }, { show: true, skipped });
      // (Football's own line says the score and the point again: the card has both.)
      settle({ ...out, notes: out.notes.filter((n) => !/^[^.]+: \d+\. /.test(n)) });
      setDid(out.practice ?? null);
    });
  };
  const doTodo = (t: Todo, input?: { option?: string; score?: number }, then?: () => void) => {
    const here = () => act(kit, save, t.id, input, { show: !!arcade });
    // Draft night is written down as owed to him until he has seen it through: closing the app doesn't skip his name.
    const owing = (out: Out): Out => (t.kind === "draft" ? { ...out, save: { ...out.save, nightDue: true } } : out);
    const picked = !!input?.option && (t.kind === "choice" || t.kind === "decision");
    if (!holdsThePage(sport, t.id, kit.world.now(save.world, save.player).stage, input?.option)) return work(() => (settle(owing(here()), picked), then?.()));
    // Football's draft and its long skips take seconds: off the page, so the waiting sign moves and nothing freezes.
    if (busy) return;
    setBusy(true);
    void offPage<Out>({ kind: "act", sport, save, todo: t.id, input, show: !!arcade }, here)
      .then((out) => {
        // (If he only left the screen and nothing else changed, the finished step is still kept: the door decides.)
        if (!onScreen.current) return void set(owing(out).save);
        settle(owing(out), picked);
        then?.();
      })
      .catch((e: unknown) => void toast.error(e instanceof Error ? e.message : "That didn't work. Try again."))
      .finally(() => setBusy(false));
  };
  /** Starring a teammate or letting one go (components/career/guys.tsx). */
  const guyAct = (todo: "guy:star" | "guy:drop", option: string) => work(() => settle(act(kit, save, todo, { option }, { show: !!arcade })));
  const start = (t: Todo) => {
    haptic("light");
    setDid(null);
    if (held) (tellNotes(held.notes, held.when), setHeld(null));
    // (What his coach has to say before the first game is about that game: it is heard before it, not after.)
    // The new story's word before a game: on screen first, and the game right behind it.
    const told = t.kind === "game" ? beforeGame(kit, save, t.id) : save;
    if (told !== save) set(told);
    // Draft night and camp still unread: they are heard now, before anything of the season is played.
    if (arcade && now.stage === "pro" && waiting.some((q) => CAMP.test(q.id))) setReading(true);
    if (told.story.queue.length > save.story.queue.length) setReading(true);
    if (arcade && t.kind === "game" && scene && now.stage === "hs" && !save.facts.some((f) => /^game\.(win|loss)$/.test(f.k))) setReading(true);
    if (t.kind === "advance") return doTodo(t);
    if (t.kind === "draft") return doTodo(t, undefined, () => setDraft(true));
    setTodo(arcade ? worthAsking(t, now.stage, p.wear) : t);
  };
  /** Straight onto the floor: what to do is said there, and it begins by itself (arcade: one press from his home page to the practice). */
  const practise = async (t: Todo) => {
    haptic("light");
    const Screen = await loadDrillScreen(sport);
    // (Football's drills are played upright: nothing turns for them.)
    if (Screen) gameStart(soloStart(sport, { ab: colors.word, plain: true, c: colors.c, c2: colors.c2, name: p.last, line: `#${p.num}` }, t.title, { upright: sport === "nfl", tips: [] }), () => (setDrill({ todo: t, Screen }), setTodo(null)));
  };
  const drills = (t: Todo) => arcade && can.drill && (t.kind === "drill" || t.kind === "combine");
  const play = async (t: Todo, mode: "full" | "moments" | "sim") => {
    haptic("medium");
    if (mode === "sim") {
      // (A game he left in the middle is finished from where it stands.)
      const left = heldFor(askFor(kit, save, t.id, "sim", earn));
      const held = !left ? null : sport === "nfl" ? await import("@/lib/career/nfl/engine/open") : await import("./nba/engine/finish");
      return work(() => {
        const done = held?.finishNight(askFor(kit, save, t.id, "sim", earn));
        if (done) {
          const out = finishGame(kit, save, t.id, done.ask, done.result, { show: !!arcade });
          if (sport === "nba") dropNight(nightOf(done.ask));
          set(out.save);
          setTodo(null);
          setAfter({ ask: done.ask, result: done.result, out, fans: save.story.followers });
          return;
        }
        const out = simGame(kit, save, t.id, { ...earn, show: !!arcade });
        set(out.save);
        setTodo(null);
        setAfter({ ask: out.ask, result: out.result, out, fans: save.story.followers });
      });
    }
    const Screen = await loadGameScreen(sport);
    if (!Screen) return;
    setTodo(null);
    const next = { ask: askFor(kit, save, t.id, mode, earn), todo: t.id, Screen };
    const open = () => gameStart(careerStart(next.ask), () => (playing(`${sport}:${slot}:${t.id}`), setRide(null), setGame(next)));
    // (Arcade: the ride there and his seat first.)
    if (arcade) {
      // (One message on the way, never the same one twice in a season; what an answer moves is handed out by the screen and not yet counted.)
      const career = `${sport}:${slot}:${save.created}:${now.season}`, standing = rideStanding(sport, { ...save.story.rel, ...(kit.tale && save.tale ? feelings(kit.tale, save.tale) : {}) }, save.tale?.people),
        message = rideFor(rideNow(sport, now.stage, save.facts, next.ask.role.starter, rideSeen(career), standing));
      if (message) keepSeen(career, message.id);
      setRide({ ask: next.ask, message, open });
    }
    else open();
  };
  goPlay.current = () => {
    if (straight === "talk" && scene) return void (setReading(true), setStraight("play"));
    setStraight(null);
    const t = now.todos.find((x) => x.kind === "game");
    // The short way to play: he has the ball a lot in it, and it's over in a few minutes. Every other game asks him how he wants it.
    if (t) void play(t, "moments");
  };
  // Skip: past the story with one tap. This one closes (it answers nothing: whoever asked just doesn't hear back, and the new story's people wait for
  // their answer), and what else waits goes on waiting on his home page: it doesn't open one after another.
  const skipOne = (pick?: string) => {
    readOne(pick);
    setReading(false);
  };
  const readOne = (pick?: string) => {
    if (!scene) return;
    const r = reply(kit, save, scene.id, pick), s = isTale(scene) ? answered(r) : r;
    set(s);
    // Goes on to whoever is next, but never back to somebody he just put off.
    const waits = isTale(scene) && !!s.tale?.open.includes(scene.id);
    if (waits) setLater((was) => [...was, scene.id]);
    if (!waiting.some((q) => (q.id !== scene.id || q.at !== scene.at) && !putOff(q) && (over || offered(s, q)))) setReading(false);
    else if (over && ++run.current >= 3) (setReading(false), go("home"));
  };
  const night = draft || save.nightDue ? kit.world.draftNight(save.world) : null;
  // A game the app closed on, and was kept: one press from here to the down or possession he left, with nothing before it a second time.
  const kept = !cut ? null : sport === "nfl" ? nflKept() : keptNight();
  const back = arcade && cut && kept && now.todos.some((t) => t.id === cut && t.kind === "game") && kept.of === (sport === "nfl" ? nflNightOf : nightOf)(askFor(kit, save, cut, kept.ask.mode ?? "full", earn)) ? kept : null;
  const goBack = async (todo: string, ask: GameAsk) => {
    haptic("medium");
    const Screen = await loadGameScreen(sport);
    if (!Screen) return;
    setCut(null);
    setReading(false);
    setStraight(null);
    setTodo(null);
    setRide(null);
    gameStart(careerStart(ask), () => (playing(`${sport}:${slot}:${todo}`), setGame({ ask, todo, Screen, resume: true })));
  };

  return (
    <div className="rebuild gmd rx-hub cr" data-arcade={arcade} data-long={arcade && p.first.length + p.last.length > 16 ? "1" : undefined} data-view={view} style={teamVars(team)}>
      {/* (Pages open on the body, so the team colour has to be there for them.) */}
      {arcade && <style>{`body { --hm-room: ${headerRoom(colors.c, colors.c2).room}; }`}</style>}
      <header className="rx-head" data-down={view === "home" ? undefined : "1"}>
        <div>
          <Link to="/rebuild" search={{ at: "career" }} aria-label="All careers" className="rx-round">
            <House className="h-[1.15rem] w-[1.15rem]" aria-hidden />
          </Link>
          <span className="min-w-0 flex-1 text-center leading-none">
            <span className="block truncate font-display text-[1.3rem] leading-none">
              {p.first} {p.last}
            </span>
            {/* (Room under the line for its tails: cut to its own height it lost the bottom of every g and p.) */}
            <span className="mt-0.5 block truncate text-[12px] leading-snug text-muted-foreground">
              {now.stage === "retired" ? "Retired" : `${team?.name ?? "Between teams"}, ${now.when}`}
            </span>
          </span>
          <button type="button" onClick={() => setMenu(true)} aria-label="Career settings" className="rx-round">
            <Settings2 className="h-[1.15rem] w-[1.15rem]" aria-hidden />
          </button>
        </div>
      </header>

      {/* (Battery: under the City and any other full screen he stands still and is not drawn. Taking him down over the City made coming home a second slower and freed nothing one could measure.) */}
      <FiguresOff.Provider value={!!game || !!drill || todo?.kind === "drill" || todo?.kind === "combine"}>
      <FiguresStill.Provider value={!!arcade && (city || !!todo || !!after || !!night || !!recap || !!bye || !!ride || reading || arriving)}>
      <main key={view} className="rx-main">
        {view === "home" && arcade && (
          <ArcadeHome
            away={!!after}
            kit={kit}
            save={save}
            colors={colors}
            todos={now.todos}
            scene={scene ? { who: waitingName(scene), face: scene.kind === "feed" ? "?" : scene.name || "?", n: 0 } : null}
            goOn={over && !!scene && !reading}
            badges={freeBadges}
            points={p.points}
            did={did && <Practised did={did} />}
            more={
              <>
                {(save.world as { short?: true }).short && <Story at={mainStory(save, kit.world.history(save.world), now.stage)} of={`bb-main-story:${save.sport}:${save.slot}:${save.seed}`} />}
                <LegacyCard kit={kit} save={save} onOpen={() => go("legacy")} />
              </>
            }
            city={townOn(true) ? { back: fromCity, open: openCity } : null}
            onNext={(t) => ((owed.current = null), setFromCity(false), drills(t) ? void practise(t) : start(t))}
            onAlso={start}
            onSkip={next && drills(next) ? (t) => practised(t, 60, true) : null}
            onRead={() => (haptic("light"), setReading(true))}
            onBadges={() => (setFirst("badges"), go("player"))}
            onSkills={() => (setFirst("skills"), go("player"))}
            onLegacy={() => go("legacy")}
          />
        )}
        {view === "home" && !arcade && (
          <>
            <h1 className="sr-only">Home</h1>
            <div className="cr-stall">
              <span className="cr-stall-num" aria-hidden>
                {p.num}
              </span>
              <HisFigure kit={kit} save={save} colors={colors} className="cr-stall-fig" />
              <span className="cr-stall-ovr">
                <b>{ovrOf(kit, p)}</b>
                overall
              </span>
              <span className="cr-stall-fans">
                <b>{followers(save.story.followers)}</b>
                followers
              </span>
            </div>
            {scene && (
              <button type="button" onClick={() => (haptic("light"), setReading(true))} className="cr-ping">
                <Face name={scene.kind === "feed" ? "?" : scene.name || "?"} size={38} />
                <span className="min-w-0 flex-1">
                  <b>{scene.kind === "feed" ? "People are talking about you" : scene.kind === "headline" ? scene.title : scene.kind === "group" ? (scene.title ?? "Team chat") : (scene.from === "hsCoach" || scene.from === "coach") && !scene.name.startsWith("Coach ") ? `Coach ${scene.name}` : scene.name}</b>
                  <span>{isTale(scene) && scene.tale.brief && scene.choices ? "Still waiting for your answer" : scene.kind === "scene" ? "Wants to see you" : scene.kind === "press" || scene.kind === "interview" ? "Has a question" : scene.kind === "call" ? "Calling" : scene.kind === "show" ? "Is talking about you" : scene.beats[0]?.t}</span>
                </span>
              </button>
            )}
            {freeBadges > 0 && (
              <button type="button" onClick={() => go("player")} className="cr-ping">
                <i className="cr-gem" data-tier={3} aria-hidden />
                <span className="min-w-0 flex-1">
                  <b>{freeBadges === 1 ? "1 badge point to use" : `${freeBadges} badge points to use`}</b>
                  <span>Pick badges under Player</span>
                </span>
              </button>
            )}
            {did && <Practised did={did} />}
            {next ? (
              <section className="cr-next">
                <h2>{next.title}</h2>
                {next.note && <p>{next.note}</p>}
                <button type="button" data-next onClick={() => (drills(next) ? void practise(next) : start(next))} className="rx-cta">
                  {next.kind === "game" ? "Get ready" : next.kind === "drill" || next.kind === "combine" ? "Start" : next.kind === "advance" ? "Go on" : next.kind === "draft" ? "Watch it" : "Decide"}
                </button>
                {drills(next) && (
                  <button type="button" onClick={() => practised(next, 60, true)} className="mt-1 h-11 w-full text-[15px] font-semibold text-muted-foreground">
                    Skip practice. It counts as an ordinary day.
                  </button>
                )}
                {now.todos.length > 1 && (
                  <div className="cr-also">
                    {now.todos.slice(1, 3).map((t) => (
                      <button key={t.id} type="button" onClick={() => start(t)}>
                        <span className="line-clamp-2 text-left leading-tight">{t.title}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
                      </button>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <section className="cr-next">
                <h2>That's a career</h2>
                <button type="button" onClick={() => go("legacy")} className="rx-cta">
                  See what it adds up to
                </button>
              </section>
            )}
          </>
        )}
        {view === "player" && <PlayerTab kit={kit} save={save} set={set} colors={colors} first={first} />}
        {view === "phone" && <PhoneTab save={{ ...save, story: { ...save.story, queue: waiting } }} onRead={() => setReading(true)} />}
        {view === "season" && <SeasonTab kit={kit} save={save} onDraft={kit.world.draftNight(save.world) ? () => setDraft(true) : undefined} onGuy={guyAct} />}
        {view === "legacy" && <LegacyTab kit={kit} save={save} colors={colors} onGuy={guyAct} />}
      </main>
      </FiguresStill.Provider>
      </FiguresOff.Provider>
      <Dock label="Career" value={view} items={TABS} onPick={go} />

      {arriving && <Arrival save={save} colors={colors} words={arriveWords(save.story.cast.parent)} first={next?.title ?? null} onDone={() => setArriving(false)} />}

      {city && (
        <Suspense fallback={null}>
          <TownScreen
            back="Back to your career"
            ask={{ sport, slot, colors: { c: colors.c, c2: colors.c2 }, next: cityNext(next, sport), game: next?.kind === "game" ? null : (now.todos.find((t) => t.kind === "game") ?? null), back: cityBack }}
            onBack={() => {
              setCity(false);
              setFromCity(false);
              void movedInTown().then((moved) => !moved && heard());
            }}
            onGo={(game, back) => {
              setCity(false);
              void movedInTown().then((moved) => {
              // (Read again: he is on his page with the same thing to do.)
              if (moved) return void (setCityBack(back ?? null), setCity(true));
              heard();
              const t = game ? now.todos.find((x) => x.kind === "game") : next;
              if (!t) return;
              setFromCity(true);
              owed.current = { spot: back ?? null, seen: false };
              setDid(null);
              if (drills(t)) void practise(t);
              else start(t);
              });
            }}
          />
        </Suspense>
      )}

      {todo?.kind === "game" && (
        <Page title={todo.title} onBack={() => setTodo(null)}>
          <Pregame stage={now.stage} ask={askFor(kit, save, todo.id, "sim", earn)} canPlay={can.game} onPlay={(m) => void play(todo, m)} />
        </Page>
      )}
      {todo && (todo.kind === "drill" || todo.kind === "combine") && (
        <Page
          title={todo.title}
          onBack={() => setTodo(null)}
          foot={
            <>
              <button
                type="button"
                disabled={!can.drill}
                onClick={() => void practise(todo)}
                className="rx-cta"
              >
                {can.drill ? "Start" : "Not ready to play yet"}
              </button>
              <button type="button" onClick={() => practised(todo, 60, true)} className="mt-1 h-11 w-full text-[15px] font-semibold text-muted-foreground">
                Skip practice. It counts as an ordinary day.
              </button>
            </>
          }
        >
          {todo.note && <p className="text-[17px] leading-snug">{todo.note}</p>}
          {arcade ? (
            <div className="cr-drill-fig" data-arcade="1">
              <ArcadePlace place={sport === "nfl" ? "field" : "gym"} c={colors.c} c2={colors.c2} />
              <Figure player={p} colors={colors} className="h-full" />
            </div>
          ) : (
            <Figure player={p} colors={colors} className="cr-drill-fig" />
          )}
        </Page>
      )}
      {todo?.kind === "contract" && talks && (
        <TalksScreen
          facts={talks.facts}
          rules={talks.rules}
          acts={talks.acts}
          onActs={(next) => set(act(kit, save, "p:talk", { option: JSON.stringify(next) }).save)}
          onSigned={() => doTodo({ ...todo, id: "p:talk-sign" })}
          onBack={() => setTodo(null)}
          me={p}
          agent={castOf(save.story, { people: kit.world.people(save.world) }).agent || null}
        />
      )}
      {todo?.kind === "contract" && !talks && <ContractTalks todo={todo} me={p} agent={castOf(save.story, { people: kit.world.people(save.world) }).agent || null} team={team} onPick={(option) => doTodo(todo, { option })} onBack={() => setTodo(null)} />}
      {todo && ["choice", "decision"].includes(todo.kind) && (
        <Page
          title={todo.title}
          onBack={() => setTodo(null)}
          foot={
            todo.many ? (
              <button type="button" data-several-go disabled={todo.kind === "decision" ? several.length < todo.many.n : !several.length} onClick={() => (haptic("medium"), doSeveral(todo, several))} className="rx-cta disabled:opacity-50">
                {(todo.kind === "decision" ? several.length < todo.many.n : !several.length) ? `${arcadeOn() ? "Pick" : "Tap"} ${todo.kind === "decision" ? "" : "up to "}${todo.many.n}` : todo.many.go}
              </button>
            ) : undefined
          }
        >
          {todo.note && <p className="mb-4 text-[16px] leading-snug text-muted-foreground">{todo.note}</p>}
          <div className={todo.squares ? "cr-nums" : "grid gap-3"}>
            {lastFirst(todo).map((o, at) => (
              <button
                key={o.id}
                type="button"
                disabled={!!o.locked}
                aria-pressed={todo.many && o.id !== todo.many.also ? several.includes(o.id) : undefined}
                onClick={() => {
                  haptic("medium");
                  // (Several on one page: a tap picks it or puts it back; the button under them does them all.)
                  if (!todo.many || o.id === todo.many.also) return remember(todo, o.id), doTodo(todo, { option: o.id });
                  setSeveral((was) => (was.includes(o.id) ? was.filter((x) => x !== o.id) : was.length < todo.many!.n ? [...was, o.id] : was));
                }}
                className="rx-choice disabled:opacity-50"
                style={{ ...(o.c ? ({ "--cr-o": o.c } as React.CSSProperties) : {}), ...(several.includes(o.id) ? { outline: "3px solid var(--primary)", outlineOffset: 2 } : {}) }}
                data-team={o.c ? "1" : undefined}
                aria-label={todo.squares && at ? o.label : undefined}
              >
                <span className="min-w-0 flex-1">
                  <b>{todo.squares && at ? o.id : o.label}</b>
                  {(o.locked ?? o.note) && <span>{o.locked ?? o.note}</span>}
                  {/* (The same four in the same places on every school, so two can be compared by eye.) */}
                  {o.tiles && (
                    <span className="cr-facts">
                      {o.tiles.map((x) => (
                        <span key={x.t} data-best={x.best ? "1" : undefined}>
                          <i>{x.t}</i>
                          <em>{x.v}</em>
                          {x.best && <u className="sr-only">Best of these</u>}
                        </span>
                      ))}
                    </span>
                  )}
                  {o.id === usual(todo) && <span>Same as last week</span>}
                </span>
                {todo.squares && at ? null : todo.many && o.id !== todo.many.also ? <b className="shrink-0 text-[18px] tabular-nums" aria-hidden>{several.includes(o.id) ? several.indexOf(o.id) + 1 : ""}</b> : <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />}
              </button>
            ))}
          </div>
          {/* (Arcade: whoever only wants to play gets past every stop.) */}
          {arcade && decideFor(todo).length > 0 && !(todo.id === "skip" && (todo.options?.length ?? 0) < 2 && offersNew()) && (
            <button type="button" onClick={() => (haptic("light"), todo.many ? doSeveral(todo, decideFor(todo)) : doTodo(todo, { option: decideFor(todo)[0]! }))} className="ar-decide">
              Decide for me
            </button>
          )}
        </Page>
      )}
      {/* (His seat before a game is got ready while he is still at home.) */}
      {soon && <SeatAhead key={soon.id} soon={!!todo || !!straight} ask={() => askFor(kit, save, soon.id, "sim", earn)} />}
      {ride && <RideAndSeat ask={ride.ask} message={ride.message} onDone={ride.open} />}
      {game && (
        <GameShell what="game" onLeave={() => (playing(null), setGame(null))}>
        <game.Screen
          ask={game.ask}
          resume={game.resume}
          onQuit={() => {
            // (New look: where he lands it says the game is still his.)
            if (arcade && heldFor(game.ask)) toast("Your game is kept. Go on any time.");
            playing(null);
            gameBack(() => setGame(null));
          }}
          onDone={(result) => {
            playing(null);
            const out = finishGame(kit, save, game.todo, game.ask, result, { show: !!arcade });
            set(out.save);
            gameBack(() => (setAfter({ ask: game.ask, result, out, fans: save.story.followers }), setGame(null)));
          }}
        />
        </GameShell>
      )}
      {drill && <GameShell what="drill" onLeave={() => setDrill(null)}><drill.Screen id={drill.todo.id} player={p} colors={colors} onQuit={() => gameBack(() => setDrill(null))} onDone={(score) => (gameBack(() => setDrill(null)), drill.todo.kind === "drill" && !arcade && toast(`Practice: ${score} of 100. It goes into your ratings${score >= 60 ? ", and coach saw it" : ""}.`), practised(drill.todo, score))} /></GameShell>}
      {after && <AfterGame kit={kit} sport={sport} ask={after.ask} result={after.result} out={after.out} fansWas={after.fans} attrName={tableOf(kit, p)?.attrName ?? {}} colors={colors} onDone={() => (setAfter(null), setReading(waiting.some((q) => !putOff(q))))} {...(fromCity || (arcade && townOn(true)) ? { onCity: () => { const spot = owed.current?.spot ?? null; setAfter(null); setReading(false); openCity(); setCityBack(spot); }, fromCity } : {})} {...(arcade && nextGame ? { onNextGame: () => (setAfter(null), start(nextGame)) } : {})} />}
      {cut && !game && arcade && was !== null && longAgo(was, STALE_GAME) && (
        <div className="rx-note fixed inset-x-3 top-[calc(4.5rem+var(--safe-top,0px))] z-40 flex items-center gap-2">
          <p className="min-w-0 flex-1">{back ? "A game is still waiting." : "A game was cut off a while ago."}</p>
          {back && <button type="button" onClick={() => void goBack(cut, back.ask)} className="min-h-11 px-2 font-bold">Go on</button>}
          <button type="button" onClick={() => setCut(null)} className="min-h-11 px-2 text-muted-foreground">Hide</button>
        </div>
      )}
      {cut && !game && !(arcade && was !== null && longAgo(was, STALE_GAME)) && (
        <div className="rx-sheet-back" role="dialog" aria-label={back ? "Your game is waiting" : "Your game was cut off"}>
          <div className="rx-sheet">
            <h2 className="font-display text-[1.7rem] leading-none">{back ? "Your game is waiting" : "Your game was cut off"}</h2>
            <p className="mt-2 text-[16px] leading-snug">{back ? "The app closed in the middle of it. What you played stands." : kept ? "The app closed in the middle of it. Play that game again and it goes on where it was." : "The app closed in the middle of it, so that game starts over from the beginning. Everything before it is safe: your player, your season and your results."}</p>
            <button type="button" onClick={() => (back ? void goBack(cut, back.ask) : setCut(null))} className="rx-cta mt-4">
              {back ? "Go on" : "OK"}
            </button>
            {back && (
              <button type="button" onClick={() => setCut(null)} className="mt-2 min-h-11 w-full font-semibold text-muted-foreground">
                Not now
              </button>
            )}
          </div>
        </div>
      )}
      {catchUp && <Previously lines={catchUp} onDone={() => setCaughtUp(true)} />}
      {recap && <SeasonPage recap={recap} kit={kit} save={save} colors={colors} onDone={(goal) => void set(shutRecap(kit, save, goal))} />}
      {bye && <Farewell kit={kit} save={save} vote={bye.vote} colors={bye.colors} onDone={() => (setBye(null), go("legacy"))} />}
      <CareerIntro />
      <AdminGift kit={kit} save={save} set={set} busy={busy || !!game || !!drill} />
      {night && <DraftNight picks={night} me={p} save={save} onDone={() => (setDraft(false), save.nightDue && void set({ ...save, nightDue: false }))} />}
      {card && did && !drill && !after && !night && !reading && (
        <Sheet title="How it went" onClose={() => setDid(null)}>
          <Practised did={did} />
          <button type="button" onClick={() => setDid(null)} className="rx-cta mt-3">
            Back to the City
          </button>
        </Sheet>
      )}
      {notes.length > 0 && !card && !after && !night && (
        <Sheet title={notesWhen || now.when} onClose={() => setNotes([])}>
          {night_.offers && (
            <div className="rx-panel mb-3 p-3">
              <b className="block font-display text-[1.5rem] leading-none">{night_.offers.n === 1 ? "New offer" : `New offers (${night_.offers.n})`}</b>
              <span className="mt-1.5 block text-[15px] leading-snug">{night_.offers.names}</span>
            </div>
          )}
          {night_.rest.map((n) => (
            <p key={n} className="mb-2 text-[16px] leading-snug">
              {n}
            </p>
          ))}
          <button type="button" onClick={() => setNotes([])} className="rx-alt mt-3">
            Got it
          </button>
        </Sheet>
      )}
      {reading && isTale(scene) && !after && !night && (
        <TaleView
          key={`${scene.id}${scene.at}${scene.tale.brief}`}
          scene={scene}
          save={save}
          colors={colors}
          more={waiting.filter((q) => q !== front && (over || !isTale(q) || q.at >= save.story.step)).length}
          onDone={(pick) => readOne(pick)}
          onLater={() => readOne()}
          onSkip={skipOne}
        />
      )}
      {reading && scene && !isTale(scene) && arcade && TALKS.has(scene.kind) && !after && !night && (
        <OldTalk
          key={`${scene.id}${scene.at}`}
          scene={scene}
          save={save}
          colors={colors}
          more={waiting.filter((q) => q !== front && (over || !isTale(q) || q.at >= save.story.step)).length}
          onDone={readOne}
          onSkip={skipOne}
        />
      )}
      {reading && scene && !isTale(scene) && !(arcade && TALKS.has(scene.kind)) && !after && !night && (
        <StoryView
          key={`${scene.id}${scene.at}`}
          scene={scene}
          save={save}
          me={p}
          colors={colors}
          more={waiting.filter((q) => q !== front && (over || !isTale(q) || q.at >= save.story.step)).length}
          onSkipAll={skipOne}
          onDone={readOne}
        />
      )}
      {busy &&
        createPortal(
          <div className="rebuild gmd cr-busy" role="status">
            <span className="cr-wait" />
            <span>{arcade ? "The league is catching up..." : "Playing it out"}</span>
            <small>Every team in the league is playing too. This can take a few seconds.</small>
          </div>,
          document.body,
        )}
      {menu && (
        <Sheet title="Career settings" onClose={() => setMenu(false)}>
          <h3 className="rx-set-h mb-2">Story</h3>
          <Pills label="Story" value={save.storyMode} options={[{ v: "full", label: "Full" }, { v: "light", label: "Light" }, { v: "off", label: "Off" }] as const} onPick={(storyMode) => set({ ...save, storyMode })} />
          <p className="mt-2.5 text-[14px] leading-snug text-muted-foreground">
            {save.storyMode === "full" ? "People text, call and show up as your career goes." : save.storyMode === "light" ? "Only the moments that matter most." : "Just football. Nobody texts, nothing interrupts.".replace("football", sport === "nba" ? "basketball" : "football")}
          </p>
          <button type="button" onClick={onExit} className="rx-alt mt-5">
            All careers
          </button>
        </Sheet>
      )}
    </div>
  );
}

/** The main story: how far he is, and the chapter. Said as new when it has just moved. */
function Story({ at, of }: { at: MainStory; of: string }) {
  // (What it said last time, so a chapter that has just closed is said as one.)
  const [{ was, is }, setMoved] = useState(() => ({ was: Number(localStorage.getItem(of) ?? at.pct), is: at.pct }));
  if (at.pct !== is) setMoved({ was: is, is: at.pct });
  useEffect(() => localStorage.setItem(of, String(at.pct)), [of, at.pct]);
  return (
    <section className="rx-panel relative z-[2] mt-3 p-4" aria-label="Main story">
      <p className="flex items-baseline justify-between gap-3">
        <b className="font-display text-[1.5rem] leading-none">Main story</b>
        <b className="font-display text-[1.5rem] leading-none tabular-nums text-primary">{at.pct}%</b>
      </p>
      <span className="relative mt-3 block h-2.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={at.pct}>
        <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${at.pct}%` }} />
      </span>
      <p className="mt-2 text-[15px] leading-snug">
        {at.pct > was ? `Up ${at.pct - was}%. ` : ""}
        {at.chapter}
        {at.waits ? `. ${at.waits}` : ""}
      </p>
    </section>
  );
}

/** What the practice just now brought: nothing to press, it goes with the next thing he does. */
function Practised({ did }: { did: Practice }) {
  const t = did.toward;
  return (
    <section className="rx-panel relative z-[2] mt-3 p-4" aria-label="Practice" role="status">
      <p className="flex items-baseline justify-between gap-3">
        <b className="font-display text-[1.5rem] leading-none">{did.played ? "Practice" : "Practice skipped"}</b>
        {did.played && <b className="font-display text-[1.5rem] leading-none tabular-nums text-primary">{did.score}</b>}
      </p>
      {t && (
        <span className="relative mt-3 block h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
          <span className="absolute inset-y-0 left-0 bg-primary/40" style={{ width: `${(t.earned ? 1 : t.to) * 100}%` }} />
          <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${t.from * 100}%` }} />
        </span>
      )}
      <p className="mt-2 text-[15px] leading-snug">
        {t ? towardLine(t) : did.points ? "A training point earned." : did.played ? "A score of 90 is worth a training point." : "An ordinary day."}
        {did.trust && ` ${did.trust.who}'s trust: ${did.trust.from} to ${did.trust.to}.`}
      </p>
    </section>
  );
}

/** Real minutes a full game takes a man who plays `mins` of it (measured: scripts/gameday/career-minutes.ts). */
const playTime = (mins: number) => Math.max(2, Math.round(mins * 0.55));

/** Before a game: starter or bench, how many minutes and why, and what would earn more. */
function Minutes({ ask }: { ask: GameAsk }) {
  const { starter, mins = 0, of = 48, more = 0, base, share, rival } = ask.role;
  const up = base === undefined ? 0 : Math.round((share - base) * of);
  const pos = ask.player.pos;
  return (
    <section className="rx-panel mt-4 p-4" aria-label="Your minutes">
      <p className="font-display text-[1.7rem] leading-none">{starter ? "Starting" : "Off the bench"}</p>
      <p className="mt-1 text-[16px] font-semibold leading-snug">
        About {mins} of {of} minutes
      </p>
      <span className="relative mt-3 block h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className="absolute inset-y-0 left-0 bg-primary/35" style={{ width: `${(more / of) * 100}%` }} />
        <span className="absolute inset-y-0 left-0 bg-primary" style={{ width: `${(mins / of) * 100}%` }} />
      </span>
      {more > mins && <p className="mt-2.5 text-[15px] leading-snug">Play well tonight and it can be {more} minutes. Coach leaves a hot hand in.</p>}
      <p className="mt-1.5 text-[14px] leading-snug text-muted-foreground">
        {base === undefined ? "Everybody here is playing for a job. Coach sets the minutes." : rival ? (rival.ahead ? `You're rated ${rival.mine}. ${rival.name}, ahead of you at ${pos}, is ${rival.ovr}.` : `You're rated ${rival.mine}, first at ${pos}. ${rival.name}, next at ${pos}, is ${rival.ovr}.`) : "You're the only one at your spot."}
        {base === undefined ? "" : up > 0 ? ` Your play has earned you ${up} ${up === 1 ? "minute" : "minutes"} more than your rating gets.` : up < 0 ? ` Your last games cost you ${-up} ${up === -1 ? "minute" : "minutes"}.` : " A good night adds a minute or two to the next one. A bad one costs them."}
      </p>
    </section>
  );
}

/** The score of a game of this one that he left in the middle, his side first. */
const heldFor = (ask: GameAsk) => (ask.sport === "nfl" ? nflHeld(ask) : heldScore(ask));

function Pregame({ stage, ask, canPlay, onPlay }: { stage: Stage; ask: GameAsk; canPlay: boolean; onPlay: (m: "full" | "moments" | "sim") => void }) {
  const arcade = useArcade();
  const held = heldFor(ask);
  const [a, b] = ask.home ? [ask.them, ask.us] : [ask.us, ask.them];
  const about = (
    <>
      {ask.role.mins !== undefined ? <Minutes ask={ask} /> : <p className="mt-1.5 text-center text-[14px] text-muted-foreground">{ask.role.starter ? "You're starting." : ask.role.share >= 0.2 ? "You're coming off the bench." : "Be ready. You may not get much."}</p>}
      {(ask.goals?.length ?? 0) > 0 && <h2 className="rx-h !mb-2 mt-5">{ask.goals!.length === 1 ? "Tonight's goal" : "Tonight's goals"}</h2>}
      {(ask.goals?.length ?? 0) > 0 && (
        <ul className="rx-panel rx-rows">
          {ask.goals!.map((g) => (
            <li key={g.k} className="flex min-h-12 items-center px-4 text-[15px]">
              {g.t}
            </li>
          ))}
        </ul>
      )}
      {arcade && ask.sport === "nba" && (ask.goals?.length ?? 0) > 0 && <p className="mt-2 text-[14px] leading-snug text-muted-foreground">{goalWords(stage, ask.goals!.length)}</p>}
    </>
  );
  const ways = (
    <>
      <h2 className="rx-h !mb-2 mt-5">How do you want to play it?</h2>
      {arcade && held && <p className="mb-2 text-[14px] leading-snug">Your game is kept, go on any time.</p>}
      <div className="cr-ways grid gap-3" data-ways={arcade ? "1" : undefined}>
        <button type="button" disabled={!canPlay} onClick={() => onPlay("full")} className="rx-choice disabled:opacity-45">
          <span className="min-w-0 flex-1">
            <b>Play the game</b>
            <span>{canPlay ? ask.role.mins !== undefined ? `Every minute coach gives you${arcade ? "" : ", start to finish"}. About ${playTime(ask.role.mins)} minutes of your time.` : "Every play you're out there for. About ten minutes." : "Not ready yet"}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
        <button type="button" disabled={!canPlay} onClick={() => onPlay("moments")} className="rx-choice disabled:opacity-45">
          <span className="min-w-0 flex-1">
            <b>Just the moments</b>
            <span>{canPlay ? ask.role.mins !== undefined ? arcade ? "Eight trips that decide it, most of them with the ball yours. About two minutes." : "You play four to six short spells that decide it. The rest of your minutes are played for you. About three minutes." : "The four to six that decide it. About three minutes." : "Not ready yet"}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
        <button type="button" onClick={() => onPlay("sim")} className="rx-choice">
          <span className="min-w-0 flex-1">
            <b>Sim it</b>
            <span>{held ? `Finishes the game you left, from ${ask.us.ab} ${held[0]}, ${ask.them.ab} ${held[1]}. Your ratings decide the rest.` : "Your ratings decide. You learn a little less than playing."}</span>
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </div>
    </>
  );
  return (
    <>
      <div className="cr-versus" style={{ "--cr-a": a.c, "--cr-b": b.c } as React.CSSProperties}>
        <span>
          <b>{a.ab}</b>
          {a.name}
        </span>
        <i>at</i>
        <span>
          <b>{b.ab}</b>
          {b.name}
        </span>
      </div>
      {ask.stakes && <p className="mt-4 text-center text-[17px] font-semibold leading-snug">{ask.stakes}</p>}
      {/* (Arcade: what there is to press comes first, what there is to read after it.) */}
      {arcade ? ways : about}
      {arcade ? about : ways}
    </>
  );
}
