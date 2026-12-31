import { expect, it } from "vitest";
import { NightEnd, type Man } from "./night-end";
import { backFor, besideCard } from "./park-end";

const men = (n: number): Man[] => Array.from({ length: n * 2 }, (_, i) => ({ id: `m${i}`, x: -8 + i * 3, z: 14 + (i % 3) * 6, tall: 6.5, wt: 210, free: true, won: i < n }) as Man);
it("one winner, three or five: they come together, nobody stands in another, and the picture ends near them", () => {
  // (Two who bump chests are a foot and a half apart, hips to hips.)
  for (const n of [1, 3, 5]) {
    const m = men(n), end = new NightEnd(m, { won: 0, me: "m0", hero: "m0", big: true, down: true }, 94, () => true, () => 1.5, () => undefined);
    let at = end.step(m, 1 / 60);
    for (let i = 0; i < 60 * 5; i++) at = end.step(m, 1 / 60);
    const p = m.map((o, i) => [o.x + at[i]!.x, o.z + at[i]!.z] as const), won = p.slice(0, n);
    p.forEach((a, i) => p.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `${n}`).toBeGreaterThan(1.5)));
    for (const w of won) expect(Math.hypot(w[0] - won[0]![0], w[1] - won[0]![1])).toBeLessThan(11);
    const { at: eye, look } = end.seen([0, 70], backFor(n)), far = Math.hypot(eye[0] - look[0], eye[2] - look[2]);
    expect(far).toBeGreaterThan(18), expect(far).toBeLessThan(34);
  }
});
it("they stand in the middle of what the card leaves", () => expect([besideCard(0, 844), besideCard(281, 843), besideCard(900, 844)].map((v) => +v.toFixed(3))).toEqual([0, 0.167, 0.225]));
