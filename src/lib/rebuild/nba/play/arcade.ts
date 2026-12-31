/**
 * Rebuild NBA · Gameday — the arcade game (`SimOptions.arcade`, off unless a screen passes it). Pure and seeded like
 * the rest: it only reads the floor and the game's own dice, so a replay makes the same decisions.
 * How each thing is played, in plain words, with the numbers behind it: docs/arcade-gameplay-basketball.md.
 *
 * One idea runs through it: nothing the computer does to you comes without a TELL. He winds up before a dribble move, a
 * pass or a shot, and for a moment near the end of it the answer is worth the most ("gold"), the same as a release.
 * `cueFor` says what is on right now; the buttons light from it, the game judges by it, and the test thumbs play by it.
 *
 * What is here: the tuning, the tell, the cue, what STEAL and CONTEST do, the computer's attack, the HEAT meter. Where
 * they touch the game is one line each in sim.ts, behind `this.arcade`.
 */
import { cutOff, flyTo, reachMore } from "./takeovers/defense";
import { thief } from "./realistic";
import { grip } from "./bigman";
import { Guarding, handUp } from "@/lib/park/game/onball";
import { parkFirst, parkSecond } from "@/lib/park/game/rules";
import { picker, swatter } from "./ratings";
import { holdsOn } from "./rim";
import { feeds, FULL, taking } from "./takeover";
import { clamp, CT, isThree, rimDist } from "./court";
import { clockSense, holds, hunts, stalls } from "./late";
import { PACE, fedEnough, DENY, denies, WALL, FEED, fineOf } from "./career";
import { CALL_FOR, pickSide, worth } from "./ai";
import type { Out } from "./flow";
import { chasing, cpuGlass, dive, diveable, STUNT, stunting, chaseOdds, type Stunt } from "./stunts";
import { breakHim, Lately, leaning as wrongWay, PLAYS2, playing2 } from "./plays";
import { HZ, type Ent, type HoopSim, type MoveKind } from "./sim";

export interface ArcadeRules {
  /** How fast the game clock runs against real time (a stretch of a longer game, so it holds as many trips as before). */
  clock?: number;
  /**
   * Person against person only: how much less a well-timed contest, block or tip takes from the shooter. 0 = all of it, 3 = least. The
   * plays come just as often; what each is worth is what shrinks (`SOFT`).
   */
  soft?: 0 | 1 | 2 | 3;
  /**
   * "Knowing what is coming" (the doc has it in plain words): every light is a question with one right answer, open long enough for anybody.
   * When in it he answers doesn't matter, late is free, wrong is what costs. For whoever defends in person, against anybody.
   */
  read?: boolean;
  /** Computer players shoot, drive and pass like the men they are (`LIKE`). Games against the computer only; never a Career. */
  like?: boolean;
  /** The game never stops: the ball comes in on the run after a basket, and a rebound can go straight the other way (flow.ts). A whole game only. */
  flow?: boolean;
  /** Ankle breakers that put a man on the floor, and posters that do (plays.ts). */
  plays?: boolean;
  /** Chase-down blocks, lobs finished in the air, off the glass, dives (stunts.ts). */
  stunts?: boolean;
  /** The man on the ball slides with him and cuts him off, and a dunk needs a lane (ahead.ts). Left out: nothing of it exists. */
  ahead?: boolean;
  /**
   * Park's defense for the person's man (park/game/onball.ts: he slides with the ball, stops a drive, a hand up on time is told), and the gold on his own
   * shots grows and shrinks with who is on him while he holds the ball. Against the computer only; the screens of five on five and career pass it.
   */
  guard?: boolean;
  /** By hand: free throws as before gold always went in (a franchise game half played by then). */
  ftOld?: boolean;
  /**
   * Passes by hand against the computer: the man the stick points at gets it, and he is ringed before the pass goes (sim.ts
   * `passTarget`). Left out for two phones and ranked, and by the bots' games: those pick as they always did.
   */
  aim?: boolean;
  /** How wary the other team already is of his hands, 0…1 (career, carried from stretch to stretch). */
  wary?: number;
  /** Career: what the man he guards does about those hands (realistic.ts): 1 or 2. */
  thief?: 1 | 2;
}

/**
 * How much a man's own tendencies count (`ArcadeRules.like`). His three-point tendency is the share of his shots he means to take from out
 * there: `gain` is how hard he is pulled back to it when this game has run over or short (`settle` shots' worth of benefit of the doubt).
 * `lift`: off the look everybody asks of a three; `long`: added to what he asks of a long two; `rim`: added to what he asks of a jumper inside
 * the arc for each point of rim tendency over 50, and `go`: how readily he goes to the rim instead; `use`: how much of the usage pull is left;
 * while the ball has moved fewer than `moved` times, he asks `press` more of a shot and looks for the pass `pass` times as hard; `dish`: what a
 * pass to a man by the rim is marked down to; `pop`: how often a big man steps out, for each point of three-point tendency; `faster`:
 * seconds off the trip the computer means to take, so that the passing does not slow the game.
 */
export const LIKE = { gain: 0.8, settle: 3, lift: -0.08, long: 0.1, rim: 0.004, go: 0.008, use: 0.8, moved: 3, press: 0.3, pass: 7, dish: 0.7, pop: 1.3, faster: 1 };

export const ARC = {
  /** Shot clock, and what it goes back to after an offensive rebound or a whistle (seconds). */
  shot: 12,
  again: 8,
  /** The game clock runs true again for the last this many seconds of a period. */
  honest: 20,
  /** Steps between a whistle or a basket and the next trip (80 in the ordinary game), and at the line. */
  dead: 48,
  /** Steps after a foul on a shot before anybody is moved to the line. */
  call: 48,
  line: 36,
  /** How long a wind-up lasts before a dribble move and a pass, and how much of the end of it is gold (steps). */
  /** (Gold has to outlast a person's reaction, 13 to 18 steps, or nobody could answer it by seeing it.) */
  moveT: 37,
  passT: 33,
  gold: 23,
  laneGold: 21,
  /** Against a person: how long after his move begins it is settled, and how much of that is green. The move itself starts at once. */
  personT: 26,
  personGreen: 7,
  /** A person can turn one move into another from this step on. */
  turnAt: 9,
  /** BLOCK is gold this many steps before the ball leaves his hand. Early in it he loads up first and is at the top on time. */
  jumpLo: 6,
  jumpHi: 28,
  top: 17,
  /** The most a slow connection is believed, in steps. */
  late: 34,
  /** How far he can go for a pass and for a shot, in feet. */
  lane: 7.5,
  leap: 9.5,
  /** Extra steps in the air on lay-ups and dunks, and feet added to where a dunker can take off. */
  hang: 8,
  reach: 0.7,
  /** A loose ball: this close to having a hand on it still counts as being there (feet), for the attack and for a defender, who has the inside. */
  grab: [0.3, 1] as readonly number[],
  /** What the inside is worth to a defender when both are there (14 in the ordinary game, where being there counts for less). */
  inside: 40,
  /** Everybody's legs, and on the break. */
  speed: 1.05,
  /** The computer's defenders slide a little quicker than in the ordinary game: there is more to stay in front of. */
  slide: 1.04,
  fly: 1.14,
  /** Park: the person's own man turning right round is this many times quicker about it, and faces the new way this fast (radians a step). */
  round: 2.4,
  face: 0.36,
  /** Seconds a team stays on fire, and what it is worth: make chance, speed, hands. */
  fire: 15,
  fireMake: 0.05,
  fireSpeed: 1.05,
  fireHands: 0.08,
} as const;

/** What is left of a good defensive play's cost to the shooter at each `soft` setting. */
export const SOFT = [1, 0.7, 0.45, 0.2] as const;
/** The setting when a match doesn't say. */
export const SOFT_DEFAULT = 2;
/** 1 against the computer, always: there defense keeps everything it takes. */
export const softness = (sim: HoopSim): number => (sim.arc && sim.human[0] && sim.human[1] ? SOFT[sim.arc.rules.soft ?? (sim.arc.rules.read ? 3 : SOFT_DEFAULT)] : 1);

/** The game clock's speed in a stretch of a longer game: a trip there is worth the same time off the clock it always was. */
export const STRETCH_CLOCK = 2;

/** The numbers of the `read` setting (steps). */
export const READ = {
  /** A person's move: he can turn it into another until here, it is a real question from here, and it is settled here. */
  turnFrom: 4,
  open: 9,
  T: 34,
  /** Turned into another, everything is over this many steps after the first one began. */
  turned: 35,
  /** The computer winds up at least this long. */
  tell: 38,
  /** A jump shot keeps its feet down this much longer, so that a pump fake can be held; and a shot can be met until this close to the release. */
  feet: 6,
  hang: 4,
  last: 1,
  /** How long after it is over an answer does nothing at all. */
  grace: 14,
  /** Shut down, he holds it this long, and the ball is there for all of it but the ends. */
  lock: 22,
  /** What a wrong answer costs (steps he is frozen; and the lane is open behind him). */
  wrong: 26,
  /**
   * What rides on it. Read right, the other team has a problem: now and then it is his ball, otherwise their clock runs and every shot they
   * take for a while is a worse one, because the defense is set. (Before this every answer left them the same 1.3 points: `read-worth.ts`.)
   */
  /** Guarding the ball by hand: how nearly his thumb has to point where he should be for his feet to help, and by how much of his speed. */
  agree: 0.05,
  /** How far off he can still answer from (feet). */
  far: 9,
  help: 0.7,
  take: 0.1,
  hurry: 1.2,
  set: 150,
  worse: 0.07,
  /** What the right answer to a crossover adds to the chance the ball is his. */
  hands: 0,
  /** How often the right answer to a crossover that doesn't take the ball at least gets a finger on it (two people). */
  finger: 0.45,
  /** Caught leaning: how often the right answer only keeps him there, and what is left of a STEAL. */
  saved: 0.75,
  late: 0.4,
} as const;
/** Is somebody defending in person, by the rules of `read`? */
export const reading = (sim: HoopSim) => !!sim.arc?.rules.read && sim.human[1];
/** The question a move asks: go with him, take the ball, or stay where you are. */
export type Ask = "feet" | "hands" | "stay";
const ASKS: Record<MoveKind, Ask> = { burst: "feet", inout: "feet", spin: "feet", cross: "hands", between: "hands", behind: "hands", hesi: "stay", back: "stay" };

