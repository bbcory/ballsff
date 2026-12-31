import { expect, it } from "vitest";
import { NightEnd, type Man } from "./night-end";
import { backFor, besideCard, parkEye } from "./park-end";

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
it("no loser walks between the picture and the one who won, wherever he stands as it ends", () => {
  for (const [lx, lz] of [[0, 26], [3, 25], [-3, 24], [1, 22], [6, 20], [-1, 30]] as const) {
    const m = [{ id: "w", x: 0, z: 20, tall: 6.5, wt: 210, free: true, won: true }, { id: `l${lx}${lz}`, x: lx, z: lz, tall: 6.5, wt: 210, free: true, won: false }] as Man[];
    const make = () => new NightEnd(m, { won: 0, me: "w", hero: "w", big: true, down: true }, 94, () => true, () => 1.5, () => undefined), end = make();
    end.step(m, 1 / 60);
    const { at: eye, look } = parkEye(end, make(), m, [0, 66]), far = Math.hypot(eye[0] - look[0], eye[2] - look[2]), [ux, uz] = [(eye[0] - look[0]) / far, (eye[2] - look[2]) / far];
    expect(uz).toBeGreaterThan(0.29);
    for (let t = 0; t < 4; t += 1 / 60) {
      const d = end.step(m, 1 / 60)[1]!, [px, pz] = [m[1]!.x + d.x - look[0], m[1]!.z + d.z - look[2]], along = px * ux + pz * uz;
      if (t > 0.9 && along > 1) expect(Math.abs(px * uz - pz * ux), `${lx},${lz} at ${t.toFixed(1)}`).toBeGreaterThan(1.8);
    }
  }
});
it("three or five winners all stand in what the card leaves free", () => {
  for (const n of [3, 5])
    for (const shove of [0, 1, 2, 3]) {
      const m = men(n).map((o, i) => ({ ...o, x: o.x + ((i * 7 + shove * 5) % 9) - 4, z: o.z + ((i * 5 + shove * 3) % 11) - 5 })), make = () => new NightEnd(m, { won: 0, me: "m0", hero: "m0", big: true, down: true }, 94, () => true, () => 1.5, () => undefined), end = make();
      let d = end.step(m, 1 / 60);
      const { at: eye, look } = parkEye(end, make(), m, [0, 66]), far = Math.hypot(eye[0] - look[0], eye[2] - look[2]), [ux, uz] = [(eye[0] - look[0]) / far, (eye[2] - look[2]) / far];
      for (let i = 0; i < 60 * 4; i++) d = end.step(m, 1 / 60);
      for (let i = 0; i < n; i++) {
        const [px, pz] = [m[i]!.x + d[i]!.x - look[0], m[i]!.z + d[i]!.z - look[2]], deep = far - (px * ux + pz * uz);
        expect((Math.abs(px * uz - pz * ux) + 1.4) / (deep * Math.tan((25 * Math.PI) / 180)), `${n} ${shove} ${i}`).toBeLessThan(0.66);
      }
    }
});
it("they stand in the middle of what the card leaves", () => expect([besideCard(0, 844), besideCard(281, 843), besideCard(900, 844)].map((v) => +v.toFixed(3))).toEqual([0, 0.167, 0.225]));
