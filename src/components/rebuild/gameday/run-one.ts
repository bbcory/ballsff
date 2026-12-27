/**
 * ONE ON ONE, after the catch (feels B and C): what a hard turn of his looks like. The rules only know that he goes another way now; this says
 * which of the runner's moves it is, by how far round he turns, how fast he is going and whether he has just lost his man with it. They are the
 * big game's own (packs nfl-jukes, nfl-jukes2), picked for what a phone shows of them from behind him. Pure.
 */
export interface Turned {
  /** To his left (-) or right (+), radians: from the way he was going to the way he goes. */
  by: number;
  /** Yards a second, before it. */
  speed: number;
  /** It has just lost him his man. */
  beat: boolean;
}
/** Without the side (…L, …R). `secs`: how long it takes here: he is out of it before his next cut. */
interface Move {
  id: string;
  secs: number;
}
export const TURNS: Record<"beat" | "sharp" | "round" | "small", readonly Move[]> = {
  // A leg thrown out as far as it goes, and gone the other way.
  beat: [{ id: "juke1", secs: 0.55 }, { id: "juke8", secs: 0.6 }, { id: "juke2", secs: 0.58 }],
  sharp: [{ id: "juke1", secs: 0.5 }, { id: "juke13", secs: 0.62 }, { id: "juke3", secs: 0.55 }],
  // Nearly back where he came from: he spins out of it.
  round: [{ id: "spin2", secs: 0.68 }, { id: "spin5", secs: 0.78 }],
  small: [{ id: "juke3", secs: 0.5 }, { id: "juke7", secs: 0.6 }],
};
export const HARD = {
  /** A turn is at least this much (radians), within so long (seconds), and not at a walk (yards a second). */
  from: 0.62,
  /** ...and he has begun it (radians), or slowed down for it by a quarter. */
  begun: 0.2,
  within: 0.16,
  speed: 3.5,
  sharp: 1.0,
  round: 2.3,
  /** From one to the next at least (seconds). */
  rests: 0.42,
} as const;

/** Which move, and never the one before it. `n`: how many he has made. */
export function turnMove(t: Turned, n: number, last: string | undefined): { id: string; secs: number } {
  const a = Math.abs(t.by), list = TURNS[a > HARD.round ? "round" : t.beat ? "beat" : a > HARD.sharp ? "sharp" : "small"];
  const k = n % list.length, one = last?.startsWith(list[k]!.id) ? list[(k + 1) % list.length]! : list[k]!;
  return { id: `${one.id}${t.by < 0 ? "L" : "R"}`, secs: one.secs };
}

/** The runner of one go: sees him go, and says when he has turned. */
export class RunOne {
  private past: { t: number; vx: number; vy: number }[] = [];
  private n = 0;
  private at = -9;
  private lost = -9;
  last: string | undefined;
  /** The move that has just lost him his man: which one, to which side of the way he was going (-1 his left, 1 his right), and when. For the man who misses. */
  won: { id: string; side: -1 | 1; at: number } | null = null;
  /** His cut has lost the corner (the rules' word, air:cut). */
  beat(t: number) {
    this.lost = t;
  }
  /**
   * Every picture he runs with it: how he goes, and where he wants to (his thumb, any length). As soon as he has begun to turn, what he wants says
   * how far it will be: waiting for it would be half a step late. Null: he only runs.
   */
  step(t: number, vx: number, vy: number, to: readonly [number, number]): { id: string; secs: number } | null {
    // (Every ball has a clock of its own.)
    if (this.past.length && t < this.past[this.past.length - 1]!.t) this.past = [];
    if (t < this.at) this.at = this.lost = -9;
    this.past.push({ t, vx, vy });
    while (this.past.length > 1 && t - this.past[0]!.t > HARD.within) this.past.shift();
    const old = this.past[0]!, was = Math.hypot(old.vx, old.vy), is = Math.hypot(vx, vy);
    if ((t - this.at < HARD.rests && t - this.lost > 0.1) || was < HARD.speed || is < 0.8) return null;
    // (x is to the right looking up the field.)
    const round = (x: number, y: number) => Math.atan2(x * old.vy - y * old.vx, x * old.vx + y * old.vy), begun = round(vx, vy);
    // (When the rules say it has lost him his man, it begins in that very picture: the two of them are seen together.)
    const beat = t - this.lost < 0.1;
    if (Math.hypot(to[0], to[1]) < 0.3 || (!beat && Math.abs(begun) < HARD.begun && is > was * 0.75)) return null;
    const by = round(to[0], to[1]);
    // (Braking to go back he has not turned at all yet: his thumb alone says which way round.)
    if (Math.abs(by) < HARD.from || (Math.abs(begun) >= HARD.begun && begun * by < 0 && Math.abs(by) < HARD.round)) return null;
    this.at = t;
    this.past = [];
    const m = turnMove({ by, speed: was, beat }, this.n++, this.last);
    this.last = m.id;
    if (beat) this.won = { id: m.id, side: by < 0 ? -1 : 1, at: t };
    return m;
  }
  /** Not running with it. */
  rest() {
    this.past = [];
  }
}
