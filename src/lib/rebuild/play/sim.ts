/**
 * Jump In — one down of football, simulated 60 times a second. Pure: no
 * drawing, no browser. The screen feeds it the user's inputs (snap, move the
 * quarterback, throw, steer) and draws what it reports.
 *
 * Phase A: pass plays. Ratings set the limits — arm power is ball speed and
 * range, accuracy is how far the ball lands from where it was aimed, the line
 * against the rush is pocket time, route running against coverage is
 * separation, awareness is how early and how truthfully the quarterback sees
 * who's open.
 */
import { type Shadow, shadowOf } from "./shadow";
import { called } from "../called";
import type { Rng } from "../../games/rng";
import type { Lineup } from "../depth";
import type { Front } from "./fronts";
import type { Men } from "./men";
import type { AttrKey, Player } from "../types";
import { HOT_ROUTES, ALIGN, ALL_LOOKS, callFor, FIELD_W, formOf, groupOf, playById, LOOKS, MID, motionTo, MOTIONS, OL_X, readCall, routesOf, spotsOf, ZONES, type Call, type DefLook, type Motion, type Play, type Route, type Slot } from "./design";
import { keyOn, runThreat } from "./ai";
import { catchLook, SECURE, toesIn } from "./catch-look";
import { ARC, BALL_MORE, BEATS, EARN, FIRE, GRACE_MAX, HIT_MAX, heatAfter, SHAPE, type ArcadeStart, type How, type Move } from "./arcade";
import { koOf, koWord, trucked, type KoMan } from "./ko";
import { DuelField, type FieldOptions } from "./duel-field";
import { atBreak, atGuard, atLine, byMore, DUEL, EDGE, GUARD, holdsFor, lineMore, opensTo, stands, theBall, TIGHT, theCatch, type Flick, type Hands, type Lean, type Play as BallPlay, type Stance, type Way } from "./duel";
import type { Air } from "./air";
import { atHole, hides, HOLE, holeMore, type HoleSays, type Show } from "./hole";
import { goalYards } from "./goal";
import { RULES, type Ctx, type Take, type TakeRule } from "./takes";
import { BAT, CARRY, CHASE, CLEAN, COVER, craft, CROWD, FEET, HANDS, HOLD, KEYED, PASS, RESPECT, ROUTE, RUSH, SHADOWED, shy, STACKED, STAR, star, SOLID, SURGE, TACKLE } from "./rated";
import { CHASER } from "./weather";
import { DEEP, LAST, LANE_ENDS, laneAfter, LaneFinder, laneHold, type Lane } from "./sight";
import { abilityOf, type Ability } from "./stars";

export const DT = 1 / 60;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Inputs are rounded to two decimals so what's recorded is exactly what was applied. */
const q2 = (v: number) => Math.round(v * 100) / 100;
/** The offense was scoring too easily against a defense a person can't fully control; this pulls every down back toward even. */
export const TILT = Number((globalThis as { __TILT?: number }).__TILT ?? -0.25);

/**
 * The battle at a route break or a press release (PlaySim.onBreak / release). `x` = rating edge * perPoint + luck
 * (a normal draw * noise) + small extras; the lines below cut it into outcomes. Tune here, then re-run the matchup
 * grid in play.test.ts ("route running against man coverage").
 */
/** How close (yards) a defender who isn't covering the target has to be to a throw's landing spot to break on it. */
/** How far off a receiver (yards, sideways counted in full) a slingshot aim can be and still be a throw to him. */
export const AIM_LOCK = 6;
/**
 * How fast each throw travels, against the quarterback's arm (about 22 yards a second for an average one).
 * (Dec 23, 2026: a touch pass was 0.84 and a lob 0.68, which hung a 15-yard throw to a moving receiver in the air
 * for two seconds and a deep one for three. Everything on the field had changed by the time it came down, so an
 * open man when you let go was a covered man at the catch, and the open/covered rings meant little past 8 yards.)
 */
const BALL: Record<ThrowKind, number> = { bullet: 1.12, touch: 0.96, lob: 0.76 };
/**
 * The least a catch is worth when the ball left for a yellow [1] or green [2] ring and lands on him. The ring is
 * what the player throws on, so it's kept: an open man who drops it, or gets it taken away by a defender who wasn't
 * there when it left, is the game lying to you. (A defender under a person's thumb can still make the play.)
 */
const PROMISE = [0, 0.45, 0.94] as const;
/** Yards a receiver keeps running past the last cut of a route that doesn't go straight upfield, before he settles. */
export const ROUTE_RUNOUT = 7;
/**
 * Free aim (Dec 23, 2026; Cory: "if you are able to perfect not using the target pass it should be quite a bit better
 * and have way more upside"). The ball goes exactly where it's aimed and nobody fixes it for you. How close that is to
 * where the receiver will be decides everything: inside `freeWindow` it's a perfect ball, inside twice that a good one,
 * and anything else gets no help at all, not even the ring's promise.
 */
export const freeWindow = (depth: number) => 1.5 + Math.max(0, depth) * 0.03;
/** How much of the usual scatter a free throw has: the skill is the aim, not the dice. */
const FREE_SPRAY = 0.35;
/** Least chance a perfect [2] or good [1] free throw is caught: with a man on him, and in the clear. */
const PLACED = [[0, 0], [0.6, 0.93], [0.88, 0.99]] as const;
const HELP_RANGE = 8;
/** In a zone: how near a man has to come for the passer to look past him (Erased; yards). */
const HIDES = 8;
const helpRange = (flight: number) => Math.min(14, HELP_RANGE + Math.max(0, flight - 0.8) * 5);
/** A defender arriving from behind the catch ends up this far (yards) off the ball, on the receiver's back. */
const BEHIND = 0.6;
/** Career: seconds before a break that a CUT press still counts, and the window for the best of it. */
export const CUT_GOOD = 0.32;
export const CUT_PERFECT = 0.14;
/** Career: seconds he keeps running after the thumb comes up, and seconds CUT waits for the stick to turn. */
export const LET_GO = 0.35;
/** Career: seconds the quarterback keeps a call for the ball in mind. */
export const CALL_LASTS = 2.2;
const CUT_WAIT = 0.22;
export const BREAK = { perPoint: 0.034, noise: 0.85, big: 1.35, win: 0.4, even: -0.5, jump: -1.45, trail: 1.3, trailBig: 1.8 };

/** Perks that take away a share of something: however many badges and abilities stack up, some of it is always left. */
const PART: ReadonlySet<string> = new Set(["pressAcc", "moveAcc", "deepAcc", "shortAcc", "recover", "react", "secure"]);
/** Career: seconds a quarterback rides the handoff on a run with a read. His window to pull it. */
const READ_RIDE = 0.68;
const A = (p: Player | undefined, k: AttrKey, d = 62) => p?.a[k] ?? d;
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export type Pose = "set" | "run" | "block" | "rush" | "drop" | "throw" | "catch" | "down" | "cover";

/** How much sooner (or later) the men behind the line read a run in each front. */
const READS: Record<Front["id"], number> = { "43": 0.12, "34": 0.1, nickel: 0, dime: -0.04 };
export interface Ent {
  /** A linebacker in the third corner's job (4-3): he plays it like a linebacker. */
  box?: boolean;
  id: string;
  p: Player;
  /** Signature ability (90+ overall), or null. */
  ab: Ability | null;
  side: "o" | "d";
  /** QB, WR1, WR2, SLOT, TE, RB, OL0–4 / DL0–3, LB1, LB2, CB1–3, S1, S2. */
  role: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing, radians (0 = downfield). */
  dir: number;
  pose: Pose;
  top: number;
  accel: number;
  // routes
  sx: number;
  sy: number;
  wp: number;
  slow: number;
  done: boolean;
  /** Seconds since his route ended (he starts working open after a beat). */
  doneT?: number;
  /** He won his release clean: so much more often he is by his man on the way up (rated.ts CLEAN). */
  clean?: number;
  /** Man defender: the release against his receiver's vertical stem has been decided (once a play). */
  stemmed?: boolean;
  // rush / block
  mark?: string;
  winAt?: number;
  free?: boolean;
  /** A rusher whose block came apart because the quarterback left the pocket (set once). */
  bailed?: boolean;
  // coverage
  man?: string;
  react: number;
  stun: number;
  /**
   * Man defender: seconds he is still beaten after losing a break or a release. Until it runs out his feet keep
   * going the way he was headed (`bdx`/`bdy`; zero = caught flat-footed) and he can't plant and drive on anything.
   * This is where separation comes from: the receiver's cut against this corner, not a coin flip at the catch.
   */
  beat: number;
  bdx: number;
  bdy: number;
  /**
   * Man defender: seconds he is in the receiver's pocket after winning a break, and how far inside him he is
   * playing (`jumpD` yards toward the quarterback: a little = glued to the hip, more = sitting on the route).
   */
  jumpT: number;
  jumpD: number;
  /**
   * Man defender: seconds he is in trail position after losing a break. He can chase and he can tackle, but a ball
   * thrown in this window reaches the receiver with him `trailD` yards behind the catch, on the receiver's back.
   * This is the open window a won route buys, and it is long enough to see and throw into.
   */
  trailT: number;
  trailD: number;
  // run game
  /** Blocker: the defender he's locked onto, and when he can pick up another after losing one. */
  eng?: string | undefined;
  rest: number;
  /** Defender: the blocker holding him, and when he gets off the block. */
  blk?: string | undefined;
  shedAt: number;
  /** Defender: can't be blocked again until this time (just shed one). */
  immune: number;
  /** Defender: when he reads run and comes downhill. */
  readAt: number;
  /** Arcade: how he is coming at the man with the ball (shown before he gets there, and kept until he is past). */
  how?: How | undefined;
  /** Defender: a person walked him somewhere before the snap, so an audible doesn't move him back. */
  walked?: boolean;
}

export type Ring = 0 | 1 | 2; // covered, contested, open
/**
 * The odds the ball is caught if it leaves now, for a ring to show open (green) or contested (yellow); under that
 * it's covered (red). These are the real odds, not odds against an empty field: green means he catches it.
 */
/** Career, a cut where coach drew nothing (Down `ownCuts`): CUT and the turn of the stick this near each other (seconds) is perfect, good; and what that is worth against the man on him (perfect, good, neither). */
/** At most so long the passer waits for him to come out of a turn of his own (seconds). */
const TURNS = 0.3;
export const OWN_CUT = { perfect: 0.07, good: 0.14, worth: [1.4, 0.3, -0.5] };
const NO_TAKE: TakeRule = {};
export const RING_OPEN = 0.84;
export const RING_TIGHT = 0.45;
/** Career, arcade (`covered`): a defender this near the ball (yards) holds the catch to these odds at most, unless the passer was promised it (green). */
export const COVERED = { near: 1.9, most: 0.7 };

/**
 * Career, a passer who is nearly finished (`strict`, 0 to 1): four of five of his throws were short or behind the line and nine in ten of them caught, against good defenses and bad ones alike. Under
 * `short` yards a good defender breaks this much sooner, the ball behind the line included; a man close by takes this much more; his ball is this much less exact under `long`, and from there on it is
 * caught this much more often. The rings read the same odds, so a man who is covered shows it. (Counted, Dec 31: 87 % to 75 %, yards and touchdowns where they were.)
 */
export const STRICT = { short: 10, long: 18, sooner: 0.6, near: 0.3, spray: 0.5, deep: 0.12 };

export type ThrowKind = "bullet" | "touch" | "lob";

export interface Ball {
  x: number;
  y: number;
  /** Height for drawing (0 = on the ground / in hands). */
  z: number;
  held: string | null;
  air: null | {
    x0: number; y0: number; x1: number; y1: number; t: number; dur: number; peak: number; to: string; kind: ThrowKind;
    /**
     * What the receiver's ring promised when the ball left: the least chance the catch has if the throw is on him.
     * Green means caught, whatever the coverage does while the ball is in the air (a person playing defense who gets
     * there and plays the ball can still take it away).
     */
    promise?: number;
    /** The passer's windows (duel-field.ts): the most this ball can be worth, and how often the nearest defender takes it. */
    lid?: readonly [number, number];
    /** Free aim only: how well it was placed (2 = perfect, 1 = good, 0 = not). */
    place?: number;
  };
}

export interface PlayResult {
  /** "fum" = a fumble the defense recovered: `yards` is where the ball was lost, relative to the line. */
  kind: "pass" | "run" | "inc" | "int" | "sack" | "away" | "fum";
  yards: number;
  /** Air yards past the line. */
  air: number;
  target?: string | undefined;
  by?: string | undefined;
  td: boolean;
  note: string;
  /** An interception: yards it was brought back, and whether it went all the way. */
  ret?: number | undefined;
  defTd?: boolean | undefined;
  /** Arcade only: both meters after this down. */
  heat?: { o: number; d: number } | undefined;
}

/**
 * One thing a player did, and the step it happened on: [tick, side, action,
 * ...numbers/ids]. Every input goes through here and nothing else changes a
 * down, so a down can be recorded, sent to another phone or a server, and
 * replayed (PlaySim.replay). "o" is the offense; "d" is kept for a human on
 * defense (step 5 and online play).
 */
export type Input = [tick: number, side: "o" | "d", action: string, ...args: (number | string | undefined)[]];

/** "ret" is an interception being run back: the defender has the ball and the offense is chasing. */
export type Phase = "pre" | "motion" | "live" | "air" | "run" | "ret" | "done";

export interface PlayOptions {
  off: Lineup;
  def: Lineup;
  play: Play;
  look: DefLook;
  /** Yards from the offense's goal line. */
  los: number;
  rng: Rng;
  /** His own men per formation (play/men.ts), and with them the plays of I-form and two tight ends. Left out: the same five in every formation, as everywhere else. */
  men?: Men | undefined;
  /** The defense's front, when it isn't nickel (fronts.ts). */
  front?: Front | undefined;
  /** Motion the user added before the snap (ignored when the play has its own). */
  motion?: Motion | null | undefined;
  /** Hot routes: a new route per player (null = block). */
  hot?: Partial<Record<Slot, Route | null>> | undefined;
  /** The whole call (motion, protection, hot routes) in one piece. When it's here, `play`, `motion` and `hot` are read from it. */
  call?: Call | undefined;
  /**
   * Every play this offense has called, newest first. The defense remembers: see keyOn and runThreat in ai.ts for
   * what it does about a play that keeps coming. With nothing in it a down is exactly what it always was.
   */
  seen?: readonly string[] | undefined;
  /**
   * Career mode only: badge effects by player id (perk key → the exact number, see lib/career/nfl/engine/badges.ts
   * for what each key is and where it's read), and signature abilities set by hand (null = none). Left out, a
   * down plays exactly as it always has.
   */
  perks?: Record<string, Partial<Record<string, number>>> | undefined;
  abilities?: Record<string, Ability | null> | undefined;
  /** Career: the defense has seen enough of the person's receiver and puts a second man on him. */
  double?: boolean | undefined;
  /** Career: his own cuts are worth something (career/nfl/engine/cuts.ts switches it). */
  ownCuts?: boolean | undefined;
  /** Set how keyed-in the defense is (0–3) and how much a run fake is worth (0–1) by hand: tests and balance runs. */
  key?: number | undefined;
  /** The defense is at least this dug in, whatever is called (a two-point try: match.ts). */
  dug?: number | undefined;
  runThreat?: number | undefined;
  /** Five on five: every ball is caught, mistimed, or won by the man on him; nobody just drops one. */
  cleanHands?: boolean | undefined;
  /** A man on the ball matters: see `COVERED`. */
  covered?: boolean | undefined;
  /** The lane a back is shown is an honest guess (sight.ts LANE). Left out: as it was, a game begun before it and a match between two people. */
  guess?: true | undefined;
  /** Franchise, the game plan's "Shadow their best receiver": the top corner lines up over him and stays with him in every coverage (shadow.ts). Left out: corners as ever. */
  shadow?: true | undefined;
  /** Rain or snow (weather.ts GRIP): how sharply anybody can still turn. Left out, a dry field. */
  grip?: number | undefined;
  /** The computer's offense needs the clock stopped (clock-coach.ts): a man with the ball by the sideline steps out. Left out, nothing here changes. */
  out?: boolean | undefined;
  /** Career, a finished passer (0 to 1): see `STRICT`. Left out, nothing here changes. */
  strict?: number | undefined;
  /** Slower rush and more forgiving windows (assists / difficulty). */
  ease?: number;
  /** Everyone's speed and burst times this (online "turbo"). Both sides, so nothing about the matchups changes. */
  speed?: number | undefined;
  /** The arcade way to play (arcade.ts, docs/arcade-gameplay-football.md), with how full the meters are. Left out, nothing here changes. */
  arcade?: ArcadeStart | undefined;
  /** Arcade career: the man the person plays. Every rating of his does something (sight.ts). Left out, nothing here changes. */
  rated?: string | undefined;
  /** Arcade career: how often a ball he would take away is his, and a passer he gets to goes down (career/nfl/engine/keen.ts `keepOf`): else it is knocked down, or thrown away. Left out, always. */
  keep?: { id: string; odds: number } | undefined;
  /** Arcade: this receiver (a person's) and the man on him play the game inside the game (duel.ts). `seen` = which way his last breaks went, newest first. */
  /** The back against the man in the hole (hole.ts): his id, when a run is his. Arcade only. */
  hole?: { me: string } | undefined;
  oneOnOne?: { me: string; seen: readonly Way[]; /** `me` is the corner: the receiver on him is the computer's. */ guard?: boolean; /** How the corners stood on him lately, newest first. */ stood?: readonly Stance[]; /** He lines up on either side of the field, not always his own. */ both?: boolean } | undefined;
  /** His takeover is on: these ratings of his count for far more than they are (rated.ts SURGE). */
  surge?: readonly AttrKey[] | undefined;
  /** A career's own man's takeover that has a rule of its own, while it is on (takes/): whose, and which. Nobody else's play carries one. */
  take?: { by: string; what: Take } | undefined;
  /** With one: yards to go when the down began. */
  togo?: number | undefined;
  /** At the goal line the real spot counts, whoever has the ball (goal.ts). Career, arcade look. */
  goal?: boolean | undefined;
  /** How much more than usual the defense minds him, for what he has done to it lately (career/nfl/engine/keen.ts). */
  keen?: number | undefined;
}

const koMan = (x: Ent): KoMan => ({ id: x.id, x: x.x, y: x.y, vx: x.vx, vy: x.vy, wt: x.p.wt || 210 });

export class PlaySim {
  ents: Ent[] = [];
  byId = new Map<string, Ent>();
  ball: Ball = { x: MID, y: -0.5, z: 0, held: null, air: null };
  phase: Phase = "pre";
  t = 0;
  /** Steps taken since the snap was possible (the clock inputs are stamped with). */
  tick = 0;
  /** Everything the players did this down, in order. */
  inputs: Input[] = [];
  private replaying = false;
  result: PlayResult | null = null;
  rings: Record<string, Ring> = {};
  /** The catch odds behind each ring (0–1), as of the quarterback's last look. */
  open: Record<string, number> = {};
  /** 0 clean … 1 about to be hit. */
  pressure = 0;
  /** Moments for the screen to react to (sound, shake): drained by the screen. */
  events: string[] = [];
  /** Free football (air.ts): the ball and the men who go up for it are real things, and this is where they are. Null: the older rules. */
  free: Air | null = null;
  private ringAt = 0;
  private qbMove: [number, number] = [0, 0];
  private steer = 0;
  private hist: { t: number; pos: Record<string, [number, number]> }[] = [];
  private catchY = 0;
  private runT = 0;
  private steered = false;
  private jukeT = 0;
  private jukeDir = 0;
  private truckT = 0;
  /** Seconds left of a spin (a takeover rule reads it). */
  spinT = 0;
  /** When the offense pressed CATCH on this throw (−1 = not yet). Only the first press of a throw counts. */
  private grabAt = -1;
  /** Coming down with a catch (seconds left): he can't be tackled, or run, until he has it. */
  private secureT = 0;
  private moveCd = 0;
  private stumbleT = 0;
  private dirVec: [number, number] | null = null;
  /** The quarterback tucked it and ran. */
  scramble = false;
  /** Seconds the quarterback has been out of the pocket (the defense comes up as it grows). */
  private outT = 0;
  /** Career: the offensive player (not the quarterback) a person is playing, his stick, and when he last pressed CUT. */
  userOff: string | null = null;
  private meMove: [number, number] = [0, 0];
  /** Where the stick last pointed and when: a thumb crossing the middle on its way to the other side is not "stop". */
  private lastMove: [number, number] = [0, 0];
  private lastMoveAt = -9;
  /** CUT was pressed with the stick still straight ahead: the turn may be a moment behind the button. */
  private cutWait = 0;
  private cutAt = -9;
  /** Career: his feet are all his. Off = "route help": let go of the stick and he runs the called route himself. */
  private ownFeet = false;
  /** Has he touched the stick this down? Until he does he runs the first leg of the route, so he never stands at the line. */
  private stickUsed = false;
  /** The way he has been running and for how long: what a cut has to sell. */
  private stem: [number, number] = [0, 1];
  private stemT = 0;
  private cutCd = 0;
  /** Cuts in the last couple of seconds: nobody bites on the fourth one. */
  private cutHeat = 0;
  /** When he last made the break the quarterback was expecting, and when he last called for the ball. */
  onTimeAt = -9;
  /** When his stick last turned, and which way it points since; and the cut he made without CUT. */
  private turnedAt = -9;
  private points: [number, number] = [0, 1];
  private softAt = -9;
  callAt = -9;
  /** The odds of the throw as the quarterback saw them the moment he was called for. */
  callOdds = 0;
  /** How he goes for the ball in the air: 0 secure it, 1 go up and get it, 2 already running. */
  grabKind: 0 | 1 | 2 | 3 = 0;
  /** His block: when the last press landed, how many, and how long he is on the ground after a cut block. */
  private blockCd = 0;
  private drives = 0;
  private fitQ = 0;
  private meDown = 0;
  private soldT = 0;
  /** A career player on defense or at quarterback: his own set of moves is on (never in any other game). */
  solo: string | null = null;
  private moveN = 0;
  private moveAt = 0;
  private jumpCd = 0;
  /** Seconds left of a route he has jumped: his feet are committed. */
  private jumpGo = 0;
  private jumpTo: string | null = null;
  /** The ball left for the man whose route he had already jumped. */
  private jumpHit = false;
  /** Things a press did between two steps, for whoever is grading the down (the screen empties `events` as it draws). */
  pressed: string[] = [];
  private stepping = false;
  /** Who the quarterback is looking at (set by whoever is playing quarterback). */
  eyes: string | null = null;
  private eyesAt = 0;
  private eyesOn: string | null = null;
  /** The quarterback turns to a man. Against a career defender he has to look before he can throw: that's what you read. */
  lookAt(id: string): boolean {
    this.eyes = id;
    if (this.eyesOn !== id) [this.eyesOn, this.eyesAt] = [id, this.t];
    const me = this.hero && this.hero === this.userDef ? this.byId.get(this.hero) : undefined;
    return !me || this.rushes(me) || this.t - this.eyesAt >= 0.3 || this.pressure > 0.7;
  }
  /** The end a career quarterback reads on a run, and whether he is crashing down on the back. */
  readMan: string | null = null;
  private crash = false;
  /** The defender a person is controlling (null = the whole defense plays itself). */
  userDef: string | null = null;
  private defMove: [number, number] = [0, 0];
  private lungeT = 0;
  private lungeCd = 0;
  /** Your defender is going for the ball, not the man (seconds left). */
  private stripT = 0;
  /** A person on defense is going for the ball in the air: to knock it down or to pick it. */
  private ballGo: "swat" | "pick" | null = null;
  /** A controlled defender tied up by a blocker: until when, and when he can be tied up again. */
  /**
   * How much the down leans toward the offense (+) or defense (−). TILT is the game's own setting, the same for
   * everyone; `ease` on top of it is only for practice and tests.
   */
  private get ease() {
    return (this.o.ease ?? 0) + TILT;
  }
  private stallT = 0;
  private shedCd = 0;
  private stallFree = 0;
  /** Every eligible player (the ones with routes are `targets`). */
  readonly skill: Ent[];
  /** The designed ball carrier on a run play. */
  runner: Ent | undefined;
  /** The routes being run this down (the play's, with any hot routes). */
  routes: Partial<Record<Slot, Route>> = {};
  /** Pre-snap motion this down, and who's moving. */
  motion: Motion | null = null;
  mover: Ent | undefined;
  /** What the offense has called, as it stands right now (it can change at the line). */
  call: Call;
  /** How many times the call has changed at the line (online: the newer one wins). */
  callN = 0;
  /** Where the man in motion ended up, when he was sent before the snap instead of on it. */
  private hold = false;
  /** Set once a man has been sent: did a defender run with him (man) or not (zone)? */
  tell: { slot: Slot; man: boolean; who?: string | undefined } | null = null;
  private motionT = 0;
  private diveT = 0;

  // ---- the arcade way to play (all of it idle unless the option is on)
  /** Both meters, 0 to 1, and which sides are on fire this down. */
  heat = { o: 0, d: 0 };
  lit = { o: false, d: false };
  /** The tackler about to reach the man with the ball: how he is coming and how many seconds away he is. */
  duel: { id: string; how: How; eta: number } | null = null;
  /** What the computer's runner is about to do to the defender a person has: cut, or come through him. */
  cue: "cut" | "power" | null = null;
  /** The computer runner's plan for this tackler. */
  plan: { id: string; move: Move | null; when: number } | null = null;
  private mv: { kind: Move; at: number; worth: number } | null = null;
  private moveHeat = 0;
  private lastKind: Move | null = null;
  private boostT = 0;
  private hopT = 0;
  private lungeAt = -9;
  /** HIT is loaded and he hasn't left his feet yet (seconds left). */
  private loadT = 0;
  private changed = false;
  /** Presses on this throw that came before the window (mashing), for each side. */
  private early = { o: 0, d: 0 };
  /** Online: steps the down is holding still so a press can arrive, what it is holding for, and the clock at each recent step. */
  private hang = 0;
  private hangAt = -1;
  /** The hold may end early once this many steps are left, and it is for a ball landing. */
  private hangLeast = 0;
  private hangBall = false;
  private hung = new Set<string>();
  private clock: number[] = [];
  /** And what the passer's rings were showing, so a throw keeps the ring he let go on. */
  private shownRings: { t: number; r: Record<string, Ring> }[] = [];
  private thrownAt = -9;
  private seenT: number | null = null;
  /** How far behind the far player's last press was made (seconds): what the next down's hold is set from. */
  farLag: number | null = null;
  private wrapT = 0;
  private ballAt = -1;
  /** When a catch was in his hands with his feet under him (−1: no catch). */
  private caughtAt = -1;
  private dodgeT = 0;
  private dodgeAt = -9;
  private dodgeCd = 0;
  /** Which way the last one went (the far screen of an online game is not told: quarterback.ts dodgeWay). */
  dodgeDir = 1;
  private dodges = 0;
  /** Where he was when he slipped a man, and until when the other rushers are still going there. */
  private ghost: { x: number; y: number; until: number } | null = null;
  /** Online, on the phone that only watches: what the host says about the things worked out here. */
  mirrorArc: { tell: 0 | 1 | 2; locked: string | null; jump: boolean; rusher: { id: string; eta: number } | null } | null = null;
  /** Online: the next press was made looking at this step of the down. Never further back than the grace the match gives. */
  seen(k: number) {
    this.rec("o", "seen", k);
    const g = Math.round((this.o.arcade?.grace ?? 0) * 60);
    if (!g || !Number.isFinite(k)) return;
    k = Math.round(k);
    this.farLag = clamp((this.tick - k) / 60, 0, 1);
    // Something he pressed after he saw the contact is too late, whoever he is.
    // (The very step it landed on still counts: his ball flies on rounded numbers, and can be that one step off.)
    if (this.hangAt >= 0 && k > this.hangAt) return;
    // Older than the limit: judged at the limit, never thrown away.
    const at = clamp(k, this.tick - g - 6 - Math.round(BALL_MORE * 60), this.hangAt >= 0 ? this.hangAt - 1 : this.tick);
    this.seenT = this.clock[at] ?? this.t;
  }
  clearSeen() {
    this.seenT = null;
  }
  /** The moment this press belongs to; null = the down is holding and he pressed after the contact. */
  private pressAt(): number | null {
    return this.seenT ?? (this.hang > 0 ? null : this.t);
  }
  /** Hold the down still once for this moment. True = still holding. */
  private holdFor(key: string, farSay = true): boolean {
    const a = this.o.arcade;
    if (!a?.grace || this.hung.has(key)) return false;
    // The far player's press needs the whole trip. The host's own picture is a little late too: his needs that much.
    const near = a.near ? Math.round(a.near * 60) + 2 : 0;
    const far = Math.round((key === "ball" ? Math.min(GRACE_MAX, a.grace + BALL_MORE) : Math.min(a.grace, HIT_MAX)) * 60);
    const g = farSay && !(key === "ball" && this.ballSettled()) ? Math.max(far, near) : near;
    if (!g) return false;
    this.hung.add(key);
    this.hang = g;
    this.hangLeast = g - near;
    this.hangBall = key === "ball";
    this.hangAt = this.tick;
    return true;
  }
  /** Everyone whose press the landing waits for has made it (or used it up): nothing left to wait for. */
  private ballSettled(): boolean {
    const far = this.o.arcade?.far;
    return (far === "d" || this.grabAt >= 0) && (far === "o" || !this.userDef || this.ballAt >= 0 || this.early.d > 1);
  }
  /** Who the passer is really pulling toward. The defense sees it, so it can be a lie. */
  look(id: string) {
    this.rec("o", "look", id);
    if (!this.arc || this.phase !== "live" || !this.byId.has(id)) return false;
    this.eyes = id;
    return true;
  }
  get arc(): boolean {
    return !!this.o.arcade;
  }
  /** The defender whose own moves are on: a career player, or in the arcade game whoever a person has. */
  private get hero(): string | null {
    return this.solo ?? (this.o.arcade ? this.userDef : null);
  }
  o: PlayOptions;
  readonly qb: Ent;
  targets: Ent[] = [];

  constructor(o: PlayOptions) {
    if (o.call) o = { ...o, play: o.call.play };
    this.o = o;
    this.call = o.call ?? callFor(o.play);
    if (o.arcade) {
      this.lit = { o: !!o.arcade.fireO, d: !!o.arcade.fireD };
      this.heat = { o: this.lit.o ? 0 : o.arcade.o, d: this.lit.d ? 0 : o.arcade.d };
    }
    const { off, def } = o;
    const add = (p: Player | undefined, side: "o" | "d", role: string, x: number, y: number): Ent | null => {
      if (!p) return null;
      const e: Ent = {
        id: p.id, p, ab: o.abilities && p.id in o.abilities ? (o.abilities[p.id] ?? null) : abilityOf(p), side, role, x, y, vx: 0, vy: 0, dir: side === "o" ? 0 : Math.PI, pose: "set",
        // Speed: 87 (a typical corner or receiver) is 8.2 yards a second, and every point either side is worth 0.135, so
        // a 95 pulls a full yard a second away from an 88 and a 90 barely does (Cory: "speed doesn't matter").
        top: A(p, "spd", 65) >= 80 ? 8.205 + (A(p, "spd", 65) - 87) * 0.135 : 7.26 + (A(p, "spd", 65) - 80) * 0.108, accel: 15 + (A(p, "acc", 65) - 60) * 0.3 + (o.perks?.[p.id]?.["burst"] ?? 0),
        sx: x, sy: y, wp: 0, slow: 0, done: false, react: 0, stun: 0, beat: 0, bdx: 0, bdy: 0, jumpT: 0, jumpD: 0, trailT: 0, trailD: 0, shedAt: 0, immune: 0, readAt: 0, rest: 0,
      };
      if (e.ab === "burner") e.top *= 1.035;
      // A match setting: everybody faster by the same amount.
      if (o.speed && o.speed !== 1) {
        e.top *= o.speed;
        e.accel *= o.speed;
      }
      this.ents.push(e);
      this.byId.set(e.id, e);
      return e;
    };
    // Offense.
    const ol = [off.OT[0], off.IOL[0], off.IOL[1], off.IOL[2], off.OT[1]];
    ol.forEach((p, i) => add(p, "o", `OL${i}`, OL_X[i] as number, -0.6));
    const at = spotsOf(o.play);
    this.qb = add(off.QB, "o", "QB", ...at.QB) as Ent;
    const own = o.men?.[o.play.form ?? "spread"];
    const slots: [Slot, Player | undefined][] = [["WR1", off.WR[0]], ["WR2", off.WR[1]], ["SLOT", off.WR[2] ?? off.TE[1]], ["TE", off.TE[0]], ["RB", off.RB[0]]];
    this.skill = slots.map(([s, p]) => add(own?.[s] ?? p, "o", s, ...at[s])).filter((e): e is Ent => !!e);
    // Defense.
    const jobs = o.front?.jobs ?? {};
    const dl = [def.EDGE[0], def.IDL[0], def.IDL[1], def.EDGE[1]];
    dl.forEach((p, i) => add(jobs[`DL${i}`] ?? p, "d", `DL${i}`, 16.2 + i * 2.5, 1));
    add(jobs["LB1"] ?? def.LB[0], "d", "LB1", 0, 0);
    add(jobs["LB2"] ?? def.LB[1], "d", "LB2", 0, 0);
    this.follows = o.shadow ? shadowOf(this.skill, def, !!jobs["CB3"]) : null;
    const over = this.follows?.role;
    add(over === "CB2" ? def.CB[1] : over === "CB3" ? def.CB[2] : def.CB[0], "d", "CB1", 0, 0);
    add(over === "CB2" ? def.CB[0] : def.CB[1], "d", "CB2", 0, 0);
    const third = add(jobs["CB3"] ?? (over === "CB3" ? def.CB[0] : def.CB[2] ?? def.S[1]), "d", "CB3", 0, 0);
    if (third && jobs["CB3"]) third.box = true;
    add(def.S[0], "d", "S1", 0, 0);
    add(def.S[1] ?? def.CB[2], "d", "S2", 0, 0);
    // De-duplicate a player used twice when a roster is thin.
    const seen = new Set<string>();
    this.ents = this.ents.filter((e) => (seen.has(e.id + e.side) ? false : (seen.add(e.id + e.side), true)));
    this.lineUp();
    if (this.lit.o) this.quicken("o");
    if (this.lit.d) this.quicken("d");
    this.ball.x = this.qb.x;
    this.ball.y = -0.5;
  }

  /** Where a front other than nickel stands (fronts.ts): measured so that the heavy ones are better against the run and dime against the pass. */
  private frontSpots(id: Front["id"], base: Record<string, [number, number]>, man: boolean, box: boolean) {
    const { play, look } = this.o, move = (k: string, dx: number) => void (base[k]![0] += dx);
    if (id === "dime") {
      // The sixth back is off the tight end; the one linebacker has the middle.
      base["LB2"] = [MID + 4, 4.6];
      base["LB1"]![0] = MID - 2.5;
      return;
    }
    // The third linebacker (3-4: the edge man who stands up) is on the tight end's side, in man on his own man's. Only a man he has to cover far outside takes him along, and never up at the line.
    const b = base["CB3"]!, side = man ? Math.sign(b[0] - MID) || 1 : 1, fb = groupOf(play) === "fb", wide = man && groupOf(play) === "wr" && Math.abs(b[0] - MID) > 7;
    const [far, near] = side > 0 ? ["LB1", "LB2"] : ["LB2", "LB1"];
    if (id === "34") {
      const rush = LOOKS[look].rush;
      base["CB3"] = wide ? [b[0] - side * 1.2, 5] : [MID + side * 8.2, 1.4];
      move(far!, side * (fb ? 1.2 : 2.4));
      move(near!, -side * (fb ? 0.6 : 0));
      // He's the one who comes: from the end of the line, and a linebacker has his man or his zone.
      if (rush.includes("LB1")) base["LB1"] = [MID - 6.6, 1.3];
      if (rush.includes("LB2")) base["LB2"] = [MID + 6.6, 1.3];
      if (rush.length && !wide) base["CB3"] = [MID + side * 5.5, 4.5];
      return;
    }
    base["CB3"] = wide ? [b[0] - side * 1.2, 5] : [MID + side * 8.5, box || fb ? 3.6 : 4.2];
    move(far!, side * (fb ? -1.2 : 2.4));
    move(near!, -side * (fb ? 1.2 : 0));
  }

  /**
   * Put everybody where this call wants them: the offense in its formation, the defense across from it, and who
   * covers, rushes and blocks. Runs when the down starts and again after an audible. For the spread formation it
   * is spot for spot what it always was.
   */
  private lineUp(offense = true) {
    const { look, play } = this.o;
    this.keyed = this.o.key ?? Math.max(this.o.dug ?? 0, keyOn(this.o.seen ?? [], play));
    const spots = spotsOf(play);
    const run = play.run;
    const turned = (x: number) => (play.flip ? FIELD_W - x : x);
    const place = (e: Ent | undefined, x: number, y: number) => {
      if (!e) return;
      Object.assign(e, { x, y, sx: x, sy: y, vx: 0, vy: 0, wp: 0, done: false, slow: 0, pose: "set" as Pose });
    };
    if (offense) place(this.qb, ...spots.QB);
    if (offense) for (const e of this.skill) place(e, ...(run?.start && run.carrier === e.role ? run.start : spots[e.role as Slot]));
    if (offense) {
      // What each man does: the call's routes, then anything handed in by hand (tests and older callers).
      const routes = routesOf(this.call);
      if (this.o.hot && play.kind !== "run")
        for (const [slot, rt] of Object.entries(this.o.hot) as [Slot, Route | null][]) {
          if (rt) routes[slot] = rt;
          else delete routes[slot];
        }
      this.routes = routes;
      this.targets = this.skill.filter((e) => !!(routes as Record<string, Route | undefined>)[e.role]);
      this.runner = run ? (run.carrier === "QB" ? this.qb : this.skill.find((e) => e.role === run.carrier)) : undefined;
      const own = MOTIONS.find((m) => m.id === this.call.motion)?.motion;
      const um = this.o.motion ?? (own ? { slot: own.slot, to: motionTo(own, play) } : null);
      this.motion = play.motion ?? (um && !(run && run.carrier === um.slot) ? um : null);
      this.mover = this.motion ? this.skill.find((e) => e.role === this.motion?.slot) : undefined;
      this.rings = {};
      for (const r of this.targets) this.rings[r.id] = 1;
    }

    // The defense lines up on the offense it sees: the call's own spots, moved with the receivers when they aren't
    // where the spread formation has them.
    const L = LOOKS[look];
    const off = (slot: Slot) => turned(spots[slot][0]) - ALIGN[slot][0];
    const box = look === "box";
    const base: Record<string, [number, number]> = {
      LB1: [16.5, box ? 3.6 : 4.5],
      LB2: [24, box ? 3.6 : 4.5],
      CB1: [4.5, L.press ? 2.5 : 6.5],
      CB2: [35.5, L.press ? 2.5 : 6.5],
      CB3: [30.5, L.press ? 3 : 5.5],
      S1: [...L.S1],
      S2: [...L.S2],
    };
    const shift = (role: string, dx: number) => {
      const b = base[role];
      if (b) b[0] = clamp(b[0] + dx, 2, FIELD_W - 2);
    };
    shift("CB1", off("WR1"));
    shift("CB2", off("WR2"));
    // The slot corner goes wherever the slot goes; with a zone behind him he only leans that way.
    shift("CB3", off("SLOT") * (L.man ? 1 : Math.abs(off("SLOT")) > 8 ? 0.6 : 0.8));
    // A fullback isn't somebody a corner lines up on: he stays outside the tight end and comes from there.
    if (groupOf(play) === "fb") base["CB3"] = [28.6, 5.5];
    if (this.o.front) this.frontSpots(this.o.front.id, base, L.man, box);
    // A back who lines up wide takes his man out there with him.
    const rbWide = Math.abs(turned(spots.RB[0]) - MID) > 6;
    if (rbWide && L.man) {
      const role = look === "allout" ? "S1" : L.rush.includes("LB1") ? "S2" : "LB1";
      base[role] = [turned(spots.RB[0]) + 0.5, role === "LB1" ? 4 : 6];
    }
    if (look === "allout") base["S2"] = [26.8, 3];
    // Arcade career: a back they know has the safeties closer.
    const star = this.mine(this.skill.find((e) => e.role === "RB"));
    if (star) for (const k of ["S1", "S2"] as const) base[k]![1] = Math.max(5.5, base[k]![1] - CROWD.down(star));
    const own = this.manSafety();
    if (own) {
      base[own === "S1" ? "S2" : "S1"] = [...L.S1];
      base[own] = [turned(spots.TE[0]) + 0.4, 4.2];
    }
    // Against a tight formation two of them can want the same spot: the one farther back in the list steps off it.
    const spotsD = Object.values(base);
    spotsD.forEach((x, i) => {
      for (let n = 0; n < 4 && spotsD.slice(0, i).some((o) => dist(o[0], o[1], x[0], x[1]) < 1.3); n++) x[1] += 1.4;
    });
    if (Math.abs((base["CB2"] as [number, number])[0] - (base["CB3"] as [number, number])[0]) < 1.6) (base["CB3"] as [number, number])[0] -= 1.8;
    for (const e of this.ents) {
      if (e.side !== "d") continue;
      const b = base[e.role];
      if (b && !e.walked) place(e, turned(b[0]), b[1]);
      Object.assign(e, { mark: undefined, winAt: undefined, free: undefined, man: undefined, blk: undefined, eng: undefined, shedAt: 0, readAt: 0, pose: "set" as Pose });
    }
    for (const e of this.ents) if (e.side === "o") Object.assign(e, { mark: undefined, eng: undefined });
    this.assign();
  }

  /** The player in a spot (every spot is filled in a real lineup). */
  at(side: "o" | "d", role: string): Ent {
    return this.role(side, role) as Ent;
  }

  /** The zone a defender owns in this coverage, turned around with the formation. */
  /** The lineman who stood off the line at the snap, and covers grass instead (takes/rule.ts `drops`). */
  private dropped: string | null = null;
  zoneOf(e: { role: string; id?: string }): [number, number, boolean] | undefined {
    const d = this.dropped !== null && e.id === this.dropped ? this.byId.get(this.dropped) : undefined;
    if (d) return [d.sx, Math.max(5, d.sy), false];
    const z = ZONES[this.o.look]?.[e.role];
    return z ? [this.o.play.flip ? FIELD_W - z[0] : z[0], z[1], z[2]] : undefined;
  }

  /** Is this defender rushing the passer (a lineman, or a blitzer in this call)? */
  rushes(e: { role: string; id?: string }) {
    // (An edge rusher who has dropped back: takes/def.ts.)
    if (this.dropped !== null && e.id === this.dropped) return false;
    return e.role.startsWith("DL") || LOOKS[this.o.look].rush.includes(e.role);
  }

  /**
   * Change the call at the line: a new play, a hot route, protection, or the same play turned around. `code` is
   * callCode() of the whole new call, so one short message says everything and a missed one can't leave two phones
   * half right. The defense keeps the coverage it called and lines up again on the new formation.
   */
  audible(code: string) {
    this.rec("o", "audible", code);
    const next = this.phase === "pre" ? readCall(code, !!this.o.men) : null;
    // (With men of their own per formation, whoever is out there stays: only a play for the same men.)
    if (!next || (this.o.men && groupOf(next.play) !== groupOf(this.o.play))) return false;
    this.callN++;
    this.setCall(next);
    this.events.push("audible");
    return true;
  }

  /** A takeover's own audible: one man's route, by a tap. */
  reroute(slot: string) {
    this.rec("o", "reroute", slot);
    const man = this.phase === "pre" ? this.skill.find((e) => e.role === slot) : undefined;
    if (!man || !this.rule(this.qb.id).reroute || this.o.play.kind !== "pass") return false;
    const routes = this.routes as Record<string, Route | undefined>;
    const was = this.rerouted;
    const next = was?.slot === slot ? was.next + 1 : 0;
    if (was) this.setRoute(was.slot, was.drawn);
    const drawn = was?.slot === slot ? was.drawn : routes[slot];
    const ids = ["go", "in"];
    if (next < ids.length) {
      this.setRoute(slot, HOT_ROUTES.find((h) => h.id === ids[next])!.route!);
      this.rerouted = { slot, drawn, next };
    } else this.rerouted = undefined;
    this.takeSaid("audible");
    return true;
  }
  rerouted: { slot: string; drawn: Route | undefined; next: number } | undefined;
  private setRoute(slot: string, route: Route | undefined) {
    const routes = { ...(this.routes as Record<string, Route | undefined>) };
    if (route) routes[slot] = route;
    else delete routes[slot];
    this.routes = routes as typeof this.routes;
    this.targets = this.skill.filter((e) => !!routes[e.role]);
    for (const r of this.targets) this.rings[r.id] ??= 1;
  }

  /** Put a call on the field (audible; and online, the phone that only watches taking the other one's word for it). */
  setCall(next: Call) {
    const same = next.play.id === this.o.play.id && !!next.play.flip === !!this.o.play.flip;
    const was = same && this.tell ? this.skill.find((e) => e.role === this.tell?.slot) : undefined;
    const [x, y] = [was?.x ?? 0, was?.y ?? 0];
    this.call = next;
    this.o = { ...this.o, play: next.play, call: next, hot: undefined, motion: undefined };
    this.lineUp();
    // The same play with a new route: a man who was already sent in motion stays where he went.
    if (was) {
      Object.assign(was, { x, y, sx: x, sy: y });
      this.follow(was);
    }
    if (!same) this.tell = null;
  }

  /** In a 3-4 who comes and who covers goes by the call: the same eleven, some with another job now. */
  private rejob() {
    const f = this.o.front, { def } = this.o;
    if (!f?.of) return;
    const jobs = (f.jobs = f.of(this.o.look));
    const all: Record<string, Player | undefined> = { DL0: def.EDGE[0], DL1: def.IDL[0], DL2: def.IDL[1], DL3: def.EDGE[1], LB1: def.LB[0], LB2: def.LB[1], ...jobs };
    for (const [role, p] of Object.entries(all)) {
      const e = this.ents.find((x) => x.side === "d" && x.id === p?.id);
      if (!e) continue;
      e.role = role;
      // (The line keeps its spots when a call changes: whoever has one now goes there.)
      if (role.startsWith("DL") && !e.walked) [e.x, e.y, e.sx, e.sy] = [16.2 + Number(role[2]) * 2.5, 1, 16.2 + Number(role[2]) * 2.5, 1];
      if (role === "CB3") e.box = true;
      else delete e.box;
    }
    this.turnedEnts = null;
  }
  /** The defense changes its coverage at the line. The offense stays where it is. */
  coverage(look: string) {
    this.rec("d", "coverage", look);
    if (this.phase !== "pre" || !(ALL_LOOKS as string[]).includes(look)) return false;
    this.o = { ...this.o, look: look as DefLook };
    this.lookN++;
    this.rejob();
    this.lineUp(false);
    for (const e of this.skill) if (this.tell?.slot === e.role) this.follow(e);
    this.events.push("shift");
    return true;
  }
  /** Who has whom, worked out again without moving anybody (the watching phone, when the coverage changed). */
  reassign() {
    const at = this.ents.map((e) => [e, e.x, e.y] as const);
    this.lineUp(false);
    for (const [e, x, y] of at) [e.x, e.y] = [x, y];
  }
  /** How many times the coverage has changed at the line. */
  lookN = 0;

  /** The defender on this man slides over to wherever he now stands. */
  private follow(m: Ent) {
    for (const d of this.ents) if (d.side === "d" && d.man === m.id && !d.walked) {
      d.x = clamp(m.x, 2, FIELD_W - 2);
      [d.sx, d.sy] = [d.x, d.y];
    }
  }

  /**
   * Send a man in motion now and let him get set before the snap. Whether a defender runs with him is the read:
   * he does in man coverage, nobody does in a zone.
   */
  sendMotion(id: string) {
    this.rec("o", "sendMotion", id);
    if (this.phase !== "pre" || this.o.play.motion) return false;
    const m = MOTIONS.find((x) => x.id === id)?.motion;
    const run = this.o.play.run;
    const e = m ? this.skill.find((x) => x.role === m.slot) : undefined;
    if (!m || !e || run?.carrier === m.slot) return false;
    this.motion = { slot: m.slot, to: motionTo(m, this.o.play) };
    if (dist(e.x, e.y, ...this.motion.to) < 1.5) {
      // Already there: he goes back to where he started.
      this.motion.to = [...spotsOf(this.o.play)[m.slot]];
    }
    this.mover = e;
    this.hold = true;
    this.motionT = 0;
    this.phase = "motion";
    this.events.push("motion");
    return true;
  }

  /** How much the defense is sitting on this play (0–3). Worked out again whenever the call changes. */
  keyed = 0;

  /** Arcade: the same, for everything beyond the first read (0 in any other game, and the first times a play is called). */
  private get known() {
    return this.arc ? this.keyed : 0;
  }

  /** The quarterback takes this snap from under center. */
  private get under() {
    return !!formOf(this.o.play).under;
  }

  /**
   * The order players act in. Blockers pick their men one after another, left tackle first, which helps a run to
   * the right; a play that has been turned around goes right tackle first, so it plays just like the original.
   */
  private turnedEnts: Ent[] | null = null;
  private get order(): Ent[] {
    if (!this.o.play.flip) return this.ents;
    if (!this.turnedEnts) {
      const swap = (k: string, n: number) => (this.ents.filter((e) => e.role.startsWith(k)).length === n ? this.ents.filter((e) => e.role.startsWith(k)).reverse() : null);
      const [ol, dl] = [swap("OL", 5), swap("DL", 4)];
      this.turnedEnts = this.ents.map((e) => (ol && e.role.startsWith("OL") ? (ol.shift() as Ent) : dl && e.role.startsWith("DL") ? (dl.shift() as Ent) : e));
    }
    return this.turnedEnts;
  }

  private role(side: "o" | "d", role: string) {
    return this.ents.find((e) => e.side === side && e.role === role);
  }

  /**
   * Arcade career: a safety the person plays has a man of his own when the call is man coverage, the tight end, and the other safety has the deep
   * middle. (He was always the free one, so his Man coverage and Press never did anything.)
   */
  private manSafety(): "S1" | "S2" | null {
    if (this.o.look !== "man") return null;
    const e = this.ents.find((x) => x.side === "d" && (x.role === "S1" || x.role === "S2") && this.mine(x));
    return e ? (e.role as "S1" | "S2") : null;
  }
  /** The top corner's place this down when he follows their best receiver, and whom he has. */
  follows: Shadow | null = null;
  /** Who covers whom, who rushes, who blocks. */
  private assign() {
    const { look, rng } = this.o;
    const ease = this.ease;
    const rushers = this.order.filter((e) => e.side === "d" && e.role.startsWith("DL"));
    for (const role of LOOKS[look].rush) {
      const x = this.role("d", role);
      if (x) rushers.push(x);
    }
    const blockers = this.order.filter((e) => e.side === "o" && e.role.startsWith("OL"));
    const free = [...blockers];
    for (const r of rushers) {
      r.pose = "rush";
      // Nearest unassigned blocker.
      free.sort((a, b) => Math.abs(a.x - r.x) - Math.abs(b.x - r.x));
      const b = free.shift();
      if (b) {
        r.mark = b.id;
        b.mark = r.id;
        const rush = Math.max(A(r.p, "prp"), A(r.p, "prf"));
        // Five rushers on five blockers: nobody gets help, so somebody comes free sooner.
        // (Dec 22, 2026: the base was 2.85 s, which with four rushers meant the first one was home at about 2.4 s
        // on a quarterback who hadn't moved: sacked by 2.5 s on half of all dropbacks. A thumb on a phone needs
        // longer than that to read the rings and pull a throw. Now about 3.4 s against four and 2.7 s against a blitz.)
        r.winAt = clamp(3.85 - (LOOKS[look].rush.length ? 0.75 : 0) - (this.o.play.pa ? 0.2 : 0) + (A(b.p, "pbk") - rush) * 0.07 + rng.normal() * 0.7 + ease + (b.ab === "anchor" ? 0.6 : 0) - (r.ab === "wrecker" ? 0.45 : 0) - this.pk(r, "rushWin") + this.pk(b, "pblock") - (this.mine(this.qb) ? PASS.rushed(this.mine(this.qb)!) : 0), 1.7, 8);
        const known = this.mine(r);
        if (known) r.winAt = rng.next() < RUSH.jump(known) ? RUSH.jumpAt : r.winAt + RESPECT.pass(known);
        r.winAt += this.rule(this.qb.id).hold ?? 0;
      } else {
        // Unblocked: he's coming.
        r.winAt = 1.1 + ease * 0.5;
      }
    }
    if (this.o.play.kind === "run") {
      // Run blocking: the line is locked on at the snap; everyone else reads it a beat later.
      // Motion freezes the second level for a beat; a toss shows its hand right away.
      // Between the tackles the line gets a real push and the second level has bodies to sort through.
      const inside = this.o.play.cat === "inside";
      const key = this.keyed;
      // A play they've seen again and again: they read it sooner and the line gets off its blocks sooner.
      const wise = key * 0.09 + (look === "box" ? 0.1 : 0) + (this.o.front ? READS[this.o.front.id] : 0);
      const misdirection = (this.mover && this.mover === this.runner ? 0.3 : this.o.play.run?.toss ? -0.12 : 0) + (this.o.play.run?.fake ?? 0);
      for (const e of this.ents) {
        if (e.side !== "d") continue;
        const b = e.mark ? this.byId.get(e.mark) : undefined;
        if (e.pose === "rush" && b && e.role.startsWith("DL")) {
          e.blk = b.id;
          b.eng = e.id;
          e.shedAt = clamp((inside ? 2.35 : 1.95) + (A(b.p, "rbk") - A(e.p, "rsh")) * 0.055 + rng.normal() * 0.5 + ease * 0.4 + (b.ab === "anchor" ? 0.3 : 0) - (e.ab === "wrecker" ? 0.25 : 0), 0.6, 4.5) * (1 - key * 0.09);
          const known = this.mine(e);
          if (known) e.shedAt += RESPECT.run(known);
          const his = this.mine(this.runner ?? undefined);
          if (his) e.shedAt *= 1 - STACKED(his);
          e.shedAt += this.rule(this.qb.id).hold ?? 0;
        } else if (e.pose === "rush") {
          // A blitzer nobody picked up is charging at the quarterback: he has to find the ball before he can chase it.
          // Often he guesses the wrong gap and runs himself out of the play.
          e.readAt = clamp(0.62 - (A(e.p, "awr", 68) - 70) * 0.008 + misdirection * 0.5 + Math.abs(rng.normal()) * 0.15, 0.35, 1.1) + (rng.next() < 0.45 ? 1 : 0);
        } else e.readAt = clamp((inside ? 0.54 : 0.42) - (A(e.p, "awr", 68) - 70) * 0.008 + misdirection + Math.abs(rng.normal()) * 0.15 + ease * 0.15 - wise, wise ? 0.12 : 0.2, 1.2);
        const star = this.mine(this.runner ?? undefined);
        if (star && e.readAt) e.readAt *= 1 - CROWD.reads(star);
      }
    }
    const man = (d: string, o: string) => {
      const de = this.role("d", d);
      const oe = this.role("o", o);
      if (de && oe) de.man = oe.id;
    };
    if (LOOKS[look].man) {
      man("CB1", "WR1");
      man("CB2", "WR2");
      man("CB3", "SLOT");
      // The linebacker on the tight end's side has him; when the formation is turned around that's still LB2, who
      // lined up on that side with it.
      man(this.manSafety() ?? "LB2", "TE");
      man(look === "allout" ? "S1" : LOOKS[look].rush.includes("LB1") ? "S2" : "LB1", "RB");
    }
    // (He goes with him in a zone as well: the place he would have had is empty.)
    if (this.follows) man(this.follows.role, this.follows.slot);
    if (this.lit.d) this.hurryRush();
    this.faceUp();
    this.findHole();
  }

  // ------------------------------------------------ the arcade way to play

  /** Spend a full meter: this side is on fire until the whistle. */
  igniteO() {
    this.rec("o", "igniteO");
    return this.ignite("o");
  }
  igniteD() {
    this.rec("d", "igniteD");
    return this.ignite("d");
  }
  private ignite(side: "o" | "d") {
    if (!this.arc || this.lit[side] || this.heat[side] < 1 || this.result) return false;
    this.lit[side] = true;
    this.heat[side] = 0;
    this.quicken(side);
    if (side === "d") this.hurryRush();
    this.events.push(`fire:${side}`);
    return true;
  }
  private quicken(side: "o" | "d") {
    for (const e of this.ents) if (e.side === side) e.top *= FIRE.speed;
  }
  private hurryRush() {
    for (const e of this.ents) {
      if (e.side !== "d") continue;
      if (e.winAt !== undefined && !e.free) e.winAt -= FIRE.rush;
      if (e.blk) e.shedAt -= FIRE.shed;
    }
  }
  private earn(side: "o" | "d", n: number) {
    if (this.arc && !this.lit[side]) this.heat[side] = clamp(this.heat[side] + n, 0, 1);
  }

  /** Seconds until this man reaches that one at the speeds they are going (9 = he isn't closing). */
  private etaTo(e: Ent, c: Ent): number {
    const d = dist(e.x, e.y, c.x, c.y);
    if (d < 0.95) return 0;
    const close = ((c.vx - e.vx) * (e.x - c.x) + (c.vy - e.vy) * (e.y - c.y)) / d;
    return close > 0.5 ? (d - 0.95) / close : 9;
  }
  /** Where a tackler is coming from: in front of the runner, or across him and from behind. */
  private fromSide(e: Ent, c: Ent): boolean {
    const v = Math.hypot(c.vx, c.vy);
    const [ux, uy] = v > 1 ? [c.vx / v, c.vy / v] : [0, 1];
    const d = dist(e.x, e.y, c.x, c.y) || 1;
    return ((e.x - c.x) * ux + (e.y - c.y) * uy) / d < 0.5;
  }
  /** Who is about to reach the runner, and how he is coming. A tackler makes up his mind once and sticks to it: what you were shown is what you get. */
  private seeTacklers(c: Ent) {
    this.duel = null;
    // (The man in the hole has his own way of telling, and nobody else is near before that is done.)
    if (this.holeOn) return;
    const own = this.mine(c), sooner = own ? CARRY.sees(own) : 0;
    for (const e of this.ents) {
      if (e.side !== "d") continue;
      if (e.blk || e.stun > 0) {
        e.how = undefined;
        continue;
      }
      const eta = this.etaTo(e, c);
      if (eta > 1.3 + sooner) e.how = undefined;
      if (eta > ARC.tell + sooner) continue;
      // A person's man shows what he has really pressed; with nothing pressed, where he really is.
      if (e.id === this.userDef) e.how = this.lungeT > 0 || this.loadT > 0 ? "low" : this.wrapT > 0 ? "wrap" : this.fromSide(e, c) ? "side" : "square";
      else if (!e.how) {
        const low = clamp(0.44 + (A(c.p, "pow", 65) - A(e.p, "str", 62)) * 0.006 + (e.role.startsWith("L") || e.role.startsWith("DL") ? -0.08 : 0.08), 0.2, 0.75);
        e.how = this.fromSide(e, c) ? "side" : this.o.rng.next() < low ? "low" : "square";
      }
      if (!this.duel || eta < this.duel.eta) this.duel = { id: e.id, how: e.how, eta };
    }
    // The runner's cue. The computer's is its plan (cpuMove); a person's is the move he is really in.
    if (!this.plan) this.cue = this.mv && this.t - this.mv.at <= ARC.active[this.mv.kind] ? (this.mv.kind === "power" ? "power" : "cut") : null;
  }

  /** Over the top of a man diving at the legs. Try it on one who is standing up and he flips you. */
  hurdle() {
    this.rec("o", "hurdle");
    return this.arc && this.makeMove("hurdle", 1);
  }
  /** Dragging a man along, any press or swipe is a little more of it. */
  private pulls(): true {
    const g = this.drag!;
    this.drag = { ...g, till: Math.min(g.last, Math.max(g.till, this.t) + g.tap) };
    return true;
  }
  private makeMove(kind: Move, dir: number): boolean {
    if (this.drag) return this.pulls();
    const c = this.carrier();
    const at = this.pressAt();
    if (!c || at === null || !this.hasBall() || this.diveT > 0 || this.secureT > ARC.early) return false;
    // One change of mind: a different move over the one he is showing. That's the fake.
    const swap = !this.changed && !!this.mv && this.mv.kind !== kind && at - this.mv.at >= ARC.change;
    if (this.moveCd > 0 && !swap) {
      // Mashing: it does nothing but tire him.
      this.moveHeat = Math.min(5, this.moveHeat + 0.12);
      return false;
    }
    this.changed = this.moveCd > 0;
    // Every move takes something out of the next one, and the same one twice fools nobody.
    const worth = (1 / (1 + ARC.tired * this.moveHeat)) * (this.lastKind === kind && this.moveHeat > 0.35 ? ARC.again : 1);
    const own = this.mine(c), easy = 1 - (own ? CARRY.string(own) : 0);
    const is = { kind, tired: this.moveHeat, wait: ARC.wait * (c.ab === "ankle" ? 0.8 : 1) * easy, worth };
    const to = this.rule(c.id).move?.(is, this.ctx(c)) ?? is;
    this.mv = { kind, at, worth: to.worth };
    this.moveHeat += easy;
    this.lastKind = kind;
    this.moveCd = to.wait;
    if (kind === "juke") (this.jukeDir = dir, this.jukeT = 0.24);
    else if (kind === "spin") this.spinT = ARC.active.spin;
    else if (kind === "power") this.truckT = 0.4;
    else this.hopT = ARC.active.hurdle;
    this.events.push(kind === "power" ? (this.duel?.how === "side" ? "stiff" : "truck") : kind);
    return true;
  }
  /** How good he is at a move, and how good this tackler is at stopping it. */
  private moveEdge(kind: Move, c: Ent, e: Ent): number {
    const pur = A(e.p, "tak", 68) * 0.6 + A(e.p, "pur", 68) * 0.4;
    if (kind === "power") return A(c.p, "pow", 62) * 0.7 + A(c.p, "str", 60) * 0.3 + (c.ab === "truck" ? 12 : 0) - (A(e.p, "tak", 68) * 0.6 + A(e.p, "str", 65) * 0.4) - (e.ab === "enforcer" ? 8 : 0);
    if (kind === "hurdle") return A(c.p, "agi", 70) * 0.6 + A(c.p, "acc", 70) * 0.4 - pur;
    return A(c.p, "elu", 62) * 0.6 + A(c.p, "agi", 70) * 0.4 + (c.ab === "ankle" ? 12 : 0) - pur;
  }
  /**
   * A tackler gets to the man with the ball. How he came, what the runner did about it and when, what a person on
   * defense pressed, and the ratings of both. Returns true when the play is over.
   */
  private collide(e: Ent, c: Ent, end: { kind: "run" | "pass"; air: number; gain: () => number }): boolean {
    const held = !!e.blk;
    const me = e.id === this.userDef;
    const hit = me && this.lungeT > 0;
    const wrap = me && !hit && this.wrapT > 0;
    const how: How = hit ? "low" : wrap ? "wrap" : (e.how ?? (this.fromSide(e, c) ? "side" : "square"));
    const mv = this.mv && this.t - this.mv.at <= ARC.active[this.mv.kind] ? this.mv : null;
    const timed = !!mv && this.t - mv.at <= ARC.perfect;
    const own = this.mine(c);
    let fits = mv ? BEATS[mv.kind][how] : 0;
    if (own && mv && fits === 0 && this.luck(CARRY.fix(own))) fits = 2;
    const his = this.rule(c.id);
    fits = his.fits?.(fits, { move: mv?.kind ?? null, how, timed }, this.ctx(c)) ?? fits;
    const elude = Math.max(A(c.p, "elu", 60), A(c.p, "pow", 60), A(c.p, "yac", 60)) + (c.ab === "yac" ? 6 : 0);
    const slowed = 1 - clamp(Math.hypot(c.vx, c.vy) / c.top, 0, 1);
    let p = 0.86 + ARC.base + slowed * 0.12 + (A(e.p, "tak", 68) - 74) * 0.013 - (elude - 80) * 0.012 + this.pk(e, "tackle") - this.pk(c, "stiff") + (e.ab === "enforcer" ? 0.07 : 0) + (this.scramble ? 0.1 : 0);
    if (this.lit.o) p -= FIRE.tackle;
    if (this.lit.d) p += FIRE.tackle * 0.7;
    if (c.y > 6 && !this.ents.some((x) => x.side === "d" && x !== e && x.stun <= 0 && !x.blk && x.y > c.y + 1)) p += 0.05;
    p = Math.min(p, 0.97);
    // A person who just runs into him gets an arm on him; HIT and WRAP are the real tackles.
    if (wrap) p = Math.min(0.97, p + 0.08);
    else if (me && !hit) p -= ARC.arm;
    if (mv) {
      p += (1 - mv.worth) * ARC.spent;
      if (fits === 0) p += ARC.wrong;
      else {
        const perk = mv.kind === "power" ? this.pk(c, "truck") : mv.kind === "hurdle" ? this.pk(c, "juke") : this.pk(c, mv.kind);
        p -= Math.max(0.03, ((fits === 2 ? ARC.right : ARC.help)[timed ? 1 : 0] as number) + this.moveEdge(mv.kind, c, e) * ARC.edge + (this.lit.o ? FIRE.move : 0) + perk) * mv.worth;
      }
    }
    // A HIT that lands is a sure tackle, unless he did something about it.
    if (hit && (!mv || (fits === 0 && how === "low"))) p = Math.max(p, 0.95);
    if (own) {
      p += KEYED(own);
      if (!mv) p -= CARRY.turns(own);
      if (mv && fits > 0) p -= (mv.kind === "power" ? CARRY.truck(own) : mv.kind === "hurdle" ? 0 : CARRY.shake(own)) * mv.worth;
      if (held || how === "side") p -= CARRY.arms(own);
      // The first man to get to him on this run.
      p -= this.met ? CARRY.next(own) : CARRY.first(own);
      if (end.kind === "pass") p += SHADOWED.after(own) + star(own) * STAR.after - CARRY.loose(own) - craft(own, "after");
      this.met = true;
    }
    const stripping = me && this.stripT > 0 && !hit;
    p = his.tackle?.(p, { move: mv?.kind ?? null, fits, how, timed }, this.ctx(c)) ?? p;
    p = this.rule(e.id).hit?.(p, this.ctx(e)) ?? p;
    const hauled = this.drag?.e === e.id;
    p = clamp(p, 0.1, 0.97) * (held ? 0.3 : 1) * (stripping ? 0.62 : 1);
    this.mv = null;
    const sure = this.there(e);
    // (The back's own down: the right move, in time, is the thumb's. No dice on it.)
    const lined = this.gap?.me === c.id && e.id === this.gap.foe && this.gap.said?.k !== "through";
    if (lined) p = Math.min(0.97, p + HOLE.lined);
    else if (this.gap?.me === c.id && timed && fits === 2 && !held && mv!.worth >= HOLE.fresh) p = 0;
    // (The same one roll as before, kept so it can be said honestly when FIRE made the difference. Nothing more is rolled and nothing changes.)
    const roll = hauled ? 1 : this.o.rng.next();
    const fired = !this.arc || hauled || p <= 0.1 || p >= 0.97 ? 0 : (this.lit.o ? FIRE.tackle + (mv && fits > 0 ? FIRE.move * mv.worth : 0) : 0) - (this.lit.d ? FIRE.tackle * 0.7 : 0);
    const hold = (held ? 0.3 : 1) * (stripping ? 0.62 : 1);
    if (!hauled && roll >= p && !(sure && this.luck(TACKLE.again(sure) * (e.role.startsWith("DL") ? 1 : COVER.grip)))) {
      // He gets away.
      if (mv && fits > 0) {
        const clean = timed && fits === 2;
        const on = own && mv.kind === "power" ? Math.min(0.2, CARRY.through(own)) : 0;
        const is = { stun: clean ? 1.3 : 1, keep: clean ? 1 : 0.8 + on, stumble: clean ? 0 : 0.15 * (1 - on * 4), move: mv.kind, clean };
        const to = his.beaten?.(is, this.ctx(c)) ?? is;
        e.stun = to.stun;
        if (clean) this.boostT = 0.5;
        c.vx *= to.keep;
        c.vy *= to.keep;
        if (to.stumble) this.stumbleT = to.stumble;
        this.fire(c, mv.kind === "power" ? "truck" : mv.kind === "hurdle" ? "juke" : mv.kind);
        this.earn("o", EARN.beat[clean ? 1 : 0] * (this.userDef ? 0.6 : 1));
        this.say(`beat:${mv.kind}:${c.id}:${e.id}:${clean ? 2 : 1}`);
        // (Picture only: ko.ts.)
        if (clean && mv.kind === "power" && trucked(koMan(c), koMan(e))) this.say(koWord("koTruck", c.id, e.id, undefined, false));
        if (c.ab === "truck" || c.ab === "ankle") this.star(c);
      } else {
        const is = { stun: 0.9, keep: 0.5, stumble: clamp(0.5 - (A(c.p, "pow", 65) - 70) * 0.006, 0.25, 0.65) * (c.ab === "truck" ? 0.6 : 1), move: mv?.kind ?? null, clean: false };
        const to = his.beaten?.(is, this.ctx(c)) ?? is;
        e.stun = to.stun;
        c.vx *= to.keep;
        c.vy *= to.keep;
        this.stumbleT = to.stumble;
        this.fire(c, "stiff");
        this.events.push("broken");
        if (c.ab === "truck" || c.ab === "yac") this.star(c);
      }
      if (sure && !e.role.startsWith("DL")) e.stun *= 1 - COVER.back(sure);
      e.how = undefined;
      if (fired > 0 && roll < p + fired * hold) this.say(`fired:broke:${c.id}`);
      return false;
    }
    // (One man alone has hold of him: as long as he keeps pushing forward he takes him along for a few steps.)
    const pull = his.drags;
    if (pull && !hauled && !hit && !wrap && !(mv?.kind === "hurdle" && fits === 0) && !this.ents.some((x) => x.side === "d" && x !== e && !x.blk && x.stun <= 0 && dist(x.x, x.y, c.x, c.y) < pull.second + 0.6)) {
      this.drag = { e: e.id, till: this.t + pull.grace, push: this.t + pull.push, last: this.t + pull.most, tap: pull.tap, speed: pull.speed, second: pull.second, x: e.x - c.x, y: e.y - c.y };
      c.vx *= 0.3;
      c.vy *= 0.3;
      this.takeMemo["dragged"] = 1;
      this.takeSaid(`drag:${c.id}:${e.id}`);
      return false;
    }
    c.pose = "down";
    if (fired < 0 && roll >= p + fired * hold) this.say(`fired:tackle:${e.id}`);
    this.fire(e, "tackle");
    const flipped = mv?.kind === "hurdle" && fits === 0;
    const big = (hit && this.t - this.lungeAt <= ARC.hitPerfect) || flipped;
    if (me && (hit || wrap)) this.earn("d", EARN.hit[big ? 1 : 0]);
    if (big) this.say(`bighit:${e.id}:${c.id}`);
    const loose = (0.008 + (hit ? 0.035 : 0) + (big && hit ? 0.035 : 0) + (flipped ? ARC.flip : 0) + (stripping ? clamp(0.13 + (A(e.p, "tak", 68) - 75) * 0.003, 0.08, 0.2) : 0) + (mv?.kind === "power" ? 0.012 : 0) + (e.ab === "enforcer" ? 0.01 : 0) + (this.lit.d && hit ? FIRE.hit : 0) + (sure && !e.role.startsWith("DL") ? COVER.jars(sure) : 0)) * Math.exp(-(A(c.p, "bsc", 75) - 75) * 0.04) * (own ? 1 - CARRY.keeps(own) : 1) * (1 - this.pk(c, "secure")) * (1 + this.pk(e, "bigHit"));
    const { kind, air } = end, held0 = his.fumble?.(loose, this.ctx(c)) ?? loose, jarred = this.rule(e.id).jars?.(held0, { wrap, hit, big }, this.ctx(e)) ?? held0;
    if (this.o.los + c.y < 99 && this.o.rng.next() < jarred) {
      this.events.push("fumble");
      if (this.o.rng.next() < 0.5) this.finish({ kind: "fum", yards: Math.round(c.y), air, target: c.id, by: e.id, td: false, note: `Fumble! ${e.p.n} knocks it out and the defense has it` });
      else this.finish({ kind, yards: Math.round(c.y), air, target: c.id, by: e.id, td: false, note: "Fumbled, but the offense fell on it" });
      return true;
    }
    const drag = wrap && mv?.kind === "power" ? 1 : 0;
    this.finish({ kind, yards: big ? Math.round(c.y - 0.6) : sure ? Math.max(Math.round(c.y - 0.6), Math.round(end.gain() + drag - TACKLE.stop(sure))) : end.gain() + drag + (own ? Math.round(CARRY.fall(own)) : 0), air, target: c.id, by: e.id, td: false, note: flipped ? `Flipped by ${e.p.n}` : hit ? `Leveled by ${e.p.n}` : `Tackled by ${e.p.n}` });
    return true;
  }

  /** Defense: square up and wrap. Beats a man who cuts, gets dragged by one who comes through you. */
  wrap() {
    this.rec("d", "wrap");
    // (Pressed while a HIT is loading, it calls the HIT off: that's his fake.)
    if (!this.arc || !this.userDef || this.phase !== "run" || this.pressAt() === null || (this.lungeCd > 0 && this.loadT <= 0)) return false;
    this.loadT = 0;
    this.wrapT = Math.max(DT * 2, ARC.wrap - (this.t - (this.pressAt() ?? this.t)));
    this.lungeCd = 0.7;
    this.events.push("wrap");
    return true;
  }

  /** The free rusher about to get to the quarterback, and how many seconds away he is. */
  get rusher(): { id: string; eta: number } | null {
    if (this.mirrorArc) return this.mirrorArc.rusher;
    if (!this.arc || this.phase !== "live" || this.ball.held !== this.qb.id) return null;
    let best: { id: string; eta: number } | null = null;
    for (const e of this.ents) {
      if (e.side !== "d" || e.stun > 0 || e.blk || !(e.free || e.id === this.userDef || (this.rushes(e) && !e.mark))) continue;
      if (e.id === this.userDef && this.t < this.stallT) continue;
      const eta = this.etaTo(e, this.qb);
      if (eta < ARC.dodgeSee && (!best || eta < best.eta)) best = { id: e.id, eta };
    }
    return best;
  }
  /** The quarterback slips a free rusher. The first one in a down is the good one. */
  dodge() {
    this.rec("o", "dodge");
    const at = this.pressAt();
    if (!this.arc || at === null || this.phase !== "live" || this.ball.held !== this.qb.id || this.dodgeCd > 0) return false;
    const r = this.rusher;
    const e = r ? this.byId.get(r.id) : undefined;
    this.dodgeT = ARC.dodge;
    this.dodgeCd = 0.9;
    this.dodgeAt = at;
    this.dodges++;
    this.dodgeDir = Math.abs(this.qbMove[0]) > 0.3 ? Math.sign(this.qbMove[0]) : e && Math.abs(e.x - this.qb.x) > 0.3 ? -Math.sign(e.x - this.qb.x) : this.qb.x > MID ? -1 : 1;
    this.events.push("dodge");
    return true;
  }
  /** A rusher has got to the quarterback: does he slip him? */
  private slips(e: Ent): boolean {
    if (this.holdFor(`s${e.id}`, this.o.arcade?.far !== "d")) return true;
    const slip = this.rule(this.qb.id).slip;
    if (slip !== undefined && !this.takeMemo["met"]) {
      this.takeMemo["met"] = 1;
      if (this.o.rng.next() < slip) {
        this.takeMemo["slipAt"] = this.t;
        e.stun = 1;
        this.events.push("broken", "shrug");
        this.say("take:slip");
        return true;
      }
    }
    const own = this.mine(this.qb);
    if (own && !this.shrugged && this.luck(PASS.shrug(own))) {
      // Once a play: it runs off him.
      this.shrugged = true;
      e.stun = 1;
      this.events.push("broken", "shrug");
      return true;
    }
    this.shrugged ||= !!own;
    if (this.dodgeT <= 0 && this.t - this.dodgeAt > ARC.dodge) return false;
    const q = this.qb.p;
    const timed = this.t - this.dodgeAt <= ARC.perfect;
    const edge = A(q, "agi", 68) * 0.6 + A(q, "awr", 70) * 0.4 - (A(e.p, "tak", 70) * 0.5 + A(e.p, "agi", 65) * 0.5);
    if (this.o.rng.next() >= clamp((timed ? 0.78 : 0.5) + edge * 0.007 + (this.qb.ab === "escape" ? 0.1 : 0) + (this.lit.o ? 0.1 : 0) + (own ? PASS.slip(own) : 0), 0.15, 0.95) * (this.dodges > 1 ? 0.5 : 1)) return false;
    e.stun = 1.1;
    this.dodgeT = 0;
    this.ghost = { x: this.qb.x - this.dodgeDir * 1.2, y: this.qb.y, until: this.t + (timed ? ARC.fooled : ARC.fooled / 2) };
    this.earn("o", EARN.dodge);
    this.say(`beat:dodge:${this.qb.id}:${e.id}:${timed ? 2 : 1}`);
    return true;
  }

  /** Is there a route to jump for the defender a person has? */
  get canJump(): boolean {
    if (this.mirrorArc) return this.mirrorArc.jump;
    const e = this.hero && this.hero === this.userDef ? this.byId.get(this.hero) : undefined;
    if (!e || this.phase !== "live" || this.t < 0.5 || this.jumpCd > 0 || this.jumpGo > 0 || e.stun > 0 || this.rushes(e) || this.o.play.kind === "run") return false;
    return !!e.man || this.targets.some((x) => dist(x.x, x.y, e.x, e.y) < (x.id === this.eyes ? 15 : 10));
  }

  // ------------------------------------------------ inputs

  private rec(side: "o" | "d", action: string, ...args: (number | string | undefined)[]) {
    if (!this.replaying) this.inputs.push([this.tick, side, action, ...args]);
  }

  snap() {
    this.rec("o", "snap");
    if (this.phase === "motion") {
      // A second tap snaps it right now: he takes off from wherever he is, already moving.
      const m = this.mover as Ent;
      m.sx = m.x;
      m.sy = m.y;
      this.hold = false;
      return this.begin();
    }
    if (this.phase !== "pre") return;
    if (this.mover && !this.tell) {
      // Motion first; the ball is snapped when he gets there.
      this.phase = "motion";
      this.events.push("motion");
      return;
    }
    this.begin();
  }

  private begin() {
    this.phase = this.runner ? "run" : "live";
    const him = this.o.take && this.byId.get(this.o.take.by), starts = him && this.rule(him.id).starts;
    if (starts) ({ top: him!.top, accel: him!.accel } = starts({ top: him!.top, accel: him!.accel }, this.ctx(him!)));
    // (Travels With Him and nobody picked: their best man with a route.)
    if (him && !this.runner && this.rule(him.id).travels && !this.takeMemo["travels"]) {
      const best = this.targets.filter((r) => this.routeOf(r) && r.role !== "RB").sort((a, b) => b.p.ovr - a.p.ovr)[0];
      if (best) this.goesWith(best.id);
    }
    const deep = him && this.rule(him.id).drops;
    if (him && deep !== undefined && him.role.startsWith("DL") && him.y >= deep) {
      // He stands off the line: he drops back, and the man who had him has nobody.
      const b = him.mark ? this.byId.get(him.mark) : undefined;
      for (const x of [b, him]) if (x) (delete x.mark, delete x.eng, delete x.blk, delete x.winAt);
      this.dropped = him.id;
      him.pose = "cover";
    }
    this.ball.held = this.qb.id;
    this.events.push("snap");
    if (this.runner && this.solo) this.setRead();
    if (!this.runner) this.release();
    if (this.o.play.pa) this.playFake();
  }

  /**
   * Play action: the linebackers (and a safety near the line) who believe the run take a step up and are late
   * getting back. How many buy it depends on how well they see the game and on how much this offense has been
   * running: with no run game there is nothing to fake.
   */
  private playFake() {
    const threat = clamp(this.o.runThreat ?? runThreat(this.o.seen ?? []), 0, 1);
    for (const d of this.ents) {
      if (d.side !== "d" || d.id === this.userDef || this.rushes(d) || !(d.role.startsWith("LB") || d.box || (d.role.startsWith("S") && d.y < 10))) continue;
      if (this.o.rng.next() > 0.3 + threat * 0.6 - (A(d.p, "awr", 68) - 72) * 0.012) continue;
      d.beat = clamp(0.4 + threat * 0.6 + this.o.rng.normal() * 0.1, 0.2, 1.1);
      [d.bdx, d.bdy] = [0, -0.8];
      this.events.push(`bite:${d.id}`);
    }
    this.events.push("fake");
  }

  /** Bully and Reroute (takes/def.ts): whoever lines up in front of him, man coverage or not. His hands stop the man, or shove him off his path; a miss leaves him a beat late. */
  private shoves() {
    const d = this.o.take ? this.byId.get(this.o.take.by) : undefined, jam = d && this.rule(d.id).jam, his = this.mine(d);
    if (!d || !jam || !his) return;
    const run = this.targets.filter((r) => this.routeOf(r) && dist(d.x, d.y, r.x, r.y) <= jam.from), r = run.find((x) => x.id === d.man) ?? run.sort((a, b) => dist(d.x, d.y, a.x, a.y) - dist(d.x, d.y, b.x, b.y))[0];
    if (!r) return;
    if (this.luck(Math.max(jam.odds, COVER.jam(his)))) {
      r.slow = jam.slow;
      r.vx += jam.aside * (Math.sign(r.x - d.x) || 1);
      this.say(`jam:${r.id}`);
      this.takeSaid(`shove:${d.id}:${r.id}`);
    } else [d.beat, d.bdx, d.bdy] = [jam.miss, 0, 0];
  }
  /**
   * Press coverage at the snap: the receiver's release against the corner's press, once a down. A clean win leaves
   * the corner a beat late out of his stance; a lost one gets the receiver jammed and his route starts late. Most
   * snaps are a draw and nothing happens.
   */
  private release() {
    this.shoves();
    if (!LOOKS[this.o.look].man) return;
    for (const d of this.ents) {
      if (d.id === this.oo?.foe || this.rule(d.id).jam) continue;
      const his = this.mine(d);
      if (d.side !== "d" || !d.man || (!d.role.startsWith("CB") && !his) || (d.id === this.userDef && !his)) continue;
      const r = this.byId.get(d.man);
      if (!r || !this.routeOf(r) || dist(d.x, d.y, r.x, r.y) > 4.5) continue;
      const loose = this.rule(r.id).loose;
      if (loose !== undefined) {
        [d.beat, d.bdx, d.bdy] = [loose, 0, 0];
        this.events.push(`release:${r.id}`);
        this.takeSaid(`take:loose:${d.id}`);
        continue;
      }
      if (his) {
        // (A person's own man never pressed anybody. With the rating for it he does; he never loses by it.)
        if (this.luck(COVER.jam(his))) [r.slow] = [0.55, this.say(`jam:${r.id}`)];
        continue;
      }
      const edge = A(r.p, "rel", 68) * 0.7 + A(r.p, "acc", 70) * 0.3 - (A(d.p, "prs", 68) * 0.7 + A(d.p, "str", 62) * 0.3);
      const x = edge * BREAK.perPoint + this.o.rng.normal() * BREAK.noise + this.ease * 0.3 + (r.ab === "route" ? 0.3 : 0) - (d.ab === "lockdown" ? 0.4 : 0) + this.pk(r, "release") - this.pk(d, "press") + (this.mine(r) ? FEET.release(this.mine(r)!) : 0);
      if (x > 1) this.fire(r, "release");
      else if (x < -1) this.fire(d, "press");
      const own = this.mine(r), clean = own ? CLEAN(own) : 0;
      if (x > 1 && clean) {
        r.clean = clean;
        this.events.push(`release:${r.id}`);
      } else if (x > 1) {
        d.beat = clamp(0.16 + (x - 1) * 0.14, 0.16, 0.4);
        [d.bdx, d.bdy] = [0, 0];
        this.events.push(`release:${r.id}`);
      } else if (x < -1) {
        r.slow = clamp(0.22 + (-x - 1) * 0.18, 0.22, 0.55);
        this.events.push(`jam:${r.id}`);
      }
    }
  }

  /** Move the quarterback in the pocket: a direction with length 0–1. */
  moveQb(dx: number, dy: number) {
    [dx, dy] = [q2(dx), q2(dy)];
    this.rec("o", "moveQb", dx, dy);
    const m = Math.hypot(dx, dy);
    this.qbMove = m > 1 ? [dx / m, dy / m] : [dx, dy];
  }

  /** His first steps once he is free, and his speed after the ball. */
  private kick(e: Ent): number {
    const p = this.there(e), chase = this.rule(e.id).chase, k = p ? this.kick0(e, p) : 1;
    return chase?.(k, this.ctx(e)) ?? k;
  }
  private kick0(e: Ent, p: Player): number {
    return p ? 1 + (this.t < this.burstTo ? RUSH.burst(p) : 0) + (this.phase === "live" && !e.role.startsWith("DL") && this.rushes(e) ? COVER.blitz(p) : 0) + (this.phase === "run" || this.phase === "air" ? (e.role.startsWith("DL") ? CHASE(p) : COVER.chases(p, this.o.play.kind === "run")) : 0) : 1;
  }
  /** This one isn't his after all (`keep`). Only a man who has it uses the down's dice. */
  private gotAway(e: Ent): boolean {
    const k = this.o.keep;
    return !!k && k.id === e.id && k.odds < 1 && this.o.rng.next() >= k.odds;
  }
  /** The passer feels him coming and throws it away. */
  private ridOf(e: Ent): boolean {
    const p = this.mine(e);
    if (!this.gotAway(e) && (!p || this.o.rng.next() >= RESPECT.rid(p))) return false;
    this.finish({ kind: "away", yards: 0, air: 0, td: false, note: `Thrown away with ${called(e.p.n, (n) => n.split(" ").slice(-1)[0]!)} on him` });
    return true;
  }
  private shove(e: Ent, b: Ent, to: { x: number; y: number }, dt: number) {
    const m = dist(e.x, e.y, to.x, to.y);
    if (m < 4) return;
    const [dx, dy] = [((to.x - e.x) / m) * this.drive.v * dt, ((to.y - e.y) / m) * this.drive.v * dt];
    for (const x of [e, b]) [x.x, x.y] = [clamp(x.x + dx, 0.3, FIELD_W - 0.3), x.y + dy];
  }
  /** Arcade career: this is the man the person plays, and his ratings count for more than the formulas have for them (rated.ts). */
  /** Career: a corner they know covers this man, and he isn't wide open: the computer's passer looks at somebody else (rated.ts `shy`; never the down's dice). */
  shyOf(r: Ent): boolean {
    const d = this.arc && this.o.rated ? this.byId.get(this.o.rated) : undefined;
    // (Erased, takes/def.ts: in a zone it is whoever runs through his part of it.)
    const hides = d && this.rule(d.id).hides, near = !!hides && !d.man && dist(d.x, d.y, r.x, r.y) < HIDES;
    if (!d || d.side !== "d" || (d.man !== r.id && !near) || this.rings[r.id] === 2) return false;
    return (Math.imul(Math.round(d.sx * 97 + r.sx * 31 + d.sy * 13 + this.qb.sx * 7) + this.o.los * 7919, 2654435761) >>> 8) / 2 ** 24 < Math.max(d.man === r.id ? shy(d.p) : 0, hides ?? 0);
  }
  private mine(e: Ent | undefined): Player | null {
    if (!this.arc || !e || this.o.rated !== e.id) return null;
    const { surge = [], keen } = this.o;
    if (!surge.length && !keen) return e.p;
    return (this.him ??= { ...e.p, keen, a: { ...e.p.a, ...Object.fromEntries(surge.map((k) => [k, Math.max(60, A(e.p, k, 60)) + SURGE * ((e.p as Player & { solid?: boolean }).solid ? SOLID.surge : 1)])) } } as Player);
  }
  /** Him, with his takeover on, and as they have come to know him today. */
  private him: Player | null = null;
  /** The blocker going back (his bull), until when and how fast; and how long he has a rusher's first steps. */
  private drive = { until: -1, v: 0 };
  private burstTo = -1;
  /** And how long he is still quicker than usual out of his cut. */
  private outTo = -1;
  /** His ratings' own dice: not thrown at all for a man they give nothing, so his down is the one it always was. */
  /** The same for what he is worth on the way to the ball: a linebacker of the builder has none of it while the ball is still behind the line (`SOLID.behind`), or half his tackles are for a loss. */
  private there(e: Ent | undefined): Player | null {
    const p = this.mine(e) as (Player & { solid?: boolean }) | null;
    if (!p?.solid || SOLID.behind) return p;
    const c = this.ball.held ? this.byId.get(this.ball.held) : undefined;
    return c && c.y < SOLID.line ? null : p;
  }
  private luck(odds: number): boolean {
    return odds > 0 && this.o.rng.next() < odds;
  }
  /** He has had his one chance to shrug a rusher off. */
  private shrugged = false;
  /** Somebody has got to him already on this run. */
  private met = false;
  /** He has had his one go at this throw. */
  private batted = false;
  /** The deepest safety who can still play, or nobody (the runner is past him, or far enough gone). */
  private lastMan(c: Ent): Ent | null {
    let last: Ent | null = null;
    if (c.y < LAST.until) for (const e of this.ents) if (e.role.startsWith("S") && e.side === "d" && !e.man && !e.blk && e.stun <= 0 && e.y > c.y && (!last || e.y > last.y)) last = e;
    return last;
  }
  /** Arcade career: the lane he sees (his Vision), or null: too early, too late, or he never does. */
  lane: Lane | null = null;
  private finder: LaneFinder | null = null;
  private seeLane(c: Ent, dt: number) {
    if (this.o.rated !== c.id || !this.o.play.run || !this.arc) return;
    const far = this.rule(c.id).lane?.far;
    if (c.y > (far?.[0] ?? LANE_ENDS) || this.runT > (far?.[1] ?? 2.6)) return void (this.lane = this.finder = null);
    const vis = A(this.mine(c)!, "vis", 60);
    // (Every other step: a look is a second of the down played ahead, and a phone has a picture to draw as well.)
    this.finder ??= new LaneFinder();
    if (this.tick % 2 === 0) this.finder.look(this, c.id, FIELD_W, this.rule(c.id).lane?.sees);
    const w = this.finder.lane;
    const from = laneAfter(vis);
    this.lane = w && this.t >= (this.rule(c.id).lane?.after?.(from) ?? from) ? w : null;
    if (!w || c.y > LANE_ENDS) return;
    // Running where it is, he sets his blocks up.
    const v = Math.hypot(c.vx, c.vy);
    if (v < 2 || (c.vx * Math.sin(w.a) + c.vy * Math.cos(w.a)) / v < 0.9) return;
    const hold = dt * laneHold(vis);
    for (const e of this.ents) if (e.side === "d" && e.blk && this.t < e.shedAt && dist(e.x, e.y, c.x, c.y) < 8) e.shedAt += hold;
  }

  /** Steer the runner after the catch: −1 left … 1 right. */
  steerRun(v: number) {
    v = q2(v);
    this.rec("o", "steerRun", v);
    this.steer = clamp(v, -1.6, 1.6);
    if (Math.abs(v) > 0.05) this.steered = true;
  }

  /**
   * Steer the runner with a stick: any direction, length 0–1 (0 = let go: he
   * follows the play, then heads upfield).
   */
  steerDir(dx: number, dy: number) {
    [dx, dy] = [q2(dx), q2(dy)];
    this.rec("o", "steerDir", dx, dy);
    const m = Math.hypot(dx, dy);
    this.dirVec = m < 0.15 ? null : [dx / Math.max(1, m), dy / Math.max(1, m)];
    if (this.dirVec) this.steered = true;
  }

  /** Somebody is steering the man with the ball. */
  get steering(): boolean {
    return !!this.dirVec;
  }

  // ---- Career: a person playing one offensive player who isn't the quarterback (never on in any other game)

  /**
   * Take one back, receiver or tight end. `own` = 1: his feet are all yours (let go and he throttles down where he is);
   * 0 = route help: let go and he runs the called route.
   */
  takeOff(id: string, own = 0) {
    this.rec("o", "takeOff", id, own);
    const e = this.byId.get(id);
    if (!e || e.side !== "o" || e.role === "QB" || e.role.startsWith("OL")) return false;
    this.userOff = id;
    this.ownFeet = own === 1;
    return true;
  }
  /** His stick: any direction, length 0 to 1. */
  moveMe(dx: number, dy: number) {
    [dx, dy] = [q2(dx), q2(dy)];
    this.rec("o", "moveMe", dx, dy);
    const m = Math.hypot(dx, dy);
    this.meMove = m > 1 ? [dx / m, dy / m] : [dx, dy];
    if (m >= 0.15) this.stickUsed = true;
  }
  /** The way he is being told to go: the stick, or for a moment after the thumb comes up, the way it last pointed. */
  private stickNow(): [number, number] {
    return this.ownFeet && Math.hypot(...this.meMove) < 0.15 && this.t - this.lastMoveAt < LET_GO ? this.lastMove : this.meMove;
  }
  /**
   * Plant and cut, anywhere on the field, the way the stick is pointing. What it's worth is what you sold: a corner who
   * has been running with you one way for half a second has to turn his hips, one you've been dancing in front of
   * doesn't. On the mark where the route breaks, the way the route breaks, the quarterback is throwing it on time too.
   * Pressed a beat before the stick turns, it waits for the turn. With the stick still straight ahead after that it's a
   * head fake: the man may lean, he barely breaks stride, and the next cut is the one that gets him. With route help on, a press just before the mark sharpens the break he makes himself.
   */
  cut() {
    this.rec("o", "cut");
    this.cutAt = this.t;
    const e = this.userOff ? this.byId.get(this.userOff) : undefined;
    if (!e || !this.ownFeet || this.phase !== "live" || this.cutCd > 0 || this.meDown > 0) return false;
    this.cutCd = 0.5;
    // (He has just made it without: too late for that one, and no second one.)
    if (this.o.ownCuts && this.t - this.softAt < 0.3) return true;
    const [dx, dy] = this.stickNow();
    const m = Math.hypot(dx, dy);
    if (m < 0.15 || (dx * this.stem[0] + dy * this.stem[1]) / m > 0.88) {
      this.cutWait = CUT_WAIT;
      return true;
    }
    this.plant(e, dx / m, dy / m);
    return true;
  }
  private plant(e: Ent, ux: number, uy: number) {
    this.cutWait = 0;
    const cos = ux * this.stem[0] + uy * this.stem[1];
    const spam = this.cutHeat * 0.55;
    this.cutHeat += 1;
    if (cos > 0.88) {
      // The head fake: does the man on him lean?
      const fake = this.rule(e.id).fake;
      for (const d of this.ents) {
        if (d.side !== "d" || d.stun > 0 || d.blk || dist(d.x, d.y, e.x, e.y) > 5 || (d.man !== e.id && dist(d.x, d.y, e.x, e.y) > 3.5)) continue;
        const is = { chance: clamp(0.42 + (A(e.p, "rte", 65) - A(d.p, "awr", 68)) * 0.012 - spam * 0.4 + (this.stemT > 0.4 ? 0.1 : -0.15), 0.05, 0.85), time: 0.55, far: 0.4, keep: 0.92 };
        const to = fake?.(is, this.ctx(e)) ?? is;
        if (this.o.rng.next() < to.chance) {
          [d.jumpT, d.jumpD] = [to.time, to.far];
          this.say(`lean:${e.id}:${d.id}`);
        }
      }
      const keeps = fake?.({ chance: 0, time: 0, far: 0, keep: 0.92 }, this.ctx(e)).keep ?? 0.92;
      e.vx *= keeps;
      e.vy *= keeps;
      this.say("cut:fake");
      return;
    }
    // He plants: how much speed he carries through it is his agility and his feet.
    const own = this.mine(e);
    const keep = clamp(0.5 + (A(e.p, "agi", 70) - 70) * 0.012 + (A(e.p, "rte", 65) - 65) * 0.006 + (own ? FEET.keep(own) : 0), 0.35, own ? 0.97 : 0.92);
    if (own) this.outTo = this.t + FEET.outFor;
    const sharp = clamp((1 - cos) / 1.2, 0, 1);
    const v = Math.hypot(e.vx, e.vy) * (1 - sharp * (1 - keep));
    [e.vx, e.vy] = [ux * v, uy * v];
    this.breakNow(e, ux, uy, sharp, (this.stemT >= 0.5 ? 0.35 : this.stemT < 0.28 ? -0.5 : 0) - spam, this.o.ownCuts ? OWN_CUT.worth[((off) => (off <= OWN_CUT.perfect ? 0 : off <= OWN_CUT.good ? 1 : 2))(Math.abs(this.cutAt - this.turnedAt))]! : 0);
  }
  /** The break itself, by his own feet: is it the one on the drawing, and what does it do to the man on him? */
  private breakNow(e: Ent, ux: number, uy: number, sharp: number, extra: number, /** Worth more, where coach drew nothing. */ own = 0) {
    const route = this.routeOf(e);
    let onTime = false;
    if (route) {
      for (let i = Math.max(0, e.wp - 1); i <= Math.min(e.wp, route.pts.length - 1); i++) {
        const b = this.wpAt(e, route, i);
        if (dist(e.x, e.y, b[0], b[1]) > 2) continue;
        // Which way does the drawing go from here? (A route that sits turns back to the quarterback.)
        const c = i + 1 < route.pts.length ? this.wpAt(e, route, i + 1) : ([this.qb.x, this.qb.y] as [number, number]);
        const m = dist(b[0], b[1], c[0], c[1]) || 1;
        if ((ux * (c[0] - b[0]) + uy * (c[1] - b[1])) / m > 0.6) {
          onTime = true;
          e.wp = Math.max(e.wp, i + 1);
        }
      }
    }
    if (onTime) this.onTimeAt = this.t;
    this.say(onTime ? "cut:perfect" : extra > 0 ? "cut:good" : "cut:none");
    for (const d of this.ents) {
      if (d.side !== "d" || d.stun > 0 || d.blk || d.pose === "rush") continue;
      const gap = dist(d.x, d.y, e.x, e.y);
      if (d.man === e.id ? gap > 5.5 : gap > 3.2 || !!d.man) continue;
      const worth = extra + (onTime ? 0.45 : own) - (d.man === e.id ? 0 : 0.35);
      this.battle(e, d, sharp, this.stem[0], this.stem[1], this.rule(e.id).cut?.(worth, this.ctx(e)) ?? worth);
    }
    this.stem = [ux, uy];
    this.stemT = 0;
  }
  /** Call for the ball. The quarterback looks your way next; whether he throws it is up to what he sees there. */
  callBall() {
    this.rec("o", "callBall");
    if (!this.userOff || this.phase !== "live" || this.t - this.callAt < 1.1) return false;
    this.callAt = this.t;
    this.callOdds = this.open[this.userOff] ?? 0;
    this.say(`call:${this.userOff}`);
    // Everybody else hears it too: a zone defender in the area takes a step his way.
    const e = this.byId.get(this.userOff) as Ent;
    for (const d of this.ents) if (d.side === "d" && !d.man && d.pose !== "rush" && d.stun <= 0 && d.beat <= 0 && dist(d.x, d.y, e.x, e.y) < 7) this.go(d, e.x, e.y, d.top, 0.12);
    return true;
  }
  /** Can he throw a block right now (a run, a teammate with the ball, or a pass he stayed in on)? */
  get blocking(): boolean {
    const e = this.userOff ? this.byId.get(this.userOff) : undefined;
    if (!e || (this.phase !== "run" && this.phase !== "live") || this.ball.held === e.id || this.runner === e) return false;
    return this.phase === "run" || (this.o.play.kind !== "run" && !this.routeOf(e));
  }
  /** The man he should block: whoever threatens the ball most from where he can get to him. */
  blockMan(): Ent | null {
    const e = this.userOff ? this.byId.get(this.userOff) : undefined;
    if (!e || !this.blocking) return null;
    const held = e.eng ? this.byId.get(e.eng) : undefined;
    if (held && held.blk === e.id) return held;
    const car = this.carrier();
    const at = car ?? this.qb;
    let best: Ent | null = null;
    let bs = 99;
    for (const x of this.ents) {
      if (x.side !== "d" || x.blk || x.stun > 0 || x.immune > this.t || (!car && !this.rushes(x))) continue;
      const de = dist(e.x, e.y, x.x, x.y);
      if (de > 13 || x.y < at.y - 4) continue;
      const score = de + 0.35 * dist(x.x, x.y, at.x, at.y) - (x.man === e.id ? 3 : 0) + (x.mark && !x.free ? 6 : 0);
      if (score < bs) [best, bs] = [x, score];
    }
    return best;
  }
  /**
   * BLOCK. Before contact: throw the block. Pressed as the man gets to you (about a yard and a half) it's locked on;
   * pressed from too far you lunge at air. Once you have him each press in rhythm is a drive: it holds him longer and
   * moves him, and a man you fitted cleanly can end up on his back.
   */
  block() {
    this.rec("o", "block");
    const e = this.userOff ? this.byId.get(this.userOff) : undefined;
    if (!e || !this.blocking || this.blockCd > 0 || this.meDown > 0) return false;
    const held = e.eng ? this.byId.get(e.eng) : undefined;
    if (held && held.blk === e.id && this.t < held.shedAt) {
      this.blockCd = 0.3;
      const edge = A(e.p, "rbk", 58) - A(held.p, "rsh", 56);
      held.shedAt += clamp(0.24 + edge * 0.004, 0.12, 0.4) * Math.pow(0.86, this.drives);
      this.drives++;
      this.say(`drive:${held.id}`);
      if (this.drives >= 2 && this.fitQ === 2 && this.o.rng.next() < clamp(0.1 + (A(e.p, "str", 62) - A(held.p, "str", 65)) * 0.005 + edge * 0.004, 0.03, 0.35)) {
        held.blk = undefined;
        held.stun = 1.7;
        e.eng = undefined;
        this.say(`pancake:${held.id}`);
      }
      return true;
    }
    this.blockCd = 0.45;
    const d = this.near(e, 2.6);
    const gap = d ? dist(d.x, d.y, e.x, e.y) : 9;
    if (!d || gap > 2.3) {
      e.vx *= 0.4;
      e.vy *= 0.4;
      this.blockCd = 0.6;
      this.say("whiff");
      return false;
    }
    this.lockOn(e, d, gap <= 1.75 ? 2 : 1);
    return true;
  }
  /** Go low: he's out of the play for a beat, and so are you. Miss and only you are. */
  chop() {
    this.rec("o", "chop");
    const e = this.userOff ? this.byId.get(this.userOff) : undefined;
    if (!e || !this.blocking || this.meDown > 0 || e.eng) return false;
    const d = this.near(e, 2.2);
    this.meDown = 1.1;
    const hit = !!d && this.o.rng.next() < clamp(0.68 + (A(e.p, "rbk", 58) - A(d.p, "agi", 70)) * 0.01 - Math.max(0, dist(d.x, d.y, e.x, e.y) - 1.4) * 0.3, 0.25, 0.92);
    if (d && hit) {
      d.stun = 1.5;
      this.say("block", `myblock:${d.id}`, `chop:${d.id}`);
    } else this.say("whiff");
    return hit;
  }
  /** The nearest man worth blocking inside `r` yards. */
  private near(e: Ent, r: number): Ent | undefined {
    return this.ents
      .filter((d) => d.side === "d" && !d.blk && d.stun <= 0 && d.immune <= this.t && dist(e.x, e.y, d.x, d.y) <= r && (this.phase === "run" || this.rushes(d)))
      .sort((a, b) => dist(e.x, e.y, a.x, a.y) - dist(e.x, e.y, b.x, b.y))[0];
  }
  /** Locked onto a man: 2 = fitted clean, 1 = got a piece, 0 = ran into him without throwing the block. */
  private lockOn(e: Ent, d: Ent, q: number) {
    const pass = this.phase === "live" && this.o.play.kind === "pass";
    d.blk = e.id;
    e.eng = d.id;
    [this.drives, this.fitQ] = [0, q];
    const [mine, his] = pass ? [A(e.p, "pbk", 55), Math.max(A(d.p, "bli", 60), A(d.p, "prf", 55), A(d.p, "prp", 55))] : [A(e.p, "rbk", 58), A(d.p, "rsh", 56)];
    d.shedAt = this.t + clamp((pass ? 1.25 : 1.35) + [this.ownFeet ? -0.35 : 0, 0.15, 0.7][q]! + (mine - his) * (pass ? 0.02 : 0.03) + this.o.rng.normal() * 0.3 + this.ease * 0.3 + this.pk(e, pass ? "pblock" : "rblock") - this.pk(d, "shed"), 0.4, 3.6) + (this.mine(e) ? (pass ? HOLD.pass(this.mine(e)!) : HOLD.run(this.mine(e)!)) : 0);
    this.fire(e, pass ? "pblock" : "rblock");
    e.pose = "block";
    this.say("block", `myblock:${d.id}`, `fit:${q}`);
    const wide = q > 0 ? this.rule(e.id).wide : undefined;
    if (wide) {
      // One block, two men: the one right beside him runs into it as well.
      const next = this.ents.filter((x) => x.side === "d" && x !== d && !x.blk && x.stun <= 0 && dist(x.x, x.y, d.x, d.y) <= wide.yards).sort((a, b) => dist(a.x, a.y, d.x, d.y) - dist(b.x, b.y, d.x, d.y))[0];
      if (next) (next.stun = wide.secs), this.say(`myblock:${next.id}`), this.takeSaid(`wide:${e.id}:${next.id}`);
    }
    if (q > 0) this.flatten(e, d, pass, q);
  }
  /** Arcade career: he puts the man he got to on his back (his blocking). */
  private flatten(e: Ent, d: Ent, pass: boolean, fit: number) {
    if (!this.mine(e)) return;
    const odds = HOLD.flat(this.mine(e)!, pass), flat = this.rule(e.id).flat;
    if (!this.luck(flat?.(odds, { fit }, this.ctx(e)) ?? odds)) return;
    // (And he is free for the next one.)
    if (flat) this.blockCd = 0.1;
    [d.blk, d.stun, e.eng] = [undefined, 1.7, undefined];
    this.say(`pancake:${d.id}`);
  }

  /** His next break: where it is and how many seconds away at the speed he's going (null = no break left). */
  nextBreak(): { x: number; y: number; eta: number } | null {
    const e = this.userOff ? this.byId.get(this.userOff) : undefined;
    const route = e ? this.routeOf(e) : null;
    if (!e || !route || e.done || e.wp >= route.pts.length) return null;
    const [x, y] = this.wpAt(e, route, e.wp);
    return { x, y, eta: dist(e.x, e.y, x, y) / Math.max(2, e.top * 0.94) + Math.max(0, e.slow) };
  }

  // ---- a person on defense (side "d" inputs)

  /** Take control of a defender: any of the eleven. A lineman you control still has to beat his blocker. */
  control(id: string) {
    this.rec("d", "control", id);
    const e = this.byId.get(id);
    if (!e || e.side !== "d") return false;
    this.userDef = id;
    this.defMove = [0, 0];
    return true;
  }

  // ---- Career: the moves of one defender, or of a quarterback on a run

  /** Travels With Him (takes/def.ts): may he pick his man now? */
  get travels(): boolean {
    return this.phase === "pre" && !!this.userDef && !!this.rule(this.userDef).travels;
  }
  /** Before the snap: this receiver is his, all over the field. He walks over to him, and nobody takes the place he leaves. */
  travel(id: string) {
    this.rec("d", "travel", id);
    if (!this.travels) return false;
    return this.goesWith(id);
  }
  private goesWith(id: string): boolean {
    const e = this.byId.get(this.o.take!.by), r = this.byId.get(id);
    if (!e || !r || r.side !== "o" || !this.targets.includes(r)) return false;
    e.man = r.id;
    [e.x, e.y] = [clamp(r.x + (r.x < MID ? 0.6 : -0.6), 1, FIELD_W - 1), Math.max(e.y > 9 ? 7 : 5.5, r.y + 5)];
    [e.sx, e.sy, e.walked] = [e.x, e.y, true];
    this.takeMemo["travels"] = 1;
    this.takeSaid(`travels:${e.id}:${r.id}`);
    return true;
  }

  /** This man is a career player: his own moves are on. */
  own(id: string) {
    this.rec("d", "own", id);
    this.solo = id;
  }
  /** Who has hold of him right now, in any of the three ways a man can be blocked here. */
  get lockedBy(): Ent | undefined {
    if (this.mirrorArc) return this.mirrorArc.locked ? this.byId.get(this.mirrorArc.locked) : undefined;
    const e = this.hero && this.hero === this.userDef ? this.byId.get(this.hero) : undefined;
    if (!e || e.stun > 0 || (this.phase !== "live" && this.phase !== "run")) return undefined;
    if (e.blk && this.t < e.shedAt) return this.byId.get(e.blk);
    if (this.t < this.stallT) return this.ents.filter((x) => x.side === "o" && x.role !== "QB").sort((a, b) => dist(a.x, a.y, e.x, e.y) - dist(b.x, b.y, e.x, e.y))[0];
    const b = e.mark && !e.free && e.pose === "rush" && this.phase === "live" ? this.byId.get(e.mark) : undefined;
    return b && dist(b.x, b.y, e.x, e.y) < 1.6 ? b : undefined;
  }
  /**
   * How the man blocking him is set, which is the tell: 0 = back on his heels (run him over), 1 = overset to the outside
   * (cross his face inside), 2 = square and leaning (run around him). It changes every beat and after every move.
   */
  get tellNow(): 0 | 1 | 2 {
    if (this.mirrorArc) return this.mirrorArc.tell;
    const e = this.hero ? this.byId.get(this.hero) : undefined;
    const beat = Math.floor(Math.max(0, (this.seenT ?? this.t) - this.moveAt) / 0.95);
    const h = Math.imul(Math.round((e?.sx ?? 0) * 31 + this.o.los * 7 + this.qb.p.ovr) + beat * 73 + this.moveN * 191 + 17, 2654435761) >>> 0;
    return ((h >>> 9) % 3) as 0 | 1 | 2;
  }
  /** A move on the man blocking him: 0 bull, 1 inside, 2 speed. The right answer to how he's set gets off the block fast. */
  rushMove(k: number) {
    this.rec("d", "rushMove", k);
    const e = this.hero ? this.byId.get(this.hero) : undefined;
    const b = this.lockedBy;
    if (!e || !b || this.shedCd > 0) return false;
    const p = this.mine(e);
    if (p && this.tellNow !== k && this.o.rng.next() < RUSH.fix(p)) k = this.tellNow;
    const right = this.tellNow === k;
    const run = this.phase === "run";
    const mine = run ? A(e.p, "rsh", 62) : k === 0 ? A(e.p, "prp", 60) : k === 1 ? A(e.p, "prf", 60) * 0.6 + A(e.p, "agi", 70) * 0.4 : A(e.p, "prf", 60) * 0.7 + A(e.p, "acc", 70) * 0.3;
    const gain = right ? clamp(0.6 + (mine - A(b.p, run ? "rbk" : "pbk", 70)) * 0.018 + this.pk(e, "rushWin") * 0.3 + (e.ab === "wrecker" ? 0.2 : 0), 0.3, 1.2) : -0.15;
    const more = !p ? 0 : !right ? Math.min(0.15, RUSH.forgive(p)) : run ? RUSH.shed(p) : k === 0 ? RUSH.bull(p) : RUSH.past(p);
    const wait = right ? 0.42 : Math.max(0.3, 0.7 - (p ? RUSH.again(p) : 0)), his = this.rule(e.id), to = his.swipe?.({ move: k, right, run, gain, wait }, this.ctx(e)) ?? { gain, wait };
    this.shedCd = to.wait;
    this.moveN++;
    this.moveAt = this.t;
    // (An edge rusher's ratings aren't counted here, `rated`: his takeover is what pushes.)
    if ((p || his.bull) && right && k === 0) this.drive = { until: this.t + RUSH.driveFor * (his.bull?.long ?? 1), v: (RUSH.drive(p ?? e.p) / RUSH.driveFor) * (his.bull?.hard ?? 1) };
    if (e.blk) e.shedAt -= to.gain + more;
    else if (this.t < this.stallT) this.stallT -= to.gain + more;
    // (Hands off, he fights on the line's own clock, which runs longer.)
    else e.winAt = (e.winAt ?? 3) - to.gain * 1.1 - more;
    this.say(right ? `won:${e.id}:${k}` : `stuffed:${e.id}`);
    if (right) this.earn("d", EARN.rush);
    if (right) this.say("shed");
    return right;
  }
  /** Seconds until this receiver's next real break (99 = he has none left), and how long since his last one. */
  private toBreak(r: Ent): number {
    const route = this.routeOf(r);
    if (!route || r.done || r.wp >= route.pts.length) return 99;
    const last = r.wp >= route.pts.length - 1;
    if (last && route.end !== "sit") return 99;
    const [x, y] = this.wpAt(r, route, r.wp);
    return dist(r.x, r.y, x, y) / Math.max(2, r.top * 0.94);
  }
  /** What's left of the called route from where he is (for drawing). */
  guide(e: Ent): [number, number][] {
    const route = this.routeOf(e);
    if (!route || e.wp >= route.pts.length) return [];
    const out: [number, number][] = [[e.x, e.y]];
    for (let i = e.wp; i < route.pts.length; i++) out.push(this.wpAt(e, route, i));
    return out;
  }
  /** Is he about to break, or just breaking? (For the scripted thumb.) */
  breaking(r: Ent): boolean {
    return this.toBreak(r) < 0.36 && !(this.routeOf(r)?.double && r.wp === 0);
  }
  /** Where the drawing goes after his next mark (back at the quarterback when it sits there). */
  legAfter(e: Ent): [number, number] {
    const route = this.routeOf(e);
    return route && e.wp + 1 < route.pts.length ? this.wpAt(e, route, e.wp + 1) : [this.qb.x, this.qb.y];
  }
  /**
   * JUMP. In man: guess the break. Right (he's about to make it, or just did) and you're sitting on the route with
   * the ball coming to you; wrong and he runs by you. In a zone: break on the man the quarterback is looking at. If the
   * ball goes there you're on it as it leaves his hand; if it doesn't you've left your grass open.
   */
  jumpRoute() {
    this.rec("d", "jumpRoute");
    const e = this.hero && this.hero === this.userDef ? this.byId.get(this.hero) : undefined;
    if (e && this.seenT !== null && this.phase === "air" && this.seenT < this.thrownAt && this.jumpCd <= 0 && !this.rushes(e) && e.stun <= 0) {
      // Online: he had gone before the ball left; it only got here now. If he read the right man, he is on it.
      const air = this.ball.air;
      this.jumpCd = 1.8;
      if (!air || (e.man ? e.man !== air.to : dist(e.x, e.y, air.x1, air.y1) > 10)) return false;
      [e.react, e.beat, e.trailT, e.jumpT, e.jumpD] = [0, 0, 0, 1, 0.9];
      this.jumpHit = true;
      this.earn("d", EARN.jump);
      this.say(`jumpgo:${e.id}`);
      return true;
    }
    if (!e || this.phase !== "live" || this.jumpCd > 0 || this.rushes(e) || e.stun > 0) return false;
    this.jumpCd = 1.8;
    const r = e.man ? this.byId.get(e.man) : this.targets.filter((x) => dist(x.x, x.y, e.x, e.y) < (x.id === this.eyes ? 15 : 10) + (this.mine(e) && e.role.startsWith("S") ? COVER.range(this.mine(e)!) : 0)).sort((a, b) => dist(a.x, a.y, e.x, e.y) - (a.id === this.eyes ? 6 : 0) - (dist(b.x, b.y, e.x, e.y) - (b.id === this.eyes ? 6 : 0)))[0];
    if (!r) return false;
    if (e.man) {
      const ok = this.toBreak(r) < 0.42 || (r.slow > 0 && r.wp > 0);
      const double = !!this.routeOf(r)?.double && r.wp === 0;
      if (!ok || double) {
        const own = this.mine(e);
        if (own && this.luck(COVER.sees(own))) return false;
        // He guessed, and the man kept going.
        e.beat = 0.55;
        [e.bdx, e.bdy] = [0, -0.7];
        [e.trailT, e.trailD] = [1.4, 1.8];
        this.say(`burned:${e.id}`);
        return false;
      }
    }
    this.jumpGo = 0.95 * (this.rule(e.id).leap?.long ?? 1);
    this.jumpTo = r.id;
    [e.beat, e.trailT] = [0, 0];
    this.say(`jumpgo:${e.id}`);
    return true;
  }
  /** A quarterback on a run with a read: pull it out of the back's belly and go. Only until he has let it go. */
  get canKeep(): boolean {
    return !!this.readMan && this.phase === "run" && !!this.runner && this.runner !== this.qb && this.ball.held === this.qb.id;
  }
  keep() {
    this.rec("o", "keep");
    if (!this.canKeep) return false;
    this.runner = undefined;
    this.scramble = true;
    this.steered = true;
    this.runT = 0.5;
    // Away from where the back was going, until he steers.
    const side = (this.o.play.run?.aim[0] ?? MID) >= MID ? -1 : 1;
    this.dirVec = [side * 0.78, 0.63];
    this.say("scramble", this.crash ? "read:right" : "read:wrong");
    // Whoever was chasing the back has to find the ball again. The end who stayed home doesn't.
    if (this.crash) {
      // The end has run himself out of it, and the line is still blocking for a run that isn't there.
      const end = this.readMan ? this.byId.get(this.readMan) : undefined;
      if (end) Object.assign(end, { pose: "cover" as Pose, beat: 1.1, bdx: -side, bdy: -0.35 });
      for (const d of this.ents) if (d.side === "d" && d.blk) d.shedAt += 1;
    }
    for (const d of this.ents) if (d.side === "d" && !d.blk && !(d.id === this.readMan && !this.crash)) [d.readAt, d.free] = [Math.max(d.readAt, this.t + clamp((d.id === this.readMan ? 1.3 : this.crash ? 1.15 : 0.6) - (A(d.p, "awr", 68) - 70) * 0.012, 0.4, 1.6)), d.id === this.readMan ? false : (d.free ?? false)];
    return true;
  }
  /** Set up the read: the end away from the run is left alone, and he has already made up his mind. */
  private setRead() {
    const run = this.o.play.run;
    if (this.solo !== this.qb.id || !run || run.carrier === "QB" || run.toss || run.delay || this.o.play.form === "heavy" || this.mover) return;
    const end = this.role("d", run.aim[0] >= MID ? "DL0" : "DL3");
    const b = end?.mark ? this.byId.get(end.mark) : undefined;
    if (!end) return;
    this.readMan = end.id;
    this.crash = this.o.rng.next() < 0.5;
    if (b) b.eng = undefined;
    end.blk = undefined;
    delete end.mark;
    end.free = true;
    // Nobody blocks him: that's what makes him the read. The tackle goes up to the next level instead.
    end.immune = this.t + 2.5;
    // Everyone else is waiting to see who has it as well.
    for (const d of this.ents) if (d.side === "d" && d !== end) d.blk ? (d.shedAt += 0.35) : (d.readAt += 0.35);
    end.readAt = this.crash ? 0 : 99;
  }

  /** The defender's stick: any direction, length 0–1. */
  moveDef(dx: number, dy: number) {
    [dx, dy] = [q2(dx), q2(dy)];
    this.rec("d", "moveDef", dx, dy);
    const m = Math.hypot(dx, dy);
    this.defMove = m > 1 ? [dx / m, dy / m] : [dx, dy];
  }

  /**
   * Switch to the defender nearest the ball (where it will come down, if it's in the air).
   * `auto` is the screen switching for you when the ball goes somewhere: it only switches when
   * another defender is clearly closer than the one you have.
   */
  switchDef(auto = 0) {
    this.rec("d", "switchDef", auto);
    const air = this.ball.air;
    const c = this.carrier();
    const [fx, fy] = air ? [air.x1, air.y1] : c ? [c.x + c.vx * 0.4, c.y + c.vy * 0.4] : [this.ball.x, this.ball.y];
    const cur = this.userDef ? this.byId.get(this.userDef) : undefined;
    let best: Ent | null = null;
    let bd = 1e9;
    for (const e of this.ents) {
      if (e.side !== "d" || e.id === this.userDef || e.stun > 0 || e.role.startsWith("DL")) continue;
      const d = dist(e.x, e.y, fx, fy);
      if (d < bd) [best, bd] = [e, d];
    }
    if (!best) return false;
    if (auto && cur && cur.stun <= 0 && dist(cur.x, cur.y, fx, fy) < bd + 1.5) return false;
    this.userDef = best.id;
    this.defMove = [0, 0];
    if (this.arc) [this.jumpGo, this.jumpHit, this.wrapT, this.lungeT, this.ballGo, this.loadT] = [0, false, 0, 0, null, 0];
    this.stallT = 0;
    this.events.push("switch");
    return true;
  }

  /** Dive at the ball carrier: a longer reach and a surer tackle if it lands, flat on the turf if it doesn't. */
  lunge() {
    this.rec("d", "lunge");
    if (!this.userDef || this.lungeCd > 0) return false;
    if (this.arc) {
      if (this.pressAt() === null) return false;
      this.lungeCd = 1.25;
      if (this.phase === "run") {
        // Loading up: seen by the runner, and it can still be called off.
        this.loadT = Math.max(DT, ARC.load - (this.t - (this.pressAt() ?? this.t)));
        this.events.push("load");
        return true;
      }
    }
    this.lungeT = 0.28;
    this.lungeAt = this.t;
    this.lungeCd = 1.1;
    this.events.push("lunge");
    return true;
  }

  /**
   * Go for the strip: for 0.4 s your defender punches at the ball instead of wrapping up. If he gets the runner
   * down while doing it, the ball comes out far more often (his tackling against the runner's ball security);
   * but an arm tackle misses much more than a real one, and a miss leaves him on the ground. A gamble for when
   * you need the ball back, with the same wait afterwards as a dive.
   */
  strip() {
    this.rec("d", "strip");
    if (!this.userDef || this.lungeCd > 0 || this.phase !== "run") return false;
    this.stripT = 0.4;
    this.lungeCd = 1.3;
    this.events.push("strip");
    return true;
  }

  /**
   * Play the ball while it's in the air. Your defender breaks for the spot on his own (you don't have to steer),
   * so what matters is how soon you saw it and where you were standing. Two ways to play it:
   *   swat (0): knock it down. The safe one: if he gets there, it's very likely incomplete.
   *   pick (1): go for the interception. If he beats the receiver to the spot he usually comes down with it;
   *             if he doesn't, he has taken himself out of the play and the catch is nearly free.
   */
  playBall(pick = 0) {
    this.rec("d", "playBall", pick ? 1 : 0);
    if (!this.userDef || !this.ball.air) return false;
    if (this.arc) {
      // Timed, like the catch: a press in the last half second is the one that counts, and the first of those.
      const at = this.pressAt();
      if (this.ballAt >= 0 || at === null || this.early.d > 1) return false;
      // One press too soon is free. A second and he has left his feet: that was his jump for this ball.
      if (this.ball.air.dur - this.ball.air.t + (this.t - at) > 0.5) {
        this.early.d++;
        return false;
      }
      this.ballAt = at;
    }
    this.ballGo = pick ? "pick" : "swat";
    this.events.push("swat");
    return true;
  }
  /**
   * The offense's answer to playBall: tell your receiver to go and get it. Pressed in the last half second before the
   * ball arrives, he attacks it: better hands, and a defender is less likely to come down with it. A press before
   * that is simply too soon and doesn't count against you (Dec 23, 2026: it used to use up the one press you get, so
   * an eager thumb was told "too early" and then couldn't do anything). The first press inside the window is the
   * one that counts, so mashing gets a good catch at best and a timed press gets the perfect one. Never pressing
   * costs nothing: the catch is rolled exactly as before.
   */
  grab(kind: 0 | 1 | 2 | 3 = 0) {
    if (kind) this.rec("o", "grab", kind);
    else this.rec("o", "grab");
    if (!this.ball.air || this.grabAt >= 0) return false;
    const at = this.arc ? this.pressAt() : this.t;
    if (at === null) return false;
    if (this.ball.air.dur - this.ball.air.t + (this.t - at) > 0.5) {
      // (Arcade: one press too soon is free, as ever. Hammering it is not: his timing is gone for this ball.)
      if (this.arc && ++this.early.o > 2) this.grabAt = 0;
      return false;
    }
    this.grabAt = at;
    this.grabKind = kind;
    this.events.push("grab");
    return true;
  }
  /** The ball is in the air to a man who was showing green when it left: it's his, no fight needed. */
  /** The catch he has just pressed, once the thumb has said how. Only right after it: the moment itself was the press. */
  grabAs(kind: Hands): boolean {
    this.rec("o", "grabAs", kind);
    if (!this.ball.air || this.grabAt < 0 || this.t - this.grabAt > 0.24) return false;
    this.grabKind = kind;
    return true;
  }
  get catchIsOpen() {
    return (this.ball.air?.promise ?? 0) >= PROMISE[2];
  }
  /** The old name for playBall(0). */
  swat() {
    return this.playBall(0);
  }

  /** Fight off the blocker who has you: each press takes time off how long he holds you. */
  shed() {
    this.rec("d", "shed");
    if (!this.userDef || this.t >= this.stallT || this.shedCd > 0) return false;
    // A rhythm, not a mash: each move takes a beat to throw.
    this.shedCd = 0.33;
    this.stallT -= 0.3;
    this.events.push("shed");
    return true;
  }

  /** What the one action button does right now for a person on defense. */
  /** Online, on the phone that only watches the down: the action button comes from the phone running it. */
  mirrorAct: "shed" | "swat" | "hit" | null = null;
  get defAction(): "shed" | "swat" | "hit" {
    if (this.mirrorAct) return this.mirrorAct;
    return this.t < this.stallT || this.lockedBy ? "shed" : this.ball.air ? "swat" : "hit";
  }

  /** The player with the ball in his hands on a run or after a catch (the designed runner before the handoff). */
  carrier(): Ent | undefined {
    if (this.phase !== "run") return undefined;
    return this.runner && this.ball.held === this.qb.id ? this.runner : this.ball.held ? this.byId.get(this.ball.held) : undefined;
  }
  private hasBall() {
    return this.phase === "run" && (this.scramble || this.ball.held !== this.qb.id || (this.runner === this.qb && this.t >= (this.o.play.run?.delay ?? 0)));
  }

  /** Juke: a hard step left (−1) or right (1). Makes a tackler in front miss more often; agility and elusiveness decide how much. */
  juke(dir: number) {
    // (Arcade: 0 = he hits the brakes and lets the man run by.)
    dir = this.arc && dir === 0 ? 0 : dir < 0 ? -1 : 1;
    this.rec("o", "juke", dir);
    if (this.arc) return this.makeMove("juke", dir);
    if (!this.hasBall() || this.moveCd > 0) return false;
    this.jukeDir = dir < 0 ? -1 : 1;
    this.jukeT = 0.24;
    // Quick-twitch players can string moves together.
    this.moveCd = clamp(1.15 - (A(this.carrier()?.p, "agi", 70) - 70) * 0.018, 0.6, 1.3) * (this.carrier()?.ab === "ankle" ? 0.7 : 1);
    // Defenders closing in front of him can bite on it and lose a step.
    const c = this.carrier();
    if (c)
      for (const e of this.ents) {
        if (e.side !== "d" || e.stun > 0 || e.blk || e.y < c.y - 1) continue;
        // Too far away to care, or already on him.
        const gap = dist(e.x, e.y, c.x, c.y);
        if (gap > 2.6 || gap < 1.15) continue;
        const bite = clamp(0.06 + (A(c.p, "elu", 65) - (A(e.p, "tak", 68) + A(e.p, "pur", 68)) / 2) * 0.022 + (A(c.p, "agi", 70) - 75) * 0.012 + (c.ab === "ankle" ? 0.12 : 0), 0.03, 0.85);
        if (this.o.rng.next() < bite) {
          e.stun = 0.3;
          e.vx = -this.jukeDir * e.top * 0.6;
          this.events.push("ankles");
          if (c.ab === "ankle") this.star(c);
        }
      }
    this.events.push("juke");
    return true;
  }

  /**
   * Give yourself up. A quarterback slides: down where he is, no hit. Anyone
   * else dives forward for the last couple of yards and is down where he lands.
   */
  plunge() {
    this.rec("o", "plunge");
    const c = this.carrier();
    if (!c || !this.hasBall() || this.diveT > 0) return false;
    if (c === this.qb && !(this.runner === c && c.y < 2)) {
      this.finish({ kind: "run", yards: Math.round(c.y), air: 0, target: c.id, td: false, note: "Slides" });
      return true;
    }
    this.diveT = 0.3;
    this.events.push("dive");
    return true;
  }

  /**
   * Spin: a full turn through contact. For 0.42 s a tackler from ANY side is much more likely to slide off (agility and
   * elusiveness decide how much), at the cost of some speed and a longer wait before the next move than a juke.
   * A juke beats the man in front before he arrives; a spin beats the man who is already on you.
   */
  spin() {
    this.rec("o", "spin");
    if (this.arc) return this.makeMove("spin", 1);
    const c = this.carrier();
    if (!c || !this.hasBall() || this.moveCd > 0 || this.diveT > 0) return false;
    this.spinT = 0.42;
    this.moveCd = clamp(1.4 - (A(c.p, "agi", 70) - 70) * 0.018, 0.8, 1.6) * (c.ab === "ankle" ? 0.75 : 1);
    this.events.push("spin");
    return true;
  }

  /** Lower the shoulder: slower for a moment, harder to bring down. Power decides how much. */
  truck() {
    this.rec("o", "truck");
    if (this.arc) return this.makeMove("power", 1);
    if (!this.hasBall() || this.moveCd > 0) return false;
    this.truckT = 0.45;
    this.moveCd = 1.1;
    this.events.push("truck");
    return true;
  }

  throwAway() {
    this.rec("o", "throwAway");
    if (this.phase !== "live") return;
    this.finish({ kind: "away", yards: 0, air: 0, td: false, note: "Thrown away" });
  }

  /** How far this quarterback can throw it, in yards. */
  get armRange() {
    return 30 + (A(this.qb.p, "thp", 75) - 60) * 0.85 + (this.qb.ab === "cannon" ? 5 : 0) + (this.rule(this.qb.id).range ?? 0);
  }

  /**
   * Throw to a receiver, leading him automatically. `hold` (seconds the finger
   * stayed down) picks bullet, touch or lob unless `kind` says which; `lead`
   * nudges the aim in yards.
   */
  throwTo(id: string, hold = 0, lead: [number, number] = [0, 0], kind?: ThrowKind) {
    hold = q2(hold);
    lead = [q2(lead[0]), q2(lead[1])];
    this.rec("o", "throwTo", id, hold, lead[0], lead[1], kind);
    if (this.phase !== "live") return false;
    const r = this.byId.get(id);
    if (!r || !this.targets.includes(r)) return false;
    const qb = this.qb;
    if (r.y <= (this.rule(qb.id).short?.deep ?? -99)) this.takeSaid("quick");
    if (this.rule(qb.id).calm && (this.takeMemo["hotThrow"] = this.pressure > 0.55 ? 1 : 0)) this.takeSaid("take:cold");
    const k = this.kindOf(kind ?? (hold < 0.18 ? "bullet" : hold < 0.45 ? "touch" : "lob"));
    const v = this.ballSpeed(k, r.y);
    // Where will he be when the ball gets there?
    let T = 0.5;
    let aim: [number, number] = [r.x, r.y];
    for (let i = 0; i < 4; i++) {
      aim = this.future(r, T + 0.12);
      T = Math.max(this.hangOf(r.id), dist(qb.x, qb.y, aim[0], aim[1]) / v);
    }
    aim = this.place(aim[0], aim[1]);
    return this.launch(r, aim[0] + clamp(lead[0], -4, 4), aim[1] + clamp(lead[1], -4, 4), k, 1);
  }

  /**
   * Slingshot throw. The pull points at a man: whoever it points at gets the ball, led so it meets him in stride
   * (see aimAt). Pointed at nobody, it goes to the spot and the nearest man chases it. `settle` (seconds spent
   * aiming) tightens the throw a little.
   */
  throwAt(x: number, y: number, kind: "bullet" | "lob", settle = 0.5, free = 0) {
    [x, y, settle] = [q2(x), q2(y), q2(settle)];
    if (free) this.rec("o", "throwAt", x, y, kind, settle, 1);
    else this.rec("o", "throwAt", x, y, kind, settle);
    if (this.phase !== "live" || !this.targets.length) return false;
    const a = this.aimAt(x, y, kind, !!free);
    if (free) return this.launch(a.to, a.x, a.y, a.kind, FREE_SPRAY, true);
    const aimed = a.on ? this.rule(this.qb.id).aimed : undefined;
    if (aimed !== undefined) this.takeSaid("laser");
    if (a.on && this.rule(this.qb.id).place) this.takeSaid("place");
    return this.launch(a.to, a.x, a.y, a.kind, (1.1 - 0.25 * clamp(settle / 0.3, 0, 1)) * (aimed ?? 1));
  }

  /** Where the ball meets a receiver if it leaves now: his spot when it gets there, and how long that takes. */
  /** Sees Everything (takes/def.ts): where the ball would come down if he let it go now to the man he is looking at. */
  mightLand(): [number, number] | null {
    const r = this.phase === "live" && this.eyes && this.t > 0.5 ? this.byId.get(this.eyes) : undefined;
    if (!r || r === this.qb) return null;
    const at = this.meet(r, r.y > 14 ? "lob" : "touch");
    return [at[0], at[1]];
  }
  private meet(r: Ent, kind: ThrowKind): [number, number, number] {
    const qb = this.qb;
    const v = this.ballSpeed(kind, r.y);
    let T = 0.5;
    let at: [number, number] = [r.x, r.y];
    for (let i = 0; i < 4; i++) {
      // (The phone that only watches an online down doesn't know the routes: it goes by how he's moving.)
      at = this.mirrorAct ? [r.x + r.vx * Math.min(T, 1), r.y + r.vy * Math.min(T, 1)] : this.future(r, T + 0.12);
      T = Math.max(this.rule(qb.id).hang ?? 0, dist(qb.x, qb.y, at[0], at[1]) / v);
    }
    return [at[0], at[1], T];
  }
  /** Lob underneath is a firm touch pass; only a real downfield throw gets air under it. */
  private kindFor(kind: "bullet" | "lob", d: number): ThrowKind {
    return this.kindOf(kind === "bullet" ? "bullet" : d < 24 ? "touch" : "lob");
  }

  /**
   * Who a slingshot throw goes to, and where it will land. A thumb can point much better than it can measure
   * distance (a full pull is the whole field in an inch), so the man is picked mostly by direction: the one the pull
   * points at, where he is now or where he's headed, with the length of the pull only separating two men on the same
   * line. The ball is then led to where he will be. `on` = it locked onto him; false = nobody is in that direction
   * and it goes to the spot. Screens call this every frame to draw the aim, so what's drawn is what's thrown.
   * (Dec 23, 2026: before, the ball went nearly to the spot aimed at, and aiming at a receiver where he stood sent
   * one throw in four to somebody else.)
   */
  aimAt(x: number, y: number, kind: "bullet" | "lob", free = false): { x: number; y: number; to: Ent; kind: ThrowKind; on: boolean } {
    const qb = this.qb;
    // He aims at the field: not behind himself, not past the back line, not into the stands.
    y = clamp(y, qb.y - 4, 109 - this.o.los);
    x = clamp(x, 0.8, FIELD_W - 0.8);
    const d = dist(qb.x, qb.y, x, y);
    const [ux, uy] = d > 0.01 ? [(x - qb.x) / d, (y - qb.y) / d] : [0, 1];
    let best: Ent | null = null;
    let bs = 1e9;
    let at: [number, number, ThrowKind] = [x, y, "touch"];
    for (const r of free ? [] : this.targets) {
      const k = this.kindFor(kind, dist(qb.x, qb.y, r.x, r.y));
      const m = this.meet(r, k);
      // Judge the aim against where he is, where the ball would meet him, and halfway between.
      let score = 1e9;
      for (const f of [0, 0.5, 1]) {
        const [px, py] = [r.x + (m[0] - r.x) * f - qb.x, r.y + (m[1] - r.y) * f - qb.y];
        const along = px * ux + py * uy;
        const side = Math.abs(px * uy - py * ux);
        // Behind the way he's pointing doesn't count; sideways counts in full, depth for a quarter.
        if (along > 0) score = Math.min(score, side + Math.abs(along - d) * 0.25);
      }
      if (score < bs) [best, bs, at] = [r, score, [m[0], m[1], this.kindFor(kind, dist(qb.x, qb.y, m[0], m[1]))]];
    }
    if (best && bs <= AIM_LOCK) {
      const yards = this.rule(qb.id).place;
      let [px, py] = this.place(at[0], at[1]);
      if (yards) {
        // Where the pull passes him, not where the quarterback would have put it: that side of him, a little long or short.
        const [rx, ry] = [at[0] - qb.x, at[1] - qb.y];
        const side = clamp(rx * uy - ry * ux, -yards, yards);
        const long = clamp((d - (rx * ux + ry * uy)) * 0.25, -yards * 0.8, yards * 0.8);
        [px, py] = [at[0] - uy * side + ux * long, at[1] + ux * side + uy * long];
      }
      return { x: px, y: py, to: best, kind: at[2], on: true };
    }
    // Nobody that way: it goes where it was aimed, and whoever can get nearest goes after it.
    const k = this.kindFor(kind, d);
    const T = d / this.ballSpeed(k, y);
    let near = this.targets[0] as Ent;
    let bd = 1e9;
    for (const r of this.targets) {
      const f = this.future(r, T + 0.1);
      const dd = dist(f[0], f[1], x, y);
      if (dd < bd) [near, bd] = [r, dd];
    }
    return { x, y, to: near, kind: k, on: false };
  }

  private ballSpeed(kind: ThrowKind, depth = 99) {
    const short = this.rule(this.qb.id).short;
    return this.flies(kind) * (short && depth <= short.deep ? short.speed : 1);
  }
  private flies(kind: ThrowKind) {
    return (17 + (A(this.qb.p, "thp", 75) - 60) * 0.22) * (this.qb.ab === "cannon" ? 1.07 : 1) * BALL[kind] * (this.rule(this.qb.id).speed ?? 1);
  }

  /** Under some takeovers every throw is the same one, however long he held. */
  private kindOf(k: ThrowKind): ThrowKind {
    return this.rule(this.qb.id).kind ?? k;
  }

  /** How high the ball goes (yards) on a throw this long. */
  private peakOf(kind: ThrowKind, d: number) {
    const peak = this.rule(this.qb.id).peak;
    if (peak) return peak(d);
    return kind === "bullet" ? 0.9 + d * 0.035 : kind === "touch" ? 1.6 + d * 0.09 : 2.6 + d * 0.15;
  }

  /** The least time a ball to this man is in the air. */
  private hangOf(id: string) {
    return Math.max(this.oo?.me === id ? DUEL.air : 0, this.rule(this.qb.id).hang ?? 0);
  }

  /** A takeover's ghosts (Bombs Away), the first second or so after the snap: where each deep man will be when a lob gets there, and the one best to take. Reads only. */
  foresee(): { id: string; x: number; y: number; open: boolean }[] {
    const g0 = this.rule(this.qb.id).ghosts;
    if (!g0 || this.phase !== "live" || !this.ball.held || this.t > g0.secs) return [];
    const deep = this.targets.map((r) => ({ r, at: this.meet(r, "lob") })).filter((g) => g.at[1] >= g0.deep);
    // Gold: the one with the most room, where he and they are all headed in the next second. A guess: they can still get there.
    const on = 1.6 - this.t; // (The same moment throughout, so the gold does not hop about.)
    const soon = (e: Ent): [number, number] => [e.x + e.vx * on, e.y + e.vy * on];
    let best = "", room: number = g0.room;
    for (const g of deep) {
      const [x, y] = soon(g.r);
      const near = Math.min(...this.ents.filter((d) => d.side === "d" && d.pose !== "rush").map((d) => dist(...soon(d), x, y)));
      if (near > room) [best, room] = [g.r.id, near];
    }
    return deep.map((g) => ({ id: g.r.id, x: g.at[0], y: g.at[1], open: g.r.id === best }));
  }

  /** His takeover keeps his feet in at the line: how near to it (takes/rule.ts `toes`). */
  feetIn(id: string) {
    return this.rule(id).toes;
  }
  /** Sees It First: where the men nearest to him are headed. A guess: they can still turn. */
  hunters(): { id: string; x: number; y: number }[] {
    const by = this.o.take?.by, h = this.rule(by).hunters, me = h && by ? this.byId.get(by) : undefined;
    if (!h || !me || this.result || this.ball.held !== by) return [];
    return this.ents
      .filter((d) => d.side === "d" && !d.blk && d.stun <= 0 && dist(d.x, d.y, me.x, me.y) < h.far && d.y > me.y - 1.5)
      .sort((a, b) => dist(a.x, a.y, me.x, me.y) - dist(b.x, b.y, me.x, me.y))
      .slice(0, h.men)
      .map((d) => ({ id: d.id, x: d.x + d.vx * h.secs, y: d.y + d.vy * h.secs }));
  }

  /** How far from the aim point this quarterback's throw lands, on average (yards): his accuracy at that depth, pressure, throwing on the move. */
  private spread(depth: number, kind: ThrowKind, spray: number) {
    const qb = this.qb;
    const P = qb.p;
    const accKey: AttrKey = depth < 10 ? "ths" : depth < 20 ? "thm" : "thd";
    let sigma = (0.3 + (92 - A(P, accKey, 75)) * 0.045 + depth * 0.022 + (qb.ab === "cannon" ? 0 : Math.max(0, depth - 20) * 0.03)) * (kind === "lob" ? 1.1 : 1) * spray * (qb.ab === "dime" ? 0.78 : 1);
    const own = this.mine(qb);
    if (own) sigma *= (1 - PASS.true(own, depth)) * (this.pressure > 0.55 ? 1 - PASS.calm(own) : 1) * (Math.hypot(qb.vx, qb.vy) > 2 ? 1 - PASS.move(own) : 1);
    if (this.pressure > 0.55 && !this.rule(qb.id).calm) sigma *= 1 + (0.7 - (A(P, "tup", 70) - 70) * 0.015) * (1 - this.pk(qb, "pressAcc"));
    const moving = Math.hypot(qb.vx, qb.vy) > 2;
    if (moving && qb.ab !== "escape") sigma *= 1 + (0.3 - (A(P, "tor", 70) - 70) * 0.01) * (1 - this.pk(qb, "moveAcc"));
    sigma *= 1 - (depth >= 20 ? this.pk(qb, "deepAcc") : depth < 10 ? this.pk(qb, "shortAcc") : 0);
    return Math.max(0.2, sigma * (1 - this.ease * 0.25) * (this.lit.o ? FIRE.spray : 1)) * (this.o.strict && depth < STRICT.long ? 1 + this.o.strict * STRICT.spray : 1);
  }

  /**
   * Where a defender breaking on a throw can get to. One who is between the quarterback and the catch (underneath
   * it, or sitting on the route) goes to the ball. One coming from behind the catch can't run through the receiver:
   * he arrives on the receiver's back, which is a contested catch and a tackle, not a breakup from in front. Deep
   * balls with air under them come down to whoever is there, so anyone can play those.
   */
  private contestPoint(e: Ent, x0: number, y0: number, x1: number, y1: number, kind: ThrowKind, to: string): [number, number] {
    if (y1 > 18 && kind !== "bullet") return [x1, y1];
    if (e.jumpT > 0 && e.man === to) return [x1, y1];
    const m = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [ux, uy] = [(x1 - x0) / m, (y1 - y0) / m];
    // Beaten on the break and still in trail: the best he can do is the receiver's back.
    if (e.trailT > 0 && e.man === to) return [x1 + ux * e.trailD, y1 + uy * e.trailD];
    // How far past the catch point he is, along the ball's path.
    const past = (e.x - x1) * ux + (e.y - y1) * uy;
    if (past <= 0.3) return [x1, y1];
    return [x1 + ux * BEHIND, y1 + uy * BEHIND];
  }

  /** How many times lately this offense has thrown to a first read on this route (what makes a double move work). */
  private shown(name: string) {
    return (this.o.seen ?? []).slice(0, 10).filter((id) => {
      const p = playById(id);
      return !!p?.read && p.routes[p.read]?.name === name;
    }).length;
  }

  /** How long a defender takes to see a throw and break on it. A corner sitting on the route is already going. */
  private reactOf(e: Ent, to: Ent) {
    const secs = this.reactBase(e, to) * (to.role === this.o.play.read ? 1 - this.keyed * 0.2 : 1) * (1 - this.known * ARC.known.react);
    const short = this.rule(this.qb.id).short;
    let late = short && to.y <= short.deep ? short.late : 1;
    const strict = this.o.strict ?? 0;
    if (strict && to.y < STRICT.short) late *= 1 - strict * STRICT.sooner * clamp((A(e.p, e.man === to.id ? "man" : "zon", 65) - 65) / 25, 0, 1);
    return (this.rule(e.id).react?.(secs, this.ctx(e)) ?? secs) * late;
  }
  private reactBase(e: Ent, to: Ent) {
    // The man covering the receiver is already running with him. Everyone else is reading the quarterback and has to
    // see it, plant and drive: that takes a zone defender's rating, and it is what opens the windows between zones.
    const quick = (1 - this.pk(e, "react")) * (this.lit.d ? FIRE.react : 1);
    if (e.man === to.id) return (this.mine(to) ? 1 - SHADOWED.tight(this.mine(to)!) : 1) * quick * clamp(0.29 - (A(e.p, "man") - 75) * 0.011 + this.ease * 0.08, 0.1, 0.6) * (e.ab === "hawk" ? 0.75 : 1) * (e.jumpT > 0 ? (e.jumpD > 0.6 ? 0.4 : 0.7) : 1);
    const own = this.mine(e);
    return quick * (own ? 1 - COVER.sooner(own) : 1) * clamp(0.37 - (A(e.p, "zon") - 75) * 0.011 + this.ease * 0.08, 0.16, 0.7) * (e.ab === "hawk" ? 0.75 : 1);
  }

  /**
   * Ball placement: an accurate quarterback puts it on the side away from the nearest defender (up to about two
   * thirds of a yard), so the receiver is between the ball and the man covering him. A poor one throws it at the numbers.
   */
  private place(x: number, y: number, scale = 1): [number, number] {
    const nd = this.nearestDef(x, y);
    if (!nd.e || nd.d > 3.5 || nd.d < 0.05) return [x, y];
    const depth = Math.max(0, y);
    const acc = A(this.qb.p, depth < 10 ? "ths" : depth < 20 ? "thm" : "thd", 75);
    const k = (clamp((acc - 72) / 24, 0, 1) * 0.7 * (1 - nd.d / 3.5) * scale) / nd.d;
    return [x + (x - nd.e.x) * k, y + (y - nd.e.y) * k];
  }

  private launch(r: Ent, ax: number, ay: number, kind: ThrowKind, spray: number, free = false) {
    const qb = this.qb;
    const P = qb.p;
    const v = this.ballSpeed(kind, ay);
    const range = this.armRange;
    let tx = clamp(ax, -3, FIELD_W + 3);
    let ty = ay;
    // (Sideline King, Back Line: he puts it at the line, where only his man can get it.)
    const put = this.rule(r.id).puts?.(tx, ty, this.ctx(r));
    if (put) [tx, ty] = put;
    const depth = Math.max(0, ty);
    const ease = this.ease;
    // (Jars the Ball: he is on him as he throws.)
    const him = this.o.take ? this.byId.get(this.o.take.by) : undefined, at = him && this.rule(him.id).rattles, late = !!at && him!.side === "d" && !him!.blk && him!.stun <= 0 && dist(him!.x, him!.y, qb.x, qb.y) <= at.near;
    if (late) (this.takeMemo["rattled"] = 1), this.takeSaid(`rattled:${him!.id}`);
    const sigma = this.spread(depth, kind, spray) * (late ? at!.off : 1);
    const moving = Math.hypot(qb.vx, qb.vy) > 2;
    if (this.pressure > 0.55) this.fire(qb, "pressAcc");
    if (moving) this.fire(qb, "moveAcc");
    if (depth >= 20) this.fire(qb, "deepAcc");
    if ((qb.ab === "cannon" && depth >= 25) || (qb.ab === "escape" && moving) || (qb.ab === "dime" && depth >= 12)) this.star(qb);
    tx += this.o.rng.normal() * sigma;
    ty += this.o.rng.normal() * sigma;
    // Out of his range: the ball dies short.
    const d = dist(qb.x, qb.y, tx, ty);
    if (d > range) {
      tx = qb.x + ((tx - qb.x) * range) / d;
      ty = qb.y + ((ty - qb.y) * range) / d;
    }
    const d2 = dist(qb.x, qb.y, tx, ty);
    const peak = this.peakOf(kind, d2);
    // The ring he was showing is a promise (see Ball.air.promise); a fresh look counts too when he has only just come open.
    this.thrownAt = this.t;
    const seenT = this.seenT;
    const shown = (seenT !== null ? this.shownRings.find((x) => x.t >= seenT)?.r[r.id] : undefined) ?? this.rings[r.id] ?? 0;
    const fresh = this.targets.includes(r) && !this.mirrorAct ? this.readCatch(r, kind).p : 0;
    // Free aim: judged against where he'd be if he just ran his route.
    let place = 0;
    if (free) {
      const [fx, fy] = this.future(r, d2 / v + 0.12);
      const miss = dist(tx, ty, fx, fy) / freeWindow(ty);
      place = miss <= 1 ? 2 : miss <= 2 ? 1 : 0;
    }
    const promise0 = free ? (place ? (PLACED[place] as readonly [number, number])[place === 2 ? 1 : 0] : 0) : Math.max(shown === 2 ? PROMISE[2] : shown === 1 ? PROMISE[1] : 0, fresh >= RING_OPEN ? PROMISE[2] : fresh >= RING_TIGHT ? PROMISE[1] : 0);
    const promise = this.field ? this.field.promise(r.id, this.t, promise0, this.ents.some((d) => d.man === r.id)) : promise0;
    const hang = Math.max(0.25, this.hangOf(r.id));
    this.ball.air = { x0: qb.x, y0: qb.y, x1: tx, y1: ty, t: 0, dur: Math.max(hang, d2 / v), peak: peak + (this.oo?.me === r.id ? Math.max(0, hang - Math.max(0.25, d2 / v)) * 3 : 0), to: r.id, kind, promise, ...(free ? { place } : {}) };
    const lid = this.field?.lid(r.id, this.t, this.ents.some((d) => d.man === r.id));
    if (lid) this.ball.air.lid = lid;
    this.ball.held = null;
    this.early = { o: 0, d: 0 };
    this.phase = "air";
    qb.pose = "throw";
    qb.dir = Math.atan2(tx - qb.x, ty - qb.y);
    // Defenders see it and break, each after his own reaction time.
    for (const e of this.ents) if (e.side === "d" && e.pose !== "rush") e.react = this.reactOf(e, r);
    // (Receiver against corner, a person's corner who read him right: he is with him, so he goes when the ball goes.)
    const g = this.oo?.guard && this.oo.me === r.id ? this.byId.get(this.oo.foe) : undefined;
    this.ooWith = !!g && this.oo!.said?.k === "read";
    if (g && this.ooWith) g.react = 0;
    this.events.push(`throw:${kind}`);
    return true;
  }

  // ------------------------------------------------ helpers

  /** Career: what a badge is worth to this player (0 when he doesn't have it, and always 0 outside Career). */
  private pk(e: { id: string } | undefined | null, k: string): number {
    const v = (e && this.o.perks?.[e.id]?.[k]) || 0;
    return v > 0.85 && PART.has(k) ? 0.85 : v;
  }
  private fired = new Set<string>();
  /** Career: a badge just mattered. Said once a down per badge, for the flash on the field and the list after the game. */
  private fire(e: { id: string } | undefined | null, k: string) {
    if (!e || !this.pk(e, k) || this.fired.has(e.id + k)) return;
    this.fired.add(e.id + k);
    this.events.push(`perk:${k}:${e.id}`);
  }

  private routeOf(e: Ent): Route | null {
    return (this.routes as Record<string, Route | undefined>)[e.role] ?? null;
  }

  private wpAt(e: { sx: number; sy: number }, route: Route, i: number): [number, number] {
    const pt = route.pts[Math.min(i, route.pts.length - 1)] as [number, number];
    const inward = e.sx < MID ? 1 : -1;
    // Same edge the players are held to: a point outside it could never be reached and he'd run in place.
    return [clamp(e.sx + pt[0] * inward, 2, FIELD_W - 2), e.sy + pt[1]];
  }

  /** Advance a route runner by dt (used for the real player and for predicting where he'll be). */
  private runRoute(s: { x: number; y: number; sx: number; sy: number; wp: number; slow: number; done: boolean; top: number; p: Player; ab?: Ability | null }, route: Route, dt: number) {
    if (s.done) return;
    let speed = s.top * 0.94;
    if (s.slow > 0) {
      s.slow -= dt;
      speed *= 0.5;
    }
    const n = route.pts.length;
    let [tx, ty] = this.wpAt(s, route, s.wp);
    if (s.wp >= n) {
      // Past the last point: keep going the same way.
      const [ax, ay] = n > 1 ? this.wpAt(s, route, n - 2) : [s.sx, s.sy];
      const [bx, by] = this.wpAt(s, route, n - 1);
      const m = Math.hypot(bx - ax, by - ay) || 1;
      tx = s.x + ((bx - ax) / m) * 10;
      ty = s.y + ((by - ay) / m) * 10;
      // Only a route that ends going straight up the field keeps running. Everything else (a slant, an out, a
      // dig, a crosser, a post) is finished a few yards after its last cut: he throttles down and settles there,
      // and he pulls up before the sideline or the back line instead of running along it.
      const up = (by - ay) / m;
      const past = dist(s.x, s.y, bx, by);
      const room = up > 0.92 ? 99 : up > 0.6 ? ROUTE_RUNOUT + 6 : ROUTE_RUNOUT;
      const edge = Math.min(s.x - 2, FIELD_W - 2 - s.x);
      const wall = (bx - ax) * (s.x < MID ? -1 : 1) > 0 ? edge : 99;
      const back = 109 - this.o.los - s.y;
      if (past >= room || wall < 0.8 || back < 0.6) {
        s.done = true;
        return;
      }
      speed *= clamp(Math.min((room - past) / 3, wall / 3, back / 3) + 0.35, 0.45, 1);
    }
    const d = dist(s.x, s.y, tx, ty);
    const step = speed * dt;
    if (d <= step + 0.05 && s.wp < n) {
      s.x = tx;
      s.y = ty;
      s.wp++;
      if (s.wp >= n && route.end === "sit") s.done = true;
      // (A double move is a lean, not a cut: he never breaks stride. Losing the corner is the bite's job, not the pause's.)
      else if (!route.double) s.slow = clamp(0.28 - (A(s.p, "rte", 65) - 60) * 0.006, 0.04, 0.3) * (s.ab === "route" ? 0.5 : 1);
      return;
    }
    s.x = clamp(s.x + ((tx - s.x) / d) * step, 2, FIELD_W - 2);
    s.y = Math.min(s.y + ((ty - s.y) / d) * step, 109 - this.o.los);
  }

  /**
   * A receiver makes his cut, and the man covering him has to answer it. One battle per break: route running,
   * agility and burst against man coverage, agility and awareness, plus how sharp the cut is and some luck.
   *   - won big: the corner is shaken, still going the old way for about half a second (yards of daylight)
   *   - won: he overruns the cut by a step or two
   *   - even: a half step
   *   - lost: he stays in the receiver's pocket
   *   - lost big: he read it and jumps the route, sitting between the ball and the receiver
   * A 95 corner mostly lands in the bottom three against an average receiver and still gets shaken now and then by
   * a great one; a 65 loses most breaks to anybody. A go route has no break and gets nothing here.
   */
  private onBreak(e: Ent, route: Route, at: number) {
    const n = route.pts.length;
    const a = at > 0 ? this.wpAt(e, route, at - 1) : ([e.sx, e.sy] as [number, number]);
    const b = this.wpAt(e, route, at);
    const last = at >= n - 1;
    // Stopping (a curl, a hitch, a comeback's final step) is the sharpest break there is.
    let turn = 1;
    if (!last) {
      const c = this.wpAt(e, route, at + 1);
      const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
      const cos = (ux * vx + uy * vy) / ((Math.hypot(ux, uy) || 1) * (Math.hypot(vx, vy) || 1));
      turn = clamp((1 - cos) / 1.2, 0, 1);
    } else if (route.end !== "sit") return;
    // A curl, hitch or comeback turns and then settles a step later: that is one break, fought at the turn.
    else if (at > 0 && Math.hypot(b[0] - a[0], b[1] - a[1]) < 3) return;
    if (turn < 0.15) return;
    const sm = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [sx, sy] = [(b[0] - a[0]) / sm, (b[1] - a[1]) / sm];
    // Career: the person's own cut. On time, the break is worth more; not pressed, a little less.
    let cutUp = 0;
    if (e.id === this.userOff) {
      const ago = this.t - this.cutAt;
      const how = ago >= 0 && ago <= CUT_PERFECT ? "perfect" : ago >= 0 && ago <= CUT_GOOD ? "good" : "none";
      cutUp = how === "perfect" ? 0.9 : how === "good" ? 0.45 : -0.15;
      if (how === "perfect") e.slow *= 0.4;
      this.cutAt = -9;
      this.events.push(`cut:${how}`);
    }
    for (const d of this.ents) {
      if (d.side !== "d" || d.man !== e.id || (d.id === this.userDef && (d.id !== this.hero || Math.hypot(...this.defMove) >= 0.1)) || d.stun > 0 || dist(d.x, d.y, e.x, e.y) > 5.5) continue;
      // (Career: he has jumped this one. It's his route now.)
      if (d.id === this.hero && this.jumpGo > 0) {
        [d.jumpT, d.jumpD] = [1.1, 0.9];
        this.events.push(`jumped:${e.id}:${d.id}`);
        continue;
      }
      if (route.double) {
        // A double move: does he bite on the first cut? If he does, the second one leaves him. If he doesn't, he's
        // still on top of it and nothing was gained.
        if (at === 0) {
          if (this.o.rng.next() < clamp(0.2 + this.shown(route.double) * 0.17 + (A(e.p, "rte", 65) - A(d.p, "awr", 68)) * 0.006, 0.06, 0.75)) [d.jumpT, d.jumpD] = [0.8, 0.9];
        } else if (d.jumpT > 0) {
          d.jumpT = 0;
          d.beat = Math.max(d.beat, 0.5);
          [d.bdx, d.bdy] = [sx, sy];
          [d.trailT, d.trailD] = [BREAK.trailBig, 2.3];
          this.events.push(`shook:${e.id}:${d.id}`);
        }
        continue;
      }
      this.battle(e, d, turn, sx, sy, this.rule(e.id).breaks?.(cutUp, this.ctx(e)) ?? cutUp);
    }
  }
  /** One cut against one defender: who won it, and by how much (the lines in BREAK). */
  private battle(e: Ent, d: Ent, turn: number, sx: number, sy: number, cutUp: number) {
    const edge = A(e.p, "rte", 65) * 0.6 + A(e.p, "agi", 70) * 0.25 + A(e.p, "acc", 70) * 0.15 - (A(d.p, "man", 65) * 0.65 + A(d.p, "agi", 70) * 0.2 + A(d.p, "awr", 68) * 0.15);
    // A corner who jumped the last break is leaning the wrong way for the next one: that's the double move.
    const x = edge * BREAK.perPoint + this.o.rng.normal() * BREAK.noise + (turn - 0.6) * 0.5 + this.ease * 0.3 + (e.ab === "route" ? 0.45 : 0) - (d.ab === "lockdown" ? 0.45 : 0) + (d.jumpT > 0 ? 1.3 : 0) - (e.role === this.o.play.read ? this.keyed * 0.6 : this.known * ARC.known.route) + cutUp + this.pk(e, "route") - this.pk(d, "cover") + (this.mine(e) ? ROUTE(this.mine(e)!) + craft(this.mine(e)!, "cut") - SHADOWED.cut(this.mine(e)!) : 0) - (this.mine(d) ? COVER.stays(this.mine(d)!) : 0);
    d.jumpT = 0;
    let beat = 0;
    // (For the man who throws: the cut as he reads it, with this corner's habit. Won, the corner is beaten for as long as the window is open.)
    let [read, said] = [0, x];
    if (this.field) {
      const fx = (said = x + this.field.lean(d.id, e.y, this.t));
      read = this.field.cut(e.id, d.id, fx > BREAK.big ? 2 : fx > BREAK.win ? 1 : fx > BREAK.even ? 0 : -1, this.t, this.o.rng.next());
      if (read > 0) this.events.push("window");
    }
    if (x > BREAK.big) beat = 0.55 + Math.min(0.25, (x - BREAK.big) * 0.25);
    else if (x > BREAK.win) beat = 0.3 + ((x - BREAK.win) / (BREAK.big - BREAK.win)) * 0.2;
    else if (x > BREAK.even) beat = 0.06 + ((x - BREAK.even) / (BREAK.win - BREAK.even)) * 0.1;
    else if (x > BREAK.jump) [d.jumpT, d.jumpD] = [0.9, 0.35];
    else [d.jumpT, d.jumpD] = [1.1, 0.9];
    // Won the break: he's in trail for a while, even after his feet are back under him.
    [d.trailT, d.trailD] = x > BREAK.big ? [BREAK.trailBig, 2.3] : x > BREAK.win ? [BREAK.trail, 1.4] : [0, 0];
    beat *= (0.6 + 0.4 * turn) * (1 - this.pk(d, "recover")) * (this.mine(d) ? 1 - COVER.back(this.mine(d)!) : 1);
    // (What is said about the cut is what the passer was shown of it.)
    if (said > BREAK.win) this.fire(e, "route");
    else if (said <= BREAK.even) this.fire(d, "cover");
    if (read > 0) [beat, d.trailT, d.trailD, d.jumpT] = [Math.max(beat, read), Math.max(d.trailT, BREAK.trail), Math.max(d.trailD, 1.4), 0];
    if (beat > d.beat) {
      d.beat = beat;
      [d.bdx, d.bdy] = [sx, sy];
    }
    if (x > BREAK.big) this.say(`shook:${e.id}:${d.id}`);
    else if (x <= BREAK.jump) this.say(`jumped:${e.id}:${d.id}`);
    if (e.ab === "route" && x > BREAK.win) this.star(e);
    if (d.ab === "lockdown" && x < BREAK.even) this.star(d);
    if (e.id === this.userOff && this.ownFeet && x <= BREAK.big) this.say(`${x > BREAK.win ? "step" : x > BREAK.even ? "even" : "stuck"}:${e.id}`);
  }

  /**
   * A receiver whose route is over doesn't stand and wait to be covered: after a beat he slides to whichever
   * side (or back toward the quarterback) puts the most grass between him and the nearest defender. Better
   * route runners find it faster.
   */
  private workOpen(e: Ent, dt: number) {
    e.doneT = (e.doneT ?? 0) + dt;
    if (e.doneT < 0.45) return;
    const sep = (x: number, y: number) => {
      let best = 99;
      for (const d of this.ents) if (d.side === "d" && d.pose !== "rush") best = Math.min(best, dist(d.x, d.y, x, y));
      return best;
    };
    const qb = this.qb;
    const toQb = Math.hypot(qb.x - e.x, qb.y - e.y) || 1;
    const opts: [number, number][] = [[e.x - 3, e.y], [e.x + 3, e.y], [e.x + ((qb.x - e.x) / toQb) * 2.5, e.y + ((qb.y - e.y) / toQb) * 2.5], [e.x - 2.2, e.y + 2], [e.x + 2.2, e.y + 2]];
    let pick: [number, number] | null = null;
    let top = sep(e.x, e.y) + 0.6;
    for (const o of opts) {
      // Stay on the field, past the line, and out of a teammate's lap.
      if (o[0] < 2.5 || o[0] > FIELD_W - 2.5 || o[1] < 1.5) continue;
      if (this.targets.some((r) => r !== e && dist(r.x, r.y, o[0], o[1]) < 3)) continue;
      const v = sep(o[0], o[1]);
      if (v > top) [top, pick] = [v, o];
    }
    if (pick) this.go(e, pick[0], pick[1], e.top * (0.5 + (A(e.p, "rte", 65) - 60) * 0.004), dt);
  }

  /** The play has broken: he looks for grass with nobody on it, on the quarterback's side if he can. */
  private offScript(e: Ent, dt: number) {
    const memo = this.takeMemo, key = `to${e.id}`;
    if (this.t >= (memo[`${key}t`] ?? 0)) {
      let best = -1e9;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const x = clamp(e.x + Math.sin(a) * 7, 3, FIELD_W - 3);
        const y = clamp(e.y + Math.cos(a) * 7, 2, 107 - this.o.los);
        const open = Math.min(this.nearestDef(x, y).d, 8) - Math.abs(x - this.qb.x) * 0.08 + Math.min(y, 25) * 0.05;
        if (open > best) [best, memo[`${key}x`], memo[`${key}y`]] = [open, x, y];
      }
      memo[`${key}t`] = this.t + 0.6;
    }
    const [px, py] = [e.x, e.y];
    this.go(e, memo[`${key}x`]!, memo[`${key}y`]!, e.top * 0.92, dt);
    [e.vx, e.vy] = [(e.x - px) / dt, (e.y - py) / dt];
    if (Math.hypot(e.vx, e.vy) > 0.6) e.dir = Math.atan2(e.vx, e.vy);
    e.pose = "run";
  }

  /** Where a receiver will be `T` seconds from now if he keeps running his route. */
  future(e: Ent, T: number): [number, number] {
    const route = this.routeOf(e);
    if (this.oo?.me === e.id && this.phase === "live") {
      // He goes the way he last broke, and the passer throws it there.
      const [hx, hy] = this.ooHead, v = e.top * (this.ooSlow > 0.1 ? 0.6 : 0.96);
      return [clamp(e.x + hx * v * T, 1.6, FIELD_W - 1.6), Math.min(e.y + hy * v * T, 108.5 - this.o.los)];
    }
    if (this.phase !== "pre" && e.id === this.userOff && this.ownFeet && this.stickUsed) return this.headed(e, route, T);
    const toX = this.takeMemo[`to${e.id}x`], toY = this.takeMemo[`to${e.id}y`];
    if (toX !== undefined && toY !== undefined && this.phase === "live") {
      const k = Math.min(1, (e.top * 0.92 * T) / (dist(e.x, e.y, toX, toY) || 1));
      return [e.x + (toX - e.x) * k, e.y + (toY - e.y) * k];
    }
    if (!route || this.phase === "pre") return [e.x, e.y];
    const s = { x: e.x, y: e.y, sx: e.sx, sy: e.sy, wp: e.wp, slow: e.slow, done: e.done, top: e.top, p: e.p };
    for (let t = 0; t < T; t += 0.05) this.runRoute(s, route, 0.05);
    return [s.x, s.y];
  }

  /**
   * Where a receiver a person is steering will be. While he's running at the next mark on his route the quarterback
   * expects him to break there; anywhere else he throws to where he's actually going, not to the drawing.
   */
  /** Career (`ownCuts`): his stick has just turned and his legs still go the old way. The passer waits that moment, else the ball goes past him. */
  get turning(): boolean {
    const e = this.o.ownCuts && this.userOff ? this.byId.get(this.userOff) : undefined, v = e ? Math.hypot(e.vx, e.vy) : 0;
    return !!e && this.t - this.turnedAt < TURNS && (v < 1 || (e.vx * this.points[0] + e.vy * this.points[1]) / v < 0.8);
  }
  private headed(e: Ent, route: Route | null, T: number): [number, number] {
    const v = Math.hypot(e.vx, e.vy);
    if (Math.hypot(...this.stickNow()) < 0.15 || v < 1) return [clamp(e.x + e.vx * 0.2, 1, FIELD_W - 1), e.y + e.vy * 0.2];
    if (route && e.wp < route.pts.length) {
      const [wx, wy] = this.wpAt(e, route, e.wp);
      const m = dist(e.x, e.y, wx, wy);
      // (He called for it well short of the mark: throw it to where he is going, whatever the drawing says.)
      if (m > 0.4 && (m < 4 || this.t - this.callAt > CALL_LASTS) && (e.vx * (wx - e.x) + e.vy * (wy - e.y)) / (m * v) > 0.93) {
        const s = { x: e.x, y: e.y, sx: e.sx, sy: e.sy, wp: e.wp, slow: 0, done: false, top: e.top, p: e.p };
        for (let t = 0; t < T; t += 0.05) this.runRoute(s, route, 0.05);
        return [s.x, s.y];
      }
    }
    const k = Math.min(T, 1.2) + Math.max(0, T - 1.2) * 0.75;
    // (Out of a CUT he is quicker than his legs for a moment. Led as if that lasted, the ball came down two or three yards ahead of him.)
    const sp = Math.min(Math.max(v, e.top * 0.9), this.o.ownCuts ? e.top : 99) / v;
    return [clamp(e.x + e.vx * sp * k, 1.2, FIELD_W - 1.2), Math.min(e.y + e.vy * sp * k, 108 - this.o.los)];
  }

  private go(e: Ent, tx: number, ty: number, speed: number, dt: number) {
    const d = dist(e.x, e.y, tx, ty);
    let wx = 0;
    let wy = 0;
    if (d > 0.05) {
      const sp = Math.min(speed, d / dt);
      wx = ((tx - e.x) / d) * sp;
      wy = ((ty - e.y) / d) * sp;
    }
    const dvx = wx - e.vx;
    const dvy = wy - e.vy;
    const m = Math.hypot(dvx, dvy);
    let lim = e.accel * dt;
    if (this.o.grip) {
      // (Slippery: only a turn at speed, the more of one the more. Speeding up straight ahead and braking are as ever.)
      const v = Math.hypot(e.vx, e.vy);
      if (v > 2.2 && m > 0) lim *= 1 - (1 - this.o.grip) * (e.side === "d" ? CHASER.slips : 1) * Math.min(1, Math.abs(e.vx * dvy - e.vy * dvx) / (v * m) + (e.vx * wx + e.vy * wy < 0 ? 0.6 : 0));
    }
    if (m > lim) {
      e.vx += (dvx / m) * lim;
      e.vy += (dvy / m) * lim;
    } else {
      e.vx = wx;
      e.vy = wy;
    }
    e.x = clamp(e.x + e.vx * dt, 0.3, FIELD_W - 0.3);
    // Nobody plays past the back of either end zone.
    e.y = clamp(e.y + e.vy * dt, -this.o.los - 9.5, 109.5 - this.o.los);
    if (Math.hypot(e.vx, e.vy) > 0.6) e.dir = Math.atan2(e.vx, e.vy);
  }

  private nearestDef(x: number, y: number, skipRush = true): { e: Ent | null; d: number } {
    let best: Ent | null = null;
    let bd = 99;
    for (const e of this.ents) {
      if (e.side !== "d" || (skipRush && e.pose === "rush") || e.stun > 0) continue;
      const d = dist(e.x, e.y, x, y);
      if (d < bd) [best, bd] = [e, d];
    }
    return { e: best, d: bd };
  }

  private finish(r: PlayResult) {
    if (this.result) return;
    if (this.o.goal && !r.td && (r.kind === "run" || r.kind === "pass") && this.o.los + r.yards >= 100) r = this.shortOf(r);
    if (this.arc) {
      if (this.ballAt >= 0 && r.by === this.userDef && (r.kind === "inc" || r.kind === "int")) this.earn("d", EARN.play[this.t - this.ballAt <= 0.22 ? 1 : 0]);
      r = { ...r, heat: heatAfter(this.heat, r) };
      this.duel = null;
    }
    if (this.arc) this.knock(r);
    this.result = r;
    this.phase = "done";
    this.ball.air = null;
    this.events.push(r.td ? "td" : r.kind);
    // The star who made the play.
    const by = r.by ? this.byId.get(r.by) : undefined;
    const tg = r.target ? this.byId.get(r.target) : undefined;
    if (by && ((r.kind === "sack" && by.ab === "wrecker") || (r.kind === "int" && (by.ab === "hawk" || by.ab === "lockdown")) || (r.kind === "inc" && by.ab === "lockdown") || ((r.kind === "run" || r.kind === "pass") && !r.td && by.ab === "enforcer" && r.yards <= 3) || (r.kind === "run" && by.ab === "wrecker" && r.yards <= 0))) this.star(by);
    if (tg && r.kind === "pass" && ((tg.ab === "burner" && r.air >= 18) || (tg.ab === "route" && r.air >= 8) || (tg.ab === "yac" && r.yards - r.air >= 8))) this.star(tg);
  }

  /** Brought down before the goal line, and his yards say he is over it: is he? */
  private shortOf(r: PlayResult): PlayResult {
    const c = r.target ? this.byId.get(r.target) : undefined;
    if (!c) return r;
    const goal = 100 - this.o.los, own = this.mine(c), by = r.by ? this.byId.get(r.by) : undefined;
    // (Out of bounds, a slide, a ball that came loose: where he was, no further.)
    const falls = /^(Tackled|Dives|Leveled)/.test(r.note);
    const back = !!by && this.events.includes(`bighit:${by.id}:${c.id}`);
    const yards = goalYards(r.yards, goal, { y: c.y, vy: falls ? c.vy : 0, top: c.top, power: this.truckT > 0, more: this.pk(c, "fallFwd") + (own ? CARRY.fall(own) : 0), back, dive: this.diveT > 0 || r.note === "Dives forward" });
    return yards === r.yards ? r : { ...r, yards };
  }

  /** The down is over and its result is set: was the hit that ended it hard enough to be a knockout? Picture only (ko.ts), no dice. */
  private knock(r: PlayResult) {
    const e = r.by ? this.byId.get(r.by) : undefined;
    const sack = r.kind === "sack" || (r.kind === "fum" && r.target === this.qb.id && !this.scramble && this.o.play.kind !== "run");
    const c = sack ? this.qb : r.target ? this.byId.get(r.target) : undefined;
    if (!e || !c || r.td || !["run", "pass", "sack", "fum"].includes(r.kind)) return;
    const low = e.id === this.userDef ? this.lungeT > 0 : e.how === "low";
    const at = this.events.indexOf(`bighit:${e.id}:${c.id}`);
    const second = this.ents.find((x) => x.side === "d" && x !== e && x.stun <= 0 && !x.blk && dist(x.x, x.y, c.x, c.y) < 2);
    const name = koOf({ by: koMan(e), on: koMan(c), second: second && koMan(second), low, big: at >= 0, sack, caught: r.kind !== "run" && !sack && this.caughtAt >= 0 ? this.t - this.caughtAt : undefined });
    if (!name) return;
    // A ball that comes loose is told right after the hit that did it.
    const loose = this.events.lastIndexOf("fumble");
    this.events.splice(loose >= 0 ? loose : this.events.length, 0, koWord(name, e.id, c.id, name === "koPinch" ? second?.id : undefined, low));
  }

  private ret: { id: string; y0: number; t: number; base: { yards: number; air: number; target?: string | undefined; td: boolean } } | null = null;

  /** Intercepted: the play keeps going. The defender runs it back and the offense has to get him down. */
  private pickedOff(e: Ent, base: { yards: number; air: number; target?: string | undefined; td: boolean }) {
    const own = this.mine(this.qb);
    if (own && this.luck(PASS.saved(own))) return this.finish({ ...base, kind: "inc", by: e.id, note: `Thrown where ${e.p.n} can't get it` });
    if (this.gotAway(e)) return this.finish({ ...base, kind: "inc", by: e.id, note: `Broken up by ${e.p.n}` });
    this.ret = { id: e.id, y0: e.y, t: 0, base: { yards: 0, air: base.air, target: base.target, td: false } };
    this.phase = "ret";
    this.ball.air = null;
    this.ball.held = e.id;
    this.ball.z = 0;
    [this.ball.x, this.ball.y] = [e.x, e.y];
    // A person playing defense gets the man with the ball.
    if (this.userDef) {
      this.userDef = e.id;
      this.stallT = 0;
      this.lungeT = 0;
    }
    const convoy = this.rule(e.id).convoy;
    for (const x of this.ents) x.stun = x.side === "o" ? 0.12 + this.o.rng.next() * 0.2 + (convoy ?? 0) : 0;
    if (convoy) this.takeSaid(`convoy:${e.id}`);
    this.fire(e, "picks");
    this.events.push("pick");
  }

  private stepReturn(dt: number) {
    const R = this.ret;
    const c = R ? this.byId.get(R.id) : undefined;
    if (!R || !c) return;
    R.t += dt;
    const goal = -this.o.los;
    const end = (note: string, six = false) => {
      const ret = six ? Math.round(R.y0 - goal) : Math.max(0, Math.round(R.y0 - c.y));
      this.finish({ ...R.base, kind: "int", by: c.id, ret, defTd: six, note: six ? `Pick six! ${c.p.n} takes it all the way` : `Intercepted by ${c.p.n}, ${note}` });
    };
    // The returner: a person's stick if he has one, otherwise downhill and away from the nearest man.
    const [mx, my] = this.defMove;
    if (this.userDef === c.id && Math.hypot(mx, my) >= 0.1) this.go(c, clamp(c.x + mx * 5, 0.3, FIELD_W - 0.3), c.y + my * 5, c.top * 0.96 * Math.min(1, Math.hypot(mx, my) * 1.25), dt);
    else {
      let near: Ent | undefined;
      let nd = 9;
      for (const e of this.ents) {
        if (e.side !== "o" || e.stun > 0 || e.y > c.y + 2) continue;
        const d = dist(e.x, e.y, c.x, c.y);
        if (d < nd) [near, nd] = [e, d];
      }
      const side = near ? (c.x >= near.x ? 1 : -1) : 0;
      this.go(c, clamp(c.x + side * 4, 2, FIELD_W - 2), c.y - 8, c.top * 0.96, dt);
    }
    c.x = clamp(c.x, 0.2, FIELD_W - 0.2);
    c.pose = "run";
    [this.ball.x, this.ball.y] = [c.x, c.y];
    for (const e of this.ents) {
      if (e === c) continue;
      if (e.stun > 0) {
        e.stun -= dt;
        if (e.side === "o" && R.t > 0.6) e.pose = "down";
        continue;
      }
      e.pose = "run";
      if (e.side === "d") {
        // Teammates turn and run with him.
        this.go(e, e.x + (c.x - e.x) * 0.1, c.y - 3, e.top * 0.9, dt);
        continue;
      }
      // Cut him off: run to where he'll be, not where he is.
      let lead = dist(e.x, e.y, c.x, c.y) / e.top;
      for (let i = 0; i < 3; i++) lead = Math.min(2.5, dist(e.x, e.y, c.x + c.vx * lead, c.y + c.vy * lead) / e.top);
      this.go(e, clamp(c.x + c.vx * lead, 0.5, FIELD_W - 0.5), c.y + c.vy * lead, e.top, dt);
      if (dist(e.x, e.y, c.x, c.y) < 1) {
        // Offensive players aren't tacklers: linemen least of all.
        // Offensive players aren't tacklers, but they get a body on him: linemen least, and the last man makes sure.
        const last = !this.ents.some((x) => x.side === "o" && x !== e && x.stun <= 0 && x.y < c.y - 1);
        const p = clamp(0.64 + (A(e.p, "spd", 70) - 80) * 0.005 - (e.role.startsWith("OL") ? 0.14 : 0) - (A(c.p, "spd", 80) - 85) * 0.005 + (last ? 0.1 : 0), 0.3, 0.9);
        if (this.o.rng.next() < p) {
          c.pose = "down";
          return end(`brought down by ${e.p.n}`);
        }
        e.stun = 0.8;
        // Slipping a tackle costs him his momentum.
        c.vx *= 0.45;
        c.vy *= 0.45;
      }
    }
    if (c.y <= goal) return end("", true);
    if (c.x <= 0.35 || c.x >= FIELD_W - 0.35) return end("out of bounds");
    if (R.t > 14) return end("down");
  }

  private starred = new Set<string>();
  /** A signature ability just showed up in the play: tell the screen (once per player per down). */
  private star(e: Ent) {
    if (!e.ab || this.starred.has(e.id)) return;
    this.starred.add(e.id);
    this.events.push(`star:${e.id}`);
  }

  // ------------------------------------------------ the step

  /** Report something a press did. */
  /** What the man with this id changes about the down: nothing, unless the takeover that is on is his. */
  private rule(id: string | null | undefined): TakeRule {
    const t = this.o.take;
    return t && t.by === id ? RULES[t.what] : NO_TAKE;
  }
  private ctx(me: Ent): Ctx {
    return { sim: this, me };
  }
  /** Screen Game (takes/rb.ts): is this lineman one of those who get out in front of him? Then he does that, and blocks whoever he meets there as he always would. */
  private escorts(e: Ent, car: Ent | undefined | null, dt: number, claimed: Set<string>): boolean {
    const by = this.o.take!.by, x = this.rule(by).escort, me = x && this.byId.get(by);
    if (!x || !me) return false;
    const m = this.takeMemo, air = this.ball.air;
    if (air?.to === by && m["out"] === undefined && this.phase === "air") {
      // (Chosen once, as the ball leaves.)
      m["out"] = air.y1 <= x.deep ? this.t : -9;
      if (m["out"] > 0) {
        const near = this.ents.filter((o) => o.side === "o" && o.role.startsWith("OL")).sort((a, b) => dist(a.x, a.y, air.x1, air.y1) - dist(b.x, b.y, air.x1, air.y1));
        for (const o of near.slice(0, x.men)) m[`out:${o.id}`] = 1;
        this.takeSaid(`escort:${by}`);
      }
    }
    if (!m[`out:${e.id}`] || this.t - (m["out"] ?? -9) > x.secs || (car && car !== me)) return false;
    const r = e.mark ? this.byId.get(e.mark) : undefined;
    if (r) r.free = true;
    if (e.eng) return false;
    const [tx, ty] = car ? [car.x, car.y + x.ahead] : [air?.x1 ?? me.x, (air?.y1 ?? me.y) + x.ahead], top = e.top;
    e.top = top * x.speed;
    // (Somebody in his way is his man, wherever that is.)
    const met = this.ents.some((d) => d.side === "d" && !d.blk && d.stun <= 0 && dist(d.x, d.y, e.x, e.y) < 2.2);
    if (e.y < ty - 1.5 && !met) (this.go(e, tx + (e.sx < MID ? -1.2 : 1.2), ty, e.top, dt), (e.pose = "run"));
    else this.blockStep(e, { x: tx, y: ty }, dt, claimed);
    e.top = top;
    return true;
  }
  /** Freight Train (takes/rb.ts): the man he is dragging along, until when, and the end of it whatever he taps. Never changed in place: a copy of the down looks ahead with the same one. */
  private drag: { e: string; till: number; push: number; last: number; tap: number; speed: number; second: number; x: number; y: number } | null = null;
  /** One step of it. True: it is over and he goes down. */
  private hauls(c: Ent): Ent | null {
    const g = this.drag!, e = this.byId.get(g.e)!;
    [e.x, e.y, e.vx, e.vy, e.stun] = [c.x + g.x, c.y + g.y, c.vx, c.vy, 0.2];
    const second = this.ents.some((x) => x.side === "d" && x !== e && !x.blk && x.stun <= 0 && dist(x.x, x.y, c.x, c.y) < g.second);
    // (He just keeps pushing forward: that alone carries him most of the way.)
    const on = !!this.dirVec && this.dirVec[1] > 0.3 && this.t < g.push;
    return (this.t >= g.till && !on) || second ? e : null;
  }
  /** A takeover rule's own notes between its hooks, and its word to the screen and the sounds. */
  takeMemo: Record<string, number> = {};
  takeSaid(word: string) {
    this.say(word);
  }

  private say(...e: string[]) {
    this.events.push(...e);
    if (!this.stepping) this.pressed.push(...e);
  }

  /** One step: always 1/60 of a second (a fixed step is what makes a down replayable). */
  step(_dt: number = DT) {
    this.stepping = true;
    this.tickOnce();
    this.stepping = false;
  }
  private tickOnce() {
    const dt = DT;
    if (this.phase === "done") return;
    if (this.hang > 0) {
      // Online: the picture holds at contact while the far player's press gets here.
      this.tick++;
      this.clock[this.tick] = this.t;
      if (--this.hang > 0 && !(this.hangBall && this.hang <= this.hangLeast && this.ballSettled())) return;
      this.hang = 0;
      this.hangAt = -1;
      this.tick--;
    }
    if (this.phase === "pre") {
      // Before the snap a person on defense can walk his player where he wants him: creep a safety down, show blitz,
      // shade a receiver. Time only counts while he's moving, so the down still replays from its inputs.
      const me = this.userDef ? this.byId.get(this.userDef) : undefined;
      const [mx, my] = this.defMove;
      if (!me || Math.hypot(mx, my) < 0.1 || (me.role.startsWith("DL") && this.rule(me.id).drops === undefined)) return;
      this.tick++;
      me.x = clamp(me.x + mx * 5 * dt, 1, FIELD_W - 1);
      me.y = clamp(me.y + my * 5 * dt, 1.2, 28);
      [me.sx, me.sy] = [me.x, me.y];
      me.walked = true;
      return;
    }
    this.tick++;
    if (this.phase === "motion") {
      const m = this.mover as Ent;
      const to = (this.motion as Motion).to;
      this.motionT += dt;
      this.go(m, to[0], to[1], m.top * 1.05, dt);
      m.pose = "run";
      // His man goes with him; a zone stays put. That's the tell.
      for (const e of this.ents) if (e.side === "d" && e.man === m.id) this.go(e, clamp(m.x, 2, FIELD_W - 2), e.y, e.top * 0.95, dt);
      if (dist(m.x, m.y, to[0], to[1]) < 0.7 || this.motionT > 3.5) {
        // His route (or the handoff) starts from where he is now.
        m.sx = m.x;
        m.sy = m.y;
        if (this.hold) {
          // Sent early: he gets set, and now you know something about the coverage.
          this.hold = false;
          this.phase = "pre";
          [m.vx, m.vy, m.dir] = [0, 0, 0];
          m.pose = "set";
          const d = this.ents.find((x) => x.side === "d" && x.man === m.id);
          for (const x of this.ents) if (x.side === "d") [x.vx, x.vy, x.dir] = [0, 0, Math.PI];
          this.tell = { slot: m.role as Slot, man: !!d, who: d?.id };
          this.motion = null;
          this.mover = undefined;
          this.events.push("set");
        } else this.begin();
      }
      return;
    }
    this.t += dt;
    if (this.o.arcade?.grace) {
      this.clock[this.tick] = this.t;
      if (this.phase === "live") this.shownRings.push({ t: this.t, r: { ...this.rings } });
      if (this.shownRings.length > 12) this.shownRings.shift();
    }
    if (this.phase === "ret") return this.stepReturn(dt);
    const qb = this.qb;
    // Position history for man coverage (defenders chase where the receiver was a moment ago).
    this.hist.push({ t: this.t, pos: Object.fromEntries(this.targets.map((r) => [r.id, [r.x, r.y] as [number, number]])) });
    if (this.hist.length > 60) this.hist.shift();

    // --- offense
    const car = this.carrier();
    const claimed = new Set<string>();
    const screen = this.o.play.screen;
    const readEnt = this.o.play.read ? this.skill.find((e) => e.role === this.o.play.read) : undefined;
    // Run blockers work to where the play is going until the runner gets there.
    const design = this.o.play.run;
    const lead: { x: number; y: number } | undefined = car && design && !this.steered && car.y < design.aim[1] ? { x: (design.aim[0] + car.x) / 2, y: design.aim[1] + 2 } : car;
    for (const e of this.order) {
      if (e.side !== "o" || e === car) continue;
      if (e === qb) {
        if (this.phase === "live") {
          // Pocket movement: his speed, quicker with good awareness (he feels it and goes).
          const feel = 1 + (A(e.p, "awr", 70) - 70) * 0.006;
          const own = this.mine(e);
          const sp = e.top * 0.9 * feel * (e.ab === "escape" ? 1.08 : 1) * (own ? 1 + PASS.feet(own) : 1);
          e.accel = (15 + (A(e.p, "acc", 65) - 60) * 0.3) * 1.5 * feel;
          const tx = clamp(e.x + this.qbMove[0] * 4, 1.5, FIELD_W - 1.5);
          const wall = this.o.take && this.rule(this.o.take.by).walls, him = wall ? this.byId.get(this.o.take!.by) : undefined;
          const ty = clamp(e.y + this.qbMove[1] * 4, -14, him && wall!(this.ctx(him)) ? Math.min(2, e.y) : 2);
          const still = Math.hypot(this.qbMove[0], this.qbMove[1]) < 0.1;
          this.dodgeCd = Math.max(0, this.dodgeCd - dt);
          if (this.dodgeT > 0) {
            this.dodgeT -= dt;
            e.x = clamp(e.x + this.dodgeDir * e.top * 0.5 * dt, 1.5, FIELD_W - 1.5);
          }
          if (e.y > 0.2) {
            // Past the line: he's a runner now.
            this.phase = "run";
            this.scramble = true;
            this.runT = 0.5;
            this.steered = true;
            this.dirVec = still ? null : [this.qbMove[0], this.qbMove[1]];
            this.events.push("scramble");
            continue;
          }
          // No input: settle at the top of the drop.
          if (still && this.t < (this.under ? 1.35 : 0.9)) this.go(e, e.sx, this.under ? -7 : -6.5, sp * (this.under ? 0.85 : 0.7), dt);
          else this.go(e, tx, ty, still ? 0 : sp, dt);
          e.pose = "drop";
          e.dir = 0;
          this.ball.x = e.x;
          this.ball.y = e.y;
        } else {
          // Under center he turns and takes the ball to the back; in the gun the back comes to him.
          const mesh = this.under && this.phase === "run" && this.ball.held === e.id ? design?.mesh : undefined;
          if (mesh) this.go(e, e.sx + (mesh[0] - e.sx) * 0.4, mesh[1] + 0.9, e.top * 0.75, dt);
          else this.go(e, e.x, e.y, 0, dt);
          if (this.ball.held === e.id) [this.ball.x, this.ball.y] = [e.x, e.y];
        }
        continue;
      }
      if (e.role.startsWith("OL")) {
        const r = e.mark ? this.byId.get(e.mark) : undefined;
        if (this.o.take && this.escorts(e, car, dt, claimed)) continue;
        if (car) this.blockStep(e, e.eng ? car : (lead ?? car), dt, claimed);
        else if (screen && screen.linemen.includes(Number(e.role.slice(2))) && this.t > screen.release) {
          // Screen: let him go and get out in front.
          if (r && !r.free) r.free = true;
          // Head for the spot until the receiver is out there, picking up whoever is chasing him.
          // They leave one after another and set up a wall, the first man widest.
          const k = screen.linemen.indexOf(Number(e.role.slice(2)));
          const toMid = screen.spot[0] < MID ? 1 : -1;
          const sx = screen.spot[0] + toMid * k * 2.2;
          const sy = screen.spot[1] + k * 0.7;
          const near = readEnt && dist(readEnt.x, readEnt.y, screen.spot[0], screen.spot[1]) < 6;
          if (this.t < screen.release + k * 0.12) {
            this.go(e, e.x, e.y, 0, dt);
          } else if (!e.eng && !near && dist(e.x, e.y, sx, sy) > 1.2) {
            this.go(e, sx, sy, e.top * 0.95, dt);
            e.pose = "run";
          } else this.blockStep(e, readEnt ?? qb, dt, claimed);
        } else if (r && !r.free) {
          // Stay between the rusher and the quarterback.
          const d = dist(r.x, r.y, qb.x, qb.y) || 1;
          this.go(e, r.x + ((qb.x - r.x) / d) * 0.9, r.y + ((qb.y - r.y) / d) * 0.9, e.top * 0.8, dt);
          e.pose = "block";
          e.dir = Math.atan2(r.x - e.x, r.y - e.y);
        } else this.go(e, e.x, e.y, 0, dt);
        continue;
      }
      // Career: his feet are yours while the stick is held (and he isn't locked up with a defender).
      if (this.oo && e.id === this.oo.me && this.phase === "live" && this.ooMe(e, dt)) continue;
      if (e.id === this.userOff && this.steerMe(e, car, dt)) continue;
      // Backs, receivers and tight ends.
      const air = this.ball.air;
      if (air && air.to === e.id) {
        // The ball's in the air for him: go get it.
        // (Paced to get there with it, on the move, rather than sprinting to the spot and standing under it.)
        const need = dist(e.x, e.y, air.x1, air.y1) / Math.max(0.05, air.dur - air.t);
        // An open man glides under it; a covered one is fighting for the spot and goes flat out.
        const easy = (air.place ?? 0) > 0 || (air.promise ?? 0) >= PROMISE[2];
        this.go(e, air.x1, air.y1, easy ? clamp(need * 1.05, e.top * 0.5, e.top) : e.top, dt);
        e.pose = "run";
        continue;
      }
      if (car) {
        this.blockStep(e, lead ?? car, dt, claimed);
        continue;
      }
      const out = this.rule(qb.id).script;
      if (out && this.phase === "live" && !this.takeMemo["broke"] && this.o.play.kind === "pass" && Math.abs(qb.x - qb.sx) > out) {
        this.takeMemo["broke"] = 1;
        this.takeSaid("script");
      }
      if (this.takeMemo["broke"] && this.phase === "live" && this.targets.includes(e)) {
        this.offScript(e, dt);
        continue;
      }
      const route = this.routeOf(e);
      if (route) {
        const px = e.x;
        const py = e.y;
        const wp0 = e.wp;
        this.runRoute(e, route, dt);
        if (e.wp > wp0) this.onBreak(e, route, wp0);
        if (e.done && this.phase === "live") this.workOpen(e, dt);
        e.vx = (e.x - px) / dt;
        e.vy = (e.y - py) / dt;
        if (Math.hypot(e.vx, e.vy) > 0.6) e.dir = Math.atan2(e.vx, e.vy);
        else if (e.done) e.dir = Math.atan2(qb.x - e.x, qb.y - e.y);
        e.pose = e.done ? "set" : "run";
      } else if (this.phase === "live" && this.o.play.kind === "pass") this.passBlock(e, dt, claimed);
      else this.blockStep(e, readEnt ?? qb, dt, claimed);
    }

    // --- defense
    const carrier = car;
    // The quarterback is leaving the pocket with the ball. One man spies him: the linebacker nearest that side mirrors
    // him from a few yards off and comes up when he turns it upfield. The rush breaks off its blocks and chases (below).
    // Everybody else stays with his man or his grass until the quarterback is nearly at the line, when the next closest
    // man comes up too. (Dec 23, 2026: it used to be up to four men coming up at once, which stopped him running by
    // leaving receivers standing alone.)
    const hunt = new Map<Ent, "spy" | "meet">();
    if (this.phase === "live" && !this.ball.air && this.ball.held === qb.id && this.o.play.kind === "pass" && !screen && this.t > 0.7) {
      const wide = Math.abs(qb.x - MID);
      const up = qb.vy > 1.5 && qb.y > -5;
      if (wide > 4.8 || (up && qb.y > -3.5)) {
        this.outT += dt;
        const side = Math.sign(qb.x - MID) || 1;
        const near = this.ents
          .filter((e) => e.side === "d" && e.id !== this.userDef && e.stun <= 0 && !e.blk && e.pose !== "rush" && e.y < 15 && e.role !== "S1")
          // A linebacker's job before a corner's, and the man on that side before the one across the field.
          .map((e) => ({ e, d: dist(e.x, e.y, qb.x + qb.vx * 0.6, 0.5) + (e.role.startsWith("LB") || (e.box && !e.man) ? -4 : e.man ? 5 : 0) + (Math.sign(e.x - MID) === side ? 0 : 1.5) }))
          .sort((a, b) => a.d - b.d);
        const sees = (x: { e: Ent }) => this.outT > clamp(0.3 - (A(x.e.p, "awr", 65) - 70) * 0.008, 0.1, 0.45);
        // How sure they are he's running: the closer to the line, and the longer he has been heading for it.
        const sure = up && qb.y > -2.6;
        near.slice(0, sure ? 3 : 1).forEach((x, k) => sees(x) && hunt.set(x.e, up || k > 0 ? "meet" : "spy"));
      } else this.outT = Math.max(0, this.outT - dt);
    }
    for (const e of this.order) {
      if (e.side !== "d") continue;
      if (this.gap && this.fillHole(e, dt)) continue;
      if (this.oo && e.id === this.oo.foe && this.phase === "live" && e.stun <= 0 && !(this.oo.guard && Math.hypot(...this.defMove) >= 0.35)) {
        this.ooFoe(e, dt);
        continue;
      }
      // Trail position wears off with time, but a ball already in the air for his man was thrown into the window.
      if (e.trailT > 0 && !(this.ball.air && this.ball.air.to === e.man)) e.trailT -= dt;
      if (e.stun > 0) {
        e.stun -= dt;
        e.pose = "down";
        continue;
      }
      if (e.blk) {
        // Held by a blocker until he sheds (or the blocker loses him).
        const b = this.byId.get(e.blk);
        if (b && b.eng === e.id && this.t < e.shedAt && dist(e.x, e.y, b.x, b.y) < 2.4) {
          const to = carrier ?? qb;
          this.go(e, to.x, to.y, e.top * 0.16, dt);
          if (this.t < this.drive.until && this.mine(e)) this.shove(e, b, to, dt);
          e.pose = "rush";
          continue;
        }
        e.blk = undefined;
        e.immune = this.t + 1.1;
        if (b && b.eng === e.id) b.eng = undefined;
      }
      if (e.id === this.userDef) {
        this.lungeCd = Math.max(0, this.lungeCd - dt);
        this.stripT = Math.max(0, this.stripT - dt);
        this.shedCd = Math.max(0, this.shedCd - dt);
        this.jumpCd = Math.max(0, this.jumpCd - dt);
        this.wrapT = Math.max(0, this.wrapT - dt);
        if (this.loadT > 0 && (this.loadT -= dt) <= 0) {
          this.lungeT = 0.28;
          this.lungeAt = this.t;
          this.events.push("lunge");
        }
      }
      // Career: he has jumped a route. For a beat his feet are committed to it, inside the man and between him and the ball.
      if (this.jumpGo > 0 && e.id === this.hero) {
        this.jumpGo -= dt;
        const r = this.jumpTo ? this.byId.get(this.jumpTo) : undefined;
        if (r && this.phase === "live") {
          const [fx, fy] = this.future(r, 0.4);
          const m = Math.hypot(qb.x - fx, qb.y - fy) || 1;
          this.go(e, fx + ((qb.x - fx) / m) * 1, fy + ((qb.y - fy) / m) * 1, e.top * 1.1 * (this.rule(e.id).leap?.fast ?? 1), dt);
          e.pose = "run";
          continue;
        }
        const near = this.rule(e.id).jumps, at = this.ball.air ? this.byId.get(this.ball.air.to) : undefined;
        if (r && at && (at === r || (near !== undefined && dist(at.x, at.y, r.x, r.y) <= near))) {
          // It's coming here, and he was gone before it was.
          e.react = 0;
          [e.jumpT, e.jumpD] = [1, 0.9];
          if (!this.jumpHit) this.earn("d", EARN.jump);
          this.jumpHit = true;
        }
      }
      // A person has this one while he's steering, diving or tied up. Hands off the stick and the defender
      // plays his own job, so nobody is a liability for looking at the play.
      if (this.arc && this.pulled(e, dt)) continue;
      if (e.id === this.userDef && (Math.hypot(this.defMove[0], this.defMove[1]) >= 0.1 || this.lungeT > 0 || this.t < this.stallT || (this.ballGo && this.ball.air))) {
        // His ratings still set what he can do: top speed, burst, how long a blocker holds him.
        let sp = e.top * 1.03 * this.kick(e);
        if (this.wrapT > 0) sp *= ARC.wrapSlow;
        if (this.t < this.stallT) sp *= 0.18;
        else if (this.phase === "live" && this.t >= this.stallFree) {
          // Coming after the quarterback: a lineman (or a back who stayed in) picks him up.
          const b = this.ents.find((x) => x.side === "o" && (x.role.startsWith("OL") || (x.role === "RB" && !this.routeOf(x))) && dist(x.x, x.y, e.x, e.y) < 1.35);
          if (b) {
            const rush = Math.max(A(e.p, "bli", 60), A(e.p, "prf", 55), A(e.p, "prp", 55));
            // A down lineman is in the real fight (longer, and ratings and star abilities count for more); a blitzer gets picked up briefly.
            const dl = e.role.startsWith("DL");
            const star = (b.ab === "anchor" ? 0.5 : 0) - (e.ab === "wrecker" ? 0.4 : 0);
            this.stallT = this.t + (dl ? clamp(2.0 + (A(b.p, "pbk", 70) - rush) * 0.05 + star + this.o.rng.normal() * 0.25, 0.9, 3.8) : clamp(1.0 + (A(b.p, "pbk", 70) - rush) * 0.03 + this.o.rng.normal() * 0.2, 0.35, 2.2));
            const own = this.mine(e);
            if (own && !dl) this.stallT = this.t + (this.stallT - this.t) * (1 - COVER.past(own));
            const holds = this.rule(e.id).picked;
            if (holds) this.stallT = this.t + holds(this.stallT - this.t, this.ctx(e));
            this.stallFree = this.stallT + 1.2;
            this.events.push("block");
          }
        }
        if (this.lungeT > 0) {
          this.lungeT -= dt;
          const v = Math.hypot(e.vx, e.vy);
          const [ux, uy] = v > 0.5 ? [e.vx / v, e.vy / v] : [Math.sin(e.dir), Math.cos(e.dir)];
          e.x = clamp(e.x + ux * e.top * 1.5 * dt, 0.3, FIELD_W - 0.3);
          e.y += uy * e.top * 1.5 * dt;
          e.pose = "down";
          const lies = (this.arc ? 0.8 : 0.55) * (this.mine(e) ? 1 - COVER.back(this.mine(e)!) : 1);
          if (this.lungeT <= 0) e.stun = this.rule(e.id).up?.(lies, this.ctx(e)) ?? lies; // he's on the ground either way
        } else {
          const [mx, my] = this.defMove;
          e.accel = (15 + (A(e.p, "acc", 65) - 60) * 0.3) * clamp(1.2 + (A(e.p, "agi", 70) - 60) * 0.04, 1.1, 2.8) * (this.rule(e.id).quick ?? 1);
          const air = this.ball.air;
          // Playing the ball: he runs to where it's coming down unless you steer him yourself.
          if (Math.hypot(mx, my) < 0.1 && this.ballGo && air) this.go(e, air.x1, air.y1, sp, dt);
          else if (Math.hypot(mx, my) < 0.1) this.go(e, e.x, e.y, 0, dt);
          else this.go(e, e.x + mx * 5, e.y + my * 5, sp * Math.min(1, Math.hypot(mx, my) * 1.25), dt);
          e.pose = Math.hypot(e.vx, e.vy) > 1 ? "run" : "cover";
        }
        continue;
      }
      if (e.id === this.readMan && !this.crash && carrier && this.t < e.readAt) {
        // The end who stayed home: he squares up on the quarterback until the ball is gone.
        if (this.ball.held !== qb.id) e.readAt = this.t + 0.25;
        else if (this.scramble) e.readAt = this.t;
        this.go(e, qb.x + (e.sx < qb.x ? -3.2 : 3.2), 0.4, e.top * 0.55, dt);
        e.pose = "cover";
        continue;
      }
      if (carrier && this.t >= e.readAt) {
        // Pursue on an angle that actually cuts him off: where will he be when I can get there? (Three passes of
        // "time to reach where he'll be" settle it.) A defender who can't win the race just runs him down from behind.
        const star = this.mine(carrier);
        const met = this.gap?.foe === e.id && !!this.gap.said && this.gap.said.k !== "through" && this.t - this.gap.said.at < 0.8;
        const sp = e.top * (1.05 + (A(e.p, "pur", 70) - 75) * 0.006 + (star ? CROWD.quick(star) : 0)) * (met ? HOLE.meets : this.gap?.said ? HOLE.chase : 1) * (this.rule(e.id).chase?.(1, this.ctx(e)) ?? 1);
        let lead = dist(e.x, e.y, carrier.x, carrier.y) / sp;
        for (let i = 0; i < 3; i++) lead = Math.min(2.2, dist(e.x, e.y, carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead) / sp);
        // Near the line there are blockers and cutbacks to respect, so nobody takes a perfect angle there; in the open field they do.
        lead *= carrier.y > 4 ? 1 : 0.35;
        // (Career: the last man stays over the top. sight.ts DEEP.)
        if (DEEP.honest && star && this.o.rated === carrier.id && this.o.play.run && !this.scramble && e === this.lastMan(carrier) && e.y - carrier.y > LAST.meets) {
          this.go(e, clamp(carrier.x + carrier.vx * 0.4, 0.5, FIELD_W - 0.5), carrier.y + LAST.cushion, sp, dt);
          e.pose = "run";
          continue;
        }
        // Safeties are the last line: until the runner is through the front they fill downhill under control and
        // mirror him from depth, so one missed tackle at the line isn't a touchdown.
        if (e.role.startsWith("S") && !e.man && carrier.y < 3 && e.y > carrier.y + 4) this.go(e, clamp(carrier.x + carrier.vx * 0.5, 0.5, FIELD_W - 0.5), Math.max(6, carrier.y + 5), sp * 0.8, dt);
        else this.go(e, clamp(carrier.x + carrier.vx * lead, 0.5, FIELD_W - 0.5), carrier.y + carrier.vy * lead, sp, dt);
        e.pose = "run";
        continue;
      }
      if (e.pose === "rush") {
        const b = e.mark ? this.byId.get(e.mark) : undefined;
        // The quarterback has left the pocket: a lineman can't hold a block on a man who is now chasing sideways,
        // so every rusher comes free within a beat (better rushers a little sooner). Bailing out buys a moment, not the down.
        if (!e.free && !e.bailed && (Math.abs(qb.x - MID) > 4.5 || (qb.y > -1.5 && (!this.under || this.t > 1)))) {
          e.bailed = true;
          e.winAt = Math.min(e.winAt ?? 3, this.t + clamp(0.8 - (Math.max(A(e.p, "prf"), A(e.p, "prp")) - 75) * 0.015 + (this.o.rng.next() - 0.5) * 0.4, 0.3, 1.2));
        }
        if (!e.free && this.t >= (e.winAt ?? 3)) {
          this.fire(e, "rushWin");
          if (this.mine(e)) this.burstTo = this.t + RUSH.burstFor;
          e.free = true;
          this.events.push("free");
        }
        if (!e.blk && this.o.play.kind === "run" && this.t < e.readAt) {
          // An unblocked blitzer on a run: still sorting out who has the ball.
          this.go(e, qb.x, qb.y, e.top * 0.3, dt);
        } else if (e.free || !b) {
          // Free: run to where the quarterback is going, not where he is, at full speed.
          if (this.ghost && this.t < this.ghost.until) {
            this.go(e, this.ghost.x, this.ghost.y, e.top * 0.45, dt);
            continue;
          }
          let lead = dist(e.x, e.y, qb.x, qb.y) / e.top;
          for (let i = 0; i < 2; i++) lead = Math.min(1.2, dist(e.x, e.y, qb.x + qb.vx * lead, qb.y + qb.vy * lead) / e.top);
          this.go(e, qb.x + qb.vx * lead, qb.y + qb.vy * lead, e.top * (e.bailed ? 0.97 : 0.92) * this.kick(e), dt);
        }
        else {
          const engaged = dist(e.x, e.y, b.x, b.y) < 1.3;
          // Engaged: the pocket slowly collapses.
          this.go(e, qb.x, qb.y, engaged ? 0.55 : e.top * 0.8, dt);
          // Bulled: the two of them go back together, into the quarterback's lap.
          if (engaged && this.t < this.drive.until && (this.mine(e) || this.rule(e.id).bull)) this.shove(e, b, qb, dt);
        }
        continue;
      }
      if (hunt.has(e)) {
        // Meet him where he'll cross the line, not where he is; once he's close, square up on him.
        const sp = e.top * (1 + (A(e.p, "pur", 70) - 75) * 0.005);
        if (hunt.get(e) === "spy") {
          // Mirroring him, between him and the sticks, in the way of the short throw to that side as well.
          this.go(e, clamp(qb.x + qb.vx * 0.55, 1, FIELD_W - 1), clamp(e.y * 0.6 + 1.6, 3.2, 7), sp, dt);
          e.pose = "cover";
          continue;
        }
        let lead = dist(e.x, e.y, qb.x, qb.y) / sp;
        for (let i = 0; i < 2; i++) lead = Math.min(1.4, dist(e.x, e.y, qb.x + qb.vx * lead, qb.y + Math.max(0, qb.vy) * lead) / sp);
        const close = dist(e.x, e.y, qb.x, qb.y) < 4;
        this.go(e, clamp(qb.x + qb.vx * lead, 0.8, FIELD_W - 0.8), close ? qb.y + qb.vy * lead : Math.max(0.6, qb.y + qb.vy * lead), sp, dt);
        e.pose = "run";
        continue;
      }
      if (e.beat > 0) {
        // Beaten on the break (or off the line): his feet are still going the old way, or stuck in the ground.
        // He can't plant and drive on the receiver or the ball until it's over.
        e.beat -= dt;
        if (this.ball.air) e.react -= dt;
        this.go(e, e.x + e.bdx * 3, e.y + e.bdy * 3, e.bdx || e.bdy ? e.top * Math.min(0.6, 0.12 + e.beat * 1.3) : 0, dt);
        e.pose = "cover";
        continue;
      }
      const air = this.ball.air;
      if (air) {
        // Break on the ball after reacting — only defenders close enough to matter.
        e.react -= dt;
        // His own man's ball he always plays; anyone else only if it's thrown into his area.
        // (A ball that hangs gives help more time to get there, so it draws from farther away.)
        const near = dist(e.x, e.y, air.x1, air.y1) < (e.man === air.to ? 14 : helpRange(air.dur));
        if (e.react <= 0 && near) {
          // The man on the receiver is already running with him; zone defenders have to plant and drive.
          const [cx, cy] = this.contestPoint(e, air.x0, air.y0, air.x1, air.y1, air.kind, air.to);
          this.go(e, cx, cy, e.top * (e.man === air.to ? 1 : 0.92), dt);
          e.pose = "run";
          continue;
        }
      }
      if (e.man) {
        const r = this.byId.get(e.man);
        if (r) {
          // Trail where he was a beat ago; better route runners gain a bigger beat.
          const delay = (this.mine(r) ? 1 - SHADOWED.tight(this.mine(r)!) : 1) * (clamp(0.06 + (A(r.p, "rte", 65) - A(e.p, "man", 65)) * 0.009 + this.ease * 0.05 + (r.ab === "route" ? 0.035 : 0) - (e.ab === "lockdown" ? 0.03 : 0), 0.03, 0.32) + (this.o.play.kind === "screen" && r.role === this.o.play.read ? 0.4 * (1 - this.keyed * 0.3) : 0)); // a screen sells something else first
          // Running with him deep, the defender is in phase: less of a trail.
          const h0 = this.hist.find((x) => x.t >= this.t - delay * (r.y > 12 ? 0.45 : 1))?.pos[r.id] ?? [r.x, r.y];
          const h: [number, number] = [h0[0], h0[1]];
          // Off coverage keeps a cushion until the receiver eats it up; deep down the field he plays over the top.
          const cushion = clamp(e.y - r.y, 0, 6) > 1.5 && r.y < 9 ? 1.2 : r.y > 12 ? 1.6 : 0.3;
          // A receiver coming straight at him: he holds his ground and mirrors instead of walking up into the route
          // (which used to leave him turning to chase from a dead stop, yards behind every deep ball).
          if (e.jumpT > 0) {
            // He read the break and is sitting on it: inside the receiver, between him and the quarterback.
            e.jumpT -= dt;
            const [fx, fy] = this.future(r, 0.3);
            const m = Math.hypot(qb.x - fx, qb.y - fy) || 1;
            // (He broke with the receiver or before him, so for this beat he isn't the one reacting.)
            this.go(e, fx + ((qb.x - fx) / m) * e.jumpD, fy + ((qb.y - fy) / m) * e.jumpD, e.top * 1.08, dt);
            e.pose = "cover";
            continue;
          }
          // Inside leverage: he plays on the receiver's inside hip (the quarterback's side), so anything breaking in
          // has to come across his face. Better man corners hold more of it; a beaten one (in trail) has lost it.
          const shade = e.trailT > 0 || !this.routeOf(r) || this.o.play.kind === "run" ? 0 : clamp((qb.x - r.x) / 4, -1, 1) * clamp(0.3 + (A(e.p, "man", 65) - 70) * 0.022, 0.15, 0.85);
          h[0] += shade;
          const was = this.hist.find((x) => x.t >= this.t - 0.25)?.pos[r.id];
          const up = was ? (r.y - was[1]) / Math.max(0.05, Math.min(0.25, this.t)) : 0;
          const gap = e.y - r.y;
          if (up > 3 && gap >= 3.2) this.go(e, h[0], e.y, e.top * 0.6, dt);
          else if (up > 4.5 && gap > -2.5) {
            // He's on him and still climbing: turn and run, staying on top. This is what takes the go ball away, and
            // it's why a route that breaks off underneath comes open. Once a play, as the receiver reaches him, the
            // release is decided: a better, faster receiver sometimes stacks him clean and the deep ball is on.
            if (!e.stemmed) {
              e.stemmed = true;
              const edge = (A(r.p, "rte", 65) + A(r.p, "spd", 80)) / 2 - (A(e.p, "man", 65) + A(e.p, "spd", 80)) / 2;
              if (this.o.rng.next() < clamp(0.3 + edge * 0.02 + (r.ab === "burner" ? 0.15 : 0) - (e.ab === "lockdown" ? 0.12 : 0) + this.ease * 0.08 + (r.clean ?? 0), 0.08, r.clean ? 0.9 : 0.7)) {
                // Stacked: his hips are a beat late turning to run.
                e.beat = Math.max(e.beat, 0.35 + this.o.rng.next() * 0.3);
                [e.bdx, e.bdy] = [0, 0];
                this.events.push(`release:${r.id}`);
                if (r.ab === "burner") this.star(r);
              }
            }
            this.go(e, h[0], r.y + 0.9 + up * 0.08, e.top, dt);
          } else {
            // Out of position, a good man corner closes faster than a poor one (recovery speed).
            const behind = dist(e.x, e.y, h[0], h[1] + cushion) > 1.1;
            this.go(e, h[0], h[1] + cushion, e.top * (behind ? 1 + clamp((A(e.p, "man", 65) - 70) * 0.0028, 0, 0.075) : 1), dt);
          }
          e.pose = "cover";
        }
        continue;
      }
      // Arcade career: they have two on him whatever the coverage. The spare safety leaves his grass for it.
      const his = this.o.double && this.userOff ? this.byId.get(this.userOff) : undefined;
      if (his && e.role === "S2" && this.mine(his) && this.routeOf(his)) {
        const m = Math.hypot(qb.x - his.x, qb.y - his.y) || 1;
        // Over the top once he is going deep, under and inside before.
        const k = his.y > 11 ? -2.2 : 1.6;
        this.go(e, his.x + ((qb.x - his.x) / m) * k, his.y + ((qb.y - his.y) / m) * k, e.top, dt);
        e.pose = "cover";
        continue;
      }
      const z = this.zoneOf(e);
      if (z) {
        let [zx, zy] = [z[0], z[1]];
        const mine = this.targets.filter((r) => Math.abs(r.x - zx) < (z[2] ? 8 : 6.5) && (z[2] ? r.y > 6 : r.y < 11 && r.y > -1));
        if (z[2]) {
          // Deep zone: stay over the top of the deepest man in the area.
          const deepest = mine.sort((a, b) => b.y - a.y)[0];
          if (deepest) {
            const near = this.mine(e) ? COVER.match(this.mine(e)!) : 0;
            zy = Math.max(zy, deepest.y + 2.2 - near * 4 + this.known * ARC.known.deep - (A(e.p, "zon", 65) - 70) * 0.02);
            zx = zx * (0.45 - near) + deepest.x * (0.55 + near);
          } else zy = Math.max(zy, this.t * 2 + 11);
        } else {
          const close = mine.sort((a, b) => dist(a.x, a.y, zx, zy) - dist(b.x, b.y, zx, zy))[0];
          if (close) {
            // Better zone defenders match the man in their area tighter instead of guarding grass.
            // (On a play they've seen over and over they stop guarding grass and go find the first read.)
            const w = clamp(0.5 + (A(e.p, "zon", 65) - 78) * 0.009, 0.32, 0.66) + (this.mine(e) ? COVER.match(this.mine(e)!) : 0) + (close.role === this.o.play.read ? this.keyed * 0.13 : this.known * ARC.known.zone) + (this.o.double && close.id === this.userOff ? 0.25 : 0);
            zx = zx * (1 - w) + close.x * w;
            zy = zy * (1 - w) + (close.y + 1) * w;
          }
        }
        this.go(e, zx, zy, e.top * (z[2] && zy - e.y > 1 ? 0.98 : 0.82), dt);
        e.pose = "cover";
        continue;
      }
      // Career: a second man on the receiver who has been killing them, under and inside while the corner has him over the top.
      const star = this.o.double && this.userOff ? this.byId.get(this.userOff) : undefined;
      if (star && e.role === "S2" && this.routeOf(star)) {
        const m = Math.hypot(qb.x - star.x, qb.y - star.y) || 1;
        this.go(e, star.x + ((qb.x - star.x) / m) * 2, star.y + ((qb.y - star.y) / m) * 2, e.top, dt);
        e.pose = "cover";
        continue;
      }
      // Man-look safeties: S1 plays deep middle over the deepest route; a spare S2 robs the middle.
      const byDepth = [...this.targets].sort((a, b) => b.y - a.y);
      const deepest = byDepth[0];
      // With two or more receivers running deep, the spare safety gets over the top of the next one instead of sitting short.
      const second = byDepth.find((r) => r !== deepest && r.y > 11 && Math.abs(r.x - (deepest?.x ?? MID)) > 6);
      // The free safety is the last line: he stays deep in the middle and only leans toward a route that is really
      // threatening him (past 12 yards). He does not come down and sit on an in or a slant; that used to put a second
      // defender on whichever route was deepest, so nobody underneath was ever open against man.
      const read = this.keyed >= 2 ? this.targets.find((r) => r.role === this.o.play.read) : undefined;
      const last = this.manSafety() ? e.role.startsWith("S") : e.role === "S1";
      if (last && read && (!deepest || deepest === read || deepest.y < 16)) {
        // They know who this is going to: the free safety leaves the middle and gets over the top of him.
        this.go(e, MID * 0.25 + read.x * 0.75, Math.max(9, read.y + 3), e.top * 0.92, dt);
      }
      else if (last && deepest) {
        const lean = clamp((deepest.y - 10) / 10, 0, 0.45);
        this.go(e, MID * (1 - lean) + deepest.x * lean, Math.max(15, deepest.y + 6 + this.known * ARC.known.deep), e.top * 0.9, dt);
      }
      else if (second) this.go(e, MID * 0.35 + second.x * 0.65, second.y + 2.5 + this.known * ARC.known.deep, e.top * 0.92, dt);
      else this.go(e, MID, 8, e.top * 0.6, dt);
      e.pose = "cover";
    }

    // --- pressure and sacks
    if (this.phase === "live") {
      let p = 0;
      for (const e of this.ents) {
        if (e.side !== "d" || (e.pose !== "rush" && e.id !== this.userDef)) continue;
        const d = dist(e.x, e.y, qb.x, qb.y);
        if (e.id === this.userDef) {
          // A controlled defender in the backfield is pressure, and a sack if he gets there (lunging reaches farther).
          p = Math.max(p, clamp(1 - (d - 0.9) / 5, 0, 1) * (e.y < 1 ? 1 : 0));
          if (d < (this.lungeT > 0 ? 1.5 : 0.95) && e.stun <= 0) {
            if (this.arc && this.slips(e)) continue;
            if (this.ridOf(e)) return;
            qb.pose = "down";
            // A sack you dive into can knock it loose.
            if (this.lungeT > 0 && this.o.rng.next() < (this.rule(e.id).jarsPasser ?? 0.07) * Math.exp(-(A(qb.p, "bsc", 75) - 75) * 0.04)) {
              this.fire(e, "bigHit");
              this.events.push("fumble");
              if (this.o.rng.next() < 0.5) return this.finish({ kind: "fum", yards: -Math.max(1, Math.round(-qb.y)), air: 0, target: qb.id, by: e.id, td: false, note: `Strip sack! ${e.p.n} knocks it out and the defense has it` });
            }
            return this.finish({ kind: "sack", yards: -Math.max(1, Math.round(-qb.y)), air: 0, by: e.id, td: false, note: `Sacked by ${e.p.n}` });
          }
          continue;
        }
        p = Math.max(p, e.free ? clamp(1 - (d - 0.9) / 5, 0, 1) : clamp(0.6 - (d - 1.5) / 4, 0, 0.6));
        if (d < 0.95) {
          if (this.arc && this.slips(e)) continue;
          if (this.ridOf(e)) return;
          const loss = Math.round(-qb.y);
          e.pose = "run";
          qb.pose = "down";
          if (this.arc && e.stun > 0) continue;
          return this.finish({ kind: "sack", yards: -Math.max(1, loss), air: 0, by: e.id, td: false, note: `Sacked by ${e.p.n}` });
        }
      }
      this.pressure = p;
      if (this.field) {
        this.field.see(this.eyes, this.t);
        // A window that has closed: the corner is back on him, and one who let him go on purpose is sitting on the ball.
        for (const c of this.field.closed(this.t, this.ball.air?.to)) {
          const d = this.byId.get(c.foe);
          if (d) [d.beat, d.trailT, d.jumpT, d.jumpD] = [0, 0, c.bait ? 1.1 : d.jumpT, c.bait ? 0.9 : d.jumpD];
        }
      }
      // Open/covered rings, as well as this quarterback sees them.
      if (this.t >= this.ringAt) {
        const awr = A(qb.p, "awr", 70);
        // (A slower quarterback is a beat late seeing it. He used to see it wrong one time in five as well, which on a
        // screen is just a ring that lies.)
        this.ringAt = this.t + clamp(0.08 + (95 - awr) * 0.007, 0.08, 0.28);
        for (const r of this.targets) {
          // The odds the catch would be made if he threw it now: the same math the catch itself uses.
          // The ring is about the coverage: how much of the catch the defense is taking away. (How hard the throw is
          // on its own, a bomb against a short one, the passer can see for himself.)
          const { p: real, free } = this.readCatch(r), him = this.o.take && this.byId.get(this.o.take.by);
          // (He misses a man: then it looks at least as open to him as it is.)
          const p = him && this.rule(him.id).unseen?.(this.ctx(him)) ? Math.max(real, this.readCatch(r, undefined, true).p) : real;
          this.open[r.id] = p;
          void free;
          const odds = p;
          // (Receiver against corner: he has just beaten him. The passer sees that.)
          const ring: Ring = this.oo && !this.oo.guard && r.id === this.oo.me && this.t < this.oo.won ? 2 : odds >= RING_OPEN ? 2 : odds >= RING_TIGHT || (this.oo && !this.oo.guard && r.id === this.oo.me && this.oo.line?.says === "by" && !this.oo.last) ? 1 : 0;
          this.rings[r.id] = this.field ? this.field.ring(r.id, this.t, ring, this.ents.some((d) => d.man === r.id)) : ring;
        }
      }
      if (this.t > 9) return this.finish({ kind: "away", yards: 0, air: 0, td: false, note: "Nobody open: thrown away" });
    }

    // --- the ball in the air
    const air = this.ball.air;
    if (air) {
      air.t += dt;
      const u = clamp(air.t / air.dur, 0, 1);
      this.ball.x = air.x0 + (air.x1 - air.x0) * u;
      this.ball.y = air.y0 + (air.y1 - air.y0) * u;
      this.ball.z = Math.sin(u * Math.PI) * air.peak;
      // Arcade career: the person's own rusher, with the throw going by him, gets a hand up. One go at each throw.
      const rusher = this.o.rated && !this.batted && u < 0.25 ? this.byId.get(this.o.rated) : undefined;
      if (rusher && this.mine(rusher) && rusher.pose === "rush" && rusher.stun <= 0 && dist(rusher.x, rusher.y, this.ball.x, this.ball.y) < BAT.near(this.mine(rusher)!)) {
        this.batted = true;
        if (this.o.rng.next() < BAT.odds(this.mine(rusher)!)) {
          if (this.o.rng.next() < BAT.pick) return this.pickedOff(rusher, { yards: 0, air: Math.round(air.y1), target: air.to, td: false });
          return this.finish({ kind: "inc", yards: 0, air: Math.round(air.y1), target: air.to, by: rusher.id, td: false, note: `Batted down by ${rusher.p.n}` });
        }
      }
      // A defender standing in a low ball's path gets a hand on it.
      if (u > 0.18 && u < 0.88 && this.ball.z < 1.7) {
        for (const e of this.ents) {
          if (e.side !== "d" || e.stun > 0 || e.pose === "rush" || e.blk) continue;
          // (A throw to an open man isn't batted by someone who wandered into the lane after it left, unless a person put him there.)
          if ((air.promise ?? 0) >= PROMISE[2] && e.id !== this.userDef) continue;
          const own = this.mine(e);
          if (dist(e.x, e.y, this.ball.x, this.ball.y) < 0.6 + (own ? COVER.arms(own) : 0)) {
            const pick = this.o.rng.next() < clamp(0.05 + (A(e.p, "bsk", 62) - 70) * 0.005, 0.02, 0.25) * (e.ab === "hawk" ? 1.5 : 1) * (1 + this.pk(e, "picks"));
            const tgt = this.byId.get(air.to);
            if (pick) return this.pickedOff(e, { yards: 0, air: Math.round(air.y1), target: air.to, td: false });
            return this.finish({ kind: "inc", yards: 0, air: Math.round(air.y1), target: air.to, by: e.id, td: false, note: `Batted down by ${e.p.n}${tgt ? "" : ""}` });
          }
        }
      }
      if (u >= 1) {
        const mine = this.userDef ? this.byId.get(this.userDef) : undefined;
        if (this.holdFor("ball", this.o.arcade?.far !== "d" || (!!mine && dist(mine.x, mine.y, air.x1, air.y1) < 5))) return;
        return this.arrive();
      }
    }

    // --- the ball carrier
    if (carrier) {
      const run = this.o.play.run;
      const kind = this.o.play.kind === "run" || this.scramble ? ("run" as const) : ("pass" as const);
      this.moveCd = Math.max(0, this.moveCd - dt);
      this.seeLane(carrier, dt);
      // (A takeover can show the back his lane before the ball is his.)
      const back = this.o.take && this.rule(this.o.take.by).lane?.early ? this.byId.get(this.o.take.by) : undefined;
      if (back && back !== carrier) this.seeLane(back, dt);
      if (this.gap) this.openHole(dt), this.stepHole(dt);
      if (run && this.ball.held === qb.id && (carrier !== qb || this.t < (run.delay ?? 0))) {
        // Before the exchange: (a wait on a draw, a false step on a counter,) to the mesh point, then the ball is his.
        const wait = run.delay ?? 0;
        if (this.t < wait) {
          carrier.pose = carrier === qb ? "drop" : "set";
          return;
        }
        if (run.via && !carrier.done) {
          this.go(carrier, run.via[0], run.via[1], carrier.top * 0.9, dt);
          if (dist(carrier.x, carrier.y, run.via[0], run.via[1]) < 0.6 || this.t > wait + 0.6) carrier.done = true;
          carrier.pose = "run";
          return;
        }
        // (With a read on, he and the back ride it together for a beat.)
        this.go(carrier, run.mesh[0], run.mesh[1], carrier.top * (this.readMan ? 0.62 : this.mover === carrier ? 1 : 0.92), dt);
        carrier.pose = "run";
        if ((run.toss && this.t > 0.3) || (dist(carrier.x, carrier.y, run.mesh[0], run.mesh[1]) < 0.8 && (!this.readMan || this.t > READ_RIDE)) || this.t > wait + 1.6) {
          this.ball.held = carrier.id;
          this.runT = 0;
          this.events.push("handoff");
          if (this.readMan) this.events.push(this.crash ? "read:wrong" : "read:right");
        }
        return;
      }
      if (this.secureT > 0) {
        // Coming down with it. The hit he's about to take waits until his feet are under him, so a catch in a crowd is
        // something you see: he goes up, he has it, then he's tackled.
        this.secureT -= dt;
        // (Arcade: who is waiting for him shows while he is still coming down, and a press a beat early counts.)
        if (this.arc) this.seeTacklers(carrier);
        carrier.x = clamp(carrier.x + carrier.vx * dt, 0.7, FIELD_W - 0.7);
        carrier.y = Math.min(carrier.y + carrier.vy * dt, 109.5 - this.o.los);
        carrier.pose = "catch";
        [this.ball.x, this.ball.y, this.ball.z] = [carrier.x, carrier.y, 0];
        return;
      }
      if (this.arc) {
        this.moveHeat = Math.max(0, this.moveHeat - ARC.rest * dt);
        this.hopT = Math.max(0, this.hopT - dt);
        this.boostT = Math.max(0, this.boostT - dt);
      }
      this.runT += dt;
      // Gathering the ball, then up to speed; a ball in his hands costs a little top speed.
      let sp = carrier.top * 0.97 * clamp((this.mover && this.mover === carrier ? 1 : run?.toss ? 0.7 : run || this.o.play.kind === "screen" ? 0.8 : 0.68) + this.runT * 0.9, 0.5, 1);
      if (this.truckT > 0) {
        this.truckT -= dt;
        sp *= 0.84;
      }
      // (Career badges: a step faster in the open field, and a quarterback who has taken off. A quarterback on the run is
      // tucking the ball and looking around: he never quite gets to a back's top gear.)
      sp *= 1 + (this.runT > 1.2 ? this.pk(carrier, "breakaway") : 0) + (this.scramble ? this.pk(carrier, "scramble") - (this.readMan ? 0.02 : 0.1) : 0);
      // Breaking a tackle costs a few steps: that's when the pursuit catches up.
      if (this.stumbleT > 0) {
        this.stumbleT -= dt;
        sp *= 0.55;
      }
      // A juke isn't free: he gives up a little speed coming out of it.
      if (this.jukeT > 0 && this.truckT <= 0) sp *= this.arc && this.jukeDir === 0 ? 0.35 : 0.86;
      if (this.spinT > 0) {
        this.spinT -= dt;
        sp *= 0.8;
      }
      if (this.arc) sp *= 1 - Math.min(4, Math.max(0, this.moveHeat - 1)) * ARC.legs;
      if (this.arc) sp *= this.boostT > 0 ? 1.12 : this.hopT > 0 ? 0.94 : 1;
      const own = this.mine(carrier);
      // (A takeover's ball can take him off his stride to hang on to it: Rocket Arm.)
      if (carrier !== this.qb) sp *= this.rule(this.qb.id).stride?.(this.runT) ?? 1;
      if (own) sp *= 1 + Math.max(this.runT < CARRY.burstFor ? CARRY.burst(own) : 0, kind === "pass" && this.runT < CARRY.turnFor ? CARRY.turn(own) : 0);
      // With the ball he cuts harder than he does running a route: agility is how sharp.
      carrier.accel = (15 + (A(carrier.p, "acc", 65) - 60) * 0.3) * clamp(1.25 + (A(carrier.p, "agi", 70) - 60) * 0.05, 1.1, 3.2);
      if (this.drag) sp = Math.min(sp, this.drag.speed);
      const runs = this.rule(carrier.id).run;
      if (runs) ({ sp, accel: carrier.accel } = runs({ sp, accel: carrier.accel }, this.ctx(carrier)));
      // (Moves the Chains: he turns up the field, and lays out for the last of it.)
      const goal = this.rule(carrier.id).past !== undefined ? this.takeMemo["past"] : undefined, short = (goal ?? 0) - carrier.y;
      if (goal !== undefined && this.diveT <= 0) {
        this.dirVec = [0, 1];
        if (short <= 2.8 && this.t - this.caughtAt > 0.12) {
          this.diveT = clamp(short / (carrier.top * 1.2), 0.14, 0.4);
          [carrier.vx, carrier.vy] = [0, Math.max(3, carrier.vy)];
          this.events.push("dive");
        }
      }
      const diving = this.diveT > 0;
      if (diving) {
        // Laid out: straight ahead the way he was heading, a little faster than he runs.
        this.diveT -= dt;
        const v = Math.hypot(carrier.vx, carrier.vy);
        const [ux, uy] = v > 1 ? [carrier.vx / v, carrier.vy / v] : [0, 1];
        carrier.x = clamp(carrier.x + ux * carrier.top * 1.2 * dt, 0.3, FIELD_W - 0.3);
        carrier.y += uy * carrier.top * 1.2 * dt;
        carrier.pose = "down";
      } else if (this.holeOn && !this.dirVec) this.go(carrier, this.gap!.x, HOLE.behind, carrier.top * HOLE.patient, dt);
      else if (this.gap?.said && !this.dirVec && this.t - this.gap.said.at < 0.75) {
        // Through it (or into it): the way he flicked, and up.
        const { way, k, at } = this.gap.said, t = this.t - at;
        this.go(carrier, clamp(this.gap.x + (k === "late" ? (this.gap.show?.way ?? 0) * 1.4 : way * (k === "through" ? HOLE.side : 0.9)), 1, FIELD_W - 1), t < 0.45 ? Math.max(1.6, carrier.y + 2.2) : carrier.y + 7, sp, dt);
      } else if (this.dirVec) this.go(carrier, clamp(carrier.x + this.dirVec[0] * 6, 0.4, FIELD_W - 0.4), carrier.y + this.dirVec[1] * 6, sp, dt);
      else if (run && !this.steered && carrier.y < run.aim[1] && this.runT < 1.8) this.go(carrier, run.aim[0], run.aim[1] + 1, sp, dt);
      else this.go(carrier, clamp(carrier.x + this.steer * 7, this.o.out ? 0.2 : 1, FIELD_W - (this.o.out ? 0.2 : 1)), carrier.y + 6 - Math.abs(this.steer) * 3.4, sp, dt);
      if (this.jukeT > 0) {
        this.jukeT -= dt;
        const k = clamp(0.6 + (A(carrier.p, "agi", 70) - 70) * 0.03, 0.4, 1.5);
        carrier.x = clamp(carrier.x + this.jukeDir * carrier.top * k * dt, 0.3, FIELD_W - 0.3);
      }
      if (!diving) carrier.pose = "run";
      this.ball.x = carrier.x;
      this.ball.y = carrier.y;
      this.ball.z = 0;
      // He falls forward: more with a head of steam, more still with the shoulder down.
      // A handoff is a back running downhill: he finishes forward.
      const gain = () => Math.round(carrier.y + (this.truckT > 0 ? 1.4 : (run ? 0.3 : 0) + (run ? 0.8 : 0.7) * clamp(Math.hypot(carrier.vx, carrier.vy) / carrier.top, 0, 1)) + this.pk(carrier, "fallFwd"));
      const air = kind === "pass" ? Math.round(this.catchY) : 0;
      if (this.o.los + carrier.y >= 100) return this.finish({ kind, yards: 100 - this.o.los, air, target: carrier.id, td: true, note: "Touchdown" });
      if (carrier.x <= 0.6 || carrier.x >= FIELD_W - 0.6) return this.finish({ kind, yards: gain(), air, target: carrier.id, td: false, note: "Out of bounds" });
      if (diving) {
        // A dive ends the play where he lands (or where he's touched).
        const touched = this.ents.find((e) => e.side === "d" && e.stun <= 0 && dist(e.x, e.y, carrier.x, carrier.y) < 0.9);
        if (this.diveT <= 0 || (touched && goal === undefined)) return this.finish({ kind, yards: Math.round(carrier.y), air, target: carrier.id, by: touched?.id, td: false, note: "Dives forward" });
        return;
      }
      if (this.arc) {
        this.seeTacklers(carrier);
        if (this.drag) {
          const e = this.hauls(carrier);
          if (e) this.collide(e, carrier, { kind, air, gain });
          return;
        }
        for (const e of this.ents) {
          if (e.side !== "d" || e.stun > 0) continue;
          // (Through the hole: nobody who has a man on him gets a hand on him there, and the man he beat has none to give.)
          if (this.gap && ((this.slipT > 0 && (e.blk || e.role.startsWith("DL"))) || this.holeOn || (e.id === this.gap.foe && e.beat > 0))) continue;
          const me = e.id === this.userDef;
          if (dist(e.x, e.y, carrier.x, carrier.y) < (e.blk ? 0.8 : me && this.lungeT > 0 ? 1.5 : me && this.wrapT > 0 ? 1.15 : 0.95) + (this.there(e) && !e.blk ? TACKLE.reach(this.there(e)!) * (e.role.startsWith("DL") ? 1 : COVER.grip) : 0) + (e.blk ? 0 : (this.rule(e.id).reach?.(carrier, this.ctx(e)) ?? 0))) {
            // (Only a contact the far player has a say in: any tackle when he's the runner, his own man's when he's defending.)
            if (this.holdFor(`t${e.id}`, this.o.arcade?.far !== "d" || me)) return;
            this.hung.delete(`t${e.id}`);
            if (this.collide(e, carrier, { kind, air, gain })) return;
          }
        }
        return;
      }
      for (const e of this.ents) {
        if (e.side !== "d" || e.stun > 0) continue;
        const held = !!e.blk;
        const diving = e.id === this.userDef && this.lungeT > 0;
        if (dist(e.x, e.y, carrier.x, carrier.y) < (held ? 0.8 : diving ? 1.5 : 0.95)) {
          const elude = Math.max(A(carrier.p, "elu", 60), A(carrier.p, "pow", 60), A(carrier.p, "yac", 60)) + (carrier.ab === "yac" ? 6 : 0);
          const slowed = 1 - clamp(Math.hypot(carrier.vx, carrier.vy) / carrier.top, 0, 1);
          let p = 0.86 + slowed * 0.12 + (A(e.p, "tak", 68) - 74) * 0.013 - (elude - 80) * 0.012 + this.pk(e, "tackle") - this.pk(carrier, "stiff");
          // A juke works on the man in front of him; lowering the shoulder works on anyone he's running at.
          if (this.truckT > 0) p -= (0.18 + (A(carrier.p, "pow", 65) - A(e.p, "tak", 68)) * 0.014 + (carrier.ab === "truck" ? 0.1 : 0) + this.pk(carrier, "truck")) * (e.ab === "enforcer" ? 0.5 : 1);
          // Timing: a tackler who arrives while the juke is still happening, or into a spin, is grabbing at air.
          // This is the skill on offense: the same button pressed a beat early or late is worth nothing.
          if (this.jukeT > 0) p -= clamp(0.1 + (A(carrier.p, "agi", 70) - 75) * 0.01 + (carrier.ab === "ankle" ? 0.06 : 0), 0.05, 0.28) + this.pk(carrier, "juke");
          if (this.spinT > 0) p -= clamp(0.3 + (A(carrier.p, "agi", 70) - 75) * 0.01 + (A(carrier.p, "elu", 65) - 75) * 0.008, 0.15, 0.5) + this.pk(carrier, "spin");
          if (e.ab === "enforcer") p += 0.07;
          // Quarterbacks go down easier than backs do.
          if (this.scramble) p += 0.1;
          // The last man back doesn't gamble: he breaks down and makes the sure tackle.
          if (carrier.y > 6 && !this.ents.some((x) => x.side === "d" && x !== e && x.stun <= 0 && !x.blk && x.y > carrier.y + 1)) p += 0.09;
          p = clamp(p, 0.2, 0.97) * (held ? 0.3 : 1);
          // The hit stick: a dive that lands is a sure tackle, unless he's mid-juke or lowering the shoulder, and then it whiffs.
          if (diving) p = this.jukeT > 0 || this.truckT > 0 || this.spinT > 0 ? 0.2 : Math.max(p, 0.95);
          // Going for the ball instead of the man: an arm tackle.
          const stripping = e.id === this.userDef && this.stripT > 0 && !diving;
          if (stripping) p *= 0.62;
          if (this.o.rng.next() < p) {
            carrier.pose = "down";
            this.fire(e, "tackle");
            // The ball can come out: a hit stick that lands or a runner who lowered his shoulder into it is when it happens most.
            // Ball security decides how often; whoever falls on it is a coin flip.
            const loose = (0.008 + (diving ? 0.05 : 0) + (stripping ? clamp(0.13 + (A(e.p, "tak", 68) - 75) * 0.003, 0.08, 0.2) : 0) + (this.truckT > 0 ? 0.02 : 0) + (e.ab === "enforcer" ? 0.01 : 0)) * Math.exp(-(A(carrier.p, "bsc", 75) - 75) * 0.04) * (1 - this.pk(carrier, "secure")) * (1 + this.pk(e, "bigHit"));
            if (this.o.los + carrier.y < 99 && this.o.rng.next() < loose) {
              this.events.push("fumble");
              if (this.o.rng.next() < 0.5) return this.finish({ kind: "fum", yards: Math.round(carrier.y), air, target: carrier.id, by: e.id, td: false, note: `Fumble! ${e.p.n} knocks it out and the defense has it` });
              return this.finish({ kind, yards: Math.round(carrier.y), air, target: carrier.id, by: e.id, td: false, note: `Fumbled, but the offense fell on it` });
            }
            // A hit stick that lands stops him cold: no falling forward for the extra yard.
            return this.finish({ kind, yards: diving ? Math.round(carrier.y - 0.4) : gain(), air, target: carrier.id, by: e.id, td: false, note: diving ? `Leveled by ${e.p.n}` : `Tackled by ${e.p.n}` });
          }
          e.stun = 0.9;
          carrier.vx *= 0.5;
          carrier.vy *= 0.5;
          this.stumbleT = clamp(0.5 - (A(carrier.p, "pow", 65) - 70) * 0.006, 0.25, 0.65) * (carrier.ab === "truck" ? 0.6 : 1);
          this.fire(carrier, this.jukeT > 0 ? "juke" : this.spinT > 0 ? "spin" : this.truckT > 0 ? "truck" : "stiff");
          this.events.push("broken");
          if (carrier.ab === "truck" || carrier.ab === "yac") this.star(carrier);
        }
      }
    }
  }

  /**
   * Arcade: the ball is up and it is coming near the defender a person has. He goes to it by himself, so the person's job
   * is the timing. A stick pointed clearly away from the ball takes him off it.
   */
  private pulled(e: Ent, dt: number): boolean {
    const air = this.ball.air;
    if (!air || e.id !== this.userDef || e.beat > 0 || this.lungeT > 0 || this.t < this.stallT || this.rushes(e)) return false;
    const m = dist(e.x, e.y, air.x1, air.y1);
    const his = this.mine(e);
    if (m > (e.man === air.to ? 14 : helpRange(air.dur) + (his && e.role.startsWith("S") ? COVER.range(his) : 0))) return false;
    const [mx, my] = this.defMove;
    const s = Math.hypot(mx, my);
    if (s >= 0.1 && m > 0.5 && (mx * (air.x1 - e.x) + my * (air.y1 - e.y)) / (m * s) < -0.35) return false;
    e.react -= dt;
    if (e.react > 0) {
      if (s >= 0.1) return false;
      this.go(e, e.x + e.vx * 0.3, e.y + e.vy * 0.3, e.top * 0.6, dt);
    } else {
      const [cx, cy] = this.contestPoint(e, air.x0, air.y0, air.x1, air.y1, air.kind, air.to);
      const own = this.mine(e);
      this.go(e, cx, cy, e.top * (this.ooWith && this.oo?.foe === e.id ? 1.16 : 1.02) * (own ? 1 + COVER.close(own) : 1) * (this.rule(e.id).closes ?? 1), dt);
    }
    e.pose = "run";
    return true;
  }

  /**
   * Career: move the player a person has taken. Returns false when the stick is idle or he is holding a block, and
   * then he plays the down like anyone else (runs his route, finds a man to block, goes to the ball).
   */
  // ---- receiver against corner (duel.ts)

  /** The two of them, and what the corner is showing: for the camera, the words and the moves. Null: this down has no such thing. */
  oo: {
    me: string;
    foe: string;
    stance: Stance;
    /** When his hands come (square in your face only), seconds after the snap. */
    punch: number;
    /** What became of the line, and when; null while it is still to be won. */
    line: { says: "by" | "even" | "jammed"; way: Way | 0; at: number } | null;
    /** Which way his hips are open (0 = square, backing up), since when, and until when. */
    hips: Way | 0;
    since: number;
    until: number;
    /** The last break: what it was, which way, when. */
    last: { says: "open" | "step" | "covered" | "trip"; way: Way | 0; grade: 0 | 1 | 2; at: number } | null;
    /** Seconds he is still open for: the passer sees that. */
    won: number;
    breaks: Way[];
    /** A person's corner: he is the one who flicks. What the receiver is up to, for him to read: `lean`, and when he goes off the line, which way. */
    guard: boolean;
    lean: Lean | null;
    off: { way: Way; at: number };
    /** What his last answer was. */
    said: { k: "held" | "beaten" | "read" | "bit" | "wrong" | "jumpy" | "late"; grade: 0 | 1 | 2; at: number } | null;
  } | null = null;
  private ooNext = 0;
  /** A corner's play on the ball, and when he pressed. */
  private ooBall: { play: BallPlay; at: number } | null = null;
  private ooHead: [number, number] = [0, 1];
  private ooSlow = 0;
  private ooQuick = 0;
  /** The back against the man in the hole. `x`: where the hole is. `said`: how it ended (null: still to come). */
  gap: { me: string; foe: string; x: number; from: number; show: Show | null; shown: number; said: { k: HoleSays; way: Way | 0; grade: 0 | 1 | 2; at: number } | null } | null = null;
  private gapNext = 0;
  /** Who closes behind the man in the hole, nearest first. */
  private gapNear: string[] = [];
  private slipT = 0;
  private findHole() {
    this.gap = null;
    const o = this.o.hole, run = this.o.play.run, me = o && this.byId.get(o.me);
    if (!o || !me || !this.arc || this.o.play.kind !== "run" || !run || this.runner !== me || this.readMan) return;
    const x = clamp(run.aim[0], 4, FIELD_W - 4);
    // The linebacker nearest to it, else whoever plays there: nobody blocks him, he is the back's to beat.
    const men = this.ents.filter((d) => d.side === "d" && !d.role.startsWith("DL") && !d.blk);
    const foe = men.sort((a, b) => Math.abs(a.x - x) + a.y * 0.5 + (a.role.startsWith("LB") || a.box ? 0 : 7) - (Math.abs(b.x - x) + b.y * 0.5 + (b.role.startsWith("LB") || b.box ? 0 : 7)))[0];
    if (!foe) return;
    foe.immune = 99;
    delete foe.mark;
    this.gapNear = men.filter((d) => d !== foe && (d.box || !d.role.startsWith("CB"))).sort((a, b) => dist(a.x, a.y, x, 4) - dist(b.x, b.y, x, 4)).slice(0, 3).map((d) => d.id);
    for (const id of this.gapNear) this.byId.get(id)!.immune = 1.6;
    this.gap = { me: me.id, foe: foe.id, x, from: -1, show: null, shown: 0, said: null };
  }
  /** Still to be decided: he has the ball, and the man in the hole is waiting for him. */
  get holeOn(): boolean {
    return !!this.gap && !this.gap.said && this.gap.from >= 0 && this.phase === "run" && !this.result;
  }
  /** A flick at the hole: a side, or up to just hit it. */
  hit(f: Flick): boolean {
    this.rec("o", "hit", f);
    const g = this.gap, me = g && this.byId.get(g.me), foe = g && this.byId.get(g.foe);
    if (!g || !me || !foe || !this.holeOn || f === "down" || f === "tap") return false;
    const way = (f === "left" ? -1 : f === "right" ? 1 : 0) as Way | 0;
    const { says, grade } = atHole(way, g.show, this.t);
    this.endHole(says, way, grade);
    return true;
  }
  private endHole(says: HoleSays, way: Way | 0, grade: 0 | 1 | 2) {
    const g = this.gap!, me = this.byId.get(g.me)!, foe = this.byId.get(g.foe)!;
    g.said = { k: says, way, grade, at: this.t };
    foe.immune = this.t + 1.5;
    // (Everybody has seen where he goes: whoever is free comes.)
    for (const e of this.ents) if (e.side === "d" && !e.blk) e.readAt = says === "through" && e !== foe ? this.t + HOLE.breath : Math.min(e.readAt, this.t + 0.05);
    this.say(`hole:${says}:${way}:${grade}:${g.foe}`);
    if (says === "through") {
      foe.beat = HOLE.beat[grade === 2 ? 0 : 1] + holeMore(me.p, foe.p);
      [foe.bdx, foe.bdy] = [-way * 0.8, -0.2];
      this.boostT = HOLE.burstFor;
      this.slipT = HOLE.slip;
      this.fire(me, "juke");
      this.earn("o", EARN.beat[grade === 2 ? 1 : 0]);
    } else if (says === "straight") {
      foe.beat = HOLE.straight * (grade ? 1.6 : 1);
      this.slipT = 0.3;
    }
  }
  /** The hole itself: whoever is blocking or blocked there goes to his side of it. */
  private openHole(dt: number) {
    const g = this.gap!;
    if (this.t < 0.12 || (g.said && this.t - g.said.at > 0.5)) return;
    for (const e of this.ents) {
      if (e.id === g.foe || e === this.qb || e.id === g.me || !(/^(OL|TE|WR|SLOT)/.test(e.role) || e.role.startsWith("DL") || e.blk)) continue;
      const d = e.x - g.x;
      if (e.y > 3.4 || e.y < -3 || Math.abs(d) >= HOLE.clear) continue;
      e.x = clamp(e.x + (d < 0 ? -1 : 1) * Math.min(HOLE.clear - Math.abs(d), HOLE.opens * dt), 1, FIELD_W - 1);
    }
  }
  /** The man in the hole and everybody round it, while it is being decided. */
  private stepHole(dt: number) {
    this.slipT = Math.max(0, this.slipT - dt);
    const g = this.gap;
    if (!g || g.said) return;
    const me = this.byId.get(g.me)!, foe = this.byId.get(g.foe)!, { rng } = this.o;
    if (this.ball.held !== g.me) return;
    if (g.from < 0) {
      g.from = this.t;
      this.gapNext = this.t + HOLE.first[0] + (HOLE.first[1] - HOLE.first[0]) * rng.next();
    }
    // Everybody else has his man, or his ground, until the two of them are done.
    for (const e of this.ents) {
      if (e.side !== "d" || e === foe) continue;
      if (e.blk) e.shedAt = Math.max(e.shedAt, this.t + 0.8);
      else (e.readAt = this.t + 0.1), (e.winAt = Math.max(e.winAt ?? 0, this.t + 0.5));
    }
    const l = g.show;
    if (!l && this.t >= this.gapNext) {
      const real = g.shown >= HOLE.most || rng.next() >= HOLE.fakes, h = hides(foe.p);
      g.show = { way: rng.next() < 0.5 ? -1 : 1, real, at: this.t, sinks: this.t + HOLE.sink + h, goes: this.t + HOLE.goes + h };
      g.shown++;
      this.say(`hole:show:${g.show.way}:${real ? 1 : 0}:${g.foe}`);
    } else if (l && !l.real && this.t >= l.goes) {
      g.show = null;
      this.gapNext = this.t + HOLE.next[0] + (HOLE.next[1] - HOLE.next[0]) * rng.next();
    } else if (l?.real && this.t >= l.goes + HOLE.after) return this.endHole("late", 0, 0);
    // Ran past him, or into him, with the stick.
    if (me.y > foe.y - 0.9 || (this.dirVec && me.y > 0.4)) this.endHole("straight", 0, 0);
  }
  /** Where he stands and goes while he waits for the back. True: moved. */
  private fillHole(e: Ent, dt: number): boolean {
    const g = this.gap;
    if (!g || g.said) return false;
    if (e.id !== g.foe) {
      // The others close on the hole too, one behind the other: once he is through there is a next man.
      if (this.t < 0.35 || e.blk || e.stun > 0 || e.role.startsWith("DL")) return false;
      const i = this.gapNear.indexOf(e.id);
      if (i < 0) return false;
      const [dx, y] = HOLE.behindHim[i]!;
      this.go(e, clamp(g.x + dx, 1.5, FIELD_W - 1.5), y, e.top * 0.72, dt);
      e.pose = "cover";
      e.dir = Math.PI;
      return true;
    }
    const me = this.byId.get(g.me)!, l = g.show, on = g.from >= 0;
    const x = on ? clamp(g.x * 0.55 + me.x * 0.45, g.x - 3.5, g.x + 3.5) : g.x;
    const going = l?.real && this.t >= l.sinks;
    this.go(e, x + (l ? l.way * (going ? 1.5 : 0.35) : 0), going ? 1 : 2.3, e.top * (going ? 0.75 : 0.5), dt);
    e.pose = on ? "cover" : "run";
    e.dir = Math.PI;
    return true;
  }
  private ooTo: Way | 0 = 0;
  private ooToAt = 0;
  /** Receiver against corner for the man who throws (duel-field.ts): every cut is a window he has to hit. Null: off, and nothing changes. */
  field: DuelField | null = null;
  /** Switch it on for this down. Arcade only, and only on a pass. */
  readBreaks(o: FieldOptions = {}) {
    this.field = this.arc && this.o.play.kind === "pass" ? new DuelField(o) : null;
  }
  /** The same for a line-up made by hand (Park football), once everybody stands where he should. */
  meetMan(o: NonNullable<PlayOptions["oneOnOne"]>) {
    this.o = { ...this.o, oneOnOne: o };
    this.faceUp();
  }
  private faceUp() {
    this.oo = null;
    const o = this.o.oneOnOne;
    if (!o || !this.arc || this.o.play.kind !== "pass") return;
    const him = this.byId.get(o.me);
    // (A corner: the receiver he has; in a zone the widest one on his side.)
    const outs = this.skill.filter((e) => !!this.routeOf(e) && !/^(RB|QB)$/.test(e.role));
    const me = o.guard ? (outs.find((e) => e.id === him?.man) ?? outs.sort((a, b) => Math.abs(a.x - (him?.x ?? MID)) - Math.abs(b.x - (him?.x ?? MID)))[0]) : him;
    if (!him || !me || !this.routeOf(me) || (o.guard && this.rushes(him))) return;
    // The man on him; in a zone the nearest one picks him up and goes with him.
    const foes = this.ents.filter((d) => d.side === "d" && !this.rushes(d) && !d.role.startsWith("DL"));
    const foe = (o.guard ? him : undefined) ?? foes.find((d) => d.man === me.id) ?? foes.filter((d) => !d.man).sort((a, b) => dist(a.x, a.y, me.x, me.y) + (a.role.startsWith("CB") ? 0 : 6) - (dist(b.x, b.y, me.x, me.y) + (b.role.startsWith("CB") ? 0 : 6)))[0];
    if (!foe) return;
    // (Whoever had this man before has none now, and the corner nobody else.)
    if (o.guard) for (const d of foes) if (d !== foe && d.man === me.id) foe.man ? (d.man = foe.man) : delete d.man;
    // Out wide, alone with him: he changes places with whoever stands farthest out on the nearer side, and so do the men on them.
    const mineIs = Math.sign(me.x - MID) || 1, to = o.both && this.o.rng.next() < 0.5 ? -mineIs : mineIs;
    const wide = this.skill.filter((e) => e !== me && e.y > -4 && Math.sign(e.x - MID) === to).sort((a, b) => Math.abs(b.x - MID) - Math.abs(a.x - MID))[0];
    if (wide && (to !== mineIs || Math.abs(wide.x - MID) > Math.abs(me.x - MID))) {
      const his = foes.find((d) => d.man === wide.id), spot = [me.x, me.y] as const;
      if (his && his !== foe) [his.x, his.sx] = [me.x + (his.x - wide.x), me.x + (his.x - wide.x)];
      for (const [e, x, y] of [[me, wide.x, wide.y], [wide, ...spot]] as const) Object.assign(e, { x, y, sx: x, sy: y });
    }
    foe.man = me.id;
    const { rng } = this.o;
    const [r1, r2, r3] = [rng.next(), rng.next(), rng.next()];
    const stance = stands(clamp(0.66 + (A(foe.p, "prs", 70) - 76) * 0.012, 0.4, 0.9), o.stood ?? [], r3), { side, up } = stance;
    // (A step wider and a little farther off than a real corner would stand: from behind and from the side the two must never be one shape.)
    Object.assign(foe, { x: clamp(me.x + side * 1.5, 1.5, FIELD_W - 1.5), y: up ? 1.5 : 5.2 });
    [foe.sx, foe.sy] = [foe.x, foe.y];
    const seenOff = side !== 0 ? (-side as Way) : r2 < 0.5 ? -1 : 1;
    this.oo = { guard: !!o.guard, lean: null, off: { way: o.guard && rng.next() < 0.2 && side !== 0 ? side : seenOff, at: GUARD.off[0] + (GUARD.off[1] - GUARD.off[0]) * r1 }, said: null, me: me.id, foe: foe.id, stance, punch: DUEL.punch[0] + (DUEL.punch[1] - DUEL.punch[0]) * rng.next(), line: up ? null : { says: "even", way: 0, at: 0 }, hips: 0, since: 0, until: 0, last: null, won: 0, breaks: [] };
    [this.ooHead, this.ooSlow, this.ooQuick, this.ooTo] = [[0, 1], 0, 0, 0];
    [this.ooNext, this.ooBall, this.later, this.ooFaked] = [o.guard ? GUARD.first[0] + (GUARD.first[1] - GUARD.first[0]) * rng.next() : 0, null, null, 0];
  }
  /** A corner before the snap: which side of him he stands on, square, or off. (`f` in the world's left and right, not the screen's.) */
  shade(f: Flick): boolean {
    this.rec("d", "shade", f);
    const oo = this.oo, me = oo && this.byId.get(oo.me), foe = oo && this.byId.get(oo.foe);
    if (!oo?.guard || !me || !foe || this.phase !== "pre") return false;
    oo.stance = f === "down" ? { side: 0, up: false } : { side: f === "left" ? -1 : f === "right" ? 1 : 0, up: true };
    oo.line = oo.stance.up ? null : { says: "even", way: 0, at: 0 };
    // He sees where you stand and goes the other way. Mostly.
    if (oo.stance.side) oo.off.way = this.o.rng.next() < 0.8 ? (-oo.stance.side as Way) : (oo.stance.side as Way);
    Object.assign(foe, { x: clamp(me.x + oo.stance.side * 0.95, 1.5, FIELD_W - 1.5), y: oo.stance.up ? 1.1 : 5.2 });
    [foe.sx, foe.sy] = [foe.x, foe.y];
    this.say(`oo:shade:${oo.stance.side}:${oo.stance.up ? 1 : 0}`);
    return true;
  }
  /** A corner's flick: his hands at the line, his feet on the way, and with the ball in the air what he does about it (tap swat, up pick, down hit). */
  answer(f: Flick): boolean {
    this.rec("d", "answer", f);
    const oo = this.oo, me = oo && this.byId.get(oo.me), foe = oo && this.byId.get(oo.foe);
    if (!oo?.guard || !me || !foe) return false;
    if (this.phase === "air") return false;
    if (this.phase !== "live") return false;
    const way = (f === "left" ? -1 : f === "right" ? 1 : 0) as Way | 0;
    const told = (k: NonNullable<typeof oo.said>["k"], grade: 0 | 1 | 2) => ((oo.said = { k, grade, at: this.t }), this.say(`oo:d:${k}:${way}:${grade}`));
    if (!oo.line) {
      this.say(`jam:${me.id}:${foe.id}:go`);
      const off = Math.abs(this.t + GUARD.contact - oo.off.at), grade = off <= GUARD.hands[0] ? 2 : off <= GUARD.hands[1] ? 1 : 0;
      if (grade && way === oo.off.way) {
        oo.line = { says: "jammed", way: oo.off.way, at: this.t };
        this.ooSlow = DUEL.jam * (grade === 2 ? 1.35 : 1);
        this.hipsTo(oo.off.way, 0.3);
        told("held", grade);
        this.fire(foe, "press");
        this.earn("d", EARN.hit[0]);
        this.later = { at: this.t + GUARD.contact, say: `jam:${me.id}:${foe.id}:hit` };
      } else {
        oo.line = { says: "by", way: oo.off.way, at: this.t };
        this.shake(foe, GUARD.wrong + this.ooLine(me, foe), way || (-oo.off.way as Way));
        this.ooQuick = DUEL.burstFor;
        this.ooHead = [oo.off.way * 0.45, 0.9];
        this.hipsTo(oo.off.way, GUARD.wrong);
        told("beaten", 0);
        this.say(`jam:${me.id}:${foe.id}:miss`);
      }
      return true;
    }
    const { says, grade } = atGuard(way, oo.lean, this.t);
    if (oo.lean && says !== "jumpy") oo.lean.answered = true;
    told(says, grade);
    if (says === "read") {
      // In his pocket: he breaks right into him.
      this.fire(foe, "cover");
      foe.beat = 0;
      this.ooSlow = grade === 2 ? 0.34 : 0.18;
      this.hipsTo(way as Way, 0.02);
      oo.won = 0;
      this.earn("d", EARN.play[grade - 1]!);
    } else this.shake(foe, (says === "bit" ? GUARD.bit : says === "wrong" ? GUARD.lost : GUARD.jumpy) + (says === "jumpy" ? 0 : this.ooMore(me, foe)), way);
    if (says === "bit" || says === "wrong") oo.won = this.t + 1.1;
    return true;
  }
  private later: { at: number; say: string } | null = null;
  /** A person's corner was in his pocket as the ball left. */
  private ooWith = false;
  /** A corner on the ball in the air: 0 swat, 1 pick, 2 hit him as it comes. Only the first press inside the last half second counts. */
  onBall(play: BallPlay): boolean {
    this.rec("d", "onBall", play);
    const oo = this.oo, air = this.ball.air;
    if (!oo?.guard || !air || air.to !== oo.me || this.ooBall || air.dur - air.t > 0.5) return false;
    this.ooBall = { play, at: this.t };
    this.events.push("swat");
    return true;
  }
  /** Which it is, once the thumb has said so: the moment was the press. */
  onBallAs(play: BallPlay): boolean {
    this.rec("d", "onBallAs", play);
    if (!this.ooBall || this.t - this.ooBall.at > 0.24) return false;
    this.ooBall.play = play;
    return true;
  }
  /** The computer's receiver against a person's corner: off the line, a look, a break. Everything he does he shows first. */
  private ooPlan(e: Ent, foe: Ent) {
    const oo = this.oo!, { rng } = this.o;
    if (this.later && this.t >= this.later.at) (this.say(this.later.say), (this.later = null));
    if (!oo.line && this.t >= oo.off.at) {
      // Nobody touched him.
      const side = oo.stance.side, easy = side !== oo.off.way;
      oo.line = { says: easy ? "by" : "even", way: oo.off.way, at: this.t };
      this.ooHead = [oo.off.way * 0.45, 0.9];
      if (easy) (this.shake(foe, GUARD.late + this.ooLine(e, foe), -oo.off.way as Way), (this.ooQuick = 0.35));
      this.hipsTo(oo.off.way, easy ? GUARD.late : 0.1);
      oo.said = { k: "late", grade: 0, at: this.t };
      this.say(`oo:line:${oo.line.says}:${oo.off.way}:1`);
    }
    if (!oo.line) return;
    const l = oo.lean;
    if (!l && this.t >= this.ooNext && e.y > 2.5) {
      // Away from the sideline when he is near it; else either way. After a fake it is real, and the other way.
      const near = Math.min(e.x, FIELD_W - e.x) < 5, last = this.ooFaked;
      const way = (last ? -last : near ? Math.sign(MID - e.x) || 1 : rng.next() < 0.5 ? -1 : 1) as Way;
      const real = last ? true : rng.next() >= GUARD.fakes, hides = clamp((A(e.p, "rte", 75) - 78) * 0.004, -0.04, 0.07);
      oo.lean = { way, real, at: this.t, sinks: this.t + GUARD.sink + hides, goes: this.t + GUARD.goes + hides * 0.6, answered: false };
      this.say(`oo:lean:${way}:${real ? 1 : 0}`);
    } else if (l && this.t >= l.goes) {
      if (l.real) {
        this.ooHead = [l.way * 0.94, 0.34];
        const v = Math.hypot(e.vx, e.vy) * 0.85;
        if (!oo.last || oo.last.at < l.at) {
          [e.vx, e.vy] = [this.ooHead[0] * v, this.ooHead[1] * v];
          oo.last = { says: l.answered && oo.said?.k === "read" ? "covered" : "open", way: l.way, grade: 1, at: this.t };
          oo.breaks.unshift(l.way);
          this.say(`oo:break:${oo.last.says}:${l.way}:1`);
          this.ooQuick = 0.3;
          if (l.answered && oo.said?.k !== "read") oo.won = this.t + 1.1;
        }
        // Nobody answered: he is late, now.
        if (!l.answered && this.t >= l.goes + GUARD.after) {
          l.answered = true;
          this.shake(foe, GUARD.slow + this.ooMore(e, foe), oo.hips);
          oo.won = this.t + 1;
          oo.said = { k: "late", grade: 0, at: this.t };
          this.say(`oo:d:late:${l.way}:0`);
          this.hipsTo(l.way, GUARD.slow);
        }
      }
      if (this.t >= l.goes + (l.real ? GUARD.after : 0.02)) {
        this.ooFaked = l.real ? 0 : l.way;
        // Bitten on the fake: he goes the other way at once.
        this.ooNext = this.t + (l.real ? GUARD.next[0] + (GUARD.next[1] - GUARD.next[0]) * rng.next() : l.answered && oo.said?.k === "bit" ? 0.02 : 0.22 + rng.next() * 0.3);
        oo.lean = null;
      }
    }
  }
  private ooFaked: Way | 0 = 0;
  /** A flick of the right thumb while he runs his route. Tap: he calls for it. */
  flick(f: Flick): boolean {
    this.rec("o", "flick", f);
    const oo = this.oo, me = oo && this.byId.get(oo.me), foe = oo && this.byId.get(oo.foe);
    if (!oo || oo.guard || !me || !foe || this.phase !== "live") return false;
    if (f === "tap") return this.callBall();
    const way = (f === "left" ? -1 : f === "right" ? 1 : 0) as Way | 0;
    if (!oo.line) {
      const { says, grade } = atLine(oo.stance, f, this.t, oo.punch);
      oo.line = { says, way, at: this.t };
      if (says === "by") {
        this.fire(me, "release");
        this.shake(foe, DUEL.by[grade - 1]! + this.ooLine(me, foe), -way as Way | 0);
        // (He turns and gives chase: a step or two behind, not out of the picture.)
        [foe.bdx, foe.bdy] = [-way * 0.35, 0.6];
        this.ooQuick = DUEL.burstFor;
        this.ooHead = [way * 0.45, 0.9];
        // Mostly he opens the way you went. Now and then, and more often when that is what you did last time, he sits on you coming back.
        const sits = way !== 0 && this.o.rng.next() < (this.o.oneOnOne!.seen[0] === -way ? 0.5 : 0.25);
        this.hipsTo((way ? (sits ? -way : way) : opensTo(oo.stance, this.o.oneOnOne!.seen, this.o.rng.next())) as Way, 0.12 + this.o.rng.next() * 0.25);
        this.earn("o", EARN.beat[grade === 2 ? 1 : 0]);
      } else if (says === "jammed") this.ooSlow = DUEL.jam;
      else this.ooHead = [way * 0.35, 0.95];
      this.say(`oo:line:${says}:${way}:${grade}`);
      if (says !== "even") this.say(`jam:${me.id}:${foe.id}:${says === "by" ? "miss" : "hit"}`);
      return true;
    }
    if (this.ooSlow > 0) return false;
    // Too soon after the last one: his feet are still busy with that.
    if (oo.last && this.t - oo.last.at < DUEL.gap) {
      this.ooSlow = DUEL.trip;
      oo.last = { says: "trip", way, grade: 0, at: this.t };
      oo.won = 0;
      this.say(`oo:trip:${way}`);
      return false;
    }
    if (this.t - oo.line.at < 0.2) return false;
    const near = foe.y - me.y < 2.4;
    const at = atBreak(f, oo.hips, this.t - oo.since, near), { grade, beat } = at;
    // (Nobody is "on him" who is still beaten or yards away.)
    const says = at.says === "covered" && (foe.beat > 0.1 || dist(foe.x, foe.y, me.x, me.y) > 2.2) ? "step" : at.says;
    oo.last = { says, way, grade, at: this.t };
    if (way) oo.breaks.unshift(way);
    const tired = Math.max(0, oo.breaks.length - 2) * DUEL.legs;
    if (f === "down") [this.ooHead, me.vx, me.vy] = [[0, 0], me.vx * 0.2, me.vy * 0.2];
    else {
      this.ooHead = f === "up" ? [0, 1] : [way * 0.94, 0.34];
      const v = Math.hypot(me.vx, me.vy) * (says === "open" ? 0.92 : 0.8) * (1 - tired);
      [me.vx, me.vy] = [this.ooHead[0] * v, this.ooHead[1] * v];
    }
    if (says === "open") {
      this.fire(me, "route");
      const long = beat + this.ooMore(me, foe);
      this.shake(foe, long, oo.hips);
      this.ooQuick = 0.4;
      oo.won = grade === 0 ? 0 : this.t + long + 0.7;
      this.hipsTo((way || oo.hips || 1) as Way, long);
      this.earn("o", EARN.beat[grade === 2 ? 1 : 0]);
      this.onTimeAt = this.t;
      if (oo.won) this.rings[me.id] = 2;
    } else if (says === "step") {
      this.shake(foe, beat, 0);
      if (way) this.hipsTo(way, DUEL.opens);
    } else {
      // Right into him: he has it, and a hand on you.
      this.ooSlow = 0.22;
      oo.won = 0;
    }
    this.say(`oo:break:${says}:${way}:${grade}`);
    return true;
  }
  /** Receiver against corner, the ball on its way: what the moment asks for. A receiver: 0 safe hands, 1 up over him, 2 on the run, 3 toes. A corner: 1 the pick, 2 the hit. */
  get ooAsks(): 0 | 1 | 2 | 3 {
    const oo = this.oo, a = this.ball.air, foe = oo && this.byId.get(oo.foe);
    if (!oo || !a || !foe) return 0;
    const left = Math.max(0, a.dur - a.t), room = Math.max(0, dist(foe.x, foe.y, a.x1, a.y1) - (foe.beat > 0 ? Math.max(0, left - foe.beat) : left) * foe.top);
    if (oo.guard) return room < TIGHT ? 1 : 2;
    return Math.min(a.x1, FIELD_W - a.x1) < EDGE ? 3 : room < TIGHT ? 1 : 2;
  }
  /** What the two of them have earned, badges and a takeover that is on, in the units of the old cut (BREAK): the receiver's less the corner's. */
  private ooWorn(r: Ent, d: Ent): number {
    return this.pk(r, "route") - this.pk(d, "cover") + (r.ab === "route" ? 0.45 : 0) - (d.ab === "lockdown" ? 0.45 : 0);
  }
  /** Seconds more or less that a won break, or a won start, is worth between these two: their ratings, and what they have earned at the same rate (a rating point is 0.034 there and 0.006 s, 0.005 s here). */
  private ooMore(r: Ent, d: Ent): number {
    return byMore(r.p, d.p) + clamp((this.ooWorn(r, d) / BREAK.perPoint) * 0.006, -0.12, 0.16);
  }
  private ooLine(r: Ent, d: Ent): number {
    const worn = this.pk(r, "release") - this.pk(d, "press") + (r.ab === "route" ? 0.3 : 0) - (d.ab === "lockdown" ? 0.4 : 0);
    return lineMore(r.p, d.p) + clamp((worn / BREAK.perPoint) * 0.005, -0.1, 0.14);
  }
  /** The corner's feet are somewhere else for this long. */
  private shake(foe: Ent, long: number, going: Way | 0) {
    long = Math.max(0.12, long * (1 - this.pk(foe, "recover")));
    foe.beat = Math.max(foe.beat, long);
    [foe.bdx, foe.bdy] = [going * 0.9, 0.25];
  }
  private hipsTo(way: Way, after: number) {
    [this.ooTo, this.ooToAt] = [way, this.t + after];
  }
  /** Where his route goes without a stick: the way he last broke. True: he has been moved. */
  private ooMe(e: Ent, dt: number): boolean {
    const oo = this.oo!, foe = this.byId.get(oo.foe)!;
    const [dx, dy] = oo.guard ? [0, 0] : this.stickNow();
    const held = Math.hypot(dx, dy) >= 0.2;
    if (oo.guard) this.ooPlan(e, foe);
    // Up on him with no flick at all: he runs into a pair of hands.
    if (!oo.guard && !oo.line && this.t > (oo.stance.side === 0 ? oo.punch + DUEL.punchWin[1] : DUEL.line)) {
      oo.line = { says: "jammed", way: 0, at: this.t };
      this.ooSlow = DUEL.jam;
      this.say("oo:line:jammed:0:0", `jam:${e.id}:${foe.id}:hit`);
    }
    // Held up: the hands knock him sideways, off his path.
    if (oo.line?.says === "jammed" && this.t - oo.line.at - (oo.guard ? GUARD.contact : 0) < DUEL.knock[1] && this.t - oo.line.at >= (oo.guard ? GUARD.contact : 0)) {
      const to = Math.abs(e.x - foe.x) > 0.15 ? Math.sign(e.x - foe.x) : oo.line.way || (e.x < MID ? 1 : -1);
      e.x = clamp(e.x + (to * DUEL.knock[0] * dt) / DUEL.knock[1], 1.6, FIELD_W - 1.6);
    }
    this.ooSlow = Math.max(0, this.ooSlow - dt);
    this.ooQuick = Math.max(0, this.ooQuick - dt);
    if (held && oo.line && (!oo.last || this.t - oo.last.at > 0.35)) this.ooHead = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
    let [hx, hy] = this.ooHead;
    // Up the sideline, not over it; and under the back line.
    if ((e.x < 2.6 && hx < 0) || (e.x > FIELD_W - 2.6 && hx > 0)) [hx, hy] = [0, Math.max(hy, 0.8)];
    if (e.y > 107 - this.o.los && hy > 0) hy = 0;
    const own = this.mine(e);
    const sp = e.top * (oo.line ? 1 : 0.25) * (this.ooSlow > 0 ? 0.3 : 1) * (this.ooQuick > 0 ? DUEL.burst + (own ? FEET.out(own) * 0.5 : 0) : 1) * (1 - Math.max(0, oo.breaks.length - 2) * DUEL.legs);
    this.go(e, e.x + hx * 6, e.y + hy * 6, Math.hypot(hx, hy) < 0.1 ? 0 : sp, dt);
    e.pose = Math.hypot(e.vx, e.vy) > 0.8 ? "run" : "set";
    if (e.pose === "set") e.dir = Math.atan2(this.qb.x - e.x, this.qb.y - e.y);
    void foe;
    return true;
  }
  /** The man on him. What he does with his hips is there to be seen, and it is what the flick is measured against. */
  private ooFoe(e: Ent, dt: number) {
    const oo = this.oo!, r = this.byId.get(oo.me)!;
    const { rng } = this.o;
    if (this.ooTo && this.t >= this.ooToAt) {
      if (oo.hips !== this.ooTo) this.say(`oo:hips:${this.ooTo}`);
      [oo.hips, oo.since, this.ooTo] = [this.ooTo, this.t, 0];
      oo.until = this.t + holdsFor(e.p, rng.next()) * (1 + clamp(this.ooWorn(r, e) * 0.35, -0.2, 0.3));
    }
    // (Two men, not one: he is never inside him.)
    const [ax, ay] = [e.x - r.x, e.y - r.y], close = Math.hypot(ax, ay);
    if (close < 0.85) {
      const side = close > 0.05 ? ax / close : -(oo.line?.way || 1), up = close > 0.05 ? ay / close : 0;
      const by = Math.min(0.85 - close, dt * 7);
      [e.x, e.y] = [clamp(e.x + side * by, 0.6, FIELD_W - 0.6), e.y + up * by];
    }
    e.pose = "cover";
    if (e.beat > 0) {
      e.beat -= dt;
      this.go(e, e.x + e.bdx * 3, e.y + e.bdy * 3, e.top * Math.min(0.55, 0.15 + e.beat * 0.8), dt);
      return;
    }
    if (!oo.line) {
      // Up in his face: he waits for him, a step either way.
      this.go(e, clamp(r.x + oo.stance.side * 0.9, 1, FIELD_W - 1), Math.max(e.y, r.y + 1.3), e.top * 0.3, dt);
      e.dir = Math.PI;
      return;
    }
    const gap = e.y - r.y;
    if (oo.hips === 0 && !this.ooTo) {
      // Backing up, square: until he gets to him. Then he has to turn and run.
      if (gap < 2.1) this.hipsTo(opensTo(oo.stance, [...oo.breaks, ...this.o.oneOnOne!.seen], rng.next()), 0.08);
      this.go(e, e.x + (r.x + (oo.guard ? (r.x < MID ? -1.15 : 1.15) : 0) - e.x) * 0.6, Math.max(e.y, r.y + 1.2) + 4, e.top * 0.62, dt);
      e.dir = Math.PI;
      return;
    }
    // He guesses again: his hips come round the other way, and that is the moment.
    // (Only once he is close enough for it to be read.)
    const off = dist(e.x, e.y, r.x, r.y), chase = !oo.guard && oo.line.says === "by" && !oo.last;
    if (!oo.guard && oo.hips !== 0 && !this.ooTo && this.t > oo.until && !(chase && off > 3) && !(this.ball.air)) this.hipsTo(-oo.hips as Way, 0.1);
    // Running with him, on the side his hips are open to, a step on top.
    const behind = gap < -0.4 || Math.abs(e.x - r.x) > 2.2;
    // (A person's corner: on the outside shoulder, where the camera sees past him to the man he has to read.)
    // Read right, he is in his pocket: on the side the man breaks to, between him and the ball, until the man's next look.
    const tight = oo.guard && !!oo.last && oo.said?.k === "read" && !(oo.lean && !oo.lean.answered);
    const at = tight ? oo.last!.way * 0.75 : oo.guard ? (r.x < MID ? -1.15 : 1.15) : oo.hips * 0.75;
    this.go(e, clamp(r.x + at + r.vx * 0.12, 0.6, FIELD_W - 0.6), r.y + (tight ? 0.5 : 0.9) + r.vy * 0.16, e.top * (chase && off > 1.9 ? DUEL.chase : behind ? 1.04 : 1), dt);
    e.dir = oo.hips * 0.95;
  }
  private steerMe(e: Ent, car: Ent | undefined, dt: number): boolean {
    this.cutCd = Math.max(0, this.cutCd - dt);
    this.blockCd = Math.max(0, this.blockCd - dt);
    this.cutHeat = Math.max(0, this.cutHeat - dt * 0.6);
    if (Math.hypot(...this.meMove) >= 0.15) [this.lastMove, this.lastMoveAt] = [this.meMove, this.t];
    const [dx, dy] = this.stickNow();
    const idle = Math.hypot(dx, dy) < 0.15;
    if (!idle) {
      const n = Math.hypot(dx, dy);
      if ((dx * this.points[0] + dy * this.points[1]) / n < 0.88) [this.turnedAt, this.points] = [this.t, [dx / n, dy / n]];
    }
    if (this.cutWait > 0) {
      // CUT is down and the stick is catching up: go when it turns, or call it a fake when it doesn't.
      const m = Math.hypot(dx, dy) || 1;
      const turned = !idle && (dx * this.stem[0] + dy * this.stem[1]) / m <= 0.88;
      this.cutWait -= dt;
      if (this.phase !== "live" || this.meDown > 0) this.cutWait = 0;
      else if (turned) this.plant(e, dx / m, dy / m);
      else if (this.cutWait <= 0) this.plant(e, ...this.stem);
    }
    if (this.meDown > 0) {
      // On the ground after going low.
      this.meDown -= dt;
      this.go(e, e.x, e.y, 0, dt);
      e.pose = "down";
      return true;
    }
    const held = e.eng ? this.byId.get(e.eng) : undefined;
    if (held && held.blk === e.id && this.t < held.shedAt && held.stun <= 0) {
      // He has his man: the stick walks him where you want him, as far as your strength allows.
      if (!idle && this.ownFeet) {
        const push = clamp(0.8 + (A(e.p, "rbk", 58) - A(held.p, "rsh", 56)) * 0.02 + this.fitQ * 0.3, 0.3, 2);
        held.x = clamp(held.x + dx * push * dt, 0.6, FIELD_W - 0.6);
        held.y += dy * push * dt;
      }
      return false;
    }
    const route = this.routeOf(e);
    const air = this.ball.air;
    if (this.ownFeet && !car && route && (this.phase === "live" || this.phase === "air")) {
      if (air && air.to === e.id) {
        // His ball. Anything but steering away from it and he goes and gets it.
        const m = dist(e.x, e.y, air.x1, air.y1) || 1;
        if (idle || (dx * (air.x1 - e.x) + dy * (air.y1 - e.y)) / (m * Math.hypot(dx, dy)) > -0.25) return false;
      } else if (idle) {
        if (!this.stickUsed && e.wp === 0) return false;
        // Let go: he throttles down and shows the quarterback his numbers.
        this.go(e, e.x, e.y, 0, dt);
        e.done = true;
        e.pose = Math.hypot(e.vx, e.vy) > 0.8 ? "run" : "set";
        if (e.pose === "set") e.dir = Math.atan2(this.qb.x - e.x, this.qb.y - e.y);
        this.stemT = 0;
        return true;
      }
    }
    if (idle) return false;
    if (e.slow > 0 && this.ownFeet) e.slow -= dt;
    // Jammed at the line, his feet are the corner's for a moment.
    const own = !car ? this.mine(e) : null;
    const sp = e.top * Math.min(1, Math.hypot(dx, dy)) * (this.ownFeet && e.slow > 0 ? 0.45 : 1) * (own ? 1 + (this.t < this.outTo ? FEET.out(own) : this.t < FEET.offFor ? FEET.off(own) : 0) : 1);
    this.go(e, clamp(e.x + dx * 6, 0.6, FIELD_W - 0.6), Math.min(e.y + dy * 6, 109 - this.o.los), sp, dt);
    e.pose = "run";
    e.done = false;
    if (this.ownFeet && !car) this.trackStem(e, dt);
    // Running his route by hand: a break counts when he gets to it, wherever he came from.
    if (route && !e.done && e.wp < route.pts.length && !car) {
      const [wx, wy] = this.wpAt(e, route, e.wp);
      if (this.ownFeet) {
        // (His own cuts are fought where he makes them. The drawing just moves on once he's there, or past it.)
        if (dist(e.x, e.y, wx, wy) < 1 || (e.wp === 0 && e.y > wy + 1.6)) e.wp++;
      } else if (dist(e.x, e.y, wx, wy) < 1.4) {
        const at = e.wp++;
        this.onBreak(e, route, at);
        if (e.wp >= route.pts.length && route.end === "sit") e.done = true;
      }
    }
    // Selling the route on a run: the corner who has to run with him isn't making the tackle.
    if (this.ownFeet && this.o.play.kind === "run" && car && this.t < 1.8 && e.vy > e.top * 0.6) {
      const cb = this.ents.find((d) => d.side === "d" && d.man === e.id && !d.blk && d.stun <= 0 && dist(d.x, d.y, e.x, e.y) < 5.5 && d.y > e.y - 1);
      if (cb) {
        // (Only for so long: he finds the ball in the end.)
        if (this.soldT < 0.8) cb.readAt = Math.max(cb.readAt, this.t + 0.12);
        this.soldT += dt;
        if (this.soldT > 0.6 && this.soldT - dt <= 0.6) this.events.push(`sold:${cb.id}`);
      }
    }
    // Run into a defender who matters and he's blocked: a rusher on a pass, anyone once a teammate has the ball.
    const pass = !car && this.o.play.kind === "pass";
    if (car || pass || this.o.play.kind !== "pass") {
      for (const d of this.ents) {
        if (d.side !== "d" || d.blk || d.stun > 0 || d.immune > this.t || dist(e.x, e.y, d.x, d.y) > (this.ownFeet ? 1.05 : 1.3)) continue;
        if (pass && !this.rushes(d)) continue;
        this.lockOn(e, d, 0);
        break;
      }
    }
    return true;
  }
  /** Which way he has been running, and for how long. A turn made without pressing CUT is still a cut, just a soft one. */
  private trackStem(e: Ent, dt: number) {
    const v = Math.hypot(e.vx, e.vy);
    if (v < 2) {
      this.stemT = 0;
      return;
    }
    const [ux, uy] = [e.vx / v, e.vy / v];
    const cos = ux * this.stem[0] + uy * this.stem[1];
    if (cos > 0.86) {
      this.stemT += dt;
      this.stem = [this.stem[0] * 0.94 + ux * 0.06, this.stem[1] * 0.94 + uy * 0.06];
      const m = Math.hypot(...this.stem) || 1;
      this.stem = [this.stem[0] / m, this.stem[1] / m];
    } else if (cos < 0.6) {
      if (this.stemT > 0.3 && this.cutCd <= 0) (this.softAt = this.t), this.breakNow(e, ux, uy, clamp((1 - cos) / 1.2, 0, 1) * 0.9, -0.35);
      else [this.stem, this.stemT] = [[ux, uy], 0];
    }
  }

  /**
   * A back or tight end who stayed in on a pass: he takes the rusher nobody has (a blitzer first, then whoever has
   * beaten his man), gets between him and the quarterback, and holds him as long as his pass blocking allows. (He
   * used to run out and block for the first read, so keeping men in to protect got the quarterback hit more.)
   */
  private passBlock(e: Ent, dt: number, claimed: Set<string>) {
    const qb = this.qb;
    const held = e.eng ? this.byId.get(e.eng) : undefined;
    if (held && held.blk === e.id && this.t < held.shedAt && held.stun <= 0) {
      const m = dist(held.x, held.y, qb.x, qb.y) || 1;
      this.go(e, held.x + ((qb.x - held.x) / m) * 0.85, held.y + ((qb.y - held.y) / m) * 0.85, e.top * 0.75, dt);
      e.pose = "block";
      e.dir = Math.atan2(held.x - e.x, held.y - e.y);
      claimed.add(held.id);
      return;
    }
    if (e.eng) {
      e.eng = undefined;
      e.rest = this.t + 0.5;
    }
    let best: Ent | null = null;
    let bs = 1e9;
    for (const x of this.ents) {
      if (x.side !== "d" || !this.rushes(x) || x.blk || x.stun > 0 || x.immune > this.t || claimed.has(x.id)) continue;
      // Loose = nobody has him, he has won his block, or he's about to.
      const loose = !x.mark || x.free || (x.winAt ?? 9) - this.t < 0.35;
      const score = dist(x.x, x.y, qb.x, qb.y) + dist(x.x, x.y, e.x, e.y) * 0.5 + (loose ? 0 : 12);
      if (score < bs) [best, bs] = [x, score];
    }
    if (!best || e.rest > this.t) {
      this.go(e, qb.x + (e.x < qb.x ? -1.8 : 1.8), qb.y + 1.6, e.top * 0.6, dt);
      e.pose = "block";
      return;
    }
    claimed.add(best.id);
    const m = dist(best.x, best.y, qb.x, qb.y) || 1;
    // Meet him in front of the quarterback; don't chase him to the line.
    const out = Math.min(m - 0.9, bs >= 12 ? 1.8 : 3.4);
    this.go(e, qb.x + ((best.x - qb.x) / m) * out, qb.y + ((best.y - qb.y) / m) * out, e.top * 0.9, dt);
    e.pose = "block";
    e.dir = Math.atan2(best.x - e.x, best.y - e.y);
    if (dist(e.x, e.y, best.x, best.y) < 1.35) {
      best.blk = e.id;
      e.eng = best.id;
      const rush = Math.max(A(best.p, "bli", 60), A(best.p, "prf", 55), A(best.p, "prp", 55));
      best.shedAt = this.t + clamp(1.25 + (A(e.p, "pbk", 55) - rush) * 0.02 + this.o.rng.normal() * 0.3 + this.ease * 0.3 + this.pk(e, "pblock") - this.pk(best, "shed"), 0.5, 2.6) + (this.mine(e) ? HOLD.pass(this.mine(e)!) : 0) + (this.rule(this.qb.id).hold ?? 0);
      this.meetsHim(best);
      this.events.push("block");
      if (e.id === this.userOff) this.events.push(`myblock:${best.id}`);
      this.flatten(e, best, true, 1);
    }
  }

  /**
   * Blocking: stay locked on the man you have; otherwise pick the unblocked
   * defender who threatens `protect` most, get between them and lock on. How
   * long the block holds is run blocking against block shedding.
   */
  /** Somebody picks him up in the open, after the line has met: what his takeover makes of that (takes/rule.ts `picked`). */
  private meetsHim(d: Ent) {
    const picked = this.rule(d.id).picked;
    if (picked) d.shedAt = this.t + picked(d.shedAt - this.t, this.ctx(d));
  }
  private blockStep(e: Ent, protect: { x: number; y: number; id?: string }, dt: number, claimed: Set<string>) {
    const d = e.eng ? this.byId.get(e.eng) : undefined;
    if (d && d.blk === e.id && this.t < d.shedAt && d.stun <= 0) {
      const m = dist(d.x, d.y, protect.x, protect.y) || 1;
      this.go(e, d.x + ((protect.x - d.x) / m) * 0.85, d.y + ((protect.y - d.y) / m) * 0.85, e.top * 0.75, dt);
      e.pose = "block";
      e.dir = Math.atan2(d.x - e.x, d.y - e.y);
      claimed.add(d.id);
      return;
    }
    if (e.eng) {
      // Lost him: it takes a moment to find someone else.
      e.eng = undefined;
      e.rest = this.t + 1.4;
    }
    const line = e.role.startsWith("OL");
    const reach = line ? (this.o.play.screen ? 9 : 6) : 8.5;
    let best: Ent | null = null;
    let bs = 99;
    for (const x of this.order) {
      if (x.side !== "d" || x.blk || x.stun > 0 || x.immune > this.t || claimed.has(x.id)) continue;
      if (this.o.play.run && this.rule(x.id).alone) continue;
      const de = dist(e.x, e.y, x.x, x.y);
      const dp = dist(x.x, x.y, protect.x, protect.y);
      if (de > reach || dp > 22 || x.y < protect.y - 5) continue;
      // The man covering the player being protected is the first one to get,
      const score = de + 0.45 * dp - (protect.id && x.man === protect.id ? 4 : 0) - (x.man === e.id ? 3 : 0); // then the man covering the blocker himself
      if (score < bs) [best, bs] = [x, score];
    }
    if (!best || e.rest > this.t) {
      this.go(e, protect.x + (e.x < protect.x ? -3 : 3), protect.y + 4, e.top * 0.7, dt);
      e.pose = "run";
      return;
    }
    claimed.add(best.id);
    const m = dist(best.x, best.y, protect.x, protect.y) || 1;
    this.go(e, best.x + ((protect.x - best.x) / m) * 0.9, best.y + ((protect.y - best.y) / m) * 0.9, e.top * 0.92, dt);
    e.pose = "run";
    if (dist(e.x, e.y, best.x, best.y) < 1.35) {
      best.blk = e.id;
      e.eng = best.id;
      best.shedAt = this.t + clamp((line ? (this.o.play.screen ? 1.7 : 1.2) : this.o.play.screen ? 1.8 : 1.35) + (A(e.p, "rbk", 58) - A(best.p, "rsh", 56)) * 0.04 + this.o.rng.normal() * 0.35 + this.ease * 0.3 + this.pk(e, "rblock") - this.pk(best, "shed"), 0.3, 3.5);
      this.meetsHim(best);
      if (this.there(best) && this.phase === "run" && !best.role.startsWith("DL")) best.shedAt = this.t + (best.shedAt - this.t) * (1 - COVER.sheds(this.there(best)!));
      e.pose = "block";
      this.events.push("block");
      if (e.id === this.userOff) {
        [this.drives, this.fitQ] = [0, 0];
        this.events.push(`myblock:${best.id}`);
      }
    }
  }

  /** The ball gets there: catch, breakup or interception. */
  /**
   * The odds a ball the receiver can reach is caught. ONE formula, used for the real catch (`arrive`) and for the
   * open / covered rings (`catchChance`), so what the rings show is what the catch will do.
   *   - Nobody within reach: it's his hands and how far he has to stretch. An open man with the ball on him catches it.
   *   - A defender within reach: how tight he is, who has the spot (`pos`: 0 receiver, 1 defender), and his coverage
   *     against the receiver's contested-catch rating (height too on a ball with air under it).
   */
  private catchOdds(r: Ent, d: Ent | null, dR: number, dD: number, depth: number, kind: ThrowKind, help: number): { p: number; contested: boolean; pos: number; reach: number } {
    const strict = this.o.strict ?? 0;
    const short = depth < 10;
    const deep = depth > 18;
    // With nobody on him and the ball in reach, he catches it: an open man dropping a good throw is the worst thing a
    // football game can do to you. Bad hands drop one now and then, a ball he has to stretch for is harder, and a
    // long one over the shoulder a little harder still. (It was 0.975 less up to a quarter for depth alone.)
    let p = 0.995 + Math.min(0, A(r.p, "cth", 70) - 82) * 0.004 - Math.max(0, dR - 1) * 0.13 - Math.max(0, depth - 22) * 0.003 + this.pk(r, "hands") + this.ease * 0.02;
    const throws = this.rule(this.qb.id), catches = this.rule(r.id);
    p += throws.throwOdds?.({ depth, deep, at: this.ball.air ? this.thrownAt : this.t }, this.ctx(this.qb)) ?? 0;
    // A throw behind the line is a hand-off through the air: only a defender right on him bothers it.
    const his = this.mine(this.qb);
    if (strict && depth >= STRICT.long) p += strict * STRICT.deep;
    if (his) p += PASS.soft(his, depth) + (this.pressure > 0.55 ? PASS.steady(his) : 0) + (Math.hypot(this.qb.vx, this.qb.vy) > 2 ? PASS.moveSoft(his) : 0) - PASS.known(his);
    const is = { reach: depth < 0.5 ? 0.9 + strict : deep ? 2.3 : 1.9, help, jump: 0, depth, pressed: this.ball.air && this.grabKind ? this.grabKind : null };
    // (The receiver's own takeover: how near a man counts, who else does, and his edge in the air.)
    const own0 = catches.catching?.(is, this.ctx(r)) ?? is;
    const reach = own0.reach;
    if (!d || dD >= reach) return { p: p + (dR > 1 && this.mine(r) ? HANDS.hard(this.mine(r)!) : 0), contested: false, pos: 0, reach };
    const tight = (reach - dD) / reach;
    const pos = clamp((dR - dD + 0.5) / 1.5, 0, 1);
    const cov = (d.man === r.id ? A(d.p, "man", 65) * 0.75 + A(d.p, "zon", 65) * 0.25 : A(d.p, "zon", 65) * 0.75 + A(d.p, "man", 65) * 0.25) + (d.ab === "lockdown" ? 6 : 0);
    const jump = kind === "bullet" ? 0 : ((r.p.ht || 73) - (d.p.ht || 72)) * 0.012 + (r.ab === "jump" ? 0.1 : 0) + (throws.jump ?? 0);
    const up = own0.jump;
    const own = this.mine(r);
    if (own) p += HANDS.hard(own) + HANDS.crowd(own) + craft(own, "ball") - SHADOWED.ball(own);
    if (strict && depth < STRICT.short) p -= tight * strict * STRICT.near;
    p -= tight * clamp((deep ? 0.36 : 0.26) + pos * 0.3 + (cov - 80) * 0.011 - (A(r.p, "cit", 68) - 80) * (deep ? 0.01 : 0.011) - jump - up, 0.03, 0.9);
    // Deep: a ball that hangs is harder with anyone near; a defender on top of the route (not chasing it) makes it a
    // jump ball into his chest; a second defender arriving is a bracket.
    p += tight * (this.pk(r, "contest") + (short ? this.pk(r, "possession") : 0) + this.pk(this.qb, "window") + (r.x < 3.5 || r.x > FIELD_W - 3.5 ? this.pk(r, "sideline") : 0) - this.pk(d, "breakup"));
    p -= this.known * (deep ? ARC.known.ball : ARC.known.short);
    p -= own0.help * (0.13 + (throws.crowd ?? 0)) + (deep ? 0.1 : 0) + (deep && d.y >= r.y - 1 ? 0.14 : 0);
    return { p: this.o.covered && dD < COVERED.near ? Math.min(p, this.mostOf(r, is.pressed)) : p, contested: true, pos, reach };
  }

  /** The most a ball with a man on it is caught (`COVERED`): his takeover may have another word on it, by how many are there. */
  private mostOf(r: Ent, pressed: number | null) {
    const most = this.rule(r.id).most;
    if (!most) return COVERED.most;
    const at = this.ball.air?.to === r.id ? [this.ball.air.x1, this.ball.air.y1] as const : ([r.x, r.y] as const);
    return most(COVERED.most, { men: this.ents.filter((e) => e.side === "d" && e.stun <= 0 && dist(e.x, e.y, at[0], at[1]) < 3).length, pressed }, this.ctx(r));
  }

  /**
   * If the ball left right now for this receiver, the odds it's caught: where he'll be when it gets there, and how
   * close each defender can get in that time (after his reaction, and after any beat he's still losing to a break).
   */
  catchChance(r: Ent, as?: ThrowKind): number {
    return this.readCatch(r, as).p;
  }

  /** `p` = the odds it's caught; `free` = what those odds would be with nobody near him (a 40-yard bomb is hard even wide open). */
  private readCatch(r: Ent, as?: ThrowKind, /** As the passer sees it who has missed a man (takes/rule.ts `unseen`). */ blind = false): { p: number; free: number } {
    const qb = this.qb;
    let T = 0.5;
    let spot: [number, number] = [r.x, r.y];
    let kind = this.kindOf(as ?? "touch");
    for (let i = 0; i < 3; i++) {
      spot = this.future(r, T + 0.12);
      // The everyday throw: touch underneath, a rainbow deep (a bullet is the passer's choice).
      kind = this.kindOf(as ?? (spot[1] > 16 ? "lob" : "touch"));
      T = dist(qb.x, qb.y, spot[0], spot[1]) / this.ballSpeed(kind);
    }
    const depth = spot[1];
    const D = dist(qb.x, qb.y, spot[0], spot[1]) || 1;
    let d: Ent | null = null;
    let dD = 99;
    let near = 0;
    for (const e of this.ents) {
      if (e.side !== "d" || e.pose === "rush" || e.blk) continue;
      // (Career: a defender who has just jumped the route. The quarterback hasn't seen him leave yet: he's the bait.)
      if (e.id === this.hero && this.jumpGo > (this.solo ? 0.4 : 0.12)) continue;
      if (blind && this.rule(e.id).unseen?.(this.ctx(e))) continue;
      // Deep, a defender already over the top of the route keeps running with it while the ball is up: he will be there.
      const over = depth > 18 && e.y > r.y - 1 && Math.abs(e.x - spot[0]) < 12;
      if (!over && dist(e.x, e.y, spot[0], spot[1]) > (e.man === r.id ? 14 : helpRange(T))) continue;
      const [cx, cy] = this.contestPoint(e, qb.x, qb.y, spot[0], spot[1], kind, r.id);
      const off = dist(cx, cy, spot[0], spot[1]);
      const far = dist(e.x, e.y, cx, cy);
      // Time he loses before he's running at the spot: seeing it, any beat he's still losing, and turning his momentum around.
      const want = far > 0.1 ? [((cx - e.x) / far) * e.top, ((cy - e.y) / far) * e.top] : [0, 0];
      const turn = (Math.hypot((want[0] as number) - e.vx, (want[1] as number) - e.vy) / (e.accel * (1 - (1 - (this.o.grip ?? 1)) * CHASER.slips))) * 0.2;
      const wait = over ? Math.max(0, e.beat) + Math.max(0, e.stun) : this.reactOf(e, r) * 0.8 + Math.max(0, e.beat) + Math.max(0, e.stun) + turn;
      // (Measured against real throws: defenders close a little more ground than straight-line math says, because the
      // receiver drifts toward them working back to the ball.)
      const dd = off + Math.max(0, far - Math.max(0, T - wait) * e.top * (e.man === r.id ? 1 : 0.94) - 0.95);
      if (dd < 3) near++;
      if (dd < dD) [d, dD] = [e, dd];
    }
    const reachFor = Math.min(1.4, this.spread(Math.max(0, depth), kind, 1) * 0.5);
    const free = clamp(this.catchOdds(r, null, reachFor, 99, depth, kind, 0).p, 0.05, 1);
    let p = this.catchOdds(r, d, reachFor, dD, depth, kind, depth >= 18 ? Math.max(0, near - 1) : 0).p;
    // A ball that hangs for two or three seconds gives everyone time to get under it, and a lot can change: the
    // quarterback trusts what he sees less the longer the throw.
    const trust = this.rule(this.qb.id).trust ?? 1; // (A moonshot is meant to hang.)
    p -= Math.max(0, T * trust - 0.8) * 0.3 * clamp((6 - dD) / 3, 0, 1);
    // Past a second and a half in the air nobody can promise anything: a bomb is never a sure thing, so it never
    // shows green. Yellow is the best a long one gets.
    p -= Math.max(0, T * trust - 1.4) * 0.35;
    // A defender standing in the throwing lane while the ball is still low gets a hand on it.
    const peak = this.peakOf(kind, D);
    for (const e of this.ents) {
      if (e.side !== "d" || e.pose === "rush" || e.blk || e.stun > 0) continue;
      const u = clamp(((e.x - qb.x) * (spot[0] - qb.x) + (e.y - qb.y) * (spot[1] - qb.y)) / (D * D), 0, 1);
      if (u > 0.18 && u < 0.88 && Math.sin(u * Math.PI) * peak < 1.7 && dist(e.x, e.y, qb.x + (spot[0] - qb.x) * u, qb.y + (spot[1] - qb.y) * u) < 0.9) p *= 0.5;
    }
    return { p: clamp(p, 0, 1), free };
  }

  private arrive() {
    const air = this.ball.air;
    if (!air) return;
    const r = this.byId.get(air.to) as Ent;
    const { rng } = this.o;
    const ease = this.ease;
    const off0 = dist(r.x, r.y, air.x1, air.y1);
    const dR = this.rule(r.id).miss?.(off0, this.ctx(r)) ?? off0;
    const nd = this.nearestDef(air.x1, air.y1);
    let d = nd.e;
    let dD = nd.d;
    // A controlled defender playing the ball is the one contesting it if he's in reach, even when a teammate is a hair closer.
    const me = this.userDef ? this.byId.get(this.userDef) : undefined;
    const meD = me && me.stun <= 0 ? dist(me.x, me.y, air.x1, air.y1) : 99;
    const going = this.ballGo;
    this.ballGo = null;
    // Did the offense time its catch? (The press has to come in the last half second of the flight.)
    // Perfect = inside the last 0.22 s, good = inside 0.5 s, anything sooner was too early and counts for nothing.
    // (Wide enough to hit at full speed: the game is never slowed for it, so it plays the same online.)
    const gap = this.grabAt >= 0 ? this.t - this.grabAt : 99;
    const grabbed = gap <= 0.5;
    const perfect = gap <= 0.22;
    if (this.grabAt >= 0) this.events.push(perfect ? "snag:perfect" : grabbed ? "snag:good" : "snag:early");
    this.grabAt = -1;
    // Career: how he went for it. Up over the man (surer in a crowd, down where he lands) or already running with it.
    const way = grabbed ? this.grabKind : 0;
    const gk = (perfect ? 0.45 : grabbed ? 0.6 : 1) * (way === 1 ? 0.6 : 1);
    const sat = this.jumpHit && !!me && meD < 2.2;
    if (sat && me) [d, dD] = [me, Math.min(meD, 1.1)];
    const far = me && going ? this.rule(me.id).stretch : undefined;
    if (me && going && meD < 2.3 + (far?.yards ?? 0) && meD < dD + 1.2 + (far?.yards ?? 0)) [d, dD] = [me, far && meD > 1.2 ? Math.max(1.2, meD - far.yards) : meD];
    else if (me && far) me.stun = far.miss;
    // He's playing the ball and he's there. How it goes is mostly about who got to the spot first, not luck.
    const mine = going && d && d.id === this.userDef ? going : null;
    this.ball.z = 0;
    const airYds = Math.round(air.y1);
    const base = { yards: 0, air: airYds, target: r.id, td: false };
    // Out of play: past the back of the end zone or over a sideline. Nobody can catch that.
    const back = this.rule(r.id).back ?? 0;
    if (this.o.los + air.y1 > 110 + back) return this.finish({ ...base, kind: "inc", note: "Out the back of the end zone" });
    const edge = this.rule(r.id).edge ?? 0;
    if (air.x1 < -edge || air.x1 > FIELD_W + edge) return this.finish({ ...base, kind: "inc", note: "Out of bounds" });
    // A ball with air under it can be run down; a bullet has to be on him.
    if (dR > (air.kind === "lob" ? 3 : air.kind === "touch" ? 2.6 : 2.3)) {
      if (d && dD < 1.1 && rng.next() < clamp(0.12 + (A(d.p, "bsk", 62) - 70) * 0.007, 0.04, 0.4) * (d.ab === "hawk" ? 1.5 : 1) * (1 + this.pk(d, "picks"))) return this.pickedOff(d, base);
      return this.finish({ ...base, kind: "inc", note: air.y1 > r.y + 1 ? "Overthrown" : "Off target" });
    }
    // A person's corner against this receiver: it is his thumb, and what he did about it in time (duel.ts).
    const gd = this.oo?.guard && this.oo.me === r.id ? this.byId.get(this.oo.foe) : undefined;
    if (gd && gd.stun <= 0) {
      const b = this.ooBall, off = b ? this.t - b.at : 9, timing = off <= 0.12 ? 2 : off <= 0.2 ? 1 : 0;
      const room = Math.max(0, dist(gd.x, gd.y, air.x1, air.y1)), says = theBall(gd.p, room, b ? b.play : null, timing, rng.next());
      this.ooBall = null;
      if (b) this.say(`oo:ball:${["swat", "pick", "hit"][b.play]}:${says === "caught" || says === "past" ? 0 : 1}:${timing}`);
      if (says === "pick") return this.pickedOff(gd, base);
      if (says === "swat" || says === "hit") {
        this.fire(gd, "breakup");
        if (b) this.earn("d", EARN.play[timing === 2 ? 1 : 0]);
        return this.finish({ ...base, kind: "inc", by: gd.id, note: says === "hit" ? `${gd.p.n} knocks it loose` : `Broken up by ${gd.p.n}` });
      }
      if (says === "past") gd.stun = 0.8;
    }
    // 0 = the receiver clearly has the spot, 1 = your defender clearly does.
    // (Arcade: how well the press was timed counts as much as who got there.)
    const sharp = this.arc && mine && this.t - this.ballAt <= 0.22;
    this.ballAt = mine ? this.ballAt : -1;
    if (this.arc && mine) this.say(`play:${sharp ? "perfect" : "good"}`);
    const first = mine ? clamp((dR - dD + 0.6) / 1.6 + (this.arc && sharp ? 0.4 : 0), 0, 1) : 0;
    if (mine && first > 0.75) this.events.push("perfect");
    const short = air.y1 < 10;
    const help = air.y1 >= 18 ? this.ents.filter((x) => x.side === "d" && x !== d && x.stun <= 0 && dist(x.x, x.y, air.x1, air.y1) < 3).length : 0;
    const odds = this.catchOdds(r, d, dR, dD, air.y1, air.kind, help);
    let p = odds.p;
    const place = dR <= 1.7 ? (air.place ?? 0) : 0;
    const near = this.o.take ? this.rule(this.o.take.by).scares : undefined, he = near && this.byId.get(this.o.take!.by);
    if (near && he && he.stun <= 0 && air.y1 >= near.deep && dist(he.x, he.y, air.x1, air.y1) < near.near) (p -= near.odds), (this.takeMemo["scared"] = 1), this.takeSaid(`scares:${he.id}:${r.id}`);
    if (grabbed) p += perfect ? 0.08 : 0.05;
    let contested = false;
    if (d && odds.contested && !gd) {
      contested = true;
      // Attacking the ball matters most when somebody is there to take it away.
      if (grabbed) p += perfect ? 0.1 : 0.07;
      if (this.lit.o) p += FIRE.catch;
      if (mine === "swat") p -= 0.22 + first * 0.34 + (sharp ? 0.16 : this.arc ? -0.06 : 0) + (d && this.mine(d) ? COVER.swat(this.mine(d)!) : 0) + (this.rule(d.id).rips ?? 0);
      // The defender got there first.
      if (mine === "pick") {
        // Going for it: beat him to the spot and it's usually yours. Miss, and you're on the ground while he catches it.
        if (dD < dR + 0.2 && rng.next() < clamp(0.04 + first * 0.36 + (A(d.p, "bsk", 62) - 70) * 0.006 + (d.ab === "hawk" ? 0.08 : 0) + (this.mine(d) ? COVER.pick(this.mine(d)!) : 0), 0.04, 0.85) * gk * (this.arc ? (sharp ? 1.3 : 0.6) : 1) * (1 + this.pk(d, "picks"))) return this.pickedOff(d, base);
        d.stun = 0.7;
        p += 0.1;
      } else if (mine === "swat") {
        // Hands on it to knock it down; once in a while it sticks.
        if (rng.next() < 0.04 * first) return this.pickedOff(d, base);
      } else if (sat && d === me) {
        // Career: he jumped the route before the ball left, and the quarterback never saw him.
        if (rng.next() < clamp(0.3 + (A(d.p, "bsk", 62) - 70) * 0.009 + (dD < dR + 0.3 ? 0.12 : 0) + (d.ab === "hawk" ? 0.1 : 0), 0.12, 0.65) * gk * (1 + this.pk(d, "picks"))) return this.pickedOff(d, base);
        p -= 0.25;
      } else if ((air.promise ?? 0) >= PROMISE[2]) {
        // He was open when it left: nobody takes this one away from him.
      } else if (air.y1 >= 18 && d.y >= r.y - 1 && rng.next() < clamp((0.045 + (A(d.p, "bsk", 62) - 70) * 0.005 + (d.ab === "hawk" ? 0.05 : 0) + help * 0.035 + this.known * ARC.known.pick) * (dD < dR + 0.6 ? 1 : 0.45) - ease * 0.03, 0.015, 0.3) * gk * (1 + this.pk(d, "picks"))) {
        // Deep ball, and the defender is on top of the route, not chasing it: he plays it like a receiver.
        return this.pickedOff(d, base);
      } else if (odds.pos > 0.55 && rng.next() < clamp((short ? 0.02 : 0.03) + (odds.pos - 0.55) * 0.3 + (A(d.p, "bsk", 62) - 70) * 0.004 - ease * 0.03, 0.015, 0.35) * (d.ab === "hawk" ? 1.5 : 1) * gk * (place ? 0.5 : 1) * (1 + this.pk(d, "picks"))) {
        // He had the spot (he jumped the route or the ball was thrown to his side): the more it was his, the more often he takes it.
        return this.pickedOff(d, base);
      }
    }
    // The ring's promise: a throw that's on him is worth at least what he was showing when it left.
    // (Only for a throw that gets there quickly. A ball that hangs for two seconds was let go on a guess.)
    const promise = mine || sat ? 0 : air.place !== undefined ? Math.min((PLACED[place] as readonly [number, number])[contested ? 0 : 1], this.field ? (air.promise ?? 1) : 1) : dR > 1.6 ? 0 : (air.promise ?? 0) * clamp((2.3 - air.dur) / 0.4, 0, 1);
    p = Math.max(p, promise);
    // (The passer's windows: a ball that left outside one is held down, and now and then it is the corner's.)
    if (this.field && air.lid && !mine) {
      if (d && dD < 2.5 && !gd && rng.next() < air.lid[1]) return this.pickedOff(d, base);
      p = Math.min(p, air.lid[0]);
    }
    if (way === 1 && contested) p += clamp(0.12 + (A(r.p, "cit", 68) - 75) * 0.005, 0.04, 0.24);
    if (way === 2) p -= (contested ? 0.16 : 0.03) * (perfect ? 0.5 : 1);
    // (Career: with a man that near, no press and no hands lift it past the cap. A green ring's throw is still his.)
    const smothered = !!this.o.covered && !gd && !!d && dD < COVERED.near && promise < RING_OPEN;
    if (smothered) p = Math.min(p, this.mostOf(r, way || null));
    // Receiver against corner: the catch is his thumb's too. Read right and in time it is one, whatever the dice would say (duel.ts).
    const oo = this.oo?.me === r.id && !this.oo.guard ? this.oo : null;
    const duel = oo ? theCatch(r.p, d ? dD : 9, Math.min(air.x1, FIELD_W - air.x1) < EDGE, this.grabKind, perfect ? 2 : grabbed ? 1 : this.grabAt === -1 && gap < 90 ? -1 : 0, rng.next()) : null;
    if (duel) this.say(`oo:catch:${duel.got ? 1 : 0}:${this.grabKind}:${perfect ? 2 : grabbed ? 1 : 0}`);
    // (A person's corner who didn't stop it: caught. Losing it was his, not the dice's.)
    // (Five on five, and one man against one: a ball ends in one of three. The whole eleven's passing stays as it was. He mistimed it, the man on him won it, or he has it. With nobody on him and his hands there in time it is a catch, always. Cory, Dec 27.)
    const three = this.arc && !!(this.o.cleanHands || this.field || this.oo), alone = three && !gd && !(d && odds.contested) && dR <= 1.9, early = three && gap < 90 && !grabbed;
    const dice = duel || gd ? 0 : rng.next();
    if (duel ? !duel.got && !(alone && !early) : gd ? false : dice >= clamp(p, 0.03, 0.995) && !alone) {
      if (alone) return this.finish({ ...base, kind: "inc", note: "Too early" });
      if (d && (smothered || (three && odds.contested && !early) || dD < 1.7)) {
        this.fire(d, "breakup");
        return this.finish({ ...base, kind: "inc", by: d.id, note: `Broken up by ${d.p.n}` });
      }
      // (Arcade: a ball two yards from him that he only got a hand near was never his to drop.)
      if (this.arc && dR > 1.9) return this.finish({ ...base, kind: "inc", note: air.y1 > r.y + 1 ? "Overthrown" : "Off target" });
      return this.finish({ ...base, kind: "inc", note: three ? (early ? "Too early" : "Out of reach") : "Dropped" });
    }
    // Caught.
    r.x = r.x * 0.4 + air.x1 * 0.6;
    if (edge) r.x = clamp(r.x, 0.7, FIELD_W - 0.7); // (His feet are in.)
    r.y = r.y * 0.4 + air.y1 * 0.6;
    if (back) r.y = Math.min(r.y, 109.3 - this.o.los);
    this.catchY = r.y;
    this.ball.air = null;
    this.ball.held = r.id;
    this.phase = "run";
    r.pose = "catch";
    // Securing the catch costs a step (more when it was contested or he had to reach).
    // A deep ball is caught looking back over the shoulder: he has to find his feet before he can run.
    const keep = clamp(0.56 - (air.y1 > 16 ? 0.22 : 0) - (air.y1 > 26 ? 0.12 : 0) - (d && dD < 1.7 ? 0.25 : 0) - dR * 0.08 + (A(r.p, "yac", 65) - 70) * 0.004 + (r.ab === "yac" ? 0.1 : 0) + (perfect ? 0.3 : 0) + (place === 2 ? 0.6 : place ? 0.2 : 0) + this.pk(r, "yac") + (way === 2 ? 0.35 : 0), 0.2, 0.95) * (way === 1 ? 0.35 : 1);
    this.fire(r, "yac");
    const kept = this.rule(r.id).kept?.(keep, this.ctx(r)) ?? keep;
    if (contested) (this.fire(r, "contest"), this.fire(this.qb, "window"), short && this.fire(r, "possession"));
    r.vx *= kept;
    r.vy *= kept;
    this.runT = 0;
    this.steered = false;
    // The rushers a screen let through have to stop, turn and chase.
    if (this.o.play.kind === "screen") for (const e of this.ents) if (e.side === "d" && e.pose === "rush") e.readAt = this.t + 0.7 * (1 - this.keyed * 0.3);
    this.events.push("catch");
    if (this.arc && this.lit.o && contested && !duel && !gd && !alone && !smothered && !air.lid && dice >= clamp(Math.max(p - FIRE.catch, promise), 0.03, 0.995)) this.say(`fired:catch:${r.id}`);
    // How he caught it, for the screen: laid out for it, up over a defender, one hand, toes in, or in stride.
    const style = catchLook({ dR, contested, kind: air.kind, x: air.x1, y: air.y1, hands: A(r.p, "cth", 70), up: r.p.way === "up", toes: toesIn(this, r, air.x1, air.y1) });
    const secs = SECURE[style] * ((place === 2 || way === 2) && style !== "dive" ? 0.5 : 1);
    this.secureT = this.rule(r.id).down?.(secs, this.ctx(r)) ?? secs;
    this.caughtAt = this.t + this.secureT;
    if (place) this.events.push(`placed:${place}:${r.id}`);
    if (place === 2) {
      // The payoff: it hits him in stride, already at speed, and the man covering him has run past the play.
      this.runT = 0.36;
      for (const e of this.ents) if (e.side === "d" && e.id !== this.userDef && dist(e.x, e.y, r.x, r.y) < 2.8) e.stun = Math.max(e.stun, 0.5);
    }
    this.events.push(`catch:${style}:${r.id}`);
    if (perfect) this.earn("o", EARN.snag);
    if (place === 2) this.earn("o", EARN.placed);
    // Laying out for it ends the run before it starts.
    if (style === "dive") { r.vx *= 0.3; r.vy *= 0.3; r.stun = Math.max(r.stun, 0.3); }
    if (contested && r.ab === "jump" && air.kind !== "bullet") this.star(r);
    if (this.o.los + r.y >= 100) return this.finish({ kind: "pass", yards: 100 - this.o.los, air: airYds, target: r.id, td: true, note: "Touchdown" });
    // (Moves the Chains: forward, down, and past it.)
    const past = this.rule(r.id).past, need = (this.o.togo ?? 0) - r.y;
    if (past !== undefined && this.grabKind === 0 && need > 0 && need <= past && this.o.los + (this.o.togo ?? 0) < 100) {
      r.stun = 0;
      this.secureT = Math.min(this.secureT, 0.08);
      this.caughtAt = this.t + this.secureT;
      this.takeMemo["past"] = r.y + need + 0.6;
      this.takeSaid("take:chains");
    }
  }

  /** The designed run: start, handoff, where it's aimed (for drawing before the snap). */
  runPath(): [number, number][] {
    const run = this.o.play.run;
    const r = this.runner;
    if (!run || !r) return [];
    const via: [number, number][] = this.mover === r && this.phase === "pre" && this.motion ? [this.motion.to] : [];
    return [[r.sx, r.sy], ...via, run.mesh, run.aim, [run.aim[0], run.aim[1] + 4]];
  }

  /** The route's remaining path from where he is now (for drawing before the snap). */
  routePath(e: Ent): [number, number][] {
    const route = this.routeOf(e);
    if (!route) return [];
    // A player in motion runs his route from where the motion ends.
    const from = this.mover === e && this.phase === "pre" && this.motion ? { sx: this.motion.to[0], sy: this.motion.to[1] } : e;
    const out: [number, number][] = [[from.sx, from.sy]];
    route.pts.forEach((_, i) => out.push(this.wpAt(from, route, i)));
    if (route.end === "go" && out.length >= 2) {
      const [ax, ay] = out[out.length - 2] as [number, number];
      const [bx, by] = out[out.length - 1] as [number, number];
      const m = Math.hypot(bx - ax, by - ay) || 1;
      out.push([clamp(bx + ((bx - ax) / m) * 3, 1, FIELD_W - 1), by + ((by - ay) / m) * 3]);
    }
    return out;
  }
}

/**
 * Slingshot geometry. `dragX`/`dragY` is how far the finger has moved since it
 * touched down, in screen pixels (y grows DOWN the screen). The throw goes the
 * opposite way to the pull: pull down to throw up the field, pull down-right to
 * throw up-left, pull straight sideways to throw to the flat or a screen.
 * Returns the throw's direction in field terms and its power 0–1.
 *
 * Only a throw that would go clearly BACKWARDS is refused (null): sideways and
 * slightly-behind throws are real football (screens, swing passes) and must
 * keep working.
 */
export function slingshot(dragX: number, dragY: number, fullPull: number): { dx: number; dy: number; power: number } | null {
  const len = Math.hypot(dragX, dragY);
  if (len < 14 || isRunDrag(dragX, dragY)) return null;
  let dx = -dragX / len;
  let dy = dragY / len;
  if (dy < -BACKWARD) {
    // Pointing a bit too far back: it's held at the limit instead of disappearing, so the aim never flickers.
    dy = -BACKWARD;
    dx = Math.sign(dx || 1) * Math.sqrt(1 - BACKWARD * BACKWARD);
  }
  return { dx, dy, power: Math.min(1, len / fullPull) };
}
/** How far behind sideways a throw may point (sine of the angle: 0.35 ≈ 20°). */
const BACKWARD = 0.35;
/** A drag this far up the field (sine of the angle from sideways) makes the quarterback run that way instead. */
export const isRunDrag = (dragX: number, dragY: number) => {
  const len = Math.hypot(dragX, dragY);
  return len >= 24 && dragY < -len * 0.6;
};

/** Apply one recorded input. */
export function applyInput(sim: PlaySim, i: Input) {
  const [, , a, ...x] = i;
  const n = (k: number) => Number(x[k] ?? 0);
  if (a === "snap") sim.snap();
  else if (a === "moveQb") sim.moveQb(n(0), n(1));
  else if (a === "steerRun") sim.steerRun(n(0));
  else if (a === "steerDir") sim.steerDir(n(0), n(1));
  else if (a === "juke") sim.juke(n(0));
  else if (a === "truck") sim.truck();
  else if (a === "spin") sim.spin();
  else if (a === "seen") return sim.seen(n(0));
  else if (a === "look") sim.look(String(x[0] ?? ""));
  else if (a === "hurdle") sim.hurdle();
  else if (a === "wrap") sim.wrap();
  else if (a === "dodge") sim.dodge();
  else if (a === "igniteO") sim.igniteO();
  else if (a === "igniteD") sim.igniteD();
  else if (a === "grab") sim.grab(n(0) as Hands);
  // ("dive" and "jump" are what these two presses were called until Dec 26, 2026: a down recorded before is read the same.)
  else if (a === "plunge" || a === "dive") sim.plunge();
  else if (a === "control") sim.control(String(x[0]));
  else if (a === "moveDef") sim.moveDef(n(0), n(1));
  else if (a === "switchDef") sim.switchDef(n(0));
  else if (a === "shed") sim.shed();
  else if (a === "lunge") sim.lunge();
  else if (a === "strip") sim.strip();
  else if (a === "swat") sim.playBall(0);
  else if (a === "playBall") sim.playBall(n(0));
  else if (a === "audible") sim.audible(String(x[0] ?? ""));
  else if (a === "reroute") sim.reroute(String(x[0] ?? ""));
  else if (a === "coverage") sim.coverage(String(x[0] ?? ""));
  else if (a === "sendMotion") sim.sendMotion(String(x[0] ?? ""));
  else if (a === "takeOff") sim.takeOff(String(x[0]), n(1));
  else if (a === "callBall") sim.callBall();
  else if (a === "block") sim.block();
  else if (a === "chop") sim.chop();
  else if (a === "own") sim.own(String(x[0]));
  else if (a === "travel") sim.travel(String(x[0]));
  else if (a === "rushMove") sim.rushMove(n(0));
  else if (a === "jumpRoute" || a === "jump") sim.jumpRoute();
  else if (a === "keep") sim.keep();
  else if (a === "moveMe") sim.moveMe(n(0), n(1));
  else if (a === "cut") sim.cut();
  else if (a === "grabAs") sim.grabAs(n(0) as Hands);
  else if (a === "hit") sim.hit(String(x[0]) as Flick);
  else if (a === "answer") sim.answer(String(x[0]) as Flick);
  else if (a === "shade") sim.shade(String(x[0]) as Flick);
  else if (a === "onBall") sim.onBall(n(0) as BallPlay);
  else if (a === "onBallAs") sim.onBallAs(n(0) as BallPlay);
  else if (a === "flick") sim.flick(String(x[0]) as Flick);
  else if (a === "throwAway") sim.throwAway();
  else if (a === "throwTo") sim.throwTo(String(x[0]), n(1), [n(2), n(3)], x[4] as ThrowKind | undefined);
  else if (a === "throwAt") sim.throwAt(n(0), n(1), x[2] === "bullet" ? "bullet" : "lob", n(3), n(4));
  sim.clearSeen();
}

/**
 * Play a recorded down again: same options (with a fresh rng on the same seed)
 * and the same inputs give the same result. This is how a played down can be
 * checked somewhere other than the phone it was played on.
 */
export function replayDown(o: PlayOptions, inputs: Input[], maxTicks = 60 * 20): PlaySim {
  const sim = new PlaySim(o);
  let k = 0;
  const feed = () => {
    while (k < inputs.length && (inputs[k] as Input)[0] <= sim.tick) applyInput(sim, inputs[k++] as Input);
  };
  feed();
  for (let i = 0; i < maxTicks && !sim.result; i++) {
    sim.step();
    feed();
  }
  sim.inputs = inputs;
  return sim;
}

/**
 * A scripted "average thumb" for tests and balance runs. It reads one receiver
 * at a time (first read, then across the field, about half a second each),
 * throws when the one it's looking at is open, settles for a contested throw
 * late, and throws it away when the rush gets home.
 */
export function botStep(sim: PlaySim) {
  if (sim.phase === "run" && sim.o.play.kind !== "pass") return botRun(sim);
  // Quick-game plays are thrown on time; everything else gets a real drop first.
  const quick = sim.o.play.cat === "short";
  const start = quick ? 1.0 : 1.5;
  if (sim.phase !== "live" || sim.t < (sim.o.play.kind === "screen" ? 0.9 : start)) return;
  if (sim.o.play.kind === "screen") {
    // A screen is thrown on time to the man it's designed for.
    const to = sim.targets.find((r) => r.role === sim.o.play.read);
    if (to && (sim.t > (sim.o.play.screen ? 1.45 : 0.95) || sim.pressure > 0.75)) sim.throwTo(to.id, 0.25);
    return;
  }
  const order = [...sim.targets].sort((a, b) => (a.role === sim.o.play.read ? -1 : b.role === sim.o.play.read ? 1 : 0));
  const look = order[Math.floor((sim.t - start) / (quick ? 0.4 : 0.55)) % order.length];
  if (!look || sim.shyOf(look)) return;
  if (!sim.lookAt(look.id)) return;
  const ring = sim.rings[look.id];
  const hot = sim.pressure > 0.7;
  // A half-open man is worth a throw underneath, never a deep one: that's the ball that gets picked.
  // (Yellow now means what it says, a contested catch that is made more often than not, so he takes it a little sooner.)
  // (Dec 23, 2026: the rings tell the truth now, so a passer who waits for green every time completes four in five.
  // The computer isn't that patient: it takes the contested throw early, the way most quarterbacks do.)
  // He also isn't perfect: late in the down he'll take a contested shot downfield, and some passers (it depends on
  // who lined up where, never on the dice) force one into coverage instead of eating it.
  const forces = (Math.round(look.sx * 7 + look.sy * 13 + sim.qb.sx * 3) + sim.ents.length + sim.o.los) % 3 === 0;
  if (ring === 2 || (ring === 1 && look.y < 18 && (sim.t > (quick ? 1.05 : 1.55) || hot)) || (ring === 1 && look.y < 30 && sim.t > 2.3) || (forces && look.y > 4 && look.y < 24 && sim.t > 2.7)) {
    const d = look.y;
    sim.throwTo(look.id, d > 16 ? 0.5 : d > 8 ? 0.25 : 0.05);
  } else if (hot || sim.t > 3.2) {
    // Nothing there and time's running out: take the open man underneath if there is one, else get rid of it.
    const safe = sim.targets.filter((r) => r.y < 12 && sim.rings[r.id] === 2).sort((a, b) => b.y - a.y)[0];
    if (safe) sim.throwTo(safe.id, safe.y > 8 ? 0.25 : 0.05);
    else if (sim.t > 5 || (sim.t > 3.6 && sim.pressure > 0.85)) sim.throwAway();
  }
}

/** Yards from the sideline, and how near a tackler, for a runner who wants to stop the clock (`out`). */
const OUT = { near: 9, man: 8 };
function stepsOut(sim: PlaySim, c: Ent): boolean {
  if (!sim.o.out || c.y <= 0 || sim.o.los + c.y >= 97 || Math.min(c.x, FIELD_W - c.x) >= OUT.near) return false;
  if (!sim.ents.some((e) => e.side === "d" && !e.blk && e.stun <= 0 && Math.hypot(e.x - c.x, e.y - c.y) < OUT.man)) return false;
  sim.steerRun(c.x < FIELD_W / 2 ? -1 : 1);
  return true;
}
/** The bot with the ball: follow the play, cut away from the nearest free defender in front, juke when he's close. */
export function botRun(sim: PlaySim) {
  const c = sim.carrier();
  if (!c || sim.ball.held !== c.id) return;
  // (Behind and late: near the line with somebody coming, he takes his yards and gets out.)
  if (stepsOut(sim, c)) return;
  let near: Ent | null = null;
  let nd = 6;
  for (const e of sim.ents) {
    if (e.side !== "d" || e.blk || e.stun > 0 || e.y < c.y - 0.5) continue;
    const d = Math.hypot(e.x - c.x, e.y - c.y);
    if (d < nd) [near, nd] = [e, d];
  }
  const run = sim.o.play.run;
  const onTrack = !!run && c.y < run.aim[1];
  if (!near) return onTrack ? undefined : sim.steerRun(0);
  const away = c.x >= near.x ? 1 : -1;
  // Still getting to the hole: stay on the design unless someone is right there.
  if (nd < 4.5 && !onTrack) sim.steerRun(away * 0.7);
  // He doesn't see every tackler coming: half of them he tries to shake, the rest he runs into. (Dec 22, 2026:
  // he used to juke every one, on time, which made a defender's dive tackle whiff nearly every time it was tried.)
  const sees = (Math.round(near.sx * 7 + near.sy * 13 + c.sx * 3) + sim.ents.length) % 2 === 0;
  if (sim.arc) cpuMove(sim, c);
  else if (nd < 1.7 && sees) sim.juke(away);
}

/** A number from 0 to 1 that depends only on who is meeting whom: the computer never uses the down's dice to think. */
const chance = (a: Ent, b: Ent, n: number) => (Math.imul(Math.round(a.sx * 97 + b.sx * 31 + a.sy * 13 + a.p.ovr * 7) + n * 7919, 2654435761) >>> 8) / 2 ** 24;
/**
 * Arcade: the computer's runner against the man about to reach him. The better he is the more often he has the answer, and
 * the better he times it. Against a defender a person has, he does what he is built for and shows it first (`sim.cue`).
 */
export function cpuMove(sim: PlaySim, c: Ent) {
  const w = sim.duel;
  if (!w) {
    sim.cue = null;
    return;
  }
  const e = sim.byId.get(w.id) as Ent;
  const person = e.id === sim.userDef;
  if (sim.plan?.id !== w.id) {
    const skill = clamp(0.2 + (Math.max(A(c.p, "elu", 60), A(c.p, "pow", 60), A(c.p, "yac", 60)) - 65) * 0.012, 0.15, 0.7);
    const [a, b] = [chance(e, c, Math.floor(sim.t)), chance(c, e, 3 + Math.floor(sim.t))];
    const strong = A(c.p, "pow", 60) - A(c.p, "elu", 60);
    const own: Move = b < clamp(0.45 + strong * 0.012, 0.15, 0.85) ? "power" : b < 0.92 ? "juke" : "spin";
    const move = person ? (a < 0.82 ? own : null) : a < skill ? SHAPE[w.how === "wrap" ? "side" : w.how].move : a < skill + 0.15 ? own : null;
    sim.plan = { id: w.id, move, when: 0.05 + chance(e, c, 11) * 0.2 };
    sim.cue = person && move ? (move === "power" ? "power" : "cut") : null;
  }
  const plan = sim.plan;
  if (!plan?.move || w.eta > plan.when) return;
  if (plan.move === "power") sim.truck();
  else if (plan.move === "spin") sim.spin();
  else if (plan.move === "hurdle") sim.hurdle();
  else sim.juke(c.x >= e.x === c.x < FIELD_W - 4 ? 1 : -1);
  plan.move = null;
}

/**
 * A computer player with the ball in the open field (after a catch, mostly): he looks for the lane that gains the most
 * before somebody gets there, stays off the sideline until it's all he has, uses his blockers, shakes the man in front of
 * him and reaches for the goal line or the marker. Not part of `botStep`: the passing numbers are measured without it.
 */
export function cpuCarry(sim: PlaySim) {
  const c = sim.carrier();
  if (!c || sim.phase !== "run" || sim.ball.held !== c.id || c.side !== "o" || sim.result) return;
  if (stepsOut(sim, c)) return;
  const foes = sim.ents.filter((e) => e.side === "d" && e.stun <= 0 && e.pose !== "down");
  const goal = 100 - sim.o.los - c.y;
  let near: Ent | null = null;
  let nd = 99;
  for (const e of foes) {
    const d = Math.hypot(e.x - c.x, e.y - c.y);
    if (!e.blk && e.y > c.y - 0.6 && d < nd) [near, nd] = [e, d];
  }
  // He looks up a few times a second, the better runners more often.
  const n = Math.round(sim.t * 60);
  const every = Math.round(clamp(15 - (A(c.p, "yac", 65) - 65) * 0.2, 8, 18));
  if (n % every === 0) {
    const v = Math.max(6, c.top * 0.95);
    let best = 0;
    let top = -1e9;
    for (let a = -80; a <= 80; a += 10) {
      const [ux, uy] = [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
      let sc = 0;
      // Along that line: how far does he get before somebody can be there?
      let free = 11;
      for (const e of foes) {
        const speed = e.blk ? 1.2 : e.top * 0.92;
        for (let s = 1; s < free; s += 1) {
          const gap = Math.hypot(e.x - (c.x + ux * s), e.y - (c.y + uy * s)) - 1.1;
          if (gap <= (s / v) * speed) {
            free = s;
            break;
          }
        }
      }
      const px = c.x + ux * free;
      sc = uy * free * 1.25 + free * 0.35;
      // The sideline is one more tackler, and it never misses.
      const room = Math.min(px, FIELD_W - px);
      if (room < 1) sc -= 5;
      else if (room < 4) sc -= (4 - room) * 0.7;
      // Changing his mind costs him.
      const [hx, hy] = [c.vx, c.vy];
      const h = Math.hypot(hx, hy);
      if (h > 2) sc += ((hx * ux + hy * uy) / h) * 1.1;
      if (sc > top) [top, best] = [sc, a];
    }
    // Pinned: turn it up and take what's there.
    if (Math.min(c.x, FIELD_W - c.x) < 2.2) best = clamp(best, c.x < 5 ? 5 : -30, c.x < 5 ? 30 : -5);
    sim.steerDir(Math.sin((best * Math.PI) / 180), Math.cos((best * Math.PI) / 180));
  }
  if (!near) return;
  // The man in front of him: some he sees, some he doesn't.
  const sees = (Math.round(near.sx * 7 + near.sy * 13 + c.sx * 3) + sim.ents.length) % 5;
  if (goal < 2.4 && nd < 2.6 && goal > 0.2) sim.plunge();
  else if (sim.arc) cpuMove(sim, c);
  else if (nd < 1.7 && sees < 2) {
    if (A(c.p, "pow", 60) > A(c.p, "elu", 60) + 8) sim.truck();
    else if (Math.abs(near.x - c.x) < 0.9) sim.juke(c.x >= near.x === c.x < FIELD_W - 4 ? 1 : -1);
    else sim.spin();
  }
}

/** Run a whole down with the bot (no drawing). */
export function runBot(o: PlayOptions): PlayResult {
  const sim = new PlaySim(o);
  sim.snap();
  for (let i = 0; i < 60 * 14 && !sim.result; i++) {
    botStep(sim);
    sim.step();
  }
  return sim.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
}
