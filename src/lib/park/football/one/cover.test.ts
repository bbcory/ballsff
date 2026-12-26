import { describe, expect, it } from "vitest";
import { countAgain, countBall, newCount } from "./count";
import { factsOf } from "./facts";
import { coverUndone, type CoverSeen, coverWord } from "./first-cover";
import { goAfter, lights, MOST, newGo, nextBall, pointsOf } from "./go";
import { bestOne, keepOne } from "./kept";

const cover = true;
describe("ONE ON ONE, the corner's points", () => {
  it("a hand on it, an interception, taking it back; perfect doubles; the most is what a catch can be", () => {
    expect(pointsOf({ kind: "knocked", cover })).toBe(2);
    expect(pointsOf({ kind: "picked", cover })).toBe(3);
    expect(pointsOf({ kind: "picked", cover, td: true })).toBe(5);
    expect(pointsOf({ kind: "picked", cover, td: true, perfect: true })).toBe(MOST.ball);
    expect(pointsOf({ kind: "caught", cover, stopped: true })).toBe(1);
    expect(pointsOf({ kind: "caught", cover })).toBe(0);
    expect(pointsOf({ kind: "missed", cover })).toBe(1);
    // (And the other side's are what they were.)
    expect(pointsOf({ kind: "knocked" })).toBe(0);
    expect(pointsOf({ kind: "caught", over: true, td: true, perfect: true })).toBe(10);
  });
  it("reads a ball only when the run after it is over", () => {
    const end = { kind: "picked" as const, perfect: false };
    expect(factsOf({ mode: "corner", end, ran: null, ready: false })).toBeNull();
    expect(factsOf({ mode: "corner", end, ran: { td: true, yards: 22 } })).toMatchObject({ kind: "picked", td: true, cover: true });
    const caught = { kind: "caught" as const };
    expect(factsOf({ mode: "corner", end: caught, ran: { td: false, yards: 3 } })).toMatchObject({ stopped: true });
    expect(factsOf({ mode: "corner", end: caught, ran: { td: false, yards: 9 } })).toMatchObject({ stopped: false });
    // (The receiver's touchdown is not his.)
    expect(pointsOf(factsOf({ mode: "corner", end: caught, ran: { td: true, yards: 20 } })!)).toBe(0);
  });
  it("meets each of the four breaks once in a go, not always in the same order", () => {
    const orders = Array.from({ length: 6 }, (_, n) => {
      let g = newGo();
      const seen: string[] = [];
      for (let b = nextBall(g, n, true); b; b = nextBall(g, n, true)) seen.push(b.breaks!), expect(b.mode).toBe("corner"), (g = goAfter(g, { kind: "knocked", cover }));
      expect(new Set(seen).size).toBe(4);
      return seen.join();
    });
    expect(new Set(orders).size).toBeGreaterThan(2);
    expect(nextBall(newGo(), 0)!.breaks).toBeUndefined();
  });
  it("counts each ball once and keeps a best of its own", () => {
    const c = newCount(), end = { kind: "knocked" as const };
    expect(countBall(c, { mode: "corner", end })).toBeTruthy();
    expect(countBall(c, { mode: "corner", end })).toBeNull();
    expect(lights(c.go)[0]).toBe("catch");
    countAgain(c);
    expect(c.go.balls.length).toBe(0);
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    keepOne(9, s, true);
    expect([bestOne(s, true), bestOne(s)]).toEqual([9, 0]);
  });
  it("his first words come when they are due and go when he has done it", () => {
    const done = coverUndone(), s: CoverSeen = { phase: "live", flying: false, end: null, me: { id: "me", x: 0, y: 0, leap: null }, free: { t: 0, held: null, ball: null }, carry: null };
    expect(coverWord(s, done)).toBe("stay");
    const flies = { ...s, flying: true, free: { t: 1, held: null, ball: { aim: { x: 0, y: 1, t: 1.4 } } } };
    expect(coverWord(flies, done)).toBe("jump");
    expect(coverWord({ ...flies, me: { ...s.me, leap: { kind: "jump" } } }, done)).toBeNull();
    expect(coverWord(flies, done)).toBeNull();
    expect(coverWord({ ...s, end: {}, free: { ...s.free, held: "me" }, carry: { yards: 1, over: null } }, done)).toBe("back");
    expect(coverWord({ ...s, end: {}, free: { ...s.free, held: "wr" }, carry: { yards: 1, over: null } }, done)).toBe("stop");
  });
});
