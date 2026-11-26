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

/** The four kinds of card in a hand, by situation: which call-sheet sections each card is drawn from. */
function handSlots(down: number, togo: number, yl: number): Cat[][] {
  if (yl >= 90) return [["inside"], ["outside", "inside"], ["short"], ["medium", "screen", "short"]];
  if (down >= 3 && togo >= 7) return [["short", "screen"], ["short", "medium"], ["medium"], ["deep", "medium"]];
  if (togo <= 2) return [["inside"], ["outside", "inside"], ["short"], ["medium", "deep"]];
  return [["inside"], ["outside", "screen"], ["short"], ["medium", "deep"]];
}

/**
 * The offense's call sheet for one down: four plays, not the whole book.
 * Usually an inside run, an outside run or screen, a quick throw and a downfield throw, shifted by the
 * situation (third and long is all passes; at the goal line nothing deep).
 * The plays in `recent` (the last couple you called) can't come up, and the
 * plays on the previous sheet are passed over when something else fits, so
 * the same play can't be run over and over. Seeded: the same down always deals
 * the same four, for you and for an opponent's phone.
 */
export function dealHand(down: number, togo: number, yl: number, recent: readonly string[], rng: Rng, lastHand: readonly string[] = []): Play[] {
  const out: Play[] = [];
  for (const cats of handSlots(down, togo, yl)) {
    // Best: a play that wasn't called lately and wasn't on the last sheet. Then: just not called lately. Then: anything that fits.
    const ok = (level: number) => ALL_PLAYS.filter((p) => cats.includes(p.cat) && !out.includes(p) && (level < 1 || !recent.includes(p.id)) && (level < 2 || !lastHand.includes(p.id)));
    const pool = ok(2).length ? ok(2) : ok(1).length ? ok(1) : ok(0);
    out.push(rng.pick(pool.length ? pool : ALL_PLAYS.filter((p) => !out.includes(p))));
  }
  return out;
}
