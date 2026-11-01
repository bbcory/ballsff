import { describe, it, expect } from "vitest";
import { basketballValue, basketballPoints, basketballWindow, basketballPercentile, type BasketballGame } from "@/lib/basketball-analytics";
import type { LabDailyPlayer } from "@/lib/lab-daily";
const game = (date: string, stats: Record<string, number>): BasketballGame => ({ id: date, date, opponent: "BOS", stats });
const p: LabDailyPlayer = { id: "1", name: "Test", team: "NYK", pos: ["PG"], headshot: null, injury: "", proj: 20, value: 20, rank: 1, gp: 4, season: 20, last5: null, last10: null, recent: 4, rostered: null, change: null, next: null, stats: {} };
describe("basketball analytics", () => {
  it("pairs both axes only on the same recorded games", () => {
    const history = { from: "2026-10-01", through: "2026-11-01", games: { "1": [game("2026-10-29", { min: 20, pts: 10 }), game("2026-10-30", { min: 40 })] } };
    expect(basketballPoints([p], history, "min", "pts", 3, "PG", 1)[0]).toMatchObject({ x: 20, y: 10, games: 1 });
    expect(basketballPoints([p], history, "min", "pts", 3, "C", 1)).toEqual([]);
  });
  it("last three and five weeks use calendar windows", () => {
    const games = [game("2026-10-01", {}), game("2026-10-12", {}), game("2026-11-01", {}), game("2026-11-02", {})];
    expect(basketballWindow(games, "2026-11-01", 3).map((g) => g.date)).toEqual(["2026-10-12", "2026-11-01"]);
    expect(basketballWindow(games, "2026-11-01", 5)).toHaveLength(3);
  });
  it("true shooting is calculated from totals, not average percentages", () => {
    expect(basketballValue([game("a", { pts: 10, fga: 10, fta: 0 }), game("b", { pts: 30, fga: 20, fta: 0 })], "ts")).toBe(66.67);
  });
  it("missing stats and zero denominators stay unavailable", () => {
    expect(basketballValue([game("a", { ast: 4, to: 0 })], "astto")).toBeNull();
    expect(basketballValue([game("a", { pts: 10 })], "fantasy")).toBeNull();
  });
  it("uses BB default fantasy scoring without changing league projections", () => {
    expect(basketballValue([game("a", { pts: 10, reb: 5, ast: 4, stl: 1, blk: 1, tpm: 2, to: 2, min: 20 })], "fantasy")).toBe(27);
    expect(p.proj).toBe(20);
  });
  it("excludes missing peers, handles ties and lower-is-better", () => {
    expect(basketballPercentile(2, [null, 1, 2, 3])).toBe(50);
    expect(basketballPercentile(1, [1, 2, 3], true)).toBe(83);
    expect(basketballPercentile(1, [1, null])).toBeNull();
  });
});