/**
 * Rebuild NBA · Gameday — what a Career player brings to a game beyond the league's 14 skills. Pure.
 *
 * The league runs on 14 skills (`NAttrs`). A created player has 22: finishing is four skills, handling two, passing
 * two, athleticism five. When a player carries `cx` (only Career puts it there), the game reads those finer ratings
 * wherever they say more; everyone else gets them worked out from the 14 so that **nothing changes for them**:
 * `fineOf` of a player without `cx` gives back exactly the numbers the game used before.
 *
 * Career's own folder (src/lib/career/nba/engine) builds `cx`; see its HANDOFF.md for what each rating does here.
 */
import type { PPlayer } from "./sim";

/** The finer ratings, 25–99. */
export interface Fine {
  /** Finishing: standing close shots, lay-ups on the move, dunks, post moves. */
  cls: number;
  lay: number;
  dnk: number;
  pst: number;
  /** Handle (keeping it, dribble moves) and how much speed he keeps with the ball. */
  hnd: number;
  swb: number;
  /** Passing: how hard and true, and what he sees. */
  pac: number;
  vsn: number;
  /** The body. */
  spd: number;
  acc: number;
  vrt: number;
  str: number;
  sta: number;
}

/** What Career adds to a player in a game. */
export interface CareerExt {
  f: Fine;
  /**
   * Made in the builder where every rating is something he feels (ratings.ts). Somebody made before it spent nothing on ratings that did
   * nothing, so for him they go on doing nothing, and he tires like an 80 at the worst.
   */
  feel?: true;
  /** Badges on for this game: id → rarity (1 Bronze … 5 Legend). Real players get theirs worked out from ratings. */
  b?: Record<string, number>;
  /** The heat-up ability he carries, if any. */
  sig?: string;
  /** The kind of player it belongs to (fin, sht, ply, def, reb): his own kind of play fills it faster. */
  kind?: string;
  /** One without an effect of its own: what it adds to each badge's number while it's lit. */
  hot?: Record<string, number>;
  /** How rare the one he carries is (1 Bronze … 5 Legend). */
  rare?: number;
  /** His second takeover, if he has one. The two take turns on one meter: when one goes out, they change places. */
  also?: { sig: string; kind: string; hot?: Record<string, number>; rare?: number };
  /** His always-on abilities: what they add to each badge's number, and which ability that came from (for the call-out). */
  two?: { add: Record<string, number>; from: Record<string, string> };
  /** Chosen animation set by slot. Looks only, except where a set's notes say so (release speed). */
  an?: Record<string, string>;
  /** What he wears this game (the Basketball world's gear slots → ids). Drawn by the world's `dress()`. */
  gear?: Record<string, string>;
}

const cache = new WeakMap<PPlayer, Fine>();

/** His finer ratings: his own if he has them, otherwise the league skill each one came from. */
export function fineOf(pl: PPlayer): Fine {
  if (pl.cx) return pl.cx.f;
  let f = cache.get(pl);
  if (!f) {
    const a = pl.a;
    f = { cls: a.ins, lay: a.ins, dnk: a.ins, pst: a.ins, hnd: a.hnd, swb: a.hnd, pac: a.pas, vsn: a.pas, spd: a.ath, acc: a.ath, vrt: a.ath, str: strengthGuess(pl), sta: 75 };
    cache.set(pl, f);
  }
  return f;
}

/** A league player's strength, from his size and athleticism (the league has no strength rating). Only read in a game with a Career player in it. */
export function strengthGuess(pl: Pick<PPlayer, "ht" | "wt" | "a">): number {
  const wt = pl.wt ?? 195 + (pl.ht - 75) * 6.5;
  return Math.max(35, Math.min(97, Math.round(58 + (pl.ht - 76) * 1.6 + (wt - (195 + (pl.ht - 75) * 6.5)) * 0.22 + (pl.a.ath - 70) * 0.2)));
}




