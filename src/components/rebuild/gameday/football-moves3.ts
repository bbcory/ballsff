/**
 * Which of the catalogue's stances a man lines up in, and how a runner runs (packs nfl-stances and nfl-runs). Arcade only. As
 * football-moves.ts: it goes by who he is, the spot of the ball and a pick that changes from play to play, all things both phones
 * in an online game know. Null = the ones football-moves.ts has. Nothing here says what kind of play is coming.
 */
import { arcadeFootball } from "../athlete/football-set";
import { ready } from "../athlete/packs";
import type { Pos } from "@/lib/rebuild/types";
import { choose, type Choice, type Man } from "./football-moves";

const five = (when: number, by: number) => {
  let h = Math.imul(when ^ 0x5bd1e995, 0x9e3779b1) ^ by;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 8;
};
/** Five men, five ways, dealt out again on every spot of the ball. (The center has his own.) */
const LINE = ["stOl3", "stOlRock", "stOl2b", "stOlSit", "stOl3b", "stOlLoose", "stOl2", "stOlPoint"] as const;
const FRONT = ["stDl3", "stDlTilt", "stDl4", "stDlTwitch", "stDl3b", "stDlCoil"] as const;

/** How he lines up, as football-moves.ts's `stance`: `wide` = yards from the ball, `deep` = yards off the line, `goal` = yards to the goal line. */
export function stance3(role: string, side: "o" | "d", m: Man, when: number, at: { wide: number; deep: number; under: boolean; left: boolean; goal: number; /** His own position, which a formation or a front can put in another man's job. */ pos?: Pos }): { id: string; flip: boolean } | null {
  if (!arcadeFootball() || role === "K") return null;
  const flip = at.left;
  const put = (id: string, turned = flip) => ({ id: ready(id, "nfl"), flip: turned });
  const pick = (of: readonly Choice[]) => choose(of, m.seed, when);
  const nth = Number(/\d/.exec(role)?.[0] ?? 0);
  if (side === "o") {
    if (role === "QB") return at.under ? null : put(pick([["stQbGun", 1], ["stQbCall", 0.7]]), false);
    if (role.startsWith("OL")) return nth === 2 ? null : put(LINE[((nth > 2 ? nth - 1 : nth) + five(when, 41)) % LINE.length]!);
    // A fullback stands behind the quarterback's side of the line, in a receiver's job: down with a hand on the grass, like nobody else back there.
    if (role !== "RB" && at.deep > 1.5 && at.wide < 3) return put(pick([["stTe", 1], ["stOl3", 0.5]]));
    if ((role === "TE" || at.pos === "TE") && at.wide < 7) return put(pick([["stTe", 1], ["stOl3", 0.8]]));
    if (role === "RB" && at.deep > 1.5) return put(pick([["stRb1", 1], ["stRb2", 0.9], ["stRbTall", 0.9], ["stRbLean", 0.8]]), false);
    // (Receivers by the number on their spot, so the two on one side aren't alike.)
    const wr = ["stWr1", "stWrHip", "stWrHands", "stWr2", "stWrLow", "stWr3"] as const;
    return put(wr[(nth * 2 + five(when, 7)) % wr.length]!);
  }
  if (role.startsWith("DL")) {
    if (at.goal < 3.5) return put(nth % 2 ? "stDlGoal" : "stDl4");
    if (at.wide > 3.2 && m.wt < 285) return put(pick([["stEdge", 1], ["stDlUp", 0.9], ["stDl3b", 0.4]]));
    return put(FRONT[(nth + five(when, 43)) % FRONT.length]!);
  }
  // An edge man out of the line's four jobs (3-4) stands up on the end of the line.
  if (at.pos === "EDGE") return put(pick([["stEdge", 1], ["stDlUp", 0.7]]));
  // (A third linebacker has the third corner's job, but he lines up as a linebacker.)
  if (role.startsWith("LB") || at.pos === "LB") {
    if (at.deep < 1.8) return put(pick([["stEdge", 1], ["stLbBlitz", 1]]));
    const lb = ["stLb1", "stLbHips", "stLb3", "stLbWide", "stLb2", "stLbPoint"] as const;
    return put(lb[(nth * 2 + five(when, 17)) % lb.length]!);
  }
  if (at.deep < 3.4) return put(pick([["stDb1", 1], ["stDbPress", 1]]), false);
  return put(pick(at.deep > 9 ? [["stSafety", 1], ["stDbKnees", 0.8], ["stDbCreep", 1]] : [["stDb2", 1], ["stDbBail", 1], ["stDbCreep", 0.6]]));
}

