import { describe, expect, it } from "vitest";
import { SPORT_KEYS } from "../src/lib/sports-config";
import { boldRuns, loadSportGuide } from "../src/lib/sport-guides";

const VISUALS = new Set([
  "football-field", "football-downs", "football-scoring", "basketball-court", "basketball-fouls",
  "baseball-diamond", "baseball-count", "strike-zone", "hockey-rink", "hockey-offside", "soccer-pitch",
  "soccer-offside", "octagon-scorecard", "race-track", "race-points", "golf-hole", "tennis-court", "tennis-score",
]);

// Project rule: no betting language anywhere in the app.
const BETTING = /\b(bet|bets|betting|wager|odds|spread|parlay|sportsbook|moneyline|over\/under)\b/i;

describe("sport guides", () => {
  it("has a complete guide for every sport on Scores", async () => {
    for (const sport of SPORT_KEYS) {
      const g = await loadSportGuide(sport);
      expect(g.sport).toBe(sport);
      expect(g.title.length).toBeGreaterThan(3);
      expect(g.quick.length).toBeGreaterThanOrEqual(3);
      expect(g.sections.length).toBeGreaterThanOrEqual(3);
      expect(g.glossary.length).toBeGreaterThanOrEqual(3);
      expect(g.onScreen.length).toBeGreaterThanOrEqual(2);
      expect(g.sections.some((s) => s.visual)).toBe(true);
      const ids = g.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(["glossary", "on-screen"]).not.toContain(id);
    }
  });

  it("only uses visuals the page can draw", async () => {
    for (const sport of SPORT_KEYS) {
      const g = await loadSportGuide(sport);
      for (const s of g.sections) if (s.visual) expect(VISUALS.has(s.visual)).toBe(true);
    }
  });

  it("names real players in every team sport guide", async () => {
    for (const sport of ["nfl", "nba", "mlb", "nhl", "soccer", "wnba", "ufc", "f1", "golf", "tennis"] as const) {
      const g = await loadSportGuide(sport);
      expect(g.sections.flatMap((s) => s.players ?? []).length).toBeGreaterThanOrEqual(1);
    }
    const nba = await loadSportGuide("nba");
    expect(nba.sections.flatMap((s) => s.players ?? []).some((p) => p.name === "Victor Wembanyama")).toBe(true);
  });

  it("never uses betting language", async () => {
    for (const sport of SPORT_KEYS) {
      const g = await loadSportGuide(sport);
      const text = [g.title, g.tagline, ...g.quick, ...g.sections.flatMap((s) => [s.title, ...s.body, s.inApp ?? "", ...(s.players ?? []).map((p) => p.note)]), ...g.glossary.map((x) => `${x.term} ${x.plain}`), ...g.onScreen.map((x) => `${x.label} ${x.plain}`)].join(" ");
      expect(text).not.toMatch(BETTING);
    }
  });

  it("has balanced bold markers", async () => {
    for (const sport of SPORT_KEYS) {
      const g = await loadSportGuide(sport);
      for (const p of [...g.quick, ...g.sections.flatMap((s) => s.body)]) expect((p.match(/\*\*/g) ?? []).length % 2).toBe(0);
    }
  });

  it("splits bold runs", () => {
    expect(boldRuns("a **b** c")).toEqual([{ text: "a ", bold: false }, { text: "b", bold: true }, { text: " c", bold: false }]);
    expect(boldRuns("plain")).toEqual([{ text: "plain", bold: false }]);
  });
});