/** What the computer is about to do, while he winds up. */
export interface Tell {
  k: "move" | "pass";
  e: number;
  to: number;
  /** Which way he is going (one foot long, on the floor). */
  dx: number;
  dy: number;
  move: MoveKind;
  t: number;
  T: number;
  /** He won't do it: it is there to make you jump at it. Gold never comes. */
  fake: boolean;
  /** The step it began (its name). */
  n: number;
  /** `read`: how the person guarding has answered it so far. */
  said?: "right" | "wrong" | "with";
  /** `read`: it began as another move. Nobody who gets it wrong, or doesn't answer, recovers as quickly from that. */
  turned?: boolean;
  /** `read`: which way he was steering as it became real. Going on that way he stays with him; only turning to the arrow stops him. */
  held?: [number, number];
  /** `plays`: he was leaning, or had just reached, as it began. */
  caught?: boolean;
  /** A person's own move, already under way: the freeze it is worth if nobody answers it. */
  beat?: number;
}

/** The arcade game's own state, kept on the sim. */
export class Arc {
  tell: Tell | null = null;
  /** `guard`: what his man on defense has just done. */
  readonly guarding = new Guarding();
  /** `flow`: the ball is being taken out after a basket. */
  out: Out | null = null;
  /** `flow`: steps left of the time a trip is meant to take (`HoopSim.hurry`). */
  pace: number = ARC.shot * 60;
  /** `flow`: how long the man with it (`on2`) has stood there, and the trip in which they stopped running for that. */
  held = 0;
  on2 = -1;
  /** Who is coming to get it from him. */
  comes = -1;
  setUp = -1;
  /** `plays`: who went down lately, and to what. */
  readonly lately = new Lately();
  /** Who was put on the floor last, by whom, and when (not a stumble, nor one spun off who stays up). */
  put = { by: -1, e: -1, n: -999 };
  /** Whose last jump shot was perfect (call.ts). */
  readonly rhythm = new Set<string>();
  /** `stunts`: a lob or a ball off the glass on its way, who tipped it, and a man on his way to a ball on the floor. */
  stunt: Stunt | null = null;
  tipBy = -1;
  dive: { e: number; at: number } | null = null;
  think = 0;
  on = -1;
  trip = -1;
  /** Moves tried this time he has had it, and the last fake. */
  tries = 0;
  /** `like`: how often the ball has moved this trip. */
  moved = 0;
  faked = -999;
  /** How hard each team's person is mashing the two defense buttons: up one a press, down one every three quarters of a second. */
  readonly mash: [{ n: number; at: number }, { n: number; at: number }] = [{ n: 0, at: 0 }, { n: 0, at: 0 }];
  /** The defender whose pass it was to read when the ball left (a person handed the next man mid-flight has nothing to jump). */
  eye = -1;
  /** `read`: the computer's wind-up being settled right now. */
  settling: Tell | null = null;
  /** `read`: the step a ball was last tipped. */
  settled = -1;
  /** `read`: the step the last question ended. */
  ended = -99;
  /** `read`: each computer player's habit (how likely he drives rather than crosses over), and what it has cost him lately. */
  readonly habits = new Map<string, number>();
  /** The last move settled against a person: when, who, which way (a press that was on its way can still answer it). */
  last: { n: number; h: number; d: number; dx: number; dy: number; beat: number } | null = null;
  /** What the defending person was shown, step by step, for a press that took time to get here. */
  readonly shown: { n: number; d: number; c: Cue }[] = [];
  /** How late the press now being applied is (steps), and the step that is true for. */
  late = { n: -1, side: 0 as 0 | 1, by: 0 };
  /** Where the man with the ball was, how open, and who he could have thrown a lob to, step by step, for a press that took time to get here. */
  readonly spots: { n: number; e: number; x: number; y: number; open: number; speed: number; toward: number; lob: number[] }[] = [];
  /** How open he is and how he is moving for the shot going up on this step, when that was settled earlier. */
  open = { n: -1, e: -1, v: 0, speed: 0, toward: 0 };
  /** How far behind each team's phone was running at its last press (steps; 0 for the one that runs the game). */
  readonly lag: [number, number] = [0, 0];
  /** `read`: a team that has been read right, and until when its shots are worse for it. */
  rushed = { team: -1, until: -1 };
  /** A man whose defender lunged at nothing: nobody is home for him until this step. */
  /** `plays`: a move that caught his man: nobody gets a clean go at the ball for a moment. */
  /** On fire as of the last step: so that it can be said when it goes out. */
  burning: [boolean, boolean] = [false, false];
  /** When this trip began (steps). */
  turned = { trip: -1, n: 0 };
  safe = { e: -1, until: -1 };
  /** `plays`: the help man who has planted himself for a charge this trip (−1 = nobody), and where. */
  plant: { trip: number; e: number; at: [number, number] } = { trip: -1, e: -1, at: [0, 0] };
  gone: { e: number; until: number; /** `plays`: what it adds to his shot, when it isn't the whole of it. */ by?: number } = { e: -1, until: -1 };
  /** A phone that only draws the game (net.ts): the cue the other phone worked out for it. */
  remote: Cue | null | undefined = undefined;
  /** Career: he called to take the ball handler, until this step. */
  want = -1;
  /** HEAT by team, 0…100, and the step each team's fire lasts to. */
  readonly heat: [number, number] = [0, 0];
  readonly fire: [number, number] = [-1, -1];
  /** How careful each team is with the ball after giving it up, 0…1 (it fades). */
  readonly wary: [number, number] = [0, 0];
  constructor(readonly rules: ArcadeRules) {}
}

/** `read`: how much more rides on it between two people than against the computer. */
const stakes = (sim: HoopSim) => (sim.human[0] && !sim.career ? 1 : 0.3);
/** He was read right: their clock runs and the defense is set. */
function readRight(sim: HoopSim, h: Ent) {
  const k = stakes(sim);
  sim.runOff(Math.round(READ.hurry * HZ * k));
  sim.arc!.rushed = { team: h.team, until: sim.n + READ.set };
}
/** What that takes off a shot. */
export const rushed = (sim: HoopSim, e: Ent) => (sim.arc && sim.arc.rushed.team === e.team && sim.n < sim.arc.rushed.until ? READ.worse * stakes(sim) : 0);

/** Loose behind a defense that lunged at nothing. */
export const isGone = (sim: HoopSim, e: Ent) => !!sim.arc && sim.arc.gone.e === e.i && sim.n < sim.arc.gone.until;
export const onFire = (sim: HoopSim, team: 0 | 1) => !!sim.arc && sim.n < sim.arc.fire[team];

/** What good plays are worth to the meter. */
export const HEAT = { steal: 14, block: 16, wall: 5, tip: 4, stop: 3, dunk: 8, oop: 14, poster: 16, three: 7, two: 3, ankles: 7, board: 5 } as const;

/** A good play heats a team up; behind on the board it heats up faster. At 100 it is on fire. */
export function heatUp(sim: HoopSim, e: Ent, what: keyof typeof HEAT) {
  const a = sim.arc;
  if (!a) return;
  const t = e.team;
  const o = t === 0 ? 1 : 0;
  // Taking it away or sending it back cools the other team.
  if (what === "steal" || what === "block") {
    if (onFire(sim, o)) a.fire[o] = sim.n + Math.round((a.fire[o] - sim.n) * 0.4);
    else a.heat[o] = Math.max(0, a.heat[o] - 12);
  }
  if (onFire(sim, t)) return;
  const down = sim.game ? sim.score[o] - sim.score[t] : 0;
  const mine = sim.career && sim.career.team === t ? (e.pl.id === sim.career.id ? 1.6 : 0.8) : 1;
  a.heat[t] = Math.min(100, a.heat[t] + HEAT[what] * mine * (1 + clamp(down / 12, 0, 1)));
  if (a.heat[t] >= 100) {
    a.heat[t] = 0;
    a.fire[t] = sim.n + ARC.fire * HZ;
    sim.events.push({ k: "fire", n: sim.n, team: t, e: e.i });
  }
}

// ── the cue ─────────────────────────────────────────────────────────────────

export type Light = 0 | 1 | 2;
export interface Cue {
  /** The two buttons: nothing, coming, now. */
  steal: Light;
  big: Light;
  /** What it is, which button answers it, and how many steps until it turns gold. */
  what: "" | "strip" | "lane" | "block" | "board" | "lob" | "dive";
  /** `stunts`: a block from behind, on the run. */
  chase?: boolean;
  act: "" | "steal" | "contest";
  wait: number;
  /** One name per chance, so a thumb answers it once. */
  id: string;
  /** Which way the man with the ball is about to go: where from, and the way. */
  go: [number, number, number, number] | null;
  /** `read`: which answer it wants (nothing else here says so in words: his body and the light do). */
  ask?: Ask;
  /** `read`: 1 = he could still be lying, 2 = he means it. */
  lit?: Light;
  /** Who it is about. */
  who: number;
}
const NONE: Cue = { steal: 0, big: 0, what: "", act: "", wait: 0, id: "", go: null, who: -1 };

