import { keepLast, lastTeam } from "./kept";
import { describe, expect, it } from "vitest";
import type { Store } from "./kept";
import { dunkedOn, keepDunkedOn, keepLastScore, lastScore, metLast } from "./last-score";

function store(): Store & { raw: Map<string, string> } {
  const raw = new Map<string, string>();
  return { raw, getItem: (k) => raw.get(k) ?? null, setItem: (k, v) => void raw.set(k, v), removeItem: (k) => void raw.delete(k) };
}

describe("the last score against each team", () => {
  it("never met: nothing kept, no phone, rubbish, or half of a score", () => {
    expect(lastScore(null, "hoops", "sunday")).toBeNull();
    const s = store();
    expect(lastScore(s, "hoops", "sunday")).toBeNull();
    s.setItem("bb-park-scores", "{not json");
    expect(lastScore(s, "hoops", "sunday")).toBeNull();
    s.setItem("bb-park-scores", JSON.stringify({ "hoops:sunday": [21], "hoops:rattlers": "21-3", "hoops:a": [-1, 2], "hoops:b": [2.5, 1], "hoops:c": [21, 18] }));
    expect(lastScore(s, "hoops", "sunday")).toBeNull();
    expect(lastScore(s, "hoops", "rattlers")).toBeNull();
    expect(lastScore(s, "hoops", "a")).toBeNull();
    expect(lastScore(s, "hoops", "b")).toBeNull();
    // (What can be read beside it still counts.)
    expect(lastScore(s, "hoops", "c")).toEqual([21, 18]);
    s.setItem("bb-park-scores", "[1,2]");
    expect(lastScore(s, "hoops", "c")).toBeNull();
  });
  it("keeps the last one per sport and team, a win or a loss, and the newer one replaces the older", () => {
    const s = store();
    keepLastScore(s, "hoops", "sunday", [21, 18]);
    keepLastScore(s, "football", "sunday", [14, 28]);
    expect(lastScore(s, "hoops", "sunday")).toEqual([21, 18]);
    expect(lastScore(s, "football", "sunday")).toEqual([14, 28]);
    expect(lastScore(s, "hoops", "rattlers")).toBeNull();
    keepLastScore(s, "hoops", "sunday", [9, 21]);
    expect(lastScore(s, "hoops", "sunday")).toEqual([9, 21]);
    expect(lastScore(s, "football", "sunday")).toEqual([14, 28]);
  });
  it("writes nothing for a score that isn't one, a team without a name, or a phone that keeps nothing", () => {
    const s = store();
    keepLastScore(s, "hoops", "", [21, 3]);
    keepLastScore(s, "hoops", "sunday", [Number.NaN, 3]);
    keepLastScore(s, "hoops", "sunday", [21, -3]);
    expect(s.raw.size).toBe(0);
    keepLastScore(null, "hoops", "sunday", [21, 3]);
    // (A phone that refuses to write: no crash, and the card says what it said before.)
    const full: Store = { getItem: () => null, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
    expect(() => keepLastScore(full, "hoops", "sunday", [21, 3])).not.toThrow();
  });
  it("remembers at most 200 teams; the ones met longest ago go first, and one met again counts as new", () => {
    const s = store();
    for (let i = 0; i < 200; i++) keepLastScore(s, "hoops", `t${i}`, [21, i % 20]);
    keepLastScore(s, "hoops", "t0", [5, 21]);
    keepLastScore(s, "hoops", "new", [21, 0]);
    expect(lastScore(s, "hoops", "t0")).toEqual([5, 21]);
    expect(lastScore(s, "hoops", "t1")).toBeNull();
    expect(lastScore(s, "hoops", "t2")).toEqual([21, 2]);
    expect(lastScore(s, "hoops", "new")).toEqual([21, 0]);
  });
  it("he dunked on one of them: until the next finished game with them, and beside the score for remembers.ts", () => {
    const s = store();
    expect(metLast(s, "sunday")).toBeUndefined();
    keepLastScore(s, "hoops", "sunday", [21, 18]);
    keepDunkedOn(s, "sunday", true);
    keepLastScore(s, "hoops", "deep", [12, 21]);
    keepDunkedOn(s, "deep", false);
    expect(metLast(s, "sunday")).toEqual({ won: true, margin: 3, poster: true });
    expect(metLast(s, "deep")).toEqual({ won: false, margin: -9, poster: false });
    keepDunkedOn(s, "sunday", false);
    expect(dunkedOn(s, "sunday")).toBe(false);
    s.setItem("bb-park-dunked", "{rubbish");
    expect(dunkedOn(s, "sunday")).toBe(false);
    const full: Store = { getItem: () => null, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
    expect(() => keepDunkedOn(full, "sunday", true)).not.toThrow();
  });
  it("and the team he played last don't get in each other's way", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    keepLast(s, "deep");
    keepLastScore(s, "hoops", "deep", [19, 21]);
    expect(lastTeam(s)).toBe("deep");
    keepLast(s, "watch");
    expect(lastScore(s, "hoops", "deep")).toEqual([19, 21]);
  });
});
