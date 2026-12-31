/**
 * Rebuild NBA · Gameday — the game itself. Pure: no drawing, no clock, no Math.random.
 *
 * One HoopSim is one stretch of basketball stepped 60 times a second. Everything a person (or the computer) does
 * is an INPUT recorded with the step it happened on; the same seed, players and inputs always give the same game,
 * step for step. That one rule is what lets a played game be saved, checked, finished by the engine if you leave,
 * and played between two phones. Both sides are players: `side` 0 has the ball first, 1 defends.
 *
 * Ratings set the limits (how fast he moves, what his shot is worth, how wide his timing window is); the thumb
 * decides inside them. Tuning numbers that touch make chances live in shot.ts next to the engine's own.
 */
import type { LookPatch } from "./appearance";
import { anOf, DOWNHILL_SPEED, DUNK_STEPS, EURO_OPEN, FADE_DRIFT, FADE_OPEN, fineOf, FLOATER_BLOCK, fxOf, SHARES, HANDLES, HOOK_BLOCK, RELEASE, REVERSE_BLOCK, CHARGE_BY, CHARGE_OWN, SIG_CHARGE, SIG_FAST, TO_SHOOT, SIG_LATE, SIG_STEPS, SIG_TRIPS, type BadgeId, type CareerExt, type CareerRules } from "./career";
import { makeRng, type Rng } from "@/lib/games/rng";
import { TUNE } from "../engine";
import type { NAttrs, NPos, NTend } from "../types";
import { cpuOffense, crash, defend, offenseSpots, startSpots } from "./ai";
import { Arc, ARC, arcBlock, arcContest, arcFeet, arcFloor, arcLateStick, arcLob,  arcReach, arcRead, arcSpot, arcStep, arcWait, cpuArcade, heatUp, isGone, LIKE, onFire, READ, reading, rushed, softness, takeBall, type ArcadeRules } from "./arcade";
import { PACE, fedEnough, DENY, denies } from "./career";
import { lateFoul } from "./late";
import { breakHim, charged, crowd, layThere, leaning, playing2, PLAYS2, poster, seenIt, type Fell } from "./plays";
import { KEY, keyedCost, keying } from "./keyed";
import { overHim, stopped, thumbSays, yields } from "./rim";
import { FULL, runs, smothers, taking } from "./takeover";
import { stopper, stops } from "./stopper";
import { ownStep } from "./takeovers";
import { deadBall, driveLeft, shotOver } from "./takeovers/defense";
import { again, boardMore, boardUp, offHisShot, outlet, REB, tapAhead, upAgain } from "./takeovers/rebounding";
import { anew, forget, longer, spentIt } from "./takeovers/base";
import { BUMP, comesOutOf, fromTheLine, intoHim, moves, through } from "./takeovers/finishing";
import { atOnce, atTheRim, thrownTo, upToHim } from "./takeovers/playmaking";
import { farAs, inAir, inSpot, letsGo, second, shotFrom, staysUp, wentIn } from "./takeovers/shooting";
import { boards, bursts, FEEL, firstStep, handles, hisDefense, hisShot, hangs, nose, inTheAir, isHim, leaves, onTheMoney, seesIt, springs, starts, tired, tiring, zips } from "./ratings";
import { roomy } from "./glass";
import { canGlass, caughtHow, type Caught, chaserOf, cpuChase, dived, glassAt, leapAt, lobHang, offGlass, reachFor, STUNT, stunting, trailer } from "./stunts";
import { askStep, goesOut, STOP, stopFor, Stops, type StopWhy } from "./stops";
import { AHEAD, aside, byHisFeet, givesWay, onTheFloor, openLane, turnShare } from "./ahead";
import { callOf, isPerfect, type Call } from "./call";
import { FLOW, flowing, getBack, giveOver, hurrying, leak, outPass, outStep, runOut, stopBall, takeOut, workIt } from "./flow";
import { clamp, CORNER_Y, CT, rimDist } from "./court";
import { BIG, bigOn, bigStep, boxSpot, canPost, glutted, atHome, boxPress, grip, heldOff, holdsUp, postGain, postLoose, postRating, postShot, walled } from "./bigman";
import { cutsOff, onHisFeet, slides, stepped } from "@/lib/park/game/onball";
import { bothered, conOf, edgeChance, FIVE, fullGold, GOLD, goldChance, goldOf, goldRules, handOf, lands, type Gold } from "@/lib/park/game/gold";
import { openBall, overLine, parkLines, Park, parkAfter, parkAir, parkBall, parkChase, parkCheck, parkSlam, parkDefense, parkIn, parkOffense, parkPin, parkPts, parkRun, parkSteer, parkUnturn, type ParkRules } from "@/lib/park/game/rules";
import { dunkReach, flightSteps, FOOT_AFTER, FOOT_STEPS, FOOT_WINDOW, strideSteps, HOLD_MAX, IDEAL, judge, LIFT, ordinaryFt, perfectHalf, readFt, readShot, SHOT, shotRating, type Foot, type Grade, type ShotKind, type ShotRead } from "./shot";
import { ftGold, ftOdds } from "./ft-line";

export type { Grade, ShotKind, ShotRead } from "./shot";

export const HZ = 60;
const DT = 1 / HZ;

/** What the game needs to know about a player. Built from a league player or a pack player. */
export interface PPlayer {
  id: string;
  n: string;
  j: string;
  p: NPos;
  /** Height in inches. */
  ht: number;
  /** Weight in pounds, and a created player's chosen look (appearance.ts). Looks only: the game never reads them. */
  wt?: number;
  look?: LookPatch;
  /** The computer's man with a look of his own: drawn like everybody else on the floor, not in the finer model a person's own player has. */
  far?: boolean;
  a: NAttrs;
  td: NTend;
  /** A Career player's finer ratings, badges and chosen moves (career.ts). Nobody else has this. */
  cx?: CareerExt;
  /** A way of playing that is his alone (career/tale/cast.ts). "runs": without the ball he is always on his way somewhere, and it doesn't tire him. */
  way?: "runs";
}
export const toPlayer = (p: { id: string; n: string; j: string; p: NPos; ht: number; wt?: number; look?: LookPatch; a: NAttrs; td: NTend; cx?: CareerExt }): PPlayer => ({ id: p.id, n: p.n, j: p.j, p: p.p, ht: p.ht, ...(p.wt ? { wt: p.wt } : {}), ...(p.look ? { look: p.look } : {}), a: p.a, td: p.td, ...(p.cx ? { cx: p.cx } : {}) });

export interface ShotState {
  /** `plays`: this dunk has come to the men in its way; who it went over; and he went through him, so it is good. */
  met?: boolean;
  over?: number | undefined;
  sure?: boolean;
  kind: ShotKind;
  /** Steps since SHOOT went down; the top of the jump; when the feet leave the floor. */
  t: number;
  ideal: number;
  lift: number;
  /** Step of the release counted from the press, or −1 while the ball is still in his hands. */
  rel: number;
  read: ShotRead;
  /** Half-widths of the perfect and good windows (steps), for the cue on the floor. */
  pw: number;
  gw: number;
  /** Park, and arcade `guard`: what he has of the gold right now (park/game/gold.ts); `pw` and `gw` follow it while he holds the ball. */
  gold?: Gold;
  /** A computer player's shot: released at the top, worth exactly the rating. */
  auto: boolean;
  /** How open he was at the gather (a closeout after that still counts against him). */
  open: number;
  /** Tough Shot Maker: he stays up there this many steps longer (takeovers/shooting.ts). */
  hung?: number;
  /** Where he took off from. */
  gx: number;
  gy: number;
  /** A computer thumb: the step it will let go on. */
  plan?: number;
  /** His speed when he gathered, feet a second (Career's badges read it). */
  sp?: number;
  /** Career: the chosen move this shot is ("euro", "reverse", "floater", "fade", "hook", a dunk's id…), for the game and the drawing. */
  st?: string;
  /** A lay-up with steps in it: which one (shot.ts FEET). The drawing shows it, and he goes up `FOOT_STEPS` later. */
  foot?: Foot;
  /** Arcade: he is only showing it. The ball comes back down before his feet leave the floor. */
  show?: boolean;
}

export interface Ent {
  i: number;
  side: 0 | 1;
  pl: PPlayer;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing, radians (0 = toward +x). */
  dir: number;
  /** Feet off the floor. */
  z: number;
  act: "idle" | "shoot";
  shot: ShotState | null;
  /** Who he guards (a defender) or who guards him (on offense); −1 on an empty floor. */
  man: number;
  /** Where the computer wants him, and the spot on the floor he is filling (offense). */
  tx: number;
  ty: number;
  slot: number;
  /** Steps he is frozen by a dribble move; steps left of his own move; steps until he can make another. */
  stun: number;
  mv: number;
  mvx: number;
  mvy: number;
  cd: number;
  /** Steps until a person's own reach is ready again. */
  rcd: number;
  /** Steps left of a contest jump, and steps until he reacts to a shot going up. */
  jump: number;
  react: number;
  /** Steps left of "hands up, ready": he goes up by himself with the next shot near him. */
  hands: number;
  /** Steps left of the first step out of a dribble move (a little quicker than he can normally go). */
  burst: number;
  /** The kind of his last dribble move (its place in MOVES), for the screen. */
  mk: number;
  /** Moves strung together without a break, and steps since the last one began. */
  combo: number;
  since2: number;
  /** Steps into a cut to the rim (0 = not cutting), and steps until a defender off the ball reacts to one. */
  cut: number;
  late: number;
  /** On fire: three makes in a row, until he misses. */
  hot: boolean;
  /** Steps since he caught a pass (999 = long ago), and who threw it. */
  caught: number;
  from: number;
  /** Steps since his last release (for the follow-through), 999 when long ago. */
  since: number;
  st: PStat;
  /** His team (0 home, 1 away; fixed), and his place on its roster. `side` is the ROLE: 0 has the ball, 1 defends. */
  team: 0 | 1;
  ri: number;
  /** Arcade: throwing himself at a spot (x, y, steps left); how well his jump was timed (2 = gold); steps he is shut down for with the ball. */
  dash?: [number, number, number] | null;
  big?: 0 | 1 | 2;
  lock?: number;
  /** Arcade: steps until a jump he has already decided on. */
  load?: number;
  /** `plays`: steps left of being on the floor or off balance, and how long he has stood still (a man who is set). */
  down?: number;
  /** `stunts`: whose shot he is going for from behind (−1 = nobody's). */
  chase?: number;
  still?: number;
  /** Arcade: the step he left the floor, and whether that jump was timed (kept after he lands, for a release still on its way). */
  took?: number;
  good?: boolean;
  /** Career, arcade (bigman.ts): how he stands, for the picture. */
  stance?: "" | "screen" | "roll" | "pop" | "seal" | "boxout" | "boxed" | "wall" | "back" | "backed";
  /**
   * For the picture, with `stance`: the step it began, and the other man's place in `ents` ("back", "backed", "boxout",
   * "boxed", "seal": who is on him; "screen", "roll", "pop": who it is for; "wall": whose shot). −1 = nobody.
   */
  stanceAt?: number;
  stanceOn?: number;
  /** His move out of a post up and the step it began. "spin" and "dropstep" turn him over `POST_TURN` steps; "hook" and "fade" are also the shot's `st`. */
  post?: "" | "hook" | "spin" | "dropstep" | "fade";
  postAt?: number;
  /** Career, arcade: he has chosen to hold his ground with his hands up instead of going up, until this step. */
  wallUntil?: number;
  /** Career, arcade: what boxing out is worth to him on this rebound (under 0: he is the one boxed out). */
  box?: number;
}

/** One player's line. `sec` is steps on the floor (60 a second), `pm` is plus-minus. */
export interface PStat {
  fga: number;
  fgm: number;
  tpa: number;
  tpm: number;
  pts: number;
  ast: number;
  tov: number;
  stl: number;
  blk: number;
  orb: number;
  drb: number;
  fta: number;
  ftm: number;
  pf: number;
  sec: number;
  pm: number;
  started: boolean;
}
export const zeroStat = (): PStat => ({ fga: 0, fgm: 0, tpa: 0, tpm: 0, pts: 0, ast: 0, tov: 0, stl: 0, blk: 0, orb: 0, drb: 0, fta: 0, ftm: 0, pf: 0, sec: 0, pm: 0, started: false });

export interface Flight {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  t: number;
  T: number;
  peak: number;
  make: boolean;
  swish: boolean;
  /** An air ball never touches the rim. */
  air: boolean;
  /** Arcade: let go on the very step (call.ts). */
  perfect?: boolean;
  shooter: number;
  three: boolean;
  kind: ShotKind;
  /** Where a miss kicks off to: speed across the floor and up. */
  bx: number;
  by: number;
  bz: number;
}

export interface Ball {
  state: "held" | "shot" | "pass" | "loose" | "net";
  holder: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fl: Flight | null;
  /** A pass in the air: who it is going to and how far along it is. */
  to: number;
  pt: number;
  pT: number;
  px: number;
  py: number;
  pz: number;
  /** Steps since the last shot was decided. */
  dead: number;
  /** A pass that is going to be picked off: by whom, and how far along its flight (0…1). */
  pick: number;
  pickAt: number;
  /** Thrown up at the rim for him to go and get. */
  lob: boolean;
}

export type FoulWhy = "reach" | "hit" | "early" | "late";
export type Ev =
  | { k: "gather"; n: number; e: number; kind: ShotKind }
  | { k: "release"; n: number; e: number; grade: Grade; err: number; delta: number; chance: number; base: number; kind: ShotKind; three: boolean; dist: number; auto: boolean; /** Park: let go on the very step. It goes in. */ perfect?: boolean; /** Park: how much he was bothered, 0 to 1, and whether it was in the gold. */ con?: number; gold?: boolean; /** Five on five and career with the gold: how the release was by the old windows, which is what the grade goes by. */ touch?: Grade }
  | { k: "make"; n: number; e: number; pts: number; swish: boolean; kind: ShotKind; grade: Grade; oop?: boolean; glass?: boolean; over?: number; /** Arcade: what kind it was, and over whom a dunk went down (call.ts). */ call?: Call; under?: number }
  | { k: "miss"; n: number; e: number; air: boolean; kind: ShotKind }
  | { k: "bounce"; n: number; v: number }
  | { k: "pass"; n: number; e: number; to: number; lob?: boolean }
  | { k: "hot"; n: number; e: number; on: boolean }
  | { k: "move"; n: number; e: number; timed: boolean; beat: number; move: MoveKind }
  | { k: "block"; n: number; e: number; by: number; /** `stunts`: what he did with it (then the event comes as the ball leaves the hand). */ how?: "swat" | "reject" | "pin"; chase?: boolean }
  | { k: "steal"; n: number; e: number; by: number; how: "pass" | "strip" }
  | { k: "clock"; n: number; /** Not the shot clock: he just lost it (a travel, a pass into the seats). */ lost?: boolean }
  | { k: "play"; n: number; play: PlayId }
  | { k: "trip"; n: number }
  /** Arcade career: his legs have gone (once each time it happens). */
  | { k: "tired"; n: number; e: number }
  /** `plays`: `e` was put down by `by` and slides the way (dx, dy) on the game's floor; he is out of it for `T` steps. */
  | { k: "down"; n: number; e: number; by: number; how: Fell; dx: number; dy: number; T: number; slide?: boolean }
  /** `stunts`: `e` leaves the floor after `on`'s shot; his hand and the ball meet in `hit` steps. */
  | { k: "up"; n: number; e: number; on: number; how: "block" | "chase"; hit: number; early: boolean }
  /** `stunts`: `e` is running down `on`, who is going up. */
  | { k: "chase"; n: number; e: number; on: number }
  /** `stunts`: thrown off the backboard; and what became of that, or of a lob. */
  | { k: "glass"; n: number; e: number; to: number; hit: number; x: number; y: number; z: number }
  | { k: "lob"; n: number; e: number; how: Caught; by?: number }
  | { k: "dive"; n: number; e: number; ok: boolean; dx: number; dy: number }
  /** `plays`: `by` was set and `e` ran him over: the other team's ball. */
  | { k: "charge"; n: number; e: number; by: number }
  /** (`early`: begun on a friend's phone before the game has said what comes of it. park/net/early.ts) */
  | { k: "reach"; n: number; e: number; ok: boolean; timed: boolean; early?: boolean }
  | { k: "reb"; n: number; e: number; off: boolean }
  /** Career: play has stopped with the ball dead (stops.ts). */
  | { k: "stop"; n: number; why: StopWhy; team?: 0 | 1 }
  | { k: "foul"; n: number; on: number; by: number; shots: number; /** What he did wrong, for the banner. Arcade games only. */ why?: FoulWhy }
  | { k: "ft"; n: number; e: number; made: boolean; left: number; /** `flow`: what it was worth. */ pts?: number }
  | { k: "flip"; n: number; live: boolean }
  | { k: "period"; n: number; q: number }
  | { k: "final"; n: number }
  /** Park, one on one: it has gone on long enough, the next basket wins. */
  | { k: "sudden"; n: number }
  /** Park: over the line. Who had it or touched it last, and the team that gets it, up top. */
  | { k: "line"; n: number; e: number; to: 0 | 1 }
  | { k: "sub"; n: number; team: 0 | 1; in: string; out: string }
  | { k: "cover"; n: number; cover: Cover }
  | { k: "feed"; n: number; e: number }
  /** Career: he called for something off the ball (0 the ball, 1 a screen, 2 he sets one, 3 a cut), or a badge of his fired. */
  | { k: "call"; n: number; e: number; what: number }
  | { k: "badge"; n: number; e: number; id: string }
  /** Career, arcade (bigman.ts): why a call for the ball went unanswered, and what his screen did. */
  | { k: "answer"; n: number; e: number; why: 0 | 1 | 2 }
  | { k: "screen"; n: number; e: number; how: "set" | "hit" | "roll" | "pop" }
  /** He pressed BOX OUT, and at once: he has his man, or why not (too late, too far from him, the man is stronger). */
  | { k: "box"; n: number; e: number; how: "got" | "late" | "far" | "strong" | "slipped" }
  /** Backing a man down, a shoulder into him: `moved` when the stronger man's lands and shifts him. */
  | { k: "bump"; n: number; e: number; on: number; moved: boolean }
  | { k: "catch"; n: number; e: number }
  /** Arcade: stopped cold by a defender who read him; a shot he only showed; a team on fire. */
  | { k: "wall"; n: number; e: number; by: number }
  /** Park: `by`, a person's man, went up at the shot of `e` at the right moment (onball.ts). */
  | { k: "hand"; n: number; e: number; by: number }
  /** `one`: Park, the first finger he has got on it this trip: the next one is his ball (rules.ts `parkSecond`). */
  | { k: "tip"; n: number; e: number; by: number; one?: boolean }
  | { k: "show"; n: number; e: number }
  | { k: "fire"; n: number; team: 0 | 1; e: number }
  /** Arcade: that team's fire has gone out (time was up, or the other side put it out). */
  | { k: "cold"; n: number; team: 0 | 1 }
  /** Park: the ball is checked at the top. `by` (the defender) gives it to `e`, and it is live `T` steps later. */
  | { k: "check"; n: number; e: number; by: number; T: number };

/**
 * One recorded input: [step, side, code, a, b]. Codes: 0 stick (a, b = −127…127), 1 SHOOT down, 2 SHOOT up,
 * 3 PASS (a = the teammate, or −1 to throw where the stick points), 4 MOVE (a dribble move the way the stick
 * points), 5 call a play (a = its place in PLAYS). On defense: 6 CONTEST (jump), 7 STEAL (reach), 8 SWITCH to the
 * defender nearest the ball, 9 call a coverage (a = its place in COVERS). 14 (arcade, two phones): what this side presses
 * on this step it decided `a` steps ago.
 */
export type Input = [number, 0 | 1, number, number, number];
/** Plain rules, a release from a phone far behind (steps): it counts as far once within `spare` of HOLD_MAX; `slack` for the line's unevenness and the up to 130 ms his phone holds a press before sending; believed `back` steps old, or `older` past the wait when that is longer. */
const FAR = { spare: 2, slack: 10, back: 20, older: 4 } as const;

export const IN = { stick: 0, shootDown: 1, shootUp: 2, pass: 3, move: 4, play: 5, contest: 6, steal: 7, swap: 8, cover: 9, seat: 10, take: 11, call: 12, coach: 13, seen: 14 } as const;
/** Career, off the ball: what CALL asks for. */
export const CALLS = { ball: 0, screen: 1, pick: 2, cut: 3, box: 4, post: 5 } as const;

/** Dribble moves, picked by where the stick points: nowhere, across, at the rim, away from it. */
export const MOVES = ["hesi", "cross", "burst", "back", "between", "behind", "inout", "spin"] as const;
export type MoveKind = (typeof MOVES)[number];
export const MOVE_NAME: Record<MoveKind, string> = { hesi: "Hesitation", cross: "Crossover", burst: "Blow-by", back: "Step back", between: "Between the legs", behind: "Behind the back", inout: "In and out", spin: "Spin" };
/** The whole menu on the MOVE button. Tapped, the stick picks; a flick asks for one of the others by name. */
export const FLICKS: Record<"up" | "side" | "down", MoveKind> = { up: "inout", side: "behind", down: "spin" };

/** How far each carries him against his top speed, and how long (steps, before ratings) it can freeze his man. */
const GO: Record<MoveKind, number> = { hesi: 0, cross: 1.55, burst: 1.42, back: 1.3, between: 1.1, behind: 1.5, inout: 1.3, spin: 1.3 };
const BEAT: Record<MoveKind, number> = { hesi: 6, cross: 9, burst: 7, back: 4, between: 7, behind: 9, inout: 8, spin: 9 };

/** Defensive calls. Each has a strength and a weakness; the offense is never told which is on. */
export const COVERS = ["man", "zone", "switch", "double", "press"] as const;
export type Cover = (typeof COVERS)[number];
export const COVER_NAME: Record<Cover, string> = { man: "Man to man", zone: "Zone", switch: "Switch all", double: "Double the ball", press: "Pressure" };
export const COVER_HINT: Record<Cover, string> = {
  man: "Everyone guards his own man.",
  zone: "Pack the paint. Protects the rim, gives up threes.",
  switch: "Trade men on every screen. No open roll, but mismatches.",
  double: "A second defender goes at the ball. Forces mistakes, leaves a man open.",
  press: "Up in everyone's shirt. Takes away threes, gives up drives.",
};

export const PLAYS = ["motion", "pnr", "iso", "post", "shooter"] as const;
export type PlayId = (typeof PLAYS)[number];
export const PLAY_NAME: Record<PlayId, string> = { motion: "Spread", pnr: "Pick and roll", iso: "Isolation", post: "Post up", shooter: "Screen for a shooter" };
export const PLAY_HINT: Record<PlayId, string> = {
  motion: "Five out. Drive or swing it to the open man.",
  pnr: "Your big screens your man, then rolls to the rim.",
  iso: "Everyone clears a side. Beat your man.",
  post: "Your big sets up on the block. Throw it in.",
  shooter: "Your best shooter comes off a screen to the wing.",
};

export interface TripResult {
  k: "make" | "miss" | "block" | "steal" | "clock" | "ft";
  pts: number;
  /** Who finished it, and who else was in it (the passer on a make, the defender on a steal or block). */
  e: number;
  by: number;
  three: boolean;
}