/** How many steps of a wind-up are gold for this pair of hands against that handle. */
const goldOf = (sim: HoopSim, d: Ent, h: Ent) => clamp(ARC.gold + (fineHands(d) - fineOf(h.pl).hnd) * 0.09 + sim.easeFor(1) * 1.6 + (onFire(sim, d.team) ? 2 : 0), 18, 30);
/**
 * How often a press on gold takes the ball clean, and how often it only gets a finger on it. In a career he is one man on defense all
 * night, and his steals go in a real box score: more of his good reads are tips.
 */
const clean = (sim: HoopSim) => (sim.career ? 0.45 : 1);
const finger = (sim: HoopSim) => (sim.career ? 0.55 : 0.34);
const fineHands = (d: Ent) => d.pl.a.stl;

/** Where on its way he could meet a pass from (x0, y0) to the man at (x1, y1): how far along, and how far from him. */
function meet(d: Ent, x0: number, y0: number, x1: number, y1: number) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len2 = dx * dx + dy * dy || 1;
  const u = clamp(((d.x - x0) * dx + (d.y - y0) * dy) / len2, 0.18, 0.92);
  return { u, x: x0 + dx * u, y: y0 + dy * u, d: Math.hypot(x0 + dx * u - d.x, y0 + dy * u - d.y) };
}

/** A pass he can get to: one being wound up, or one already on its way. */
function laneFor(sim: HoopSim, d: Ent): { u: number; x: number; y: number; d: number; light: Light; wait: number; id: string } | null {
  const b = sim.ball;
  const tell = sim.arc?.tell;
  if (b.state === "pass" && b.pick < 0 && !b.lob) {
    const to = sim.ents[b.to]!;
    if (to.side === d.side || (sim.human[1] && !sim.human[0] && sim.arc!.eye !== d.i)) return null;
    const m = meet(d, b.px, b.py, to.x, to.y);
    const at = b.pt / b.pT;
    if (m.d > ARC.lane || at > m.u - 0.12 || (!sim.human[0] && at > 0.6)) return null;
    // (A person's pass has no wind-up: the first moment of its flight is the warning.)
    return { ...m, light: b.pt < 5 && sim.human[0] ? 1 : 2, wait: Math.max(0, 5 - b.pt), id: `p${sim.n - b.pt}` };
  }
  if (tell?.k !== "pass" || b.state !== "held") return null;
  const h = sim.ents[tell.e]!;
  const to = sim.ents[tell.to]!;
  const m = meet(d, h.x, h.y, to.x, to.y);
  if (m.d > ARC.lane) return null;
  const wait = tell.T - ARC.laneGold - tell.t;
  return { ...m, light: wait <= 0 && !tell.fake ? 2 : 1, wait: Math.max(0, wait), id: `p${tell.n + tell.T}` };
}

/** What this defender could do right now. */
export function cueFor(sim: HoopSim, d: Ent): Cue {
  const a = sim.arc;
  if (a?.remote !== undefined) return a.remote && d.side === 1 ? a.remote : NONE;
  if (!a || d.side !== 1 || sim.phase !== "live" || d.stun > 0 || d.jump > 0 || d.load) return NONE;
  // A shot going up near him.
  let sh: Ent | null = null;
  let near: number = ARC.leap;
  for (const o of sim.ents) {
    if (o.side !== 0 || !o.shot || o.shot.rel >= 0 || o.shot.kind === "ft") continue;
    if (stunting(sim) && (o.shot.kind === "layup" || o.shot.kind === "dunk") && chasing(d, o)) {
      // From behind it is his run that has to be timed: too soon and he flies past.
      const left = o.shot.ideal - o.shot.t;
      if (left < STUNT.chase[0]) return NONE;
      return { ...NONE, big: left <= STUNT.chase[1] ? 2 : 1, what: "block", act: "contest", wait: Math.max(0, left - STUNT.chase[1]), id: `c${sim.n - o.shot.t}:${o.i}`, who: o.i, chase: true };
    }
    const r = Math.hypot(o.x - d.x, o.y - d.y) - reachMore(sim, d, o);
    if (r < near) [near, sh] = [r, o];
  }
  if (sh?.shot) {
    const left = sh.shot.ideal - sh.shot.t;
    if (left >= (reading(sim) ? READ.last : ARC.jumpLo)) {
      const wait = reading(sim) ? 0 : Math.max(0, left - ARC.jumpHi);
      // (He might only be showing it: gold waits until his feet are leaving the floor.)
      return { ...NONE, big: wait === 0 && sh.shot.t >= sh.shot.lift - 2 ? 2 : 1, what: "block", act: "contest", wait, id: `s${sim.n - sh.shot.t}:${sh.i}`, who: sh.i };
    }
    return NONE;
  }
  if (sim.loose()) {
    const b = sim.ball;
    const r = Math.hypot(b.x - d.x, b.y - d.y);
    if (diveable(sim, d) && b.z < 3) return { ...NONE, steal: 2, what: "dive", act: "steal", wait: 0, id: `d${sim.n - b.dead}`, who: -1 };
    if (!sim.reb || r > 8) return NONE;
    const top = (d.pl.ht / 12) * 1.3;
    const now = r < 4.5 && b.vz < 2 && b.z < top + 6 && b.z > top - 1;
    return { ...NONE, big: now ? 2 : 1, what: "board", act: "contest", wait: now ? 0 : 6, id: `b${sim.n - b.dead}`, who: -1 };
  }
  if (stunting(sim) && sim.ball.state === "pass" && sim.ball.lob) {
    // A lob over his head: go up with the man it is for.
    const to = sim.ents[sim.ball.to]!;
    const left = sim.ball.pT - sim.ball.pt;
    if (to.side !== d.side && Math.hypot(to.x - d.x, to.y - d.y) < 8 && rimDist(d.x, d.y) < 14 && left > 3) return { ...NONE, big: left <= 24 ? 2 : 1, what: "lob", act: "contest", wait: Math.max(0, left - 24), id: `o${sim.n - sim.ball.pt}`, who: to.i };
    return NONE;
  }
  const lane = laneFor(sim, d);
  if (lane) return { ...NONE, steal: lane.light, what: "lane", act: "steal", wait: lane.wait, id: lane.id, who: a.tell ? a.tell.to : sim.ball.to };
  const h = sim.ball.state === "held" ? sim.ents[sim.ball.holder] : null;
  if (!h || h.side === d.side || h.act !== "idle") return NONE;
  const close = Math.hypot(h.x - d.x, h.y - d.y) < 6;
  const tell = a.tell;
  if (tell && tell.k === "move" && tell.e === h.i && reading(sim)) {
    // (The move carries him off: once he has been asked, he can answer from where it leaves him.)
    if (h.man !== d.i || Math.hypot(h.x - d.x, h.y - d.y) > (tell.t > 4 ? READ.far : 6)) return NONE;
    const ask = ASKS[tell.move];
    const wait = Math.max(0, READ.open - tell.t);
    const light = wait === 0 && !tell.fake ? 2 : 1;
    const hands = ask === "hands";
    return { ...NONE, steal: hands ? light : 0, what: ask === "stay" ? "" : "strip", act: hands ? "steal" : "", wait, id: `m${tell.n}`, go: ask === "feet" ? [h.x, h.y, tell.dx, tell.dy] : null, ask, lit: light, who: h.i };
  }
  if (tell && tell.k === "move" && tell.e === h.i) {
    const wait = (tell.beat === undefined ? tell.T - goldOf(sim, d, h) : ARC.personGreen) - tell.t;
    const mine = close && h.man === d.i;
    return { ...NONE, steal: !close ? 0 : wait <= 0 && !tell.fake ? 2 : 1, what: close ? "strip" : "", act: close ? "steal" : "", wait: Math.max(0, Math.ceil(wait)), id: `m${tell.n}`, go: mine ? [h.x, h.y, tell.dx, tell.dy] : null, who: h.i };
  }
  if (!close) return NONE;
  // Shut down: he has picked it up and the ball is there for a moment.
  const lock = h.lock ?? 0;
  if (a.safe.e === h.i && sim.n < a.safe.until) return NONE;
  if (reading(sim) && lock > 6) return { ...NONE, steal: lock < READ.lock - 5 ? 2 : 1, what: "strip", act: "steal", wait: Math.max(0, lock - READ.lock + 6), id: `l${sim.n + lock}`, ask: "hands", lit: lock < READ.lock - 5 ? 2 : 1, who: h.i };
  if (lock > 14 && !reading(sim)) return { ...NONE, steal: lock < 30 ? 2 : 1, what: "strip", act: "steal", wait: Math.max(0, lock - 29), id: `l${sim.n + lock}`, who: h.i };
  // A person's dribble move shows the ball at the end of it.
  if (sim.human[0] && !reading(sim) && !tell && h.mv > 0) return { ...NONE, steal: h.mv < 11 ? 2 : 1, what: "strip", act: "steal", wait: Math.max(0, h.mv - 10), id: `v${sim.n + h.mv}`, who: h.i };
  return NONE;
}

// ── what the two buttons do ─────────────────────────────────────────────────

/** A press counts for less the more of them there have been (whoever's hands it is: switching men doesn't wash it off). */
function press(a: Arc, n: number, team: 0 | 1): number {
  const m = a.mash[team];
  m.n = Math.min(6, Math.max(0, m.n - (n - m.at) / 45) + 1);
  m.at = n;
  return m.n;
}

/** Throw himself at a spot: he is there in `n` steps. */
const dash = (e: Ent, x: number, y: number, n: number) => {
  e.dash = [x, y, Math.max(3, Math.round(n))];
};

