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
