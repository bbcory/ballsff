/**
 * A man laid out for a ball in free football: which of the ten dives (dives.ts, pack nfl-dive), and where in it he is. The rules say how long he flies, when the ball is
 * there and when he gets up; the drawing is stretched to that. It is never put on a spot of its own: the game carries him. It decides nothing.
 */
import type { Man } from "@/lib/rebuild/play/air";
import type { Contact } from "@/lib/rebuild/play/contact";
import { type Dive, DIVES } from "./dives";

const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Flat after this long, whatever the ball does (seconds). */
const FLAT = 0.15;
/** Nothing is drawn faster than this (times its own speed): an arm or a leg would leap. */
const FASTEST = 2;

/** The way he stretches (radians, as `dir`): to the ball if the rules have settled that he gets to it, else the way he flies. He is carried the way he flies all the same. */
export function stretches(way: number, c: Contact | null): number {
  if (!c || c.ends === "short") return way;
  const { ahead, right } = c.at3, to = c.body.dir + Math.atan2(right, ahead);
  return Math.hypot(ahead, right) < 0.3 ? way : way + Math.max(-1.3, Math.min(1.3, turned(to - way)));
}
/** Which: by the way he stretches against the way he faces (+ = to his right), and where the ball will be. `last` = his last few, newest first. */
export function diveFor(off: number, from: number, c: Contact | null, last: readonly string[] = []): { id: string; flip: boolean } {
  const a = (Math.abs(turned(off)) * 180) / Math.PI, right = turned(off) > 0, late = c?.ends === "short";
  // (Drawn to his left.)
  if (from > 0) return { id: "dvTop", flip: last[0] === "dvTop" };
  if (late && a < 65 && last[0] !== "dvMiss") return { id: "dvMiss", flip: right };
  if (a > 104) return { id: "dvBack", flip: right };
  if (a > 60) {
    const one = !!c && c.hands === (right ? "right" : "left") && c.at3.high < 0.75;
    return { id: (one && last[0] !== "dvOne") || last[0] === "dvSide" ? "dvOne" : "dvSide", flip: right };
  }
  if (last[0] !== "dvDiag" && (a > 14 || (c && a > 6 && Math.abs(c.at3.right) > 0.22))) return { id: "dvDiag", flip: right };
  // (These two go past one shoulder: the side takes turns.)
  const turn = last.filter((x) => x === "dvAhead" || x === "dvScoop").length % 2 === 1;
  if (c && c.at3.high < 0.3) return { id: "dvScoop", flip: turn };
  return c?.way === "away" && last[0] !== "dvOver" ? { id: "dvOver", flip: right } : { id: "dvAhead", flip: turn };
}
/** The way he has to face for the drawing to lie along the way he flies (radians, as `dir`). */
export const facing = (d: Dive, flip: boolean, way: number) => way + ((flip ? -1 : 1) * d.angle * Math.PI) / 180;
/** The middle of his hands at the contact, from his spot in shares of his height: ahead of him, to his right. */
export function handsOf(d: Dive, flip: boolean): { ahead: number; right: number } {
  const l = d.hands === "right" ? d.right : d.left, r = d.hands === "left" ? d.left : d.right, side = -(l[0] + r[0]) / 2;
  return { ahead: (l[2] + r[2]) / 2, right: flip ? -side : side };
}
/** The frame he should be at, `t` seconds after the press; `lead` = from the press to the ball (null: nobody knows), `len` = from the press to the grass. */
export function frameOf(d: Dive, t: number, lead: number | null, len: number): number {
  const at = Math.max(0.06, Math.min(len - 0.08, lead ?? len / 2)), flat = Math.min(FLAT, at * 0.55);
  const pts = [[0, 0], [flat, d.flat], [at, d.contact], [len, d.down]] as const;
  for (let i = 1; i < pts.length; i++) {
    const [t0, f0] = pts[i - 1]!, [t1, f1] = pts[i]!;
    if (t <= t1) return f0 + ((f1 - f0) * Math.max(0, t - t0)) / (t1 - t0);
  }
  return Math.min(d.frames - 1, d.down + (t - len) * 30);
}

