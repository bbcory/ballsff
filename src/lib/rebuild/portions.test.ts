import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { inPortions, portionsOf } from "./portions";
import { newSave, SEASON_OVER, simWeek, weekSteps, type RebuildSave } from "./season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));

describe("a sim in portions", () => {
  afterEach(() => vi.useRealTimers());

  it("leaves the season exactly as one long loop does", () => {
    vi.useFakeTimers({ now: 1_700_000_000_000, toFake: ["Date", "setTimeout", "requestAnimationFrame"] });
    const one: RebuildSave = newSave(pack, 6, 0, 5);
    const two = structuredClone(one);
    while (one.week < SEASON_OVER) simWeek(one);
    let done = 0;
    let steps = 0;
    vi.setSystemTime(1_700_000_000_000);
    function* season() {
      while (two.week < SEASON_OVER) yield* weekSteps(two);
    }
    const p = portionsOf(season(), () => 0, 0);
    inPortions({ step: () => (steps++, p.step()), part: p.part }, () => done++);
    expect(steps).toBe(0);
    vi.runAllTimers();
    expect(done).toBe(1);
    expect(steps).toBeGreaterThan(100);
    // (The clock is stamped into the save; the fake one has moved on by the waits.)
    const bare = (s: RebuildSave) => JSON.stringify(s, (k, v) => (k === "updated" || k === "at" ? 0 : v));
    expect(bare(two)).toBe(bare(one));
  });

  it("says so when a step throws, so nothing half done is written down", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "requestAnimationFrame"] });
    const said: boolean[] = [];
    inPortions({ step: () => { throw new Error("broke"); }, part: () => 0 }, (ok) => said.push(ok));
    expect(() => vi.runAllTimers()).toThrow("broke");
    expect(said).toEqual([false]);
  });
});
