import { describe, expect, it } from "vitest";
import { DEFAULT_SPORT_ORDER, mergeSportOrder, sportConfig } from "@/lib/sports-config";

describe("scores sport order", () => {
  it("defaults to the 5x3 layout", () => {
    expect(DEFAULT_SPORT_ORDER).toEqual(["nfl","nba","mlb","nhl","soccer","ufc","ncaaf","ncaam","ncaabsb","nascar","f1","golf","wnba","ncaaw","tennis"]);
  });
  it("keeps a saved order and slots new sports in", () => {
    const out = mergeSportOrder(["tennis","nba","nfl","mlb","nhl","soccer","ufc","ncaaf","ncaam","ncaaw"]);
    expect(out.slice(0, 3)).toEqual(["tennis","nba","nfl"]);
    expect(out).toHaveLength(15);
  });
  it("college baseball and men's hoops have distinct labels", () => {
    expect(sportConfig("ncaabsb").label).toBe("CBSB");
    expect(sportConfig("ncaam").label).toBe("CBB");
  });
});

import { mergeSportOrder as merge2, DEFAULT_SPORT_ORDER as DEF2 } from "@/lib/sports-config";
import { it as it2, expect as expect2 } from "vitest";
it2("an order saved before the new sports resets to the requested layout", () => {
  expect2(merge2(["nfl", "ncaaf", "nba", "ncaam", "ncaaw", "mlb", "nhl", "soccer", "ufc"])).toEqual([...DEF2]);
});

describe("onboarding picks", () => {
  it("a short saved order (just the user's picks) leads the strip instead of being reset", () => {
    const out = mergeSportOrder(["nba", "nfl"]);
    expect(out.slice(0, 2)).toEqual(["nba", "nfl"]);
    expect(out).toHaveLength(DEFAULT_SPORT_ORDER.length);
  });
});