interface DiveRig {
  readonly doing: string;
  show(id: string, o: { flip?: boolean; in?: number; out?: number; hold?: boolean; secs?: number }): boolean;
  /** Where in a held move he is (0 to 1). */
  seek?(u: number): void;
}
/** One dive from the press until he runs again. */
export class DiveShow {
  readonly d: Dive;
  readonly face: number;
  private f = 0;
  private part: "fly" | "lie" | "up" = "fly";
  private lay = 0;
  constructor(readonly id: string, readonly flip: boolean, private readonly at: number, private readonly len: number, way: number) {
    this.d = DIVES[id]!;
    this.face = facing(this.d, flip, way);
  }
  begin(r: DiveRig, out: boolean) {
    r.show(this.id, { flip: this.flip, in: 0.06, out: 0.2, hold: true });
    r.seek?.(0);
  }
  /** Once a picture. False: it is over, or something else has him. */
  step(r: DiveRig, m: Man, t: number, dt: number): boolean {
    const { d } = this, own = this.part === "fly" ? this.id : this.part === "lie" ? d.stay : null;
    if (own && r.doing !== own) return false;
    if (this.part === "fly") {
      const c = m.contact, lead = c && c.press !== null && m.leap ? c.t - this.at : null;
      this.lead = lead ?? this.lead;
      this.f = Math.min(this.f + FASTEST * 30 * dt, Math.max(this.f, frameOf(d, t - this.at, this.lead, this.len)));
      r.seek?.(this.f / (d.frames - 1));
    }
    if (m.leap) return true;
    const g = m.ground;
    if (this.part !== "up" && g && g.up !== null) {
      const left = g.up - t;
      this.part = "up";
      // (Up in the time the rules give him: quickly for one who jumps up.)
      if (left > 0.02) r.show(left < 0.26 ? d.pop : d.up, { flip: this.flip, in: Math.min(this.id === "dvMiss" ? 0.16 : 0.08, left / 2), out: 0.07, secs: left + 0.05 });
      return true;
    }
    if (this.part === "fly" && this.f >= d.frames - 1.01) {
      this.part = "lie";
      r.show(d.stay, { flip: this.flip, in: 0.1, out: 0.1, hold: true });
    }
    if (this.part === "lie") r.seek?.(((this.lay += dt) / 2) % 1);
    return m.down > 0;
  }
  private lead: number | null = null;
  /** Where he is drawn against where the game has him (yards, map): short of it, so that a ball that is nearer than his hands are drawn is met at full stretch and not at his helmet. He
   *  makes the rest up along the grass. */
  short: [number, number] = [0, 0];
  private want: [number, number] = [0, 0];
  private asked = -1;
  falls(m: Man, t: number, dt: number) {
    const c = m.contact;
    if (c && c.n !== this.asked && m.leap && c.ends !== "short") {
      this.asked = c.n;
      const h = handsOf(this.d, this.flip), s = Math.sin(this.face), k = Math.cos(this.face), [ws, wk] = [Math.sin(c.body.way ?? c.body.dir), Math.cos(c.body.way ?? c.body.dir)];
      const dx = c.ball.x - c.body.x - (s * h.ahead + k * h.right) * m.tall, dy = c.ball.y - c.body.y - (k * h.ahead - s * h.right) * m.tall;
      // (Back along his flight, never on; to the side only a little: his arms can do that.)
      const back = Math.max(-FALLS.back * m.tall, Math.min(0, dx * ws + dy * wk)), side = Math.max(-FALLS.side, Math.min(FALLS.side, dx * wk - dy * ws)) * Math.min(1, -back / 0.5);
      this.want = [ws * back + wk * side, wk * back - ws * side];
    }
    // All of it by the time the ball is there; and gone again by the time he stands.
    const lead = Math.max(0.1, this.lead ?? 0.28), up = m.leap ? smooth(Math.min(1, (t - this.at) / lead)) : this.part === "up" ? 0 : 1;
    const to: [number, number] = [this.want[0] * up, this.want[1] * up], ox = to[0] - this.short[0], oy = to[1] - this.short[1], far = Math.hypot(ox, oy), most = (m.leap ? FALLS.out : FALLS.home) * dt, q = far > most ? most / far : 1;
    this.short = [this.short[0] + ox * q, this.short[1] + oy * q];
  }
}
/** How far short of the game's own place he may be drawn (heights, back along his flight), and to the side (yards); how fast he gets there and back (yards a second). */
const FALLS = { back: 0.6, side: 0.4, out: 9, home: 4 } as const;
const smooth = (u: number) => u * u * (3 - 2 * u);
