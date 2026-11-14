import { describe, expect, it } from "vitest";
import { buildRulesSheet, perYard, playoffByes, pts, scoringLabel } from "../src/lib/league-rules-sheet";
import { DEFAULT_SETTINGS, presetScoring, type LeagueSettings } from "../src/lib/league-settings";

const cory: LeagueSettings = {
  ...DEFAULT_SETTINGS,
  format: "dynasty",
  teamCount: 12,
  slots: [
    { slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 },
    { slot: "FLEX", count: 2 }, { slot: "SUPERFLEX", count: 1 }, { slot: "BN", count: 10 }, { slot: "IR", count: 2 },
  ],
  scoring: { ...presetScoring("ppr"), rec_te_bonus: 0.5 },
  draft: { ...DEFAULT_SETTINGS.draft, rounds: 19 },
  dynasty: { ...DEFAULT_SETTINGS.dynasty, rookieRounds: 3, taxiEnabled: true, taxiSize: 3, taxiMaxYears: 2, orderRule: "max_pf" },
};

describe("league rules sheet", () => {
  const sheet = buildRulesSheet({ name: "Ballers Dynasty", season: 2026, settings: cory, teams: [{ name: "Touchin Jeantyals", manager: "Cory" }], commissioners: ["Cory"] });

  it("headline says size, QB format and league type", () => {
    expect(sheet.title).toBe("12-Team Superflex Dynasty");
    expect(sheet.subtitle).toBe("Full PPR · TE Premium +0.5 · 2026 season");
    expect(sheet.badges).toEqual(expect.arrayContaining(["Dynasty", "Superflex", "Full PPR", "TE Premium +0.5", "No K / DST"]));
    expect(sheet.about).toContain("3-round rookie draft");
    expect(sheet.about).toContain("3-spot taxi squad");
  });

  it("roster counts starters, bench, IR and taxi separately", () => {
    const lineup = sheet.sections.find((s) => s.kind === "lineup");
    expect(lineup && lineup.kind === "lineup" && lineup.chips.map((c) => c.label)).toEqual(["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "FLEX", "SF"]);
    expect(lineup && lineup.kind === "lineup" && lineup.extras).toEqual([
      { label: "Bench", value: "10" }, { label: "IR", value: "2" }, { label: "Taxi", value: "3" }, { label: "Total", value: "24" },
    ]);
    expect(sheet.tiles.find((t) => t.label === "Roster spots")?.value).toBe("19");
  });

  it("leaves out kicking and defense scoring when nobody starts them", () => {
    const titles = sheet.sections.map((s) => s.title);
    expect(titles.some((t) => t.includes("Kicking"))).toBe(false);
    expect(titles.some((t) => t.includes("Defense"))).toBe(false);
    expect(titles).toContain("Dynasty");
    expect(titles.some((t) => t.startsWith("Teams"))).toBe(true);
  });

  it("dynasty section names the rookie order and taxi rules", () => {
    const d = sheet.sections.find((s) => s.title === "Dynasty");
    const rows = d && d.kind === "rows" ? Object.fromEntries(d.rows.map((r) => [r.label, r.value])) : {};
    expect(rows["Rookie draft order"]).toBe("Reverse max potential points");
    expect(rows["Taxi eligibility"]).toBe("1st & 2nd-year players");
    expect(rows["Rookie draft"]).toBe("3 rounds a year");
  });

  it("formats values the way people say them", () => {
    expect(perYard(0.04)).toBe("1 pt / 25 yds");
    expect(perYard(0.1)).toBe("1 pt / 10 yds");
    expect(pts(-2)).toBe("−2");
    expect(pts(0.5)).toBe("+0.5");
    expect(playoffByes(6)).toBe(2);
    expect(playoffByes(8)).toBe(0);
    expect(scoringLabel(presetScoring("half_ppr"))).toBe("Half PPR");
  });

  it("2QB and redraft read correctly", () => {
    const s = buildRulesSheet({ name: "L", season: null, settings: { ...DEFAULT_SETTINGS, slots: [{ slot: "QB", count: 2 }, { slot: "RB", count: 2 }, { slot: "BN", count: 6 }] } });
    expect(s.title).toBe("10-Team 2QB Redraft");
    expect(s.about).toContain("brand-new roster");
  });
});
