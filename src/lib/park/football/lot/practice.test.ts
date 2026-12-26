import { describe, expect, it } from "vitest";
import { LotPractice, PRACTICE } from "./practice";

/** A thumb that runs under the ball and takes it as it arrives. */
function play(p: LotPractice, balls: number) {
  let ends = 0, was = p.n, crash = "";
  for (let i = 0; i < 60 * 8 * balls && p.n <= balls; i++) {
    const { sim } = p;
    const me = sim.byId.get(p.me.id)!;
    const air = sim.ball.air;
    if (air) {
      sim.moveMe((air.x1 - me.x) / 3, (air.y1 - me.y) / 3);
      if (air.dur - air.t < 0.2) sim.grab();
    } else sim.moveMe(0, 0);
    try {
      p.step();
    } catch (e) {
      crash = (e as Error).message;
      break;
    }
    if (p.n !== was) (was = p.n), ends++;
  }
  return { ends, crash };
}
describe("park football, catch practice", () => {
  it("throws ball after ball without a stop, and a thumb that runs under them catches most", { timeout: 120_000 }, () => {
    const p = new LotPractice(3);
    const { ends, crash } = play(p, 12);
    expect(crash).toBe("");
    expect(ends).toBe(12);
    expect(p.best).toBeGreaterThanOrEqual(3);
  });
  it("is alone for six balls, then the corner is there and nothing else is on the field", { timeout: 120_000 }, () => {
    const p = new LotPractice(4);
    expect(p.covered).toBe(false);
    expect(p.sim.ents.length).toBe(2);
    play(p, PRACTICE.alone);
    expect(p.n).toBe(PRACTICE.alone + 1);
    expect(p.covered).toBe(true);
    expect(p.sim.ents.length).toBe(3);
  });
  it("is the same practice twice from the same seed and the same thumbs", { timeout: 120_000 }, () => {
    const [a, b] = [new LotPractice(9), new LotPractice(9)];
    play(a, 8);
    play(b, 8);
    expect([a.row, a.best, a.n]).toEqual([b.row, b.best, b.n]);
  });
});
