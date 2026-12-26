/**
 * Cuts in free football (CATCH.md, slice C): which one a man makes when his thumb changes, and how far he is in it. It decides nothing about where he goes: the rules
 * (rebuild/play/air.ts) turn, stop and start him as they always have, and the drawing goes on by how much of that is behind him. So it can't be late, and it can't hold him.
 *
 *  - A small bend is running with a lean: no move.
 *  - Another way in the middle of a cut: the next one begins at once, from the shape he is in.
 *  - From a jog it is his upper body over his own steps; at speed all of him goes into it.
 *  - Of those that fit, the one he hasn't made for longest.
 *
 * All of them are drawn to his LEFT; `flip` turns them over. Map: x to the right, y up the field; an angle is atan2(x, y), so + is to the right.
 */

/** What it has to know of him: his thumb (or where the game steers him), how he goes, the way he faces, his fastest, and whether he is on his feet with nothing else on. */
export interface Runner {
  readonly stick: readonly [number, number];
  readonly vx: number;
  readonly vy: number;
  readonly dir: number;
  readonly top: number;
  readonly free: boolean;
}
export interface Playing {
  readonly id: string;
  readonly flip: boolean;
  /** Seconds to come into it from what he did before. */
  readonly in: number;
  /** From the waist up, over his own steps. */
  readonly top: boolean;
  /** Counts up: a new number is a new move. */
  readonly n: number;
  /** How far through the drawing, 0 to 1. */
  at: number;
}

const DEG = Math.PI / 180;
/** Less than this is a bend (radians); the thumb has to mean it for so long (seconds); slower than `slow` (yards a second) there is nothing to cut out of; from `full` of his
 *  fastest on all of him goes into it. */
export const CUT = { least: 30 * DEG, sure: 0.034, slow: 2.6, stop: 4.5, still: 1.3, full: 0.62, out: 0.12 } as const;

interface Drawn {
  readonly id: string;
  /** Frames in all, thirty a second. */
  readonly n: number;
  /** Which turns it is for (degrees). */
  readonly from: number;
  readonly to: number;
  /** Share of the turn behind him, and the frame that belongs to it. */
  readonly map: readonly (readonly [number, number])[];
}
/** How the drawing was carried: running at full speed, thumb `deg` round, stopping (`go` 0) or out of standing (`v0` 0). Share of the change behind him at each frame. */
export function carried(n: number, v0: number, deg: number, go: number): (readonly [number, number])[] {
  const w = [Math.sin(deg * DEG) * go, Math.cos(deg * DEG) * go] as const, v = [0, v0];
  const all = Math.hypot(w[0], w[1] - v0), map: (readonly [number, number])[] = [];
  for (let i = 0; i < n * 2; i++) {
    const e = [w[0] - v[0]!, w[1] - v[1]!] as const, d = Math.hypot(e[0], e[1]);
    if (i % 2 === 0) map.push([1 - d / all, i / 2]);
    if (d < 1e-4) break;
    const step = Math.min(d, (32 * (v[0]! * e[0] + v[1]! * e[1] < 0 ? 1.45 : 1)) / 60);
    [v[0], v[1]] = [v[0]! + (e[0] / d) * step, v[1]! + (e[1] / d) * step];
  }
  return map;
}
/** The routes' cuts were drawn for a route: down on the foot by frame 5, gone the new way by 11. What comes after is running. */
const ROUTE = [[0, 0.6], [0.5, 5], [1, 11]] as const;
const FAST = 9.3;
const TURNS: readonly Drawn[] = [
  { id: "brSlant", n: 23, from: 30, to: 62, map: ROUTE },
  { id: "brCorner", n: 27, from: 34, to: 66, map: ROUTE },
  { id: "brPost", n: 28, from: 30, to: 54, map: ROUTE },
  { id: "brBound", n: 27, from: 30, to: 54, map: ROUTE },
  { id: "brLean", n: 25, from: 50, to: 100, map: ROUTE },
  { id: "brOut", n: 25, from: 62, to: 116, map: ROUTE },
  { id: "brClub", n: 27, from: 62, to: 112, map: ROUTE },
  { id: "brCross", n: 26, from: 62, to: 116, map: ROUTE },
  { id: "brShake", n: 28, from: 58, to: 108, map: ROUTE },
  { id: "ckWheel", n: 16, from: 108, to: 166, map: carried(16, FAST, 135, FAST) },
  { id: "ckBack", n: 17, from: 138, to: 181, map: carried(17, FAST, 176, FAST) },
];
const STOPS: readonly Drawn[] = [{ id: "ckStop", n: 20, from: 0, to: 181, map: carried(20, FAST, 0, 0) }];
const STARTS: readonly Drawn[] = [{ id: "ckOff", n: 14, from: 50, to: 181, map: carried(14, 0, 90, FAST) }];
export const ALL_CUTS: readonly string[] = [...TURNS, ...STOPS, ...STARTS].map((d) => d.id);

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** The frame for a share of the turn. */
export function frameAt(map: Drawn["map"], p: number): number {
  let i = 0;
  while (i < map.length - 2 && p > map[i + 1]![0]) i++;
  const [a, b] = [map[i]!, map[i + 1]!];
  return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (p - a[0]) / Math.max(1e-6, b[0] - a[0])));
}

