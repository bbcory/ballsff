/**
 * Career · Football world — Part 7: ten practice drills and the combine, as short mini-games.
 *
 * Each drill is a handful of reps of one simple mechanic, themed to a real football drill:
 *   timing  — a marker sweeps across a bar; stop it inside the window (catch point, release, hitting the hole).
 *   react   — a cue shows; answer it the right way, fast (cuts, mirror steps, get-off at the snap).
 *   read    — a picture before the snap; pick the right call (coverage shells, run or pass keys).
 *   rhythm  — tap as many times as you can before time runs out (the sled, the bench).
 * His ratings set how forgiving each rep is (a wider window, more time), so the build matters and practice still
 * takes skill. The screen draws it (components/career/nfl/world/drill.tsx); everything here is pure and seeded.
 *
 * A drill's score (0…100) comes back to the world through `act(todo, { score })`: training points and the
 * position coach's trust. A combine event's score moves that event's number around what his ratings give.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerPlayer } from "../../contract";
import { COMBINE_NAME, type CombineKey } from "./draft";
import { clamp, rngFor } from "./util";

export type Mechanic = "timing" | "react" | "read" | "rhythm";

/** Weekly practice drills are on (college and pro: one a week, before the choice off the field). */
export const DRILLS_ON = true;

export interface DrillDef {
  id: string;
  name: string;
  /** What to do, one line for the screen. */
  how: string;
  mech: Mechanic;
  positions: string[];
  /** The ratings that make it easier. */
  keys: string[];
  reps: number;
}

export const DRILLS: DrillDef[] = [
  { id: "qb-read", name: "Read the safeties", how: "Before each snap, pick the coverage: one deep safety or two.", mech: "read", positions: ["QB"], keys: ["awr"], reps: 5 },
  { id: "qb-release", name: "Quick release", how: "Let it go when the marker is in the window.", mech: "timing", positions: ["QB"], keys: ["ths", "thp"], reps: 5 },
  { id: "rb-hole", name: "Hit the hole", how: "Hit it when the lane opens: stop the marker in the window.", mech: "timing", positions: ["RB"], keys: ["vis", "acc"], reps: 5 },
  { id: "cuts", name: "Cone cuts", how: "Cut the way the cone points. Fast.", mech: "react", positions: ["RB", "WR"], keys: ["agi", "elu"], reps: 6 },
  { id: "hands", name: "Catch point", how: "Hands up when the marker hits the window.", mech: "timing", positions: ["WR", "TE", "RB"], keys: ["cth", "cit"], reps: 5 },
  { id: "routes", name: "Route tree", how: "The coach calls the route; break the right way.", mech: "react", positions: ["WR", "TE"], keys: ["rte", "rel"], reps: 6 },
  { id: "sled", name: "Drive the sled", how: "Tap as fast as you can until the whistle.", mech: "rhythm", positions: ["TE", "RB", "EDGE", "LB"], keys: ["str", "rbk", "pbk"], reps: 1 },
  { id: "getoff", name: "Get-off", how: "Go the moment the ball moves. Not before.", mech: "react", positions: ["EDGE", "LB"], keys: ["acc", "prf"], reps: 6 },
  { id: "keys", name: "Read your keys", how: "Run or pass? Read the line and call it.", mech: "read", positions: ["LB", "S", "EDGE", "CB"], keys: ["awr", "zon"], reps: 5 },
  { id: "mirror", name: "Mirror drill", how: "Match the man across from you, left or right.", mech: "react", positions: ["CB", "S"], keys: ["man", "agi"], reps: 6 },
];

export const drillById = (id: string) => DRILLS.find((d) => d.id === id);

/** The drills open to a position (two or three each). */
export const drillsFor = (pos: string): DrillDef[] => (WEEKS.on && arcadeOn() && WEEK_GAMES[pos] ? WEEK_GAMES[pos]!.map((id) => drillById(id)!) : DRILLS.filter((d) => d.positions.includes(pos)));

/**
 * Drills that feel alike made one (281), new look: "Cone cuts" is the mirror drill under another name, so it goes and the
 * backs take the mirror. The order keeps the same kind of game from coming two weeks running. Cone cuts still opens and plays.
 */