/** A game where a person plays one player (sim.ts `SimOptions.career`). */
/**
 * The harder trial (CareerRules `tough`): how free a big man has to be for a pass inside `near` feet of the rim, and after `cap` points by
 * hand in one game, how free he has to be anywhere before anybody forces it to him. (Loose numbers: the counts try others.)
 */
export const FEED = { near: 10, room: 0.1, cap: 10, hot: 0.4 };
/**
 * The harder trial's help from the weak side: with a big man inside `near` feet of the rim, a second defender stands `off` feet in front
 * of him on the rim's side (as far of the way there as the other team is good). `shut`: nobody forces it to him past that second body,
 * which counts from `seen` feet away.
 */
/**
 * The harder trial's denial: a big man within `near` feet of the rim is given it (asked for, unasked or lobbed) only when he is this much
 * open (sim.openness, −1…1), the more the better the other team is: −0.15 for nobody, up by `room` for the best.
 */
export const DENY = { near: 14, room: 0.8 };
export const denies = (tough: number) => -0.15 + DENY.room * tough;
/**
 * The harder trial's spread of the ball: how many shots a minute by hand one man is fed before it takes a wide-open look (`wide`) to get
 * another from a teammate: `base` for nobody, less by `per` the better the other team is. His own boards and drives are his.
 */
export const PACE = { base: 2.8, per: 1.8, wide: 0.9 };
export function fedEnough(c: CareerRules, st: { fga: number; sec: number }): boolean {
  if (!c.tough) return false;
  const fga = (c.hot?.[2] ?? 0) + st.fga;
  const min = ((c.hot?.[1] ?? 0) + st.sec) / 3600;
  return fga >= 2 && fga > (PACE.base - PACE.per * c.tough) * min;
}
export const WALL = { on: true, near: 14, off: 2.2, shut: true, seen: 4.5 };
export interface CareerRules {
  /** His team (0 home, 1 away) and his id on its roster. */
  team: 0 | 1;
  id: string;
  /** 0…100: how much his teammates look for him when the game starts. Good plays raise it during the game, bad ones lower it. */
  chem: number;
  /** 0…100: how much the coach lets him do. Under 55 he runs what is called; from there he may call plays with the ball. */
  trust: number;
  /** Points he has scored by hand and seconds he has played by hand earlier in this game (a defense remembers). */
  hot?: [pts: number, sec: number, fga?: number];
  /** Rebounds he already has by hand earlier in this game (bigman.ts `glutted`). */
  boards?: number;
  /** A player from the open builder, arcade: the defense looks at how he scores against what is usual for his rating (keyed.ts), not at his points alone. */
  usual?: { pts: number; shot: number; grip: number };
  /** He only leaves and enters while the ball is dead, and timeouts can be called (stops.ts). */
  stops?: boolean;
  /** Points a minute he has to score by hand before a defense keys on him (0.75, a star's, when left out), and the make chance each look then costs him. */
  par?: number;
  key?: number;
  /** Fouls that put a man out, both sides: 5 in school games. Left out, 6. */
  foulOut?: number;
  /** The level of the game: how hard his own shots are (sim.ts RISE). Left out, the pros. */
  level?: "hs" | "college" | "pro" | undefined;
  /**
   * The harder-defense trial (155): how hard the other team works him, 0…1, and whether he is a big man, who is fronted and crowded
   * inside. It changes where defenders stand and what a careless pass or dribble costs; no shot window or contest. Left out: as ever.
   */
  tough?: number;
  post?: boolean;
  /** The harder trial, a guard against a strong team: their best defender is on him (stopper.ts). */
  stopper?: boolean;
  /** His takeover waits for his tap (sim.takeOver) and lasts for trips, not seconds. How full it was (0…100) and what was left of it when he last sat. */
  tap?: { heat: number; left: number } | undefined;
}

// ---------------------------------------------------------------- badges

