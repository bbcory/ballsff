import { afterAll, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { campLift, decidedGame, door, jobOpen, WIN_JOB_NBA, winJobNew } from "./win-job";

describe("winning a place (156, basketball)", () => {
  afterAll(() => { WIN_JOB_NBA.on = true; forceArcade(false); });
  it("is only ever on in the new look", () => {
    forceArcade(true);
    WIN_JOB_NBA.on = false;
    expect(winJobNew()).toBe(false);
    WIN_JOB_NBA.on = true;
    expect(winJobNew()).toBe(true);
    forceArcade(false);
    expect(winJobNew()).toBe(false);
  });
  it("is only for a career that signed with it on: nobody already in college loses his place", () => {
    forceArcade(true);
    expect(jobOpen({ short: true })).toBe(false);
    expect(jobOpen({ short: true, job: true })).toBe(true);
    expect(jobOpen({ job: true })).toBe(false);
    forceArcade(false);
    expect(jobOpen({ short: true, job: true })).toBe(false);
  });
  it("gives a bigger name the better odds", () => {
    const many = (stars: number) => Array.from({ length: 400 }, (_, i) => i);
    const lift = (s: number) => many(s).reduce((a, i) => a + campLift(i, "x", s), 0) / 400;
    const doors = (s: number) => many(s).filter((i) => door(i, "x", s)).length;
    expect(lift(5)).toBeGreaterThan(lift(4));
    expect(lift(4)).toBeGreaterThan(lift(3));
    expect(doors(5)).toBeGreaterThan(doors(3));
    expect(decidedGame(80, 66)).toBe(true);
    expect(decidedGame(80, 72)).toBe(false);
  });
});