/** STEAL: jump the pass if there is one to jump, otherwise go for the ball. A reach at nothing gets him beaten. */
export function arcReach(sim: HoopSim, d: Ent) {
  const a = sim.arc!;
  const hard = press(a, sim.n, d.team);
  const calm = 1 / (1 + Math.max(0, hard - 1.6) * 0.8);
  const seen = asSeen(sim, d);
  // The move was settled while his press was still on its way: he had answered it.
  if (seen && a.last && a.last.d === d.i && sim.n - a.last.n <= a.late.by && seen.steal === 2) d.stun = d.down = 0;
  if (d.rcd > 0 || d.stun > 0 || d.jump > 0) {
    // Mashing: every extra press leaves him leaning a little longer.
    if (d.rcd > 12 && d.stun < 20) d.stun += 3;
    return;
  }
  if (diveable(sim, d)) {
    d.rcd = 46;
    return dive(sim, d);
  }
  const c = seen ?? cueFor(sim, d);
  if (reading(sim) && c.act !== "steal") {
    // The question has just closed and he isn't mashing: nothing happens, good or bad.
    if (hard <= 2 && !c.id && sim.n - a.ended < READ.grace) return;
    // The wrong answer to a question that is open: he has gone for a ball that isn't there.
    if (c.id && c.ask && a.tell) a.tell.said = "wrong";
  }
  d.rcd = 46;
  const b = sim.ball;
  const roll = sim.rng.next();
  const fire = onFire(sim, d.team) ? ARC.fireHands : 0;
  // (A pass he had read that is past him by now: judged as it was when he pressed.)
  const missed = seen?.what === "lane" && seen.steal === 2;
  const lane = c.what === "lane" ? (laneFor(sim, d) ?? (missed ? { u: 0.9, x: sim.ball.x, y: sim.ball.y, d: 3, light: 2 as Light, wait: 0, id: c.id } : null)) : null;
  if (lane) {
    const tell = a.tell;
    const got = b.state === "pass" ? sim.ents[b.to] : tell?.k === "pass" ? null : sim.ents[b.holder];
    const from = got === null ? sim.ents[tell!.e]! : got && got.side !== d.side ? sim.ents[got.from] : undefined;
    if (!from || from.side === d.side) return;
    // Up on the passer he has a hand in his face, not a jump on it.
    const p = clamp(0.24 + (fineHands(d) - (fineOf(from.pl).pac + fineOf(from.pl).vsn) / 2) * 0.005 - lane.d * 0.02 + sim.bx(d.pl, "interceptor") * 0.2 + fire, 0.06, 0.45) * (taking(sim, d) === "def" ? 1.8 : 1) * (taking(sim, from) === "ply" ? 0 : 1) * (from.man === d.i ? 0.35 : 1) * clean(sim) * calm * (1 - a.wary[from.team] * 0.7);
    const own = lane.light === 2 && roll < p * picker(sim, d);
    const touch = !own && lane.light === 2 && roll < p + (1 - p) * finger(sim) * calm;
    // (Park: the second finger he gets on it in one trip is his ball.)
    const ok = own || (touch && parkSecond(sim, d));
    const tip = touch && !ok;
    sim.events.push({ k: "reach", n: sim.n, e: d.i, ok: ok || tip, timed: lane.light === 2 });
    if (tip) {
      // A finger on it: it gets there late and spoiled, and the clock has run.
      if (b.state === "held" && got === null) {
        const to = tell!.to;
        a.tell = null;
        sim.throwBall(from, to);
      }
      b.lob = false;
      b.pT += Math.round(9 * softness(sim));
      dash(d, d.x + (lane.x - d.x) * 0.6, d.y + (lane.y - d.y) * 0.6, 9);
      tipped(sim, d, from);
      return;
    }
    if (ok && b.state === "held" && got) {
      sim.turnover("steal", from, d, "pass");
      return;
    }
    if (ok) {
      if (b.state === "held") {
        const to = tell!.to;
        a.tell = null;
        sim.throwBall(from, to);
      }
      if (b.state === "pass") {
        b.lob = false;
        b.pick = d.i;
        b.pickAt = Math.max(lane.u, Math.min(0.92, b.pt / b.pT + 0.1));
        dash(d, lane.x, lane.y, (b.pickAt - b.pt / b.pT) * b.pT);
        if (sim.ctrl[0] === b.to && !sim.career) sim.ctrl[0] = from.i;
      }
      return;
    }
    // Jumped at it and it isn't there: his man is loose behind him.
    d.stun = lane.light === 2 ? 14 : hard > 2 ? 26 : 18;
    if (lane.light === 1 && tell?.k === "pass" && !tell.fake) {
      // Too soon: the passer saw him go. He keeps it, and the man it was for cuts behind him.
      a.tell = null;
      a.think = sim.n + 8;
      const to = sim.ents[tell.to]!;
      if (rimDist(to.x, to.y) > 9) sim.startCut(to);
    }
    return;
  }
  const h = b.state === "held" ? sim.ents[b.holder]! : null;
  if (!h || h.side === d.side || h.act !== "idle" || Math.hypot(d.x - h.x, d.y - h.y) > (reading(sim) && c.ask === "hands" ? READ.far : 5.2) + (seen ? a.late.by * 0.3 : 0)) {
    d.stun = 9;
    sim.events.push({ k: "reach", n: sim.n, e: d.i, ok: false, timed: false });
    return;
  }
  // (One on one, the ball only just out of the net: his hand goes out and comes back, and that is all.)
  if (sim.park?.free) {
    d.stun = 5;
    sim.events.push({ k: "reach", n: sim.n, e: d.i, ok: false, timed: false });
    return;
  }
  const edge = (fineHands(d) - fineOf(h.pl).hnd) * 0.008 + (sim.human[0] ? h.combo * (reading(sim) ? 0.02 : 0.07) : 0) + sim.bx(d.pl, "pickpocket") * 1.5 + sim.sig(d.pl, "sig.lockin") + (taking(sim, d) === "def" ? FULL.def.hands : 0) + fire;
  const locked = (h.lock ?? 0) > (reading(sim) ? 6 : 14);
  const p = (1 - a.wary[h.team] * 0.6) * (c.steal === 2 ? clean(sim) * clamp((locked ? 0.17 : 0.27) + (reading(sim) && c.ask === "hands" && !locked ? READ.hands * stakes(sim) : 0) + edge * 0.7, 0.06, 0.55) : c.steal === 1 ? clamp(0.1 + edge * 0.4, 0.03, 0.25) : clamp(0.02 + edge * 0.1, 0.005, 0.05)) * (1 - sim.bx(h.pl, "tight")) * calm;
  // (A move that caught him: his hand is late too.)
  const safe = a.safe.e === h.i && sim.n < a.safe.until ? PLAYS2.reachAfter : 1;
  const hands = picker(sim, d) * holdsOn(sim, h, d);
  const own = roll < p * safe * hands * grip(sim, h);
  // (`read`: the right answer always gets at least a finger on it, or there would be nothing in giving it.)
  const touch = !own && c.steal === 2 && roll < p + (1 - p) * (reading(sim) && c.ask === "hands" && sim.human[0] && !sim.career ? READ.finger * (a.tell?.caught ? READ.late : 1) : finger(sim)) * calm * safe;
  const ok = own || (touch && parkSecond(sim, d));
  const tip = touch && !ok;
  sim.events.push({ k: "reach", n: sim.n, e: d.i, ok: ok || tip, timed: c.steal === 2 });
  if (tip) {
    // Poked: he gets it back, but he is going nowhere.
    a.tell = null;
    a.think = sim.n + 24;
    a.ended = sim.n;
    learn(sim, h, "hands", "right");
    h.lock = Math.round(14 * softness(sim));
    h.mv = 0;
    d.stun = 4;
    tipped(sim, d, h);
    return;
  }
  if (ok) {
    learn(sim, h, "hands", "right");
    a.tell = null;
    sim.turnover("steal", h, d, "strip");
    return;
  }
  // On time and he hung on to it: no harm done. Anything else and he goes by.
  // (One honest mistake costs a step. Throwing his hands at it costs the whole defense.)
  const wild = hard > 2;
  if (reading(sim) && c.steal === 2 && a.tell) a.tell.said = "right";
  if (reading(sim) && a.tell?.said === "wrong" && !wild) {
    // (He is beaten when the move is over, not before: it is the wrong answer that costs, whenever he gave it.)
    d.stun = 5;
    return;
  }
  d.stun = c.steal === 2 ? 6 : wild ? 26 : c.steal === 1 ? 13 : 16;
  if (c.steal !== 2) {
    // Gone by him before anybody can get across.
    if (h.man === d.i) {
      h.burst = Math.max(h.burst, wild ? 45 : 12);
      if (wild) openLane(sim, d, h);
    }
    if (!sim.human[0]) {
      a.tell = null;
      a.think = sim.n;
      sim.drive = sim.n + 80;
    }
  }
}

/** A finger on the ball: no steal, but it costs them time. */
function tipped(sim: HoopSim, d: Ent, h: Ent) {
  sim.runOff(Math.round(HZ * softness(sim)));
  heatUp(sim, d, "tip");
  if (reading(sim) && sim.arc!.settled !== sim.n) {
    sim.arc!.settled = sim.n;
    readRight(sim, h);
  }
  sim.arc!.wary[h.team] = Math.min(1, sim.arc!.wary[h.team] + 0.06);
  sim.events.push({ k: "tip", n: sim.n, e: h.i, by: d.i, ...(parkFirst(sim, d) ? { one: true } : {}) });
}

