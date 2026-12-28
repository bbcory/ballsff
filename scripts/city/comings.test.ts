import { describe, expect, it } from "vitest";
import { Comings } from "./comings";

const crowd = (n: number) => {
  const c = new Comings(), is = Array.from({ length: n }, () => false);
  for (let i = 0; i < n; i++) c.add({ at: () => [[i * 10, 0, 0], [i * 10, 0, 50]], turn: (night) => void (is[i] = night) }, false);
  return { c, is };
};
describe("people of the hour", () => {
  it("come one at a time, and all of them in the end", () => {
    const { c, is } = crowd(4);
    c.tick(0.016, true, () => false);
    expect(is.filter(Boolean).length).toBe(1);
    for (let i = 0; i < 60; i++) c.tick(0.05, true, () => false);
    expect(is).toEqual([true, true, true, true]);
    expect(c.late(true)).toBe(0);
  });
  it("never while where they are, or where they will be, is in sight", () => {
    const { c, is } = crowd(3);
    // (He looks at the first one, and at the place the second will have.)
    for (let i = 0; i < 60; i++) c.tick(0.3, true, ([x, , z]) => (x === 0 && z === 0) || (x === 10 && z === 50));
    expect(is).toEqual([false, false, true]);
  });
  it("go back in the morning, and wait for whoever is busy", () => {
    let [busy, now] = [true, true];
    const c = new Comings();
    c.add({ at: () => [], turn: (n) => void (now = n), busy: () => busy }, true);
    c.tick(1, false, () => false);
    expect(now).toBe(true);
    busy = false;
    c.tick(1, false, () => false);
    expect(now).toBe(false);
  });
});
