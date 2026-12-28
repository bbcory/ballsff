import { describe, expect, it } from "vitest";
import { backOf, camOf } from "./you-walk";
import { BOUNDS, BOXES, free, POSTS, SEAT } from "./walk-map";

/** Where a point of the street lands in the picture of a phone lying down (874 x 402, 38 degrees high): -1..1 is inside. */
function seen(c: { from: number[]; to: number[] }, p: number[]): { u: number; v: number; z: number } {
  const sub = (a: number[], b: number[]) => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const unit = (a: number[]) => a.map((n) => n / Math.hypot(...a));
  const f = unit(sub(c.to, c.from)), r = unit([-f[2]!, 0, f[0]!]), up = [r[1]! * f[2]! - r[2]! * f[1]!, r[2]! * f[0]! - r[0]! * f[2]!, r[0]! * f[1]! - r[1]! * f[0]!];
  const d = sub(p, c.from), z = dot(d, f), t = Math.tan((19 * Math.PI) / 180);
  return { u: dot(d, r) / (z * t * (874 / 402)), v: dot(d, up) / (z * t), z };
}
/** Along every wall, box and palm of Coral Street. */
function spots(): [number, number][] {
  const out: [number, number][] = [];
  for (let x = BOUNDS.x0; x <= BOUNDS.x1; x += 1.4)
    for (let z = BOUNDS.z0; z <= BOUNDS.z1; z += 2.3) {
      if (!free(x, z)) continue;
      const near =
        x < BOUNDS.x0 + 3 || x > BOUNDS.x1 - 3 || z < BOUNDS.z0 + 3 || z > BOUNDS.z1 - 3 ||
        BOXES.some((b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < 2.5) ||
        POSTS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 2.5);
      if (near) out.push([x, z]);
    }
  return out;
}
describe("the camera on Coral Street", () => {
  it("has his head and feet in the picture along every wall and palm, turned any of eight ways", () => {
    const lost: string[] = [];
    for (const [x, z] of spots())
      for (let i = 0; i < 8; i++) {
        const yaw = (i * Math.PI) / 4, c = camOf(x, 0, z, yaw, 0, backOf(x, z, yaw, SEAT), SEAT);
        for (const [what, y] of [["head", 6.4], ["feet", 0]] as const) {
          const s = seen(c, [x, y, z]);
          if (s.z < 1 || Math.abs(s.u) > 0.97 || Math.abs(s.v) > 0.99) lost.push(`${what} at ${x.toFixed(1)},${z.toFixed(1)} turned ${i * 45}: u ${s.u.toFixed(2)} v ${s.v.toFixed(2)} from ${c.from.map((n) => n.toFixed(0))}`);
        }
        // (And never inside the tram, which comes along its lane beyond the top of the street.)
        expect(c.from[2]).toBeGreaterThan(-79);
      }
    expect(lost.slice(0, 12), `${lost.length} lost`).toEqual([]);
  });
});
describe("never a wall's inside, never straight down", () => {
  it("keeps off the shop fronts, at arm's length or more, at no more than 50 degrees", () => {
    const bad: string[] = [];
    for (const [x, z] of spots())
      for (let i = 0; i < 8; i++) {
        const yaw = (i * Math.PI) / 4, c = camOf(x, 0, z, yaw, 0, backOf(x, z, yaw, SEAT), SEAT);
        const h = Math.hypot(x - c.from[0], z - c.from[2]), steep = (Math.atan2(c.from[1] - 3.3, h) * 180) / Math.PI;
        if (c.from[0] < BOUNDS.x0 + 3.9 || h < 5 || steep > 51) bad.push(`${x.toFixed(1)},${z.toFixed(1)} turned ${i * 45}: h ${h.toFixed(1)} steep ${steep.toFixed(0)} from ${c.from.map((n) => n.toFixed(0))}`);
      }
    expect(bad.slice(0, 10), `${bad.length} bad`).toEqual([]);
  });
});
describe("what stands between", () => {
  it("never has a palm or a lamp near the lens, over all of him", () => {
    const hidden: string[] = [];
    for (const [x, z] of spots())
      for (let i = 0; i < 8; i++) {
        const yaw = (i * Math.PI) / 4, c = camOf(x, 0, z, yaw, 0, backOf(x, z, yaw, SEAT), SEAT);
        const [cx, , cz] = c.from, len = Math.hypot(x - cx, z - cz);
        // (A pole or a trunk hides all of him only when it is as wide in the picture as he is: near the lens. The hydrant is knee high.)
        for (const p of POSTS.filter((o) => o.name !== "the hydrant")) {
          const k = ((p.x - cx) * (x - cx) + (p.z - cz) * (z - cz)) / (len * len);
          if (k <= 0 || k * len > len - 2) continue;
          // (Half a trunk, half a foot; half of him, a foot.)
          if (k < 0.35 && Math.hypot(p.x - cx - (x - cx) * k, p.z - cz - (z - cz) * k) < 0.55) hidden.push(`${p.name} at ${p.x},${p.z}: him ${x.toFixed(1)},${z.toFixed(1)} turned ${i * 45}`);
        }
      }
    // (One known: by the lamp at (-13, 4) every other place is worse.)
    expect(hidden.length, hidden.slice(0, 12).join("; ")).toBeLessThanOrEqual(1);
  });
});
