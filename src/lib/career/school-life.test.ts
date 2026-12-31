import { describe, expect, it } from "vitest";
import { factsLine, nextSay, withTiles, schoolFacts, sizeOf, tvFans, tvOf } from "./school-life";

describe("elite and small schools", () => {
  it("makes numbers that fit the size, the same every time", () => {
    for (const sport of ["nfl", "nba"] as const)
      for (let seed = 1; seed < 60; seed++) {
        const big = schoolFacts(sport, seed, "BIG", 95), little = schoolFacts(sport, seed, "LIT", 45);
        expect(big).toEqual(schoolFacts(sport, seed, "BIG", 95));
        expect(big.seats).toBeGreaterThan(little.seats);
        expect(big.tv).toBeGreaterThan(little.tv);
        expect(big.won + big.lost).toBe(sport === "nfl" ? 13 : 31);
        expect(little.lost).toBeGreaterThan(0);
      }
    expect(factsLine({ seats: 18300, tv: 0, games: 12, won: 4, lost: 9, drafted: 1 })).toBe("18,300 seats · no games on TV · 4-9 last season · 1 drafted in five years");
  });
  it("sets schools side by side and marks the best of each", () => {
    const f = (seats: number, tv: number, won: number, drafted: number) => ({ seats, tv, games: 12, won, lost: 13 - won, drafted });
    const by: Record<string, ReturnType<typeof f>> = { A: f(50000, 4, 7, 8), B: f(45000, 8, 9, 8) };
    const [a, b, done] = withTiles([{ id: "A" }, { id: "B" }, { id: "done" }], (id) => by[id]) as { tiles?: { v: string; best?: boolean }[] }[];
    expect(a!.tiles!.map((x) => x.v)).toEqual(["50,000", "4 of 12", "7-6", "8"]);
    expect(a!.tiles!.map((x) => !!x.best)).toEqual([true, false, false, false]);
    expect(b!.tiles!.map((x) => !!x.best)).toEqual([false, true, true, false]);
    expect(done!.tiles).toBeUndefined();
  });
  it("puts the big ones on national TV far more often, and always in the playoffs", () => {
    const share = (a: number, b: number) => Array.from({ length: 400 }, (_, i) => tvOf("nfl", 3, `g${i}`, a, b, false)).filter((t) => t === "national").length / 400;
    expect(share(95, 50)).toBeGreaterThan(0.6);
    expect(share(50, 45)).toBeLessThan(0.1);
    expect(tvOf("nfl", 3, "bowl", 45, 45, true)).toBe("national");
  });
  it("adds followers only for a good night that was shown", () => {
    expect(tvFans(10_000, "national", 85)).toBeGreaterThan(tvFans(10_000, "cable", 85));
    expect(tvFans(10_000, "stream", 85)).toBe(10_000);
    expect(tvFans(10_000, "national", 40)).toBe(10_000);
  });
  it("has four say their piece once each at a school, in turn", () => {
    const w: { talked?: string[] } = {}, size = sizeOf("nfl", 40);
    expect(nextSay(w, "X", size, 0, "Coach Reyes")).toMatch(/^Coach Reyes: /);
    expect(nextSay(w, "X", size, 0)).toBeNull();
    expect([1, 2, 3, 6, 9].map((n) => nextSay(w, "X", size, n)?.split(":")[0] ?? null)).toEqual(["Home", null, "A student", "A teammate", null]);
    expect(nextSay(w, "Y", size, 0)).toMatch(/^Coach: /);
  });
});