export class Cuts {
  private on: { d: Drawn; play: Playing; goal: readonly [number, number]; all: number; frame: number; loose: boolean } | null = null;
  private meant = 0;
  /** What it was as his thumb changed: a moment later he is on his way already. */
  private asked: ReturnType<Cuts["what"]> = null;
  private nth: number;
  /** When he made each last (by count). */
  private made = new Map<string, number>();
  /** `seed` = something of his own, so that two men don't make the same ones in the same order. */
  constructor(private readonly seed = 0, private readonly has: (id: string) => boolean = () => true) {
    this.nth = seed % 7;
  }

  /** Once a picture, after the rules. The move he is in, or null: just running. */
  step(m: Runner, dt = 1 / 60): Playing | null {
    if (!m.free) return this.end();
    const len = Math.hypot(...m.stick), k = len > 0.08 ? (m.top * Math.min(1, len)) / len : 0;
    const goal = [m.stick[0] * k, m.stick[1] * k] as const, v = Math.hypot(m.vx, m.vy);
    const o = this.on;
    // The same as he was after when he began it? (A thumb is never quite still.)
    const same = o && Math.hypot(goal[0] - o.goal[0], goal[1] - o.goal[1]) < Math.max(2 * Math.sin(CUT.least / 2) * Math.max(Math.hypot(...o.goal), Math.hypot(...goal)), 1);
    if (!same || !o) {
      const now = this.what(m, goal, len, v), next = (this.asked = this.meant > 0 && this.asked && len > 0.15 === (this.asked.of !== STOPS) ? this.asked : now);
      this.meant = (now || next || o) && !this.back(m, goal, next) ? this.meant + dt : 0;
      if (this.meant >= CUT.sure) {
        this.meant = 0;
        if (next) return this.begin(next, m, goal, v);
        if (o) return this.end();
      }
    } else this.meant = 0;
    if (!o) return null;
    // How much of it is behind him. Never back: a bump doesn't make him do it again.
    const left = Math.hypot(o.goal[0] - m.vx, o.goal[1] - m.vy), p = Math.max(0, Math.min(1, 1 - left / o.all));
    o.loose ||= p > 0.985;
    const f = o.loose ? o.frame + dt * 30 : Math.max(o.frame, frameAt(o.d.map, p));
    // (No faster than twice as drawn: from a jog a turn takes less time than a body needs to show it.)
    o.frame = Math.min(f, o.frame + dt * 60);
    if (o.frame >= (o.loose ? this.enough(o.d) : o.d.n - 1)) return this.end();
    o.play.at = o.frame / (o.d.n - 1);
    return o.play;
  }
  /** Where it has turned into running (a stop: to its end). */
  private enough(d: Drawn) {
    return d.map === ROUTE ? 11.5 : d.id === "ckStop" ? d.n - 1 : frameAt(d.map, 1) + 0.5;
  }
  private end(): null {
    this.on = this.asked = null;
    this.meant = 0;
    return null;
  }
  /** The thumb is back where he is going anyway: it was a twitch. */
  private back(m: Runner, goal: readonly [number, number], w: ReturnType<Cuts["what"]>) {
    return w?.of === TURNS && Math.abs(wrap(Math.atan2(goal[0], goal[1]) - Math.atan2(m.vx, m.vy))) < CUT.least * 0.6;
  }
  private what(m: Runner, goal: readonly [number, number], len: number, v: number): { of: readonly Drawn[]; turn: number } | null {
    if (len <= 0.15) return v > CUT.stop ? { of: STOPS, turn: 0 } : null;
    if (len < 0.4) return null;
    const to = Math.atan2(goal[0], goal[1]);
    if (v < CUT.still) {
      const turn = wrap(to - m.dir);
      return Math.abs(turn) > 50 * DEG ? { of: STARTS, turn } : null;
    }
    const turn = wrap(to - Math.atan2(m.vx, m.vy));
    return v > CUT.slow && Math.abs(turn) >= CUT.least ? { of: TURNS, turn } : null;
  }
  private begin(w: { of: readonly Drawn[]; turn: number }, m: Runner, goal: readonly [number, number], v: number): Playing | null {
    const deg = Math.abs(w.turn) / DEG, fit = w.of.filter((d) => deg >= d.from - 0.5 && deg <= d.to && this.has(d.id));
    if (!fit.length) return this.end();
    this.nth++;
    const ago = (x: Drawn) => this.made.get(x.id) ?? -1 - ((TURNS.indexOf(x) * 5 + this.seed) % 11);
    const d = fit.reduce((a, b) => (ago(b) < ago(a) ? b : a));
    this.made.set(d.id, this.nth);
    // (Stopping, or turned right back, there is no side to it: either will do, and he takes turns.)
    const flip = d.id === "ckStop" ? this.nth % 2 === 0 : w.turn > 0;
    const play: Playing = { id: d.id, flip, in: this.on ? 0.06 : 0.05, top: w.of === TURNS && (this.on ? this.on.play.top : v < CUT.full * m.top), n: this.nth, at: 0 };
    this.on = { d, play, goal, all: Math.max(0.5, Math.hypot(goal[0] - m.vx, goal[1] - m.vy)), frame: frameAt(d.map, 0), loose: false };
    play.at = this.on.frame / (d.n - 1);
    return play;
  }
}
