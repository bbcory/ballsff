import { afterEach, describe, expect, it } from "vitest";
import { glance, GLANCE, LANE, LaneFinder, STEADY } from "./sight";

const me = { x: 20, y: 0, vx: 0, vy: 6, top: 9, stun: 0, side: "o" }, d = (x: number, y: number, o: object = {}) => ({ x, y, vx: 0, vy: 0, stun: 0, side: "d", ...o });
const deg = Math.PI / 180, best = (all: ReturnType<typeof d>[]) => [0, -20, 20, -40, 40, -60, 60].map((a) => [glance(me, all, a * deg).gain, a] as const).sort((a, b) => b[0] - a[0])[0]![1];
const kept = LANE.honest;
afterEach(() => void (LANE.honest = kept));
describe("the lane at a glance", () => {
  it("nobody there: straight ahead", () => expect(best([])).toBe(0));
  it("a man in front of him: around him, on the side where nobody is", () => {
    expect(best([d(20, 2.5), d(22, 2.5)])).toBeLessThan(0);
    expect(best([d(20, 2.5), d(18, 2.5)])).toBeGreaterThan(0);
  });
  it("it can be wrong: a man who stands still now counts as standing still, whatever he does next", () => expect(glance(me, [d(20, 9)], 0).gain).toBeCloseTo(glance(me, [], 0).gain));
  it("a man running into the lane closes it", () => expect(glance(me, [d(23, 3, { vx: -8 })], 0).gain).toBeLessThan(glance(me, [d(23, 3)], 0).gain));
  it("he stays with a lane for a while when another looks better, and leaves it as soon as somebody stands in it", () => {
    LANE.honest = true;
    /** He gets a lane, and at once another man is `y` yards on in it: seconds until the light goes elsewhere. */
    const swings = (y: number) => {
      const f = new LaneFinder(), him = { ...me, vy: 0, id: "me" }, men = [d(23, 3.2)], sim = { t: 0, byId: new Map([["me", him]]), ents: men, o: { guess: true } };
      let from = -1, was = 0;
      for (let i = 0; i < 120; i++) {
        sim.t = i / 30;
        f.look(sim as never, "me", 40);
        if (from < 0 && f.lane) (from = sim.t), (was = f.lane.a), men.push(d(him.x + Math.sin(was) * y, him.y + Math.cos(was) * y));
        else if (from >= 0 && f.lane!.a !== was) return sim.t - from;
      }
      return 99;
    };
    const [near, far] = [swings(1.15), swings(2.6)];
    expect(near).toBeLessThan(STEADY.secs - 0.1);
    expect(far).toBeGreaterThanOrEqual(STEADY.secs - 0.05);
    expect(far).toBeLessThan(1.2);
  });
  it("it sees less than half a second on", () => expect(GLANCE.secs).toBeLessThanOrEqual(0.5));
});
