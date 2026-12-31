/**
 * City · SOLE DOCTOR: the shoe on the bench, made of a few lofted shapes: its sole with the toe turned up, the upper, the padded collar at the
 * back with the tongue rising out of it, and laces crossing between them. Toe to -x. Its colours are the outfit's. No files, fetched with the room.
 */
import * as THREE from "three";
import type { Outfit } from "@/components/park/clothes/wear";

/** Along the shoe, from the toe to the back of the heel: [x, half width, how high the upper stands over the sole]. */
const LINE: readonly (readonly [number, number, number])[] = [
  [-1.1, 0.05, 0.04], [-1.03, 0.22, 0.17], [-0.88, 0.32, 0.25], [-0.7, 0.36, 0.29], [-0.45, 0.38, 0.33], [-0.2, 0.375, 0.42],
  [0.05, 0.37, 0.52], [0.28, 0.36, 0.6], [0.55, 0.355, 0.62], [0.8, 0.345, 0.62], [0.98, 0.31, 0.57], [1.07, 0.22, 0.45], [1.11, 0.05, 0.2],
];
const AROUND = 24, SOLE = 0.15, ROUND = 2.6;
/** The toe turns up a little. */
const lift = (x: number): number => Math.max(0, -0.55 - x) ** 2 * 0.55;
function at(x: number): [number, number] {
  let i = 1;
  while (i < LINE.length - 1 && LINE[i]![0] < x) i++;
  const [a, b] = [LINE[i - 1]!, LINE[i]!];
  const k = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/** The upper's height at a place across it: round over the top. */
function top(x: number, z: number): number {
  const [w, h] = at(x);
  return lift(x) + SOLE + h * Math.max(0, 1 - Math.abs(z / w) ** ROUND) ** (1 / ROUND);
}
/** Rings joined into a skin; `ring(x)` gives each station's points, closed. */
function loft(xs: number[], ring: (x: number) => [number, number][]): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [];
  for (const x of xs) for (const [y, z] of ring(x)) pos.push(x, y, z);
  const n = ring(xs[0]!).length;
  for (let s = 0; s < xs.length - 1; s++)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [s * n + i, s * n + ((i + 1) % n), (s + 1) * n + i, (s + 1) * n + ((i + 1) % n)];
      ix.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

export function soleShoe(o: Outfit, laced: boolean): { root: THREE.Group; dispose(): void } {
  const root = new THREE.Group(), made: { dispose(): void }[] = [];
  const add = (g: THREE.BufferGeometry, colour: string, rough = 0.55): THREE.Mesh => {
    const m = new THREE.MeshStandardMaterial({ color: colour, roughness: rough, side: THREE.DoubleSide });
    made.push(g, m);
    const mesh = new THREE.Mesh(g, m);
    root.add(mesh);
    return mesh;
  };
  const xs = LINE.map((p) => p[0]);
  // The sole: a thin band that follows the shoe's outline, a little proud of it.
  add(loft(xs, (x) => {
    const w = at(x)[0] * 1.07 + 0.01, y = lift(x);
    return [[y + SOLE + 0.01, -w], [y + SOLE + 0.01, w], [y + 0.04, w], [y, w * 0.86], [y, -w * 0.86], [y + 0.04, -w]];
  }), o.sole, 0.7);
  // The upper in three parts: the toe cap and the heel in the second colour.
  const upper = (from: number, to: number, colour: string) =>
    add(loft([from, ...xs.filter((x) => x > from && x < to), to], (x) =>
      Array.from({ length: AROUND + 1 }, (_, i): [number, number] => {
        const z = -at(x)[0] * Math.cos((i / AROUND) * Math.PI);
        return [top(x, z), z];
      })), colour);
  upper(-1.1, -0.66, o.shoeB);
  upper(-0.66, 0.82, o.shoe);
  upper(0.82, 1.11, o.shoeB);
  // The ankle: a dark opening at the back with a padded collar standing up round it.
  const tall = o.shoes === "hightop" || o.shoes === "boots" ? 0.28 : 0;
  const mouth = 0.62, up = lift(mouth) + SOLE + 0.62 + tall;
  if (tall) add(new THREE.CylinderGeometry(1, 1, tall, 28, 1, true), o.shoe).position.set(mouth, up - tall / 2, 0), root.children.at(-1)!.scale.set(0.36, 1, 0.29);
  const hole = add(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), "#241e1a", 0.9);
  hole.scale.set(0.34, 1, 0.24);
  hole.position.set(mouth, up + 0.012, 0);
  const collar = add(new THREE.TorusGeometry(1, 0.26, 12, 36).rotateX(Math.PI / 2), o.shoeB, 0.8);
  collar.scale.set(0.33, 0.34, 0.25);
  collar.position.set(mouth, up + 0.035, 0);
  // The tongue rises out of the front of the opening.
  const tongue = add(new THREE.CapsuleGeometry(0.17, 0.3, 6, 16), o.shoe, 0.8);
  tongue.scale.set(0.34, 1, 1);
  tongue.rotation.z = 0.5;
  tongue.position.set(0.24, up + 0.05, 0);
  // Four thin crossings between the toe and the opening, lying on the upper.
  if (laced) {
    const colour = o.lace ?? o.soleMade ?? o.sole;
    for (let k = 0; k < 4; k++) {
      const x = -0.4 + k * 0.16;
      for (const way of [1, -1]) {
        const path = Array.from({ length: 7 }, (_, i) => {
          const t = i / 6, px = x + 0.15 * t, z = way * at(px)[0] * 0.62 * (2 * t - 1);
          return new THREE.Vector3(px, top(px, z) + 0.022, z);
        });
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 16, 0.022, 8), colour, 0.8);
      }
    }
  }
  return { root, dispose: () => made.forEach((m) => m.dispose()) };
}
