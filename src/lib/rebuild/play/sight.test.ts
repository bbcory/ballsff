import { describe, expect, it } from "vitest";
import { glance, GLANCE } from "./sight";

const me = { x: 20, y: 0, vx: 0, vy: 6, top: 9, stun: 0, side: "o" }, d = (x: number, y: number, o: object = {}) => ({ x, y, vx: 0, vy: 0, stun: 0, side: "d", ...o });
const deg = Math.PI / 180, best = (all: ReturnType<typeof d>[]) => [0, -20, 20, -40, 40, -60, 60].map((a) => [glance(me, all, a * deg).gain, a] as const).sort((a, b) => b[0] - a[0])[0]![1];
describe("the lane at a glance", () => {
  it("nobody there: straight ahead", () => expect(best([])).toBe(0));
  it("a man in front of him: around him, on the side where nobody is", () => {
    expect(best([d(20, 2.5), d(22, 2.5)])).toBeLessThan(0);
    expect(best([d(20, 2.5), d(18, 2.5)])).toBeGreaterThan(0);
  });
  it("it can be wrong: a man who stands still now counts as standing still, whatever he does next", () => expect(glance(me, [d(20, 9)], 0).gain).toBeCloseTo(glance(me, [], 0).gain));
  it("a man running into the lane closes it", () => expect(glance(me, [d(23, 3, { vx: -8 })], 0).gain).toBeLessThan(glance(me, [d(23, 3)], 0).gain));
  it("it sees less than half a second on", () => expect(GLANCE.secs).toBeLessThanOrEqual(0.5));
});