/**
 * What each badge changes in the game, by rarity (Bronze, Silver, Gold, Elite, Legend): ONE number each. The
 * comment says what the number is; sim.ts and ai.ts read it at the one place it applies (search for the id).
 * Names, requirements and how each is earned are in src/lib/career/nba/engine/badges.ts.
 */
export const FX = {
  // Shooting
  /** Share of the contest penalty a jump shot gets back. */
  deadeye: [0.12, 0.2, 0.28, 0.36, 0.45],
  /** Make chance added to a set jump shot straight off a pass. */
  catch: [0.01, 0.016, 0.022, 0.028, 0.035],
  /** Make chance added to a corner three. */
  corner: [0.012, 0.02, 0.027, 0.034, 0.042],
  /** Share of the deep-three drop-off he gets back. */
  limitless: [0.25, 0.4, 0.55, 0.7, 0.85],
  /** Share of the shooting-on-the-move penalty he gets back. */
  pullup: [0.3, 0.45, 0.6, 0.75, 0.9],
  /** Make chance added to any shot in the last two minutes of a game within five. */
  clutch: [0.012, 0.02, 0.028, 0.036, 0.045],
  /** Steps added to each side of his perfect release window. */
  window: [0.25, 0.45, 0.65, 0.85, 1.1],
  /** Make chance added to a free throw. */
  ftace: [0.015, 0.025, 0.035, 0.045, 0.06],
  /** Make chance added to a mid-range jump shot. */
  middy: [0.01, 0.016, 0.022, 0.028, 0.035],
  // Finishing
  /** Share of the contest penalty a lay-up gets back. */
  acrobat: [0.1, 0.17, 0.24, 0.31, 0.4],
  /** Make chance added to a dunk with a defender in the way. */
  posterizer: [0.015, 0.025, 0.035, 0.045, 0.06],
  /** Chance a missed shot at the rim he was fouled on goes in anyway. */
  contact: [0.03, 0.05, 0.07, 0.09, 0.12],
  /** Make chance added to an alley-oop. */
  lobfin: [0.02, 0.03, 0.04, 0.05, 0.065],
  /** Make chance added to a shot at the rim right after his own offensive rebound. */
  putback: [0.02, 0.035, 0.05, 0.065, 0.08],
  /** Make chance added to a shot on the move from 5 to 11 feet. */
  floater: [0.012, 0.02, 0.028, 0.036, 0.045],
  /** Make chance added to a shot from the post with a man on him. */
  hook: [0.012, 0.02, 0.028, 0.036, 0.045],
  /** How much more often he is fouled on a shot (0.26 = 26% more). */
  foulmagnet: [0.1, 0.18, 0.26, 0.34, 0.45],
  /** Make chance added at the rim on the break. */
  fastbreak: [0.015, 0.025, 0.035, 0.045, 0.06],
  // Playmaking
  /** Make chance added to a teammate's shot off his pass. */
  dimer: [0.008, 0.013, 0.018, 0.024, 0.03],
  /** Steps added to how long a dribble move freezes his defender. */
  ankle: [1.5, 2.5, 3.5, 4.5, 6],
  /** Share of strip chances taken away. */
  tight: [0.1, 0.18, 0.26, 0.34, 0.45],
  /** Share of his passes' pick-off chance taken away. */
  needle: [0.1, 0.18, 0.26, 0.34, 0.45],
  /** How much longer the quick first step out of a move lasts (0.24 = 24%). */
  quick: [0.1, 0.17, 0.24, 0.31, 0.4],
  /** Make chance added to every teammate's shot while he is on the floor. */
  floor: [0.004, 0.006, 0.008, 0.01, 0.013],
  /** Share of a lob's pick-off chance taken away. */
  lobpass: [0.2, 0.35, 0.5, 0.65, 0.8],
  // Defense
  /** How much quicker his feet are guarding the ball (0.024 = 2.4%). */
  clamps: [0.01, 0.017, 0.024, 0.031, 0.04],
  /** Feet closer his contest counts as. */
  challenger: [0.15, 0.25, 0.35, 0.45, 0.6],
  /** Feet added to his reach into a passing lane. */
  interceptor: [0.15, 0.25, 0.35, 0.45, 0.6],
  /** Chance added to his reach for the ball. */
  pickpocket: [0.01, 0.018, 0.026, 0.034, 0.045],
  /** How much more often he blocks a shot at the rim (0.26 = 26% more). */
  rimprot: [0.1, 0.18, 0.26, 0.34, 0.45],
  /** How much more often he blocks a shot when he arrives running (0.35 = 35% more). */
  chase: [0.15, 0.25, 0.35, 0.5, 0.7],
  /** Make chance taken off a post shot he is guarding. */
  postlock: [0.012, 0.02, 0.028, 0.036, 0.045],
  /** Share of a dribble move's freeze he shakes off. */
  braces: [0.1, 0.18, 0.26, 0.34, 0.45],
  // Rebounding
  /** Added to his pull on every rebound (a rating point is worth 0.45). */
  rebchaser: [2, 3.5, 5, 6.5, 8.5],
  /** Added to his pull on a defensive rebound. */
  boxout: [2.5, 4, 5.5, 7, 9],
  /** Added to his pull on an offensive rebound. */
  worm: [3, 5, 7, 9, 12],
  // Physical
  /** Share of his tiring taken away. */
  motor: [0.06, 0.1, 0.14, 0.18, 0.24],
  /** Steps a defender is stopped for when he runs into his screen. */
  brick: [3, 4.5, 6, 7.5, 10],
  /** Strength points added when bodies meet. */
  immovable: [4, 7, 10, 13, 17],
  /** How much faster he runs without the ball (0.018 = 1.8%). */
  sprinter: [0.008, 0.013, 0.018, 0.023, 0.03],
  /** How much higher he jumps (0.07 = 7%). */
  hops: [0.03, 0.05, 0.07, 0.09, 0.12],
  // Signature abilities (only while lit)
  /** Make chance added to his jump shots. */
  "sig.zone": [0.07, 0.085, 0.1, 0.115, 0.13],
  /** Make chance added at the rim, and (times DOWNHILL_SPEED) speed with the ball. */
  "sig.downhill": [0.07, 0.085, 0.1, 0.115, 0.13],
  /** Make chance taken off the shots of the man he guards. */
  "sig.lockin": [0.07, 0.085, 0.1, 0.115, 0.13],
  /** Make chance added to teammates' shots off his passes. */
  "sig.maestro": [0.07, 0.085, 0.1, 0.115, 0.13],
  /** Added to his pull on every rebound. */
  "sig.glass": [14, 18, 22, 27, 33],
} as const satisfies Record<string, readonly [number, number, number, number, number]>;
export const DOWNHILL_SPEED = 0.6;
export type BadgeId = keyof typeof FX;
/** Badge numbers that are a share of something: however many abilities stack on one, it never gets all of it. */
export const SHARES: ReadonlySet<string> = new Set(["deadeye", "limitless", "pullup", "acrobat", "tight", "needle", "lobpass", "braces", "motor"]);
export const SIGS: BadgeId[] = ["sig.zone", "sig.downhill", "sig.lockin", "sig.maestro", "sig.glass"];

