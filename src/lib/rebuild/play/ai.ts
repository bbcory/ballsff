/**
 * Jump In — the computer's side of a down when a person is on defense: which
 * play the offense runs. (Running the play is botStep in sim.ts: it reads the
 * field through the same rings a person sees, so it has no hidden information.)
 */
import type { Rng } from "../../games/rng";
import { ALL_PLAYS, type Cat, type Play } from "./design";

/** What an offense calls in a situation: weights per call-sheet section. */
export function offenseTendencies(down: number, togo: number, yl: number): Record<Cat, number> {
  const w: Record<Cat, number> = { short: 3, medium: 2.5, deep: 1, screen: 0.8, inside: 2.4, outside: 1.6 };
  if (togo <= 2) Object.assign(w, { inside: 5, outside: 2, short: 2.5, medium: 0.8, deep: 0.4, screen: 0.3 });
  else if (down >= 3 && togo >= 8) Object.assign(w, { medium: 4, deep: 2, short: 1.5, screen: 1.4, inside: 0.4, outside: 0.3 });
  else if (down >= 3) Object.assign(w, { short: 4, medium: 3, deep: 0.8, screen: 0.8, inside: 1, outside: 0.6 });
  else if (down === 2 && togo >= 8) Object.assign(w, { short: 3, medium: 3, deep: 1.2, screen: 1.2, inside: 1.4, outside: 1 });
  if (yl >= 90) {
    // Goal to go: no room for deep routes.
    w.deep = 0;
    w.medium *= 0.4;
    w.inside *= 1.5;
    w.short *= 1.4;
  }
  return w;
}

/** The offense's play for this down. Seeded, so the same game gives the same calls. */
export function pickOffPlay(down: number, togo: number, yl: number, rng: Rng): Play {
  const w = offenseTendencies(down, togo, yl);
  const cats = Object.keys(w) as Cat[];
  let r = rng.next() * cats.reduce((t, c) => t + w[c], 0);
  let cat: Cat = "short";
  for (const c of cats) {
    r -= w[c];
    if (r <= 0) {
      cat = c;
      break;
    }
  }
  const plays = ALL_PLAYS.filter((p) => p.cat === cat);
  return rng.pick(plays.length ? plays : ALL_PLAYS);
}