export interface RunNow {
  /** The nearest man who could tackle him, yards. */
  near: number;
  /** Yards past the line of scrimmage, and yards to the goal line and to the nearer sideline. */
  past: number;
  goal: number;
  line: number;
  /** A big man. */
  heavy: boolean;
  /** How long he has been running with it (seconds). */
  long: number;
}
export type RunKind = "crowd" | "patient" | "open" | "away" | "home" | "line" | "tired";
/** What kind of running it is just now. `was` = what it has been: it takes a little more to change his mind than to keep it. */
export function runKind(n: RunNow, was?: RunKind): RunKind {
  const more = (k: RunKind, a: number, b: number) => (was === k ? b : a);
  if (n.past > 8 && n.near > more("home", 9, 7) && n.goal < more("home", 14, 18)) return "home";
  if (n.past > 5 && n.near > more("away", 6, 4)) return "away";
  if (n.long > more("tired", 6.5, 6)) return "tired";
  if (n.line < more("line", 1.1, 1.6) && n.near < 6 && n.past > -1) return "line";
  if (n.past < more("patient", -1.5, -0.8)) return "patient";
  return n.near < more("crowd", 1.9, 2.6) ? "crowd" : "open";
}
/** His own ways of running: for each stride of the core, the one shown instead. The same all the way through one kind of running. */
export function runOf(kind: RunKind, m: Man, heavy: boolean, when: number): Readonly<Record<string, string>> {
  const quick = Math.max(0, Math.min(1, (m.agi - 66) / 26));
  const strong = Math.max(0, Math.min(1, (m.pow - 62) / 28));
  const r: Record<string, Choice[]> = {
    goJog: kind === "patient" ? [["jgPatient", 1.4], ["goJog", 0.4]] : kind === "line" ? [["jgTiptoe", 1]] : kind === "tired" ? [["jgTired", 1]] : kind === "home" ? [["jgStrut", 1]] : [["goJog", 1]],
    goRun: kind === "crowd" ? [["rnVault", 0.3 + 0.9 * (m.sk?.of["hands"] ?? 0.5)], ["rnLow", 0.7 + strong], ["rnCover", 0.9], ["rnChop", 0.6]] : kind === "patient" ? [["rnChop", 1], ["rnSway", 0.6]] : kind === "away" || kind === "home" ? [["rnLook", 0.8], ["rnGlide", 1]] : [["goRun", 0.6], ["rnHigh", 0.6 + quick * 0.6], ["rnBounce", 0.4 + quick * 0.8], ["rnSway", 0.5 + quick * 0.5], ["rnGlide", 0.7]],
    goSprint: kind === "home" ? [["rnHighStep", 0.3 + quick * 0.7], ["spCoast", 1.2], ["spBack", 0.6]] : kind === "away" ? [["spHigh", 1], ["spLook", 0.7], ["spBack", 0.5], ["goSprint", 0.6]] : [["goSprint", 0.8], ["spLean", 1], ["spHigh", 0.5 + quick * 0.5]],
    goPound: kind === "crowd" ? [["pdLow", 1], ["pdTwo", 0.9]] : kind === "tired" || kind === "home" ? [["pdTired", 1]] : [["pdRumble", 1], ["pdHigh", 0.8], ["goPound", 0.6]],
  };
  const out: Record<string, string> = {};
  for (const [k, of] of Object.entries(r)) if (heavy === (k === "goPound") || k === "goJog") out[k] = ready(choose(of, m.seed, when), "nfl");
  return out;
}

/** The kick (pack nfl-kicks). `yards` = how far a field goal is, null for a punt. Every one leaves his foot at the same moment. (Only asked with the arcade look on.) */
export function kickOf(yards: number | null, m: Man, when: number): string {
  if (yards === null) return ready(choose([["kkPuntHang", 1], ["kkPunt", 0.5]], m.seed, when), "nfl");
  return ready(yards > 44 ? "kkLong" : yards < 30 ? "kkChip" : choose([["kkGoal", 0.7], ["kkGoal2", 0.5], ["kkLong", 0.6]], m.seed, when), "nfl");
}
/** How the kicker and his holder wait for it. */
export const kickWait = (id: string, m: Man, when: number) => (arcadeFootball() && (id === "kkReady" || id === "kkHold") ? ready(choose(id === "kkReady" ? [["kkReady", 0.4], ["kkAim", 1]] : [["kkHold", 0.5], ["kkSpot", 1]], m.seed, when), "nfl") : id);
/** Which of the seven up front go up for a field goal: two of the middle three, and never the same two all day. */
export const blockers = (when: number): number[] => (arcadeFootball() ? [2, 3, 4].filter((i) => i !== 2 + (five(when, 29) % 3)) : []);