/** He has thrown himself about: the man he was guarding is gone, and nobody else is there yet. */
function openLane(sim: HoopSim, d: Ent, h: Ent) {
  sim.arc!.gone = { e: h.i, until: sim.n + 170 };
  for (const o of sim.ents) if (o.side === d.side && o !== d) o.late = Math.max(o.late, 24);
}

/** BLOCK: up at the shot, or at the rebound. With nothing to go up for he goes up anyway, and pays for it coming down. */
export function arcContest(sim: HoopSim, d: Ent) {
  const a = sim.arc!;
  if (d.load) return;
  const hard = press(a, sim.n, d.team);
  const seen = asSeen(sim, d);
  const c = seen?.act === "contest" ? seen : cueFor(sim, d);
  // The ball has just left, or the question just closed: his hands go up, and that is all.
  if (reading(sim) && hard <= 2 && c.act !== "contest" && !c.id && (sim.n - a.ended < READ.grace || sim.ents.some((o) => o.side !== d.side && o.since < READ.grace && Math.hypot(o.x - d.x, o.y - d.y) < 11))) {
    d.hands = 12;
    return;
  }
  if (reading(sim) && c.ask && a.tell) a.tell.said = "wrong";
  d.react = -1;
  d.hands = 0;
  d.big = c.act === "contest" && hard <= 3 ? c.big : 1;
  if (reading(sim) && hard > 3 && d.big !== 2) {
    // (Jumping at everything opens the lane as surely as swinging at everything.)
    const h = sim.handler();
    if (h && h.side !== d.side && h.man === d.i) {
      h.burst = Math.max(h.burst, 45);
      openLane(sim, d, h);
    }
  }
  if (c.act !== "contest" && !sim.ents.some((o) => o.side !== d.side && Math.hypot(o.x - d.x, o.y - d.y) < 11)) {
    d.big = 0;
    d.hands = 30;
    return;
  }
  d.chase = c.chase ? c.who : -1;
  if (c.what === "lob") {
    // Up at the top as it gets there.
    const wait = d.big === 2 ? sim.ball.pT - sim.ball.pt - ARC.top : 0;
    if (wait > 0) d.load = wait;
    else sim.takeOff(d);
    return;
  }
  if (seen?.what === "block" && seen.big === 2 && d.big === 2 && lateBlock(sim, d, seen)) return;
  const sh = c.what === "block" ? sim.ents[c.who]?.shot : null;
  if (sh && d.big === 2) flyTo(sim, d, sim.ents[c.who]);
  if (sh && d.big === 2) handUp(sim, d, sim.ents[c.who]);
  const wait = sh && d.big === 2 ? sh.ideal - sh.t - ARC.top : 0;
  if (wait > 0) d.load = wait;
  // (A press that was late getting here has him already on his way up.)
  else sim.takeOff(d, sh && d.big === 2 ? Math.min(a.late.n === sim.n ? a.late.by : 0, 10) : 0);
}

/** He went up on gold, but the ball had left by the time his press got here: it still gets a hand on it while it is on its way. */
function lateBlock(sim: HoopSim, d: Ent, c: Cue): boolean {
  const f = sim.ball.fl;
  const e = sim.ents[c.who];
  if (sim.ball.state !== "shot" || !f || !e || f.shooter !== e.i || f.kind === "ft" || e.since > sim.arc!.late.by) return false;
  d.jump = Math.max(1, 28 - ARC.top - e.since);
  const spot = f.three ? 2 : f.kind === "jumper" ? 1 : 0;
  const q = (c.chase ? chaseOdds(sim, d, e, f.kind === "dunk") : blockOdds(sim, d, e, spot, f.kind === "dunk")) * swatter(sim, d);
  const roll = sim.rng.next();
  const went = f.make;
  const k = softness(sim);
  if (f.make && roll < (q + (1 - q) * 0.2) * k) {
    f.make = f.swish = false;
    f.x1 += CT.rimR * 0.9 * (d.x < e.x ? 1 : -1);
  }
  if (roll < (went ? q * k : q * swats(k))) sim.swat(e, d);
  return true;
}

/** How many more of the shots that were missing anyway he sends back, so that softer settings show as many blocks. */
const swats = (k: number) => 1 + (1 - k) * 1.7;

/** The chance a jump timed right sends this shot back. */
function blockOdds(sim: HoopSim, d: Ent, e: Ent, spot: 0 | 1 | 2, dunk: boolean): number {
  return clamp([0.25, 0.14, 0.09][spot]! * (1 + (d.pl.a.blk - 62) * 0.013 + (d.pl.ht - e.pl.ht) * 0.02) * (dunk ? 0.8 : 1) * (1 + sim.bx(d.pl, "rimprot") * 0.5) + (onFire(sim, d.team) ? ARC.fireHands : 0), 0.06, 0.6);
}

/** What the person guarding was looking at when he pressed, if his press took a while to get here. */
function asSeen(sim: HoopSim, d: Ent): Cue | null {
  const a = sim.arc!;
  if (a.late.n !== sim.n || a.late.side !== 1 || a.late.by <= 0) return null;
  const at = sim.n - a.late.by;
  for (let k = a.shown.length - 1; k >= 0; k--) if (a.shown[k]!.n <= at) return a.shown[k]!.d === d.i ? a.shown[k]!.c : null;
  return null;
}

/** Once a step: a person's move against a person comes to its end, and what the defender is being shown is written down. */
export function arcStep(sim: HoopSim) {
  const a = sim.arc!;
  for (const t of [0, 1] as const) {
    if (a.fire[t] > sim.n) a.burning[t] = true;
    else if (a.burning[t]) {
      a.burning[t] = false;
      sim.events.push({ k: "cold", n: sim.n, team: t });
    }
  }
  if (a.turned.trip !== sim.trips) a.turned = { trip: sim.trips, n: sim.n };
  const tell = a.tell;
  if (tell?.beat !== undefined) {
    const h = sim.ents[tell.e]!;
    const has = sim.ball.state === "held" && sim.ball.holder === h.i && sim.phase === "live";
    if (!has || (h.act !== "idle" && tell.t < 14)) (a.tell = null), (a.ended = sim.n);
    else if (++tell.t >= tell.T || h.act !== "idle") {
      a.tell = null;
      a.ended = sim.n;
      const d = sim.ents[h.man];
      if (d && d.side !== h.side && Math.hypot(d.x - h.x, d.y - h.y) < 8) {
        a.last = { n: sim.n, h: h.i, d: d.i, dx: tell.dx, dy: tell.dy, beat: tell.beat };
        let out = arcRead(sim, h, d, tell.dx, tell.dy, tell.beat, tell);
        if (playing2(sim)) out = breakHim(sim, h, d, out, reading(sim) ? tell.said === "wrong" : wrongWay(sim, d, tell.dx, tell.dy) || !!tell.caught, tell.move, tell.dx, tell.dy, reading(sim) && tell.said === undefined, !!tell.caught);
        d.stun = Math.max(d.stun, out);
        if (d.stun >= 24) heatUp(sim, h, "ankles");
      }
    }
  }
  if (sim.human[0] && sim.ball.state === "held") {
    const h = sim.ents[sim.ball.holder]!;
    a.spots.push({ n: sim.n, e: h.i, x: h.x, y: h.y, open: sim.openness(h), speed: Math.hypot(h.vx, h.vy), toward: sim.toward(h), lob: sim.side(0).filter((m) => m !== h && sim.canLob(h, m)).map((m) => m.i) });
    if (a.spots.length > 48) a.spots.splice(0, 16);
  }
  if (!sim.human[1]) return;
  const d = sim.ents[sim.ctrl[1]];
  // Where his thumb has pointed while the question was open. (Once he has it right, that is his answer.)
  const now = a.tell;
  if (now?.k === "move" && reading(sim) && now.t <= READ.open) now.held = [sim.sx[1], sim.sy[1]];
  if (d && now?.k === "move" && reading(sim) && ASKS[now.move] === "feet" && now.t > READ.open && now.said !== "right" && sim.steering(1) && sim.ents[now.e]!.man === d.i) {
    const along = (x: number, y: number) => (Math.hypot(x, y) > 0.12 ? (x * now.dx + y * now.dy) / Math.hypot(x, y) : 0);
    const dot = along(sim.sx[1], sim.sy[1]);
    if (dot > 0.5) now.said = dot - (now.held ? along(now.held[0], now.held[1]) : 0) > 0.25 ? "right" : now.said === "wrong" ? "wrong" : "with";
    else if (dot < -0.5 && now.t > READ.open + 8) now.said = "wrong";
  }
  if (d) a.shown.push({ n: sim.n, d: d.i, c: cueFor(sim, d) });
  if (a.shown.length > 48) a.shown.splice(0, 16);
}

/** What was in front of the man with the ball when he pressed, if his press took time to get here. */
function sawThen(sim: HoopSim, e: Ent) {
  const a = sim.arc!;
  if (a.late.n !== sim.n || a.late.side !== 0 || a.late.by <= 0 || sim.ball.holder !== e.i || sim.phase !== "live") return null;
  const at = sim.n - a.late.by;
  for (let k = a.spots.length - 1; k >= 0; k--) {
    if (a.spots[k]!.e !== e.i) return null;
    if (a.spots[k]!.n <= at) return a.spots[k]!;
  }
  return null;
}
/**
 * SHOOT that took time to get here counts as he saw it: as open as he was, with the run-up he had (a dunk is a dunk), and from behind the line if that is where he was and
 * he has run over it since. (Only a step or two: any further and it is a new spot.)
 */