/** Arcade career: seconds to shoot, and after an offensive rebound or a foul, as each level really has it. */
export const TO_SHOOT: Record<"hs" | "college" | "pro", readonly [full: number, again: number]> = { hs: [35, 20], college: [30, 20], pro: [24, 14] };

/** How long a signature ability stays lit, in steps (25 seconds), and what charges it (points toward 100). */
export const SIG_STEPS = 25 * 60;
/** With the tap: three trips each way, counted as times the ball changes hands. */
export const SIG_TRIPS = 6;
/** With the tap: how much faster good plays fill it, so that it comes round two or three times a game. */
export const SIG_FAST = 0.95;
/** With the tap: one that is full and never used comes on by itself with this much of the game left (steps). */
export const SIG_LATE = 120 * 60;
export const SIG_CHARGE = { make: 13, rim: 13, three: 17, dunk: 18, assist: 16, steal: 18, block: 18, stop: 9, reb: 7, oreb: 11, beat: 6, turnover: -12, forced: -8 } as const;
/** Which plays are an ability's own kind, and what they and all the others are worth to it. */
export const CHARGE_OWN: Record<string, readonly (keyof typeof SIG_CHARGE)[]> = { fin: ["rim", "dunk"], sht: ["make", "three"], ply: ["assist", "beat"], def: ["steal", "block", "stop"], reb: ["reb", "oreb"] };
export const CHARGE_BY = { own: 1.4, other: 0.8 } as const;

