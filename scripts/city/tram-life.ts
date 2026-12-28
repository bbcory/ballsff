/** City · the tram's door and whoever gets on and off, drawn (ride.ts has them as numbers). Two draws for the door, one for the people. */
import * as THREE from "three";
import { at, col, type Keep, type PeopleLight } from "@/components/park/courts/kit";
import { type Hours, Twin } from "./corner-kit";
import { CityFigures, strideOf } from "./figures";
import { FIGURES, type FigureLook, type FigurePose } from "./people";
import { DOOR, doorAt, riderAt, RIDERS, ROUND } from "./ride";
import { Patience } from "./strollers";

const like = (id: string, o: Partial<FigureLook>): FigureLook => ({ ...FIGURES.find((f) => f.id === id)!, ...o });
const LOOKS: readonly FigureLook[] = [
  like("student", { id: "ride-a", shirt: "#4a6f9e", legs: "#20242c" }), like("grandpa", { id: "ride-b", shirt: "#69704a" }), like("teen", { id: "ride-c", shirt: "#f0b84a", legs: "#27324f" }),
  like("fisher", { id: "ride-d", shirt: "#8fd0cc" }), like("sunhat", { id: "ride-e", shirt: "#e8735a" }), like("runner", { id: "ride-f", shirt: "#f4f4f0", legs: "#a5533c" }),
];
export async function tramLife(o: { rest?: () => Promise<void> | void; group: THREE.Group; tram: THREE.Group; hours: Hours; keep: Keep; night: boolean; n: { value: number }; light: PeopleLight }) {
  const { x, z, wide } = DOOR, h = 7.4, y = 1.25 + h / 2;
  const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
  const slab = (T: Twin, w: number, tall: number, px: number, py: number, pz: number, c: THREE.Color, more: Parameters<Twin["add"]>[3] = {}, d = 0.06) => T.add(new THREE.BoxGeometry(w, tall, d), c, at(px, py, pz), more);
  // What one sees through it: the lit inside, a rail, the far window.
  const inside = new Twin(o.hours), leaf = new Twin(o.hours);
  slab(inside, wide, h, x, y, z + 0.05, col("#6d5a45"), { glow: c3(1.5, 1.15, 0.65) });
  slab(inside, wide * 0.8, 2.6, x, 7.0, z + 0.09, col("#bfe0e6"), { glow: c3(0.35, 0.42, 0.6) });
  slab(inside, 0.12, h, x - 0.5, y, z + 0.13, col("#f0b84a"), { glow: c3(1.8, 1.3, 0.5) });
  slab(inside, wide, 0.25, x, 1.35, z + 0.16, col("#f0b84a"), {}, 0.2);
  const half = wide / 2;
  slab(leaf, half, h, 0, 0, 0, col("#1f8f95")), slab(leaf, half - 0.5, 4.2, 0, 1.1, 0.03, col("#27384a"), { glow: c3(1.9, 1.5, 0.95) });
  const open = inside.mesh(o.keep, o.n), left = leaf.mesh(o.keep, o.n), right = new THREE.Mesh(left.geometry, left.material);
  right.frustumCulled = false;
  o.tram.add(open, left, right);
  const figs = await CityFigures.of(LOOKS.map((look, i) => ({ look, x: 0, z: 900, turn: 0, pose: (["walk-phone", "walk-pockets", "walk", "walk-pockets", "walk", "walk"] as unknown as readonly FigurePose[])[i]! })), o.light, o.keep, o.night, true, o.rest ?? (() => undefined));
  o.group.add(figs.group);
  const steps = LOOKS.map(strideOf);
  // (With somebody in their way they wait, a moment: the tram doesn't.)
  const each = LOOKS.map((_, i) => new Patience((t) => { const p = riderAt(i, t); return p && p.z > DOOR.z + 1.5 ? p : null; }, 0, 3));
  return {
    tick(t: number) {
      const k = doorAt(t), e = k * k * (3 - 2 * k);
      open.visible = k > 0;
      left.position.set(x - half / 2 - e * (half - 0.15), y, z + 0.2);
      right.position.set(x + half / 2 + e * (half - 0.15), y, z + 0.2);
      LOOKS.forEach((_, i) => {
        const p = riderAt(i, each[i]!.time(t));
        if (!p) return figs.walker(i, 0, 900, 0, -1);
        figs.walker(i, p.x, p.z, p.turn, p.gone / (steps[i]! * (RIDERS[i]!.runs ? 1.5 : 1)), p.how);
        figs.lift(i, p.y);
        // (Who waits looks down the track, one after the other, longer the nearer it is; the one with the phone only at the last moment.)
        const at = ((t % ROUND) + ROUND) % ROUND, long = at > 22 ? 0.75 : 0.32, u = (at * 0.19 + i * 0.37) % 1;
        const toTrack = p.how > 0.02 ? 0 : i === 0 && at < 28 ? 0 : Math.min(1, Math.max(0, Math.min(u * 6, (long - u) * 6)));
        const round = Math.atan2(Math.sin(-Math.PI / 2 - p.turn), Math.cos(-Math.PI / 2 - p.turn));
        figs.glance(i, Math.max(-1.15, Math.min(1.15, round)) * toTrack);
      });
    },
    movers: (_t: number): [number, number][] => RIDERS.flatMap((_, i) => { const p = riderAt(i, each[i]!.now); return p && p.z > DOOR.z ? [[p.x, p.z] as [number, number]] : []; }),
  };
}
