/**
 * Career — what a practice brought (arcade look). A practice that was played is never worth less than one that was skipped, and he is shown
 * what it did: how far he is to his next training point, and what his coach thinks now. Pure; the core asks here when the screens say `show`.
 */
import type { Person } from "./contract";

export const isPractice = (todo: string) => /^(drill:|[cp]:drill:)/.test(todo);
/** What a skipped one counts as. */
export const SKIPPED = 60;

/** A way to the next training point: from here to there, 0…1. `earned` = whole ones that came in on the way. */
export interface Toward {
  from: number;
  to: number;
  earned: number;
}
export interface Practice {
  score: number;
  played: boolean;
  /** Missing where a sport gives whole points only. */
  toward?: Toward;
  points: number;
  trust?: { who: string; from: number; to: number };
}
const pct = (x: number) => Math.round(x * 100);

export function practiceOf(was: { people: Person[]; toward?: number; points: number }, is: { people: Person[]; toward?: number; points: number }, score: number, played: boolean): Practice {
  const out: Practice = { score, played, points: Math.max(0, is.points - was.points) };
  if (was.toward !== undefined && is.toward !== undefined) out.toward = { from: was.toward, to: is.toward, earned: out.points };
  for (const p of is.people) {
    const b = was.people.find((x) => x.role === p.role && x.name === p.name);
    if (p.trust === undefined || b?.trust === undefined || Math.round(p.trust) === Math.round(b.trust)) continue;
    if (!out.trust || Math.abs(p.trust - b.trust) > Math.abs(out.trust.to - out.trust.from)) out.trust = { who: p.name, from: Math.round(b.trust), to: Math.round(p.trust) };
  }
  return out;
}
/** Said in one line: "A training point!" or how far there is to go. */
export function towardLine(t: Toward): string {
  if (t.earned) return `${t.earned === 1 ? "A training point" : `${t.earned} training points`} earned.`;
  return `${pct(t.to)}% of the way to a training point, up from ${pct(t.from)}%.`;
}
