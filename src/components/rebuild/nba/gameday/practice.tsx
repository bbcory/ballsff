/**
 * Rebuild NBA · Gameday — the practice court, no save. Two ways to use it: a shootaround (one shooter, the ball
 * comes back) and five on five in the half court against a computer defense, one trip after another. Left thumb
 * moves; SHOOT is held and let go as the bar beside him reaches the gold band; PASS throws where the stick points (or tap a teammate);
 * MOVE is a dribble move; the cards call a play.
 *
 * The screen only passes thumbs to the game (lib/rebuild/nba/play/sim.ts) and draws what it says. Nothing here
 * decides a make or a miss.
 */
import { HalfCard, type Half } from "@/components/rebuild/gameday/half-card";
import { hoopHalf, type Earlier } from "./half";
import { AfterShow, Lines } from "./after-show";
import { inPortions, startMounted, startStep, startUp } from "@/lib/rebuild/start-load";
import { otherPhone } from "./other-phone";
import { hornOf, quarterWord } from "./horn";
import { hoopTips, LoadingTip } from "@/components/rebuild/gameday/loading-tip";
import { called, theTeams } from "@/lib/rebuild/called";
import { bigOn, canPost, sealed } from "@/lib/rebuild/nba/play/bigman";
import { courtCanvas, courtUnused } from "./court-surface";
import { reportClientError } from "@/lib/client-error-report";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pause, RefreshCw, Settings2 } from "lucide-react";
import { freshSeed } from "@/lib/games/rng";
import { hapticNow as haptic } from "@/lib/haptics";
import { circles } from "@/lib/rebuild/nba/play/glass";
import { CT, spotName } from "@/lib/rebuild/nba/play/court";
import { tapeOf } from "@/lib/rebuild/nba/play/tape";
import { CALLS, COVER_HINT, COVER_NAME, FLICKS, HoopSim, HZ, MOVE_NAME, PLAY_HINT, PLAY_NAME, toPlayer, type Cover, type Ent, type Ev, type Grade, type MoveKind, type PlayId, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { loadNbaPack } from "@/lib/rebuild/nba/store";
import { holdMaking } from "@/components/rebuild/gameday/audio/mix";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { loadAthletes } from "../../athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { GameScreen, isPaused, localDelta, localXY, usePause } from "../../gameday/sideways";
import type { Court3D, CourtKit } from "./court3d";
import type { Ending } from "./night-end";
import { lobLight } from "@/lib/rebuild/nba/play/stunts";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { watchScreen, type Watched } from "@/lib/rebuild/phone-report";
import { parkBoard } from "@/lib/park/game/rules";
import { mateCall, parkCall } from "./park-calls";
import { afterShot, FoeBar, type FoeBarHandle, lay, lookOf } from "./shot-bar";
import { ArcadeHud, flowOn, guardOn, playsOn, readOn, stuntsOn, type ArcadeHudHandle, setSoon, soonFill } from "./arcade-hud";
import { basketballShow, MOVES, type HoopShot, type ShowCam } from "./pregame/basketball-show";
import { askForBench, atTable, benchShow, canSit, cutShow, type Aside, type Cut } from "./bench-show";
import { useOpening } from "../../gameday/pregame/opening";
import { Leaving } from "../../gameday/pregame/leaves";
import { basketballLeaves } from "./pregame/basketball-leaves";
import { has } from "../../athlete/packs";
import { SwipeReader, type Swipe } from "../../gameday/swipe";
import { actFor, canMove, canScreen, coming, cutWay, finishing, glassSoon, KEEP, manAt, moveFor, REACH, roleOf, slideOver, tooSoon, type Act, type Role } from "./thumb";
import { isPast } from "@/lib/rebuild/nba/play/ahead";
import { clockRule, lessonOf } from "./teach";
import { ThumbHelp, type ThumbHelpHandle } from "./thumb-help";
import { first, skipFirstPlay, thumbMoved, waitsForHim } from "@/lib/rebuild/first-play";
import { camPref, HoopSettings, LEVEL_EASE, useHoopPrefs } from "./prefs";
import { HoopHearing } from "../../gameday/audio/play";
import { crowdBed, hoopSfx, setGameSound, sfx, unlockGameSound } from "../../gameday/sound";
import { small } from "@/components/rebuild/gameday/small";
import { standing } from "@/components/rebuild/gameday/read-time";

const STEP = 1 / 60;
const GRADE_WORD: Record<Grade, string> = { perfect: "PERFECT", good: "GOOD", ok: "", early: "EARLY", late: "LATE" };
const GRADE_CLASS: Record<Grade, string> = { perfect: "text-success", good: "text-success", ok: "text-foreground", early: "text-warning", late: "text-destructive" };

interface Shooter {
  pl: PPlayer;
  kit: CourtKit;
  /** Why he is on the list. */
  tag: string;
}

/** A handful of different kinds of shooter from today's league, picked by rating and size (never by name). */
function shootersFrom(pack: NbaPack): Shooter[] {
  const on = pack.players.filter((p) => p.t >= 0 && p.r !== "tw" && p.mpg >= 20 && p.s.gp >= 15 && p.exp >= 1);
  const out: Shooter[] = [];
  const add = (tag: string, score: (p: (typeof on)[number]) => number) => {
    const best = [...on].filter((p) => !out.some((s) => s.pl.id === p.id)).sort((a, b) => score(b) - score(a))[0];
    const team = best && pack.teams[best.t];
    if (best && team) out.push({ pl: toPlayer(best), kit: { c: team.c, c2: team.c2, ab: team.ab, city: team.city, name: team.n }, tag });
  };
  add("Best three-point shooter", (p) => p.a.tp * 2 + p.td.t3 * 0.2);
  add("Mid-range scorer", (p) => p.a.mid * 2 + p.a.hnd * 0.3);
  add("Slasher", (p) => p.a.ins + p.a.ath + (p.ht <= 79 ? 12 : 0));
  add("Big man at the rim", (p) => p.a.ins + p.a.ath * 0.6 + (p.ht - 78) * 6);
  add("Best all-around", (p) => p.ovr * 3);
  add("Streaky shooter", (p) => -Math.abs(p.a.tp - 68) * 3 + p.mpg);
  return out;
}

const ORDER = ["PG", "SG", "SF", "PF", "C"];
export const kitOf = (pack: NbaPack, t: number): CourtKit => {
  const team = pack.teams[t]!;
  return { c: team.c, c2: team.c2, ab: team.ab, city: team.city, name: team.n };
};
/** A team's five: most minutes, lined up point guard to center. */
function fiveOf(pack: NbaPack, t: number): PPlayer[] {
  return pack.players
    .filter((p) => p.t === t && p.r !== "tw" && !p.out)
    .sort((a, b) => b.mpg - a.mpg)
    .slice(0, 5)
    .sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht)
    .map(toPlayer);
}
const CARDS: PlayId[] = ["pnr", "iso", "post", "shooter"];
const COVER_CARDS: Cover[] = ["zone", "switch", "double", "press"];
type Mode = "shoot" | "half" | "def" | "game";
/** A team's game roster: the five, then the next five off the bench. */
export function rosterOf(pack: NbaPack, t: number): PPlayer[] {
  const ps = pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg);
  const five = ps.slice(0, 5).sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht);
  return [...five, ...ps.slice(5, 10)].map(toPlayer);
}
/** New look: the whistle says what he did. */
const FOUL_WHY = { reach: "REACHED IN", hit: "HIT THE SHOOTER", early: "JUMPED TOO SOON", late: "JUMPED TOO LATE" } as const;
/** New look: a long line ("HIT THE SHOOTER · name · 2 shots") is set smaller, so it is never cut off at the sides. */
const fitted = (arcade: boolean, text: string) => (arcade && text.length > 14 ? { fontSize: `min(3rem, ${(210 / text.length).toFixed(1)}vw)` } : null);
const clockText = (steps: number) => {
  const s = Math.max(0, Math.ceil(steps / HZ));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
interface Final {
  hs: number;
  as: number;
  ot: number;
  lines: [string[], string[]];
}
const surnameAlone = (n: string) => n.split(" ").slice(1).join(" ") || n;
const surname = (n: string) => called(n, surnameAlone);

/** A button's second line: what it does, for a word that doesn't say it. */
const Why = ({ children }: { children: string }) => <span className={`block ${small("text-[9px]")} font-bold normal-case leading-none opacity-80`}>{children}</span>;

/** What the buttons do. On the practice court they go straight to the game; online the far phone sends them. */
export interface Pad {
  stick(dx: number, dy: number): void;
  shootDown(): void;
  shootUp(): void;
  pass(to?: number): void;
  /** A dribble move: the stick picks, unless he asks for one (`lr` = which way he flicked, on the floor). */
  dribble(kind?: MoveKind, lr?: number): void;
  callPlay(play: PlayId): void;
  contest(): void;
  steal(): void;
  swap(): void;
  /** Take over this defender. */
  take(i: number): void;
  callCover(cover: Cover): void;
}
/** An online game handed to this screen: the game object to draw, whose thumbs these are, and what a frame does. */
/** Career: the words of the night over all of it, and his name as he runs out through their hands (at home, where it is him who does). */
function withWords(show: HoopShot[], s: HoopSim, o: OnlineGame["opening"]): HoopShot[] {
  const w = o?.words?.of();
  if (!w?.text) return show;
  o!.words!.said();
  const his = s.me?.()?.team === 0 && s.me()?.pl.id === w.id;
  return show.map((x, k) => ({ ...x, say: { text: w.text, ...(his && k === 0 ? { call: w.call } : {}) } }));
}
export interface OnlineGame {
  sim: HoopSim;
  team: 0 | 1;
  pad: Pad | null;
  kits: [CourtKit, CourtKit];
  /** Called every drawn frame in place of stepping the game here. `there`: the floor is really on the screen, not still loading. */
  frame(dt: number, there?: boolean): void;
  /** One phone, one person: the picture may be held for a twelfth of a second at a big moment. */
  alone: boolean;
  before?: (() => [Earlier[], Earlier[]]) | undefined;
  /** The finished box score (the far phone gets it from the host). */
  final(): ReturnType<HoopSim["final"]>;
  /** A game nobody has seen anything of yet (its own key, and how long its first quarter is in seconds): the short scene before it may play. Never between two phones. */
  opening?: { key: string; quarter: number; /** Career: what there is to say before the tip, said over the scene. `said` = it has begun, nobody has to say it again. */ words?: { of: () => { id: string; text: string; call: string }; said: () => void } | undefined } | undefined;
  /** Part of a longer game: the wrapper shows its own final and between-stretch cards. */
  quiet?: boolean | undefined;
  /** A drill, with nobody watching: the arcade look plays it in the empty building. */
  gym?: boolean | undefined;
  /** Career: he is on the bench. The court shows him there in place of the game, where it can (bench-show.ts); `seen` says whether it does. */
  aside?: (Aside & { seen: (on: boolean) => void }) | undefined;
  /** Career: something to see while the ball is dead. */
  cut?: (Cut & { seen: (on: boolean) => void }) | undefined;
  /** Career: the man at the scorer's table waiting to go in, while play goes on. */
  waiting?: (() => { team: 0 | 1; id: string } | null) | undefined;
  /** Drawn over the floor (the card between stretches). */
  over?: React.ReactNode;
  /** The home team won it for good (confetti). */
  won?: boolean | undefined;
  /** A line under the scoreboard (who you are playing, or a connection problem). */
  note?: string | undefined;
  /** New look: said on the pause menu, over Leave game: what leaving does to this one. */
  leaving?: string | undefined;
  /**
   * Career: a person is one player, so the three buttons change with what he can do right now. Returns their words
   * (big, top, bottom; "" hides one) and whether the play cards show, or null for the usual buttons.
   */
  career?: (() => { big: string; top: string; low: string; cards: boolean } | null) | undefined;
  /** Career: the last horn has gone, and how it ended (null: not yet). It goes on behind the card. */
  ending?: (() => Ending | null) | undefined;
  /** Career: his last home game is over (pregame/basketball-leaves.ts). The same object = the same scene; `done` once it has been seen, or can't be shown. */
  leaves?: { id: string; him: () => HoopSim["ents"][number]["pl"] | undefined; done: () => void } | undefined;
  /** One on one: the next man is coming in, and how far into it he is (0…1; null: nobody). The game must stand still for it (comes-in.ts). */
  nextIn?: (() => number | null) | undefined;
  /** Career: his takeover's emblem while it's on, painted on the floor under him. */
  under?: (() => { key: string; canvas: HTMLCanvasElement; color: string } | null) | undefined;
}

/** A player's rating for the button it sits on: gold for the best, red for a weakness. */
function RateTag({ v }: { v: number }) {
  if (!v) return null;
  return <span className={`mt-0.5 block ${small("text-[10px]")} font-bold leading-none ${v >= 85 ? "text-primary" : v >= 70 ? "text-foreground/80" : "text-destructive"}`}>{v}</span>;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** What the building sounds like. The crowd is the home team's. */
function hear(s: HoopSim, ev: Ev, home: number) {
  const ours = (i: number) => (s.ents[i]?.team ?? 0) === home;
  const five = s.mode === "half";
  if (ev.k === "bounce") hoopSfx.dribble();
  else if (ev.k === "pass") sfx.throw(false);
  else if (ev.k === "catch") sfx.catch();
  else if (ev.k === "move") (sfx.juke(), hoopSfx.squeak());
  else if (ev.k === "gather" && five && ev.kind === "jumper" && ours(ev.e)) hoopSfx.swell();
  else if (ev.k === "make") {
    if (ev.kind === "dunk") hoopSfx.slam();
    else if (ev.swish) hoopSfx.swish();
    else hoopSfx.net();
    if (five) (ours(ev.e) ? () => sfx.cheer(ev.pts === 3 || ev.kind === "dunk") : sfx.groan)();
  } else if (ev.k === "miss") {
    if (!ev.air) hoopSfx.rim();
    if (five && ours(ev.e)) hoopSfx.ooh();
  } else if (ev.k === "block") {
    sfx.bigHit();
    if (ours(ev.by)) sfx.cheer(true);
  } else if (ev.k === "steal") {
    sfx.snap();
    hoopSfx.squeak();
    if (ours(ev.by)) sfx.cheer(false);
  } else if (ev.k === "flip" && ev.live) hoopSfx.squeak();
  else if (ev.k === "trip" && s.game) {
    // The building has its say now and then: the organ when the home team brings it up, DE-FENSE when they don't.
    const pick = (s.trips * 7 + s.q) % 5;
    if (s.offTeam === home && pick === 0) hoopSfx.organ();
    else if (s.offTeam !== home && pick === 2) hoopSfx.chant();
  }
  else if (ev.k === "chase" || ev.k === "dive") hoopSfx.squeak();
  else if (ev.k === "glass") hoopSfx.rim();
  else if (ev.k === "down" && ev.how !== "stumble") {
    if (ev.how !== "ankles") sfx.bigHit();
    else hoopSfx.squeak();
    if (ours(ev.by)) sfx.cheer(true);
    else hoopSfx.ooh();
  } else if (ev.k === "clock" && s.arc && !ev.lost) hoopSfx.horn();
  else if (ev.k === "foul" || ev.k === "clock" || ev.k === "charge") sfx.whistle();
  else if (ev.k === "period" || ev.k === "final") hoopSfx.horn();
}

interface Call {
  id: number;
  grade: Grade;
  made: boolean | null;
  line: string;
}

/** Its own piece because the pause menu belongs to GameScreen: only something drawn inside it can open the menu. */
function PauseButton({ onLeave }: { onLeave: () => void }) {
  const pause = usePause(onLeave);
  return (
    <button type="button" onClick={pause} aria-label="Pause" className={`pointer-events-auto flex ${arcadeOn() ? "-m-0.5 h-11 w-11" : "h-10 w-10"} items-center justify-center rounded-full border border-border bg-background/75 backdrop-blur`}>
      <Pause className="h-4 w-4" />
    </button>
  );
}

/** In the pause menu: this game as a small file, every press in it, to send along when something felt off. */
function SaveGame({ sim }: { sim: React.RefObject<HoopSim | null> }) {
  const [said, setSaid] = useState("");
  const save = async () => {
    const s = sim.current;
    if (!s) return;
    const name = `bb-hoops-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}.json`;
    const file = new File([JSON.stringify(tapeOf(s))], name, { type: "application/json" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return setSaid("Saved.");
      }
    } catch (e) {
      if ((e as { name?: string } | null)?.name === "AbortError") return;
    }
    try {
      const url = URL.createObjectURL(file);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setSaid("Saved to your downloads.");
    } catch {
      setSaid("This phone wouldn't save it.");
    }
  };
  // The guest's phone in an online game only draws what the host's sends: nothing of its own to save.
  if (!sim.current?.inputs.length) return null;
  return (
    <>
      <button type="button" onClick={() => void save()} className="h-12 rounded-xl border border-border bg-surface text-sm font-semibold">
        Save this game
      </button>
      <p className="text-[13px] leading-snug text-muted-foreground">{said || "A small file of everything that happened, for looking at a play that felt off."}</p>
    </>
  );
}

export function NbaPractice({ onClose, online, open, team: myPick, foe }: { onClose: () => void; online?: OnlineGame | undefined; /** Opens on this and stays there (a full game from the start screen). */ open?: Mode | undefined; team?: number | undefined; foe?: number | undefined }) {
  const [prefs, setPrefs] = useHoopPrefs();
  const [gear, setGear] = useState(false);
  const lock = !!online || open === "game";
  // The scene before a game: a franchise or career game's first minute, or a one-off against the computer. Not a practice.
  const [once] = useState(() => `one:${freshSeed()}`);
  const intro = useOpening<HoopSim, ShowCam>(online ? online.opening?.key : open === "game" ? once : undefined, "nba", () => sfx.cheer(true), hoopTips({ men: online?.sim.ents.length ?? 10, park: !!online?.sim.park, career: !!online?.career, swipes: prefs.moves === "swipe" }));
  const introRef = useRef(intro);
  introRef.current = intro;
  const hide = !!online?.quiet;
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [failed, setFailed] = useState(false);
  // (Nothing more will come: the scene in front of it opens, or he couldn't see why, nor press Try again.)
  useEffect(() => void (failed && startUp()), [failed]);
  /** New look: Try again after it couldn't load, where he is. */
  const [tries, setTries] = useState(0);
  const [pick, setPick] = useState(0);
  const [call, setCall] = useState<Call | null>(null);
  const [tally, setTally] = useState({ fga: 0, fgm: 0, tpa: 0, tpm: 0, run: 0 });
  const [read, setRead] = useState("");
  const [tip, setTip] = useState(true);
  const [teach, setTeach] = useState(() => {
    try {
      return !localStorage.getItem("bb-hoop-moves");
    } catch {
      return false;
    }
  });
  const [mode, setMode] = useState<Mode>(online ? "game" : (open ?? "shoot"));
  const [cover, setCover] = useState<Cover>("man");
  const five = mode !== "shoot";
  const game = mode === "game";
  // In a game your role changes with the ball; the screen follows it.
  const [role, setRole] = useState<0 | 1>(0);
  const side: 0 | 1 = game ? role : mode === "def" ? 1 : 0;
  /** What the game's inputs want first: the team in a game, the role everywhere else. */
  const myTeam: 0 | 1 = online ? online.team : 0;
  const myTeamRef = useRef<0 | 1>(0);
  myTeamRef.current = myTeam;
  const tm: 0 | 1 = game ? myTeam : side;
  const tmRef = useRef<0 | 1>(0);
  tmRef.current = tm;
  const quarter = prefs.quarter;
  // (A park game says its own from the first moment, also while the court still loads: never a quarter and a shot clock it doesn't have.)
  const [board, setBoard] = useState(() => (online?.sim.park ? { h: online.sim.score[0], a: online.sim.score[1], q: 0, t: parkBoard(online.sim) } : { h: 0, a: 0, q: 1, t: "4:00" }));
  const [final, setFinal] = useState<Final | null>(null);
  const [round, setRound] = useState(0);
  const sideRef = useRef<0 | 1>(0);
  sideRef.current = side;
  const [team, setTeam] = useState(myPick ?? 0);
  const [play, setPlay] = useState<PlayId>("motion");
  const [clock, setClock] = useState(online?.sim.park ? 0 : 24);
  /** Arcade: the end of the shot clock, big in the middle (0 = plenty left, or a shot is up). */
  const [late, setLate] = useState(0);
  const [lateMine, setLateMine] = useState(false);
  /** What one step of the shot clock is worth on the board this trip: a stretch of a longer game runs its clock faster. */
  const pace = useRef({ last: 0, rate: 1 });
  const [word, setWord] = useState<{ id: number; text: string; good: boolean; /** A foul that sends a man to the line: said higher up, over the players, and gone when his meter comes. */ high?: boolean } | null>(null);
  const [score, setScore] = useState({ pts: 0, trips: 0 });
  const [who2, setWho2] = useState("");
  /** The ratings behind the two small buttons and the big one, for whoever you are right now. */
  const [rate, setRate] = useState<[number, number, number]>([0, 0, 0]);
  const [loose, setLoose] = useState(false);
  /** What SHOOT would be from here on the drive ("DUNK", "LAY-UP", or "" for a shot). */
  const [fin, setFin] = useState("");
  const [lab, setLab] = useState<{ big: string; top: string; low: string; cards: boolean } | null>(null);
  /** He has the ball and has to take it back past the arc first: SHOOT does nothing then. */
  const off = lab?.big === "TAKE IT BACK";
  const backAt = useRef<HTMLDivElement>(null);
  /** Park: how big his gold was before somebody got to him; and the other man's bar while he guards him (shot-bar.tsx). `foeLeft`: on which side of him, for the whole of a shot. */
  const meterWas = useRef<HTMLDivElement>(null), foeBar = useRef<FoeBarHandle>(null), foeLeft = useRef<boolean | null>(null);
  /** Park: a teammate's steal or dunk, small over the man himself (park-calls.ts, mateCall). It goes along with him, and is taken away, not only faded. */
  const ended = useRef<Ending | null>(null);
  const [mateSays, setMateSays] = useState<{ id: number; who: number; text: string } | null>(null);
  const mateAt = useRef<HTMLDivElement>(null), mateIs = useRef(-1);
  mateIs.current = mateSays?.who ?? -1;
  useEffect(() => {
    if (!mateSays) return;
    const t = setTimeout(() => setMateSays(null), 1000);
    return () => clearTimeout(t);
  }, [mateSays]);
  const [no3d, setNo3d] = useState(false);
  // No court to show it on: whatever the screen has to say must be seen.
  useEffect(() => {
    if (no3d || failed) introRef.current.drop();
  }, [no3d, failed]);
  /** How many times the phone took the graphics away: the court comes back lighter twice, the third time the screen says so. */
  const [lost, setLost] = useState(0);
  const [up, setUp] = useState(false);
  const report = useRef<Watched | null>(null);
  /** The court that has been shown (a new one, after the phone took the old one's graphics away, is built again first). */
  const shownCourt = useRef<object | null>(null);

  // (The sounds are made once the court is up, not while it loads: audio/mix.ts.)
  useEffect(() => {
    holdMaking(!up && !no3d && !failed);
    return () => holdMaking(false);
  }, [up, no3d, failed]);
  /** A game that comes from outside (the park, a career, two phones) brings its own men and colors. */
  const brought = !!online;
  useEffect(() => {
    // (The league's file, two thirds of a megabyte, is not fetched for it; and without it such a game still starts.)
    if (brought) return;
    let live = true;
    loadNbaPack().then(
      (p) => live && setPack(p),
      () => live && setFailed(true),
    );
    return () => void (live = false);
  }, [brought, tries]);

  const apart = !!(online?.aside ?? online?.cut ?? online?.leaves);
  const leaving = useRef(new Leaving<HoopSim, ShowCam>());
  const benches = !!online?.waiting;
  useEffect(() => {
    if (benches && arcadeOn()) askForBench();
  }, [benches]);

  const shooters = useMemo(() => (pack ? shootersFrom(pack) : []), [pack]);
  const who = shooters[pick % Math.max(1, shooters.length)];
  const teams = pack ? pack.teams.length : 0;
  const mine = teams ? team % teams : 0;
  const theirs = teams ? (foe !== undefined && foe !== mine ? foe : (mine + 7) % teams) : 0;
  const kits = useMemo<[CourtKit, CourtKit] | null>(() => (online ? online.kits : !pack || !who ? null : mode === "half" || mode === "game" ? [kitOf(pack, mine), kitOf(pack, theirs)] : mode === "def" ? [kitOf(pack, theirs), kitOf(pack, mine)] : [who.kit, who.kit]), [pack, who, mode, mine, theirs, online?.kits]);
  // (What hears the game's events is made once, before the teams are there: it reads them from here.)
  const kitsRef = useRef(kits);
  kitsRef.current = kits;

  const root = useRef<HTMLDivElement>(null);
  /** The court's canvas is made with the court and goes with it (a context that was let go can't be taken up again). */
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const tag = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLDivElement>(null);
  const sim = useRef<HoopSim | null>(null);
  const court = useRef<Court3D | null>(null);
  /** How long the sitting moves have been waited for (seconds). */
  const benchWait = useRef(0);
  /** Career: the bench being shown, and how far along it was at the last picture. */
  const bench = useRef<{ key: string; shot: HoopShot | null; t: number } | null>(null);
  const seen = useRef(0);
  const keys = useRef(new Set<string>());
  const buzzOn = useRef(true);
  const stickId = useRef<number | null>(null);
  const stickAt = useRef<[number, number]>([0, 0]);
  /** Where the thumb points on the screen; what the game gets is this turned by the camera (court3d's steer). */
  const thumb = useRef<[number, number]>([0, 0]);
  const point = (dx: number, dy: number) => {
    thumb.current = [dx, dy];
    // (A sideways swipe on defense has him for a moment; then the stick has him again, wherever it is by then.)
    if (slide.current >= 0) return;
    const [a, b] = court.current?.steer(dx, dy) ?? [dx, dy];
    pad.current.stick(a, b);
  };
  const pointRef = useRef(point);
  pointRef.current = point;
  const swung = useRef(false);
  /** Arcade: the right half is swipes (thumb.ts). `slide` = the step a sideways swipe on defense took him (−1 = it isn't on). */
  const slide = useRef(-1);
  /** Career: the step a cut began (−1 = he isn't on one). */
  const cutAt = useRef(-1);
  const swipe = useRef<{ id: number; x: number; y: number; read: SwipeReader } | null>(null);
  /** The ring, the lessons and the names of the moves (thumb-help.tsx). `moved` = when he last asked for a move. */
  const help = useRef<ThumbHelpHandle>(null);
  const waitingRef = useRef(false);
  const moved = useRef(-9999);
  /** Park's B: the last move of his, until he has got past the man it was made on. */
  const got = useRef<{ n: number; h: number; d: number } | null>(null);
  /** A swipe that waits for the catch. And a finish all alone: the step it was asked for, and whether SHOOT is down (thumb.ts `finishing`). */
  const later = useRef<{ w: Swipe; until: number; /** A circle for the throw off the glass, kept until he is near enough. */ glass?: true; /** The MOVE button by itself: the stick says which move. */ plain?: true } | null>(null);
  /** SHOOT is down and the ball is still on its way to him: until when it counts. */
  const early = useRef(0);
  const shootPress = () => {
    const s = onlineRef.current?.sim ?? sim.current;
    const me = s?.ents[s.ctrl[0]];
    if (s && me && sideRef.current === 0 && tooSoon(s, me)) early.current = performance.now() + KEEP.coming;
    else pad.current.shootDown();
  };
  const shootLift = () => {
    // (Let go before he had it: he has thought better of it.)
    if (early.current) early.current = 0;
    else pad.current.shootUp();
  };
  /** The MOVE button, tapped. */
  const plainMove = () => {
    const s = onlineRef.current?.sim ?? sim.current;
    const me = s?.ents[s.ctrl[0]];
    if (s && me && s.ball.holder === me.i && !canMove(s, me)) later.current = { w: "up", until: performance.now() + KEEP.move, plain: true };
    else pad.current.dribble();
  };
  const finish = useRef<{ n: number; down: boolean } | null>(null);
  const toRim = (me: Ent): [number, number] => {
    const [x, y] = [CT.rimX - me.x, CT.rimY - me.y];
    const d = Math.hypot(x, y) || 1;
    return [x / d, y / d];
  };
  const [duty, setDuty] = useState<Role>("");
  const [screen, setScreen] = useState(false);
  // Career, arcade: a shot is up and he can box out (bigman.ts).
  const [boxable, setBoxable] = useState<"" | "can" | "on">("");
  // Career: a man big enough that his screen is worth the gold, and his screen while it is on.
  const [big, setBig] = useState(false);
  const [screening, setScreening] = useState(false);
  /** Times each two-word how-to has been said (this visit). */
  const told = useRef({ seal: 0, pop: 0, at: 0 });
  // Career, arcade: a man behind him close in, to back down ("" nobody; bigman.ts).
  const [posts, setPosts] = useState<"" | "can" | "on">("");
  /** Career, once for each level: how long there is to shoot (it isn't the pros' 24). */
  const [toShoot, setToShoot] = useState("");
  const ran = useRef(-1);
  useEffect(() => {
    if (!toShoot) return;
    const t = setTimeout(() => setToShoot(""), 5000);
    return () => clearTimeout(t);
  }, [toShoot]);
  const chest = (e: Ent) => court.current?.project(e.x, e.y, e.pl.ht / 24) ?? null;
  const doSwipe = (w: Swipe | null, x = 0, y = 0) => {
    const s = onlineRef.current?.sim ?? sim.current;
    const f = swipe.current;
    if (!w || !s || !f) return;
    const me = s.ents[s.ctrl[sideRef.current]];
    if (!me) return;
    const role = roleOf(s, me, !!onlineRef.current?.career);
    const a = actFor(w, role, s, me, chest, f.x, f.y, !!onlineRef.current?.career, [x - f.x, y - f.y]);
    // (On its way to him: what he swipes now is for when he has it.)
    if (w === "spin" && role === "ball" && glassSoon(s, me)) (later.current = { w, until: performance.now() + 1500, glass: true });
    else if (w !== "tap" && coming(s, me)) (later.current = { w, until: performance.now() + KEEP.coming });
    // (Still in his last move: kept, and done as soon as it can be.)
    else if (a?.k === "move" && !canMove(s, me, a.kind)) later.current = { w, until: performance.now() + KEEP.move };
    else if (a) doAct(a, role, s, me);
  };
  /** Presses what a swipe, a tap or a flick of MOVE meant. */
  const doAct = (a: Act, role: Role, s: HoopSim, me: Ent) => {
    const p = pad.current;
    const l = a.k === "move" && a.kind === "spin" && s.arc?.rules.stunts && circles(s, me) ? "glass" : lessonOf(a, role);
    if (l) help.current?.did(l);
    if (a.k === "move") moved.current = performance.now();
    const floor = (way: [number, number]) => court.current?.steer(...way) ?? way;
    // (A move buzzes when he makes it, onEvents. Nothing buzzes for a press that did nothing.)
    if (a.k !== "move") buzz("light");
    if (a.k === "move") {
      const to = a.rim ? toRim(me) : a.way && floor(a.way);
      // He goes the way he was swiped, and then the stick has him again.
      if (to) p.stick(...to);
      p.dribble(a.kind, to?.[0]);
      if (to) pointRef.current(...thumb.current);
    } else if (a.k === "finish") {
      finish.current ??= { n: s.n, down: false };
    } else if (a.k === "board") {
      p.shootDown();
      p.shootUp();
    } else if (a.k === "slide") {
      p.stick(...floor(a.way));
      slide.current = s.n;
    } else if (a.k === "pass") p.pass(a.to);
    else if (a.k === "call") p.pass();
    else if (a.k === "cut") (p.dribble(), (cutAt.current = s.n));
    else if (a.k === "steal") p.steal();
    else if (a.k === "take") p.take(a.i);
    else p.contest();
  };
  const act = useRef(doAct);
  act.current = doAct;
  const swipeDown = (e: React.PointerEvent) => {
    if (swipe.current || !root.current) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const [x, y] = localXY(e.clientX, e.clientY, root.current.getBoundingClientRect());
    const f: NonNullable<(typeof swipe)["current"]> = { id: e.pointerId, x, y, read: new SwipeReader(performance.now(), x, y) };
    swipe.current = f;
  };
  const swipeMove = (e: React.PointerEvent) => {
    if (swipe.current?.id !== e.pointerId || !root.current) return;
    const [x, y] = localXY(e.clientX, e.clientY, root.current.getBoundingClientRect());
    doSwipe(swipe.current.read.move(x, y), x, y);
  };
  const swipeUp = (e: React.PointerEvent) => {
    if (swipe.current?.id !== e.pointerId || !root.current) return;
    const [x, y] = localXY(e.clientX, e.clientY, root.current.getBoundingClientRect());
    doSwipe(swipe.current.read.up(performance.now(), x, y), x, y);
    swipe.current = null;
  };
  /** The picture is held until then: a big moment, a twelfth of a second at most, and never with another phone in the game. */
  const hold = useRef(0);
  /** MOVE: a tap lets the stick pick the move, a flick asks for one. */
  const flick = useRef<{ id: number; x: number; y: number; wait: ReturnType<typeof setTimeout> } | null>(null);
  const flickDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const has = (() => {
      const m = onlineRef.current?.sim ?? sim.current;
      const b = m?.ball;
      return !!m && !!b && b.state === "held" && m.ents[b.holder]?.side === 0 && m.ents[b.holder]?.i === m.ctrl[0];
    })();
    if (!has) return pad.current.dribble();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (flick.current) clearTimeout(flick.current.wait);
    const fire = () => {
      if (!flick.current) return;
      flick.current = null;
      plainMove();
    };
    flick.current = { id: e.pointerId, x: e.clientX, y: e.clientY, wait: setTimeout(fire, 110) };
  };
  const flickMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const f = flick.current;
    if (!f || f.id !== e.pointerId) return;
    const [dx, dy] = localDelta(e.clientX - f.x, e.clientY - f.y);
    if (Math.hypot(dx, dy) < 14) return;
    clearTimeout(f.wait);
    flick.current = null;
    // (Arcade: the same three as the swipes.)
    if (clean) {
      const s = onlineRef.current?.sim ?? sim.current;
      const me = s?.ents[s.ctrl[0]];
      const a = s && me ? moveFor(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down", s, me) : null;
      const w = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
      if (a?.k === "move" && s && me && !canMove(s, me, a.kind)) later.current = { w, until: performance.now() + KEEP.move };
      else if (a && s && me) doAct(a, "ball", s, me);
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) pad.current.dribble(FLICKS.side, (court.current?.steer(dx, 0) ?? [dx])[0]);
    else pad.current.dribble(dy < 0 ? FLICKS.up : FLICKS.down);
  };
  const flickUp = () => {
    const f = flick.current;
    if (!f) return;
    clearTimeout(f.wait);
    flick.current = null;
    plainMove();
  };
  const meter = useRef<HTMLDivElement>(null);
  const meterFill = useRef<HTMLDivElement>(null);
  const meterGood = useRef<HTMLDivElement>(null);
  const meterBest = useRef<HTMLDivElement>(null);
  const meterHold = useRef(0);
  const shootBtn = useRef<HTMLButtonElement>(null);
  const smallBtn = useRef<HTMLButtonElement>(null);
  /** The arcade game's own cues (arcade-hud.tsx). Asked once, like everything behind the switch. */
  const [wants] = useState(arcadeOn);
  const arcade = online ? !!online.sim.arc : wants;
  const arc = useRef<ArcadeHudHandle>(null);
  const heat = useRef<(HTMLElement | null)[]>([null, null]);
  const heatBar = (t: 0 | 1) =>
    arcade && (
      <div className="nbp-heat">
        <div ref={(el) => void (heat.current[t] = el)} />
      </div>
    );

  // A new session whenever the shooter, the teams or the mode change.
  useEffect(() => {
    if (online) {
      sim.current = online.sim;
      seen.current = online.sim.events.length;
      return;
    }
    if (!who || !pack) return;
    const rules = arcade ? { arcade: { aim: true, ...(flowOn() ? { flow: true } : {}), ...(playsOn() ? { plays: true } : {}), ...(stuntsOn() ? { stunts: true } : {}), ...(guardOn() ? { guard: true } : {}), ...(readOn() ? { read: true } : {}), like: true }, byFt: true, lateWise: true } : {};
    theTeams(rosterOf(pack, mine).map((x) => x.n), rosterOf(pack, theirs).map((x) => x.n));
    sim.current =
      mode === "half"
        ? new HoopSim({ seed: freshSeed(), off: fiveOf(pack, mine), def: fiveOf(pack, theirs), mode: "half", ...rules })
        : mode === "game"
          ? new HoopSim({ seed: freshSeed(), off: [], teams: [rosterOf(pack, mine), rosterOf(pack, theirs)], mode: "game", quarter, human: [true, false], ease: LEVEL_EASE[prefs.level].ease, lift: [0, LEVEL_EASE[prefs.level].cpu], ...rules })
          : mode === "def"
          ? new HoopSim({ seed: freshSeed(), off: fiveOf(pack, theirs), def: fiveOf(pack, mine), mode: "half", human: [false, true], ...(arcade ? { ...rules, ease: LEVEL_EASE[prefs.level].ease } : {}) })
          : new HoopSim({ seed: freshSeed(), off: [who.pl], feed: true, spots: [[25, 24]] });
    seen.current = 0;
    setTally({ fga: 0, fgm: 0, tpa: 0, tpm: 0, run: 0 });
    setScore({ pts: 0, trips: 0 });
    setCall(null);
    setWord(null);
    setPlay("motion");
    setCover("man");
    setFinal(null);
    setRole(0);
  }, [who, pack, mode, mine, theirs, quarter, round, online?.sim]);

  /** Arcade: a clear screen. The score, his name and three buttons; plays behind one, settings in the pause menu, no numbers. */
  const clean = arcade && five;
  const swipes = clean && prefs.moves === "swipe";
  const [hand, setHand] = useState(false);
  // Somebody's very first game: the other five wait for his thumb (lib/rebuild/first-play.ts). Never online.
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    if (!hand) return;
    const t = setTimeout(() => setHand(false), 5000);
    return () => clearTimeout(t);
  }, [hand]);
  useEffect(() => setHand(false), [side]);
  // The tip about dribble moves goes away by itself once he has had the ball a while.
  const teaching = teach && five && !side && (clean || (!!lab && lab.low === "MOVE"));
  useEffect(() => {
    if (!teaching) return;
    const t = setTimeout(() => {
      setTeach(false);
      try {
        localStorage.setItem("bb-hoop-moves", "1");
      } catch {
        /* private mode */
      }
    }, clean ? 7000 : 12000);
    return () => clearTimeout(t);
  }, [teaching, clean]);

  // The 3D floor (three.js stays out of the main bundle).
  useEffect(() => {
    const floor = kits?.[0];
    if (!floor || lost > 2) return;
    setUp(false);
    startMounted();
    let dead = false;
    let made: Court3D | null = null;
    // (The last game's surface, if it is waiting: court-surface.ts.)
    const cv = courtCanvas(lost > 0);
    cv.className = "absolute inset-0 h-full w-full";
    canvas.current = cv;
    host.current?.appendChild(cv);
    const gone = (e: Event) => {
      e.preventDefault();
      if (dead) return;
      reportClientError(new Error(`Basketball court: the phone took the graphics away (${lost + 1})`));
      if (lost >= 2) setNo3d(true);
      setLost((n) => n + 1);
    };
    cv.addEventListener("webglcontextlost", gone);
    // The players' bodies come first: a court that starts without them shows everybody as somebody else.
    const bodies = Promise.all([loadAthletes("nba").catch(() => undefined), loadHero(2).catch(() => undefined), online?.sim.ents.some((e) => e.pl.look && !e.pl.far) ? loadHero(1).catch(() => undefined) : null]);
    const late = new Promise<void>((ok) => setTimeout(ok, 9000));
    import("./court3d").then(async (m) => {
      await Promise.race([Promise.all([bodies, m.arcadeReady(lost > 0)]), late]);
      // (The scene before a game asked for its few moves together with the bodies: a moment more for them, never long.)
      const more = introRef.current.needs();
      if (more) await Promise.race([more, new Promise<void>((ok) => setTimeout(ok, 600))]);
      if (dead) return;
      startStep(0.45);
      if (!m.canCourt()) return setNo3d(true);
      try {
        // (Alone on his phone the court goes up over two pictures, so neither stands still as long. Never against another phone.)
        if (arcadeOn() && inPortions("nba") && !otherPhone(online)) {
          const drop = m.courtFirst(cv, floor, lost > 0);
          await new Promise<void>((ok) => setTimeout(ok, 32));
          if (dead) return drop();
        }
        // Game night is in the arena; a shootaround is in the gym.
        made = new m.Court3D(cv, floor, mode === "shoot" || (online?.gym && arcadeOn()) ? undefined : kits?.[1], camPref, lost > 0);
        court.current = made;
        // (Said before its men are made: against somebody at another phone nothing is made later than it was.)
        made.twoPhones = otherPhone(online);
        startStep(0.6);
        // (Not up yet: its paints are built first, off the frame, and the loop below says when they are.)
      } catch (e) {
        reportClientError(e, { boundary: "basketball court" });
        setNo3d(true);
      }
    }, (e) => {
      reportClientError(e, { boundary: "basketball court download" });
      if (!dead) setFailed(true);
    });
    return () => {
      dead = true;
      cv.removeEventListener("webglcontextlost", gone);
      made?.dispose();
      if (!made) courtUnused(cv);
      if (court.current === made) court.current = null;
      cv.remove();
      if (canvas.current === cv) canvas.current = null;
    };
  }, [kits, lost, tries]);

  const pad = useRef<Pad>(null as unknown as Pad);
  pad.current = online?.pad ?? {
    stick: (dx, dy) => sim.current?.stick(tmRef.current, dx, dy),
    shootDown: () => sim.current?.shootDown(tmRef.current),
    shootUp: () => sim.current?.shootUp(tmRef.current),
    pass: (to = -1) => sim.current?.pass(tmRef.current, to),
    dribble: (kind, lr) => sim.current?.dribble(tmRef.current, kind, lr),
    callPlay: (p) => sim.current?.callPlay(tmRef.current, p),
    contest: () => sim.current?.contest(tmRef.current),
    steal: () => sim.current?.steal(tmRef.current),
    swap: () => sim.current?.swap(tmRef.current),
    take: (i) => sim.current?.take(tmRef.current, i),
    callCover: (c) => sim.current?.callCover(tmRef.current, c),
  };
  const checkWas = useRef(false);
  const callWas = useRef(0);
  const flatRef = useRef(false);
  /** The court that has been drawn at least once. */
  const drew = useRef<unknown>(null);
  flatRef.current = no3d;
  const gearRef = useRef(false);
  // (Halftime: the game stands until he has seen the card.)
  const [half, setHalf] = useState<Half | null>(null);
  const halfRef = useRef(false);
  gearRef.current = gear;
  const onlineRef = useRef(online);
  onlineRef.current = online;

  const buzz = useCallback((k: Parameters<typeof haptic>[0]) => void (buzzOn.current && haptic(k)), []);
  buzzOn.current = prefs.buzz;
  useEffect(() => {
    setGameSound(prefs.sound);
    return () => crowdBed(false);
  }, [prefs.sound]);

  // The arcade look has its own ears (gameday/audio/): what is heard, from where and how loud. One for each kind of court.
  const ears = useRef<{ of: Mode; on: HoopHearing } | null>(null);
  if (arcadeOn() && ears.current?.of !== mode) ears.current = { of: mode, on: new HoopHearing({ crowd: five && !online?.gym }) };

  /** Park: his man on the court, whichever end he is at. */
  const mineAt = useRef(-1);
  const onEvents = useCallback((s: HoopSim, evs: Ev[]) => {
    ears.current?.on.events(s, evs);
    // (Park: its own words, only for what he did or what was done to him: park-calls.ts. "HE FAKED YOU" below needs who jumped, and stays.)
    const say = (w: { id: number; text: string; good: boolean; high?: boolean }) => {
      if (!s.park || w.text === "HE FAKED YOU") setWord(w);
    };
    for (const ev of evs) {
      if (s.park && mineAt.current >= 0) {
        const called = parkCall(ev, { me: mineAt.current, ours: sideRef.current === 0, solo: s.ents.length === 2, team: myTeamRef.current, name: (i) => surname(s.ents[i]!.pl.n).toUpperCase(), later: !!s.arc?.rules.ahead, ally: (i) => s.ents[i]?.team === myTeamRef.current });
        if (called) setWord({ id: ev.n, ...called });
        // (After a shot of his, or of the man he guards: was somebody on him? Small, over the shooter.)
        if (ev.k === "release" && (ev.e === mineAt.current || s.ents[ev.e]?.man === mineAt.current)) {
          const was = afterShot((ev as { con?: number }).con);
          if (was) setMateSays({ id: ev.n, who: ev.e, text: was });
        }
        // (His hand went up on time: said at once, where he is looking, and his man's bar gets a push.)
        if (ev.k === "hand" && ev.by === mineAt.current) {
          buzz("light");
          foeBar.current?.push();
          setMateSays({ id: ev.n, who: ev.e, text: "On time" });
        }
        const his = mateCall(ev, { me: mineAt.current, team: myTeamRef.current }, (i) => s.ents[i]?.team);
        if (his) setMateSays({ id: ev.n, ...his });
      }
      // (Five on five and career: his hand went up on time, small, over the shooter. arcade.ts `guard`.)
      if (!s.park && ev.k === "hand" && ev.by === s.ctrl[1] && sideRef.current === 1) buzz("light"), setMateSays({ id: ev.n, who: ev.e, text: "On time" });
      if (!ears.current) hear(s, ev, s.game ? 0 : 0);
      if (ev.k === "release" && ev.auto) continue;
      if (ev.k === "release") {
        const e = s.ents[ev.e]!;
        buzz(ev.grade === "perfect" ? "medium" : "light");
        setTip(false);
        if (ev.perfect && e.team === myTeamRef.current) say({ id: ev.n, text: "PERFECT", good: true });
        if (meter.current && ev.e === s.ctrl[0]) meter.current.dataset["grade"] = ev.grade;
        if (ev.e === s.ctrl[sideRef.current]) help.current?.did("shoot");
        setCall({ id: ev.n, grade: ev.grade, made: null, line: `${spotName(e.x, e.y)} · ${Math.round(ev.chance * 100)}% look` });
      } else if (ev.k === "make" || ev.k === "miss") {
        const made = ev.k === "make";
        const call = ev.k === "make" ? ev.call : undefined;
        const ours = s.ents[ev.e]?.team === myTeamRef.current;
        // (Arcade: as strong as it was, and only his own team's.)
        if (made && !call) buzz("success");
        else if (made && ours) buzz(call === "layup" || call === "roll" ? "light" : call === "jumper" ? "medium" : "heavy");
        // The picture is held for a twelfth of a second at the most: never with another phone in the game.
        if (ours && (call === "perfect" || call === "over") && (!onlineRef.current || onlineRef.current.alone)) hold.current = performance.now() + (call === "over" ? 90 : 75);
        const all = s.side(0).reduce((a, e) => ({ fga: a.fga + e.st.fga, fgm: a.fgm + e.st.fgm, tpa: a.tpa + e.st.tpa, tpm: a.tpm + e.st.tpm }), { fga: 0, fgm: 0, tpa: 0, tpm: 0 });
        setTally((t) => ({ ...all, run: made ? t.run + 1 : 0 }));
        setCall((c) => (c ? { ...c, made } : c));
        // (Arcade: a word only for what is rare. A basket is seen, heard and felt.)
        if (s.arc) {
          const under = ev.k === "make" && call === "over" ? surname(s.ents[ev.under!]!.pl.n).toUpperCase() : "";
          const said = ev.k !== "make" ? "" : ev.glass ? "OFF THE GLASS" : ev.oop ? "ALLEY-OOP" : under ? (under === "YOU" ? "HE DUNKED ON YOU" : `POSTERIZED ${under}`) : call === "perfect" && !s.park ? "PERFECT" : "";
          if (said && s.mode === "half") say({ id: ev.n, text: said, good: ours });
        } else if (s.mode === "half") say({ id: ev.n, text: made ? (ev.over !== undefined ? `POSTERIZED ${surname(s.ents[ev.over]!.pl.n).toUpperCase()}` : ev.glass ? "OFF THE GLASS" : ev.oop ? "ALLEY-OOP" : ev.kind === "dunk" ? "SLAM DUNK" : ev.pts === 3 ? "FOR THREE" : `${ev.pts} POINTS`) : (sideRef.current === 1) ? "STOP" : "NO GOOD", good: made !== (sideRef.current === 1) });
      } else if (ev.k === "hot") {
        if (!ev.on) continue;
        buzz("success");
        const hot = surname(s.ents[ev.e]!.pl.n).toUpperCase();
        // (Park's stand-in is called You.)
        say({ id: ev.n, text: hot === "YOU" ? "YOU'RE ON FIRE" : `${hot} IS ON FIRE`, good: sideRef.current === 0 });
      } else if (ev.k === "steal") {
        buzz("warning");
        say({ id: ev.n, text: `${ev.how === "pass" ? "PICKED OFF" : "STRIPPED"} · ${surname(s.ents[ev.by]!.pl.n)}`, good: (sideRef.current === 1) });
      } else if (ev.k === "block") {
        buzz("warning");
        say({ id: ev.n, text: `${ev.how === "pin" ? "PINNED IT" : ev.chase ? "CHASED DOWN" : ev.how === "reject" ? "REJECTED" : "BLOCKED"} · ${surname(s.ents[ev.by]!.pl.n)}`, good: (sideRef.current === 1) });
      } else if (ev.k === "clock") {
        buzz("warning");
        say({ id: ev.n, text: ev.lost ? "LOST IT OUT OF BOUNDS" : "SHOT CLOCK", good: (sideRef.current === 1) });
      } else if (ev.k === "move" && ev.e === s.ctrl[0] && sideRef.current === 0) {
        // (Arcade: what his thumb just did, small and by him, until he knows it.)
        if (s.arc && performance.now() - moved.current < 900) {
          moved.current = -9999;
          // (Out of the post the same move is two things to him.)
          if (s.ents[ev.e]!.post === "dropstep") help.current?.note("Drop step");
          else help.current?.named(ev.move);
        }
        const won = ev.timed && ev.beat >= 12;
        buzz(won ? "medium" : "light");
        if (s.arc) {
          // (Park's B: said when he is really past him, not when the move is made.)
          if (s.arc.rules.ahead) got.current = { n: ev.n, h: ev.e, d: s.ents[ev.e]!.man };
          else if (won) say({ id: ev.n, text: "BEAT HIM", good: true });
          continue;
        }
        say({ id: ev.n, text: won ? (ev.beat >= 24 ? "BROKE HIS ANKLES" : `${MOVE_NAME[ev.move].toUpperCase()} · BEAT HIM`) : MOVE_NAME[ev.move].toUpperCase(), good: won });
      } else if (ev.k === "down") {
        // (A stumble says nothing by itself: the move has its own word. Nor does somebody else's.)
        const by = s.ents[ev.by]?.team === myTeamRef.current;
        if (ev.how === "stumble") continue;
        buzz(by ? "success" : "warning");
        if (!onlineRef.current || onlineRef.current.alone) hold.current = performance.now() + 80;
        const who = surname(s.ents[ev.e]!.pl.n).toUpperCase();
        say({ id: ev.n, text: ev.how === "ankles" ? (by ? `BROKE ${who}'S ANKLES` : ev.e === s.ctrl[1] ? "HE DROPPED YOU" : `${who} IS DOWN`) : by ? `LAID ${who} OUT` : `${who} GOT DUNKED ON`, good: by });
      } else if (ev.k === "chase") {
        if (ev.on === s.ctrl[0] && sideRef.current === 0) buzz("light");
      } else if (ev.k === "lob" && (ev.how === "blown" || ev.how === "tipped")) {
        buzz("warning");
        const ours = s.ents[ev.e]?.team === myTeamRef.current;
        say({ id: ev.n, text: ev.how === "tipped" ? "BROKEN UP" : "OFF HIS HANDS", good: !ours });
      } else if (ev.k === "dive") {
        say({ id: ev.n, text: ev.ok ? `${surname(s.ents[ev.e]!.pl.n).toUpperCase()} DIVES FOR IT` : "COULDN'T GET IT", good: ev.ok === (s.ents[ev.e]?.team === myTeamRef.current) });
      } else if (ev.k === "tired") {
        if (s.park && ev.e !== mineAt.current) continue;
        buzz("warning");
        // (By him, small: across the middle it was over the men under the basket.)
        help.current?.note("Heavy legs");
      } else if (ev.k === "charge") {
        buzz("warning");
        say({ id: ev.n, text: `CHARGE · ${surname(s.ents[ev.by]!.pl.n)}`, good: s.ents[ev.by]?.team === myTeamRef.current });
      } else if (ev.k === "answer") {
        help.current?.note(["Covered", "Too tight", "He kept it"][ev.why]!);
      } else if (ev.k === "box") {
        buzz(ev.how === "got" ? "medium" : "warning");
        help.current?.note({ got: "You've got him", late: "Too late", far: "Too far", strong: "He's stronger", slipped: "He got around you" }[ev.how]);
      } else if (ev.k === "screen") {
        buzz(ev.how === "hit" ? "medium" : "light");
        // (The first times, how to get the other one: lean away from the basket to pop.)
        const pop = ev.how === "set" && told.current.pop < 3 && ++told.current.pop > 0;
        help.current?.note(pop ? "Lean out: pop" : { set: "Screen set", hit: "Good screen", roll: "Roll", pop: "Pop" }[ev.how]);
      } else if (ev.k === "wall") {
        const mine = s.ents[ev.by]?.side === 1 && sideRef.current === 1;
        buzz("medium");
        say({ id: ev.n, text: mine ? "SHUT DOWN" : "CUT OFF", good: mine });
      } else if (ev.k === "tip" && ev.by === s.ctrl[1]) {
        buzz("medium");
        say({ id: ev.n, text: "TIPPED", good: sideRef.current === 1 });
      } else if (ev.k === "show" && s.ents[s.ctrl[1]]?.jump) {
        say({ id: ev.n, text: "HE FAKED YOU", good: false });
      } else if (ev.k === "fire") {
        buzz("success");
        say({ id: ev.n, text: ev.team === myTeamRef.current ? "YOU'RE ON FIRE" : "THEY'RE ON FIRE", good: ev.team === myTeamRef.current });
      } else if (ev.k === "move" && s.arc && sideRef.current === 1 && ev.beat >= 24 && !s.arc.rules.plays && s.ents[s.ctrl[1]]?.i === s.ents[ev.e]?.man) {
        say({ id: ev.n, text: "HE LOST YOU", good: false });
      } else if (ev.k === "reach" && !ev.ok && ev.e === s.ctrl[1] && (sideRef.current === 1)) {
        say({ id: ev.n, text: s.arc ? (ev.timed ? "HE HUNG ON" : s.park ? "EARLY" : "TOO SOON") : "REACHED", good: false });
      } else if (ev.k === "reb" && ev.off) {
        say({ id: ev.n, text: `OFFENSIVE REBOUND · ${surname(s.ents[ev.e]!.pl.n)}`, good: !(sideRef.current === 1) });
      } else if (ev.k === "foul") {
        buzz("warning");
        say({ id: ev.n, text: `${arcadeOn() && ev.why ? FOUL_WHY[ev.why] : "FOUL"} · ${surname(s.ents[ev.by]!.pl.n)}${ev.shots ? ` · ${ev.shots} ${ev.shots === 1 ? "shot" : "shots"}` : ""}`, good: !(sideRef.current === 1), high: arcadeOn() && ev.shots > 0 });
      } else if (ev.k === "ft") {
        say({ id: ev.n, text: ev.made ? "GOOD" : "MISSED", good: ev.made !== (sideRef.current === 1) });
      } else if (ev.k === "period") {
        // Arcade: what a horn means is asked in one place (horn.ts). Halftime has its card in a game one plays by hand.
        const o = onlineRef.current, h = arcadeOn() ? hornOf(ev, s, o) : null;
        if (h?.half) {
          halfRef.current = true;
          setHalf(hoopHalf(s, sideRef.current, [kitsRef.current?.[0].ab ?? "", kitsRef.current?.[1].ab ?? ""], [kitsRef.current?.[0].c ?? "#888", kitsRef.current?.[1].c ?? "#888"], o?.before?.()));
        }
        const words = h ? h.say : quarterWord(ev.q);
        if (words) say({ id: ev.n, text: words, good: true });
      } else if (ev.k === "final" && !onlineRef.current?.quiet) {
        const f = onlineRef.current ? onlineRef.current.final() : s.final();
        const top = (ls: typeof f.hl) => [...ls].sort((a, b) => b.pts - a.pts).slice(0, 3).map((l) => `${surname(l.n)} ${l.pts} pts, ${l.orb + l.drb} reb, ${l.ast} ast`);
        setFinal({ hs: f.hs, as: f.as, ot: f.ot, lines: [top(f.hl), top(f.al)] });
      } else if (ev.k === "cover") setCover(ev.cover);
      else if (ev.k === "play") setPlay(ev.play);
      else if (ev.k === "trip") {
        setPlay("motion");
        setScore({ pts: s.pts[0], trips: s.trips - 1 });
      }
    }
  }, [buzz]);

  useEffect(() => {
    const w = (report.current = watchScreen(() => ((s) => `Basketball, ${s?.park ? (s.park.rules.run ? "one on one" : "Park") : mode === "shoot" ? "shootaround" : onlineRef.current ? "game" : "practice"}`)(sim.current), () => court.current?.facts() ?? {}));
    return () => w.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The loop: fixed game steps, one drawn frame.
  useEffect(() => {
    if (!kits) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let readAt = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      // (A busy phone can stamp the first frame a hair before the loop began.)
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      const s = sim.current;
      const box = root.current;
      if (!s || !box) return;
      const c = court.current;
      const w = box.clientWidth;
      const h = box.clientHeight;
      const o = onlineRef.current;
      // Whatever moved the screen around, the court being drawn is the one on it.
      if (canvas.current && host.current && canvas.current.parentNode !== host.current) host.current.appendChild(canvas.current);
      if (c && canvas.current && (canvas.current.dataset["w"] !== String(w) || canvas.current.dataset["h"] !== String(h))) {
        canvas.current.dataset["w"] = String(w);
        canvas.current.dataset["h"] = String(h);
        c.resize(w, h);
      }
      // The first time a place is opened its paints are built before anything is drawn: the game waits, the page doesn't freeze.
      if (c && !c.built(s, kits)) return startStep(0.7);
      // (Said a picture late: the first one is still to be drawn here, and that is the longest of all. Only after it is there something to see.)
      if (flatRef.current || (c && drew.current === c)) startUp();
      drew.current = c;
      if (c && shownCourt.current !== c) {
        shownCourt.current = c;
        setUp(true);
        report.current?.up();
      }
      if (c) report.current?.frame(now);
      // Before the tip: the scene is drawn instead of the game, which hasn't taken a step yet.
      if (c) {
        const was = introRef.current.showing();
        const on = introRef.current.frame(c, isPaused() ? 0 : dt, s.n > 0 || !!gearRef.current || !c.canStage, () => (s.game && MOVES.every((m) => has(m, "nba")) ? withWords(basketballShow(s, o?.opening?.quarter), s, o?.opening) : null), (shot, cam, cut) => c.before(shot, kits, isPaused() ? 0 : dt, cam!, cut));
        if (on) return;
        if (was) c.sceneOver();
      }
      // Career: his last home game, and he goes.
      const goes = o?.leaves;
      if (goes && !c?.canStage) goes.done();
      if (c && leaving.current.frame(c.canStage ? goes : null, c, isPaused() ? 0 : dt, () => (sfx.cheer(true), basketballLeaves(s, goes!.id, o!.team, goes!.him(), (host.current?.offsetWidth ?? 844) / (host.current?.offsetHeight || 390))), (shot, cam, cut) => c.before(shot, kits, isPaused() ? 0 : dt, cam, cut), () => goes!.done())) return;
      // Career, on the bench.
      const scene = o?.cut ?? o?.aside;
      const sat = c?.canStage ? scene : undefined;
      // (No picture for it on this phone: it goes ahead as the plain one.)
      if (scene && ((c && !sat) || flatRef.current)) scene.seen(false);
      if (c && !sat) {
        const w = o?.waiting?.() ?? null;
        const pl = w ? s.rosters[w.team].find((p) => p.id === w.id) : undefined;
        if (!w || !pl) c.guest = null;
        else {
          const g = atTable(w.team, pl, s.offTeam === 1);
          if (c.guest?.pl !== pl || c.guest.z !== g.z) c.guest = g;
        }
      }
      // (The sitting moves may still be on their way: the plain bench is shown until they are here, or for good if they are late.)
      if (sat && !("k" in sat) && bench.current?.key !== sat.key && !canSit() && (benchWait.current += dt) < 3) {
        c?.frame(s, kits, dt, s.handler()?.i ?? 0);
        return;
      }
      if (c && sat) {
        let b = bench.current;
        if (b?.key !== sat.key) bench.current = b = { key: sat.key, shot: "k" in sat ? cutShow(s, sat, (g) => (c.guest = g)) : (c.guest = null, benchShow(s, sat)), t: -1 };
        const shot = b.shot;
        if (!shot) sat.seen(false);
        if (shot) {
          const t = "k" in sat ? sat.t() : sat.u() * sat.T;
          const cut = b.t < 0;
          // (Skipped ahead: he is picked up at the table, not run there.)
          shot.step(t);
          c.before(shot, kits, isPaused() ? 0 : dt, shot.cam(t)!, cut);
          if (!cut) for (const q of shot.cues) if (q.at > b.t && q.at <= t && (t - b.t < 0.5 || q === shot.cues.at(-1))) c.cue(q.id, q.move, q);
          b.t = t;
          if (cut) sat.seen(true);
          return;
        }
      } else if (bench.current) {
        if (bench.current.shot) c?.sceneOver();
        bench.current = null;
      }
      if (onlineRef.current) onlineRef.current.frame((now < hold.current && onlineRef.current.alone) || halfRef.current ? 0 : dt, !!c || flatRef.current);
      // (Arcade: nothing is played behind the loading screen. The scene before a game needs a game that hasn't begun.)
      else if (!isPaused() && !gearRef.current && !halfRef.current && (c || !arcade || flatRef.current)) {
        // Keyboard, for a desk.
        if (stickId.current === null && keys.current.size) {
          const k = keys.current;
          pointRef.current((k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0), (k.has("s") || k.has("arrowdown") ? 1 : 0) - (k.has("w") || k.has("arrowup") ? 1 : 0));
        }
        if (first.on && keys.current.size) thumbMoved();
        const waits = open === "game" && waitsForHim(now, !!c && s.phase === "live" && s.ball.state === "held" && s.ball.holder === s.ctrl[0]);
        waitingRef.current = waits;
        setWaiting(waits);
        acc = now < hold.current || waits ? 0 : acc + dt;
        let n = 0;
        while (acc >= STEP && n++ < 6) {
          s.step();
          acc -= STEP;
        }
        if (acc > STEP) acc = 0;
      }
      if (s.events.length > seen.current) {
        const fresh = s.events.slice(seen.current);
        seen.current = s.events.length;
        if (c) c.twoPhones = arcadeOn() ? otherPhone(onlineRef.current) : !!onlineRef.current && !onlineRef.current.career;
        c?.events(s, fresh);
        onEvents(s, fresh);
      }
      const nowRole: 0 | 1 = s.game ? (s.offTeam === myTeamRef.current ? 0 : 1) : sideRef.current;
      if (s.game && nowRole !== sideRef.current) setRole(nowRole);
      const me = s.ents[s.ctrl[nowRole]] ?? s.ents[0]!;
      if (s.park && s.ents[s.ctrl[nowRole]]?.team === myTeamRef.current) mineAt.current = me.i;
      if (c) c.nextIn = onlineRef.current?.nextIn?.() ?? null;
      if (c) c.under = onlineRef.current?.under?.() ?? null;
      const end = onlineRef.current?.ending?.() ?? null;
      if (c) c.ending = end;
      // (Whatever was still being called belongs to the game: the end is seen without a word over it.)
      if (end && ended.current !== end) (setWord(null), setCall(null), setMateSays(null));
      ended.current = end;
      c?.frame(s, kits, now < hold.current ? 0.0001 : dt, me.i);
      // The swipe has had its moment: the stick has him again.
      if (slide.current >= 0 && (slideOver(s, slide.current) || nowRole === 0)) {
        slide.current = -1;
        pointRef.current(...thumb.current);
      }
      if (cutAt.current >= 0) {
        const m = s.ents[s.ctrl[sideRef.current]];
        const to = m ? cutWay(s, m, cutAt.current, !!(thumb.current[0] || thumb.current[1])) : null;
        if (to) pad.current.stick(...to);
        else (cutAt.current = -1), pointRef.current(...thumb.current);
      }
      const g = got.current;
      if (g) {
        const [h, d] = [s.ents[g.h], s.ents[g.d]];
        if (!h || !d || s.n - g.n > 60 || s.phase !== "live" || s.ball.holder !== g.h || h.side === d.side || d.down) got.current = null;
        else if (isPast(h, d)) (got.current = null), setWord({ id: s.n, text: "BEAT HIM", good: true });
      }
      const wait = later.current;
      if (wait && (now > wait.until || (wait.glass && !glassSoon(s, me) && !circles(s, me)))) later.current = null;
      else if (wait && roleOf(s, me, !!onlineRef.current?.career) === "ball" && s.ball.holder === me.i && me.act === "idle" && (!wait.glass || circles(s, me))) {
        const a = wait.plain || wait.w === "tap" ? null : moveFor(wait.w, s, me);
        if (canMove(s, me, a?.k === "move" ? a.kind : undefined)) {
          later.current = null;
          if (wait.plain) pad.current.dribble();
          else if (a) act.current(a, "ball", s, me);
        }
      }
      if (early.current && (now > early.current || (s.ball.state === "held" && s.ball.holder === me.i && me.act === "idle"))) {
        if (now <= early.current) pad.current.shootDown();
        early.current = 0;
      }
      // All alone: he keeps going at it and goes up when he is there.
      const f = finish.current;
      if (f) {
        const go = finishing(s, me, f.n, f.down);
        if (go === "up") pad.current.shootDown(), (f.down = true), (f.n = s.n);
        else if (go === "go" || !go) {
          if (go) pad.current.shootUp();
          finish.current = null;
          pointRef.current(...thumb.current);
        } else if (!f.down) pad.current.stick(...toRim(me));
      }
      // The camera is on its way round: keep him going where the thumb points on the screen.
      if (c && (c.swinging || swung.current)) {
        if (thumb.current[0] || thumb.current[1]) pointRef.current(...thumb.current);
        swung.current = c.swinging;
      }
      const bounces = c?.takeBounces() ?? 0;
      if (ears.current) ears.current.on.frame(s, me.i, dt, { seen: c ? (x, y, z) => c.project(x, y, z) : undefined, w, bounces, fell: c?.fell, feet: c?.feetOf(me.i) ?? -1, hits: c?.hits(), paused: isPaused() || !!gearRef.current });
      else if (bounces > 0) hoopSfx.dribble();
      if (c && tag.current) {
        const p = arcade ? c.youAt(me) : c.headOf(me);
        tag.current.style.transform = p ? `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -100%)` : "translate(-999px,-999px)";
      }
      // The arcade game: the buttons light for what he can do, and an arrow says which way the ball is going.
      if (s.arc) arc.current?.frame(s, me, c, { big: shootBtn.current, small: smallBtn.current, heat: heat.current }, () => buzz("light"));
      // What he has to do before he may shoot, at the nearest place to do it.
      if (backAt.current) {
        const a = Math.atan2(me.x - CT.rimX, Math.max(6, me.y - CT.rimY)), r = CT.arc + 2.5;
        const p = c?.project(CT.rimX + Math.sin(a) * r, CT.rimY + Math.cos(a) * r, 0);
        const box = root.current;
        if (p && box) backAt.current.style.transform = `translate(${Math.min(box.clientWidth - 90, Math.max(90, p[0])).toFixed(0)}px, ${Math.min(box.clientHeight - 30, Math.max(120, p[1])).toFixed(0)}px) translate(-50%, -50%)`;
      }
      const man = s.ents[mateIs.current], over = man && mateAt.current ? c?.project(man.x, man.y, man.pl.ht / 12 - 0.4) : null;
      if (over && mateAt.current) mateAt.current.style.transform = `translate(${over[0].toFixed(0)}px, ${Math.max(20, over[1]).toFixed(0)}px) translate(-50%, -100%)`;
      if (s.arc && c) help.current?.frame(s, me, roleOf(s, me, !!onlineRef.current?.career), c, now, waitingRef.current);
      // The shot meter beside him: fills while SHOOT is held, the bands are where to let go.
      const mt = meter.current;
      if (mt) {
        const sh = me.shot;
        const live = !!sh && !sh.auto && sh.rel < 0 && me.side === 0;
        if (live && sh) {
          // The gold band always sits at the same height on the bar, whatever the shot, so the thumb learns one spot.
          const span = sh.ideal / 0.76;
          const at = (v: number) => `${clamp01(v / span) * 100}%`;
          // (Park: just what counts, however thin it is, and as it is this moment: a man on him makes it smaller. gold.ts)
          const top = sh.ideal + (sh.gold?.mid ?? 0), half = sh.gold ? sh.pw : Math.max(sh.pw, 1.2);
          const off = Math.abs(sh.t - top);
          const zone = (sh.gold ? off < half : off <= half) ? "best" : off <= sh.gw ? "good" : sh.t > sh.ideal ? "late" : "";
          if (mt.style.opacity !== "1") setWord((w) => (w?.high ? null : w));
          mt.style.opacity = "1";
          mt.dataset["grade"] = "";
          if (mt.dataset["in"] !== zone) {
            mt.dataset["in"] = zone;
            if (shootBtn.current && !s.park) shootBtn.current.dataset["in"] = zone;
            // A tick in the thumb the moment the bar reaches gold.
            if (zone === "best") buzz("light");
          }
          // (Park: the button fills up to the gold as the bar does, and is gold only then. arcade-hud.tsx.)
          if (s.park && shootBtn.current) {
            const to = top - half, is = zone === "best" || zone === "late" ? zone : sh.t < sh.ideal ? "soon" : "";
            if (is === "soon") setSoon(shootBtn.current, soonFill(to - sh.t, to));
            if (shootBtn.current.dataset["in"] !== is) shootBtn.current.dataset["in"] = is;
          }
          meterFill.current!.style.height = at(sh.t);
          meterGood.current!.style.bottom = at(top - sh.gw);
          meterGood.current!.style.height = at(sh.gw * 2);
          meterBest.current!.style.bottom = at(top - half);
          meterBest.current!.style.height = at(half * 2);
          // (The gold, Park's and five on five's and career's: the same numbers on a bar that can be read, and what a man on him has taken, hollow. shot-bar.tsx.)
          if (s.park || sh.gold) {
            const look = lookOf(sh);
            meterFill.current!.style.height = `${(look.fill * 100).toFixed(2)}%`;
            lay(meterGood.current, look.edge), lay(meterBest.current, look.gold), lay(meterWas.current, look.was);
          } else if (meterWas.current) meterWas.current.style.opacity = "0";
          meterHold.current = now;
        } else {
          if (shootBtn.current && shootBtn.current.dataset["in"] && !(s.arc && (me.side === 1 || lobLight(s, me)))) shootBtn.current.dataset["in"] = "";
          if (now - meterHold.current > 700) mt.style.opacity = "0";
        }
      }
      // (Park: the man he guards goes up. The same bar beside him, on the side where he isn't, and never under his own right thumb.)
      if (s.park && c && foeBar.current) {
        const foe = me.side === 1 ? s.ents[me.man] : undefined, fs = foe?.shot, on = !!foe && !!fs && fs.rel < 0 && fs.kind !== "dunk" && fs.kind !== "ft" && foe.side === 0;
        const p = on ? c.project(foe.x, foe.y, foe.pl.ht / 24) : null;
        if (!on) foeLeft.current = null;
        else if (p && foeLeft.current === null) foeLeft.current = (c.project(me.x, me.y, 3)?.[0] ?? 0) > p[0] || p[0] > w - 260;
        foeBar.current.draw(on && p ? lookOf(fs) : null, p?.[0] ?? 0, p?.[1] ?? 0, !!foeLeft.current, now);
      }
      if (now - readAt > 160) {
        readAt = now;
        const r = s.peek(me);
        const man = s.ents[me.man];
        const hasIt = me.side === 0 && s.ball.state === "held" && s.ball.holder === me.i && s.phase === "live";
        // (Park: nothing to finish until the ball has been taken back; the button says so itself.)
        setFin(s.park && !s.park.clear ? "" : hasIt && r.kind === "dunk" ? "DUNK" : hasIt && r.kind === "layup" ? "LAY-UP" : "");
        setRead(me.side === 1 ? (man ? `Guarding ${surname(man.pl.n)}` : "") : `${spotName(me.x, me.y)} · ${Math.round(r.base * 100)}%`);
        if (s.phase === "ft" && me.side === 0) setRead(`Free throw · ${Math.round((0.474 + (me.pl.a.ft - 35) * 0.00746) * 100)}%`);
        setLoose(s.loose());
        // (Not behind the card before a shift: the game has to be moving.)
        const moving = s.n > ran.current && ran.current >= 0;
        ran.current = s.n;
        if (moving && s.arc && s.career && s.phase === "live") {
          const say = clockRule(s.career.level);
          if (say) setToShoot(say);
        }
        const now3 = roleOf(s, me, !!onlineRef.current?.career);
        setDuty(now3);
        setScreen(!!s.arc && canScreen(s, me, now3));
        setBoxable(bigOn(s) && s.loose() && s.phase === "live" ? (s.myBox ? "on" : "can") : "");
        setBig(me.pl.ht >= 79);
        setScreening(!!s.myScreen);
        // How to seal him, the first times it could be had: stand still with him behind you, and call.
        if (told.current.seal < 3 && s.n - told.current.at > 600 && me.stance !== "seal" && me.pl.ht >= 79 && sealed(s, me)) {
          told.current.seal++;
          told.current.at = s.n;
          help.current?.note("Call: seal him");
        }
        setPosts(s.post?.e === me.i ? "on" : canPost(s, me) ? "can" : "");
        const cl = onlineRef.current?.career?.() ?? null;
        setLab((was) => (was?.big === cl?.big && was?.top === cl?.top && was?.low === cl?.low && was?.cards === cl?.cards ? was : cl));
        // (Park: the check is over and the ball is live. He should feel it.)
        if (s.park) {
          const checking = !!s.park.check;
          if (checkWas.current && !checking && s.phase === "live") {
            buzz("medium");
            // (Arcade: the ball going from hand to hand is what is heard, and nothing knocks.)
            if (!ears.current) sfx.tick();
          }
          checkWas.current = checking;
          // (A friend in the squad has just called for the ball: a short sound for the others.)
          let last = 0;
          for (const i of s.park.people) if (i !== me.i && s.ents[i]!.team === me.team) last = Math.max(last, s.park.calls.get(i) ?? 0);
          if (last > callWas.current && s.n - last < 30) ears.current ? ears.current.on.calls() : sfx.tick();
          callWas.current = last;
        }
        // (The park has no clock: what it is played to, and when the next basket can win it. `q` 0 says so to the board.)
        if (s.park) setBoard({ h: s.score[0], a: s.score[1], q: 0, t: parkBoard(s) });
        else if (s.game) setBoard({ h: s.score[0], a: s.score[1], q: s.q, t: clockText(s.gclock) });
        // (Both clocks on the board run at one speed. In a stretch the game clock goes double, so the shot clock counts 24 down as fast.)
        const P = pace.current;
        if (s.clock > P.last) P.rate = s.arc?.rules.clock && !s.arc.rules.flow && s.gclock > 24 * HZ ? s.arc.rules.clock : 1;
        P.last = s.clock;
        // (With less left in the period than on the shot clock there is only one clock to watch.)
        // (Park: nothing to count until the ball has been taken back.)
        const only = (s.arc && s.game && s.gclock <= s.clock) || (!!s.park && !s.park.clear);
        setClock(only ? 0 : Math.max(0, Math.ceil((s.clock * P.rate) / HZ)));
        if (court.current) court.current.shotClock = only ? "" : String(Math.max(0, Math.ceil((s.clock * P.rate) / HZ)));
        // (The same number as on the board, from about four or five real seconds before the end.)
        const left5 = s.arc && s.phase === "live" && !s.loose() && s.ball.state !== "shot" && s.ball.state !== "net" ? Math.ceil(Math.min(s.clock * P.rate, s.game ? s.gclock : Infinity) / HZ) : 0;
        const now5 = left5 > 0 && left5 <= (s.clockRate() > 1 ? 8 : 5) ? left5 : 0;
        setLate((was) => {
          // (His own team's, in a career game: louder, so he hears it with his eyes on the floor.)
          if (ears.current) ears.current.on.count(now5, me.side === 0);
          else if (now5 && now5 !== was) (onlineRef.current?.career && me.side === 0 ? sfx.clock() : sfx.tick());
          return now5;
        });
        setLateMine(!!onlineRef.current?.career && me.side === 0);
        setWho2(surname(me.pl.n));
        const a = me.pl.a;
        const nr: [number, number, number] = me.side === 1 ? [a.stl, a.pdf, 0] : [a.pas, a.hnd, 0];
        setRate((was) => (was[0] === nr[0] && was[1] === nr[1] ? was : nr));
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [kits, onEvents]);

  // Desk keys: WASD or arrows to move, space to shoot.
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const d = sideRef.current === 1;
      if (k === " " && !e.repeat) d ? pad.current.contest() : pad.current.shootDown();
      else if (k === "e" && !e.repeat) d ? pad.current.steal() : pad.current.pass();
      else if (k === "q" && !e.repeat) d ? pad.current.swap() : pad.current.dribble();
      else keys.current.add(k);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === " ") pad.current.shootUp();
      else {
        keys.current.delete(k);
        if (!keys.current.size) pointRef.current(0, 0);
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Left thumb: the stick appears where the thumb lands.
  const R = 52;
  const STICK_DEAD = 5;
  const STICK_FULL = 0.58;
  /** With swipes on, a quick tap on a teammate over here throws it to him too: told from the stick when the thumb lifts, so it never costs him the stick. */
  const tapAt = useRef({ t: 0, x: 0, y: 0, far: 0 });
  /** The touch that was told as walking. */
  const walked = useRef<number | null>(null);
  const stickDown = (e: React.PointerEvent) => {
    if (!root.current) return;
    const [x, y] = localXY(e.clientX, e.clientY, root.current.getBoundingClientRect());
    // A tap on a teammate throws it to him.
    const s = sim.current;
    const c = court.current;
    if (s && c && !swipes && s.mode === "half" && stickId.current === null) {
      // On defense a tap on one of your own takes him over.
      const d = sideRef.current;
      let best: Ent | null = null;
      let near = 38;
      for (const m of s.side(d)) {
        if (m.i === s.ctrl[d]) continue;
        const p = c.project(m.x, m.y, m.pl.ht / 24);
        const far = p ? Math.hypot(p[0] - x, p[1] - y) : 99;
        if (far < near) [best, near] = [m, far];
      }
      if (best) {
        buzz("light");
        return d === 0 ? pad.current.pass(best.i) : pad.current.take(best.i);
      }
    }
    if (stickId.current !== null) return;
    walked.current = null;
    stickId.current = e.pointerId;
    tapAt.current = { t: performance.now(), x, y, far: 0 };
    stickAt.current = [e.clientX, e.clientY];
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (base.current) {
      base.current.style.opacity = "1";
      base.current.style.transform = `translate(${x - R}px, ${y - R}px)`;
    }
    if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
  };
  const stickMove = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    let [dx, dy] = localDelta(e.clientX - stickAt.current[0], e.clientY - stickAt.current[1]);
    let m = Math.hypot(dx, dy);
    tapAt.current.far = Math.max(tapAt.current.far, m);
    // Past the rim of the stick its middle comes along with the thumb, so turning back answers at once
    // instead of after the thumb has travelled all the way home.
    if (m > R && root.current) {
      const k = (m - R) / m;
      stickAt.current = [stickAt.current[0] + (e.clientX - stickAt.current[0]) * k, stickAt.current[1] + (e.clientY - stickAt.current[1]) * k];
      const [bx, by] = localXY(stickAt.current[0], stickAt.current[1], root.current.getBoundingClientRect());
      if (base.current) base.current.style.transform = `translate(${bx - R}px, ${by - R}px)`;
      dx *= R / m;
      dy *= R / m;
      m = R;
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    // A small dead zone so a resting thumb doesn't creep; a full run by a little past half way out.
    const v = m < STICK_DEAD ? 0 : Math.min(1, (m - STICK_DEAD) / (R * STICK_FULL - STICK_DEAD));
    point(m ? (dx / m) * v : 0, m ? (dy / m) * v : 0);
    // (He walks: once a touch.)
    if (v > 0) thumbMoved();
    if (v > 0.5 && walked.current !== e.pointerId) (walked.current = e.pointerId), help.current?.did("walk");
  };
  const stickUp = (e: React.PointerEvent) => {
    if (stickId.current !== e.pointerId) return;
    stickId.current = null;
    point(0, 0);
    if (base.current) base.current.style.opacity = "0";
    const s = onlineRef.current?.sim ?? sim.current;
    const q = tapAt.current;
    if (!swipes || !s || e.type === "pointercancel" || q.far > 9 || performance.now() - q.t > 240) return;
    const d = sideRef.current;
    const me = s.ents[s.ctrl[d]];
    const role = me ? roleOf(s, me, !!onlineRef.current?.career) : "";
    const to = role === "ball" || (role === "def" && !onlineRef.current?.career) ? manAt(s.side(d).filter((m) => m !== me), chest, q.x, q.y, d ? 44 : REACH.pass) : null;
    if (!to) return;
    buzz("light");
    if (d) pad.current.take(to.i);
    else help.current?.did("pass"), pad.current.pass(to.i);
  };

  useEffect(() => {
    if (online?.won) court.current?.win();
  }, [online?.won]);

  const pct = (m: number, a: number) => (a ? `${Math.round((m / a) * 100)}%` : "–");

  return (
    <GameScreen live={!!online && !online.alone} leaveNote={arcadeOn() ? (online ? online.leaving : open === "game" ? "This game isn't saved. Leaving ends it." : undefined) : undefined} className={`${arcade ? "nbp-arcade " : ""}select-none overflow-hidden bg-background text-foreground`} style={{ touchAction: "none" }} extra={
      <>
        {clean && (
          <details className="text-left">
            <summary className="flex h-11 cursor-pointer items-center justify-center text-sm font-semibold">Settings</summary>
            <HoopSettings prefs={prefs} update={setPrefs} set={!!online?.sim.park} during />
          </details>
        )}
        <SaveGame sim={sim} />
      </>
    }>
      <div ref={root} data-opening={intro.on || apart || undefined} onPointerDownCapture={(e) => (unlockGameSound(), five && crowdBed(true), intro.touched(), (e.target as Element).closest("button") && thumbMoved())} className="absolute inset-0" style={{ touchAction: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
        <div ref={host} data-opening-layer="" className="absolute inset-0" />
        {intro.layer}
        {/* Career, on the bench or with the ball dead: nothing of the game's own buttons and boards is on the screen. */}
        {apart && !intro.on && <style>{"[data-opening] > :not(canvas):not([data-opening-layer]) { visibility: hidden }"}</style>}

        {(!up || no3d) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm text-muted-foreground">
            <span className={failed || no3d ? "" : "animate-pulse"}>{failed ? "Couldn't load the game. Check your connection and try again." : no3d ? lost ? "Your phone ran out of graphics memory. Close other apps, then come back and try again." : "This phone's browser can't draw the 3D court." : "Loading the court…"}</span>
            {failed && arcadeOn() && (
              <button type="button" onClick={() => (setFailed(false), setTries((n) => n + 1))} className="relative z-30 min-h-12 rounded-2xl bg-primary px-7 text-base font-bold text-primary-foreground">
                Try again
              </button>
            )}
            {!failed && !no3d && clean && <LoadingTip kinds={hoopTips({ men: online?.sim.ents.length ?? 10, park: !!online?.sim.park, career: !!online?.career, swipes })} />}
          </div>
        )}

        {/* Left half: the stick. */}
        <div className={`absolute inset-y-0 left-0 ${five && !swipes ? "w-[62%]" : "w-1/2"}`} onPointerDown={stickDown} onPointerMove={stickMove} onPointerUp={stickUp} onPointerCancel={stickUp} />
        {/* Right half: swipes and taps. The buttons over it keep their own presses. */}
        {swipes && !final && <div data-swipes="" className="absolute inset-y-0 right-0 w-1/2" onPointerDown={swipeDown} onPointerMove={swipeMove} onPointerUp={(e) => (thumbMoved(), swipeUp(e))} onPointerCancel={() => void (swipe.current = null)} />}
        <div ref={base} className="pointer-events-none absolute left-0 top-0 rounded-full border border-foreground/40 bg-background/25 opacity-0 transition-opacity" style={{ width: R * 2, height: R * 2 }}>
          <div ref={knob} className="absolute left-1/2 top-1/2 -ml-6 -mt-6 h-12 w-12 rounded-full bg-foreground/80" />
        </div>

        {/* Over the shooter: his name, and the call on his last release. (Not before the court is there: it would stand in the corner, over Pause.) */}
        {(who || brought) && up && !no3d && (
          <div ref={tag} className="pointer-events-none absolute left-0 top-0 flex flex-col items-center gap-0.5 whitespace-nowrap" style={{ transform: "translate(-999px,-999px)" }}>
            {call && GRADE_WORD[call.grade] && !(arcade && (call.grade === "perfect" || call.grade === "good")) && (
              <div key={call.id} className={`nbp-pop font-display text-3xl leading-none drop-shadow ${GRADE_CLASS[call.grade]}`}>
                {GRADE_WORD[call.grade]}
              </div>
            )}
            {/* (Park: it steps aside while a big word is said, they lay across each other. His ring stays. Higher up the word would cover the hoop as the ball falls.) */}
            <div key={online?.sim.park && word ? `away${word.id}` : "you"} style={online?.sim.park && word ? standing(word.text) : undefined} className={`nbp-you ${online?.sim.park && word ? "nbp-away" : ""}`} data-loud={arcade ? "" : undefined}>{arcade ? "YOU" : who2 || (who ? surname(who.pl.n) : "")}</div>
            <div ref={meter} className={`nbp-meter ${online?.sim.park ? "!h-[150px]" : ""}`} style={{ opacity: 0 }} aria-hidden>
              <div ref={meterGood} className="nbp-meter-good" />
              <div ref={meterWas} className="nbp-meter-was" style={{ opacity: 0 }} />
              <div ref={meterBest} className="nbp-meter-best" />
              <div ref={meterFill} className="nbp-meter-fill" />
            </div>
          </div>
        )}

        {!!online?.sim.park && up && !no3d && <FoeBar ref={foeBar} />}
        {mateSays && (
          <div ref={mateAt} style={{ transform: "translate(-999px,-999px)" }} className="pointer-events-none absolute left-0 top-0 whitespace-nowrap">
            <span key={mateSays.id} className="nbp-named font-display text-[21px] uppercase leading-none text-foreground drop-shadow-[0_2px_3px_rgb(0_0_0/.9)]">{mateSays.text}</span>
          </div>
        )}
        {off && (
          <div ref={backAt} style={{ transform: "translate(-999px,-999px)" }} className="pointer-events-none absolute left-0 top-0 whitespace-nowrap font-display text-3xl leading-none text-warning drop-shadow-[0_2px_4px_rgb(0_0_0/.9)]">
            Take it back here
          </div>
        )}

        {/* Top row. */}
        <div data-toprow="" className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2" style={{ paddingLeft: "calc(var(--side-l, 0px) + 8px)", paddingRight: "calc(var(--side-r, 0px) + 8px)" }}>
          <div className="flex gap-1.5">
          <PauseButton onLeave={onClose} />
          <button type="button" hidden={clean} onClick={() => setGear((g) => !g)} aria-label="Settings" className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-border bg-background/75 backdrop-blur">
            <Settings2 className="h-4 w-4" />
          </button>
          </div>
          <div className={`pointer-events-auto overflow-hidden rounded-full border border-border bg-background/75 ${small("text-[11px]")} font-semibold backdrop-blur ${lock ? "hidden" : "flex"}`}>
            {(["shoot", "half", "def"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} className={`h-10 px-2 ${mode === m ? "bg-foreground text-background" : ""}`}>
                {m === "shoot" ? "Shoot" : m === "half" ? "Offense" : "Defense"}
              </button>
            ))}
          </div>
          {who && mode === "shoot" && (
            <div className="rounded-xl border border-border bg-background/75 px-3 py-1.5 text-center backdrop-blur">
              <div className="text-[13px] font-bold leading-tight">
                {who.pl.n} <span className="font-semibold text-muted-foreground">· {who.pl.p}</span>
              </div>
              <div className={`${small("text-[10px]")} leading-tight text-muted-foreground`}>
                {who.tag} · Three {who.pl.a.tp} · Mid {who.pl.a.mid} · Rim {who.pl.a.ins}
              </div>
            </div>
          )}
          {kits && game && (
            <div className="mr-auto flex items-center gap-2.5 rounded-xl border border-border bg-background/80 px-3 py-1 backdrop-blur">
              <div className="text-center">
                <div className={`${small("text-[10px]")} font-bold leading-none text-muted-foreground`}>{kits[0].ab}</div>
                <div className="font-display text-2xl leading-none tabular-nums">{board.h}</div>
                {heatBar(0)}
              </div>
              <div className="text-center">
                <div className={`${small("text-[10px]")} font-semibold leading-none text-muted-foreground`}>{board.q === 0 ? (board.t === "POINT" ? "GAME" : board.t === "WINS" ? "NEXT" : "FIRST TO") : board.q > 4 ? `OT${board.q > 5 ? board.q - 4 : ""}` : `Q${board.q}`}</div>
                <div className="text-[13px] font-bold leading-tight tabular-nums">{board.t}</div>
              </div>
              <div className="text-center">
                <div className={`${small("text-[10px]")} font-bold leading-none text-muted-foreground`}>{kits[1].ab}</div>
                <div className="font-display text-2xl leading-none tabular-nums">{board.a}</div>
                {heatBar(1)}
              </div>
              <div className={`font-display text-2xl leading-none tabular-nums ${clock <= 5 ? "text-destructive" : "text-muted-foreground"}`}>{clock || (arcade ? "" : 0)}</div>
            </div>
          )}
          {kits && five && !game && (
            <div className="flex items-center gap-2 rounded-xl border border-border bg-background/75 px-3 py-1 backdrop-blur">
              <div className={`font-display text-3xl leading-none tabular-nums ${clock <= 5 ? "text-destructive" : ""}`}>{clock}</div>
              <div className="text-left">
                <div className="text-[12px] font-bold leading-tight">
                  {kits[side].ab} <span className="font-semibold text-muted-foreground">vs {kits[side ? 0 : 1].ab}</span>
                </div>
                <div className={`${small("text-[10px]")} leading-tight text-muted-foreground`}>{side ? COVER_NAME[cover] : PLAY_NAME[play]}</div>
              </div>
            </div>
          )}
          <div className="flex items-start gap-2">
            <div className={`rounded-xl border border-border bg-background/75 px-3 py-1.5 text-right backdrop-blur ${clean && (game || online) ? "hidden" : ""}`}>
              {online ? (
                <div className="text-right">
                  <div className="text-[12px] font-bold leading-tight">{side ? COVER_NAME[cover] : PLAY_NAME[play]}</div>
                  <div className={`${small("text-[10px]")} leading-tight text-muted-foreground`}>{online.note ?? "Online"}</div>
                </div>
              ) : game ? (
                <div className="text-right">
                  <div className="text-[12px] font-bold leading-tight">{side ? COVER_NAME[cover] : PLAY_NAME[play]}</div>
                  <div className={`${small("text-[10px]")} leading-tight text-muted-foreground`}>{side ? "Your defense" : "Your play"}</div>
                </div>
              ) : five ? (
                <>
                  <div className="font-display text-xl leading-none">
                    {score.pts} <span className={`${small("text-[11px]")} text-muted-foreground`}>{side ? "allowed " : ""}in {score.trips} {score.trips === 1 ? "trip" : "trips"}</span>
                  </div>
                  <div className={`${small("text-[10px]")} leading-tight text-muted-foreground`}>
                    Shots {tally.fgm}/{tally.fga} · Threes {tally.tpm}/{tally.tpa}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-display text-xl leading-none">
                    {tally.fgm}/{tally.fga} <span className={`${small("text-[11px]")} text-muted-foreground`}>{pct(tally.fgm, tally.fga)}</span>
                  </div>
                  <div className={`${small("text-[10px]")} leading-tight text-muted-foreground`}>
                    Threes {tally.tpm}/{tally.tpa}
                    {tally.run >= 3 ? ` · ${tally.run} in a row` : ""}
                  </div>
                </>
              )}
            </div>
            <button type="button" onClick={() => (five ? setTeam((t) => t + 1) : setPick((p) => p + 1))} aria-label={five ? "Next team" : "Next shooter"} className={`pointer-events-auto h-10 ${lock ? "hidden" : "flex"} items-center gap-1.5 rounded-full border border-border bg-background/75 px-3 ${small("text-[11px]")} font-semibold backdrop-blur`}>
              <RefreshCw className="h-3.5 w-3.5" /> {five ? "Next team" : "Next shooter"}
            </button>
          </div>
        </div>

        {toShoot && !final && (
          <div data-clock-rule="" className="pointer-events-none absolute top-[64px] rounded-lg bg-background/80 px-2.5 py-1.5 text-[13px] font-bold leading-none" style={{ left: `calc(var(--side-l, 0px) + ${clean ? 112 : 84}px)` }}>
            {toShoot}
          </div>
        )}
        {/* Time is nearly up: nobody should have to look for it. Beside the board, never over the rim. */}
        {late > 0 && !final && (
          <div className="pointer-events-none absolute left-[33%] top-[3%] -translate-x-1/2" aria-hidden>
            <span key={late} className={`nbp-pop inline-block font-display leading-none tabular-nums text-destructive drop-shadow ${lateMine ? "text-8xl" : "text-6xl"}`}>{late}</span>
          </div>
        )}

        {/* How the trip ended. */}
        {word && (
          <div key={word.id} className={`pointer-events-none absolute inset-x-0 ${arcade && online?.career ? "top-[10px] pl-[66%] pr-2 text-right" : `${word.high ? "top-[21%]" : "top-[30%]"} text-center`}`}>
            <span style={{ ...standing(word.text), ...fitted(arcade, word.text) }} className={`nbp-pop inline-block ${arcade ? "whitespace-nowrap " : ""}font-display ${arcade && online?.career ? "text-xl" : "text-5xl"} leading-none drop-shadow ${word.good ? "text-success" : "text-foreground"}`}>{word.text}</span>
          </div>
        )}

        {arcade && five && <ArcadeHud ref={arc} teach={side === 1 && !final && !swipes} />}

        {clean && kits && !final && (side === 1 ? !online?.career : !online?.career || lab?.cards) && !hand && (
          <button
            type="button"
            onPointerDown={() => setHand(true)}
            className="absolute top-[58px] h-11 min-w-11 rounded-full bg-background/55 px-3 text-[12px] font-bold backdrop-blur"
            style={{ left: "calc(var(--side-l, 0px) + 8px)" }}
          >
            {side ? (cover === "man" ? "Defense" : COVER_NAME[cover]) : play === "motion" ? "Plays" : PLAY_NAME[play]}
          </button>
        )}
        {/* The hand of plays. */}
        {five && side === 1 && kits && !final && !online?.career && (!clean || hand) && (
          <div className="absolute top-[58px] flex flex-col items-start gap-1.5" style={{ pointerEvents: "none", left: "calc(var(--side-l, 0px) + 8px)" }}>
            {COVER_CARDS.map((p) => (
              <button
                key={p}
                type="button"
                title={COVER_HINT[p]}
                onPointerDown={() => (pad.current.callCover(cover === p ? "man" : p), setHand(false))}
                className={`pointer-events-auto rounded-lg border px-2.5 font-semibold leading-tight backdrop-blur ${clean ? "min-h-11 min-w-11 max-w-[230px] py-1 text-left text-[12px]" : "h-9 text-[11px]"} ${cover === p ? "border-foreground bg-foreground text-background" : "border-border bg-background/75"}`}
              >
                {COVER_NAME[p]}
                {clean && <Why>{COVER_HINT[p]}</Why>}
              </button>
            ))}
          </div>
        )}
        {five && side === 0 && kits && !final && (!online?.career || lab?.cards) && (!clean || hand) && (
          <div className="absolute top-[58px] flex flex-col items-start gap-1.5" style={{ pointerEvents: "none", left: "calc(var(--side-l, 0px) + 8px)" }}>
            {CARDS.map((p) => (
              <button
                key={p}
                type="button"
                title={PLAY_HINT[p]}
                onPointerDown={() => (pad.current.callPlay(play === p ? "motion" : p), setHand(false))}
                className={`pointer-events-auto rounded-lg border px-2.5 font-semibold leading-tight backdrop-blur ${clean ? "min-h-11 min-w-11 max-w-[230px] py-1 text-left text-[12px]" : "h-9 text-[11px]"} ${play === p ? "border-foreground bg-foreground text-background" : "border-border bg-background/75"}`}
              >
                {PLAY_NAME[p]}
                {clean && <Why>{PLAY_HINT[p]}</Why>}
              </button>
            ))}
          </div>
        )}

        {/* What the last shot was worth, and how it ended. */}
        {call && !clean && (
          <div className={`pointer-events-none absolute text-left bottom-4 ${side === 1 ? "hidden" : ""}`} style={{ left: "calc(var(--side-l, 0px) + 14px)" }}>
            <span className={`inline-block rounded bg-background/70 px-2 py-1 ${small("text-[11px]")} font-semibold`}>
              {call.line}
              {call.made !== null && <span className={call.made ? "text-success" : "text-muted-foreground"}> · {call.made ? "Made it" : "Missed"}</span>}
            </span>
          </div>
        )}

        {tip && who && !no3d && mode === "shoot" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 text-center">
            <span className="inline-block rounded-lg bg-background/80 px-3 py-1.5 text-xs font-semibold">Left thumb moves. Hold SHOOT. Let go when the bar beside him turns gold (the button turns gold too).</span>
          </div>
        )}

        {/* (Not in a practice of the arcade career: what to do has just been said there.) */}
        {teach && !swipes && five && !side && !(online?.gym && arcadeOn()) && (lab ? lab.low === "MOVE" : true) && (
          <button
            type="button"
            onClick={() => {
              setTeach(false);
              try {
                localStorage.setItem("bb-hoop-moves", "1");
              } catch {
                /* private mode */
              }
            }}
            className={`absolute top-[52px] w-[210px] rounded-lg bg-background/80 px-2.5 py-2 text-left ${small("text-[11px]")} leading-snug`}
            style={{ left: `calc(var(--side-l, 0px) + ${clean ? 96 : 140}px)` }}
          >
            {clean ? "Flick MOVE up to attack, sideways for a crossover, down for a step back. Or tap it and the stick picks. Again right away strings another on." : "Tap MOVE and the stick picks. Flick it up for an in and out, sideways for behind the back, down for a spin. Tap again to string them."}
            <span className="mt-1 block font-semibold text-primary">Got it</span>
          </button>
        )}

        {clean && !final && <ThumbHelp ref={help} teach={swipes} />}
        {waiting && !intro.on && !final && (
          <button type="button" onClick={() => (skipFirstPlay(), help.current?.skip())} className="absolute left-1/2 top-[4.25rem] min-h-11 -translate-x-1/2 rounded-full border border-border bg-background/85 px-5 text-sm font-bold">
            Skip
          </button>
        )}
        {/* Always in the same place, over the crowd: it only comes and goes. (Career with buttons has its own.) */}
        {clean && !final && !online?.career && (
          <button
            type="button"
            aria-label="Set a screen"
            aria-hidden={!screen}
            tabIndex={screen ? 0 : -1}
            onPointerDown={() => {
              const [g, s] = [onlineRef.current, onlineRef.current?.sim ?? sim.current];
              buzz("light");
              if (duty === "off") pad.current.shootDown(), pad.current.shootUp();
              else if (g?.career && s) s.call(g.team, CALLS.screen);
              else pad.current.callPlay("pnr");
              setScreen(false);
            }}
            className={`absolute top-[112px] h-11 rounded-full border-2 border-foreground/60 bg-background/55 px-3 ${small("text-[11px]")} font-extrabold tracking-wide backdrop-blur transition-opacity duration-200 active:bg-foreground active:text-background ${screen ? "opacity-100" : "pointer-events-none opacity-0"}`}
            style={{ right: "calc(var(--side-r, 0px) + 12px)", touchAction: "none" }}
          >
            SCREEN
          </button>
        )}
        {/*
          Career: what he can do now, where the right thumb rests. Off the ball: SCREEN (the big one) and CALL beside it. A shot
          in the air: BOX OUT beside the jump. With the ball and a man on his back: POST UP.
        */}
        {clean && !final && !!online?.career && duty === "off" && (
          <>
            <button
              type="button"
              aria-label="Set a screen"
              aria-pressed={screening}
              hidden={!screen && !screening}
              onPointerDown={() => {
                buzz("light");
                pad.current.shootDown();
                pad.current.shootUp();
                setScreening(true);
              }}
              className={`absolute bottom-5 h-[92px] w-[92px] rounded-full border-4 ${big ? "border-primary shadow-lg shadow-primary/50" : "border-foreground/70"} ${screening ? "bg-primary text-primary-foreground" : "bg-background/70"} text-sm font-extrabold tracking-wide backdrop-blur`}
              style={{ right: "calc(var(--side-r, 0px) + 26px)", touchAction: "none" }}
            >
              SCREEN
              <Why>for him</Why>
            </button>
            <button
              type="button"
              aria-label="Call for the ball"
              onPointerDown={() => {
                const g = onlineRef.current;
                g?.sim.call(g.team, CALLS.ball);
                buzz("light");
                help.current?.note("Ball!");
              }}
              className="absolute bottom-[112px] h-[68px] w-[68px] rounded-full border-2 border-foreground/60 bg-background/70 text-[13px] font-extrabold tracking-wide backdrop-blur active:bg-foreground active:text-background"
              style={{ right: "calc(var(--side-r, 0px) + 122px)", touchAction: "none" }}
            >
              CALL
              <Why>for the ball</Why>
            </button>
          </>
        )}
        {clean && !final && (boxable || posts) && (
          <button
            type="button"
            aria-label={boxable ? "Box out" : "Post up"}
            aria-pressed={(boxable || posts) === "on"}
            onPointerDown={() => {
              const [g, s] = [onlineRef.current, onlineRef.current?.sim ?? sim.current];
              if (g?.career && s) s.call(g.team, boxable ? CALLS.box : CALLS.post);
              buzz("light");
              if (boxable) setBoxable("on");
              else setPosts(posts === "on" ? "can" : "on");
            }}
            // (Over STEAL while a shot is up: nobody steals then.)
            className={`absolute bottom-[112px] z-10 h-[68px] w-[68px] rounded-full border-4 border-primary ${(boxable || posts) === "on" ? "bg-primary text-primary-foreground" : "bg-background/90"} text-[12px] font-extrabold leading-tight tracking-wide backdrop-blur`}
            style={{ right: "calc(var(--side-r, 0px) + 122px)", touchAction: "none" }}
          >
            {boxable ? "BOX OUT" : "POST UP"}
            {boxable && <Why>for the board</Why>}
          </button>
        )}
        {/* What the thumbs do with his back to him, for as long as he is posting. */}
        {clean && !final && posts === "on" && (
          <div
            className={`pointer-events-none absolute z-20 bottom-[188px] w-[214px] rounded-lg border border-border bg-background px-3 py-2 shadow-lg ${small("text-[13px]")} font-bold leading-snug`}
            style={{ right: "calc(var(--side-r, 0px) + 92px)" }}
          >
            <div>Stick in: back him down</div>
            <div>Stick away + shoot: fade</div>
            <div>{swipes ? "Swipe" : "MOVE"}: spin</div>
            <div>Stick in + {swipes ? "swipe" : "MOVE"}: drop step</div>
          </div>
        )}
        {/* Right thumb: SHOOT. */}
        {/* (Career off the ball: the thumb's place is SCREEN and CALL's.) */}
        {five && !(swipes && side === 0) && !(clean && !!online?.career && duty === "off") && (
          <>
            <button
              type="button"
              ref={smallBtn}
              aria-label={side ? "Steal" : "Pass"}
              onPointerDown={() => (side ? (help.current?.did("steal"), pad.current.steal()) : pad.current.pass())}
              className={`${arcade ? "nbp-shoot " : ""}absolute bottom-[112px] h-[68px] w-[68px] rounded-full border-2 border-foreground/60 bg-background/55 text-[12px] font-extrabold tracking-wide backdrop-blur active:bg-foreground active:text-background ${lab && !lab.top ? "hidden" : ""}`}
              style={{ right: "calc(var(--side-r, 0px) + 122px)", touchAction: "none" }}
            >
              {lab ? lab.top : side ? "STEAL" : "PASS"}
              {clean && side !== 0 && <Why>{online ? "reach in" : "on gold"}</Why>}
              {!clean && <RateTag v={rate[0]} />}
            </button>
            <button
              type="button"
              aria-label={side ? "Switch player" : "Dribble move"}
              onPointerDown={(e) => (side ? pad.current.swap() : flickDown(e))}
              onPointerMove={flickMove}
              onPointerUp={flickUp}
              onPointerCancel={flickUp}
              hidden={swipes}
              className={`absolute bottom-[26px] h-[68px] w-[68px] rounded-full border-2 border-foreground/60 bg-background/55 text-[12px] font-extrabold tracking-wide backdrop-blur active:bg-foreground active:text-background ${lab && !lab.low ? "hidden" : ""}`}
              style={{ right: "calc(var(--side-r, 0px) + 138px)", touchAction: "none" }}
            >
              {lab ? lab.low : side ? "SWITCH" : "MOVE"}
              {clean && lab?.low === "TAKE" && <Why>a charge</Why>}
              {!side && !clean && <RateTag v={rate[1]} />}
            </button>
          </>
        )}
        <div className="absolute bottom-5 flex flex-col items-center gap-1.5" style={{ right: "calc(var(--side-r, 0px) + 26px)" }}>
          <div hidden={clean} className={`rounded bg-background/70 px-2 py-0.5 ${small("text-[11px]")} font-semibold`}>{read}</div>
          <button
            type="button"
            ref={shootBtn}
            // (Swipes: off the ball there is nothing to shoot, and a screen has its own button.)
            hidden={(swipes || (clean && !!online?.career)) && duty === "off"}
            aria-label={side ? "Contest" : "Shoot"}
            onPointerDown={(e) => {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              if (side) help.current?.did("block"), pad.current.contest();
              else shootPress();
            }}
            onPointerUp={shootLift}
            onPointerCancel={shootLift}
            onContextMenu={(e) => e.preventDefault()}
            data-off={off || undefined}
            className="nbp-shoot h-[92px] w-[92px] rounded-full border-2 border-foreground/70 bg-background/55 text-sm font-extrabold tracking-wide backdrop-blur active:bg-foreground active:text-background"
            style={{ touchAction: "none" }}
          >
            {/* (While he has to take it back it is no button to press: gray, and what to do stands at the arc.) */}
            {loose ? "JUMP" : fin && !side ? fin : off ? "SHOOT" : lab ? lab.big : side ? (arcade ? "BLOCK" : "CONTEST") : "SHOOT"}
          </button>
        </div>
        {apart && !intro.on ? <div data-opening-layer="" className="contents">{online?.over}</div> : online?.over}
        {half && <HalfCard half={half} onGo={() => ((halfRef.current = false), setHalf(null))} />}
        {gear && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/70 p-3" onClick={() => setGear(false)}>
            <div className="max-h-full w-[min(460px,94%)] overflow-y-auto border border-border bg-background p-4" style={{ touchAction: "pan-y" }} onClick={(e) => e.stopPropagation()}>
              <HoopSettings prefs={prefs} update={setPrefs} set={!!online?.sim.park} during />
              <button type="button" onClick={() => setGear(false)} className="mt-4 h-11 w-full bg-primary text-sm font-semibold text-primary-foreground">
                Done
              </button>
            </div>
          </div>
        )}
        {final && kits && (
          <AfterShow>
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm">
            <div className="w-[min(520px,94%)] rounded-2xl border border-border bg-background p-4">
              <div className={`text-center ${small("text-[11px]")} font-semibold text-muted-foreground`}>Final{final.ot ? ` · ${final.ot === 1 ? "overtime" : `${final.ot} overtimes`}` : ""}</div>
              <div className="mt-1 flex items-center justify-center gap-5">
                {[0, 1].map((t) => (
                  <div key={t} className="text-center">
                    <div className="text-xs font-bold text-muted-foreground">{kits[t as 0 | 1].ab}</div>
                    <div className={`font-display text-5xl leading-none ${(t === 0 ? final.hs > final.as : final.as > final.hs) ? "" : "text-muted-foreground"}`}>{t === 0 ? final.hs : final.as}</div>
                  </div>
                ))}
              </div>
              <div className={`after-teams mt-3 grid grid-cols-2 gap-3 ${small("text-[11px]")} leading-snug`}>
                {[0, 1].map((t) => (
                  <div key={t}>
                    <Lines lines={final.lines[t as 0 | 1]} />
                  </div>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {!online && (
                  <button type="button" onClick={() => setRound((r) => r + 1)} className="h-11 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                    Play again
                  </button>
                )}
                <button type="button" onClick={onClose} className={`h-11 rounded-xl border border-border text-sm font-semibold ${online ? "col-span-2" : ""}`}>
                  {online ? "Done" : "Leave"}
                </button>
              </div>
            </div>
          </div>
          </AfterShow>
        )}
      </div>
    </GameScreen>
  );
}
