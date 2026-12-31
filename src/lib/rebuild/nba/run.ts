/** Your playoff run, round by round (new look's season review). */
import type { Playoffs } from "./save";

const ROUND = ["First round", "Second round", "Conference finals", "The Finals"];

export function playoffRun(po: Playoffs | undefined, me: number): { round: string; foe: number; mine: number; theirs: number; won: boolean }[] {
  return (po?.series ?? [])
    .filter((s) => s.hi === me || s.lo === me)
    .sort((a, b) => a.rd - b.rd)
    .map((s) => {
      const top = s.hi === me;
      const mine = s.w[top ? 0 : 1], theirs = s.w[top ? 1 : 0];
      return { round: ROUND[s.rd - 1] ?? "Playoffs", foe: top ? s.lo : s.hi, mine, theirs, won: mine > theirs };
    });
}
