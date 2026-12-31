import { afterEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { lastNight } from "./career-words";
import { fromHome } from "./from-home";
import { told } from "./talk";
import { SAYS_MAX } from "./says";

afterEach(() => forceArcade(false));
const save = (facts: [string, number][], last?: number) =>
  ({ sport: "nfl", slot: 0, storyMode: "full", player: { last: "Vale" }, story: { cast: { parent: "Mom" }, ...(last ? { last: { won: true, score: [20, 13], stats: {}, at: last } } : {}) }, facts: facts.map(([k, s], at) => ({ k, s, at, t: "x" })) }) as never;

describe("the town knows what happened", () => {
  it("has a line for each thing, and it fits the bubble", () => {
    forceArcade(true);
    const seen = new Set<string>();
    for (const k of ["retire", "title", "award", "injury", "benched", "starter", "freeagent", "team"]) {
      const h = fromHome(save([["game.win", 1], [k, 1]]))!;
      seen.add(h.pass);
      expect(h.pass.length, k).toBeLessThanOrEqual(SAYS_MAX.pass);
      expect(h.tap.length, k).toBeLessThanOrEqual(SAYS_MAX.tap);
    }
    expect(seen.size).toBe(8);
  });
  it("drops what is long over", () => {
    forceArcade(true);
    const old = save([["game.win", 1], ["cut", 1], ["combine", 2]], 1);
    expect([lastNight(old), told(old)!.news, fromHome(old)!.pass]).toEqual([null, null, "Somebody from school was by."]);
    expect(lastNight(save([["game.win", 1], ["injury", 1]], 1))).not.toBeNull();
    expect(fromHome(save([["retire", 3], ["hof", 4]]))!.pass).toBe("You're done, huh.");
  });
  it("is as it was in the old look", () => {
    forceArcade(false);
    const old = save([["game.win", 1], ["cut", 1], ["combine", 2]], 1);
    expect(lastNight(old)).not.toBeNull();
    expect(fromHome(old)!.pass).toBe("I heard.");
  });
});