export const WEEKS = { on: true };
export const WEEK_GAMES: Record<string, string[]> = {
  QB: ["qb-read", "qb-release"], RB: ["rb-hole", "mirror", "hands", "sled"], WR: ["hands", "routes"], TE: ["hands", "routes", "sled"],
  EDGE: ["sled", "getoff", "keys"], LB: ["sled", "getoff", "keys"], CB: ["keys", "mirror"], S: ["keys", "mirror"],
};

/** How much his ratings help: 0 (raw) … 1 (elite) from the drill's key ratings. */
export function ease(p: Pick<CareerPlayer, "now">, keys: string[]): number {
  const v = keys.map((k) => p.now[k] ?? 55);
  const avg = v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
  return clamp((avg - 45) / 50, 0, 1);
}

// ---------------------------------------------------------------- the reps

/** A timing rep: the window's center and half-width on a 0…1 bar, and how long one sweep takes (ms). */
export interface TimingRep {
  kind: "timing";
  at: number;
  half: number;
  sweep: number;
}
/** A reaction rep: the cue to show (one of `choices`) and how long he has (ms). A "wait" rep is a false start check. */
export interface ReactRep {
  kind: "react";
  cue: string;
  choices: string[];
  limit: number;
  /** For get-off: the beat before the ball moves (ms); answering earlier is a false start. */
  hold?: number;
}
/** A read rep: what he sees, the calls he can make, which is right. */
export interface ReadRep {
  kind: "read";
  shows: string;
  choices: string[];
  right: string;
}
export interface RhythmRep {
  kind: "rhythm";
  /** Taps that make a perfect rep, and the time (ms). */
  par: number;
  ms: number;
}
export type Rep = TimingRep | ReactRep | ReadRep | RhythmRep;

const READS: Record<string, { shows: string; right: string }[]> = {
  "qb-read": [
    { shows: "One safety in the middle of the field, 14 yards deep. Corners pressed.", right: "One deep" },
    { shows: "Both safeties at 12 yards, splitting the hashes.", right: "Two deep" },
    { shows: "One safety rolls down to the box at the snap count, the other drifts to the middle.", right: "One deep" },
    { shows: "Safeties level at 10 yards, corners bailing at the snap.", right: "Two deep" },
    { shows: "A single safety on the far hash, a linebacker walked out over the slot.", right: "One deep" },
    { shows: "Two safeties wide, shoulders turned to the sidelines.", right: "Two deep" },
  ],
  keys: [
    { shows: "The guard pulls to his left, the back takes a jab step the same way.", right: "Run" },
    { shows: "The linemen pop up and step back. The tight end releases free.", right: "Pass" },
    { shows: "The tackle fires out low and the back follows him.", right: "Run" },
    { shows: "The quarterback turns his back, the back fakes the handoff, the guard stays home.", right: "Pass" },
    { shows: "Down blocks on both sides and a pulling center.", right: "Run" },
    { shows: "The line slides as one, the back checks for a blitz.", right: "Pass" },
  ],
};

const REACT: Record<string, string[]> = { cuts: ["Left", "Right"], routes: ["In", "Out", "Post"], mirror: ["Left", "Right"], getoff: ["Go"] };

/** The reps of one drill, seeded by the drill's todo id and shaped by his ratings. */
export function repsFor(d: DrillDef, p: Pick<CareerPlayer, "now">, seed: number, todo: string): Rep[] {
  const rng = rngFor(seed, "drill", todo);
  const e = ease(p, d.keys);
  const out: Rep[] = [];
  for (let i = 0; i < d.reps; i++) {
    if (d.mech === "timing") out.push({ kind: "timing", at: 0.35 + rng.next() * 0.45, half: 0.045 + e * 0.07, sweep: Math.round(1500 - e * 450 + rng.next() * 200) });
    else if (d.mech === "react") {
      const choices = REACT[d.id] ?? ["Left", "Right"];
      const hold = d.id === "getoff" ? 600 + rng.int(1400) : undefined;
      out.push({ kind: "react", cue: choices[rng.int(choices.length)] as string, choices, limit: Math.round(850 + e * 550), ...(hold != null ? { hold } : {}) });
    } else if (d.mech === "read") {
      const pool = READS[d.id] ?? READS["keys"] ?? [];
      const r = pool[(rng.int(pool.length) + i) % pool.length] as { shows: string; right: string };
      out.push({ kind: "read", shows: r.shows, choices: d.id === "qb-read" ? ["One deep", "Two deep"] : ["Run", "Pass"], right: r.right });
    } else out.push({ kind: "rhythm", par: Math.round(34 - e * 10), ms: 5000 });
  }
  return out;
}

