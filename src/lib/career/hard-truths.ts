/**
 * Career: two things the story did not know (Dec 31). A winning or losing streak is said out loud, truthfully, at most
 * twice a season; and nobody is kept ten years who neither starts nor helps: a warning first, then he is not brought
 * back, then a way back. Careers made since, new look only. Pure.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { arcadeOn } from "@/lib/rebuild/arcade";

export const STREAKS = { on: true };
export const ROSTER = { on: true };
/** Whether a career being made now carries the rules. */
export const newHard = () => (STREAKS.on || ROSTER.on) && arcadeOn();
export const streaksOn = (w: { hard?: true }) => !!w.hard && STREAKS.on && arcadeOn();
export const rosterOn = (w: { hard?: true }) => !!w.hard && ROSTER.on && arcadeOn();

// ------------------------------------------------------------------ streaks

export interface StreakSaid {
  /** The season, how many times this season, and where the last one said of began. */
  s: number;
  said: number;
  from: number;
}
export const STREAK_AT = 4;
const PER_SEASON = 2;

/** The run he is on this season: how long, won or lost, and which game on file it began with. */
export function streakOf(facts: readonly { k: string; s: number }[]): { n: number; won: boolean; from: number; s: number } | null {
  let n = 0, won = false, from = 0, s = 0;
  for (let i = facts.length - 1; i >= 0; i--) {
    const f = facts[i]!;
    if (f.k === "game.tie") break;
    if (f.k !== "game.win" && f.k !== "game.loss") continue;
    if (!n) (won = f.k === "game.win"), (s = f.s);
    else if (f.s !== s || (f.k === "game.win") !== won) break;
    n++;
    from = i;
  }
  return n ? { n, won, from, s } : null;
}

const WORDS = ["", "", "", "", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
const LOST: ((n: string, p: string) => string)[] = [
  (n) => `Your coach: "That's ${n.toLowerCase()} in a row, and I'm not going to act like it isn't. We fix one thing this week. Just one."`,
  (n) => `A teammate, by the lockers: "${n} straight. Look, I'm sick of it too. You coming in early tomorrow? I could use somebody."`,
  (n, p) => `${p}, on the phone: "I know, ${n.toLowerCase()} in a row. You don't have to talk about it. Did you eat something real?"`,
];
const WON: ((n: string, p: string) => string)[] = [
  (n) => `Your coach: "${n} in a row. Enjoy it tonight, okay? Then forget it, because the next bunch won't care."`,
  (n) => `A teammate, by the lockers: "${n} straight! Don't say anything about it. I mean it, don't touch it."`,
  (n, p) => `${p}, on the phone: "${n} in a row! I'm not even nervous anymore. Okay, I'm a little nervous."`,
];

/** What is said about the run he is on, if this is the time to say it; and what to remember. */
export function streakWord(facts: readonly { k: string; s: number }[], was: StreakSaid | undefined, parent: "Mom" | "Dad"): { line: string; said: StreakSaid } | null {
  const r = streakOf(facts);
  if (!r || r.n < STREAK_AT) return null;
  const now = was && was.s === r.s ? was : { s: r.s, said: 0, from: -1 };
  if (now.said >= PER_SEASON || now.from === r.from) return null;
  const lines = r.won ? WON : LOST;
  return { line: lines[(r.s + now.said) % lines.length]!(WORDS[r.n] ?? String(r.n), parent), said: { s: r.s, said: now.said + 1, from: r.from } };
}

// ------------------------------------------------------------------ keeping his place

export interface Standing {
  /** Seasons in a row he neither started nor helped. */
  quiet?: number;
  /** He has been told they're looking at other men. */
  looked?: true;
  /** Times he has been let go. */
  outs?: number;
  /** Let go, and not signed since. */
  gone?: true;
}

export type Verdict = "safe" | "warn" | "out";

/** Most clubs keep finding a use for him. About three careers in ten are ones where it can come to being let go. */
export const mayLose = (seed: number) => makeRng(mixSeed(seed, "release")).next() < 0.3;

/** A season is in the books. `quiet`: he neither started nor helped. `tied`: a big deal he has only just signed. */
export function judge(st: Standing, quiet: boolean, proSeasons: number, tied: boolean): { st: Standing; verdict: Verdict } {
  if (!quiet) {
    const { quiet: _q, looked: _l, ...rest } = st;
    return { st: rest, verdict: "safe" };
  }
  const n = (st.quiet ?? 0) + 1;
  // (Once in a career is enough of it.)
  if (st.outs) return { st: { ...st, quiet: n }, verdict: "safe" };
  if (st.looked && n >= 3 && proSeasons >= 4 && !tied) {
    const { looked: _l, ...rest } = st;
    return { st: { ...rest, quiet: 0, outs: (st.outs ?? 0) + 1, gone: true }, verdict: "out" };
  }
  if (!st.looked && n >= 2 && proSeasons >= 3) return { st: { ...st, quiet: n, looked: true }, verdict: "warn" };
  return { st: { ...st, quiet: n }, verdict: "safe" };
}

/** Whether anybody gives him a way back. The first time somebody always does; after that it is not sure. `u` is a seeded 0 to 1. */
export function wayBack(outs: number, age: number, ovr: number, u: number): boolean {
  // (Once for sure, and a second time too while he is young.)
  if (outs <= 1 || (outs === 2 && age < 30)) return true;
  return u < Math.min(0.85, Math.max(0.1, 0.55 + (ovr - 72) / 14 - (outs - 2) * 0.15 - (age >= 30 ? 0.15 : 0)));
}

export const WARNING = "They're looking at other men at your spot. One more quiet season and they may not keep you.";
