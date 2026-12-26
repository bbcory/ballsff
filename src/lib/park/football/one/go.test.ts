import { describe, expect, it } from "vitest";
import { goAfter, goOver, goPoints, goScore, lights, MOST, newGo, nextBall, ONE, pointsOf, shortOf, type BallFacts } from "./go";
import { bestOne, keepOne, readBest } from "./kept";

const ball = (kind: BallFacts["kind"], more: Partial<BallFacts> = {}): BallFacts => ({ kind, ...more });

describe("ONE ON ONE: what a ball is worth", () => {
  it("a catch 1, over the corner 2, a touchdown 3 on top, a perfect jump doubles the whole ball", () => {
    expect(pointsOf(ball("caught"))).toBe(1);
    expect(pointsOf(ball("saved"))).toBe(1);
    expect(pointsOf(ball("caught", { over: true }))).toBe(2);
    expect(pointsOf(ball("caught", { perfect: true }))).toBe(2);
    expect(pointsOf(ball("caught", { over: true, perfect: true }))).toBe(4);
    expect(pointsOf(ball("caught", { td: true }))).toBe(4);
    expect(pointsOf(ball("caught", { over: true, td: true }))).toBe(5);
    expect(pointsOf(ball("caught", { perfect: true, td: true }))).toBe(8);
    expect(pointsOf(ball("caught", { over: true, perfect: true, td: true }))).toBe(MOST.ball);
    expect(MOST.ball).toBe(10);
    expect(MOST.go).toBe(40);
  });
  it("the corner's ball, a drop or a miss is nothing, whatever else is said of it", () => {
    for (const kind of ["picked", "knocked", "dropped", "missed"] as const) expect(pointsOf(ball(kind, { over: true, perfect: true, td: true }))).toBe(0);
  });
});

describe("ONE ON ONE: a go", () => {
  it("is four balls, then over, and takes no more", () => {
    let g = newGo();
    expect(goOver(g)).toBe(false);
    for (let i = 0; i < ONE.balls; i++) {
      expect(nextBall(g)).not.toBeNull();
      g = goAfter(g, ball(i % 2 ? "caught" : "knocked", { over: true }));
    }
    expect(goOver(g)).toBe(true);
    expect(nextBall(g)).toBeNull();
    expect(goScore(g)).toBe(4);
    expect(goAfter(g, ball("caught", { td: true }))).toBe(g);
    expect(goScore(newGo())).toBe(0);
  });
  it("says what each ball was worth, and how far short of his best a score is", () => {
    const g = goAfter(goAfter(goAfter(newGo(), ball("caught", { over: true, td: true })), ball("knocked")), ball("caught", { perfect: true }));
    expect(goPoints(g)).toEqual([5, 0, 2]);
    expect(goPoints(newGo())).toEqual([]);
    expect(shortOf(32, 35)).toBe(3);
    expect(shortOf(35, 35)).toBe(0);
    expect(shortOf(36, 35)).toBe(0);
    expect(shortOf(4, 0)).toBe(0);
  });
  it("has one light a ball, in order", () => {
    let g = newGo();
    expect(lights(g)).toEqual(["next", "next", "next", "next"]);
    g = goAfter(g, ball("caught"));
    g = goAfter(g, ball("picked"));
    g = goAfter(g, ball("caught", { over: true }));
    expect(lights(g)).toEqual(["catch", "none", "over", "next"]);
    g = goAfter(g, ball("saved", { over: true, td: true }));
    expect(lights(g)).toEqual(["catch", "none", "over", "td"]);
  });
  it("always has the corner on him, who is better the more points he has, and never past the most", () => {
    let g = newGo();
    const first = nextBall(g)!;
    expect(first.mode).toBe("covered");
    expect(first.level).toBe(ONE.level.first);
    g = goAfter(g, ball("caught", { over: true, perfect: true, td: true }));
    const second = nextBall(g)!;
    expect(second.level).toBeGreaterThan(first.level);
    expect(second.side).toBe(-first.side);
    g = goAfter(goAfter(g, ball("caught", { over: true, perfect: true, td: true })), ball("caught", { over: true, perfect: true, td: true }));
    expect(nextBall(g)!.level).toBeLessThanOrEqual(ONE.level.most);
    // (Another go doesn't begin with the same ball.)
    expect(nextBall(newGo(), 1)!.kind).not.toBe(nextBall(newGo(), 0)!.kind);
  });
});

describe("ONE ON ONE: the best score", () => {
  const phone = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  it("never goes down, and reads rubbish as 0", () => {
    const p = phone();
    expect(bestOne(p)).toBe(0);
    expect(keepOne(9, p)).toBe(9);
    expect(keepOne(4, p)).toBe(9);
    expect(bestOne(p)).toBe(9);
    expect(keepOne(12, p)).toBe(12);
    for (const x of ["x", -3, null, undefined, Number.NaN, {}]) expect(readBest(x)).toBe(0);
    expect(readBest("7.9")).toBe(7);
  });
  it("is this visit's on a phone that keeps nothing", () => {
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(bestOne(broken)).toBe(0);
    expect(keepOne(5, broken)).toBe(5);
    expect(keepOne(5, null)).toBe(5);
  });
});
