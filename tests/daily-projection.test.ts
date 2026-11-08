import { describe, expect, it } from "vitest";
import { OPP_CAP, opponentFactors, projectDailyLine, realAppearance } from "../src/lib/daily-projection";

describe("hockey and baseball projections", () => {
  it("leans on last season early, this season once it has games", () => {
    const last = { avg: { g: 0.5, a: 0.5 }, gp: 80 };
    const early = projectDailyLine({ sport: "nhl", arm: false, lastSeason: last, season: { avg: { g: 0.1, a: 0.1 }, gp: 4 }, recent: [] });
    expect(early.basis).toBe("last-season");
    expect(early.line["g"]!).toBeGreaterThan(0.4);
    const late = projectDailyLine({ sport: "nhl", arm: false, lastSeason: last, season: { avg: { g: 0.1, a: 0.1 }, gp: 60 }, recent: [] });
    expect(late.basis).toBe("season");
    expect(late.line["g"]!).toBeCloseTo(0.2);
  });
  it("caps last season's weight when he barely played", () => {
    const p = projectDailyLine({ sport: "nhl", arm: false, lastSeason: { avg: { g: 1 }, gp: 2 }, season: { avg: { g: 0 }, gp: 8 }, recent: [] });
    expect(p.line["g"]).toBeCloseTo(0.2);
  });
  it("layers recent form on top and fills hockey stats the season feed lacks", () => {
    const recent = Array.from({ length: 10 }, () => ({ g: 1, hit: 3, blk: 2, min: 18 }));
    const p = projectDailyLine({ sport: "nhl", arm: false, lastSeason: null, season: { avg: { g: 0, hit: 0, blk: 0 }, gp: 30 }, recent });
    expect(p.line["g"]).toBeCloseTo(0.3);
    expect(p.line["hit"]).toBe(3);
    expect(p.line["blk"]).toBe(2);
  });
  it("ignores pinch-hit, mop-up and relief-goalie games", () => {
    expect(realAppearance("mlb", false, { ab: 0, bb: 0, r: 1 })).toBe(false);
    expect(realAppearance("mlb", false, { ab: 4 })).toBe(true);
    expect(realAppearance("mlb", true, { ip: 0 })).toBe(false);
    expect(realAppearance("nhl", true, { gmin: 12 })).toBe(false);
    expect(realAppearance("nhl", true, { gmin: 60 })).toBe(true);
    const p = projectDailyLine({ sport: "mlb", arm: false, lastSeason: null, season: null, recent: [{ ab: 0, bb: 0, r: 1 }, { ab: 4, h: 2 }] });
    expect(p.line["h"]).toBe(2);
    expect(p.line["r"] ?? 0).toBe(0);
  });
  it("returns nothing with no evidence", () => {
    expect(projectDailyLine({ sport: "mlb", arm: true, lastSeason: null, season: null, recent: [] }).basis).toBe("none");
  });
});

describe("opponent factors", () => {
  const games = (opp: string, group: string, pts: number, n: number) => Array.from({ length: n }, (_, i) => ({ opp, group, pts, game: `${opp}-${i}` }));
  it("scores teams that give up more above 1, capped, and shrinks small samples", () => {
    const f = opponentFactors([...games("SEA", "F", 4, 12), ...games("BOS", "F", 2, 12), ...games("NYR", "F", 3, 12), ...games("CHI", "F", 9, 2)]);
    expect(f.get("SEA|F")!).toBeGreaterThan(1);
    expect(f.get("BOS|F")!).toBeLessThan(1);
    expect(f.get("BOS|F")!).toBeGreaterThanOrEqual(1 - OPP_CAP);
    // CHI allows a lot but on 2 games: pulled most of the way back to 1.
    expect(f.get("CHI|F")!).toBeLessThanOrEqual(1 + OPP_CAP);
    expect(f.get("CHI|F")!).toBeLessThan(9 / (126 / 38));
  });
});