export function arcSpot(sim: HoopSim, e: Ent) {
  const p = sawThen(sim, e);
  if (!p) return;
  const far = Math.hypot(p.x - e.x, p.y - e.y);
  if (far < 6) sim.arc!.open = { n: sim.n, e: e.i, v: Math.max(p.open, sim.openness(e)), speed: p.speed, toward: p.toward };
  if (far < 6 && isThree(p.x, p.y) && !isThree(e.x, e.y)) {
    [e.x, e.y] = [p.x, p.y];
    e.vx = e.vy = 0;
  }
}
/** PASS that took time to get here: the lob was there when he threw it. */
export const arcLob = (sim: HoopSim, e: Ent, t: Ent) => !!sawThen(sim, e)?.lob.includes(t.i) && rimDist(t.x, t.y) < 19;

/** A stick that was on its way when the move was settled still answers it. */
export function arcLateStick(sim: HoopSim) {
  const a = sim.arc!;
  const l = a.last;
  if (!l || a.late.n !== sim.n || a.late.side !== 1 || sim.n - l.n > a.late.by || sim.phase !== "live") return;
  const [h, d] = [sim.ents[l.h]!, sim.ents[l.d]!];
  if (sim.ctrl[1] !== d.i || sim.ball.state !== "held" || sim.ball.holder !== h.i || h.act !== "idle") return;
  if (sim.sx[1] * l.dx + sim.sy[1] * l.dy <= 0.5 * Math.hypot(sim.sx[1], sim.sy[1]) || !sim.steering(1)) return;
  a.last = null;
  if (arcRead(sim, h, d, l.dx, l.dy, l.beat) === 0) d.stun = d.down = 0;
}

/**
 * A shot against somebody on a slow line: his BLOCK may still be on its way. The ball takes as long to get there as his last press
 * did, half a second at the most, or the play would be over before he had a say. Nobody else's shots change.
 */
export function arcWait(sim: HoopSim, e: Ent): number {
  const a = sim.arc!;
  if (!sim.human[0] || !sim.human[1]) return 0;
  const lag = a.lag[e.team === 0 ? 1 : 0];
  const d = sim.ents[sim.ctrl[1]];
  return lag > 0 && d && Math.hypot(d.x - e.x, d.y - e.y) < ARC.leap + 1 ? Math.min(30, lag - ARC.jumpLo + 4) : 0;
}

/** A computer defender's jump: did he time it? The better he is up there, the more often. */
export const arcTime = (sim: HoopSim, d: Ent): 0 | 2 => (sim.rng.next() < clamp(0.22 + (d.pl.a.idf * 0.5 + d.pl.a.blk * 0.5 - 60) * 0.007 + (onFire(sim, d.team) ? 0.1 : 0), 0.08, 0.5) ? 2 : 0);

/**
 * What a hand in his face at the right moment takes off a shot, and the chance it is sent back, make or miss. `late` = the
 * release took this long to get here: the jump is judged where it was when he let go.
 */
export function arcBlock(sim: HoopSim, e: Ent, spot: 0 | 1 | 2, dunk: boolean, late = 0): { by: Ent | null; p: number; off: number; miss: number } {
  const k = softness(sim);
  let by: Ent | null = null;
  let p = 0;
  let off = 0;
  for (const d of sim.ents) {
    const up = sim.n - late - (d.took ?? -999);
    const more = reachMore(sim, d, e);
    if (d.side === e.side || up <= 0 || up >= 28 || (d.jump <= 0 && late === 0) || (d.big !== 2 && !(late > 0 && d.good)) || (!more && d.i !== e.man && d.chase !== e.i && isGone(sim, e))) continue;
    const r = Math.hypot(d.x - e.x, d.y - e.y);
    const reach = (d.chase === e.i ? 5.2 : 4.4) + (d.pl.ht - 78) * 0.05 + more;
    if (r > reach) continue;
    const mine = sim.human[1] && sim.ctrl[1] === d.i;
    // (A helper coming over late bothers it less than the man who stayed with him.)
    off = Math.max(off, (mine || d.i === e.man ? 0.055 : 0.04) * k * clamp(1.35 - r / reach, 0.35, 1));
    const q = (d.chase === e.i ? chaseOdds(sim, d, e, dunk) * (mine ? 1 : 0.8) : blockOdds(sim, d, e, spot, dunk) * (mine ? 1 : d.i === e.man || more ? 0.7 : 0.4)) * swatter(sim, d);
    if (q > p) [p, by] = [q, d];
  }
  // Softer: he sends back fewer that were going in and more that were not, so there are as many to see.
  return { by, p: p * k, off, miss: Math.min(0.75, p * swats(k)) };
}

/**
 * The end of a wind-up: he goes. If a person guards him, where that thumb is pointing answers it: with him = a wall (he
 * is stopped cold), against him = broken ankles, nowhere = the ratings settle it. Returns the freeze, in steps.
 */
export function arcRead(sim: HoopSim, h: Ent, d: Ent, sx: number, sy: number, beat: number, tell?: Tell | null): number {
  if (!(sim.human[1] && sim.ctrl[1] === d.i)) return beat;
  if (reading(sim) && tell) {
    const ask = ASKS[tell.move];
    learn(sim, h, ask, tell.said);
    if (tell.turned && tell.said !== "right" && tell.said !== "with") beat = Math.min(38, Math.round(beat * 1.5) + 4);
    if (tell.said === "with") return 0;
    if (tell.said === "wrong") {
      openLane(sim, d, h);
      return Math.max(READ.wrong, Math.round(beat * 1.2));
    }
    if (tell.said !== "right" || ask !== "feet") return tell.said === "right" ? 0 : Math.round(beat * 0.85);
    if (sim.rng.next() > clamp(0.82 + (d.pl.a.pdf - fineOf(h.pl).hnd) * 0.007 + sim.bx(d.pl, "clamps") * 2, 0.6, 0.98)) return Math.min(beat, 5);
    // (Caught leaning he can still be right, but then it is all he can do to stay with him.)
    if (tell.caught && sim.rng.next() < READ.saved) return 0;
    wall(sim, h, d, sx, sy);
    if (sim.rng.next() < clamp(READ.take + (d.pl.a.pdf - fineOf(h.pl).hnd) * 0.005, 0.06, 0.4) * stakes(sim) * clean(sim) * grip(sim, h)) sim.turnover("steal", h, d, "strip");
    else readRight(sim, h);
    return 0;
  }
  if (!sim.steering(1)) return Math.round(beat * 0.85);
  const m = Math.hypot(sim.sx[1], sim.sy[1]) * (Math.hypot(sx, sy) || 1);
  const dot = (sim.sx[1] * sx + sim.sy[1] * sy) / m;
  if (dot < -0.25) return Math.max(16, Math.round(beat));
  if (dot < 0.5) return beat;
  if (sim.rng.next() > clamp(0.62 + (d.pl.a.pdf - fineOf(h.pl).hnd) * 0.009 + sim.bx(d.pl, "clamps") * 2, 0.45, 0.97)) return Math.min(beat, 5);
  wall(sim, h, d, sx, sy);
  return 0;
}

/**
 * A computer player's habit: how likely he is to drive rather than cross over. He leans one way, by who he is, enough to be learned. Each
 * time it is read he trusts it a little less, and it comes back.
 */
const habit = (sim: HoopSim, h: Ent): number => sim.arc!.habits.get(h.pl.id) ?? leaning(h);
function leaning(h: Ent): number {
  let k = 0;
  for (const c of h.pl.id) k = (k * 31 + c.charCodeAt(0)) >>> 0;
  // The more he can do with the ball, the less he gives away.
  const lean = clamp(0.34 - (fineOf(h.pl).hnd - 70) * 0.006, 0.14, 0.36);
  return 0.5 + (k % 2 ? lean : -lean);
}
function learn(sim: HoopSim, h: Ent, ask: Ask, said?: Tell["said"]) {
  if (sim.human[0] || !reading(sim) || ask === "stay") return;
  const v = habit(sim, h);
  // Read right, he goes to it less. Otherwise he drifts back to what he likes.
  const to = said === "right" ? (ask === "feet" ? v - 0.1 : v + 0.1) : v + (leaning(h) - v) * 0.15;
  sim.arc!.habits.set(h.pl.id, clamp(to, 0.15, 0.85));
}

/** Stopped cold: he runs into a chest, picks it up, and the ball is there for a moment. */
function wall(sim: HoopSim, h: Ent, d: Ent, sx: number, sy: number) {
  const k = Math.hypot(sx, sy) || 1;
  dash(d, h.x + (sx / k) * 2.7, h.y + (sy / k) * 2.7, 9);
  h.mv = 5;
  h.mvx *= 0.35;
  h.mvy *= 0.35;
  h.burst = 0;
  h.lock = reading(sim) ? READ.lock : 34;
  sim.drive = 0;
  cutOff(sim, h, d);
  if (sim.arc) sim.arc.think = sim.n + 16;
  heatUp(sim, d, "wall");
  sim.events.push({ k: "wall", n: sim.n, e: h.i, by: d.i });
}

/** Career: leave his man and take the one with the ball (the man who had him takes his). */
export function takeBall(sim: HoopSim, me: Ent) {
  const h = sim.handler();
  if (!h || h.side === me.side || h.man === me.i || !sim.arc) return;
  sim.arc.want = sim.n + 110;
}
function trade(sim: HoopSim, me: Ent) {
  const h = sim.handler();
  if (!h || h.side === me.side) return;
  const on = sim.ents[h.man];
  if (h.man === me.i || !on || on.side !== me.side) {
    sim.arc!.want = -1;
    return;
  }
  const r = rimDist(h.x, h.y) || 1;
  me.tx = h.x + ((CT.rimX - h.x) / r) * 3;
  me.ty = h.y + ((CT.rimY - h.y) / r) * 3;
  if (Math.hypot(me.x - h.x, me.y - h.y) > 8) return;
  const was = sim.ents[me.man];
  if (was) [was.man, on.man] = [on.i, was.i];
  [h.man, me.man] = [me.i, h.i];
  sim.arc!.want = -1;
  sim.events.push({ k: "cover", n: sim.n, cover: sim.cover });
}

