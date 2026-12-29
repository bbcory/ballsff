/**
 * Who is leaning on whom, and the two of them drawn that way on the court: the second man is brought to the first one's back before they
 * are posed (place), and their arms are kept out of each other after (arms). Reads the rules' `stance` (post-moves.ts). Only the drawing.
 */
import { lean, leanOn, type Body, type Posed } from "./post-contact";
import { stanceOf, type Stance } from "./post-moves";
import type { Ent } from "@/lib/rebuild/nba/play/sim";

/** What this needs of a drawn man (Rig). */
export interface Leaner {
  readonly aside: Body;
  /** Which way he is turned (radians, as player3d.ts has it), or null: the way he goes. */
  facing: number | null;
  readonly posed: (Posed & { left: boolean }) | null;
}

/** The first man's stance, and the stance the one on his back has to have (null: any opponent). */
const WITH: Partial<Record<Stance, Stance | null>> = { back: "backed", seal: null, boxout: "boxed" };
/** How quickly the second man gets there and comes away again (a second). */
const EASE = 12;

/** [the one in front, the one on his back], by index. `stanceOn` (the rules may say who) comes before whoever is nearest. */
export function postPairs(ents: readonly Ent[]): [number, number][] {
  const out: [number, number][] = [];
  const taken = new Set<number>();
  ents.forEach((e, i) => {
    const s = stanceOf(e);
    const want = s ? WITH[s] : undefined;
    if (want === undefined) return;
    const fits = (o: Ent, j: number) => o.side !== e.side && !taken.has(j) && (want === null || stanceOf(o) === want);
    const on = (e as Ent & { stanceOn?: number | null }).stanceOn;
    let best = on != null && ents[on] && fits(ents[on]!, on) ? on : -1;
    if (best < 0) {
      let near = Infinity;
      ents.forEach((o, j) => {
        const d = Math.hypot(o.x - e.x, o.y - e.y);
        if (fits(o, j) && d < near) [near, best] = [d, j];
      });
    }
    if (best < 0) return;
    taken.add(best);
    out.push([i, best]);
  });
  return out;
}

export class PostPairs {
  private pairs: [number, number][] = [];
  /** By the second man: how far he is drawn over, and how much of it he has got to. */
  private by: (Body & { k: number; on: boolean })[] = [];
  /** Who was turned last frame, to be let go of. */
  private turned: number[] = [];

  /** After everybody's `aside` for this frame is set, before they are posed. `rim`: the basket, where it is drawn. */
  place(ents: readonly Ent[], rigs: readonly Leaner[], at: (e: Ent) => Body, rim: Body, dt: number, snap: boolean) {
    this.pairs = postPairs(ents);
    for (const m of this.by) if (m) m.on = false;
    for (const i of this.turned) if (rigs[i]) rigs[i]!.facing = null;
    this.turned = [];
    for (const [i, j] of this.pairs) {
      const [a, b] = [at(ents[i]!), at(ents[j]!)];
      const held = { x: a.x + rigs[i]!.aside.x, z: a.z + rigs[i]!.aside.z };
      const other = { x: b.x + rigs[j]!.aside.x, z: b.z + rigs[j]!.aside.z };
      // (Should they be in one spot: backing down, the other is on the basket's side of him; boxing out, he is on the far side.)
      const s = stanceOf(ents[i]!) === "back" ? 1 : -1;
      const off = leanOn(held, other, { x: (rim.x - held.x) * s, z: (rim.z - held.z) * s });
      if (!off) continue;
      this.by[j] = { x: off.x, z: off.z, k: this.by[j]?.k ?? 0, on: true };
      // (Back against chest: both turned the same way, away from the man behind.)
      const yaw = Math.atan2(held.x - (other.x + off.x), held.z - (other.z + off.z));
      rigs[i]!.facing = rigs[j]!.facing = yaw;
      this.turned.push(i, j);
    }
    this.by.forEach((m, j) => {
      if (!m) return;
      m.k = snap ? (m.on ? 1 : 0) : m.k + ((m.on ? 1 : 0) - m.k) * (1 - Math.exp(-EASE * dt));
      const r = rigs[j];
      if (!r || m.k < 0.01) return;
      r.aside.x += m.x * m.k;
      r.aside.z += m.z * m.k;
    });
  }

  /** After they are posed. The man with the ball keeps the hand it is in. */
  arms(rigs: readonly Leaner[], holder: number) {
    for (const [i, j] of this.pairs) {
      const [a, b] = [rigs[i]?.posed, rigs[j]?.posed];
      if (a && b) lean(a, b, holder === i ? (a.left ? 0 : 1) : null);
    }
  }
}
