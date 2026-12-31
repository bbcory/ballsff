import { describe, expect, it } from "vitest";
import { rngFor } from "./nfl/world/util";
import { bigNights, byYears, hallMood } from "./ending";

describe("how a career ends", () => {
  it("draws the Hall's room with the number the vote uses", () => expect(hallMood(7)).toBe(rngFor(7, "hof").next()));
  it("names the longest team first", () => expect(byYears(["Giants", "Raiders", "Bills", "Bills", "Bills"])).toEqual(["Bills", "Giants", "Raiders"]));
  it("keeps one night a season, a winner before the rest, and no poor shooting", () => {
    const f = [
      { k: "game.big", s: 2045, t: "3 of 15 shooting" },
      { k: "game.big", s: 2045, t: "a double-double with 23 points" },
      { k: "game.big", s: 2045, t: "The winning basket with 6.5 seconds left" },
      { k: "title", s: 2045, t: "Champions" },
      { k: "game.big", s: 2046, t: "2 of 12 shooting" },
    ];
    expect(bigNights(f).map((x) => x.t)).toEqual(["The winning basket with 6.5 seconds left", "Champions"]);
  });
});