/** Real players' badges are worked out from their ratings by Career (engine/badges.ts) and looked up here. */
let auto: ((pl: PPlayer) => Record<string, number>) | null = null;
const autoCache = new WeakMap<PPlayer, Record<string, number>>();
export function setAutoBadges(fn: ((pl: PPlayer) => Record<string, number>) | null) {
  auto = fn;
}
const NONE: Record<string, number> = {};
/** The badges a player has on in a career game. */
export function badgesFor(pl: PPlayer): Record<string, number> {
  if (pl.cx) return pl.cx.b ?? NONE;
  if (!auto) return NONE;
  let b = autoCache.get(pl);
  if (!b) autoCache.set(pl, (b = auto(pl)));
  return b;
}
/** What a badge is worth to this player (0 = he doesn't have it on), his always-on abilities included. */
export function fxOf(pl: PPlayer, id: BadgeId): number {
  const t = badgesFor(pl)[id];
  return (t ? FX[id][Math.min(5, t) - 1]! : 0) + (pl.cx?.two?.add[id] ?? 0);
}

// ---------------------------------------------------------------- chosen moves

/**
 * The animation sets a Career player picks (PPlayer.cx.an: slot → set id). Most change how a move LOOKS
 * (components/rebuild/nba/gameday/player3d.ts reads the same ids). The ones that also change the game are here, each
 * one number or rule, read at one place in sim.ts. Requirements and names: src/lib/career/nba/engine/anims.ts.
 */
export const anOf = (pl: PPlayer, slot: string): string | undefined => pl.cx?.an?.[slot];

/** Jump shot release: steps from pressing SHOOT to the top of the jump, steps before his feet leave, and steps added to the perfect window. */
export const RELEASE: Record<string, readonly [number, number, number]> = {
  set: [42, 14, 0.4],
  standard: [38, 12, 0],
  quick: [34, 10, 0],
  lightning: [31, 9, 0],
};
/** Dunks: steps to the top (a flashier dunk hangs longer, which gives a shot blocker longer too). */
export const DUNK_STEPS: Record<string, number> = { one: 22, two: 22, tomahawk: 23, windmill: 25 };
/** Dribble move sets: steps taken off each move, and off the wait before the next one. */
export const HANDLES: Record<string, readonly [number, number]> = { basic: [0, 0], shifty: [2, 4], elite: [3, 8] };
/** Lay-ups: how much more open a Euro step leaves him at the release, and what a reverse or a floater does to a shot blocker's chance. */
export const EURO_OPEN = 0.12;
export const REVERSE_BLOCK = 0.7;
export const FLOATER_BLOCK = 0.6;
/** Post moves: how much more open a fadeaway is at the release and how fast he drifts back (feet a second); what a hook does to a shot blocker's chance. */
export const FADE_OPEN = 0.15;
export const FADE_DRIFT = 5;
export const HOOK_BLOCK = 0.6;
