import { describe, expect, it } from "vitest";

import type { LoreGame } from "./league-lore";
import { matchupStorylines, type StoryLine } from "./storylines";

const text = (lines: StoryLine[]) => lines.map((l) => l.text);

let n = 0;
const g = (season: number, week: number, homeId: string, homePts: number, awayId: string, awayPts: number, playoff = false): LoreGame =>
  ({ id: `g${n++}`, season, week, homeId, awayId, homePts, awayPts, playoff, box: false });
const names = (id: string) => ({ a: "Aces", b: "Bombers", c: "Cats" })[id] ?? id;

describe("matchup storylines", () => {
  it("notes a first meeting", () => {
    expect(text(matchupStorylines([], "a", "b", names))).toEqual(["First time Aces and Bombers have ever met."]);
  });

  it("gives the series, streak, last result and blowout", () => {
    const games = [
      g(2023, 2, "a", 140, "b", 90),
      g(2024, 3, "b", 110, "a", 100),
      g(2024, 9, "a", 95, "b", 101),
      g(2025, 4, "b", 120, "a", 99.4),
    ];
    const lines = text(matchupStorylines(games, "a", "b", names));
    expect(lines[0]).toBe("Meeting #5: Bombers leads the series 3–1.");
    expect(lines).toContain("Bombers has won the last 3 meetings.");
    expect(lines).toContain("Last time (2025 week 4): Bombers won 120–99.4.");
    expect(lines).toContain("Biggest beatdown in the series: Aces by 50 in 2023.");
  });

  it("calls out a championship rematch", () => {
    const games = [
      g(2024, 1, "a", 100, "c", 90),
      g(2024, 15, "a", 120, "c", 80, true),
      g(2024, 16, "b", 110, "a", 105, true),
    ];
    expect(text(matchupStorylines(games, "a", "b", names))).toContain("Rematch of the 2024 championship, won by Bombers.");
  });
});
