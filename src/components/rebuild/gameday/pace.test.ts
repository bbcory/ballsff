import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { calmNow, Crawl, HOLDS, keepEdges, NEAR, nearMan, Pace, TIERS } from "./pace";

/** Runs a made-up phone for `secs`: `ms(level)` is how long it takes to draw one picture at that level. */
const run = (ms: (level: number) => number, secs: number, p = new Pace()) => {
  let now = 0;
  const seen: number[] = [];
  while (now < secs * 1000) {
    now += ms(p.level);
    const c = p.tick(now);
    if (c !== null) seen.push(c);
  }
  return { level: p.level, seen };
};

describe("the picture levels", () => {
  it("how slow it is while it loads doesn't count, and a slow phone still comes down after it", () => {
    const p = new Pace();
    let now = 0;
    for (let i = 0; i < 200; i++) (now += 90), p.skip(), expect(p.level).toBe(0);
    for (let i = 0; i < 1200; i++) (now += 16.7), expect(p.tick(now)).toBeNull();
    for (let i = 0; i < 400; i++) (now += 30), p.tick(now);
    expect(p.level).toBeGreaterThan(0);
  });
  it("a fast phone keeps everything", () => {
    expect(run(() => 16.7, 60).seen).toEqual([]);
    expect(run(() => 8.4, 30).seen).toEqual([]);
  });
  it("a slower phone comes down until it is smooth, and stops there", () => {
    expect(run((l) => [30, 24, 16.7, 16.7][l]!, 60).level).toBe(2);
    expect(run((l) => [26, 16.7, 16.7, 16.7][l]!, 60).level).toBe(1);
  });
  it("a very slow one ends on the lightest picture within ten seconds", () => {
    expect(run(() => 55, 10).level).toBe(TIERS.length - 1);
  });
  it("a phone that can barely draw it at all still comes down", () => {
    expect(run(() => 400, 60).level).toBe(TIERS.length - 1);
  });
  it("Low Power Mode (30 a second whatever is drawn) doesn't cost it the picture", () => {
    const r = run(() => 33.3, 60);
    expect(r.seen).toEqual([]);
  });
  it("just as even, but fast while nothing was drawn: that one is slow, and gets the lighter picture that helps", () => {
    const p = new Pace();
    for (let i = 0; i < 60; i++) p.skip(i * 16.7);
    expect(run((l) => (l < 2 ? 33.3 : 16.7), 60, p).level).toBeGreaterThan(0);
  });
  it("one hitch, or a phone call, changes nothing", () => {
    let k = 0;
    expect(run(() => (++k % 200 === 0 ? 120 : k % 900 === 0 ? 4000 : 16.7), 60).seen).toEqual([]);
  });
  it("every level is lighter than the one before it", () => {
    for (let i = 1; i < TIERS.length; i++) {
      const [a, b] = [TIERS[i - 1]!, TIERS[i]!];
      expect(b.pixels).toBeLessThan(a.pixels);
      expect(b.edges).toBeLessThanOrEqual(a.edges);
      expect(b.shadow).toBeLessThanOrEqual(a.shadow);
      expect(b.glow).toBeLessThanOrEqual(a.glow);
    }
  });
  it("a new level waits for a quiet moment, but not for ever", () => {
    expect(["pre", "motion", "live", "air", "run", "ret"].map((p) => calmNow(p, 0, 1))).toEqual([true, false, false, false, false, false]);
    expect([calmNow("done", 0.2, 1), calmNow("done", 0.6, 1), calmNow("live", 0, HOLDS + 0.1)]).toEqual([false, true, true]);
  });
  it("a phone under 20 pictures a second for two seconds is not kept waiting", () => {
    const after = (ms: (i: number) => number, secs: number) => {
      const c = new Crawl();
      let now = 0;
      for (let i = 0; now < secs * 1000; i++) if (c.tick((now += ms(i)))) return now / 1000;
      return null;
    };
    const slow = after(() => 60, 10)!;
    expect(slow).toBeGreaterThan(1.9);
    expect(slow).toBeLessThan(2.3);
    // (Now and then a quick one in between.)
    expect(after((i) => (i % 5 ? 80 : 20), 10)).toBeLessThan(3.5);
    // (At 30 a second, one hitch at a snap, a phone call: it waits for the huddle.)
    expect([after(() => 33, 20), after((i) => (i % 60 ? 17 : 250), 20), after((i) => (i % 100 ? 17 : 5000), 60)]).toEqual([null, null, null]);
    expect([calmNow("live", 0, 0, true), calmNow("live", 0, 0, false)]).toEqual([true, false]);
  });
});

describe("the finer men the camera sits behind", () => {
  const line = ["QB", "RB", "OL0", "OL1", "OL2", "OL3", "OL4", "WR0"];
  const at = (level: number) => line.filter((r) => nearMan("o", r, level));
  beforeAll(() => forceArcade(true));
  afterAll(() => forceArcade(false));
  it("with the new look off nobody is drawn finer, whatever the phone", () => {
    forceArcade(false);
    for (const level of [0, 1, 2, 3]) expect(at(level)).toEqual([]);
    forceArcade(true);
  });
  it("six on a phone that keeps up, three when it slows, none below that", () => {
    expect(at(0)).toEqual(["QB", "RB", "OL0", "OL1", "OL2", "OL3"]);
    expect(at(1)).toEqual(["QB", "RB", "OL2"]);
    expect([at(2), at(3)]).toEqual([[], []]);
    expect(TIERS.length).toBe(NEAR.men.length);
  });
  it("never the defense, and nobody with the switch off", () => {
    expect(nearMan("d", "QB", 0)).toBe(false);
    NEAR.on = false;
    expect(at(0)).toEqual([]);
    NEAR.on = true;
  });
});
it("a lighter picture keeps the smooth edges it began with, and is the same one every time", () => {
  const light = keepEdges(TIERS[3]!, 4);
  expect(light).toEqual({ ...TIERS[3]!, edges: 4 });
  expect(keepEdges(TIERS[3]!, 4)).toBe(light);
  expect(keepEdges(TIERS[1]!, 4)).toBe(TIERS[1]);
});
