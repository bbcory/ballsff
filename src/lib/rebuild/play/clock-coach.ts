/**
 * The computer's coach late in a half, against a person who plays the downs himself: he knows the clock and the score. `pickOffPlay` (ai.ts) knows only
 * down, distance and spot, so a side behind handed the ball off with twenty seconds to go, and one ahead threw it.
 *
 * It only ever takes the place of a call that is wrong for the moment; a call that fits stays. It has dice of its own, so nothing that is drawn after it
 * moves: a game left in the middle comes back the same. Season games without a person are not touched (sim.ts calls those by itself).
 */
import type { Rng } from "../../games/rng";
import { ALIGN, ALL_PLAYS, EXTRA_FORMS, fitsCat, FORM_PLAYS, FORMS, type Play, type Slot } from "./design";

/** The one switch. */
export const CLOCK_COACH = { on: true };

/** What he goes by. `margin`: how many points the side with the ball is ahead (behind: below zero). `half`: seconds left in the half. */
export interface Moment {
  q: number;
  clock: number;
  half?: number | undefined;
  margin: number;
  down: number;
  togo: number;
  yl: number;
}
/** deep: one or two snaps left. chase: throw, by the sideline first. push: throw more. drain: run, and not toward the sideline. */
export type Wish = "deep" | "chase" | "push" | "drain";

/** A field goal from here is a good one (yard line). */
const RANGE = 70;

export function wishOf(m: Moment): Wish | null {
  const left = m.half ?? m.clock, late = m.q >= 4;
  if (late && m.margin > 0) return left <= (m.margin > 8 ? 420 : 240) ? "drain" : null;
  // (Level and near enough to kick: nothing to chase.)
  if (m.margin === 0 && m.yl >= RANGE) return null;
  if ((late || m.q === 2) && m.margin <= 0 && left <= 120) return left <= 9 && 100 - m.yl > 20 ? "deep" : "chase";
  if (late && ((m.margin <= -9 && left <= 480) || (m.margin < 0 && left <= 240))) return "push";
  return null;
}

/** Does whoever has the ball try to get out of bounds? */
export const getsOut = (m: Moment): boolean => { const w = CLOCK_COACH.on ? wishOf(m) : null; return w === "chase" || w === "deep"; };

/** How near the sideline the first read ends up (yards). */
export function toSideline(p: Play): number {
  const at = p.read && ([...FORMS, ...EXTRA_FORMS].find((f) => f.id === (p.form ?? "spread"))?.at ?? ALIGN)[p.read as Slot], end = p.read && p.routes[p.read]?.pts.at(-1);
  return at && end ? Math.min(at[0], 40 - at[0]) + end[0] : 20;
}

/** How well a call fits, 0 (never) to 1 (just right). */
export function fit(p: Play, wish: Wish, m: Moment): number {
  const run = p.kind === "run", left = m.half ?? m.clock, near = p.kind === "pass" && toSideline(p) <= 5;
  if (wish === "drain") {
    if (run) return p.cat === "inside" ? 1 : left > 150 ? 0.7 : 0.25;
    // (Third and long with time for them to come back: a safe throw is fair.)
    return m.down === 3 && m.togo >= 5 && m.margin <= 8 && left > 45 ? (p.cat === "short" || p.cat === "screen" ? 0.6 : p.cat === "medium" ? 0.45 : 0) : 0;
  }
  if (wish === "push") return run ? (m.togo <= 2 ? 0.8 : 0.35) : 1;
  if (wish === "deep") return p.cat === "deep" ? 1 : near && p.cat === "medium" ? 0.2 : 0;
  // (A yard to go and time for it: a run up the middle is fair.)
  if (run) return m.togo <= 1 && left > 45 && p.cat === "inside" ? 0.35 : 0;
  if (p.kind === "screen") return left > 60 ? 0.3 : 0;
  return near ? 1 : p.cat === "deep" ? (100 - m.yl > 45 ? 0.6 : 0.3) : left > 60 ? 0.65 : 0.35;
}

/**
 * The call, once the clock has had a word: `play` itself as often as it fits, else one that does. `keep`: which others may take its place (a career player
 * has to have something to do in it). `forms`: I-form and two tight ends as well.
 */
export function onTheClock(play: Play, m: Moment, rng: Rng, o: { forms?: boolean; keep?: (p: Play) => boolean } = {}): Play {
  const wish = CLOCK_COACH.on ? wishOf(m) : null;
  if (!wish || rng.next() < fit(play, wish, m)) return play;
  const book = (o.forms ? [...ALL_PLAYS, ...FORM_PLAYS] : ALL_PLAYS).filter((p) => fitsCat({ ...p, cat: "short" }, m.togo, m.yl) && (m.yl < 90 || p.cat !== "deep") && (!o.keep || o.keep(p)));
  const w = book.map((p) => fit(p, wish, m) ** 2), all = w.reduce((a, b) => a + b, 0);
  if (!all) return play;
  let r = rng.next() * all;
  for (const [i, p] of book.entries()) if ((r -= w[i]!) <= 0) return p;
  return play;
}
