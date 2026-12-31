import { describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { campMove, decidedGame, door, jobOpen, looked, WIN_JOB, winJobNew } from "./win-job";

describe("winning the job in one season", () => {
  it("is off until it is switched on, and never in the old look", () => {
    forceArcade(true);
    expect(winJobNew()).toBe(false);
    WIN_JOB.on = true;
    expect(winJobNew()).toBe(true);
    forceArcade(false);
    expect(winJobNew()).toBe(false);
    WIN_JOB.on = false;
  });
  it("camp moves a five-star one or two places, a three-star one or none", () => {
    const moves = (stars: number) => new Set(Array.from({ length: 200 }, (_, i) => campMove(i, "ALA", 2027, stars)));
    expect([...moves(5)].sort()).toEqual([1, 2]);
    expect([...moves(3)].sort()).toEqual([0, 1]);
  });
  it("the man ahead is out some seasons and not most, more often for a bigger name", () => {
    const share = (stars: number) => Array.from({ length: 2000 }, (_, i) => door(i, "OSU", 2027, stars)).filter(Boolean).length / 2000;
    expect(share(5)).toBeGreaterThan(0.28);
    expect(share(5)).toBeLessThan(0.42);
    expect(share(3)).toBeLessThan(share(4));
    expect([decidedGame(80, 60), decidedGame(72, 66)]).toEqual([true, false]);
  });
});

describe("at a big school", () => {
  const share = (stars: number, strength: number) => Array.from({ length: 2000 }, (_, i) => looked(i, "OSU", 2027, stars, strength)).filter(Boolean).length / 2000;
  it("the stars decide how often the coach looks at the backup at all", () => {
    expect([share(3, 70), share(5, 70)]).toEqual([1, 1]);
    expect(share(5, 96)).toBeGreaterThan(0.75);
    expect(share(4, 96)).toBeGreaterThan(0.38);
    expect(share(4, 96)).toBeLessThan(0.52);
    expect(share(3, 96)).toBeLessThan(0.18);
  });
  it("only a career that signed with the switch on has it", () => {
    forceArcade(true);
    WIN_JOB.on = true;
    expect([jobOpen({ short: true }), jobOpen({ short: true, came: {} }), jobOpen({ short: true, came: { job: true } })]).toEqual([false, false, true]);
    WIN_JOB.on = false;
    forceArcade(false);
  });
});
