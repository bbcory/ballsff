/**
 * Bodies inside each other in the real game, counted by one yardstick for all of football: only two who are both up (hips above UP), trunk, head and thighs (bodies.ts); more than IN centimeters deep for
 * LONG pictures in a row at 60 a second counts, more than BAD is bad. And who comes out on the other side of another man ("through"). Who lies or falls may touch and lie on others.
 */
import { overlap, type Body } from "./bodies";
export const UP = 55, IN = 6, BAD = 12, LONG = 3, CLOSE = 25;
export interface Seen extends Body { does: string; side: string; role: string }
export interface Hit { a: string; b: string; kind: string; does: string; parts: string; /** Hips to hips, over the ground (cm). */ off: number; deep: number; trunk: number; n: number; t: number; through: boolean; /** Still pictures, one after the other. */ whole: number }
type V2 = [number, number];
interface Pair { run: number; whole: number; hit: Hit | null; from: V2 | null; close: number; last: number }

export class Inside {
  readonly hits: Hit[] = [];
  private pairs = new Map<string, Pair>();
  private n = 0;
  /** One picture: everybody as drawn, `kind`: what the two are to each other just now. */
  look(t: number, men: readonly Seen[], kind: (a: Seen, b: Seen) => string): void {
    this.n++;
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
      const [a, b] = men[i]!.id < men[j]!.id ? [men[i]!, men[j]!] : [men[j]!, men[i]!], id = `${a.id}+${b.id}`, dx = b.mid.x - a.mid.x, dz = b.mid.z - a.mid.z, d = Math.hypot(dx, dz);
      if (d > 220) { this.pairs.delete(id); continue; }
      const up = a.mid.y > UP && b.mid.y > UP, p = this.pairs.get(id) ?? { run: 0, whole: 0, hit: null, from: null, close: -1, last: 0 };
      this.pairs.set(id, p);
      if (!up) { (p.run = 0), (p.from = null), (p.close = -1); continue; }
      const { deep, trunk, parts } = overlap(a, b), note = (through: boolean): Hit => {
        if (!p.hit || this.n - p.last > 20) this.hits.push((p.hit = { a: `${a.role}`, b: `${b.role}`, kind: kind(a, b), does: `${a.does || "-"}/${b.does || "-"}`, parts, off: d, deep: 0, trunk: 0, n: 0, t, through: false, whole: 0 }));
        p.last = this.n;
        p.hit.trunk = Math.max(p.hit.trunk, trunk);
        if (through) p.hit.through = true;
        return p.hit;
      };
      if (deep > IN) {
        p.run++;
        if (p.run >= LONG) { const h = note(false); h.n += p.run === LONG ? LONG : 1; h.whole = Math.max(h.whole, p.run); if (deep > h.deep) (h.deep = deep), (h.parts = parts), (h.off = d), (h.does = `${a.does || "-"}/${b.does || "-"}`); }
      } else p.run = 0;
      // Through him: which side he came from, how near, and out over there.
      if (d > 70 && p.close < 0) p.from = [dx / d, dz / d];
      if (d < CLOSE && p.from) p.close = this.n;
      if (p.close > 0 && d > 55) { if (p.from && dx * p.from[0] + dz * p.from[1] < -35 && this.n - p.close < 60) { const h = note(true); h.deep = Math.max(h.deep, deep); } (p.close = -1), (p.from = [dx / d, dz / d]); }
    }
  }
}
