import { describe, expect, it } from "vitest";
import { gamesLeftThisWeek, leagueWeekEnd, weekScore, type LabDailyPlayer } from "../src/lib/lab-daily";

const player = (over: Partial<LabDailyPlayer> = {}) => ({ id: "1", name: "P", team: "BOS", pos: ["G"], headshot: null, injury: "", proj: 30, value: 30, rank: 1, gp: 10, season: 30, last5: 40, last10: 35, recent: 10, rostered: 90, change: 0, next: null, stats: {}, ...over }) as LabDailyPlayer;

describe("fantasy week math (other-sports Lab)", () => {
  it("ends the week on Sunday without a league", () => {
    expect(leagueWeekEnd(null, "2026-11-08")).toBe("2026-11-08"); // Sunday
    expect(leagueWeekEnd(null, "2026-11-09")).toBe("2026-11-15"); // Monday
    expect(leagueWeekEnd(null, "2026-11-12")).toBe("2026-11-15");
  });
  it("follows the league's own week from its season start", () => {
    expect(leagueWeekEnd("2026-10-21", "2026-11-08")).toBe("2026-11-10"); // weeks start on Wednesdays
    expect(leagueWeekEnd("2026-10-21", "2026-10-21")).toBe("2026-10-27");
    expect(leagueWeekEnd("2026-12-01", "2026-11-08")).toBe("2026-11-08"); // not started: Mon–Sun fallback
  });
  it("counts games left and scores the rest of the week", () => {
    const days = [{ day: "2026-11-07" }, { day: "2026-11-09" }, { day: "2026-11-11" }, { day: "2026-11-16" }];
    expect(gamesLeftThisWeek(days, "2026-11-09", "2026-11-15")).toBe(2);
    expect(weekScore(player(), 2)).toBe(68); // (30*.6 + 40*.4) * 2
    expect(weekScore(player({ injury: "Doubtful" }), 2)).toBe(34); // doubtful sits the next game, plays the one after
    expect(weekScore(player({ injury: "Doubtful" }), 1)).toBe(0);
    expect(weekScore(player({ injury: "Questionable" }), 2)).toBe(51);
    expect(weekScore(player({ injury: "Out" }), 3)).toBe(0);
    expect(weekScore(player(), 0)).toBe(0);
  });
});
