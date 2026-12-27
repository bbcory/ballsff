/**
 * After the catch (ONE ON ONE and TWO ON TWO, feels B and C): what a runner's move looks like. The rules say that he makes one, which way, how sharp,
 * how fast and against whom (`sim.move`, lib/rebuild/play/air-practice.ts); this says which of the drawn ones it is. They are the big game's own
 * (packs nfl-jukes, nfl-jukes2), picked for what a phone shows of them from behind him. Pure.
 */
import type { RunMove } from "@/lib/rebuild/play/air-practice";

/** Without the side (…L, …R; a hurdle has none). `secs`: how long it takes here: he is out of it before his next cut. `from`: how far into it he begins. */
interface Move {
  id: string;
  secs: number;
  from?: number;
}
export const LOOKS: Record<"beat" | "fast" | "middle" | "small" | "spin" | "hurdle", readonly Move[]> = {
  // A leg thrown out as far as it goes, right down, and gone the other way.
  beat: [{ id: "juke1", secs: 0.55 }, { id: "juke2", secs: 0.6 }, { id: "juke8", secs: 0.62 }],
  fast: [{ id: "juke1", secs: 0.5 }, { id: "juke13", secs: 0.62 }, { id: "juke2", secs: 0.58 }],
  middle: [{ id: "juke3", secs: 0.55 }, { id: "juke13", secs: 0.62 }, { id: "juke1", secs: 0.55 }],
  // Nobody there: a hard step and on, or every correction of a thumb would be a circus.
  // (Not juke7: for a moment the ball is seen beside his helmet.)
  small: [{ id: "juke11", secs: 0.6 }, { id: "juke4", secs: 0.52 }],
  spin: [{ id: "spin2", secs: 0.68 }, { id: "spin5", secs: 0.78 }],
  // (He is off the ground at once: his jump has begun as the rules say so.)
  hurdle: [{ id: "hurdle4", secs: 0.68, from: 0.17 }, { id: "hurdle", secs: 0.66, from: 0.15 }, { id: "hurdle2", secs: 0.66, from: 0.17 }],
};
export const RUN_ONE = {
  /** The big ones only with somebody this near (yards). */
  near: 5,
  /** Yards a second: from here on the fast ones. Below the first, the small ones. */
  slow: 6.5,
  fast: 8.5,
  /** So long after one there is no other (seconds), unless he really turns back: the other way, by so much (radians). */
  rests: 0.5,
  back: 1.4,
} as const;

/** Home free: knees high the last yards into the end zone. `left`: yards to the goal line; `was`: he is at it already (it takes less to go on than to begin). */
export const struts = (left: number, near: number, speed: number, was: boolean): boolean => left > -1 && left < 12 && near > (was ? 4 : 6) && speed > 4;
export const STRUT: Readonly<Record<string, string>> = { goRun: "rnHighStep", goSprint: "rnHighStep", goFull: "rnHighStep" };

/** Which one, and never the one before it. `near`: yards to the nearest man against him. `n`: how many he has made. */
export function moveLook(m: Pick<RunMove, "kind" | "way" | "speed" | "won">, near: number, n: number, last: string | undefined): Required<Move> | null {
  // (Seen from behind, the stiff arms there are now are hidden by himself.)
  // (A stumble, just told by the rules: its picture is still to be put here.)
  if (m.kind === "stiff" || m.kind === "stumble") return null;
  const list = m.kind !== "juke" ? LOOKS[m.kind] : LOOKS[m.won ? "beat" : near > RUN_ONE.near || m.speed < RUN_ONE.slow ? "small" : m.speed < RUN_ONE.fast ? "middle" : "fast"];
  const k = n % list.length, name = last?.replace(/[LR]$/, ""), one = name === list[k]!.id ? list[(k + 1) % list.length]! : list[k]!;
  return { id: m.kind === "hurdle" ? one.id : `${one.id}${m.way < 0 ? "L" : "R"}`, secs: one.secs, from: one.from ?? 0 };
}

/** The runs of one go: each move of the rules is one picture, begun once. */
export class RunOne {
  private n = 0;
  private seen: number | null = null;
  private shown: { at: number; way: -1 | 1 } | null = null;
  last: string | undefined;
  /** The move that has just lost him his man: which one, to which side of the way he was going (-1 his left, 1 his right), and when it was seen that he had (the clock of whoever asks). For the man who misses. */
  won: { id: string; side: -1 | 1; at: number } | null = null;
  /** Every picture. What to begin now, or null. `now`: the clock `won.at` is told by; the rules' `at` runs on one of its own. */
  step(m: RunMove | null, near: number, now = 0): (Required<Move> & { kind: RunMove["kind"] }) | null {
    if (!m) return (this.seen = this.shown = this.won = null);
    // (The same one, decided meanwhile: it goes on as it is.)
    if (m.at === this.seen) {
      if (m.won && this.last && this.shown?.at === m.at && !this.won) this.won = { id: this.last, side: m.way, at: now };
      return null;
    }
    this.seen = m.at;
    const s = this.shown, soon = !!s && m.at - s.at < RUN_ONE.rests && m.at >= s.at;
    if (soon && m.kind !== "hurdle" && !(m.way !== s!.way && m.turn >= RUN_ONE.back) && !m.won) return null;
    const look = moveLook(m, near, this.n, this.last);
    if (!look) return null;
    this.n++;
    this.last = look.id;
    this.shown = { at: m.at, way: m.way };
    this.won = m.won ? { id: look.id, side: m.way, at: now } : null;
    return { ...look, kind: m.kind };
  }
}