export interface SimOptions {
  seed: number;
  /** The five (or fewer) on each side. */
  off: PPlayer[];
  def?: PPlayer[];
  /** Shootaround: the ball comes back to the shooter after every shot. */
  feed?: boolean;
  /** Difficulty: steps added to (positive) or taken off the timing windows of side 0; side 1 gets the opposite. */
  ease?: number;
  /**
   * Free throws by hand go by the man's free-throw rating: the window, and his real percentage for an ordinary thumb; a
   * little narrower in the last two minutes of a close game. Offline against the computer only: left out, nothing changes.
   */
  byFt?: boolean;
  /** Where the offense starts: [x, y] per player. */
  spots?: [number, number][];
  /**
   * "shoot" = one shooter on an empty floor; "half" = five on five, one trip after another at one basket;
   * "game" = a whole game: both baskets, quarters, substitutions. In a game the first argument of every input is
   * the TEAM (0 home, 1 away), and `human` says which teams a person plays.
   */
  mode?: "shoot" | "half" | "game";
  /** A game's two rosters (home, away): the first five start, the rest are the bench. */
  teams?: [PPlayer[], PPlayer[]];
  /** Minutes in a quarter (a game). Overtime is two minutes. */
  quarter?: number;
  /**
   * A game picked up part way through (a stretch of a franchise game, franchise.ts): the period, seconds left in
   * it, the score, team fouls, who has the ball, and each roster's fouls and legs so far. It ends at the horn.
   */
  /** With `start`: a whole game picked up where it was left, not a stretch of one, so it goes on past the horn. */
  whole?: boolean;
  start?: { q: number; left: number; score: [number, number]; fouls: [number, number]; off: 0 | 1; pf: [number[], number[]]; energy: [number[], number[]] };
  /** Points of make chance added to a team's shots (difficulty: the computer's touch). */
  lift?: [number, number];
  /** Which sides a person plays. The computer plays the rest (and every player a person isn't holding). */
  human?: [boolean, boolean];
  /** For balance runs: a computer side shoots like a thumb that is off by this many steps (a bell curve). */
  thumb?: [number | null, number | null];
  /** The coverage the defense opens in (a person can change it; the computer keeps it). */
  cover?: Cover;
  /**
   * Career: a person plays ONE player on this team and nobody else. The computer plays his four teammates (and him
   * while he sits), the buttons only ever reach him, and substitutions on him are the coach's (`coach()`).
   */
  career?: CareerRules;
  /** The end of a close game played as a coach would have it, by the computer's players (late.ts). New look, Career and Franchise. */
  lateWise?: boolean;
  /**
   * The arcade game (arcade.ts): a short clock, a computer that attacks and shows what it is about to do, defense that
   * answers it, breaks, HEAT. Left out, nothing about it exists: the same seed plays the same game it always did.
   */
  arcade?: ArcadeRules;
  /**
   * PASS with the stick goes to the man it points at (the arcade rule `aim` does the same, and also changes the defense's switch).
   * For two phones: on only when every phone in the game said it plays by it, so both always answer alike.
   */
  passAim?: boolean;
  /**
   * The park game (src/lib/park/game): three on three at one basket, to 21. A whole game ("game") with `arcade`. Left out, nothing
   * about it exists.
   */
  park?: ParkRules;
}

/** Top speed in feet a second, with and without the ball. */
/**
 * Feet a second flat out. Athleticism is the engine; with the ball, handle decides how much of it he keeps (a guard
 * with a 92 handle gives up almost nothing, a center with a 50 runs like he is carrying a tray).
 */
export const topSpeed = (a: NAttrs, ball: boolean) => (14.3 + (a.ath - 70) * 0.12) * (ball ? clamp(0.85 + (a.hnd - 70) * 0.0045, 0.72, 0.96) : 1);
/** The same for a player: a Career player's own speed and speed with the ball; for anyone else exactly `topSpeed`. */
export const topOf = (pl: PPlayer, ball: boolean) => {
  const f = fineOf(pl);
  return (14.3 + (f.spd - 70) * 0.12) * (ball ? clamp(0.85 + (f.swb - 70) * 0.0045, 0.72, 0.96) : 1);
};
/** How much a rating above or below 70 is worth as a multiplier: `per` a point, kept between lo and hi. */
const scale = (rating: number, per: number, lo: number, hi: number) => clamp(1 + (rating - 70) * per, lo, hi);
const ACCEL = 60;
const BRAKE = 88;
/** The player a person is steering answers the stick quicker than the computer bothers to. */
const THUMB = 1.4;
const G = 32.2;
export const SHOT_CLOCK = 24 * HZ;
/** Body room: two players closer than this are pushed apart. */
const BODY = 2.2;
/** A defender sliding and backpedalling is slower than a man running where he wants to go. */
const DEF_SPEED = 0.89;
/** The defender a person steers gets a little of that back (a thumb reads the play later than the computer does). */
const DEF_SPEED_MINE = 0.95;

/** Career: by level, what his own perfect and good jumpers, lay-ups and dunks gain, and how much a keyed-in defense takes off him. */
const RISE = {
  hs: { perfect: 0.31, good: 0.13, lay: 0.2, dunk: 0.24, key: 0.05 },
  college: { perfect: 0.2, good: 0.08, lay: 0.12, dunk: 0.15, key: 0.09 },
  pro: { perfect: 0.08, good: 0.02, lay: 0.04, dunk: 0.08, key: 0.14 },
} as const;

export class HoopSim {
  readonly opts: SimOptions;
  readonly rng: Rng;
  readonly ents: Ent[] = [];
  readonly ball: Ball;
  /** "half" also covers a game: everything five-on-five reads this. `game` is true when it is a whole game. */
  readonly mode: "shoot" | "half";
  readonly game: boolean;
  /** Which ROLES a person plays right now (in a game this swaps with the ball). */
  readonly human: [boolean, boolean];
  /** A game: who has the ball, the score, the period (5+ = overtime), steps left in it, points by period. */
  offTeam: 0 | 1 = 0;
  readonly score: [number, number] = [0, 0];
  q = 1;
  gclock = 0;
  readonly qpts: [number[], number[]] = [[0], [0]];
  readonly rosters: [PPlayer[], PPlayer[]] = [[], []];
  readonly box: [PStat[], PStat[]] = [[], []];
  readonly energy: [number[], number[]] = [[], []];
  private readonly covers: [Cover, Cover] = ["man", "man"];
  private readonly humanTeam: [boolean, boolean];
  /** Two phones, plain rules: how many steps behind the far phone's last SHOOT was pressed (0 = nobody far; the arcade game keeps its own). */
  private readonly farLag: [number, number] = [0, 0];
  /** Steps played. */
  n = 0;
  /** The stick of each side (−1…1) and which player each side has (−1 = nobody: the computer plays them all). */
  readonly sx: [number, number] = [0, 0];
  readonly sy: [number, number] = [0, 0];
  readonly ctrl: [number, number] = [0, -1];
  readonly inputs: Input[] = [];
  readonly events: Ev[] = [];
  /** Five on five: the trip being played. */
  phase: "live" | "dead" | "ft" | "final" = "live";
  deadT = 0;
  clock = SHOT_CLOCK;
  play: PlayId = "motion";
  playT = 0;
  /** Step the screener got set on a pick (−1 = not yet). */
  screen = -1;
  trips = 0;
  readonly results: TripResult[] = [];
  readonly pts: [number, number] = [0, 0];
  /** Where the ball handler was over the last half second (defenders react to where he WAS). */
  readonly trail: number[] = [];
  private trailOf = -1;
  /** A computer ball handler attacks until this step. */
  drive = 0;
  /** The trip the computer last called a play on. */
  called = 0;
  /** The defense's call. */
  cover: Cover = "man";
  /** A missed shot is up for grabs. */
  reb = false;
  /** Free throws being shot: who, how many are left, and steps until the next one is handed to him. */
  ft: { e: number; left: number; wait: number; /** `flow`: what the one free throw is worth. */ worth?: number } | null = null;
  /** Team fouls this period (side 0, side 1), and points scored so far this trip. */
  readonly fouls: [number, number] = [0, 0];
  private tripPts = 0;
  /** A foul on the floor stopped play: the same team takes it out when the pause is over. */
  private sideOut = false;
  /** Career: where play stops, and who may leave then (stops.ts). Null everywhere else. */
  stops: Stops | null = null;
  /** Steps a person has stood at the line with the ball. */
  private ftIdle = 0;
  /** A shooting foul called on the shot in the air: [the shooter, the fouler, free throws if it misses]. */
  private fouled: [number, number, number] | null = null;
  /** The foul in `fouled`: hit on the way, or a jump that was too soon (on his way down) or too late (only just up). */
  private fouledWhy: FoulWhy = "hit";
  /** Career: the rules of a one-player game, the step of his last calls, and how much his teammates look for him right now (0…100). */
  readonly career: CareerRules | null;
  readonly asked = { ball: -999, screen: -999, pick: -999 };
  /** Career, arcade (bigman.ts): his own screen while it is on, what he does off it, and a call for the ball still owed an answer. */
  myScreen: { since: number; set: number; hit: boolean } | null = null;
  bigAfter: { kind: "roll" | "pop"; until: number } | null = null;
  owed = -999;
  /** Career, arcade: he pressed BOX OUT on the shot that is up. */
  myBox = false;
  /** That press has had its word, and whom he is boxing (for the mark under the man; −1 nobody). */
  boxSaid = false;
  boxOn = -1;
  /** The man he has boxed out, until the ball is somebody's (−1 nobody). */
  boxHold = -1;
  /** Career, arcade: who is backing his man down, and since when. */
  post: { e: number; since: number } | null = null;
  cred = 50;
  /** Career: what the coach wants done with him at the next dead ball (1 = put him in, 0 = sit him). */
  private coachWant = -1;
  /** The arcade game's own state, or null in the ordinary one. */
  readonly arc: Arc | null;
  /** The park game's own state, or null everywhere else. */
  readonly park: Park | null;
  get arcade(): boolean {
    return this.arc !== null;
  }
  /** How fast the game clock runs right now (a stretch of a longer game runs it quicker, until the end of a period). */
  clockRate(): number {
    return this.arc?.rules.clock && this.gclock > ARC.honest * HZ ? this.arc.rules.clock : 1;
  }
  /** `flow`: seconds left of the time a trip is meant to take. The clock on the board is the real one (24, or its level's in a career); the computer still gets on with it. */
  hurry(): number {
    return this.arc && flowing(this) ? this.arc.pace / HZ : this.clock / HZ;
  }
  /** Time off the shot clock, in steps somebody lives through. */
  runOff(steps: number) {
    this.clock = Math.max(Math.min(this.clock, 2 * HZ), this.clock - Math.round(steps * (flowing(this) ? this.clockRate() : 1)));
    if (this.arc) this.arc.pace = Math.max(Math.min(this.arc.pace, 2 * HZ), this.arc.pace - steps);
  }
  private shotClock(again = false) {
    if (this.arc && flowing(this)) {
      this.arc.pace = again ? Math.max(this.arc.pace, ARC.again * HZ) : (ARC.shot - (this.arc.rules.like && !this.career ? LIKE.faster : 0)) * HZ;
      return TO_SHOOT[this.career?.level ?? "pro"][again ? 1 : 0] * HZ;
    }
    return this.arc ? (again ? ARC.again : ARC.shot) * HZ : again ? 14 * HZ : SHOT_CLOCK;
  }
  /** Out on the break. */
  breaking(): boolean {
    return !(this.park && !this.park.rules.full) && this.n < this.breakUntil;
  }

  constructor(opts: SimOptions) {
    this.opts = opts;
    this.rng = makeRng(opts.seed);
    this.game = opts.mode === "game";
    this.mode = this.game || opts.mode === "half" ? "half" : "shoot";
    this.humanTeam = opts.human ?? [true, false];
    this.human = [this.humanTeam[0], this.humanTeam[1]];
    this.cover = opts.cover ?? "man";
    this.career = opts.career ?? null;
    this.arc = opts.arcade ? new Arc(opts.arcade) : null;
    this.park = opts.park && this.game && this.arc ? new Park(opts.park) : null;
    if (this.arc && this.career) this.arc.wary[this.career.team === 0 ? 1 : 0] = opts.arcade?.wary ?? 0;
    if (this.career) this.cred = this.career.chem;
    if (this.career?.tap) {
      this.sigHeat = this.career.tap.heat;
      this.lightFor(this.career.tap.left);
    }
    if (this.career?.stops) this.stops = new Stops();
    const spots = opts.spots ?? [[CT.rimX, CT.ftY]];
    const fives: [PPlayer[], PPlayer[]] = this.game && opts.teams ? [opts.teams[0].slice(0, 5), opts.teams[1].slice(0, 5)] : [opts.off, opts.def ?? []];
    fives[0].forEach((pl, k) => this.ents.push(this.make(pl, 0, spots[k]?.[0] ?? CT.rimX, spots[k]?.[1] ?? CT.ftY + 4 * k)));
    fives[1].forEach((pl, k) => this.ents.push(this.make(pl, 1, CT.rimX + (k - 2) * 5, CT.rimY + 8)));
    if (this.park) for (const e of this.ents) e.ri = e.i % fives[0].length;
    if (this.game && opts.teams) {
      for (const t of [0, 1] as const) {
        this.rosters[t] = opts.teams[t];
        this.box[t] = opts.teams[t].map(zeroStat);
        this.energy[t] = opts.teams[t].map(() => 1);
      }
      for (const e of this.ents) {
        e.st = this.box[e.team][e.ri]!;
        e.st.started = true;
      }
      this.gclock = Math.round((opts.quarter ?? 4) * 60 * HZ);
      const from = opts.start;
      if (from) {
        this.q = from.q;
        this.gclock = Math.round(from.left * HZ);
        for (const t of [0, 1] as const) {
          this.score[t] = from.score[t];
          this.fouls[t] = from.fouls[t];
          this.qpts[t] = Array.from({ length: from.q }, () => 0);
          this.box[t].forEach((b, k) => (b.pf = from.pf[t][k] ?? 0));
          this.energy[t] = this.box[t].map((_, k) => from.energy[t][k] ?? 1);
        }
      }
    }
    const h = this.ents[0]!;
    this.ball = { state: "held", holder: 0, x: h.x, y: h.y, z: 3.5, vx: 0, vy: 0, vz: 0, fl: null, to: -1, pt: 0, pT: 0, px: 0, py: 0, pz: 0, dead: 0, pick: -1, pickAt: 0, lob: false };
    if (this.mode === "half") {
      // Man to man, matched in lineup order (PG on PG … C on C).
      const o = this.side(0);
      const d = this.side(1);
      o.forEach((e, k) => {
        e.man = d[k]?.i ?? -1;
        if (d[k]) d[k]!.man = e.i;
      });
      stopper(this);
      if (this.game) {
        if (opts.start?.off === 1) this.flip(false);
        this.inbound();
      } else this.newTrip();
    }
    this.pin();
  }

  /** Career: the player a person is, if he is on the floor. */
  me(): Ent | null {
    const c = this.career;
    if (!c) return null;
    for (const e of this.ents) if (e.team === c.team && e.pl.id === c.id) return e;
    return null;
  }
  /** Career: the buttons belong to one player. Whatever handed control to somebody else, hand it back (or to nobody while he sits). */
  private pin() {
    const c = this.career;
    if (!c) return;
    const role = this.game ? (c.team === this.offTeam ? 0 : 1) : c.team;
    this.ctrl[role] = this.me()?.i ?? -1;
    // (Park, people on both teams: the away team's buttons belong to one man too.)
    if (this.park) parkPin(this);
  }
  /** Career: a teammate has the ball (or he is on the bench), so the computer runs the offense. */
  private matesBall(): boolean {
    if (!this.career) return false;
    const h = this.handler();
    return !h || h !== this.me();
  }
  /** Career: the coach puts him in (true) or sits him (false) at the next dead ball. Recorded like any input. */
  coach(team: 0 | 1, on: boolean) {
    if (this.career) this.rec(team, IN.coach, on ? 1 : 0);
  }
  /** Career, off the ball: call for the ball, call for a screen, go set one, or cut. With the ball, "screen" brings his big up to set one. */
  call(team: 0 | 1, what: number) {
    if (this.career) this.rec(team, IN.call, what);
  }

  /** In a game the first argument of an input is the team; everywhere else it is already the role. */
  private role(who: 0 | 1): 0 | 1 {
    return this.game ? (who === this.offTeam ? 0 : 1) : who;
  }

  private make(pl: PPlayer, side: 0 | 1, x: number, y: number): Ent {
    return {
      i: this.ents.length, side, pl, x, y, vx: 0, vy: 0, dir: -Math.PI / 2, z: 0, act: "idle", shot: null, since: 999,
      man: -1, tx: x, ty: y, slot: -1, stun: 0, mv: 0, mvx: 0, mvy: 0, cd: 0, rcd: 0, jump: 0, react: -1, hands: 0, burst: 0, mk: 0, combo: 0, since2: 999, cut: 0, late: 0, hot: false, caught: 999, from: -1,
      st: zeroStat(), team: side, ri: this.ents.length % 5,
    };
  }

  side(side: 0 | 1): Ent[] {
    return this.ents.filter((e) => e.side === side);
  }

  /** Who has the ball, or is about to (a pass in the air belongs to the man it is thrown to). */
  handler(): Ent | null {
    const b = this.ball;
    if (b.state === "held") return this.ents[b.holder] ?? null;
    if (b.state === "pass" && b.pick < 0) return this.ents[b.to] ?? null;
    return null;
  }

  /** Line everyone up for a new trip and give the point guard the ball. */
  newTrip() {
    this.lineUp();
    this.clock = this.shotClock();
    this.reb = false;
    this.ft = null;
    this.fouled = null;
    this.tripPts = 0;
    // Team fouls clear every twelve trips (a quarter's worth) until a real game clock runs this.
    if (this.trips % 12 === 0) this.fouls[0] = this.fouls[1] = 0;
    this.trips++;
    this.firedTrip.clear();
    this.events.push({ k: "trip", n: this.n });
  }

  /** Everyone to their starting spots, ball to the point guard (a new trip, or the ball out of bounds on the side). */
  private lineUp() {
    const o = this.side(0);
    const d = this.side(1);
    const at = startSpots();
    o.forEach((e, k) => {
      [e.x, e.y] = at[k] ?? [CT.rimX, 30];
      this.settle(e);
      e.slot = -1;
    });
    d.forEach((e) => {
      const m = this.ents[e.man];
      const mx = m ? m.x : CT.rimX;
      const my = m ? m.y : 20;
      const r = rimDist(mx, my) || 1;
      e.x = mx + ((CT.rimX - mx) / r) * 4;
      e.y = my + ((CT.rimY - my) / r) * 4;
      this.settle(e);
      e.cd = 60 + this.rng.int(80);
    });
    const b = this.ball;
    b.state = "held";
    b.holder = o[0]!.i;
    b.fl = null;
    b.pick = -1;
    b.dead = 0;
    this.ctrl[0] = o[0]!.i;
    // A person on defense starts on the ball.
    this.ctrl[1] = this.human[1] ? o[0]!.man : -1;
    // Coverages that trade men start each trip matched up again.
    o.forEach((e, k) => {
      e.man = d[k]?.i ?? -1;
      if (d[k]) d[k]!.man = e.i;
    });
    stopper(this);
    this.phase = "live";
    this.deadT = 0;
    if (this.arc) this.arc.tell = null;
    this.play = "motion";
    this.playT = 0;
    this.swing = 0;
    this.swingAt = -999;
    this.screen = -1;
    this.trail.length = 0;
  }

  private settle(e: Ent) {
    e.vx = e.vy = e.z = 0;
    e.act = "idle";
    e.shot = null;
    e.since = 999;
    if (e.down) e.down = 0;
    e.stun = e.mv = e.cd = e.rcd = e.jump = e.hands = e.burst = e.cut = e.late = 0;
    if (this.arc) {
      e.dash = null;
      e.big = 0;
      e.lock = 0;
      e.load = 0;
    }
    e.react = -1;
    e.caught = 999;
    e.from = -1;
    e.tx = e.x;
    e.ty = e.y;
    e.dir = Math.atan2(CT.rimY - e.y, CT.rimX - e.x) + (e.side === 1 ? Math.PI : 0);
  }

  // ── inputs ────────────────────────────────────────────────────────────────

  private rec(side: 0 | 1, code: number, a = 0, b = 0) {
    const inp: Input = [this.n, side, code, a, b];
    this.inputs.push(inp);
    this.apply(inp);
  }

