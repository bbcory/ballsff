import { describe, expect, it } from "vitest";
import { unitGrades, type PffSeason } from "@/lib/pff-model";
import { pffEffects, LAYER_CAPS, type PffContext } from "@/lib/projection-layers";
import { compactWeek } from "@/lib/pff.server";

describe("PFF data", () => {
  it("targets per route = targets / routes, and missing stats stay missing", () => {
    const w = compactWeek({ rec_routes: 40, rec_targets: 10, rec_route_rate: 90 });
    expect(w.tprr).toBe(25);
    expect(w.grPass).toBeUndefined();
  });
  it("unit grades are snap-weighted and never include later weeks", () => {
    const s: PffSeason = { players: {}, teams: { NYJ: { "1": { pbG: 70 * 100, pbS: 100 }, "2": { pbG: 50 * 300, pbS: 300 }, "3": { pbG: 90 * 100, pbS: 100 } } } };
    expect(unitGrades(s, 2)["NYJ"]!.pb).toBe(55);
    expect(unitGrades(s, 2)["NYJ"]!.games).toBe(2);
  });
  it("a jump in route participation lifts receiving, capped at 10%", () => {
    const ctx: PffContext = {
      players: { wr: [{ routes: 20, routeRate: 50, tgt: 4 }, { routes: 20, routeRate: 50, tgt: 4 }, { routes: 38, routeRate: 95, tgt: 9 }, { routes: 38, routeRate: 95, tgt: 9 }] },
      units: { NYJ: { games: 4, db: 160 }, BUF: { games: 4, db: 160 } },
    };
    const e = pffEffects(ctx, { id: "wr", position: "WR", team: "NYJ", opponent: "BUF", touches: 6, deep: false, targets: 5 }).find((x) => x.key === "routes")!;
    expect(e.scale[0]!.mult).toBeGreaterThan(1);
    expect(e.scale[0]!.mult).toBeLessThanOrEqual(1 + LAYER_CAPS.routes);
  });
  it("fewer routes never lifts a receiver, even when his targets ran low (Tee Higgins, Dec 2026)", () => {
    const ctx: PffContext = {
      players: { wr: [{ routes: 38, routeRate: 95, tgt: 4 }, { routes: 38, routeRate: 95, tgt: 4 }, { routes: 33, routeRate: 87, tgt: 3 }, { routes: 33, routeRate: 87, tgt: 3 }] },
      units: { CIN: { games: 4, db: 160 } },
    };
    const e = pffEffects(ctx, { id: "wr", position: "WR", team: "CIN", opponent: "CAR", touches: 3, deep: false, targets: 3 }).find((x) => x.key === "routes");
    expect(e === undefined || e.scale[0]!.mult <= 1).toBe(true);
  });
  it("no routes layer for a player with fewer than 3 charted weeks", () => {
    const ctx: PffContext = { players: { wr: [{ routes: 30, routeRate: 80, tgt: 6 }] }, units: { NYJ: { games: 4, db: 160 } } };
    expect(pffEffects(ctx, { id: "wr", position: "WR", team: "NYJ", opponent: "BUF", touches: 6, deep: false, targets: 6 }).find((x) => x.key === "routes")).toBeUndefined();
  });
});
