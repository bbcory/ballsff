import { describe, expect, it } from "vitest";
import { cardContext } from "../src/components/creator/graphic-model";
import { rememberTakes, TAKE_HISTORY_LIMIT } from "../src/components/creator/graphic-summary-history";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";

const player = { id: "p1", name: "Test Receiver", pos: "WR", team: "AAA", opp: "BBB", injury: "", ppg: 14, week: 15, floor: 8, ceiling: 25, boom: 0.3, why: [] } as unknown as LabPlayer;
const intel = {
  season: 2026, week: 9, lastWeek: 8,
  usage: { p1: [{ w: 6, ppr: 12, tgt: 8, car: 0, tgtShare: 0.2, air: null, carShare: null }, { w: 7, ppr: 18, tgt: 10, car: 0, tgtShare: 0.25, air: null, carShare: null }, { w: 8, ppr: 15, tgt: 9, car: 0, tgtShare: 0.22, air: null, carShare: null }] },
  allowed: [{ team: "BBB", pos: "WR", season: 40, last3: 42, games: 8 }, { team: "CCC", pos: "WR", season: 30, last3: 28, games: 8 }],
  games: [{ week: 9, home: "AAA", away: "BBB" }],
  odds: [{ home: "AAA", away: "BBB", total: 51.5, spreadHome: -6.5, impliedHome: 29, impliedAway: 22.5 }],
  weather: [], rostered: {},
} as unknown as LabIntel;

describe("Creator graphics show no betting-line numbers", () => {
  for (const template of ["smash", "tough", "start_sit", "plays"] as const) {
    it(`${template} cards leave out spread and game total`, () => {
      const text = JSON.stringify(cardContext(player, intel, template, 9).sections);
      expect(text).not.toMatch(/Spread|Game total|implied|O\/U/i);
      expect(text).not.toContain("51.5");
      expect(text).not.toContain("-6.5");
    });
  }
  it("expected team points stays as plain wording", () => {
    const start = JSON.stringify(cardContext(player, intel, "smash", 9).sections);
    expect(start).toContain("AAA expected pts");
    const plays = JSON.stringify(cardContext(player, intel, "plays", 9).sections);
    expect(plays).toContain("expected to score 29.0 points");
  });
});

describe("Take history", () => {
  it("keeps only the newest takes so Re-draft never runs dry", () => {
    const many = Array.from({ length: TAKE_HISTORY_LIMIT + 50 }, (_, i) => `take ${i}`);
    const kept = rememberTakes([], many);
    expect(kept).toHaveLength(TAKE_HISTORY_LIMIT);
    expect(kept[kept.length - 1]).toBe(`take ${TAKE_HISTORY_LIMIT + 49}`);
    expect(kept).not.toContain("take 0");
  });
  it("still ignores blanks and duplicates", () => {
    expect(rememberTakes(["a"], ["a", " ", "b"])).toEqual(["a", "b"]);
  });
});