/** One rep's score, 0…1, from what he did. */
export function scoreRep(rep: Rep, input: { at?: number; pick?: string; ms?: number; taps?: number; early?: boolean }): number {
  switch (rep.kind) {
    case "timing": {
      if (input.at == null) return 0;
      const off = Math.abs(input.at - rep.at);
      if (off <= rep.half) return 1 - (off / rep.half) * 0.25;
      return clamp(0.75 - (off - rep.half) * 6, 0, 0.6);
    }
    case "react": {
      if (input.early) return 0;
      if (input.pick !== rep.cue || input.ms == null) return 0;
      if (input.ms > rep.limit) return 0.2;
      return clamp(1 - (input.ms / rep.limit) * 0.5, 0.5, 1);
    }
    case "read":
      return input.pick === rep.right ? 1 : 0;
    case "rhythm":
      return clamp((input.taps ?? 0) / rep.par, 0, 1);
  }
}

/** The drill's score, 0…100, from its reps. */
export const drillScore = (reps: number[]) => Math.round(clamp((reps.reduce((a, b) => a + b, 0) / Math.max(1, reps.length)) * 100, 0, 100));

/** What a drill is worth: training points and position-coach trust. */
export function drillReward(score: number): { points: number; trust: number } {
  // Training points come about one a week from the choice off the field; a drill earns the position coach's trust, and a
  // great one a point on top (the engine's career check assumes about one a week in season and six an offseason).
  return { points: score >= 90 ? 1 : 0, trust: Math.round((score - 55) / 9) };
}

// ---------------------------------------------------------------- the combine you play

export interface CombineEvent {
  k: CombineKey;
  name: string;
  how: string;
  mech: Mechanic;
  keys: string[];
}

export const COMBINE_EVENTS: CombineEvent[] = [
  { k: "forty", name: COMBINE_NAME.forty, how: "Go on the gun, then tap as fast as you can to the line.", mech: "rhythm", keys: ["spd", "acc"] },
  { k: "bench", name: COMBINE_NAME.bench, how: "Tap to press the bar until you can't.", mech: "rhythm", keys: ["str"] },
  { k: "vert", name: COMBINE_NAME.vert, how: "Jump when the marker reaches the top window.", mech: "timing", keys: ["acc", "agi"] },
  { k: "broad", name: COMBINE_NAME.broad, how: "Explode out when the marker hits the window.", mech: "timing", keys: ["acc", "spd"] },
  { k: "cone", name: COMBINE_NAME.cone, how: "Turn the way each cone tells you.", mech: "react", keys: ["agi"] },
  { k: "shuttle", name: COMBINE_NAME.shuttle, how: "Touch the line and change direction on each call.", mech: "react", keys: ["agi", "acc"] },
];

export const combineEvent = (k: string) => COMBINE_EVENTS.find((e) => e.k === k);

/** The reps of a combine event: the same mechanics as a drill (one rhythm rep, three timing reps, six cues). */
export function combineReps(e: CombineEvent, p: Pick<CareerPlayer, "now">, seed: number): Rep[] {
  const d: DrillDef = { id: e.k === "cone" || e.k === "shuttle" ? "cuts" : e.k, name: e.name, how: e.how, mech: e.mech, positions: [], keys: e.keys, reps: e.mech === "rhythm" ? 1 : e.mech === "timing" ? 3 : 6 };
  return repsFor(d, p, seed, `combine:${e.k}`);
}

/**
 * How a played event moves the number his ratings give: a perfect run is about half a standard deviation better,
 * a bad one about as much worse (a slip at the start of the 40 happens to real players too).
 */
export function combineShift(score: number): number {
  return clamp((score - 60) / 80, -0.6, 0.5);
}
