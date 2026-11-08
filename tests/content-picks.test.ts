import { describe, expect, it } from "vitest";

import { contextOk, diversify, pickTrade, startSitPair } from "@/lib/content-picks";
import type { LabPlayer } from "@/lib/lab";

const P = (id: string, over: Partial<LabPlayer> = {}): LabPlayer => ({
  id, name: id.toUpperCase(), pos: "WR", team: id, headshot: null, injury: "", sleeperId: null, espnId: null, week: 12, next: 12, trend: 0, ppg: 12,
  games: 8, floor: 6, ceiling: 20, boom: 0.2, perWeek: 12, ros: 100, vor: 5, value: 70, opp: "DAL", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50, ...over,
} as LabPlayer);

describe("picking players for posts", () => {
  const ctx = { now: Date.parse("2026-11-12T18:00:00Z"), recent: new Set(["seen"]), week: 10 };
  it("drops hurt, bye, already-playing, questionable and recently used players from forward-looking posts", () => {
    const roles = new Map();
    expect(contextOk(P("a"), "waiver", ctx, roles)).toBe(true);
    expect(contextOk(P("b", { injury: "Out" }), "waiver", ctx, roles)).toBe(false);
    expect(contextOk(P("c", { opp: null }), "smash", ctx, roles)).toBe(false);
    expect(contextOk(P("d", { kickoff: "2026-11-12T01:15:00Z" }), "start_sit", ctx, roles)).toBe(false);
    expect(contextOk(P("e", { injury: "Questionable" }), "start_sit", ctx, roles)).toBe(false);
    expect(contextOk(P("e", { injury: "Questionable" }), "waiver", ctx, roles)).toBe(true);
    expect(contextOk(P("seen"), "booms", ctx, roles)).toBe(false);
    expect(contextOk(P("f"), "waiver", ctx, new Map([["f", { fillIn: true }]]) as never)).toBe(false);
  });

  it("keeps one player per team and two per position on mixed posts", () => {
    const list = [P("a", { team: "KC", pos: "WR" }), P("b", { team: "KC", pos: "RB" }), P("c", { team: "BUF", pos: "WR" }), P("d", { team: "MIA", pos: "WR" }), P("e", { team: "SF", pos: "RB" })];
    expect(diversify(list, 4, true).map((p) => p.id)).toEqual(["a", "c", "e"]);
  });

  it("pairs start/sit players at the same position with close projections", () => {
    const pair = startSitPair([P("a", { pos: "RB", week: 15 }), P("b", { pos: "WR", week: 14.8 }), P("c", { pos: "RB", week: 14.2 })]);
    expect(pair.map((p) => p.id)).toEqual(["a", "c"]);
  });

  it("builds trade posts with the shared trade engine", () => {
    const pool = [P("star", { pos: "RB", vor: 10, value: 90, ppg: 18 }), P("wr1", { pos: "WR", vor: 10, value: 89, ppg: 17 }), P("wr2", { pos: "WR", vor: 6, value: 75, ppg: 17 }), P("te", { pos: "TE", vor: 4, value: 66, ppg: 11 })];
    const fair = pickTrade("trade_fair", pool, null, { ...ctx, recent: new Set() }, 0);
    expect(fair?.verdict).toBe("Fair");
    const trap = pickTrade("trade_trap", pool, null, { ...ctx, recent: new Set() }, 0);
    expect(trap).not.toBeNull();
    expect(trap?.a.length).toBe(1);
  });
});

