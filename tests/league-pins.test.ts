import { describe, expect, it } from "vitest";
import { leagueMenu } from "../src/lib/league-menu";
import { MAX_PINS, defaultPins, movePin, pinnedItems, resolvePins, searchMenu, togglePin } from "../src/lib/league-pins";

const input = { leagueId: "l1", sport: "nfl", isDynasty: true, isKnockout: false, drafted: true, commissioner: true, formulasPublished: false };
const menu = leagueMenu(input);
const redraft = leagueMenu({ ...input, isDynasty: false, commissioner: false });

describe("pins", () => {
  it("starting sets exist in the menu they're for", () => {
    for (const [m, d] of [[menu, defaultPins({ isDynasty: true, isKnockout: false, commissioner: true })], [redraft, defaultPins({ isDynasty: false, isKnockout: false, commissioner: false })]] as const) {
      expect(resolvePins(null, m, d)).toEqual(d);
    }
    expect(defaultPins({ isDynasty: true, isKnockout: false, commissioner: true })).toEqual(["standings", "trade-calc", "dynasty", "waivers", "commish"]);
  });
  it("saved pins drop screens this league doesn't have, and an empty saved list stays empty", () => {
    expect(resolvePins(["dynasty", "standings", "standings", "nope"], redraft, ["waivers"])).toEqual(["standings"]);
    expect(resolvePins([], menu, ["standings"])).toEqual([]);
  });
  it("pins, unpins, caps at the limit and reorders", () => {
    expect(togglePin(["a"], "b").pins).toEqual(["a", "b"]);
    expect(togglePin(["a", "b"], "a").pins).toEqual(["b"]);
    const full = Array.from({ length: MAX_PINS }, (_, i) => `k${i}`);
    expect(togglePin(full, "x").error).toContain("up to 8");
    expect(movePin(["a", "b", "c"], "c", -1)).toEqual(["a", "c", "b"]);
    expect(movePin(["a", "b", "c"], "a", -1)).toEqual(["a", "b", "c"]);
  });
  it("pinned items come back in pin order", () => {
    expect(pinnedItems(["waivers", "standings"], menu).map((i) => i.label)).toEqual(["Waivers", "Standings"]);
  });
});

describe("menu search", () => {
  const keys = (q: string) => searchMenu(menu, q).map((i) => i.key);
  it("finds a screen by its name, with the name match first", () => {
    expect(keys("stand")[0]).toBe("standings");
    expect(keys("trade")[0]).toBe("trade-calc");
  });
  it("finds a screen by what it does", () => {
    expect(keys("1.01")).toContain("pick-race");
    expect(keys("cap")).toContain("dynasty");
    expect(keys("value")).toEqual(expect.arrayContaining(["roster-value", "trade-calc", "dynasty-rankings"]));
    expect(keys("faab")).toEqual(["waivers"]);
  });
  it("every word has to match, and nothing typed returns nothing", () => {
    expect(keys("trade zzz")).toEqual([]);
    expect(keys("  ")).toEqual([]);
  });
});
