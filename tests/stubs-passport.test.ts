import { describe, expect, it } from "vitest";
import { onThisDay, stubPassport, type Stub } from "@/lib/stubs";

const stub = (over: Partial<Stub>): Stub => ({
  id: Math.random().toString(36), sport: "mlb", competition: "", game_id: null, home_team: "Cubs", away_team: "Cardinals",
  home_code: "CHC", away_code: "STL", home_logo: "", away_logo: "", home_color: "", away_color: "", home_score: 3, away_score: 2,
  status: "post", side: "home", game_date: "2025-07-04", venue: "Wrigley Field", seat: null, note: null, leaders: [], stage: "", created_at: "2025-07-05T00:00:00Z",
  ...over,
});

describe("stadium passport", () => {
  it("counts each home team once per league", () => {
    const p = stubPassport([stub({}), stub({}), stub({ home_team: "Brewers", home_code: "MIL" }), stub({ sport: "nfl", home_team: "Bears", home_code: "CHI" })]);
    const mlb = p.find((r) => r.sport === "mlb")!;
    expect(mlb.visited).toBe(2);
    expect(mlb.total).toBe(30);
    expect(p.find((r) => r.sport === "nfl")!.visited).toBe(1);
  });
  it("skips leagues without a fixed set of buildings", () => {
    expect(stubPassport([stub({ sport: "ncaaf" })])).toEqual([]);
  });
});

describe("on this day", () => {
  it("finds earlier years on today's date only", () => {
    const list = onThisDay([stub({ game_date: "2023-11-05" }), stub({ game_date: "2025-11-05" }), stub({ game_date: "2026-11-05" }), stub({ game_date: "2025-11-06" })], "2026-11-05");
    expect(list.map((x) => x.yearsAgo)).toEqual([1, 3]);
  });
});
