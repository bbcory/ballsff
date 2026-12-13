import { describe, expect, it } from "vitest";
import { fullStatParts, statParts } from "@/lib/stat-line";

const map = (parts: Array<{ label: string; value: string }>) => Object.fromEntries(parts.map((p) => [p.label, p.value]));

describe("full stat box on the player's game sheet", () => {
  it("a receiver with no catches yet still shows his targets and the zeros", () => {
    expect(map(fullStatParts({ rec_tgt: 4 }, "WR", true))).toEqual({ targets: "4", rec: "0", "rec yds": "0", "rec TD": "0", "catch rate": "0%" });
  });
  it("a receiver not in the box score yet shows zeros once the game is on, nothing before", () => {
    expect(map(fullStatParts({}, "WR", true))).toEqual({ targets: "0", rec: "0", "rec yds": "0", "rec TD": "0" });
    expect(fullStatParts({}, "WR", false)).toEqual([]);
  });
  it("adds per-touch numbers and a receiver's carries", () => {
    const m = map(fullStatParts({ rec_tgt: 9, rec: 6, rec_yd: 84, rec_td: 1, rush_att: 1, rush_yd: 7 }, "WR", true));
    expect(m).toMatchObject({ targets: "9", rec: "6", "yds / rec": "14.0", "catch rate": "67%", carries: "1", "rush yds": "7" });
  });
  it("a back gets carries first, then his passing-game work", () => {
    const parts = fullStatParts({ rush_att: 14, rush_yd: 61, rec_tgt: 3, rec: 2, rec_yd: 11 }, "RB", true);
    expect(parts.map((p) => p.label).slice(0, 4)).toEqual(["carries", "rush yds", "rush TD", "yds / carry"]);
    expect(map(parts)).toMatchObject({ "yds / carry": "4.4", targets: "3", rec: "2" });
  });
  it("a quarterback shows the passing line with yards per attempt", () => {
    expect(map(fullStatParts({ pass_cmp: 18, pass_att: 27, pass_yd: 231, pass_td: 2, rush_att: 3, rush_yd: 12 }, "QB", true)))
      .toMatchObject({ "cmp / att": "18/27", "pass yds": "231", "pass TD": "2", INT: "0", "yds / att": "8.6", carries: "3" });
  });
  it("kickers and defenses keep the compact line", () => {
    expect(fullStatParts({ xpm: 2 }, "K", true)).toEqual(statParts({ xpm: 2 }, "K"));
  });
});