  /** Steer. dx, dy are −1…1 in floor directions (+x toward the right sideline, +y away from the basket). */
  stick(who: 0 | 1, dx: number, dy: number) {
    const side = this.role(who);
    const m = Math.hypot(dx, dy);
    const k = m > 1 ? 1 / m : 1;
    const a = Math.round(dx * k * 127);
    const b = Math.round(dy * k * 127);
    if (a === Math.round(this.sx[side] * 127) && b === Math.round(this.sy[side] * 127)) return;
    this.rec(who, IN.stick, a, b);
  }
  shootDown(side: 0 | 1) {
    this.rec(side, IN.shootDown);
  }
  /**
   * Let go. `at` is for a phone that isn't running the game: the step of the shot it saw when the thumb came up,
   * so a slow connection can't turn a perfect release into a late one (see net.ts; the game only believes it
   * within a third of a second).
   */
  shootUp(side: 0 | 1, at = 0) {
    this.rec(side, IN.shootUp, at);
  }
  /** PASS: to a teammate by his number on the floor, or (−1) wherever the stick points. */
  pass(side: 0 | 1, to = -1) {
    this.rec(side, IN.pass, to);
  }
  /** MOVE: a dribble move the way the stick points (a hesitation if it points nowhere), or the one asked for by name. `lr` = the way he flicked (−1 left, 1 right on the floor), for when the stick is still. */
  dribble(side: 0 | 1, kind?: MoveKind, lr = 0) {
    this.rec(side, IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr));
  }
  callPlay(side: 0 | 1, play: PlayId) {
    this.rec(side, IN.play, PLAYS.indexOf(play));
  }
  /** Defense: leave the floor with a hand up. */
  contest(side: 0 | 1) {
    this.rec(side, IN.contest);
  }
  /** Defense: reach for the ball. */
  steal(side: 0 | 1) {
    this.rec(side, IN.steal);
  }
  /** Defense: take the defender nearest the ball. */
  swap(side: 0 | 1) {
    this.rec(side, IN.swap);
  }
  /** Defense: take this defender (a tap on him). */
  take(side: 0 | 1, i: number) {
    this.rec(side, IN.take, i);
  }
  /**
   * A game: hand a team to the computer (a = 0) or back to its person (a = 1). Used when a phone drops out of an
   * online game and when it comes back. Recorded like any input so the game still replays.
   */
  seat(team: 0 | 1, person: boolean) {
    if (this.game && this.humanTeam[team] !== person) this.rec(team, IN.seat, person ? 1 : 0);
  }
  /** Two phones: the presses that follow on this step were made this many steps ago, on what that phone was showing. */
  seen(side: 0 | 1, late: number) {
    if (late > 0) this.rec(side, IN.seen, Math.min(ARC.late, Math.round(late)));
  }
  callCover(side: 0 | 1, cover: Cover) {
    this.rec(side, IN.cover, COVERS.indexOf(cover));
  }

  /** Apply one input (live or replayed). Inputs that make no sense right now do nothing. */
  apply(inp: Input) {
    const [, who, code, a, b] = inp;
    const side = this.role(who);
    if (this.phase === "final") return;
    if (code === IN.seat) {
      if (!this.game) return;
      this.humanTeam[who] = a === 1;
      this.farLag[who] = 0;
      this.human[0] = this.humanTeam[this.offTeam];
      this.human[1] = this.humanTeam[this.offTeam === 0 ? 1 : 0];
      if (!this.human[1]) this.ctrl[1] = -1;
      else if (this.ctrl[1] < 0) this.ctrl[1] = this.handler()?.man ?? this.side(1)[0]?.i ?? -1;
      return;
    }
    if (code === IN.seen) {
      if (this.arc) {
        this.arc.late = { n: this.n, side, by: clamp(a, 0, ARC.late) };
        this.arc.lag[this.game ? who : side] = clamp(a, 0, ARC.late);
      } else this.farLag[this.game ? who : side] = clamp(a, 0, ARC.late);
      return;
    }
    if (code === IN.stick) {
      this.sx[side] = clamp(a, -127, 127) / 127;
      this.sy[side] = clamp(b, -127, 127) / 127;
      if (this.arc && side === 1) arcLateStick(this);
      return;
    }
    if (code === IN.coach) {
      if (this.career && who === this.career.team) this.coachWant = a === 1 ? 1 : 0;
      return;
    }
    if (this.career) return this.applyMine(side, code, a, b);
    if (!this.human[side] || this.phase === "dead") return;
    if (this.arc?.out) {
      if (code === IN.pass && side === 0) return outPass(this, a);
      // (Nothing to press between the basket and his having it.)
      if (!this.arc.out.taken && code !== IN.cover && code !== IN.swap && code !== IN.take) return;
    }
    if (code === IN.cover && side === 1 && COVERS[a]) {
      this.cover = COVERS[a]!;
      this.covers[this.offTeam === 0 ? 1 : 0] = this.cover;
      this.events.push({ k: "cover", n: this.n, cover: this.cover });
      return;
    }
    if (code === IN.take && side === 1) {
      const d = this.ents[a];
      if (d && d.side === 1) this.ctrl[1] = d.i;
      return;
    }
    if (code === IN.swap && side === 1) {
      // First press: the man on the ball. Already him: the next defender nearest the ball.
      const ball = this.ball;
      const h = this.handler();
      const near = (skip: number) => {
        let pick = -1;
        let best = 1e9;
        for (const d of this.side(1)) {
          const dist = Math.hypot(d.x - ball.x, d.y - ball.y);
          if (d.i !== skip && dist < best) {
            best = dist;
            pick = d.i;
          }
        }
        return pick;
      };
      if (h && this.cover !== "zone" && this.arc?.rules.aim) return this.swapToStopper(h);
      const on = h && this.cover !== "zone" && this.ents[h.man]?.side === 1 ? h.man : near(-1);
      const next = on !== this.ctrl[1] ? on : near(on);
      if (next >= 0) this.ctrl[1] = next;
      return;
    }
    const e = this.ents[this.ctrl[side]];
    if (!e) return;
    if (code === IN.contest && side === 1) return this.doContest(e);
    if (code === IN.steal && side === 1) return this.doReach(e, true);
    if (side !== 0) return;
    if (code === IN.shootDown && this.loose()) return this.doContest(e);
    if (this.phase === "ft" && code !== IN.shootDown && code !== IN.shootUp) return;
    if (code === IN.shootDown) {
      if (stunting(this) && reachFor(this, e)) return;
      if (this.arc && e.act === "idle") arcSpot(this, e);
      this.gather(e, false);
    } else if (code === IN.shootUp) {
      if (e.shot && e.shot.rel < 0 && !e.shot.auto) this.letGo(e, a);
    } else if (code === IN.pass) this.passes(e, a);
    else if (code === IN.move && stunting(this) && (canGlass(this, e) || (MOVES[a - 1] === "spin" && roomy(this, e)))) offGlass(this, e, e);
    else if (code === IN.move) this.doMove(e, this.sx[side], this.sy[side], MOVES[a - 1], b);
    else if (code === IN.play && PLAYS[a]) this.setPlay(PLAYS[a]!);
  }

  /** Career: one player's buttons. He can't switch defenders or change the coverage, and calls a play only if the coach trusts him with it. */
  private applyMine(side: 0 | 1, code: number, a: number, b = 0) {
    this.pin();
    if (!this.human[side] || this.phase === "dead" || (this.arc?.out && !this.arc.out.taken)) return;
    const e = this.ents[this.ctrl[side]];
    if (!e) return;
    if (code === IN.pass) tapAhead(this, e, a);
    if (code === IN.contest && side === 1) return this.doContest(e);
    if (code === IN.steal && side === 1) return this.doReach(e, true);
    if (code === IN.swap && side === 1 && this.arc) return takeBall(this, e);
    // (BOX OUT is for both ends of the floor.)
    if (code === IN.call && a === CALLS.box) return boxPress(this);
    if (side !== 0) return;
    if (code === IN.shootDown && this.loose()) return this.doContest(e);
    if (this.phase === "ft" && code !== IN.shootDown && code !== IN.shootUp) return;
    const has = this.ball.state === "held" && this.ball.holder === e.i;
    if (code === IN.shootDown && stunting(this) && reachFor(this, e)) return;
    if (code === IN.shootDown) this.gather(e, false);
    else if (code === IN.shootUp) {
      if (e.shot && e.shot.rel < 0 && !e.shot.auto) this.letGo(e, a);
    } else if (code === IN.pass) this.passes(e, a);
    else if (code === IN.move && stunting(this) && (canGlass(this, e) || (MOVES[a - 1] === "spin" && roomy(this, e)))) offGlass(this, e, e);
    else if (code === IN.move && this.post?.e === e.i) {
      // Out of the post: leaning at the basket is a drop step past him, anything else spins off him.
      const out = rimDist(e.x, e.y) || 1;
      const at = (this.sx[side] * (CT.rimX - e.x) + this.sy[side] * (CT.rimY - e.y)) / (out * (Math.hypot(this.sx[side], this.sy[side]) || 1));
      e.post = this.steering(side) && at > 0.5 ? "dropstep" : "spin";
      e.postAt = this.n;
      postLoose(this, e);
      this.doMove(e, this.sx[side], this.sy[side], "spin", b);
    } else if (code === IN.move) this.doMove(e, this.sx[side], this.sy[side], MOVES[a - 1], b);
    else if (code === IN.play && PLAYS[a]) {
      if (has && this.career!.trust >= 55) this.setPlay(PLAYS[a]!);
    } else if (code === IN.call) {
      if (a === CALLS.screen && has) this.setPlay("pnr");
      else if (a === CALLS.post && has) this.post = this.post?.e === e.i ? null : canPost(this, e) ? { e: e.i, since: this.n } : null;
      else if (has) return;
      else if (a === CALLS.ball) (this.asked.ball = this.owed = this.n), (this.myScreen = null);
      else if (a === CALLS.screen) this.asked.screen = this.n;
      else if (a === CALLS.pick) (this.asked.pick = this.n), (this.myScreen = bigOn(this) ? { since: this.n, set: -1, hit: false } : null);
      else if (a === CALLS.cut) {
        if (e.cd > 0 || e.cut > 0) return;
        this.startCut(e);
        e.cd = 80;
      } else return;
      this.events.push({ k: "call", n: this.n, e: e.i, what: a });
    }
    this.pin();
  }

  /** PASS. (`stunts`: already on his way up he can still dump it off, and with the lane open a man trailing him gets it off the glass.) */
  private passes(e: Ent, to: number) {
    if (stunting(this)) {
      const s = e.shot;
      if (s && s.rel < 0 && (s.kind === "layup" || s.kind === "dunk") && !this.oop && s.t < s.ideal - 3) {
        e.act = "idle";
        e.shot = null;
      }
      const t = this.ents[to]?.side === e.side && to !== e.i ? this.ents[to]! : e.act === "idle" ? this.passTarget(e) : null;
      if (t && trailer(this, e, t)) return offGlass(this, e, t);
    }
    this.throwBall(e, to);
  }

  setPlay(play: PlayId) {
    if (this.mode !== "half" || this.phase !== "live") return;
    this.play = play;
    this.playT = 0;
    this.screen = -1;
    this.events.push({ k: "play", n: this.n, play });
  }

  // ── reading the floor ─────────────────────────────────────────────────────

  /** −1 smothered … 1 nobody near. With no defense on the floor every shot is open. */
  openness(e: Ent): number {
    const as = this.arc?.open;
    if (as && as.n === this.n && as.e === e.i) return as.v;
    let near = 99;
    for (const d of this.ents) {
      if (d.side === e.side || d.down) continue;
      let dist = Math.hypot(d.x - e.x, d.y - e.y);
      // A taller, longer defender bothers a shot from further off; a hand up in the air more still.
      // In the air he bothers it more, most of all near the top of his jump.
      const up = d.jump > 0 ? 1 - d.jump / 28 : -1;
      dist -= (d.pl.ht - 78) * 0.04 + (up < 0 ? (d.hands > 0 ? 0.3 : 0) : up > 0.22 && up < 0.78 ? 1.2 : 0.4) + (d.pl.a.pdf - 70) * 0.012;
      if (this.career && (up >= 0 || d.hands > 0) && dist < 7) dist -= this.bx(d.pl, "challenger");
      // A defender he has already gone past bothers him less.
      const behind = (d.x - e.x) * (CT.rimX - e.x) + (d.y - e.y) * (CT.rimY - e.y) < 0;
      if (behind) dist += 1.6;
      if (d.stun > 0) dist += 1.2;
      near = Math.min(near, dist);
    }
    return clamp((near - 4.2) / 3.4, -1, 1);
  }

  /** How open he will be by the time a jumper leaves his hand: defenders who can still get there count as there. */
  openSoon(e: Ent): number {
    let near = 99;
    for (const d of this.ents) {
      if (d.side === e.side || d.down) continue;
      let dist = Math.hypot(d.x - e.x, d.y - e.y);
      if (d.stun <= 0 && dist < 11) dist = Math.max(2.4, dist - 3 - (d.pl.a.pdf - 70) * 0.03);
      dist -= (d.pl.ht - 78) * 0.04 + (d.pl.a.pdf - 70) * 0.012;
      near = Math.min(near, dist);
    }
    return clamp((near - 4.2) / 3.4, -1, 1);
  }

  /** How much of his speed is carrying him at the basket (−1…1). */
  toward(e: Ent): number {
    const d = rimDist(e.x, e.y) || 1;
    const sp = (e.vx * (CT.rimX - e.x) + e.vy * (CT.rimY - e.y)) / d;
    return clamp(sp / 7, -1, 1);
  }

  /**
   * What the defense's ratings take off a shot, the same three terms the simulated game uses: the man on him, the
   * rim protection behind, and the five's help. A defender changes the shot by who he is, touched or not.
   */
  defTerm(e: Ent, spot: 0 | 1 | 2): number {
    let man: Ent | null = null;
    let near = 7.5;
    let prot = 0;
    let help = 0;
    let n = 0;
    for (const d of this.ents) {
      if (d.side === e.side) continue;
      n++;
      help += (d.pl.a.iq + d.pl.a.ath) / 2;
      const dist = Math.hypot(d.x - e.x, d.y - e.y);
      if (dist < near && d.stun <= 0) {
        near = dist;
        man = d;
      }
      // Rim protection counts when the protector is actually home.
      if (rimDist(d.x, d.y) < 9.5 && d.stun <= 0) prot = Math.max(prot, d.pl.a.idf * 0.6 + d.pl.a.blk * 0.4 + (d.pl.ht - 80) * 0.8);
    }
    if (!n) return 0;
    let t = -(help / n - TUNE.helpMid) * TUNE.helpD;
    if (man) t -= (man.pl.a.pdf - TUNE.pdfMid) * TUNE.manD * (spot === 0 ? 0.5 : 1) * 1.4;
    // Nobody home at the rim is worth as much to the offense as a great protector takes away.
    const rp = prot || 50;
    if (spot === 0) t -= (rp - TUNE.rimMid) * TUNE.rimD * 1.3;
    else if (spot === 1) t -= (rp - TUNE.rimMid) * TUNE.rimD * 0.3;
    return t;
  }

  /** What a shot by this player would be worth, given how open he is and how fast he is moving. */
  readAt(e: Ent, open: number, speed: number, toward: number, lob = false): ShotRead {
    // (Arcade career: his own finishing and shooting, and what he takes off a shot near him: ratings.ts.)
    const reach = this.park ? parkAir(this, e).reach : this.arc ? ARC.reach : 0;
    const [fx, fy] = shotFrom(this, e);
    let raw = readShot(e.pl.a, e.pl.ht, fx, fy, open, speed, toward, lob, e.pl.cx?.f, reach);
    if (fy !== e.y) raw.dist = rimDist(e.x, e.y);
    // (`ahead`: no lane, no dunk. It is a lay-up, or a shot over somebody.)
    if (raw.kind === "dunk" && !lob && !openLane(this, e)) raw = readShot(e.pl.a, e.pl.ht, e.x, e.y, open, speed, toward, lob, onTheFloor(e), reach);
    // (Rim Rocker: over his line he throws it down, whoever is in the lane. takeovers/finishing.ts)
    const rock = lob ? null : fromTheLine(this, e, open, speed, toward);
    const r = rock ?? hisShot(this, e, raw, open, speed, toward, lob);
    // Going up over a real shot blocker is the hardest dunk there is; with nobody home it is the easiest.
    const dt = this.defTerm(e, r.spot);
    // Career: a defense keyed on the person's player makes his looks harder.
    const keyed = this.career && e.team === this.career.team && e.pl.id === this.career.id ? (this.arc && this.career.usual ? keyedCost(this.career.usual, this.attention(), open) : this.attention() * (this.career.key ?? RISE[this.career.level ?? "pro"].key)) : 0;
    const stop = stops(this, e);
    // (`plays`: through men who are home it is a risk. An open lane, or a man left behind, costs nothing.)
    const home = this.arc && playing2(this) && !lob && r.spot === 0 && taking(this, e) !== "fin" ? crowd(this, e) * (r.kind === "dunk" ? PLAYS2.through : PLAYS2.through * 0.6) : 0;
    const his = hisDefense(this, e, r) + smothers(this, e);
    const free = r.base - home + (r.kind === "dunk" && !lob && dt < 0 ? dt * 2.2 : dt) - keyed - stop;
    r.base = clamp(r.base - home + (r.kind === "dunk" && !lob && dt < 0 ? dt * 2.2 : dt) - keyed - stop - hisDefense(this, e, r) - smothers(this, e), 0.01, 0.985);
    // (However good a stopper he is, a look is never worth nothing.)
    if (his > 0) r.base = Math.max(r.base, Math.min(free, 0.12));
    // (Park: what the gold makes of it, or nobody would know which shot is a good one.)
    if (goldRules(this) && !lob && r.kind !== "dunk") {
      r.base = goldChance(this, e, shotRating(e.pl.a, r.spot, r.kind), r.kind, r.dist, r.three, conOf(open));
      return r;
    }
    if (!lob) r.base = overHim(this, e, r, open, speed, dt - keyed - stop - hisDefense(this, e, r) - smothers(this, e));
    return r;
  }

  /** What a shot from where this player stands would be worth right now. */
  peek(e: Ent): ShotRead {
    const as = this.arc?.open;
    if (as && as.n === this.n && as.e === e.i) return this.readAt(e, as.v, as.speed, as.toward);
    // (`plays`: his man is on the floor. He has time to set himself, and it shows while he decides.)
    if (this.arc && playing2(this) && isGone(this, e)) {
      const r = this.readAt(e, Math.max(this.openness(e), 0.1), Math.hypot(e.vx, e.vy) * 0.4, this.toward(e));
      r.base = clamp(r.base + (this.arc.gone.by ?? PLAYS2.free), 0.01, 0.97);
      return r;
    }
    return this.readAt(e, this.openness(e), Math.hypot(e.vx, e.vy), this.toward(e));
  }

  /** Park: is this a shot of a person who hasn't made a basket yet, in the first game he ever plays there? */
  private wideGold(e: Ent, s: { kind: ShotKind; auto: boolean }): boolean {
    return !!this.park?.wide && !s.auto && !this.oop && s.kind !== "dunk" && s.kind !== "ft" && this.park.people.has(e.i);
  }
  /** Park: his gold as it is now, from who he is and who is on him. */
  private setGold(e: Ent) {
    const s = e.shot!;
    const con = bothered(this, e);
    const full = fullGold(shotRating(e.pl.a, s.read.spot, s.read.kind), s.kind, this.park ? s.read.dist : farAs(this, e, s.read.dist), s.read.three) + (onFire(this, e.team) ? GOLD.fire : 0);
    // (Five on five and career: how hard it is and how tired he is have their say too.)
    s.gold = goldOf(this.park ? full : Math.max(1, (full * FIVE[s.kind === "layup" ? "layup" : "jumper"] + 2 * this.easeFor(e.side)) * (1 - FIVE.tired * tired(this, e)) * second(e, s)), con);
    s.pw = s.gold.n / 2;
    s.gw = s.pw + GOLD.edge;
  }
  easeFor(side: 0 | 1) {
    const v = this.opts.ease ?? 0;
    // In a game the easier (or tighter) windows belong to the person's team, whichever end he is at.
    if (this.game) return this.human[side] ? v : 0;
    return side === 0 ? v : -v;
  }

  /** Chance a pass from `e` to `t` is picked off, and by whom. */
  passRisk(e: Ent, t: Ent): { p: number; by: number; at: number } {
    const dx = t.x - e.x;
    const dy = t.y - e.y;
    const len = Math.hypot(dx, dy) || 1;
    let best = { p: 0, by: -1, at: 0 };
    const pas = fineOf(e.pl);
    // Harder trial: a pass of his thrown past a man is picked more often (a clear lane is as safe as ever).
    const tough = this.career?.tough && e === this.me() ? this.career.tough : 0;
    for (const d of this.ents) {
      if (d.side === e.side || d.stun > 0) continue;
      const u = clamp(((d.x - e.x) * dx + (d.y - e.y) * dy) / (len * len), 0, 1);
      // Near the passer's hands is his own defender's business (a strip, not a pick).
      if (u * len < 3) continue;
      const lane = Math.hypot(e.x + dx * u - d.x, e.y + dy * u - d.y);
      const reach = 2.1 + (d.pl.a.stl - 60) * 0.035 + (d.pl.ht - 78) * 0.02 + this.bx(d.pl, "interceptor") + tough;
      if (lane >= reach) continue;
      const p = clamp((1 - lane / reach) * (0.2 + (d.pl.a.stl - (pas.pac + pas.vsn) / 2) * 0.0065 + len * 0.004) * (this.cover === "press" ? 1.6 : 1) * (1 - this.bx(e.pl, "needle")) * (this.sig(e.pl, "sig.maestro") ? 0.3 : 1) * (taking(this, e) === "ply" ? 0 : 1) * (outlet(this, e) ? REB.risk : 1) * (1 + 2 * tough), 0, 0.85);
      if (p > best.p) best = { p, by: d.i, at: u };
    }
    return best;
  }

  // ── passing and dribble moves ─────────────────────────────────────────────

  /**
   * Who PASS would go to right now: the teammate the stick points at, or with no stick the best look. Pointing
   * counts for most, but a man who is covered or miles away loses out to an open one a little off the line.
   */
  passTarget(e: Ent): Ent | null {
    const sx = this.sx[e.side];
    const sy = this.sy[e.side];
    const sm = Math.hypot(sx, sy);
    const aim = sm > 0.3 && this.human[e.side];
    // (`aim`: by hand against the computer the man he points at gets it, openness only settles between two in line.)
    const [wOpen, wFar, wCut] = aim && (this.arc?.rules.aim || this.opts.passAim) ? [0.01, 0.0005, 0.05] : [0.12, 0.004, 0.45];
    let top = -99;
    let t: Ent | null = null;
    for (const m of this.ents) {
      if (m.side !== e.side || m === e) continue;
      const d = Math.hypot(m.x - e.x, m.y - e.y) || 1;
      let sc: number;
      if (aim) {
        const dot = ((m.x - e.x) * sx + (m.y - e.y) * sy) / d / sm;
        // Outside a wide cone he isn't who the stick means.
        sc = dot < 0.35 ? dot - 2 : dot * 1.6 + this.openness(m) * wOpen - d * wFar;
      } else sc = this.openness(m) - d * 0.02 - this.passRisk(e, m).p * 1.5;
      // A man breaking free to the rim is who anybody would throw it to.
      if (m.cut > 0 && this.beatHisMan(m)) sc += wCut;
      if (sc > top) {
        top = sc;
        t = m;
      }
    }
    return t;
  }

  /** Picture only: who would get it if the man with the ball passed now, while the stick points. Null when it doesn't, or the word `aim` is off. */
  aimedAt(): Ent | null {
    const e = this.ball.state === "held" ? this.ents[this.ball.holder] : undefined;
    if (!this.arc?.rules.aim || !e || !this.human[e.side] || e.act !== "idle" || Math.hypot(this.sx[e.side], this.sy[e.side]) <= 0.3) return null;
    return this.passTarget(e);
  }

  /** He has a step on his man: nearer the rim than his man is, or his man is nowhere near him. */
  beatHisMan(m: Ent): boolean {
    const d = this.ents[m.man];
    if (!d || d.side === m.side) return true;
    return rimDist(m.x, m.y) < rimDist(d.x, d.y) - 0.4 || Math.hypot(m.x - d.x, m.y - d.y) > 6;
  }

  /** Can a pass to him right now go up at the rim? On his way there (or under it), with the legs, and a step free. */
  canLob(e: Ent, t: Ent): boolean {
    if (this.mode !== "half") return false;
    const r = rimDist(t.x, t.y);
    const reach = dunkReach(t.pl.a, t.pl.ht, t.pl.cx?.f);
    if (reach < (this.arc ? 3 : 4.4) || r > (this.arc ? 19 : 15) || rimDist(e.x, e.y) < 7) return false;
    // Moving at the rim with his man behind him. A big man parked under it with a body on him is not a lob.
    // (Also where `stunts` is off, as between two phones: there every lob goes in by itself, and throwing each one won nine games in ten.)
    const hard = stunting(this) || (this.arc !== null && playing2(this));
    if (this.toward(t) < (hard ? STUNT.going : this.arc ? 0.4 : 0.55)) return false;
    // (To a man who has cut for it or is out on the break, not to anybody who happens to be near the rim.)
    if (hard && t.cut <= 0 && !this.breaking()) return false;
    if (!this.beatHisMan(t) || this.openness(t) < (hard ? STUNT.free : -0.35)) return false;
    // (The harder trial: nor over a big man the defense is denying.)
    const tough = this.career?.tough && this.career.post && t === this.me() ? this.career.tough : 0;
    if (tough && r < DENY.near && this.openness(t) < denies(tough)) return false;
    if (tough && fedEnough(this.career!, t.st) && this.openness(t) < PACE.wide) return false;
    // And nobody else home to meet him there.
    return !this.ents.some((d) => d.side !== t.side && d.i !== t.man && d.stun <= 0 && d.late <= 0 && rimDist(d.x, d.y) < (hard ? 6 : this.arc ? 2.4 : 3.2));
  }

  /** Send him to the rim. His man is a beat late to see it (less for a smart defender). */
  startCut(e: Ent) {
    if (e.cut > 0) return;
    e.cut = 1;
    e.slot = -1;
    const d = this.ents[e.man];
    if (d && d.side !== e.side) d.late = Math.max(d.late, Math.round(clamp(12 - (d.pl.a.iq - 70) * 0.3 - (d.pl.a.pdf - 70) * 0.14, 4, 22)));
  }

  /** Throw it. `to` < 0 picks the teammate the stick points at (or the most open one). */
  throwBall(e: Ent, to: number) {
    const b = this.ball;
    if (e.act !== "idle" || b.state !== "held" || b.holder !== e.i) return;
    let t = this.ents[to];
    if (!t || t.side !== e.side || t === e) t = this.passTarget(e) ?? undefined;
    if (!t) return;
    const free = this.canLob(e, t) || (this.arc !== null && arcLob(this, e, t));
    const lob = free || upToHim(this, e, t);
    thrownTo(this, e, t, lob);
    const risk = this.passRisk(e, t);
    // Over the top there are fewer hands in the way; a person's passes along the outside are safe unless he throws
    // one straight at somebody.
    risk.p *= lob ? 0.55 * (1 - this.bx(e.pl, "lobpass")) : this.human[e.side] ? 0.7 : 1;
    // Arcade: a pass is taken by somebody who reads it. Only a really bad one is picked off by itself.
    if (this.arc) risk.p *= this.human[1] && risk.by === this.ctrl[1] ? 0 : 0.3;
    // (Dime Time, up to somebody with a man on him: takeovers/playmaking.ts.)
    if (lob && !free) Object.assign(risk, atTheRim(this, t));
    if (lob && this.bx(e.pl, "lobpass")) this.fire(e, "lobpass");
    if (!lob && risk.p > 0.04 && this.bx(e.pl, "needle")) this.fire(e, "needle");
    const roll = this.rng.next();
    if (this.arc) this.arc.eye = this.ctrl[1];
    b.state = "pass";
    b.holder = -1;
    b.to = t.i;
    b.pt = 0;
    b.px = e.x;
    b.py = e.y;
    b.pz = 4.6;
    // A passer's rating is how hard and how flat he throws it: a 90 gets it there half again as fast as a 50.
    const speed = 50 + (fineOf(e.pl).pac - 70) * 0.45 + zips(this, e) + (taking(this, e) === "ply" ? FULL.ply.zip : 0) + (outlet(this, e) ? REB.zip : 0);
    b.pT = Math.max(6, Math.round((Math.hypot(t.x - e.x, t.y - e.y) / speed) * HZ));
    b.lob = lob;
    if (this.arc) this.arc.stunt = lob && stunting(this) ? { press: -1, glass: null } : null;
    // A lob hangs until he can get there.
    if (lob) b.pT = Math.max(b.pT + 8, Math.round(((rimDist(t.x, t.y) - 4.5) / 16) * HZ), 22) + (this.arc ? lobHang(this, t) : 0);
    b.pick = roll < risk.p ? risk.by : -1;
    if (b.pick >= 0 && this.bx(this.ents[b.pick]!.pl, "interceptor")) this.fire(this.ents[b.pick]!, "interceptor");
    b.pickAt = risk.at;
    t.from = e.i;
    // Quick passes one after another get a defense chasing: each one finds the next man a little later.
    this.swing = this.n - this.swingAt < 130 ? this.swing + 1 : 1;
    this.swingAt = this.n;
    const td = this.ents[t.man];
    if (this.mode === "half" && td && td.side !== e.side) td.late = Math.max(td.late, Math.round(clamp(3 + Math.min(this.swing, 4) * 4 - (td.pl.a.iq - 70) * 0.2, 2, 22)) + seesIt(this, e));
    // Give and go: he throws it and cuts.
    if (this.mode === "half" && !lob && this.play !== "iso" && rimDist(e.x, e.y) > 13 && rimDist(e.x, e.y) < 36 && !this.ents.some((o) => o.cut > 0) && this.rng.next() < 0.5) this.startCut(e);
    if (b.pick < 0) {
      t.cut = 0;
      this.ctrl[e.side] = t.i;
      this.follow(t);
    }
    this.events.push({ k: "pass", n: this.n, e: e.i, to: t.i, lob });
  }
  /** Passes in a row without the ball sticking, and when the last one was thrown. */
  swing = 0;
  private swingAt = -999;

  /** Who has been taken by the presses of the last second (rules `aim`). */
  private swapped: { n: number; took: number[] } = { n: -999, took: [] };

  /**
   * SWITCH by hand against the computer (rules `aim`): the ball's own defender, unless another is more than 4 ft better
   * placed to stop the ball. Pressed again within a second: the next best one not yet taken. Whoever he leaves, the
   * computer goes on playing.
   */
  private swapToStopper(h: Ent) {
    const hr = rimDist(h.x, h.y) || 1;
    const k = Math.min(1, 4 / hr);
    const px = h.x + (CT.rimX - h.x) * k;
    const py = h.y + (CT.rimY - h.y) * k;
    // (Nearest the spot just ahead of the ball; behind the ball counts 6 ft worse, a man down or beaten dizzy is out.)
    const cost = (d: Ent) => Math.hypot(d.x - px, d.y - py) + (rimDist(d.x, d.y) > hr + 1 ? 6 : 0) + (d.down || d.stun > 0 ? 50 : 0);
    const now = this.ctrl[1];
    const again = this.n - this.swapped.n < 60;
    let took = again ? [...this.swapped.took, now] : [now];
    let free = this.side(1).filter((d) => !took.includes(d.i));
    if (!free.length) {
      took = [now];
      free = this.side(1).filter((d) => d.i !== now);
    }
    if (!free.length) return;
    let pick = free.reduce((a, d) => (cost(d) < cost(a) ? d : a));
    const own = free.find((d) => d.i === h.man);
    if (!again && own && cost(own) - cost(pick) <= 4) pick = own;
    this.ctrl[1] = pick.i;
    this.swapped = { n: this.n, took };
  }

  /**
   * A person on defense who isn't steering is handed the man on the ball when it moves (off the stick the computer
   * is playing his man anyway, so nothing is taken from him). While he steers, his player stays his.
   */
  private follow(h: Ent) {
    if (!this.human[1] || this.steering(1) || this.cover === "zone") return;
    const d = this.ents[h.man];
    if (d && d.side === 1 && d.stun <= 0) this.ctrl[1] = d.i;
  }

  /** A dribble move. Timed against the way his defender is leaning it freezes him; mashed, it gets the ball lost. */
  /** Which move a press without a name is: by where the stick points (sx, sy) and what he just did. */
  moveBy(e: Ent, sx: number, sy: number): MoveKind {
    const d = this.ents[e.man];
    const near = d ? Math.hypot(d.x - e.x, d.y - e.y) : 99;
    const rd = rimDist(e.x, e.y) || 1;
    const m = Math.hypot(sx, sy);
    const last = e.since2 < 75 ? MOVES[e.mk] : undefined;
    const sp0 = Math.hypot(e.vx, e.vy);
    if (m <= 0.25) return last === "hesi" || last === "between" ? "between" : "hesi";
    const fwd = (sx * ((CT.rimX - e.x) / rd) + sy * ((CT.rimY - e.y) / rd)) / m;
    return fwd < -0.5
      ? "back"
      : fwd > 0.72
        ? near < 4.2 && last !== "spin" && this.human[e.side] ? "spin" : last === "burst" || sp0 > 9 ? "inout" : "burst"
        : last === "cross" ? "between" : last === "between" || sp0 > 8 ? "behind" : "cross";
  }

  doMove(e: Ent, sx: number, sy: number, ask?: MoveKind, lr = 0) {
    const b = this.ball;
    // Arcade, against a person: a move can turn into another part way through. That is the fake.
    const since0 = e.since2;
    const turn = this.arc !== null && this.human[0] && this.human[1] && e.mv > 0 && (reading(this) ? e.since2 >= READ.turnFrom && e.since2 <= READ.open : e.since2 >= ARC.turnAt);
    if (e.act !== "idle" || b.state !== "held" || b.holder !== e.i || (e.mv > 0 && !turn) || deadBall(this, e)) return;
    // (`read`: the question he has asked has to be settled before he asks another.)
    if (!turn && this.human[0] && reading(this) && this.arc?.tell?.k === "move" && this.arc.tell.e === e.i) return;
    const d = this.ents[e.man];
    const near = d ? Math.hypot(d.x - e.x, d.y - e.y) : 99;
    const rd = rimDist(e.x, e.y) || 1;
    const ux = (CT.rimX - e.x) / rd;
    const uy = (CT.rimY - e.y) / rd;
    // A named move with the stick still goes the way he flicked it.
    if (ask && Math.hypot(sx, sy) <= 0.25 && lr) {
      const s = lr * Math.sign(-uy || 1) * 0.9;
      [sx, sy] = [-uy * s + ux * 0.3, ux * s + uy * 0.3];
    }
    const m = Math.hypot(sx, sy);
    const dir = m > 0.25;
    const top = topOf(e.pl, true);
    // Which move: the one asked for, or where the stick points against the way to the rim, and what he just did (a
    // second tap strings another move on; nobody throws the same one twice in a row).
    const last = e.since2 < 75 ? MOVES[e.mk] : undefined;
    const kind: MoveKind = ask ?? this.moveBy(e, sx, sy);
    // A good handle strings different moves together; the same one again has to wait.
    const chain = this.human[e.side] && e.cd > 0 && (e.cd <= 30 || turn) && kind !== last && e.combo < 3;
    if (turn && !chain) return;
    if (e.cd > 0 && !chain) {
      // A touch early is just ignored. Mashing it with a defender on him can get the ball knocked loose.
      if (e.cd <= 16) return;
      const roll = this.rng.next();
      if (d && near < 4.4 && roll < (0.06 + (d.pl.a.stl - fineOf(e.pl).hnd) * 0.004) * (1 - this.bx(e.pl, "tight"))) this.turnover("steal", e, d, "strip");
      e.cd = Math.max(e.cd, 20);
      return;
    }
    e.combo = e.since2 < 75 ? Math.min(3, e.combo + 1) : 0;
    moves(this, e);
    e.since2 = 0;
    const hnd = fineOf(e.pl).hnd;
    // A bad handle with a man on him can simply lose it trying this.
    if (this.human[e.side] && d && near < 5 && hnd < 64 && this.rng.next() < (64 - hnd) * 0.009 * grip(this, e)) {
      e.cd = 40;
      this.events.push({ k: "move", n: this.n, e: e.i, timed: false, beat: 0, move: kind });
      return this.turnover("steal", e, d, "strip");
    }
    const old = this.arc && playing2(this) && this.human[e.side] ? seenIt(this, e, d ?? null, kind) : null;
    if (old?.taken) {
      this.events.push({ k: "move", n: this.n, e: e.i, timed: false, beat: 0, move: kind });
      return this.turnover("steal", e, d!, "strip");
    }
    // Handle is how far and how fast the move takes him: a 92 covers ground a 55 can't.
    const go = GO[kind] * scale(hnd, 0.011, 0.72, 1.3);
    e.mvx = dir ? (sx / m) * top * go : 0;
    e.mvy = dir ? (sy / m) * top * go : 0;
    if (kind === "spin" && d && near < 7) {
      // Round his man, not through him: across on the side with more room (or the side he asked for), then at the rim.
      const over = (sx * -uy + sy * ux) / (m || 1);
      const s = Math.abs(over) > 0.35 ? Math.sign(over) : (d.x - e.x) * -uy + (d.y - e.y) * ux > 0 ? -1 : 1;
      e.mvx = (-uy * s * 0.72 + ux * 0.7) * top * go;
      e.mvy = (ux * s * 0.72 + uy * 0.7) * top * go;
    } else if (!dir && ask) {
      e.mvx = ux * top * go * 0.8;
      e.mvy = uy * top * go * 0.8;
    }
    const pack = HANDLES[anOf(e.pl, "handles") ?? ""] ?? HANDLES["basic"]!;
    e.mv = (kind === "hesi" ? 9 : kind === "back" ? 13 : kind === "spin" ? 22 : 15) - pack[0];
    e.mk = MOVES.indexOf(kind);
    // The step out of it is quicker than he can otherwise go (a step back is for the shot, not the drive).
    e.burst = kind === "back" ? 0 : Math.round(clamp(30 + (hnd - 70) * 0.7, 14, 48) * (1 + this.bx(e.pl, "quick")) * firstStep(this, e));
    // And how soon he can go again: the best string moves together.
    e.cd = Math.round(clamp(46 - (hnd - 70) * 0.75, 28, 64)) - pack[1];
    const roll = this.rng.next();
    let timed = false;
    let beat = 0;
    if (d && near < 7 && d.stun <= 0) {
      // Timed = going against the way he is moving, across his face while he is square and close, or (a
      // hesitation) stopping while he is sliding hard.
      const ds = Math.hypot(d.vx, d.vy);
      const [fx, fy] = [d.vx, d.vy];
      const lean = dir ? (d.vx * sx + d.vy * sy) / m : 0;
      timed = dir ? lean < -1.2 || (near < 3.8 && Math.abs((d.x - e.x) * sx + (d.y - e.y) * sy) / (near * m) < 0.55 && ds > 1.5) : ds > 3.2;
      // Each has its moment: a spin wants him right up on you, behind the back wants him reaching or on the move, and
      // between the legs is the safe one that sets up the next.
      const base = BEAT[kind] + (kind === "spin" ? (near < 4.2 ? 3 : -5) : kind === "behind" ? (ds > 5 || d.hands > 0 ? 3 : -1) : 0) + e.combo * 2;
      beat = Math.round(clamp(base + (hnd - 70) * 0.3 + (hnd - d.pl.a.pdf) * 0.42 + (timed ? 11 : 0) + roll * 5 - 2, 1, 34));
      if (this.career) {
        // Ankle Breaker adds to the freeze; Ankle Braces on the defender shake some of it off.
        const more = timed ? this.bx(e.pl, "ankle") : 0;
        const less = this.bx(d.pl, "braces");
        if (more) this.fire(e, "ankle");
        if (less) this.fire(d, "braces");
        if (this.bx(e.pl, "quick")) this.fire(e, "quick");
        beat = Math.round(clamp((beat + more + (taking(this, e) === "ply" ? FULL.ply.freeze : 0) + (kind === "back" || kind === "hesi" ? 0 : leaves(this, e))) * (1 - less), 1, 40));
        if (timed && beat >= 12) this.charge(e, "beat");
      }
      if (old?.stale) beat = Math.round(beat * 0.4);
      if (this.arc) {
        // A person's timed move freezes his man longer; the computer's is answered by the thumb guarding it.
        if (this.human[e.side] && timed) beat = Math.min(40, Math.round(beat * 1.2));
        const real = this.human[0] && this.human[1] && this.ctrl[1] === d.i;
        const len = Math.hypot(e.mvx, e.mvy);
        if (real) {
          // Two people: the move is under way, and until it is over the other one can answer it.
          const T = reading(this) ? (turn ? Math.max(20, READ.turned - since0) : READ.T) : ARC.personT;
          this.arc.tell = len > 1 || reading(this) ? { k: "move", e: e.i, to: -1, dx: e.mvx / (len || 1), dy: e.mvy / (len || 1), move: kind, t: turn && reading(this) ? READ.open - 5 : 0, T, fake: false, n: this.n, beat, ...(reading(this) ? { turned: turn } : {}), ...(playing2(this) ? { caught: leaning(this, d, e.mvx, e.mvy) } : {}) } : null;
          if (this.arc.tell?.caught) this.arc.safe = { e: e.i, until: this.n + e.mv + PLAYS2.safe };
          beat = 0;
        } else {
          const said = this.arc.settling?.said;
          // (Park: whoever slides along with him isn't caught leaning. It costs him a step.)
          const set = onHisFeet(this, d);
          beat = arcRead(this, e, d, e.mvx, e.mvy, beat, this.arc.settling);
          if (set) beat = stepped(this, d, beat);
          else if (playing2(this)) {
            // (`read`: only a person has been asked anything. The computer's men are judged by their feet.)
            const asked = reading(this) && this.ctrl[1] === d.i;
            const caught = leaning(this, d, e.mvx, e.mvy);
            if (caught) this.arc.safe = { e: e.i, until: this.n + e.mv + PLAYS2.safe };
            beat = breakHim(this, e, d, beat, asked ? said === "wrong" : caught, kind, e.mvx, e.mvy, asked && said === undefined, caught);
          }
          if (timed && beat >= 24) heatUp(this, e, "ankles");
        }
      }
      if (!d.down) beat = byHisFeet(this, e, d, beat, fx, fy);
      d.stun = Math.max(d.stun, beat);
      d.hands = 0;
    }
    this.events.push({ k: "move", n: this.n, e: e.i, timed, beat, move: kind });
  }

  /** The ball is in the air or loose off a miss: bodies are fighting for the rebound. */
  loose(): boolean {
    return this.mode === "half" && this.phase === "live" && (this.reb || this.ball.state === "shot");
  }

  /** A defender leaves the floor. Timed so he is at the top as the ball leaves, it bothers the shot most. */
  doContest(d: Ent) {
    if ((d.jump > 0 && !upAgain(this, d)) || d.stun > 0) return;
    offHisShot(this, d);
    if (d.jump > 0) return again(this, d);
    if (this.arc && d.side === 1) return arcContest(this, d);
    // Something to go up for: a shot on its way up near him, or a ball coming off the rim.
    const up = this.ents.some((o) => o.side !== d.side && o.shot && o.shot.rel < 0 && Math.hypot(o.x - d.x, o.y - d.y) < 9.5);
    if (up || this.loose() || this.mode !== "half") {
      d.jump = 28;
      d.react = -1;
      d.hands = 0;
    } else d.hands = 55;
  }

  /**
   * A defender reaches for the ball. It gets there when the ball is exposed (mid dribble move, or just caught) and
   * his hands are better than the handle; a reach at nothing leaves him leaning. `mine` = a person pressed it.
   */
  doReach(d: Ent, mine: boolean) {
    if (!mine && this.park?.free) return;
    if (mine && this.arc) return arcReach(this, d);
    if ((mine ? d.rcd : d.cd) > 0 || d.stun > 0 || d.jump > 0) {
      // Mashing: a beat off balance.
      if (mine && d.rcd > 12) d.stun = Math.max(d.stun, 7);
      return;
    }
    if (mine) {
      d.rcd = 44;
      // One reach after another: each is easier to see coming and leaves his team more spread out than the last.
      this.reaches = this.n - this.reachAt < 150 ? this.reaches + 1 : 0;
      this.reachAt = this.n;
    }
    else d.cd = 95 + this.rng.int(90);
    const b = this.ball;
    const roll = this.rng.next();
    if (b.state === "pass" && b.pick < 0 && mine) {
      // In the passing lane with the ball going by: a deflection.
      const thrower = this.ents[this.ents[b.to]?.from ?? -1];
      // It has to be IN the lane: slapping at a man as he catches it is not a steal.
      const reach = 2.7 + (d.pl.a.stl - 60) * 0.03 + (d.pl.ht - 78) * 0.03;
      const ok = !!thrower && b.pt < b.pT * 0.75 && Math.hypot(d.x - b.x, d.y - b.y) < reach && roll < 0.6;
      this.events.push({ k: "reach", n: this.n, e: d.i, ok, timed: ok });
      if (ok) this.turnover("steal", thrower!, d, "pass");
      else d.stun = 9;
      return;
    }
    const h = b.state === "held" ? this.ents[b.holder] : null;
    if (!h || h.side === d.side || h.act !== "idle" || Math.hypot(d.x - h.x, d.y - h.y) > (mine ? 4.3 : 3.7)) {
      if (mine) {
        d.stun = 5;
        this.events.push({ k: "reach", n: this.n, e: d.i, ok: false, timed: false });
      }
      return;
    }
    // Exposed = he is in the middle of a dribble move, or the pass only just got to him.
    const timed = (h.mv > 0 && h.mv < (MOVES[h.mk] === "between" || MOVES[h.mk] === "spin" ? 5 : 11)) || h.caught < 14;
    const helpers = this.ents.filter((o) => o.side === d.side && o !== d && Math.hypot(o.x - h.x, o.y - h.y) < 3.6).length;
    const base = mine ? 0.04 : 0.011;
    const p = clamp(base + (d.pl.a.stl - fineOf(h.pl).hnd) * (mine ? 0.004 : 0.0011) + (timed ? (mine ? 0.27 : 0.02) : 0) + helpers * (mine || this.cover === "double" ? 0.06 : 0.012) + (this.cover === "press" ? 0.035 : 0) + this.bx(d.pl, "pickpocket") * (mine ? 1 : 0.3) + this.sig(d.pl, "sig.lockin") * 0.5, 0.003, 0.6) * (1 - this.bx(h.pl, "tight")) / (mine ? 1 + this.reaches : 1);
    const ok = roll < p;
    this.events.push({ k: "reach", n: this.n, e: d.i, ok, timed });
    if (ok && this.bx(d.pl, "pickpocket")) this.fire(d, "pickpocket");
    if (!ok && timed && this.bx(h.pl, "tight")) this.fire(h, "tight");
    if (ok) this.turnover("steal", h, d, "strip");
    else if (mine) {
      // A reach at a tucked ball leaves him leaning and can be a foul; a well-timed one that misses costs little.
      d.stun = Math.min(24, (timed ? 4 : 9) + this.reaches * 5);
      if (this.rng.next() < (timed ? 0.04 : 0.17)) this.whistle(h, d, 0, "reach");
    } else if (this.rng.next() < 0.05) this.whistle(h, d, 0, "reach");
  }

  private reaches = 0;
  private reachAt = -999;

  /** The ball changes hands and the trip is over. */
  turnover(k: "steal" | "clock", e: Ent | null, by: Ent | null, how: "pass" | "strip" = "strip", lost = false) {
    if (this.phase !== "live" || (this.park?.free && k === "steal" && how === "strip")) return;
    const b = this.ball;
    if (k === "steal" && e && by) {
      e.st.tov++;
      by.st.stl++;
      this.credit(e, -5);
      this.credit(by, 2);
      this.charge(e, "turnover");
      this.charge(by, "steal");
      if (this.arc) {
        // The man who lost it stands there for a moment and the thief is gone. They look after it better from here.
        heatUp(this, by, "steal");
        e.stun = Math.max(e.stun, 30);
        by.stun = 0;
        by.dash = null;
        by.rcd = 0;
        this.arc.wary[e.team] = clamp(this.arc.wary[e.team] + 0.3, 0, 1);
      }
      b.state = "held";
      b.holder = by.i;
      this.events.push({ k: "steal", n: this.n, e: e.i, by: by.i, how });
      this.endTrip({ k: "steal", pts: 0, e: e.i, by: by.i, three: false });
    } else {
      const h = this.handler();
      if (h) h.st.tov++;
      this.events.push({ k: "clock", n: this.n, ...(lost ? { lost } : {}) });
      this.endTrip({ k: "clock", pts: 0, e: h ? h.i : -1, by: -1, three: false });
    }
  }

  private endTrip(r: TripResult) {
    if (this.mode !== "half" || this.phase !== "live") return;
    this.phase = "dead";
    this.deadT = 0;
    this.sideOut = false;
    this.reb = false;
    this.ft = null;
    r.pts = this.tripPts;
    this.results.push(r);
    this.pts[0] += r.pts;
    if (this.park && parkAfter(this, r)) return;
    if (flowing(this) && this.gclock > 0) {
      // Nothing stops: it comes out of the net, or somebody already has it.
      this.phase = "live";
      if (r.k === "make" || r.k === "ft") return takeOut(this);
      if (r.k === "clock" && this.stops?.looking(this)) return stopFor(this, "clock", this.offTeam === 0 ? 1 : 0);
      if (!(this.ball.state === "held" && this.ents[this.ball.holder]?.side === 1)) return giveOver(this);
    }
    // In a game a steal or a defensive rebound is a live ball going the other way.
    const b = this.ball;
    if (this.game && b.state === "held" && this.ents[b.holder]?.side === 1 && (r.k === "steal" || r.k === "miss" || r.k === "block")) this.flip(true);
  }

  // ── shooting ──────────────────────────────────────────────────────────────

  /** The steps in the last lay-up anybody took. */
  private lastFoot: Foot | undefined;
  /** The last two minutes (or overtime's) of a whole game within five points. */
  private lateAndClose(): boolean {
    return this.game && this.q >= 4 && this.gclock <= 120 * HZ && Math.abs(this.score[0] - this.score[1]) <= 5;
  }
  /** SHOOT goes down: he gathers and goes up. */
  gather(e: Ent, auto: boolean, lob = false) {
    if (e.act !== "idle" || this.ball.state !== "held" || this.ball.holder !== e.i) return;
    // (Park: not until his team has taken it back past the arc.)
    if (this.park && !this.park.clear) return;
    if (this.phase === "ft" && (!this.ft || this.ft.e !== e.i || this.ft.wait > 0)) return;
    const ftShot = this.phase === "ft";
    const read = ftShot ? readFt(e.pl.a) : lob ? this.readAt(e, Math.max(this.openness(e), -0.2), 0, 1, true) : this.peek(e);
    const open = ftShot ? 0 : this.openness(e);
    const press = clamp(-open, 0, 1);
    // Set feet off a good pass, or a hot hand: more room for the thumb.
    const rhythm = !ftShot && !auto && read.kind === "jumper" && e.caught < 75 && open > -0.25 ? 1.3 : 1;
    const wide = auto ? 0 : this.bx(e.pl, "window") + (read.kind === "jumper" && this.sig(e.pl, "sig.zone") ? 1 : 0) + (read.kind === "jumper" && taking(this, e) === "sht" ? FULL.sht.window : 0);
    if (wide) this.fire(e, "window");
    const short = ftShot || lob ? 0 : tired(this, e);
    const posted = this.career && !ftShot && read.kind !== "dunk" ? postShot(this, e) : undefined;
    const stripe = ftShot && !!this.opts.byFt && !auto;
    const pw = stripe
      ? perfectHalf(e.pl.a.ft, "ft", 0, this.easeFor(e.side)) * (this.lateAndClose() ? 0.8 : 1) + wide
      : -short * FEEL.tired.window + perfectHalf(posted ? postRating(e, posted) : shotRating(e.pl.a, read.spot, read.kind, e.pl.cx?.f), read.kind, press, this.easeFor(e.side)) * rhythm + (e.hot && !ftShot ? 0.8 : 0) + wide;
    this.oop = lob;
    e.act = "shoot";
    e.mv = 0;
    const fromPost = posted;
    if (fromPost) (e.post = fromPost), (e.postAt = this.n);
    const style = this.career && !ftShot ? (fromPost ?? this.styleOf(e, read, open)) : undefined;
    const rel = style === undefined && read.kind === "jumper" ? RELEASE[anOf(e.pl, "jumper") ?? ""] : undefined;
    // From further out he takes his two steps first.
    const run = !lob && !rel && !ftShot && read.kind !== "jumper" && (e.pl.cx || this.arc) ? strideSteps(read.dist) : 0;
    // Straight out of a dribble move he steps into it. (Career: only the Euro step, and only for a man who picked it.)
    const steps = lob || ftShot || read.kind !== "layup" ? undefined : e.pl.cx ? (style === "euro" ? ("euro" as const) : undefined) : e.since2 < FOOT_WINDOW && e.caught > e.since2 ? FOOT_AFTER[MOVES[e.mk] ?? ""] : undefined;
    // (The computer's men don't all do the same one over and over; a person's thumb always gets what he asked for.)
    const foot = auto && !e.pl.cx && steps === this.lastFoot ? undefined : steps;
    if (read.kind === "layup") this.lastFoot = foot;
    // (His strides from further out already give him the time.)
    const more = foot ? Math.max(0, FOOT_STEPS - run) : 0;
    // Arcade: lay-ups and dunks hang, which is time to meet them up there.
    const hang = this.arc && !lob && (read.kind === "layup" || read.kind === "dunk") ? (this.park ? parkAir(this, e).hang : ARC.hang) : 0;
    // (Arcade, `read`: his feet stay down longer, so that a pump fake can be held long enough to be believed.)
    const feet = !ftShot && !lob && reading(this) && read.kind === "jumper" ? READ.feet : 0;
    const later = feet ? READ.hang : 0;
    e.shot = { kind: read.kind, t: lob ? LIFT.dunk + 3 : 0, ideal: rel ? rel[0] : style && DUNK_STEPS[style] && !lob ? DUNK_STEPS[style]! + run + hang : IDEAL[read.kind] + run + more + hang + later, lift: (rel ? rel[1] : LIFT[read.kind] + run + more) + feet, rel: -1, read, pw: pw + (rel ? rel[2] : 0), gw: pw + (rel ? rel[2] : 0) + SHOT.goodPad, auto, open, gx: e.x, gy: e.y, ...(this.career ? { sp: Math.hypot(e.vx, e.vy) } : {}), ...(style ? { st: style } : {}), ...(foot ? { foot } : {}) };
    // Free throw by hand against the computer: its own gold, and gold is in (ft-line.ts).
    if (ftShot && !auto && this.arc?.rules.aim && !this.arc.rules.ftOld) (e.shot.pw = Math.max(0.6, ftGold(shotRating(e.pl.a, read.spot, read.kind, e.pl.cx?.f)) + this.easeFor(e.side))), (e.shot.gw = e.shot.pw + SHOT.goodPad);
    if (!lob && !ftShot) intoHim(this, e);
    if (goldRules(this) && !ftShot && !lob && read.kind !== "dunk") this.setGold(e);
    else if (this.arc?.rules.guard && !this.park && !auto && !ftShot && !lob && read.kind !== "dunk") this.setGold(e);
    // (Park, his very first basket: a wide gold, on the bar and in what counts. rules.ts `wide`.)
    if (this.wideGold(e, e.shot)) e.shot.pw = e.shot.gw = Math.max(e.shot.pw, this.park!.wide);
    // A fadeaway drifts back off his man.
    if (style === "fade") {
      const d = rimDist(e.x, e.y) || 1;
      e.vx = ((e.x - CT.rimX) / d) * FADE_DRIFT;
      e.vy = ((e.y - CT.rimY) / d) * FADE_DRIFT;
    }
    // Defenders close enough to matter see it go up a beat later (sooner for the smart ones).
    for (const d of this.ents) {
      if (ftShot || d.side === e.side || d.stun > 0 || d.jump > 0) continue;
      // (They go up with him, not with his first step.)
      if (holdsUp(this, d, e)) continue;
      if (Math.hypot(d.x - e.x, d.y - e.y) < 9) d.react = d.hands > 0 ? 4 + more : Math.round(clamp(15 - (d.pl.a.iq - 60) * 0.2 - (d.pl.a.pdf - 60) * 0.08, 5, 17)) + more + (this.arc ? (hang ? hang + run * 0.7 : 10) | 0 : 0);
    }
    this.events.push({ k: "gather", n: this.n, e: e.i, kind: read.kind });
    if (stunting(this) && !lob && !ftShot) {
      const c = read.spot === 0 ? chaserOf(this, e) : null;
      if (c) this.events.push({ k: "chase", n: this.n, e: c.i, on: e.i });
      cpuChase(this, e);
    }
  }

  /**
   * Career: which of his chosen moves this shot is, if any. A lay-up is his lay-up package when the floor allows
   * it (a reverse needs to come from the side, a Euro step needs a defender to step around, a floater is a runner
   * from outside lay-up range); a dunk is his dunk package; a jump shot with a man on him inside 17 feet is his
   * post move.
   */
  private styleOf(e: Ent, read: ShotRead, open: number): string | undefined {
    const pl = e.pl;
    if (!pl.cx?.an) return undefined;
    const sp = Math.hypot(e.vx, e.vy);
    if (read.kind === "dunk") return anOf(pl, "dunk");
    if (read.kind === "layup") {
      const lay = anOf(pl, "layup");
      if (lay === "reverse") return Math.abs(e.x - CT.rimX) > 3 && e.y < CT.rimY + 5 ? "reverse" : undefined;
      if (lay === "euro") return sp > 6 && open < 0.5 ? "euro" : undefined;
      return lay === "fingerroll" ? lay : undefined;
    }
    if (read.kind !== "jumper") return undefined;
    if (anOf(pl, "layup") === "floater" && read.dist >= 5 && read.dist <= 11 && sp > 4) return "floater";
    const post = anOf(pl, "post");
    if (post && post !== "plain" && read.dist < 17 && open < -0.1 && sp < 4) return post === "hook" ? (read.dist < 11 ? "hook" : undefined) : post;
    return undefined;
  }

  /** Whoever was on the shooter when the last shot went up, close enough for a miss to be his stop. */
  private stopBy = -1;

  /** Arcade: he leaves the floor (`ahead` steps ago, for a press that was late getting here). */
  takeOff(d: Ent, ahead = 0) {
    d.jump = 28 - ahead;
    d.took = this.n - ahead;
    d.good = d.big === 2;
    if (!stunting(this)) return;
    const e = this.ents.find((o) => o.side !== d.side && o.shot && o.shot.rel < 0 && Math.hypot(o.x - d.x, o.y - d.y) < STUNT.far);
    if (e) this.events.push({ k: "up", n: this.n, e: d.i, on: e.i, how: d.chase === e.i ? "chase" : "block", hit: Math.max(0, e.shot!.ideal - e.shot!.t), early: d.big !== 2 });
  }

  /** Arcade: a hand on a ball that has already left (a press that was on its way). */
  swat(e: Ent, by: Ent) {
    if (this.blockBy >= 0) return;
    this.blockBy = by.i;
    this.fouled = null;
    by.st.blk++;
    this.credit(by, 2);
    this.charge(by, "block");
    heatUp(this, by, "block");
    if (this.arc) this.arc.wary[e.team] = clamp(this.arc.wary[e.team] + 0.12, 0, 1);
  }

  /** SHOOT comes up. Arcade: before his feet leave the floor that is a pump fake, not a wild shot. */
  private letGo(e: Ent, at: number) {
    const s = e.shot!;
    // (A dunk has no release to time: once he is going up he throws it down at the top. Letting go early used to put it in from
    // eight feet out before anybody could jump.)
    if (this.arc && s.kind === "dunk") s.plan = s.ideal;
    else if (this.arc && s.kind !== "ft" && (at > 0 ? at : s.t) < s.lift - 2) s.show = true;
    else this.release(e, at);
  }

  /** Arcade: he only showed it. The ball is back down, and whoever left his feet is behind him. */
  private showed(e: Ent) {
    e.act = "idle";
    e.shot = null;
    e.z = 0;
    for (const o of this.ents) {
      if (o.side === e.side) continue;
      // The computer's men bite on a person's fake now and then, the smart ones less.
      const bites = this.human[e.side] && !(this.human[1] && this.ctrl[1] === o.i) && o.react >= 0 && o.jump === 0 && o.stun <= 0 && Math.hypot(o.x - e.x, o.y - e.y) < 6;
      if (bites && this.rng.next() < clamp(0.42 - (o.pl.a.iq - 70) * 0.012, 0.12, 0.7)) {
        o.jump = 28;
        o.big = 1;
      }
      if (o.react >= 0) o.react = -1;
    }
    const d = this.ents[e.man];
    const bit = !!d && d.side !== e.side && d.jump > 0;
    if (this.arc) this.arc.think = this.n + (bit ? 0 : 12);
    if (bit) this.drive = this.n + 80;
    this.events.push({ k: "show", n: this.n, e: e.i });
  }

  /** `plays`: a dunk and a man in its way come together. True = it is a charge, and that was the shot. */
  private meets(e: Ent): boolean {
    const s = e.shot!;
    s.met = true;
    const by = !this.oop && flowing(this) ? charged(this, e) : null;
    if (by) {
      e.act = "idle";
      e.shot = null;
      e.z = 0;
      e.st.pf++;
      e.stun = 24;
      // (He comes down in front of him, not through him.)
      const [bx, by2] = [e.x - by.x, e.y - by.y];
      const bl = Math.hypot(bx, by2);
      const [ux, uy] = bl > 0.3 ? [bx / bl, by2 / bl] : [(s.gx - by.x) / (Math.hypot(s.gx - by.x, s.gy - by.y) || 1), (s.gy - by.y) / (Math.hypot(s.gx - by.x, s.gy - by.y) || 1)];
      e.x = by.x + ux * PLAYS2.bounced;
      e.y = by.y + uy * PLAYS2.bounced;
      e.vx = ux * 3;
      e.vy = uy * 3;
      this.events.push({ k: "charge", n: this.n, e: e.i, by: by.i });
      heatUp(this, by, "wall");
      this.turnover("clock", null, null);
      return true;
    }
    const p = poster(this, e);
    s.over = p.over;
    s.sure = p.laid;
    return false;
  }

  /**
   * Plain rules: steps past the top before the ball goes by itself. HOLD_MAX, except for a person on a phone far behind:
   * then what his line needs, up to the moment he is back on the floor (at the line, where nobody jumps, a jumper's).
   */
  private farHold(e: Ent): number {
    const s = e.shot!;
    const lag = s.auto ? 0 : this.farLag[e.team];
    if (lag <= HOLD_MAX - FAR.spare) return HOLD_MAX;
    const landing = s.kind === "ft" ? IDEAL.jumper - LIFT.jumper : s.ideal - s.lift;
    return clamp(lag + FAR.slack, HOLD_MAX, Math.max(HOLD_MAX, landing));
  }

  /** The ball leaves his hand. Everything about the shot is decided here. */
  private release(e: Ent, at = 0) {
    const s = e.shot!;
    // (Once, whatever comes of it.)
    s.rel = s.t;
    // The step the release is judged on: now, or the step a far phone saw (never the future, never long ago).
    const hold = this.arc ? 0 : this.farHold(e);
    const seen = at > 0 ? clamp(at, s.t - (this.arc ? ARC.late : hold > HOLD_MAX ? hold + FAR.older : FAR.back), s.t) : s.t;
    e.since = 0;
    // The read was taken at the gather; a defender who closed out since then still counts.
    const isFt = s.kind === "ft";
    const open = isFt ? s.open : clamp(this.openness(e) + (s.st === "euro" ? EURO_OPEN : s.st === "fade" ? FADE_OPEN : 0), -1, 1);
    const worth = (o0: number) => {
      const o = s.read.spot === 0 ? clamp(o0 + 0.42, -1, 1) : o0;
      return s.read.spot === 0 ? (o >= 0 ? o * SHOT.openRim : o * SHOT.tightRim) : o >= 0 ? o * SHOT.open : o * SHOT.tight;
    };
    // (Person against person a jump timed right closes him down by as much as the match says: arcade.ts `soft`.)
    const timed = this.arc !== null && this.ents.some((d) => d.side !== e.side && d.big === 2 && d.jump > 0 && Math.hypot(d.x - e.x, d.y - e.y) < 6);
    const closed = open < s.open && taking(this, e) !== "sht" ? (worth(open) - worth(s.open)) * (timed ? softness(this) : 1) : 0;
    const read = closed < 0 ? { ...s.read, base: clamp(s.read.base + closed, 0.01, 0.985) } : s.read;
    const press = clamp(-open, 0, 1);
    const stripe = isFt && !!this.opts.byFt && !s.auto;
    const tm = s.auto ? { grade: "ok" as Grade, delta: 0, err: 0 } : judge(seen - s.ideal, shotRating(e.pl.a, read.spot, read.kind, e.pl.cx?.f), read, press, this.easeFor(e.side), stripe ? s.pw : undefined);
    // (Against the window he has outside the last minutes: the narrower one late is meant to cost a little.)
    if (stripe) tm.delta -= ordinaryFt(perfectHalf(e.pl.a.ft, "ft", 0, this.easeFor(e.side)));
    const wide = this.wideGold(e, s);
    // Park: GOLD IS IN. The computer's men let go by a hand of their own, against the same gold.
    // (The wide gold of a very first game is the wide gold; outside it he has missed, as anybody has.)
    const g = s.gold ?? null;
    if (g && s.auto) tm.err = Math.round(g.mid + this.rng.normal() * handOf(this, e));
    const where = !g ? "" : wide ? (Math.abs(tm.err) <= s.pw ? "gold" : "") : lands(g, tm.err);
    const touch = g && !this.park ? tm.grade : undefined;
    if (g) tm.grade = where === "gold" ? "perfect" : where === "edge" ? "good" : tm.err < g.mid ? "early" : "late";
    // (Automatic: from one of his places the edge counts like the gold. takeovers/shooting.ts)
    const gold = wide ? Math.abs(tm.err) <= s.pw : where === "gold" || (where === "edge" && !this.park && !s.auto && s.kind === "jumper" && inSpot(this, e));
    if (gold) tm.grade = "perfect";
    // (Close in over a man: the thumb decides more of it than the rating does. rim.ts)
    const said = isFt || this.oop ? null : thumbSays(this, read, tm.grade, tm.err, s.auto, open, s.sp ?? 0);
    if (said !== null) tm.delta = said;
    // A pass that finds a shooter is worth a touch more, as it is in the simulated game.
    // A person who moved the ball to get it gets more of it: up to seven points of chance for an open man at the end
    // of three quick passes. That is what makes finding him worth it next to going one on one.
    const fed = isFt || e.caught >= 150 ? 0 : s.auto || open < -0.15 ? 0.012 : 0.03 + Math.min(this.swing, 3) * 0.014;
    const hot = (e.hot && !isFt ? 0.04 : 0) + (!isFt && onFire(this, e.team) ? ARC.fireMake : 0) + (!isFt && isGone(this, e) && !playing2(this) ? 0.14 : 0);
    // Arcade: a jump timed right takes a piece out of any shot, and can send back one that was going in.
    const hand = this.arc && !isFt && !this.oop && !s.sure ? arcBlock(this, e, read.spot, s.kind === "dunk", s.t - seen) : null;
    const badges = this.career ? this.shotBadges(e, s, read, open) : 0;
    const mine = this.career && !isFt && !s.auto && e.team === this.career.team && e.pl.id === this.career.id ? this.rise(s, tm.grade, open, shotRating(e.pl.a, read.spot, read.kind, e.pl.cx?.f), e) : 0;
    const extra = fed + hot + badges + mine + (this.opts.lift?.[e.team] ?? 0) - (isFt ? 0 : rushed(this, e) + shotOver(this, e));
    const chance = clamp(read.base + tm.delta + extra - (hand?.off ?? 0) - (s.kind === "jumper" ? tired(this, e) * FEEL.tired.shot : 0) - (isFt || s.kind === "dunk" ? 0 : walled(this, e)) + postGain(this, e, s.st), 0.005, 0.995);
    // GOLD IS IN. Beside it, the green edge; five on five and career keep what his night adds to a shot there.
    const edge = !g ? 0 : this.park ? edgeChance(g.con) : clamp(edgeChance(g.con) * FIVE.green + extra - (hand?.off ?? 0), 0, 0.95);
    // (The free throw by hand: the gold on the bar is in, and nothing outside it is called gold.)
    const byHand = isFt && !s.auto && !!this.arc?.rules.aim && !this.arc.rules.ftOld;
    const inGold = byHand && Math.abs(tm.err) <= s.pw;
    if (byHand) tm.grade = inGold ? "perfect" : tm.grade === "perfect" ? "good" : tm.grade;
    const odds = byHand ? (inGold ? 1 : clamp(ftOdds(shotRating(e.pl.a, read.spot, read.kind, e.pl.cx?.f), tm.err, s.pw) + extra, 0.005, 0.97)) : g ? (gold ? 1 : where === "edge" ? edge : s.kind === "layup" ? GOLD.close : 0) : chance;
    // Always the same six draws a shot, so a replay never drifts.
    const r = [this.rng.next(), this.rng.next(), this.rng.next(), this.rng.next(), this.rng.next(), this.rng.next(), this.rng.next()] as const;
    // (He has gone through somebody already: it counts.)
    let make = !!s.sure || r[0] < odds;
    // (Park: a dunk nobody does anything about goes in.)
    if (this.park && s.kind === "dunk" && parkSlam(this, e, hand?.by ?? null)) make = true;
    // (And a jump shot let go on the very step: the word means something there.)
    const perfect = !!this.arc && isPerfect(s.kind, s.auto, tm.err, farAs(this, e, read.dist), this.arc.rhythm.has(e.pl.id));
    if (this.arc && s.kind === "jumper" && !s.auto) this.arc.rhythm[perfect ? "add" : "delete"](e.pl.id);
    if (this.park && perfect && !g) make = true;
    // (And while the gold is wide, what is let go in it goes in: he sees just what counts. Outside it nothing is different.)
    if (gold) make = true;
    // A defender on his body as he shoots can foul him: more at the rim, more against players who draw them, and
    // more when the defender jumped at the wrong time.
    this.fouled = null;
    const hit = through(this, e);
    // (Through Contact: the man he went through has fouled him, or the whistle doesn't come.)
    if (hit >= 0 && r[6] < BUMP.whistle) {
      this.fouled = [e.i, hit, 2];
      this.fouledWhy = "hit";
      if (r[3] < BUMP.anyway) make = true;
    } else if (!isFt && !s.sure && this.mode === "half" && !this.park) {
      for (const d of this.ents) {
        if (d.side === e.side) continue;
        const dist = Math.hypot(d.x - e.x, d.y - e.y);
        if (dist > 3.1) continue;
        const up = d.jump > 0 ? 1 - d.jump / 28 : -1;
        const wild = up >= 0 && (up < 0.15 || up > 0.8);
        if (d.big === 2 && d.jump > 0) continue;
        // (From behind and too late: he goes through him.)
        const p = (stunting(this) && up >= 0 && up < 0.3 && read.spot === 0 && Math.hypot(d.vx, d.vy) > 8 ? 1.5 : 1) * [0.33, 0.095, 0.045][read.spot]! * (this.arc ? 0.6 : 1) * (flowing(this) ? FLOW.calls : 1) * (1 + (e.pl.td.fd - 50) * 0.012) * (wild ? 1.9 : up >= 0 ? 1 : 0.75) * (1 - (d.pl.a.iq - 70) * 0.006) * (1 - dist / 6) * (1 + this.bx(e.pl, "foulmagnet"));
        if (r[6] < p) {
          this.fouled = [e.i, d.i, read.three ? 3 : 2];
          this.fouledWhy = up >= 0 && up < 0.15 ? "late" : up > 0.8 ? "early" : "hit";
          if (this.bx(e.pl, "foulmagnet")) this.fire(e, "foulmagnet");
          // Contact finisher: fouled at the rim and it wasn't going in. Sometimes it goes in anyway.
          if (!make && read.spot === 0 && r[3] < this.bx(e.pl, "contact")) {
            make = true;
            this.fire(e, "contact");
          }
          break;
        }
      }
    }
    // A defender in the air in front of him can get a piece of a shot that wasn't going in.
    let blocker: Ent | null = null;
    if (!make && !this.oop && !isFt && !this.fouled) {
      let top = 0;
      for (const d of this.ents) {
        if (d.side === e.side || d.jump <= 0 || (d.i !== e.man && isGone(this, e))) continue;
        const dist = Math.hypot(d.x - e.x, d.y - e.y);
        const reach = 3 + (d.pl.ht - 78) * 0.06;
        const front = (d.x - e.x) * (CT.rimX - e.x) + (d.y - e.y) * (CT.rimY - e.y) > 0;
        // A chase-down block comes from behind, on the run.
        const chase = !front && this.career !== null && anOf(d.pl, "block") === "chase" && Math.hypot(d.vx, d.vy) > 8;
        if (dist > reach || (!front && !chase)) continue;
        const blkBase = [0.34, 0.13, 0.05][read.spot]!;
        const up = 1 - d.jump / 28;
        const running = Math.hypot(d.vx, d.vy) > 8;
        const p = blkBase * Math.pow(d.pl.a.blk / 62, 1.6) * (1 - (dist / reach) * 0.5) * (up > 0.22 && up < 0.78 ? 1.35 : 0.6) * (1 + (read.spot === 0 ? this.bx(d.pl, "rimprot") : 0) + (running ? this.bx(d.pl, "chase") : 0)) * (s.st === "reverse" ? REVERSE_BLOCK : s.st === "floater" ? FLOATER_BLOCK : s.st === "hook" ? HOOK_BLOCK : 1) * (this.arc && d.i !== e.man ? 0.5 : 1);
        if (p > top) {
          top = p;
          blocker = d;
        }
      }
      if (!(blocker && r[5] < top)) blocker = null;
    }
    if (hand?.by && r[5] < (make ? hand.p : hand.miss)) {
      blocker = hand.by;
      this.fouled = null;
    }
    make = make && !blocker;
    const bad = Math.abs(tm.err) - s.gw;
    const air = !make && !blocker && s.kind === "jumper" && bad > 5 && r[1] < clamp((bad - 5) * 0.07, 0, 0.55);
    // (On tired legs a jump shot comes up short: off the front of the rim, where everybody can see why.)
    const ang = !make && s.kind === "jumper" && tired(this, e) > 0.3 ? Math.atan2(e.y - CT.rimY, e.x - CT.rimX) + (r[2] - 0.5) * 0.9 : r[2] * Math.PI * 2;
    const off = make ? 0 : air ? 1.6 + r[3] * 1.4 : CT.rimR * (0.85 + r[3] * 0.35);
    const away = Math.atan2(e.y - CT.rimY, e.x - CT.rimX);
    const kick = away + (r[4] - 0.5) * 2.4 + (r[2] < 0.3 ? Math.PI : 0);
    const power = 3.5 + r[3] * 3 + read.dist * 0.16;
    const z0 = e.z + e.pl.ht / 12 + (s.kind === "dunk" ? 1.6 : 1.1);
    const fl: Flight = {
      x0: e.x + Math.cos(e.dir) * 0.6,
      y0: e.y + Math.sin(e.dir) * 0.6,
      z0,
      x1: CT.rimX + Math.cos(ang) * off,
      y1: CT.rimY + Math.sin(ang) * off + (air ? 0.4 : 0),
      z1: air ? CT.rimH - 1.2 : CT.rimH + (make ? 0 : 0.25),
      t: 0,
      T: flightSteps(read.dist, s.kind),
      peak: s.kind === "dunk" ? 0.2 : s.kind === "layup" ? (s.st === "fingerroll" ? 1.8 : 1.3) : 2.4 + read.dist * 0.17 + (s.st === "floater" ? 1.6 : s.st === "hook" ? 0.8 : 0),
      make,
      swish: make && (tm.grade === "perfect" || r[1] < 0.5),
      air,
      ...(perfect ? { perfect } : {}),
      shooter: e.i,
      three: read.three,
      kind: s.kind,
      bx: Math.cos(kick) * power,
      by: Math.sin(kick) * power,
      bz: 5 + r[1] * 7,
    };
    this.ball.state = "shot";
    this.ball.holder = -1;
    this.ball.fl = fl;
    if (isFt) {
      e.st.fta += this.ft?.worth ?? 1;
      if (this.career && e.team === this.career.team && e.pl.id === this.career.id) this.handShots += 0.44 * (this.ft?.worth ?? 1);
    }
    else if (make || !this.fouled) {
      // A missed shot he was fouled on is not a shot attempt.
      e.st.fga++;
      if (this.career && e.team === this.career.team && e.pl.id === this.career.id) this.handShots++;
      if (read.three) e.st.tpa++;
    }
    if (!isFt && !s.auto && chance < 0.3 && this.clock > 5 * HZ) {
      this.credit(e, -3);
      this.charge(e, "forced");
    }
    this.lastGrade = tm.grade;
    // Who was on him as it went up: a miss is that man's stop (by the time it lands he has gone to rebound).
    const on = this.ents[e.man];
    const gap = on && on.side !== e.side ? Math.hypot(on.x - e.x, on.y - e.y) : 99;
    this.stopBy = !isFt && (gap < 3.6 || (gap < 5.2 && (on!.jump > 0 || on!.hands > 0))) ? on!.i : -1;
    letsGo(this, e, s.kind);
    this.events.push({ k: "release", n: this.n, e: e.i, grade: tm.grade, err: tm.err, delta: tm.delta, /* (The grade asks whether it was a good shot to take, not whether the gold was hit.) */ chance: touch ? chance : odds, base: read.base, kind: s.kind, three: read.three, dist: read.dist, auto: s.auto, ...(perfect && this.park && (!g || gold) ? { perfect } : {}), ...(g ? { con: g.con, gold } : {}), ...(touch ? { touch } : {}) });
    if (blocker) {
      // Swatted: the ball is knocked away a few steps out of his hand.
      fl.T = 5;
      fl.x1 = e.x + (blocker.x - e.x) * 0.8;
      fl.y1 = e.y + (blocker.y - e.y) * 0.8;
      fl.z1 = z0 + 0.6;
      fl.peak = 0.2;
      fl.bx = Math.cos(away) * (9 + r[3] * 6);
      fl.by = Math.sin(away) * (9 + r[3] * 6);
      fl.bz = 4;
      if (stunting(this)) {
        // What he does with it: on the glass and in his hands, two hands straight back, or away.
        const big = blocker.pl.ht >= 80 || blocker.pl.a.blk >= 75;
        const how = read.spot === 0 && s.kind === "layup" && r[4] < (blocker.chase === e.i ? 0.55 : 0.25) ? "pin" : read.spot === 0 && big && r[4] > 0.6 ? "reject" : "swat";
        this.pinned = how === "pin";
        if (how === "pin") {
          fl.T = STUNT.pin;
          fl.x1 = CT.rimX + (e.x < CT.rimX ? -1.5 : 1.5);
          fl.y1 = CT.boardY + 0.4;
          fl.z1 = 11;
        } else if (how === "reject") {
          const l = rimDist(e.x, e.y) || 1;
          fl.bx = ((e.x - CT.rimX) / l) * 17;
          fl.by = ((e.y - CT.rimY) / l) * 17;
        }
        this.events.push({ k: "block", n: this.n, e: e.i, by: blocker.i, how, ...(blocker.chase === e.i ? { chase: true } : {}) });
      }
      blocker.st.blk++;
      this.blockBy = blocker.i;
      this.credit(blocker, 2);
      this.charge(blocker, "block");
      if (this.arc) {
        heatUp(this, blocker, "block");
        this.arc.wary[e.team] = clamp(this.arc.wary[e.team] + 0.12, 0, 1);
      }
      if (read.spot === 0 && this.bx(blocker.pl, "rimprot")) this.fire(blocker, "rimprot");
      if (Math.hypot(blocker.vx, blocker.vy) > 8 && this.bx(blocker.pl, "chase")) this.fire(blocker, "chase");
    } else {
      this.blockBy = -1;
      if (this.arc && !isFt) fl.T = Math.max(fl.T, arcWait(this, e));
    }
  }
  private oop = false;
  /** Career: his teammates look for him more after a bucket or a dime, less after he gives it away or forces one. */
  private credit(e: Ent, by: number) {
    const c = this.career;
    if (c && e.team === c.team && e.pl.id === c.id) this.cred = clamp(this.cred + by, 0, 100);
  }
  /** Makes in a row by each man on each roster. */
  private streak: [number[], number[]] = [[], []];
  private heat(e: Ent, made: boolean) {
    if (this.mode !== "half") return;
    const s = this.streak[e.team];
    s[e.ri] = made ? (s[e.ri] ?? 0) + 1 : 0;
    const hot = s[e.ri]! >= 3;
    if (hot !== e.hot) this.events.push({ k: "hot", n: this.n, e: e.i, on: hot });
    e.hot = hot;
  }
  private lastGrade: Grade = "ok";

  // ── Career: badges and the signature ability ─────────────────────────────

  /** What this badge is worth to this player right now (0 outside a career game, or if he doesn't have it on). */
  bx(pl: PPlayer, id: BadgeId): number {
    const c = this.career;
    if (!c) return 0;
    const v = fxOf(pl, id) + (pl.id === c.id && this.n < this.sigUntil && !anew(this, pl.cx?.sig) ? (pl.cx?.hot?.[id] ?? 0) : 0);
    return SHARES.has(id) ? Math.min(0.92, v) : v;
  }
  /** His badge did something: tell the screen (once a trip for each badge, and only for the person's own player). */
  private fire(e: Ent, badge: string) {
    const c = this.career;
    // A number that came from an always-on ability and not from a badge he wears is called out by the ability's name.
    const id = e.pl.cx?.b?.[badge] ? badge : (e.pl.cx?.two?.from[badge] ?? badge);
    if (!c || e.team !== c.team || e.pl.id !== c.id || this.firedTrip.has(id)) return;
    this.firedTrip.add(id);
    // An always-on ability works all the time, so it's only called out now and then.
    if (id !== badge) {
      if (this.n - this.calledOut < 40 * HZ) return;
      this.calledOut = this.n;
    }
    this.events.push({ k: "badge", n: this.n, e: e.i, id });
  }
  private firedTrip = new Set<string>();
  private calledOut = -9999;
  /** The person's signature ability: how charged it is (0…100) and the step it stays lit until. */
  sigHeat = 0;
  sigUntil = -1;
  private spent = false;
  /** With the tap (`career.tap`): how many more times the ball changes hands before it goes out, and who had it last. */
  sigLeft = 0;
  private sigBall = -1;
  /** With the tap: full, and waiting for him. */
  get sigReady(): boolean {
    return !!this.career?.tap && this.sigHeat >= 100 && this.sigLeft <= 0;
  }
  /** He taps it: his takeover is on from this moment. False = there was nothing to turn on. */
  takeOver(): boolean {
    const me = this.me();
    if (!this.sigReady || !me?.pl.cx?.sig || this.phase === "final") return false;
    this.sigHeat = 0;
    this.lightFor(longer(this, me.pl.cx.sig, SIG_TRIPS) || SIG_TRIPS);
    this.events.push({ k: "badge", n: this.n, e: me.i, id: me.pl.cx.sig });
    return true;
  }
  private lightFor(left: number) {
    this.sigLeft = left;
    this.sigBall = this.offTeam;
    this.sigUntil = left > 0 ? Number.MAX_SAFE_INTEGER : -1;
    forget(this);
  }
  /** His takeover went out: his other one is next. Kept on him, so it is still that one's turn after he has sat. */
  private nextSig() {
    const cx = this.career ? this.rosters[this.career.team].find((p) => p.id === this.career!.id)?.cx : undefined;
    if (!cx?.also || !cx.sig || !cx.kind) return;
    const was = { sig: cx.sig, kind: cx.kind, ...(cx.hot ? { hot: cx.hot } : {}), ...(cx.rare ? { rare: cx.rare } : {}) };
    [cx.sig, cx.kind] = [cx.also.sig, cx.also.kind];
    if (cx.also.hot) cx.hot = cx.also.hot;
    else delete cx.hot;
    if (cx.also.rare) cx.rare = cx.also.rare;
    else delete cx.rare;
    cx.also = was;
  }
  /** With the tap: trips go by, and one he never used comes on by itself late in the game. */
  private sigStep() {
    if (this.sigLeft > 0 && this.offTeam !== this.sigBall) {
      this.sigBall = this.offTeam;
      if (--this.sigLeft <= 0 || spentIt(this, this.me()?.pl.cx?.sig, this.sigLeft, SIG_TRIPS)) {
        this.sigLeft = 0;
        this.sigUntil = this.n;
        this.nextSig();
      }
    }
    if (this.sigReady && this.q >= 4 && this.gclock < SIG_LATE && this.phase === "live") this.takeOver();
  }
  /** Is this player's signature ability `id` lit right now? Returns what it is worth, or 0. */
  sig(pl: PPlayer, id: BadgeId): number {
    const c = this.career;
    if (!c || pl.id !== c.id || pl.cx?.sig !== id || this.n >= this.sigUntil || anew(this, id)) return 0;
    return fxOf(pl, id);
  }
  /** Good plays charge it; at 100 it lights for 25 seconds and starts again from nothing. */
  private charge(e: Ent | null | undefined, what: keyof typeof SIG_CHARGE) {
    const c = this.career;
    if (!c || !e || e.team !== c.team || e.pl.id !== c.id || !e.pl.cx?.sig || this.n < this.sigUntil) return;
    if (!e.pl.cx.hot && !fxOf(e.pl, e.pl.cx.sig as BadgeId)) return;
    // (Full and not used yet: nothing he does takes it away from him.)
    if (this.sigReady) return;
    const add = SIG_CHARGE[what] * (c.tap && SIG_CHARGE[what] > 0 ? SIG_FAST : 1);
    const kind = e.pl.cx.kind;
    this.sigHeat = clamp(this.sigHeat + (add > 0 && kind ? add * (CHARGE_OWN[kind]?.includes(what) ? CHARGE_BY.own : CHARGE_BY.other) : add), 0, 100);
    if (this.sigHeat >= 100 && !c.tap) {
      this.sigHeat = 0;
      this.sigUntil = this.n + SIG_STEPS;
      this.events.push({ k: "badge", n: this.n, e: e.i, id: e.pl.cx.sig });
    }
  }
  /**
   * Career: a defense notices who is hurting it. Once the person's player is scoring faster than a star does
   * (four points, then three for every four minutes he has played by hand tonight), the defense keys on him: his
   * man plays him tighter, every look he gets is a harder one (up to 14 points of make chance), a second defender
   * comes at him when he has the ball, and the teammate he finds out of it has a better look for it (up to 4
   * points). 0…1. `career.hot` carries his points and seconds by hand from earlier stretches of the same game.
   */
  /**
   * Career: what the level of the game is worth on the person's own shots. High schoolers don't contest a jumper or
   * meet a dunk the way pros do, and a perfect release there should feel like one. It shrinks every step up: the same
   * release has to beat better defenders, and by the pros it is his rating that carries it.
   */
  private rise(s: ShotState, grade: Grade, open: number, rating: number, e: Ent): number {
    const r = RISE[this.career!.level ?? "pro"];
    // Open, he gets all of it. With a hand in his face, a good part.
    const room = 1 - 0.45 * clamp(-open, 0, 1);
    // His rating decides how much of it he gets, at the rim the same as from three.
    const finish = clamp(0.6 + (rating - 60) * 0.018, 0.4, 1.2);
    // (The harder trial: a body between him and the rim takes most of that away at the rim. The window and the contest are as they are.)
    const met = this.career!.tough && (s.kind === "dunk" || s.kind === "layup") ? this.career!.tough * Math.min(1, crowd(this, e)) : 0;
    if (s.kind === "dunk") return r.dunk * finish * (1 - 0.8 * met) - 0.12 * met;
    if (s.kind === "layup") return (grade === "perfect" ? r.lay : grade === "good" ? r.lay * 0.7 : r.lay * 0.3) * room * finish * (1 - 0.8 * met);
    // (It is a shooter's touch: a big man who can't shoot doesn't get one from here.)
    return (grade === "perfect" ? r.perfect : grade === "good" ? r.good : 0) * room * clamp(0.4 + (rating - 55) * 0.024, 0.3, 1.1);
  }
  handPts = 0;
  /** And the shots he took for them. */
  handShots = 0;
  handSec = 0;
  attention(): number {
    const c = this.career;
    if (!c) return 0;
    const pts = (c.hot?.[0] ?? 0) + this.handPts;
    const min = ((c.hot?.[1] ?? 0) + this.handSec) / 60;
    if (this.arc && c.usual) return keying(c.usual, pts, (c.hot?.[2] ?? 0) + this.handShots, min);
    return clamp((pts - 4 - (c.par ?? 0.75) * min) / 7, 0, 1);
  }
  /** The last offensive rebound: who and when (for putbacks). And the step a break lasts until. */
  private lastOrb = { e: -1, n: -999 };
  private breakUntil = -1;

  /**
   * Everything badges add to (or take from) a shot's make chance, worked out as it leaves his hand.
   * `open0` is how open he was at the gather, `open` now.
   */
  private shotBadges(e: Ent, s: ShotState, read: ShotRead, open: number): number {
    const pl = e.pl;
    let add = 0;
    const on = (id: BadgeId, v: number, who: Ent = e) => {
      if (v !== 0) {
        add += v;
        this.fire(who, id);
      }
    };
    const sp = s.sp ?? 0;
    if (s.kind === "ft") {
      on("ftace", this.bx(pl, "ftace"));
      if (this.game && this.q >= 4 && this.gclock < 120 * HZ && Math.abs(this.score[0] - this.score[1]) <= 5) on("clutch", this.bx(pl, "clutch"));
      return add;
    }
    const jumper = s.kind === "jumper";
    const post = s.kind !== "dunk" && read.dist < 13 && open < -0.25 && sp < 3.5;
    if (jumper && !post) {
      if (open < 0) on("deadeye", -open * SHOT.tight * this.bx(pl, "deadeye"));
      if (e.caught < 110 && sp < 4) on("catch", this.bx(pl, "catch"));
      if (read.three && e.y <= CORNER_Y) on("corner", this.bx(pl, "corner"));
      if (read.three && farAs(this, e, read.dist) > SHOT.deepFrom) on("limitless", (read.dist - SHOT.deepFrom) * SHOT.deepDrop * this.bx(pl, "limitless"));
      if (sp >= 4) on("pullup", clamp(sp / 14, 0, 1) * SHOT.move * this.bx(pl, "pullup"));
      if (read.spot === 1) on("middy", this.bx(pl, "middy"));
      on("sig.zone", this.sig(pl, "sig.zone"));
    }
    if (s.kind === "layup" && open < 0.42) on("acrobat", clamp(0.42 - open, 0, 1) * SHOT.tightRim * this.bx(pl, "acrobat"));
    if (s.kind === "dunk" && !this.oop && this.openness(e) < 0.25) on("posterizer", this.bx(pl, "posterizer"));
    if (this.oop) on("lobfin", this.bx(pl, "lobfin"));
    if (read.spot === 0 && this.lastOrb.e === e.i && this.n - this.lastOrb.n < 170) on("putback", this.bx(pl, "putback") + (this.sig(pl, "sig.glass") ? 0.06 : 0) + (taking(this, e) === "reb" ? FULL.reb.make : 0));
    if (s.kind !== "dunk" && read.dist >= 5 && read.dist <= 11 && sp > 4) on("floater", this.bx(pl, "floater"));
    if (post) on("hook", this.bx(pl, "hook"));
    if (read.spot === 0 && this.n < this.breakUntil) on("fastbreak", this.bx(pl, "fastbreak"));
    if (read.spot === 0) on("sig.downhill", this.sig(pl, "sig.downhill"));
    if (this.game && this.q >= 4 && this.gclock < 120 * HZ && Math.abs(this.score[0] - this.score[1]) <= 5) on("clutch", this.bx(pl, "clutch"));
    // The pass that found him, and a floor general out there with him.
    const passer = e.caught < 150 ? this.ents[e.from] : undefined;
    if (passer && passer.side === e.side && passer !== e) {
      on("dimer", this.bx(passer.pl, "dimer"), passer);
      add += onTheMoney(this, passer) + (taking(this, passer) === "ply" ? FULL.ply.make : 0);
      on("sig.maestro", this.sig(passer.pl, "sig.maestro"), passer);
    }
    add += runs(this, e);
    for (const m of this.ents) if (m.side === e.side && m !== e) on("floor", this.bx(m.pl, "floor"), m);
    // The defense was loaded up on the person's player and he found this man out of it.
    if (passer && passer.side === e.side && passer !== e && passer.pl.id === this.career?.id && passer.team === this.career.team) add += this.attention() * (this.arc && this.career.usual ? KEY.pass : 0.04);
    // The man guarding him.
    const d = this.ents[e.man];
    if (d && d.side !== e.side && Math.hypot(d.x - e.x, d.y - e.y) < 6) {
      if (post) on("postlock", -this.bx(d.pl, "postlock"), d);
      on("sig.lockin", -this.sig(d.pl, "sig.lockin"), d);
    }
    return add;
  }
  private blockBy = -1;
  /** `stunts`: the block in the air is held on the glass, and he comes down with it. */
  private pinned = false;

  // ── one step ──────────────────────────────────────────────────────────────

  step() {
    this.n++;
    if (this.career?.tap) this.sigStep(), ownStep(this);
    this.pin();
    if (this.career && this.phase === "live" && this.me()) this.handSec += DT;
    if (this.mode === "half") {
      if (this.phase === "final") {
        // Nothing more happens.
      } else if (this.phase === "dead") {
        if (this.stops?.now) {
          if (++this.deadT >= STOP.steps) this.startAgain(this.stops);
        } else if (this.lining) {
          if (++this.deadT >= ARC.call) {
            const c = this.lining;
            this.lining = null;
            this.toLine(this.ents[c.on]!, this.ents[c.by]!, c.n);
          }
        } else if (++this.deadT >= (this.arc ? ARC.dead : this.game ? 80 : 105)) {
          if (this.sideOut && (!this.game || this.gclock > 0)) {
            // The whistle was a foul on the floor: same team, set up again with at least 14 on the shot clock.
            this.sideOut = false;
            this.lineUp();
            this.clock = Math.max(this.clock, this.shotClock(true));
            // (Park: the same team's ball, and it is checked at the top like any other.)
            if (this.park) parkIn(this);
          } else if (!this.game) this.newTrip();
          else if (this.gclock <= 0) this.endPeriod();
          else {
            this.flip(false);
            this.inbound();
          }
        }
      } else if (this.phase === "ft") {
        const ft = this.ft;
        const b = this.ball;
        if (ft) {
          if (ft.wait > 0 && --ft.wait === 0 && b.state !== "held") {
            // The ball is handed back to him.
            b.state = "held";
            b.holder = ft.e;
            b.fl = null;
          }
          const sh = this.ents[ft.e]!;
          if (ft.wait === 0 && b.state === "held" && sh.act === "idle") {
            // The computer shoots when it gets the ball. A person gets eight seconds, then it goes up for him.
            if (!this.human[sh.side] || (this.career && sh !== this.me())) this.gather(sh, true);
            else if (++this.ftIdle >= 8 * HZ) this.gather(sh, true);
          } else this.ftIdle = 0;
        }
      } else if (this.stops && askStep(this)) {
        // A timeout: nothing more this step.
      } else if (this.park?.check) {
        parkCheck(this);
      } else if (this.park?.run) {
        parkRun(this);
      } else if (this.arc?.out) {
        outStep(this);
      } else if (this.loose()) {
        crash(this);
        boxSpot(this);
        if (this.park) parkChase(this);
        if (flowing(this)) leak(this);
        if (this.reb) this.rebound();
      } else {
        this.playT++;
        const h = this.handler();
        if (h) {
          if (h.i !== this.trailOf) {
            this.trail.length = 0;
            this.trailOf = h.i;
          }
          this.trail.push(h.x, h.y);
          if (this.trail.length > 64) this.trail.splice(0, 2);
        }
        offenseSpots(this, 0);
        if (this.arc) arcFloor(this);
        if (this.park) parkOffense(this);
        if (flowing(this)) {
          runOut(this);
          workIt(this);
        }
        if (!this.human[0] || this.matesBall()) (this.park ? parkBall : this.arc ? cpuArcade : cpuOffense)(this, 0);
        if (flowing(this)) stopBall(this);
        defend(this, 1);
        if (this.park) parkDefense(this);
        if (flowing(this)) getBack(this);
        if (this.arc) arcFeet(this);
        // (Arcade: it runs while a pass is on its way too, like a real one: it used to stand still for every pass. Only a shot stops
        // it, and it goes off once somebody has the ball.)
        if (this.arc) {
          if (this.ball.state === "held" || this.ball.state === "pass") {
            this.clock -= flowing(this) ? this.clockRate() : 1;
            this.arc.pace--;
          }
          if (this.clock <= 0 && this.ball.state === "held") this.turnover("clock", null, null);
        } else if (this.ball.state === "held" && --this.clock <= 0) this.turnover("clock", null, null);
      }
    }
    if (this.phase === "final") return;
    this.pin();
    if (this.park) parkSteer(this);
    for (const e of this.ents) this.move(e);
    if (this.arc) cutsOff(this);
    if (this.mode === "half") this.bodies();
    bigStep(this);
    this.moveBall();
    if (this.park) parkLines(this);
    // (While it is being taken out after a basket the clock waits, so a quarter holds as many trips.)
    if (this.game && this.phase === "live" && !this.arc?.out) {
      // Arcade, in a stretch of a longer game: the clock runs quicker than the wall's until the end of a period, so a
      // stretch holds as many trips as it does in the ordinary game.
      const rate = this.clockRate();
      if (rate !== 1) {
        this.gclock -= rate - 1;
        if (this.career && this.me()) this.handSec += DT * (rate - 1);
      }
      for (const e of this.ents) {
        e.st.sec++;
        const en = this.energy[e.team];
        // Legs tire on the game's own scale: a four-minute quarter wears a player as a twelve-minute one would.
        en[e.ri] = Math.max(0, en[e.ri]! - rate * ((12 / (this.opts.quarter ?? 4)) / (HZ * 60 * 13)) * (e.pl.way === "runs" ? 0.35 : isHim(this, e) ? tiring(this, e) : e.pl.cx ? clamp(1 - (e.pl.cx.f.sta - 75) * 0.014, 0.6, 1.5) : 1) * (1 - this.bx(e.pl, "motor")));
      }
      // The horn: the period ends unless a shot is already in the air.
      if (--this.gclock <= 0 && this.ball.state !== "shot" && this.phase === "live") this.endPeriod();
    }
    this.pin();
    if (this.arc && this.career) {
      // (Said once, when it begins to tell, and again only after a rest.)
      const me = this.me();
      const t = me ? tired(this, me) : 0;
      if (me && t > 0.45 && !this.spent) this.events.push({ k: "tired", n: this.n, e: me.i });
      if (t > 0.45) this.spent = true;
      else if (t < 0.15) this.spent = false;
    }
    if (this.arc) arcStep(this);
    if (this.opts.lateWise) lateFoul(this);
    if (this.arc?.dive) dived(this);
  }

  // ── a whole game ──────────────────────────────────────────────────────────

  /**
   * The ball changes hands. Everything is kept in the attacking team's view (their basket at y = 5.25), so the
   * floor is turned end for end: a steal near one basket is a long way from the other, which is what makes a
   * fast break. `live` = no whistle (steal, rebound).
   */
  private flip(live: boolean) {
    const b = this.ball;
    for (const e of this.ents) {
      e.side = e.side === 0 ? 1 : 0;
      e.x = CT.w - e.x;
      e.y = CT.len - e.y;
      e.vx = -e.vx;
      e.vy = -e.vy;
      e.dir += Math.PI;
      e.tx = CT.w - e.tx;
      e.ty = CT.len - e.ty;
      e.slot = -1;
      e.caught = 999;
      e.from = -1;
      e.react = -1;
      if (this.arc) {
        e.dash = null;
        e.lock = 0;
        e.load = 0;
      }
    }
    if (this.arc) this.arc.tell = null;
    b.x = CT.w - b.x;
    b.y = CT.len - b.y;
    b.vx = -b.vx;
    b.vy = -b.vy;
    if (this.park) parkUnturn(this);
    this.offTeam = this.offTeam === 0 ? 1 : 0;
    this.human[0] = this.humanTeam[this.offTeam];
    this.human[1] = this.humanTeam[this.offTeam === 0 ? 1 : 0];
    [this.sx[0], this.sx[1]] = [this.sx[1], this.sx[0]];
    [this.sy[0], this.sy[1]] = [this.sy[1], this.sy[0]];
    if (flowing(this)) {
      // The floor has turned and nobody has let go of anything: a held stick goes on meaning the same way.
      for (const t of [0, 1] as const) [this.sx[t], this.sy[t]] = [-this.sx[t], -this.sy[t]];
      this.arc!.out = null;
    }
    this.cover = this.covers[this.offTeam === 0 ? 1 : 0];
    this.clock = this.shotClock();
    this.tripPts = 0;
    this.reb = false;
    this.ft = null;
    this.fouled = null;
    this.play = "motion";
    this.playT = live ? 60 : 0;
    this.screen = -1;
    this.trail.length = 0;
    this.drive = 0;
    this.events.push({ k: "flip", n: this.n, live });
    if (!live) return;
    this.phase = "live";
    this.breakUntil = this.n + 300;
    this.trips++;
    const h = b.state === "held" ? this.ents[b.holder] : null;
    if (h) {
      this.ctrl[0] = h.i;
      this.ctrl[1] = this.human[1] ? h.man : -1;
      if (flowing(this)) {
        // He can go this moment, on his way down or not. The others are slow to see it.
        h.stun = 0;
        h.burst = 30;
        for (const d of this.side(1)) {
          d.late = Math.max(d.late, Math.round(clamp(FLOW.asleep - (d.pl.a.iq - 70) * 0.25, 2, 18)));
          // (Whoever fought him for it and lost is a beat behind, so he isn't in the way.)
          if (Math.hypot(d.x - h.x, d.y - h.y) < 6) d.stun = Math.max(d.stun, FLOW.beaten);
        }
      }
    }
    this.firedTrip.clear();
    this.events.push({ k: "trip", n: this.n });
  }

  /** `flow`: the other team has the ball and nothing stopped. Out of the net, it comes in from behind their own basket. */
  turnRound() {
    const was = this.ctrl[0];
    const out = this.arc!.out;
    this.flip(true);
    if (!out) return;
    this.breakUntil = this.n;
    // Fresh legs for tired ones, and everybody back on his own man.
    this.subs((e) => Math.hypot(e.x - this.ball.x, e.y - this.ball.y) > 30 || e.pl.id === this.career?.id);
    const o = this.side(0);
    const d = this.side(1);
    o.forEach((e, k) => {
      e.man = d[k]?.i ?? -1;
      if (d[k]) d[k]!.man = e.i;
    });
    stopper(this);
    this.ctrl[0] = out.to;
    // Whoever he had when it went in is still his.
    this.ctrl[1] = this.human[1] ? (this.ents[was]?.side === 1 ? was : this.ents[out.to]!.man) : -1;
    for (const e of d) e.late = 0;
    this.pin();
  }

  /** A dead ball: tired legs come out, then the offense brings it up against a set defense. */
  private inbound() {
    this.subs();
    this.lineUp();
    // The ball comes in under the far basket and has to be brought up: the point guard takes it there, his
    // teammates are still getting up the floor, and the defense is back and waiting.
    const o = this.side(0);
    const pg = o[0]!;
    pg.x = CT.rimX + (this.rng.next() - 0.5) * 8;
    // (Career skips the walk up: it starts a few steps short of half court.)
    // (The arcade game starts it just over half court.)
    pg.y = this.arc ? CT.half - 3 : this.career ? CT.half + 11 : CT.len - 9;
    o.forEach((e, k) => {
      if (k > 0) e.y = clamp(e.y + (this.arc ? 3 : this.career ? 14 : 26) + k * 3, e.y, CT.len - 22);
      e.tx = e.x;
      e.ty = e.y;
      e.dir = -Math.PI / 2;
    });
    const b = this.ball;
    b.x = pg.x;
    b.y = pg.y;
    this.clock = this.shotClock();
    this.tripPts = 0;
    this.reb = false;
    this.ft = null;
    this.fouled = null;
    this.trips++;
    this.firedTrip.clear();
    this.events.push({ k: "trip", n: this.n });
    if (this.park) parkIn(this);
  }

  /** The game itself is over, not only a stretch of a longer one (franchise, career): those end at every quarter's horn, and say "final" too. */
  get over(): boolean {
    return this.phase === "final" && (!this.opts.start || !!this.opts.whole || !!this.park || (this.q >= 4 && this.score[0] !== this.score[1]));
  }
  private endPeriod() {
    this.events.push({ k: "period", n: this.n, q: this.q });
    // A stretch of a longer game stops at the horn, whatever the score.
    // (Not a whole game that was only picked up again after the app was closed: that one goes on.)
    if ((this.opts.start && !this.opts.whole) || (this.q >= 4 && this.score[0] !== this.score[1])) {
      this.phase = "final";
      this.events.push({ k: "final", n: this.n });
      return;
    }
    this.fouls[0] = this.fouls[1] = 0;
    this.q++;
    this.gclock = Math.round((this.q > 4 ? 2 : (this.opts.quarter ?? 4)) * 60 * HZ);
    for (const t of [0, 1] as const) this.qpts[t][this.q - 1] = 0;
    // The ball alternates to start each period; home has it first.
    const want: 0 | 1 = this.q % 2 === 1 ? 0 : 1;
    if (this.offTeam !== want) this.flip(false);
    // A breather for everyone.
    for (const t of [0, 1] as const) this.energy[t] = this.energy[t].map((v) => Math.min(1, v + 0.3));
    this.inbound();
  }

  /** Substitutions at a dead ball: a gassed or foul-troubled player comes out for the freshest man his size. */
  private subs(may?: (e: Ent) => boolean) {
    if (!this.game) return;
    for (const t of [0, 1] as const) {
      const roster = this.rosters[t];
      const en = this.energy[t];
      const on = new Set(this.ents.filter((e) => e.team === t).map((e) => e.ri));
      // The bench gets its legs back while it sits (worked out here, since the bench isn't on the floor).
      for (let k = 0; k < roster.length; k++) if (!on.has(k)) en[k] = Math.min(1, en[k]! + 0.07);
      const late = this.q >= 4 && this.gclock < 2 * 60 * HZ;
      // Career: when he plays is the coach's call (coach()), never this rule's.
      const mine = this.career && this.career.team === t ? this.career.id : null;
      for (const e of this.ents) {
        if (e.team !== t || e.pl.id === mine || (may && !may(e))) continue;
        const pf = e.st.pf;
        const gone = this.career?.foulOut ?? 6;
        const need = pf >= gone || (!late && (en[e.ri]! < 0.35 || (pf >= gone - 1 && this.q < 4)));
        // A starter who has his legs back (or closing time) sends the bench man back to his seat.
        const rested = roster.some((_, k) => k < 5 && !on.has(k) && en[k]! > 0.8 && this.box[t][k]!.pf < gone - 1);
        const back = (late || rested) && e.ri >= 5;
        if (!need && !back) continue;
        let pick = -1;
        let top = -1e9;
        for (let k = 0; k < roster.length; k++) {
          if (on.has(k) || this.box[t][k]!.pf >= gone || roster[k]!.id === mine) continue;
          if (back && k >= 5) continue;
          if (!back && en[k]! < 0.6 && pf < gone) continue;
          if (back && !late && en[k]! <= 0.8) continue;
          const sc = en[k]! * 30 - Math.abs(roster[k]!.ht - e.pl.ht) * 2 - (k >= 5 ? 0 : -6);
          if (sc > top) {
            top = sc;
            pick = k;
          }
        }
        if (pick < 0) continue;
        this.events.push({ k: "sub", n: this.n, team: t, in: roster[pick]!.n, out: e.pl.n });
        on.delete(e.ri);
        on.add(pick);
        e.pl = roster[pick]!;
        e.ri = pick;
        e.hot = (this.streak[t][pick] ?? 0) >= 3;
        e.st = this.box[t][pick]!;
      }
      if (mine !== null && (!this.stops || this.stops.open)) this.coachSub(t, mine);
    }
    stopper(this);
  }

  /** Career: do what the coach asked with him. In: he takes the place of the teammate nearest his size. Out: the freshest man his size comes on. */
  private coachSub(t: 0 | 1, id: string) {
    const want = this.coachWant;
    const roster = this.rosters[t];
    const my = roster.findIndex((p) => p.id === id);
    const me = this.me();
    // Fouled out sits anybody.
    const gone = this.career?.foulOut ?? 6;
    const out = (want === 0 || (me !== null && me.st.pf >= gone)) && me !== null;
    const inn = want === 1 && me === null && my >= 0 && this.box[t][my]!.pf < gone;
    this.coachWant = -1;
    if (!out && !inn) return;
    const on = new Set(this.ents.filter((e) => e.team === t).map((e) => e.ri));
    let e: Ent | null = null;
    let pick = -1;
    if (out) {
      e = me;
      let top = -1e9;
      for (let k = 0; k < roster.length; k++) {
        if (on.has(k) || this.box[t][k]!.pf >= gone) continue;
        const sc = this.energy[t][k]! * 30 - Math.abs(roster[k]!.ht - me!.pl.ht) * 2;
        if (sc > top) [top, pick] = [sc, k];
      }
      // (The man who has been waiting at the table is the one who comes on.)
      const next = this.stops?.relief ?? -1;
      if (next >= 0 && !on.has(next) && this.box[t][next]!.pf < gone) pick = next;
    } else {
      pick = my;
      let top = -1e9;
      for (const x of this.ents) {
        if (x.team !== t) continue;
        const sc = -Math.abs(x.pl.ht - roster[my]!.ht) * 2 - this.energy[t][x.ri]! * 10 + (x.ri >= 5 ? 6 : 0);
        if (sc > top) [top, e] = [sc, x];
      }
    }
    if (!e || pick < 0) return;
    this.events.push({ k: "sub", n: this.n, team: t, in: roster[pick]!.n, out: e.pl.n });
    e.pl = roster[pick]!;
    e.ri = pick;
    e.hot = (this.streak[t][pick] ?? 0) >= 3;
    e.st = this.box[t][pick]!;
    this.pin();
  }

  /** The finished game in the franchise engine's shape: score, overtimes, points by period, one line a player. */
  final() {
    const line = (t: 0 | 1) =>
      this.rosters[t].map((pl, k) => {
        const s = this.box[t][k]!;
        return { id: pl.id, n: pl.n, min: Math.round((s.sec / HZ / 60) * 10) / 10, pts: s.pts, fgm: s.fgm, fga: s.fga, tpm: s.tpm, tpa: s.tpa, ftm: s.ftm, fta: s.fta, orb: s.orb, drb: s.drb, ast: s.ast, stl: s.stl, blk: s.blk, tov: s.tov, pf: s.pf, pm: s.pm, started: s.started };
      });
    return { hs: this.score[0], as: this.score[1], ot: Math.max(0, this.q - 4), q: [this.qpts[0].slice(), this.qpts[1].slice()], hl: line(0), al: line(1), poss: this.trips };
  }

  /** A person on defense is steering (off the stick, the computer plays his man for him: hands-off is the computer). */
  steering(side: 0 | 1): boolean {
    return Math.hypot(this.sx[side], this.sy[side]) > 0.12;
  }

  /** Where the ball handler was `lag` steps ago. */
  was(lag: number): [number, number] | null {
    const t = this.trail;
    if (t.length < 2) return null;
    const k = Math.max(0, t.length - 2 - Math.round(lag) * 2);
    return [t[k]!, t[k + 1]!];
  }

  private move(e: Ent) {
    const has = this.ball.state === "held" && this.ball.holder === e.i;
    const mine = this.human[e.side] && this.ctrl[e.side] === e.i;
    if (e.since < 999) e.since++;
    if (e.caught < 999) e.caught++;
    if (e.cd > 0) e.cd--;
    if (e.since2 < 999) e.since2++;
    if (e.rcd > 0) e.rcd--;
    if (e.stun > 0) e.stun--;
    if (e.react > 0) e.react--;
    if (e.hands > 0) e.hands--;
    if (e.burst > 0) e.burst--;
    if (e.late > 0) e.late--;
    if (e.cut > 0) e.cut++;
    if (e.lock) e.lock--;
    if (e.load) {
      // Loading up: he goes when it puts him at the top on time.
      e.hands = 2;
      if (--e.load <= 0 && e.stun <= 0) this.takeOff(e);
    }
    const lobbed = this.ball.state === "pass" && this.ball.lob && this.ball.pick < 0 && this.ball.to === e.i;
    // Off the floor as it comes down to him, so he meets it in the air.
    if (lobbed && this.ball.pT - this.ball.pt < 9 && rimDist(e.x, e.y) <= 8.5) e.z = Math.min(1.5, e.z + 0.19);
    else if (e.act === "idle" && e.jump === 0 && e.z > 0) e.z = Math.max(0, e.z - 0.2);
    if (e.jump > 0) {
      e.jump--;
      const u = 1 - e.jump / 28;
      e.z = Math.max(0, (1 - tired(this, e) * FEEL.tired.jump) * (2.1 + (fineOf(e.pl).vrt - 70) * 0.02 + springs(this, e)) * (1 + this.bx(e.pl, "hops")) * 4 * u * (1 - u));
      if (e.jump === 0) {
        // Coming down takes a moment: a jump at nothing costs him his man.
        e.z = 0;
        e.stun = Math.max(e.stun, this.arc && e.big === 1 ? 16 : 5);
        if (this.arc) {
          e.big = 0;
          e.chase = -1;
        }
      }
    }
    if (e.act === "shoot" && e.shot) {
      const s = e.shot;
      s.t++;
      staysUp(this, e, s);
      if (s.gold && s.rel < 0 && !this.wideGold(e, s)) this.setGold(e);
      if (s.kind === "ft") {
        // At the line he stays at the line.
        e.vx = e.vy = 0;
      } else if (s.kind === "jumper") {
        // Plant and go straight up; what speed he had carries him a little (a fade or a lean).
        const sp = Math.hypot(e.vx, e.vy);
        // (Career: a fadeaway keeps drifting back.)
        const cut = s.st === "fade" ? 0.975 : Math.max(0, sp - BRAKE * 0.55 * DT) / (sp || 1);
        e.vx *= cut;
        e.vy *= cut;
      } else if (s.rel < 0) {
        // Glide to the front of the rim so the top of the jump is at the basket.
        const d = rimDist(e.x, e.y) || 1;
        // (Career: a reverse lay-up goes under the rim and finishes on the far side.)
        const far = s.st === "reverse" ? -1 : 1;
        const tx = CT.rimX + ((e.x - CT.rimX) / d) * 1.5 * far;
        const ty = s.st === "reverse" ? CT.rimY + 0.9 : CT.rimY + ((e.y - CT.rimY) / d) * 1.5;
        const left = Math.max(1, s.ideal - s.t) * DT;
        const vx = (tx - e.x) / left;
        const vy = (ty - e.y) / left;
        const sp = Math.hypot(vx, vy);
        const cap = Math.min(1, 20 / (sp || 1));
        e.vx = vx * cap;
        e.vy = vy * cap;
        if (s.st === "euro") {
          // A Euro step: one long step to the side, then back across, landing where a straight line would have.
          const sway = Math.sin((s.t / s.ideal) * Math.PI * 2) * 10 * (e.i % 2 ? 1 : -1);
          e.vx += (-(CT.rimY - e.y) / d) * sway;
          e.vy += ((CT.rimX - e.x) / d) * sway;
        }
      } else {
        e.vx *= 0.9;
        e.vy *= 0.9;
      }
      // Up from the lift to the top at `ideal`, and back down as long again.
      const up = inAir(s);
      const air = up.ideal - s.lift;
      const u = (up.t - s.lift) / air;
      const vrt = fineOf(e.pl).vrt;
      const top = s.kind === "jumper" ? 1.9 + (vrt - 70) * 0.012 : s.kind === "dunk" ? 3.7 + (this.park ? parkAir(this, e).lift : this.arc ? 0.8 : 0) + (vrt - 70) * 0.035 : 2.5 + (vrt - 70) * 0.02;
      e.z = s.kind === "ft" || u <= 0 || u >= 2 ? 0 : top * (1 - (u - 1) * (u - 1));
      // (The floor can turn while he is still coming down from it: he goes on looking at the basket he shot at.)
      e.dir = e.side === 1 && flowing(this) ? Math.atan2(CT.len - CT.rimY - e.y, CT.rimX - e.x) : Math.atan2(CT.rimY - e.y, CT.rimX - e.x);
      if (s.show && s.t >= s.lift - 2) return this.showed(e);
      // (`plays`: a dunk meets whoever is in its way on the way up, not as the ball goes through.)
      if (this.arc && s.kind === "dunk" && s.rel < 0 && !s.met && s.t >= s.ideal - PLAYS2.contact && playing2(this) && this.meets(e)) return;
      if (s.rel < 0 && (s.auto ? s.t >= s.ideal : s.plan !== undefined && s.t >= s.plan)) this.release(e);
      // (Arcade: a dunk goes down at the top, held or not. Holding on used to carry him past everybody who had jumped with him.)
      if (this.arc && s.rel < 0 && s.kind === "dunk" && s.t >= s.ideal) this.release(e);
      // (Arcade, two phones: his release may still be on its way.)
      // (Plain rules, two phones: the far person's release is waited for as long as his line needs, and never past his landing.)
      if (s.rel < 0 && s.t >= s.ideal + (this.arc ? HOLD_MAX + (!s.auto ? this.arc.lag[e.team] : 0) : this.farHold(e))) this.release(e);
      if (s.rel >= 0 && (u >= 2 || (s.kind === "ft" && s.t >= s.rel + 26))) {
        e.act = "idle";
        e.shot = null;
        e.z = 0;
      }
    } else {
      const legs = (this.game ? 0.9 + 0.1 * (this.energy[e.team][e.ri] ?? 1) : 1) * (1 - tired(this, e) * FEEL.tired.speed);
      // (Park: they run to the check, everybody alike.)
      const top0 = (this.park?.check && goldRules(this) ? 1.35 : 1) * topOf(e.pl, has) * (has ? handles(this, e) * bursts(this, e) : 1) * legs * (e.side === 1 && this.mode === "half" ? (hurrying(this, e) || openBall(this) ? 1 : mine && this.steering(1) ? DEF_SPEED_MINE : DEF_SPEED) * scale(e.pl.a.pdf, 0.004, 0.9, 1.09) : 1) * (e.stun > 0 ? 0.18 : 1) * (e.burst > 0 && has ? scale(e.pl.a.hnd, 0.003, 1.04, 1.17) : 1) * (e.hands > 0 ? 0.82 : 1) * (e.hot || lobbed || e.cut > 0 ? 1.06 : 1) * (this.arc ? (e.side === 0 && (this.breaking() || (flowing(this) && this.ball.y > CT.half)) ? ARC.fly : ARC.speed) * (e.side === 1 && !mine ? ARC.slide : 1) * (onFire(this, e.team) ? ARC.fireSpeed : 1) : 1) * ((e.lock && has) || this.post?.e === e.i ? 0.25 : 1) * (has && deadBall(this, e) ? 0 : 1) * (has ? driveLeft(this, e) : 1);
      const top = this.career ? top0 * (1 + (has ? this.sig(e.pl, "sig.downhill") * DOWNHILL_SPEED + (taking(this, e) === "fin" ? FULL.fin.speed : 0) : this.bx(e.pl, "sprinter")) + (e.side === 1 && this.handler()?.man === e.i ? this.bx(e.pl, "clamps") : 0) + (e.side === 1 && taking(this, e) === "def" ? FULL.def.speed : 0)) : top0;
      let thumb = false;
      let tx: number;
      let ty: number;
      const go = e.dash;
      if (go) {
        // Throwing himself at a spot: he is there when the count runs out.
        tx = clamp((go[0] - e.x) / (go[2] * DT), -26, 26);
        ty = clamp((go[1] - e.y) / (go[2] * DT), -26, 26);
        e.vx = tx;
        e.vy = ty;
        if (--go[2] <= 0) e.dash = null;
      } else if (e.down) {
        layThere(e);
        tx = e.vx;
        ty = e.vy;
      } else if (e.mv > 0) {
        e.mv--;
        tx = e.mvx;
        ty = e.mvy;
      } else if (e.jump > 0 && !(has && e.side === 0 && flowing(this))) {
        tx = e.vx * 0.5;
        ty = e.vy * 0.5;
        // Going up at a shooter, he goes AT him: the jump closes the last couple of feet.
        const sh = e.side === 1 ? this.ents.find((o) => o.side === 0 && o.shot && o.shot.rel < 0) : undefined;
        const gap = sh ? Math.hypot(sh.x - e.x, sh.y - e.y) : 99;
        if (sh && gap > 2.5 && gap < (e.big ? ARC.leap + 1 : 8)) {
          const v = Math.min(e.big ? 19 : 9, (gap - 2.3) * 6);
          tx = ((sh.x - e.x) / gap) * v;
          ty = ((sh.y - e.y) / gap) * v;
        }
        if (sh?.shot && e.chase === sh.i) [tx, ty] = leapAt(sh, e);
      } else if (lobbed) {
        // Going to get it: nobody steers, he runs at the rim.
        const d = rimDist(e.x, e.y) || 1;
        const v = d > 3.4 ? top : 0;
        tx = ((CT.rimX - e.x) / d) * v;
        ty = ((CT.rimY - e.y) / d) * v;
      } else if (this.phase === "ft") {
        tx = 0;
        ty = 0;
      } else if (mine && !(this.career && !has && e.side === 0 && (this.myScreen || this.bigAfter || (!bigOn(this) && this.n - this.asked.pick < 150)) && !this.steering(0)) && ((e.side === 0 && !this.loose() && !this.arc?.out) || this.steering(e.side))) {
        // (Career: on his way to set a screen he is run there until the stick says otherwise.)
        tx = this.sx[e.side] * top;
        ty = this.sy[e.side] * top;
        thumb = true;
        // (Posting, pulling away is for the fade: it doesn't walk him back out.)
        if (this.post?.e === e.i && tx * (e.x - CT.rimX) + ty * (e.y - CT.rimY) > 0) tx = ty = 0;
        const h = this.handler();
        // Arcade: reading the arrow, he sets his feet a step that way and waits for him there. (He can't run past the play.)
        const tell = this.arc?.tell;
        if (tell?.k === "move" && e.side === 1 && h && tell.e === h.i && h.man === e.i && tx * tell.dx + ty * tell.dy > 0.35 * Math.hypot(tx, ty)) {
          const ahead = (e.x - h.x) * tell.dx + (e.y - h.y) * tell.dy;
          if (ahead > 1.5 || Math.hypot(e.x - h.x, e.y - h.y) > 4.4) {
            tx *= 0.12;
            ty *= 0.12;
          }
        }
        if (e.side === 1 && h && h.man === e.i && Math.hypot(h.x - e.x, h.y - e.y) < 9) {
          // Guarding the ball by hand: his feet help, but only the way the thumb is already going. (It used to pull him
          // to the computer's spot whatever the thumb said, which felt like somebody else had the stick.)
          const px = e.tx - e.x;
          const py = e.ty - e.y;
          const pd = Math.hypot(px, py);
          const td = Math.hypot(tx, ty) || 1;
          const agree = pd > 0.3 ? (px * tx + py * ty) / (pd * td) : 0;
          const along = this.arc ? slides(this, e, tx, ty, top) : null;
          if (along) [tx, ty] = along;
          // (`read`: he plays the man with his head, so his feet find the spot for him as long as his thumb is roughly right. Never against it.)
          else if (reading(this)) {
            if (agree > READ.agree) {
              const k = READ.help * Math.min(1, agree + 0.35);
              const v = Math.min(top, pd * 5.5) / pd;
              tx += (px * v - tx) * k;
              ty += (py * v - ty) * k;
            }
          } else if (agree > 0.35) {
            const pull = Math.min(top * 0.3, pd * 3) * agree;
            tx += (px / pd) * pull;
            ty += (py / pd) * pull;
            const sp2 = Math.hypot(tx, ty);
            if (sp2 > top) {
              tx *= top / sp2;
              ty *= top / sp2;
            }
          }
        }
      } else if (this.mode === "half" && this.phase !== "dead") {
        // The computer runs him to his spot, easing in so he doesn't jitter on it.
        const dx = e.tx - e.x;
        const dy = e.ty - e.y;
        const d = Math.hypot(dx, dy);
        const v = d < 0.25 ? 0 : Math.min(top, d * 5.5);
        tx = d ? (dx / d) * v : 0;
        ty = d ? (dy / d) * v : 0;
      } else {
        tx = 0;
        ty = 0;
      }
      const dx = tx - e.vx;
      const dy = ty - e.vy;
      const need = Math.hypot(dx, dy);
      // Stopping and cutting back are quicker than building speed.
      const cut = tx * e.vx + ty * e.vy < 0;
      // (Park's B: his own man is as quick to the side as he is turning back.)
      const side = thumb && this.park && this.arc?.rules.ahead && !cut && e.mv <= 0 ? turnShare(e.vx, e.vy, tx, ty) : 0;
      const rate = comesOutOf(this, e, has) * (side > 0 ? THUMB * (ACCEL + (BRAKE * ARC.round - ACCEL) * side) : e.mv > 0 ? ACCEL * 2.4 : (tx === 0 && ty === 0) || cut ? BRAKE * (thumb ? THUMB : 1) : ACCEL * (thumb ? THUMB : 1)) * (cut && thumb && this.park ? ARC.round : 1) * (0.85 + (fineOf(e.pl).acc - 70) * 0.006) * starts(this, e) * DT;
      if (need <= rate) {
        e.vx = tx;
        e.vy = ty;
      } else {
        e.vx += (dx / need) * rate;
        e.vy += (dy / need) * rate;
      }
      const sp = Math.hypot(e.vx, e.vy);
      // Defenders face the ball; a man with the ball squares to the rim when he slows.
      const h = this.handler();
      const want =
        e.side === 1 && this.mode === "half" && h
          ? Math.atan2(h.y - e.y, h.x - e.x)
          : sp > 1.2
            ? Math.atan2(e.vy, e.vx)
            : has
              ? Math.atan2(CT.rimY - e.y, CT.rimX - e.x)
              : this.mode === "half" && h && h !== e
                ? Math.atan2(h.y - e.y, h.x - e.x)
                : e.dir;
      let turn = want - e.dir;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      const face = thumb && this.park ? (this.arc?.rules.ahead ? AHEAD.face : ARC.face) : 0.22;
      if (!e.down) e.dir += clamp(turn, -face, face);
    }
    if (this.arc && playing2(this)) e.still = Math.hypot(e.vx, e.vy) < 2.5 && !e.down && e.jump <= 0 ? (e.still ?? 0) + 1 : 0;
    // (Park: a person with the ball can walk over the line, and then it is dead.)
    const over = overLine(this, e);
    e.x = clamp(e.x + e.vx * DT, 1 - over, CT.w - 1 + over);
    e.y = clamp(e.y + e.vy * DT, 1 - over, this.game ? (this.arc?.out?.taken && this.arc.out.by === e.i ? CT.len + 2.5 : CT.len - 1) : CT.half - 0.5);
    // Nobody runs through the stanchion or stands inside the backboard.
    if (e.y < CT.boardY + 0.6 && Math.abs(e.x - CT.rimX) < CT.boardHalf + 0.5 && e.z < 1) e.y = CT.boardY + 0.6;
  }

  /** Bodies take up room. A set defender stops a dribbler; a set screener stops a defender. */
  private bodies() {
    const es = this.ents;
    for (let i = 0; i < es.length; i++) {
      for (let j = i + 1; j < es.length; j++) {
        const a = es[i]!;
        const b = es[j]!;
        if (a.down || b.down) {
          // A man on the floor takes up room: the others go round him, all but the one with the ball, whose lane is open.
          const up = a.down ? b : a;
          const him = a.down ? a : b;
          if (up.down) continue;
          const [gx, gy] = [up.x - him.x, up.y - him.y];
          const r = Math.hypot(gx, gy);
          if (up.shot || this.ball.holder === up.i || (this.ball.state === "pass" && this.ball.to === up.i)) {
            // (He guards nobody from there: it is he who slides out from under, never the man with the ball.)
            if (r < PLAYS2.under) {
              const [ox, oy] = r > 0.05 ? [-gx / r, -gy / r] : [Math.sign(CT.rimX - him.x) || 1, 0];
              const off = Math.min(PLAYS2.under - r, 0.22);
              him.x += ox * off;
              him.y += oy * off;
            }
            continue;
          }
          if (r >= PLAYS2.room || r < 0.001) continue;
          const out = Math.min(PLAYS2.room - r, 0.3);
          up.x += (gx / r) * out;
          up.y += (gy / r) * out;
          continue;
        }
        // (Park: walking back to their places for a check, nobody is in anybody's way.)
        if (this.park?.check && this.park.check.given < 0) continue;
        // (`flow`: nobody is in the way of the man going for the ball in the net.)
        const out = this.arc?.out;
        if (out && !out.taken && (out.by === a.i || out.by === b.i)) continue;
        // In the air bodies still can't share a spot (three men inside each other at the rim), but they give a
        // little more and nobody loses his speed for it.
        const air = a.z > 1.2 || b.z > 1.2;
        if (air && Math.abs(a.z - b.z) > 3.2) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const mates = a.side === b.side;
        const room = (mates ? BODY * 0.7 : BODY) * (air ? 0.55 : 1);
        // Brushing a teammate costs a little speed; running into the other team stops you.
        const lose = air ? 0 : mates ? 0.3 : 0.85;
        if (d >= room || d < 0.001) continue;
        // Who gives way: the one moving gives more; a shooter going up to the rim gives nothing.
        const sa = Math.hypot(a.vx, a.vy) + (a.stun > 0 ? -3 : 0) + (a.act === "shoot" ? -6 : 0);
        const sb = Math.hypot(b.vx, b.vy) + (b.stun > 0 ? -3 : 0) + (b.act === "shoot" ? -6 : 0);
        // In the air the man shooting is never the one moved.
        // In a Career game strength counts: the stronger man holds his ground.
        const str = this.career ? (fineOf(b.pl).str + this.bx(b.pl, "immovable") - fineOf(a.pl).str - this.bx(a.pl, "immovable")) * 0.006 + (b.stance === "wall" ? BIG.hold : 0) - (a.stance === "wall" ? BIG.hold : 0) : 0;
        // Brick Wall: a defender who runs into his set screen is stopped for a moment.
        if (this.career && !mates && !air) {
          for (const [scr, def] of [[a, b], [b, a]] as const) {
            const v = scr.side === 0 && def.side === 1 && Math.hypot(scr.vx, scr.vy) < 1.5 && Math.hypot(def.vx, def.vy) > 3 && def.stun <= 0 ? this.bx(scr.pl, "brick") : 0;
            if (v && this.ball.holder !== scr.i) {
              def.stun = Math.max(def.stun, Math.round(v));
              this.fire(scr, "brick");
            }
          }
        }
        const left = givesWay(this, a, b);
        if (left) {
          aside(left === a ? b : a, left, room);
          continue;
        }
        const wa = air && a.act === "shoot" ? 0 : air && b.act === "shoot" ? 1 : clamp(0.5 + (sa - sb) * 0.07 + (mates ? 0 : str + yields(this, a, b)), 0.12, 0.88);
        const stopA = mates || this.ball.holder !== a.i ? 1 : stopped(this, a, b);
        const stopB = mates || this.ball.holder !== b.i ? 1 : stopped(this, b, a);
        // (`flow`: somebody getting up under another is eased apart, not thrown.)
        const push = flowing(this) ? Math.min(room - d, 0.3) : room - d;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push * wa;
        a.y -= uy * push * wa;
        b.x += ux * push * (1 - wa);
        b.y += uy * push * (1 - wa);
        // Take the speed out of whoever ran into the other.
        const va = a.vx * ux + a.vy * uy;
        if (va > 0 && a.act !== "shoot") {
          a.vx -= ux * va * lose * stopA;
          a.vy -= uy * va * lose * stopA;
        }
        const vb = b.vx * ux + b.vy * uy;
        if (vb < 0 && b.act !== "shoot") {
          b.vx -= ux * vb * lose * stopB;
          b.vy -= uy * vb * lose * stopB;
        }
      }
    }
    for (const e of es) {
      e.x = clamp(e.x, 1 - overLine(this, e), CT.w - 1 + overLine(this, e));
      e.y = clamp(e.y, 1, this.game ? (this.arc?.out?.taken && this.arc.out.by === e.i ? CT.len + 2.5 : CT.len - 1) : CT.half - 0.5);
    }
  }

  private moveBall() {
    const b = this.ball;
    if (b.state === "held") {
      const h = this.ents[b.holder]!;
      b.x = h.x;
      b.y = h.y;
      b.z = 3.2 + h.z;
      return;
    }
    if (b.state === "shot" && b.fl) {
      const f = b.fl;
      f.t++;
      const u = Math.min(1, f.t / f.T);
      b.x = f.x0 + (f.x1 - f.x0) * u;
      b.y = f.y0 + (f.y1 - f.y0) * u;
      b.z = f.z0 + (f.z1 - f.z0) * u + f.peak * 4 * u * (1 - u);
      if (f.t >= f.T) this.land(f);
      return;
    }
    if (b.state === "pass") {
      const to = this.ents[b.to]!;
      b.pt++;
      const u = Math.min(1, b.pt / b.pT);
      b.x = b.px + (to.x - b.px) * u;
      b.y = b.py + (to.y - b.py) * u;
      if (this.arc?.stunt?.glass && b.lob) [b.x, b.y, b.z] = glassAt(this, to);
      else b.z = b.pz + (4.2 - b.pz) * u + (b.lob ? 5.5 : 0.9) * 4 * u * (1 - u) + (b.lob ? 5.4 * u : 0);
      if (b.pick >= 0 && u >= b.pickAt) {
        const thief = this.ents[b.pick]!;
        const passer = this.ents[to.from] ?? to;
        b.pick = -1;
        this.turnover("steal", passer, thief, "pass");
        return;
      }
      if (b.pt >= b.pT && b.lob && stunting(this) && this.lobbed(to)) return;
      if (b.pt >= b.pT) {
        b.state = "held";
        b.holder = to.i;
        to.caught = 0;
        this.events.push({ k: "catch", n: this.n, e: to.i });
        // Up there already: he throws it down. Short of the rim (somebody cut him off) it is just a catch.
        if (b.lob && this.mode === "half" && rimDist(to.x, to.y) <= 8.5) this.gather(to, true, true);
        // (Everybody Eats: he was the free man. takeovers/playmaking.ts)
        else if (atOnce(this, to)) this.gather(to, true);
        b.lob = false;
      }
      return;
    }
    // Through the net, or loose on the floor: gravity and a bounce that dies.
    b.dead++;
    b.vz -= G * DT;
    b.x += b.vx * DT;
    b.y += b.vy * DT;
    b.z += b.vz * DT;
    if (b.z < CT.ballR) {
      b.z = CT.ballR;
      if (b.vz < -3) this.events.push({ k: "bounce", n: this.n, v: -b.vz });
      b.vz = b.vz < -3 ? -b.vz * 0.62 : 0;
      b.vx *= 0.82;
      b.vy *= 0.82;
    }
    // (Park: nothing to play off out there. rules.ts has it dead as it comes down.)
    if (goldRules(this) && b.state === "loose") return;
    if (b.x < 0.5 || b.x > CT.w - 0.5) b.vx = -b.vx * 0.5;
    if (b.y < 0.5) b.vy = Math.abs(b.vy) * 0.5;
    b.x = clamp(b.x, 0.5, CT.w - 0.5);
    b.y = clamp(b.y, 0.5, CT.len - 0.5);
    if (this.opts.feed && this.mode === "shoot" && b.dead >= (b.state === "net" ? 34 : 62) && b.fl) this.feed(b.fl.shooter);
  }

  /** `stunts`: a lob gets to him. True = that was all there was to it (it went off his hands, or somebody else's). */
  private lobbed(to: Ent): boolean {
    const b = this.ball;
    const near = rimDist(to.x, to.y) <= 8.5;
    const glass = !!this.arc!.stunt?.glass;
    const how = near ? caughtHow(this, to) : glass ? "blown" : "lay";
    const by = how === "tipped" ? this.arc!.tipBy : -1;
    this.events.push({ k: "lob", n: this.n, e: to.i, how, ...(by >= 0 ? { by } : {}) });
    this.arc!.stunt = null;
    if (how === "slam") {
      this.offGlass = glass;
      return false;
    }
    b.lob = false;
    if (how === "lay") {
      b.state = "held";
      b.holder = to.i;
      to.caught = 0;
      this.events.push({ k: "catch", n: this.n, e: to.i });
      if (near) this.gather(to, true);
      return true;
    }
    // Off his hands, or somebody else's: anybody's ball.
    const w = this.rng.next() * Math.PI * 2;
    Object.assign(b, { state: "loose", holder: -1, vx: Math.cos(w) * 6, vy: Math.abs(Math.sin(w)) * 7, vz: 3, dead: 0, fl: null });
    to.stun = Math.max(to.stun, 8);
    this.blockBy = -1;
    this.reb = true;
    this.lastMiss = { e: to.i, three: false };
    if (by >= 0) this.credit(this.ents[by]!, 2);
    return true;
  }
  /** The dunk in the air came off the glass. */
  private offGlass = false;

  private land(f: Flight) {
    const b = this.ball;
    const e = this.ents[f.shooter]!;
    b.dead = 0;
    const foul = this.fouled;
    this.fouled = null;
    if (f.kind === "ft") return this.landFt(f, e);
    if (f.make) {
      const pts = this.park ? parkPts(this, f.three) : f.three ? 3 : 2;
      e.st.fgm++;
      if (f.three) e.st.tpm++;
      this.addPts(e, pts);
      this.dropNet();
      // The pass that set it up.
      const passer = e.caught < 115 ? this.ents[e.from] : undefined;
      if (passer && passer.side === e.side) passer.st.ast++;
      this.credit(e, 3);
      if (this.career && e.team === this.career.team && e.pl.id === this.career.id) this.handPts += pts;
      this.charge(e, f.kind === "dunk" ? "dunk" : f.kind === "layup" ? "rim" : f.three ? "three" : "make");
      if (passer && passer.side === e.side) {
        this.credit(passer, 4);
        this.charge(passer, "assist");
      }
      // Somebody was in the way of that dunk.
      const over = f.kind === "dunk" ? this.ents.find((d) => d.side !== e.side && rimDist(d.x, d.y) < 6 && d.jump > 0 && Math.hypot(d.x - e.x, d.y - e.y) < 3.2)?.i : undefined;
      const laid = f.kind === "dunk" ? e.shot?.over : undefined;
      wentIn(this, e, f.kind);
      this.events.push({ k: "make", n: this.n, e: e.i, pts, swish: f.swish, kind: f.kind, grade: this.lastGrade, ...(f.kind === "dunk" && this.oop ? { oop: true, ...(this.offGlass ? { glass: true } : {}) } : {}), ...((laid ?? over) !== undefined ? { over: (laid ?? over)! } : {}), ...(this.arc ? callOf(this, e, f) : {}) });
      this.heat(e, true);
      if (this.arc) {
        heatUp(this, e, f.kind === "dunk" ? (this.oop ? "oop" : (laid ?? over) !== undefined ? "poster" : "dunk") : f.three ? "three" : "two");
      }
      // And one.
      if (foul && this.mode === "half") return this.whistle(e, this.ents[foul[1]]!, 1, this.fouledWhy);
      this.endTrip({ k: "make", pts, e: e.i, by: passer ? passer.i : -1, three: f.three });
      return;
    }
    b.state = "loose";
    b.vx = f.bx;
    b.vy = f.by;
    b.vz = f.air ? -6 : f.bz;
    if (!foul) this.heat(e, false);
    if (this.pinned && this.blockBy >= 0) {
      this.pinned = false;
      const by = this.ents[this.blockBy]!;
      this.lastMiss = { e: e.i, three: f.three };
      return this.board(by);
    }
    if (this.blockBy >= 0) {
      if (!stunting(this) || !this.events.some((x) => x.k === "block" && x.by === this.blockBy && this.n - x.n < 60)) this.events.push({ k: "block", n: this.n, e: e.i, by: this.blockBy });
    }
    else {
      this.events.push({ k: "miss", n: this.n, e: e.i, air: f.air, kind: f.kind });
      if (!foul && this.stopBy >= 0) this.charge(this.ents[this.stopBy], "stop");
    }
    if (this.mode !== "half") return;
    if (foul) return this.whistle(e, this.ents[foul[1]]!, foul[2], this.fouledWhy);
    // Up for grabs.
    this.reb = true;
    this.lastMiss = { e: e.i, three: f.three };
  }
  private lastMiss = { e: -1, three: false };

  private addPts(e: Ent, pts: number) {
    e.st.pts += pts;
    this.tripPts += pts;
    if (!this.game) return;
    this.score[e.team] += pts;
    const qp = this.qpts[e.team];
    qp[this.q - 1] = (qp[this.q - 1] ?? 0) + pts;
    for (const o of this.ents) o.st.pm += o.team === e.team ? pts : -pts;
  }

  private dropNet() {
    const b = this.ball;
    b.state = "net";
    b.x = CT.rimX;
    b.y = CT.rimY;
    b.z = CT.rimH - 0.3;
    b.vx = 0;
    b.vy = 0.6;
    b.vz = -9;
  }

  /** A foul on `by` against `on`: `shots` free throws (0 = on the floor: free throws only in the bonus). */
  whistle(on: Ent, by: Ent, shots: number, why: FoulWhy = "hit", /** On purpose: it stops the clock, bump or not. */ meant = false) {
    if (this.phase === "dead") return;
    by.st.pf++;
    this.fouls[by.side]++;
    const bonus = this.fouls[by.side] >= 5;
    const n = shots || (bonus && !flowing(this) && !this.park ? 2 : 0);
    // (With the arcade option off the event is as it always was: same.test.ts.)
    this.events.push({ k: "foul", n: this.n, on: on.i, by: by.i, shots: n, ...(this.arc ? { why } : {}) });
    if (!n && this.stops && (by.st.pf >= (this.career?.foulOut ?? 6) || this.stops.looking(this))) return stopFor(this, "foul", this.offTeam);
    if (!n && flowing(this) && !meant) {
      // A bump on the floor: play on. He is behind the play, and they have a little more time.
      by.stun = Math.max(by.stun, 26);
      this.clock = Math.max(this.clock, this.shotClock(true));
      return;
    }
    this.reb = false;
    if (!n) {
      // Side out: a breath for the whistle, then they set up again.
      this.phase = "dead";
      this.deadT = 55;
      this.sideOut = true;
      for (const e of this.ents) {
        e.act = "idle";
        e.shot = null;
        e.mv = 0;
      }
      return;
    }
    this.sideOut = false;
    if (this.arc) {
      // The ball is still on its way through or off the rim, and everybody sees who did it. Then they walk to the line.
      this.phase = "dead";
      this.deadT = 0;
      this.lining = { on: on.i, by: by.i, n };
      return;
    }
    this.toLine(on, by, n);
  }
  /** Career: play starts again after a stop, with whoever is in now. */
  private startAgain(s: Stops) {
    const { ball, why } = s.now!;
    s.now = null;
    s.open = true;
    if (ball === this.offTeam) {
      this.subs();
      this.lineUp();
      this.phase = "live";
      // A called foul gives them at least 14. After a timeout, or a ball out of bounds, the shot clock stands where it stood (and a
      // computer still gets a moment to do something with what is left).
      if (why === "foul") this.clock = Math.max(this.clock, this.shotClock(true));
      else if (this.arc) this.arc.pace = Math.max(this.arc.pace, Math.min(8 * HZ, this.clock / this.clockRate()));
      this.events.push({ k: "trip", n: this.n });
    } else {
      this.flip(false);
      this.inbound();
    }
    s.open = false;
  }
  /** Arcade: free throws have been called and nobody has been moved yet. */
  lining: { on: number; by: number; n: number } | null = null;

  /** To the line, everybody in his place. */
  private toLine(on: Ent, by: Ent, n: number) {
    this.phase = "ft";
    // (`flow`: one free throw, for all of them.)
    this.ft = flowing(this) ? { e: on.i, left: 1, wait: FLOW.line, worth: n } : { e: on.i, left: n, wait: this.arc ? ARC.line : 70 };
    if (this.stops) this.stops.open = on !== this.me();
    if (flowing(this) || this.stops) this.subs((e) => e !== on);
    if (this.stops) this.stops.open = false;
    // To the line; everyone else along the lane and behind the arc.
    const o = this.side(on.side);
    const d = this.side(by.side);
    const lane: [number, number][] = [[CT.rimX - 9, 9], [CT.rimX + 9, 13], [CT.rimX - 11, 27], [CT.rimX + 11, 27]];
    const dl: [number, number][] = [[CT.rimX - 9, 6.5], [CT.rimX + 9, 6.5], [CT.rimX + 9, 9.5], [CT.rimX - 9, 13], [CT.rimX, 26]];
    let k = 0;
    for (const p of o) {
      [p.x, p.y] = p === on ? [CT.rimX, CT.ftY + 0.6] : lane[k++ % 4]!;
      this.settle(p);
    }
    // Their bigs take the inside spots.
    [...d].sort((a, c) => c.pl.ht - a.pl.ht).forEach((p, j) => {
      [p.x, p.y] = dl[j] ?? dl[4]!;
      this.settle(p);
    });
    const b = this.ball;
    b.state = "held";
    b.holder = on.i;
    b.fl = null;
    this.ctrl[on.side] = on.i;
  }

  private landFt(f: Flight, e: Ent) {
    const ft = this.ft;
    if (!ft) return;
    ft.left--;
    const worth = ft.worth ?? 1;
    if (f.make) {
      e.st.ftm += worth;
      this.addPts(e, worth);
      this.dropNet();
    } else {
      const b = this.ball;
      b.state = "loose";
      b.vx = f.bx * 0.6;
      b.vy = f.by * 0.6;
      b.vz = f.bz;
    }
    this.events.push({ k: "ft", n: this.n, e: e.i, made: f.make, left: ft.left, ...(ft.worth ? { pts: worth } : {}) });
    if (ft.left > 0) {
      ft.wait = this.arc ? ARC.line : 75;
      return;
    }
    this.ft = null;
    if (f.make) {
      this.phase = "live";
      this.endTrip({ k: "ft", pts: 0, e: e.i, by: -1, three: false });
    } else {
      // The last one missed: live ball.
      this.phase = "live";
      this.reb = true;
      this.lastMiss = { e: e.i, three: false };
    }
  }

  /**
   * The fight for a miss. The ball belongs to the first player who can reach it: being close, being tall and
   * being in the air at the right moment all raise how high he can take it. Ties go to the better rebounder, and
   * the defense starts inside.
   */
  private rebound() {
    const b = this.ball;
    if (b.state !== "loose") return;
    let best: Ent | null = null;
    let top = -1e9;
    let there = false;
    let ready = false;
    for (const e of this.ents) {
      if (e.stun > 0 || e.act === "shoot" || heldOff(this, e)) continue;
      const d = Math.hypot(e.x - b.x, e.y - b.y);
      const reachy = flowing(this) ? 2.7 + clamp((b.dead - 45) * 0.12, 0, 4) : 2.7;
      // (Arcade: only somebody it could really get to. It used to go to the best of them within seven feet.)
      const all = taking(this, e) === "reb";
      const more = boardMore(this, e);
      if (d > (this.arc ? (all ? FULL.reb.reach : Math.max(3.5, reachy)) : 7) * (1 - glutted(this, e)) + more) continue;
      const rate = e.side === 0 ? e.pl.a.orb : e.pl.a.drb;
      const reach = (e.pl.ht / 12) * 1.3 + hangs(this, e.z) + (rate - 70) * 0.012;
      // The fight starts when the first hand can get there; everyone around the ball is in it.
      // (`flow`: a ball that has got away from everybody is picked up from further off the longer it lies there.)
      if (d <= reachy + more && b.z <= reach) ready = true;
      const big = bigOn(this);
      const sc = rate * (big ? BIG.rate : 0.45) + (e.box ?? 0) + atHome(this, e) - glutted(this, e) * (this.steering(e.side) ? BIG.glutBoxed : BIG.glutCost) + boards(this, e) + (e.side === 1 ? (big ? BIG.inside : this.arc ? ARC.inside : 14) : 0) + (e.z > 0.5 ? inTheAir(this, e.big === 2 ? 34 : 12) : 0) + (reach - b.z) * 1 - d * 2 + this.rng.next() * (big ? BIG.dice : 60) + (this.career ? (all ? FULL.reb.pull : 0) + this.bx(e.pl, "rebchaser") + this.bx(e.pl, e.side === 1 ? "boxout" : "worm") + this.sig(e.pl, "sig.glass") : 0);
      // (Arcade: it goes to somebody who has a hand there, or as good as. One who has only just arrived under it wins it from nobody.)
      const close = this.arc ? ARC.grab[e.side]! + nose(this, e, rate) : 0;
      const at = !this.arc || (d <= reachy + close + more && b.z <= reach + close);
      if ((at && !there) || (at === there && sc > top)) {
        top = sc;
        best = e;
        there = at;
      }
    }
    if (!ready) best = null;
    // (One on one, a ball that has rolled away: whoever is nearest to it as the first hand gets there. No dice, and nobody's side counts.)
    else if (openBall(this)) best = this.ents.filter((e) => e.stun <= 0 && e.act !== "shoot").reduce((x, y) => (Math.hypot(y.x - b.x, y.y - b.y) < Math.hypot(x.x - b.x, x.y - b.y) ? y : x));
    // Nobody got a hand on it: it goes to the defense.
    if (!best && b.dead > (flowing(this) ? 95 : 190)) best = this.side(1).reduce((a, c) => (Math.hypot(c.x - b.x, c.y - b.y) < Math.hypot(a.x - b.x, a.y - b.y) ? c : a));
    if (!best || goesOut(this, best)) return;
    this.board(best);
  }
  /** The ball off a miss is his. */
  board(best: Ent) {
    const b = this.ball;
    this.reb = false;
    b.state = "held";
    b.holder = best.i;
    b.fl = null;
    const off = best.side === 0;
    if (this.arc) heatUp(this, best, off ? "board" : "stop");
    if (off) best.st.orb++;
    else best.st.drb++;
    if (this.career) {
      if (off) this.lastOrb = { e: best.i, n: this.n };
      this.charge(best, off ? "oreb" : "reb");
      for (const id of ["rebchaser", off ? "worm" : "boxout"] as const) if (this.bx(best.pl, id)) this.fire(best, id);
    }
    this.events.push({ k: "reb", n: this.n, e: best.i, off });
    if (off) {
      // Second chance: 14 on the clock and play on.
      this.clock = this.shotClock(true);
      this.ctrl[0] = best.i;
      this.follow(best);
      best.caught = 999;
      this.play = "motion";
      this.playT = 60;
      for (const e of this.ents) e.slot = -1;
    } else this.endTrip({ k: this.blockBy >= 0 ? "block" : "miss", pts: 0, e: this.lastMiss.e, by: this.blockBy, three: this.lastMiss.three });
    if (boardUp(this, best)) this.breakUntil = this.n + REB.run;
  }

  /** Shootaround: the ball is thrown back out to the shooter. */
  private feed(to: number) {
    const b = this.ball;
    b.state = "pass";
    b.to = to;
    b.pt = 0;
    b.px = b.x;
    b.py = b.y;
    b.pz = Math.max(b.z, 2.5);
    b.pick = -1;
    const t = this.ents[to]!;
    b.pT = Math.round(clamp(Math.hypot(t.x - b.x, t.y - b.y) * 1.5, 14, 40));
    b.fl = null;
    this.events.push({ k: "feed", n: this.n, e: to });
  }

  /** Play the same inputs again from the start. The result is identical, step for step. */
  static replay(opts: SimOptions, inputs: readonly Input[], steps: number): HoopSim {
    const sim = new HoopSim(opts);
    let k = 0;
    for (let n = 0; n < steps; n++) {
      while (k < inputs.length && inputs[k]![0] === n) sim.apply(inputs[k++]!);
      sim.step();
    }
    return sim;
  }

  /** A short fingerprint of where everything is, for checking two runs match. */
  print(): string {
    const r = (v: number) => Math.round(v * 1000);
    return [this.n, this.pts[0], this.trips, this.score[0], this.score[1], this.q, ...this.ents.flatMap((e) => [r(e.x), r(e.y), r(e.z), e.st.fgm, e.st.fga]), r(this.ball.x), r(this.ball.y), r(this.ball.z), this.ball.state].join(",");
  }
}
