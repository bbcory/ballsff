import { describe, expect, it } from "vitest";
import { summarizeAccuracy, type AccuracyRow } from "../src/lib/daily-accuracy";

const row = (proj: number, actual: number | null, base: number | null, played: boolean | null = true, day = "2026-11-01", g = "F"): AccuracyRow => ({ game_date: day, pos_group: g, proj, base, actual, played });

describe("daily projection accuracy", () => {
  it("scores misses, bias and the baseline, skipping scratches and ungraded rows", () => {
    const s = summarizeAccuracy("nhl", [row(2, 3, 1), row(3, 1, 3), row(5, 0, 5, false), row(4, null, 2, null)]);
    expect(s.n).toBe(2);
    expect(s.mae).toBe(1.5);
    expect(s.baseMae).toBe(2);
    expect(s.bias).toBe(0.5);
    expect(s.closeRate).toBe(50);
    expect(s.beatBase).toBe(50);
  });
  it("breaks down by day and group", () => {
    const s = summarizeAccuracy("nba", [row(20, 25, 18, true, "2026-11-02", "G"), row(30, 30, 25, true, "2026-11-01", "C")]);
    expect(s.byDay[0]!.day).toBe("2026-11-02");
    expect(s.byGroup.map((g) => g.group).sort()).toEqual(["C", "G"]);
  });
  it("is empty with nothing graded", () => {
    expect(summarizeAccuracy("mlb", []).mae).toBeNull();
  });
});

import { depthRooms, scheduleStrength, type LabDailyPlayer } from "../src/lib/lab-daily";

const lp = (o: Partial<LabDailyPlayer>): LabDailyPlayer => ({ id: o.name ?? "x", name: "x", team: "BOS", pos: ["G"], headshot: null, injury: "", proj: 3, value: 3, rank: 1, gp: 10, season: 3, last5: null, last10: null, recent: 0, rostered: null, change: null, next: null, stats: {}, ...o });

describe("Lab schedule strength and backups", () => {
  it("scores a schedule by what the opponents allow", () => {
    const sched = [
      { team: "A", days: [{ day: "2026-11-08", opp: "SOFT", home: true }, { day: "2026-11-09", opp: "SOFT", home: false }], games7: 2, games14: 2 },
      { team: "B", days: [{ day: "2026-11-08", opp: "HARD", home: true }], games7: 1, games14: 1 },
    ];
    const dvp = [{ team: "SOFT", allowed: { F: { perGame: 6, rank: 1, games: 10 } } }, { team: "HARD", allowed: { F: { perGame: 4, rank: 2, games: 10 } } }];
    const s = scheduleStrength(sched, dvp, "F", 7, "2026-11-08");
    expect(s[0]!.team).toBe("A");
    expect(s[0]!.ease).toBeCloseTo(1.2);
    expect(s[1]!.ease).toBeCloseTo(0.8);
  });
  it("lists goalies starter first and flags an injured starter", () => {
    const rooms = depthRooms([lp({ name: "S", gp: 30, injury: "Out" }), lp({ name: "B", gp: 10 })], "nhl");
    expect(rooms[0]!.players[0]!.p.name).toBe("S");
    expect(rooms[0]!.players[0]!.share).toBe(75);
    expect(rooms[0]!.opening).toBe(true);
  });
  it("finds the closer and next in line", () => {
    const rooms = depthRooms([lp({ name: "C", pos: ["RP"], stats: { sv: 0.5 } }), lp({ name: "N", pos: ["RP"], stats: { hld: 0.4 } }), lp({ name: "SP", pos: ["SP"], stats: { sv: 1 } })], "mlb");
    expect(rooms[0]!.players.map((x) => x.role)).toEqual(["Closer", "Next in line"]);
  });
});
