import { describe, expect, it } from "vitest";
import { billOf, keepScore, lastScore } from "./last-score";

const box = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
describe("the last score against a team", () => {
  it("is the last one, by sport and team, and says who beat whom with the winner's points first", () => {
    const s = box();
    expect(billOf(lastScore(s, "nba", "deep"))).toBeNull();
    keepScore(s, "nba", "deep", [21, 14]);
    keepScore(s, "nba", "deep", [19, 21]);
    keepScore(s, "nfl", "cold", [26, 22]);
    expect(billOf(lastScore(s, "nba", "deep"))).toBe("They beat you 21 to 19.");
    expect(billOf(lastScore(s, "nfl", "cold"))).toBe("You beat them 26 to 22.");
    expect(lastScore(s, "nfl", "deep")).toBeNull();
  });
  it("says nothing out of an odd store, and doesn't fall over a closed one", () => {
    for (const bad of ["{", "7", "[]", "null", '{"nba":3}', '{"nba":{"deep":[1]}}', '{"nba":{"deep":[-1,2]}}', '{"nba":{"deep":[5,5]}}']) expect(lastScore({ getItem: () => bad }, "nba", "deep")).toBeNull();
    expect(() => keepScore({ getItem: () => null, setItem: () => { throw new Error("full"); } }, "nba", "deep", [1, 2])).not.toThrow();
    expect(lastScore(null, "nba", "deep")).toBeNull();
  });
});
