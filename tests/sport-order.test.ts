import { describe, expect, it } from "vitest";
import { DEFAULT_SPORT_ORDER, mergeSportOrder, sportConfig } from "@/lib/sports-config";

describe("scores sport order", () => {
  it("defaults to the 5x3 layout", () => {
    expect(DEFAULT_SPORT_ORDER).toEqual(["nfl","nba","mlb","nhl","soccer","ufc","ncaaf","ncaam","ncaabsb","nascar","f1","golf","wnba","ncaaw","tennis"]);
  });
  it("keeps a saved order and slots new sports in", () => {
    const out = mergeSportOrder(["nba","nfl","mlb","nhl","soccer","ufc","ncaaf","ncaam","ncaaw"]);
    expect(out.slice(0, 2)).toEqual(["nba","nfl"]);
    expect(out).toHaveLength(15);
    expect(out.indexOf("ncaabsb")).toBe(out.indexOf("ncaam") + 1);
  });
  it("college baseball and men's hoops have distinct labels", () => {
    expect(sportConfig("ncaabsb").label).toBe("CBSB");
    expect(sportConfig("ncaam").label).toBe("CBB");
  });
});
