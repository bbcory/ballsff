import { describe, expect, it } from "vitest";
import { consolationFinish, consolationView } from "@/lib/playoff-mode";

describe("consolation ladder title (Dec 15, 2026)", () => {
  const seeds = ["a", "b", "c", "d"].map((t, i) => ({ teamId: t, seed: 7 + i, bracket: "consolation" }));
  const pts: Record<string, number> = { "a:15": 100, "d:15": 90, "b:15": 80, "c:15": 85, "a:16": 70, "c:16": 75 };
  it("names the champion and runner-up once the last game is final", () => {
    const done = consolationView({ seeds, weeks: [15, 16, 17], nowWeek: 17, score: (t, w) => pts[`${t}:${w}`] ?? null });
    expect(consolationFinish(done?.view)).toEqual({ championId: "c", runnerUpId: "a" });
  });
  it("is null while the ladder is still being played", () => {
    const mid = consolationView({ seeds, weeks: [15, 16, 17], nowWeek: 16, score: (t, w) => pts[`${t}:${w}`] ?? null });
    expect(consolationFinish(mid?.view)).toBeNull();
  });
});

describe("consolation games saved as real matchups (Dec 15, 2026)", () => {
  it("pairs round one from the seeds and names every round Consolation …", async () => {
    const { consolationGames, isConsolationRound } = await import("@/lib/playoff-mode");
    const seeds = ["a", "b", "c", "d"].map((t, i) => ({ teamId: t, seed: 7 + i, bracket: "consolation" }));
    const now = consolationGames({ seeds, weeks: [15, 16, 17], nowWeek: 15, score: () => null });
    expect(now.map((g) => [g.week, g.home.id, g.away.id])).toEqual([[15, "a", "d"], [15, "b", "c"]]);
    expect(now.every((g) => isConsolationRound(g.round))).toBe(true);
    const pts: Record<string, number> = { "a:15": 100, "d:15": 90, "b:15": 80, "c:15": 85 };
    const later = consolationGames({ seeds, weeks: [15, 16, 17], nowWeek: 16, score: (t, w) => pts[`${t}:${w}`] ?? null });
    expect(later.filter((g) => g.week === 16).map((g) => [g.home.id, g.away.id])).toEqual([["a", "c"]]);
    expect(isConsolationRound("Semifinal")).toBe(false);
  });
});
