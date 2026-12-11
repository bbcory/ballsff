import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../src/lib/league-settings";
import { applyRuleChange, ruleChangeLine, ruleChangeMenu } from "../src/lib/rule-change";

const redraft = DEFAULT_SETTINGS;
const dynasty = { ...DEFAULT_SETTINGS, format: "dynasty" as const };

describe("vote-carried setting changes", () => {
  it("offers dynasty settings only in dynasty leagues and football settings only in football", () => {
    expect(ruleChangeMenu(redraft, "nfl").some((d) => d.key === "taxi_size")).toBe(false);
    expect(ruleChangeMenu(dynasty, "nfl").some((d) => d.key === "taxi_size")).toBe(true);
    expect(ruleChangeMenu(redraft, "nba").some((d) => d.key === "median_game")).toBe(false);
    expect(ruleChangeMenu(redraft, "nba").some((d) => d.key === "playoff_teams")).toBe(true);
  });
  it("applies a change and describes it", () => {
    const r = applyRuleChange(redraft, "nfl", { key: "median_game", value: "on" });
    expect(r.ok && r.settings.schedule.median_game).toBe(true);
    expect(r.ok && r.line).toBe("League median game: On");
    expect(ruleChangeLine(redraft, "nfl", { key: "trade_deadline", value: "12" })).toBe("Trade deadline week: Week 12");
  });
  it("refuses what isn't offered, isn't for this league, or is already set", () => {
    expect(applyRuleChange(redraft, "nfl", { key: "scoring", value: "x" }).ok).toBe(false);
    expect(applyRuleChange(redraft, "nfl", { key: "taxi_size", value: "4" }).ok).toBe(false);
    expect(applyRuleChange(redraft, "nfl", { key: "playoff_teams", value: "40" }).ok).toBe(false);
    const same = applyRuleChange(redraft, "nfl", { key: "median_game", value: "off" });
    expect(!same.ok && same.error).toContain("already set");
  });
  it("fewer playoff teams trims the wildcards to fit", () => {
    const wc = { ...redraft, schedule: { ...redraft.schedule, playoff_teams: 6, points_wildcards: 2 } };
    const r = applyRuleChange(wc, "nfl", { key: "playoff_teams", value: "2" });
    expect(r.ok && r.settings.schedule.points_wildcards).toBe(1);
  });
});
