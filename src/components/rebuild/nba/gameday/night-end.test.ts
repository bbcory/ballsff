import { describe, expect, it } from "vitest";
import { type Ending, type Man, NightEnd } from "./night-end";

const men = (us: 0 | 1, seed = 0): Man[] =>
  Array.from({ length: 10 }, (_, i) => ({ x: ((i * 7 + seed * 3) % 40) - 20, z: 5 + ((i * 11 + seed * 5) % 36), tall: 6.5, wt: 210, free: true, won: (i < 5 ? 0 : 1) === us, id: `p${i}` }));
/** Two and a half seconds of it. */
function play(m: Man[], end: Ending) {
  const did: [number, string][] = [];
  const n = new NightEnd(m, end, 94, () => true, () => 1.1, (i, id) => void did.push([i, id]));
  let at = n.step(m, 0);
  let fast = 0;
  for (let k = 0; k < 150; k++) {
    at = n.step(m, 1 / 60);
    fast = Math.max(fast, ...at.map((d) => Math.hypot(d.vx, d.vz)));
  }
  return { did, fast, at, spot: (i: number) => [m[i]!.x + at[i]!.x, m[i]!.z + at[i]!.z] as const, cam: n.seen([0, 60]) };
}

describe("the last horn of a career game", () => {
  it("won: they come to him, two of them do something together, and nobody of the others is glad", () => {
    for (let s = 0; s < 12; s++)
      for (const big of [false, true]) {
        const m = men(0, s);
        const r = play(m, { won: 0, me: "p1", hero: "p1", big });
        const [x, z] = r.spot(1);
        for (let i = 0; i < 5; i++) expect(Math.hypot(r.spot(i)[0] - x, r.spot(i)[1] - z)).toBeLessThan(Math.max(6.5, Math.hypot(m[i]!.x - m[1]!.x, m[i]!.z - m[1]!.z) - 6));
        expect(new Set(r.did.map(([i]) => i))).toEqual(new Set([0, 1, 2, 3, 4]));
        const first = r.did.find(([i]) => i === 1)![1];
        expect(r.did.filter(([, id]) => id === first).length).toBeGreaterThan(1);
        // Nobody is thrown across the floor, and nobody ends up inside another man.
        expect(r.fast).toBeLessThan(24);
        for (let i = 0; i < 5; i++) for (let k = 0; k < i; k++) expect(Math.hypot(r.spot(i)[0] - r.spot(k)[0], r.spot(i)[1] - r.spot(k)[1])).toBeGreaterThan(1.6);
        expect(r.cam.at.every(Number.isFinite)).toBe(true);
      }
  });
  it("lost: he stays where he is, and only the two who won it come together", () => {
    const m = men(1);
    const r = play(m, { won: 1, me: "p1", hero: "p7", big: true });
    expect(Math.hypot(r.at[1]!.x, r.at[1]!.z)).toBeLessThan(0.01);
    expect(r.did.filter(([i]) => i === 1).every(([, id]) => id === "e_down" || id === "e_clap")).toBe(true);
    expect(r.did.filter(([i]) => i !== 1 && i < 5)).toEqual([]);
    expect([0, 2, 3, 4].every((i) => Math.hypot(r.at[i]!.x, r.at[i]!.z) > 1)).toBe(true);
  });
});