// ── the computer with the ball ──────────────────────────────────────────────

/** Everybody else on a break: the two nearest the basket fly to it. */
export function arcFloor(sim: HoopSim) {
  const a = sim.arc!;
  for (const t of [0, 1] as const) a.wary[t] = Math.max(0, a.wary[t] - 0.00003);
  const h = sim.handler();
  if (!h || !sim.breaking() || rimDist(h.x, h.y) < 14) return;
  const mates = sim.side(0).filter((e) => e !== h && e !== (sim.career ? sim.me() : null)).sort((x, y) => rimDist(x.x, x.y) - rimDist(y.x, y.y));
  mates.slice(0, 2).forEach((e, k) => {
    e.tx = CT.rimX + (k ? 1 : -1) * (e.y > 26 ? 13 : 3);
    e.ty = e.y > 26 ? 18 : 8;
    if (e.cut === 0 && rimDist(e.x, e.y) < 27 && rimDist(e.x, e.y) > 8) e.cut = 1;
  });
}

/** After the defense has its spots: a career defender on his way to take the man with the ball. */
export function arcFeet(sim: HoopSim) {
  const me = sim.career && sim.arc!.want > sim.n ? sim.me() : null;
  if (me && me.side === 1) trade(sim, me);
}

/** The way round his man with more room, −1 or 1. */
const roomier = (h: Ent, d: Ent, ux: number, uy: number) => ((d.x - h.x) * uy - (d.y - h.y) * ux > 0 ? 1 : -1);

