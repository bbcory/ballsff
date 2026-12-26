import { describe, expect, it } from "vitest";
import { Keen } from "./keen";

/** He is turned right round, `face` a step at most, 60 steps a second, on a phone that shows `fps` pictures. After how long the picture hurries (seconds), and for how long; null: never. */
function seen(face: number, fps: number, o: { hang?: number; from?: number; jump?: boolean; blind?: boolean } = {}) {
  const k = new Keen();
  let [n, dir, t, first, last] = [100, o.from ?? 0, 0, -1, -1];
  const end = dir + Math.PI * 0.99;
  k.step(dir, n, 1 / fps, true);
  for (let i = 0; i < fps; i++) {
    const dt = o.hang && i === 1 ? o.hang : 1 / fps;
    t += dt;
    for (; n < 100 + Math.floor(t * 60 + 1e-6); n++) dir = o.jump ? end : Math.min(end, dir + face);
    if (k.step(dir, o.blind ? undefined : n, dt, true)) {
      if (first < 0) first = t;
      last = t;
    }
  }
  return first < 0 ? null : { first, last };
}

describe("the picture keeps up with a fast turn", () => {
  it("at 30, 45, 60, 90 and 120 pictures a second, as the park turns him and as its B does", () => {
    for (const face of [0.36, Math.PI / 7.2]) for (const fps of [30, 45, 60, 90, 120]) {
      const s = seen(face, fps);
      expect(s, `${face.toFixed(2)} at ${fps}`).not.toBeNull();
      expect(s!.first, `${face.toFixed(2)} at ${fps}`).toBeLessThan(0.07);
      // (Until he is round, and it ends.)
      expect(s!.last).toBeGreaterThan(Math.PI / face / 60);
      expect(s!.last).toBeLessThan(0.5);
    }
  });
  it("on a phone that hangs for a moment in the middle of it, and wherever he was looking", () => {
    expect(seen(0.36, 60, { hang: 0.08 })!.first).toBeLessThan(0.11);
    for (const from of [-3, -1.5, 1.5, 3, 9]) expect(seen(0.36, 30, { from })!.first).toBeLessThan(0.07);
  });
  it("leaves everybody else alone, and the floor changing ends", () => {
    for (const fps of [30, 45, 60, 90, 120]) {
      expect(seen(0.22, fps), `${fps}`).toBeNull();
      expect(seen(0, fps, { jump: true }), `${fps}`).toBeNull();
    }
    expect(seen(0.22, 60, { hang: 0.08 })).toBeNull();
  });
  it("not while he may not", () => {
    const k = new Keen();
    k.step(0, 1, 1 / 60, true);
    expect(k.step(0.36, 2, 1 / 60, false)).toBe(false);
  });
});
