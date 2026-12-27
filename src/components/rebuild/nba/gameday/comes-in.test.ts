import { describe, expect, it } from "vitest";
import type { Ent } from "@/lib/rebuild/nba/play/sim";
import { COMES, ComesIn, togo } from "./comes-in";

const him = { x: 27, y: 28, vx: 0, vy: 0 } as Ent;
describe("the next man comes in", () => {
  it("is on his spot with time left to stand there, and never faster than he can run", () => {
    expect(togo(0)).toBe(1);
    expect(togo(COMES.way)).toBe(0);
    const c = new ComesIn();
    let far = 99;
    for (let t = 0; t <= COMES.secs; t += 1 / 60) {
      const e = c.step(t / COMES.secs, him, 1 / 60, true)!;
      expect(Math.abs(e.x - him.x)).toBeLessThanOrEqual(far);
      expect(Math.abs(e.vx)).toBeLessThan(26);
      far = Math.abs(e.x - him.x);
    }
    expect(far).toBe(0);
  });
  it("without the ball he comes from under the basket, not past his man", () => {
    const e = new ComesIn().step(0, him, 1 / 60, false)!;
    expect([e.x, e.y]).toEqual([him.x, him.y - COMES.from]);
  });
  it("a tap has him there at once, without a jump, and then it is over", () => {
    const c = new ComesIn();
    let at = c.step(0.1, him, 1 / 60, true)!.x, n = 0;
    for (; n < 60; n++) {
      const e = c.step(null, him, 1 / 60, true);
      if (!e) break;
      expect(Math.abs(e.x - at)).toBeLessThan(2);
      at = e.x;
    }
    expect(n).toBeLessThan(25);
    expect(c.step(null, him, 1 / 60, true)).toBeNull();
  });
});