export function cpuArcade(sim: HoopSim, side: 0 | 1) {
  const a = sim.arc!;
  const b = sim.ball;
  if (b.state !== "held") {
    a.tell = null;
    return;
  }
  const h = sim.ents[b.holder]!;
  if (h.side !== side) return;
  if (h.act !== "idle") {
    a.tell = null;
    return;
  }
  sim.ctrl[side] = h.i;
  const rng = sim.rng;
  if (a.on !== h.i || a.trip !== sim.trips) {
    a.on = h.i;
    if (a.trip !== sim.trips && !sim.breaking() && rng.next() < 0.4) sim.setPlay(rng.next() < 0.7 ? "pnr" : "post");
    a.trip = sim.trips;
    a.moved = 0;
    a.tell = null;
    a.tries = 0;
    a.think = sim.n + 8 + rng.int(8);
    sim.drive = 0;
  }
  const real = sim.hurry();
  const rim = rimDist(h.x, h.y);
  const ux = (CT.rimX - h.x) / (rim || 1);
  const uy = (CT.rimY - h.y) / (rim || 1);
  const d = sim.ents[h.man] ?? null;
  const gap = d ? Math.hypot(d.x - h.x, d.y - h.y) : 99;
  const front = !!d && (d.x - h.x) * ux + (d.y - h.y) * uy > 0;
  const beaten = !d || d.stun > 5 || !front;
  const lock = h.lock ?? 0;
  const run = (bend: number) => {
    h.tx = h.x + (ux * Math.cos(bend) - uy * Math.sin(bend)) * 9;
    h.ty = h.y + (ux * Math.sin(bend) + uy * Math.cos(bend)) * 9;
  };
  const stay = () => {
    h.tx = h.x;
    h.ty = h.y;
  };
  const shoot = () => {
    a.tell = null;
    // (The end of a close game: not this one, not yet. late.ts.)
    if (sim.opts.lateWise && holds(sim, h, sim.peek(h))) return;
    // (The last ball of a quarter is held, unless he is at the rim or the clock is on him.)
    if (say === "hold" && sim.clock > 1.5 * HZ && rimDist(h.x, h.y) >= 5 && sim.peek(h).kind !== "dunk") return;
    // Sometimes he only shows it, when there is somebody to send into the air.
    const eyes = sim.human[1] ? sim.ents[sim.ctrl[1]] : null;
    const near = !!eyes && eyes.side === 1 && eyes.stun <= 0 && eyes.jump <= 0 && Math.hypot(eyes.x - h.x, eyes.y - h.y) < 9;
    const show = near && real > 3 && sim.n - a.faked > 150 && rng.next() < 0.14 + (h.pl.a.iq - 70) * 0.004 + a.wary[h.team] * 0.2;
    sim.gather(h, true);
    if (show && h.shot && h.shot.kind !== "dunk") {
      h.shot.show = true;
      a.faked = sim.n;
    }
  };
  const now = sim.peek(h);
  const open = now.spot === 0 ? sim.openness(h) : Math.min(sim.openness(h), sim.openSoon(h) + 0.12);
  const read = now.spot === 0 ? now : sim.readAt(h, open, Math.hypot(h.vx, h.vy), 0);
  const ev = read.base * (read.three ? 3 : 2);
  // (The end of a quarter: holding the last ball, he does not let go because the pace says so.)
  const say = clockSense(sim, h);
  if (real < 1.3 && !(say === "hold" && sim.clock > 1.5 * HZ)) return shoot();
  // (What he asks of this shot, over and above what anybody would: his own game, and a ball that has not moved yet.)
  const like = !sim.career && a.rules.like ? LIKE : null;
  const early = !!like && a.moved < like.moved && real > 5;
  // (How far short of his usual share of threes this game is: over it, below nought.)
  const st = like ? h.st : null;
  const short = st ? clamp(h.pl.td.t3 / 100 - (st.tpa + (like!.settle * h.pl.td.t3) / 100) / (st.fga + like!.settle), -0.4, 0.4) : 0;
  const own = !like ? 0 : read.three ? -(like.lift + short * like.gain) : rim >= 5 ? short * like.gain + (rim >= 14 ? like.long : (h.pl.td.rim - 50) * like.rim) : 0;
  const asks = own + (early && say !== "quick" ? like.press : 0) - (say === "quick" ? 0.45 : 0);
  // (The quarter is about to end: what he has goes up.)
  if (say === "quick" && sim.gclock / HZ / sim.clockRate() < 3) return shoot();

  const wanted = (m: Ent) => {
    const risk = sim.passRisk(h, m).p;
    if (risk > 0.3) return -9;
    // (Down three late: the man behind the line is the one.)
    const only = sim.opts.lateWise && hunts(sim, h) ? (sim.peek(m).three ? 0.6 : -0.6) : 0;
    return only + worth(sim, m) * (rimDist(m.x, m.y) < 8 ? (like ? like.dish : 0.85) : 1) - risk * 1.1 + (m.pl.td.us - 50) * 0.005 * (like?.use ?? 1) + (like && sim.peek(m).three ? (m.pl.td.t3 - 35) * 0.004 : 0) + (m.cut > 0 && sim.beatHisMan(m) ? 0.35 : 0);
  };
  const person = sim.career ? sim.me() : null;
  const mate = person && person.side === side ? person : null;
  // (His takeover is on: everybody knows who gets it, without being asked. Not straight back again, though.)
  const his = feeds(sim, mate) && h.from !== mate!.i;
  const calling = !!mate && (his || sim.n - sim.asked.ball < CALL_FOR);
  // (The harder trial: how open he has to be before anybody forces it to him. A big man fronted inside, or anybody who has had his points.)
  let free = -9;
  if (mate && sim.career!.tough && !his) {
    if ((sim.career!.hot?.[0] ?? 0) + (mate.st?.pts ?? 0) >= FEED.cap) free = FEED.hot;
    else if (sim.career!.post && rimDist(mate.x, mate.y) < FEED.near) free = FEED.room;
  }
  // (Nor past the help that has come over.)
  const walled = !!mate && !his && WALL.on && WALL.shut && !!sim.career!.tough && !!sim.career!.post && rimDist(mate.x, mate.y) < WALL.near && sim.ents.some((o) => o.side !== side && o.i !== mate.man && o.stun <= 0 && Math.hypot(o.x - mate.x, o.y - mate.y) < WALL.seen && rimDist(o.x, o.y) < rimDist(mate.x, mate.y));
  const denied = !!mate && !his && !!sim.career!.tough && !!sim.career!.post && rimDist(mate.x, mate.y) < DENY.near && sim.openness(mate) < denies(sim.career!.tough);
  const fed = !!mate && !his && fedEnough(sim.career!, mate.st) && sim.openness(mate) < PACE.wide;
  const shut = fed || denied || walled || (free > -9 && sim.openness(mate!) < free);
  /** The man a person guards: he should see the ball. */
  const guarded = sim.human[1] ? (sim.ents[sim.ents[sim.ctrl[1]]?.man ?? -1] ?? null) : null;
  const best = (extra: number): [Ent | null, number] => {
    let to: Ent | null = null;
    let top = -1;
    for (const m of sim.side(side)) {
      // (Shut off, he is not an answer at all: before, he was still the best look and got it anyway.)
      if (m === h || (m === mate && shut)) continue;
      const w = wanted(m) + (m === mate && !shut ? 0.12 + sim.cred * 0.003 + (calling ? 0.3 : 0) : 0) + (m === guarded ? extra * (1 - a.wary[h.team]) - (a.rules.thief === 2 ? thief(sim, h.team) * 0.6 : 0) : 0);
      if (w > top) [top, to] = [w, m];
    }
    return [to, top];
  };
  const pass = (m: Ent, quick: boolean) => {
    a.moved++;
    const len = Math.hypot(m.x - h.x, m.y - h.y) || 1;
    // A cutter who is open now gets it now.
    const T = quick ? (d && d.stun > 0 ? 8 : 14) : Math.round(clamp(ARC.passT + rng.int(6) - (fineOf(h.pl).vsn - 70) * 0.1, 19, 32));
    const fake = !quick && !!guarded && sim.n - a.faked > 150 && rng.next() < 0.08 + (fineOf(h.pl).vsn - 70) * 0.004 + a.wary[h.team] * 0.25;
    if (fake) a.faked = sim.n;
    a.tell = { k: "pass", e: h.i, to: m.i, dx: (m.x - h.x) / len, dy: (m.y - h.y) / len, move: "hesi", t: 0, T, fake, n: sim.n };
  };


  // Career: he called for it. Whatever the man with the ball is doing (bringing it up, driving, waiting), an open man who asks
  // gets it, at once. Covered, he has to get open first: he is heard for as long as the call lasts.
  // (How well they know each other is how quickly he looks up, and how tight a pass he'll try. Never whether he listens.)
  if (mate && calling && !shut && (!a.tell || a.tell.k === "move" || a.tell.to !== mate.i) && !(rim < 6 && open > -0.2)) {
    const since = his ? h.caught : sim.n - sim.asked.ball;
    const heard = Math.round(clamp(16 - sim.cred * 0.13, 3, 15));
    const risk = sim.passRisk(h, mate).p;
    const room = sim.openness(mate);
    // (A man sealed off can be given it through a tighter way: bigman.ts.)
    if (since >= heard && risk <= 0.24 + sim.cred * 0.0012 + (mate.stance === "seal" ? 0.1 : 0) && room > -0.15 - sim.cred * 0.002 - (his ? 0.25 : 0)) {
      sim.asked.ball = -999;
      sim.drive = 0;
      return pass(mate, true);
    }
  }

  // (Ahead or tied at the end: he takes it out top and lets the clock go. And the last ball of any quarter is held.)
  if ((sim.opts.lateWise && stalls(sim, h, read.kind === "dunk")) || (say === "hold" && read.kind !== "dunk")) {
    a.tell = null;
    sim.drive = 0;
    if (rim < 24) run(Math.PI);
    else stay();
    return;
  }

  if (stunting(sim) && !a.tell && cpuGlass(sim, h)) return;
  // Up the floor, or out on the break: just go.
  if (rim > 25.8 && !a.tell && (rim > 29 || gap > 3.4)) {
    run(front && gap < 5 && d ? 0.9 * roomier(h, d, ux, uy) : 0);
    a.think = Math.max(a.think, sim.n + 4);
    if (!sim.breaking() || sim.n % 12 !== 0) return;
  }
  // At the rim he finishes.
  if (read.kind === "dunk" || (rim < 5 && (open > -0.85 || real < 5))) return shoot();

  const tell = a.tell;
  if (tell) {
    tell.t++;
    // He gathers himself the other way before he goes.
    h.tx = h.x - tell.dx * (tell.k === "move" ? 0.9 : 0.2);
    h.ty = h.y - tell.dy * (tell.k === "move" ? 0.9 : 0.2);
    // A man who has already lunged past him is not worth faking.
    if (tell.k === "move" && d && d.stun > 10) {
      a.tell = null;
      sim.drive = sim.n + 70;
      return;
    }
    if (tell.t < tell.T) return;
    a.tell = null;
    if (tell.fake) {
      a.think = sim.n + 4;
      return;
    }
    if (tell.k === "pass") return sim.throwBall(h, tell.to);
    a.tries++;
    a.ended = sim.n;
    a.settling = tell;
    sim.doMove(h, tell.dx, tell.dy, tell.move);
    a.settling = null;
    if (!((h.lock ?? 0) > 0)) sim.drive = sim.n + 62;
    a.think = Math.max(a.think, sim.n + 28);
    return;
  }

  // Going at the rim until somebody stops him.
  if (sim.n < sim.drive && lock === 0) {
    run(front && gap < 4.4 && d ? 0.95 * roomier(h, d, ux, uy) : 0.1);
    if (sim.n % 4 !== 0 || h.mv > 0) return;
    const wallUp = sim.ents.some((o) => o.side !== side && o.i !== h.man && o.stun <= 0 && Math.hypot(o.x - h.x, o.y - h.y) < 5 && (o.x - h.x) * ux + (o.y - h.y) * uy > 0);
    if (rim < 13 && wallUp) {
      const [m, w] = best(0.1);
      // (With his own man left behind, whoever steps up has left somebody.)
      if (m && w > ev + (beaten ? -0.2 : 0.1)) return pass(m, true);
    }
    if (rim < 15 && ev >= 0.95 && open > -0.2 && rng.next() < 0.3) return shoot();
    if (gap < 3.2 && front && Math.hypot(h.vx, h.vy) < 4) sim.drive = 0;
    return;
  }

  // With a screen set for him he comes off it.
  const pick = pickSide(sim, h, ux, uy);
  const big = sim.play === "pnr" && sim.screen >= 0 && sim.n - sim.screen > 4 && sim.n - sim.screen < 40;
  if ((pick || big) && lock === 0) {
    sim.drive = sim.n + 60;
    return;
  }
  stay();
  if (beaten && rim < 27 && lock === 0) {
    sim.drive = sim.n + 60;
    return;
  }
  // A clean look off the catch goes up without waiting.
  const since = ARC.shot - real;
  const cont = clamp(1.02 - Math.max(0, since - 2.2) * 0.085, 0.5, 1.02) - (h.pl.td.us - 50) * 0.004 * (like?.use ?? 1) + asks;
  if (sim.n % 6 === 0 && ev >= cont && open > (now.spot === 0 ? -0.3 : 0.15)) return shoot();
  if (sim.n < a.think) return;
  a.think = sim.n + 10 + rng.int(8);
  // Tired of dancing, or late: what he has is what he takes.
  if (ev >= cont - 0.08 && open > (since < 6 ? 0 : -0.4) && rng.next() < 0.5) return shoot();
  if (since > 4.5 && ev - own > (read.three ? 0.92 : 0.8) - Math.max(0, since - 5.5) * 0.06 && open > -0.75 && rng.next() < 0.7) return shoot();
  // (One who lives at the rim goes there, rather than pull up on the way.)
  if (like && lock === 0 && rim > 9 && real > 3 && !(early && rng.next() < 0.6) && rng.next() < (Math.max(0, h.pl.td.rim - 55) * (read.three ? 0.5 : 1) + Math.max(0, -short) * 100) * like.go) {
    sim.drive = sim.n + 60;
    return;
  }
  // The man a person guards sees it early in the trip, wherever the person is.
  const off = !!guarded && guarded !== h;
  const [m, w] = best(off && a.tries === 0 ? 0.45 : 0.15);
  if (m === mate && m && !shut && (calling || rng.next() < 0.3 + sim.cred * 0.004) && w > 0.6) return pass(m, false);
  const wPass = m ? clamp((w - Math.max(ev, 0.75)) * 1.6 + 0.3 + (lock > 0 ? 0.6 : 0) + (off && m === guarded ? 0.5 : 0) + a.tries * 0.15, 0.05, 1.5) * (early ? like!.pass : 1) : 0;
  const wMove = lock > 0 || real < 2.4 || !d ? 0 : clamp(0.7 + (fineOf(h.pl).hnd - 68) * 0.018 + (h.pl.td.rim - 50) * 0.006 - a.tries * 0.1, 0.2, 1.3) * (off || !guarded ? 1 : 1 - Math.min(0.9, thief(sim, h.team) * 1.5));
  if (!wMove && !wPass) return real < 4 ? shoot() : undefined;
  if (m && rng.next() * (wPass + wMove) < wPass) return pass(m, false);
  if (!wMove) return real < 4 ? shoot() : undefined;
  if (gap > 6.5 && d) {
    // Nobody up on him: walk it at him and look again.
    run(0);
    sim.drive = sim.n + 16;
    a.think = sim.n + 12;
    return;
  }
  // Left, right or straight at him.
  const s = rng.next() < 0.5 ? 1 : -1;
  const roll = rng.next();
  const straight = roll > 0.8;
  const [dx, dy] = straight ? [ux, uy] : [-uy * s * 0.86 + ux * 0.5, ux * s * 0.86 + uy * 0.5];
  const hnd = fineOf(h.pl).hnd;
  const wary = a.wary[h.team];
  const fake = !!guarded && sim.n - a.faked > 110 && rng.next() < 0.06 + (hnd - 65) * 0.006 + wary * 0.3;
  if (fake) a.faked = sim.n;
  if (reading(sim)) {
    // His habit says which kind it is. (Now and then he goes against it, and that is the habit being a chance and not a rule.)
    const drives = rng.next() < habit(sim, h);
    const kind: MoveKind = drives ? (roll < 0.45 ? "burst" : roll < 0.75 ? "inout" : "spin") : roll < 0.45 ? "cross" : roll < 0.75 ? "behind" : "between";
    const ahead = drives && rng.next() < 0.3;
    a.tell = { k: "move", e: h.i, to: -1, dx: ahead ? ux : dx, dy: ahead ? uy : dy, move: kind, t: 0, T: READ.tell + rng.int(5), fake, n: sim.n };
    return;
  }
  const move: MoveKind = straight ? "burst" : roll < 0.4 ? "cross" : roll < 0.6 ? "behind" : roll < 0.72 && gap < 4.2 ? "spin" : "between";
  a.tell = { k: "move", e: h.i, to: -1, dx, dy, move, t: 0, T: Math.round(clamp(ARC.moveT + rng.int(6) - (hnd - 70) * 0.12, 22, 36)), fake, n: sim.n };
}
