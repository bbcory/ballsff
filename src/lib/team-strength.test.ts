import { describe, expect, it } from "vitest";
import { lineupLosses, rankStrength, teamStrength, type StrengthPlayer } from "./team-strength";

const weeks = [9, 10, 11, 12, 13, 14];
const slots1 = [{ slot: "QB", count: 1 }, { slot: "RB", count: 2 }, { slot: "WR", count: 2 }, { slot: "TE", count: 1 }, { slot: "FLEX", count: 1 }, { slot: "BN", count: 7 }];
const slotsSF = [...slots1, { slot: "SUPERFLEX", count: 1 }];
const pl = (id: string, position: string, pts: number, bye?: number, out = 0, history: number[] = []): StrengthPlayer => ({
  id, name: id, position, history,
  weekly: new Map(weeks.map((w, i) => [w, w === bye || i < out ? 0 : pts])),
});
const core = (tag: string) => [pl(`${tag}r1`, "RB", 15), pl(`${tag}r2`, "RB", 12), pl(`${tag}w1`, "WR", 15), pl(`${tag}w2`, "WR", 12), pl(`${tag}w3`, "WR", 10), pl(`${tag}t`, "TE", 8)];
const repl = { QB: 14, RB: 7, WR: 7, TE: 5 };
const total = (s: ReturnType<typeof teamStrength>) => s.starters + s.depth * 0.125 + s.upside * 0.125;

describe("team strength", () => {
  it("lone QB4 beats QB7 + QB10 in 1-QB", () => {
    const a = teamStrength("a", [...core("a"), pl("qb4", "QB", 22, 10)], slots1, weeks, repl);
    const b = teamStrength("b", [...core("b"), pl("qb7", "QB", 19, 11), pl("qb10", "QB", 17, 12)], slots1, weeks, repl);
    expect(total(a)).toBeGreaterThan(total(b));
  });
  it("two elite QBs edge one", () => {
    const one = teamStrength("a", [...core("a"), pl("q1", "QB", 25, 10)], slots1, weeks, repl);
    const two = teamStrength("b", [...core("b"), pl("q1", "QB", 25, 10), pl("q2", "QB", 24, 12)], slots1, weeks, repl);
    expect(total(two)).toBeGreaterThan(total(one));
  });
  it("superflex counts QB2 as a starter", () => {
    const s = teamStrength("a", [...core("a"), pl("q1", "QB", 25), pl("q2", "QB", 20)], slotsSF, weeks, repl);
    expect(s.byGroup["QB"]).toBeCloseTo(45, 0);
  });
  it("an out-for-season starter lowers the team", () => {
    const healthy = teamStrength("a", [...core("a"), pl("q", "QB", 20)], slots1, weeks, repl);
    const hurt = teamStrength("b", [...core("b").slice(1), pl("br1", "RB", 15, undefined, 6), pl("q", "QB", 20)], slots1, weeks, repl);
    expect(hurt.starters).toBeLessThan(healthy.starters);
  });
  it("stacked byes lower the team", () => {
    const base = (byes: number[]) => [pl("q", "QB", 20), pl("r1", "RB", 15, byes[0]), pl("r2", "RB", 12, byes[1]), pl("w1", "WR", 15, byes[2]), pl("w2", "WR", 12, byes[3]), pl("t", "TE", 8), pl("w3", "WR", 10), pl("bench", "WR", 9)];
    const spread = teamStrength("a", base([9, 10, 11, 12]), slots1, weeks, repl);
    const stacked = teamStrength("b", base([10, 10, 10, 10]), slots1, weeks, repl);
    expect(stacked.starters).toBeLessThan(spread.starters);
    expect(stacked.byeCrunch).toContain(10);
  });
  it("high-upside RB/WR bench beats a backup-QB bench of equal projection", () => {
    const boom = [4, 25, 3, 28, 6, 22];
    const up = teamStrength("a", [...core("a"), pl("q", "QB", 20), pl("x1", "WR", 9, undefined, 0, boom), pl("x2", "RB", 9, undefined, 0, boom)], slots1, weeks, repl);
    const qbs = teamStrength("b", [...core("b"), pl("q", "QB", 20), pl("y1", "QB", 9, undefined, 0, boom), pl("y2", "QB", 9, undefined, 0, boom)], slots1, weeks, repl);
    expect(up.upside).toBeGreaterThan(qbs.upside);
    const ranked = rankStrength([up, qbs]);
    expect(ranked[0]!.team_id).toBe("a");
  });
  it("a standalone bench piece out-values a spiky handcuff", () => {
    const cuff = teamStrength("a", [...core("a"), pl("q", "QB", 20), pl("cuff", "RB", 5, undefined, 0, [2, 3, 24, 2, 22, 3])], slots1, weeks, repl);
    const real = teamStrength("b", [...core("b"), pl("q", "QB", 20), pl("mon", "RB", 10.5, undefined, 0, [9, 12, 10, 11, 14, 10])], slots1, weeks, repl);
    expect(real.upside).toBeGreaterThan(cuff.upside);
    expect(real.assets).toBeGreaterThan(cuff.assets);
  });
  it("bench studs count even behind a stacked lineup", () => {
    const thin = teamStrength("a", [...core("a"), pl("q", "QB", 20)], slots1, weeks, repl);
    const deep = teamStrength("b", [...core("b"), pl("q", "QB", 20), pl("bw1", "WR", 14.7), pl("bw2", "WR", 13.5)], slots1, weeks, repl);
    expect(deep.assets).toBeGreaterThan(thin.assets);
    expect(rankStrength([thin, deep])[0]!.team_id).toBe("b");
  });
});

describe("TE room grade", () => {
  it("TE1 + TE10 beats TE5 + TE14 even when the second TE plays flex", () => {
    const base = [pl("q", "QB", 20), pl("r1", "RB", 15), pl("r2", "RB", 12), pl("w1", "WR", 15), pl("w2", "WR", 12), pl("w3", "WR", 6)];
    const a = teamStrength("a", [...base, pl("te1", "TE", 16), pl("te10", "TE", 9)], slots1, weeks, repl);
    const b = teamStrength("b", [...base, pl("te5", "TE", 11), pl("te14", "TE", 8)], slots1, weeks, repl);
    expect(a.byGroup["TE"]!).toBeGreaterThan(b.byGroup["TE"]!);
  });
});

describe("overall rank", () => {
  it("a clearly better starting lineup outranks a weaker lineup with a deep bench", () => {
    const rows = [
      { starters: 130, depth: 0, assets: 2, upside: 4 },
      { starters: 122, depth: 0, assets: 12, upside: 15 },
      { starters: 110, depth: 2, assets: 5, upside: 5 },
    ].map((r, i) => ({ ...r, team_id: `t${i}`, byGroup: { QB: 20, RB: 30, WR: 40, TE: 10 }, lineup: [], bench: [], byeCrunch: [] }));
    expect(rankStrength(rows as never)[0]!.team_id).toBe("t0");
  });
});

describe("lineup losses", () => {
  const withHealthy = (p: StrengthPlayer, healthy: number) => ({ ...p, healthy });
  it("an injured handcuff who never starts costs nothing", () => {
    // RB1 healthy, his backup Out: the backup wouldn't crack the lineup, so no loss.
    const roster = [
      withHealthy(pl("q", "QB", 20), 20),
      withHealthy(pl("swift", "RB", 17), 17),
      withHealthy(pl("r2", "RB", 13), 13),
      withHealthy(pl("w1", "WR", 15), 15),
      withHealthy(pl("w2", "WR", 13), 13),
      withHealthy(pl("w3", "WR", 12), 12),
      withHealthy(pl("t", "TE", 9), 9),
      { ...withHealthy(pl("monangai", "RB", 0, undefined, 6), 9.5), injury: "Out" },
    ];
    expect(lineupLosses(roster, slots1, weeks, repl, new Set())).toEqual([]);
  });
  it("an injured starter the manager was starting counts, with his real lineup cost", () => {
    const roster = [
      withHealthy(pl("q", "QB", 20), 20),
      { ...withHealthy(pl("rb1", "RB", 0, undefined, 6), 17), injury: "Out" },
      withHealthy(pl("r2", "RB", 13), 13),
      withHealthy(pl("r3", "RB", 8), 8),
      withHealthy(pl("w1", "WR", 15), 15),
      withHealthy(pl("w2", "WR", 13), 13),
      withHealthy(pl("w3", "WR", 12), 12),
      withHealthy(pl("t", "TE", 9), 9),
    ];
    const out = lineupLosses(roster, slots1, weeks, repl, new Set(["rb1"]));
    expect(out.map((l) => l.id)).toEqual(["rb1"]);
    // He'd push r3 (8) out of the lineup: 17 − 8 = 9 a week.
    expect(out[0]!.impact).toBeCloseTo(9, 0);
  });
  it("questionable players are not losses", () => {
    const roster = [withHealthy(pl("q", "QB", 15), 20)].map((p) => ({ ...p, injury: "Questionable" }));
    expect(lineupLosses(roster, slots1, weeks, repl, new Set(["q"]))).toEqual([]);
  });
});

describe("position rooms ignore flex spillover", () => {
  const twoQb = [pl("qa", "QB", 22), pl("qb", "QB", 20)];
  it("a team with no QBs starting five WRs in superflex doesn't out-grade a better WR room", () => {
    // Team A: elite top two plus a solid third; QBs fill QB + SUPERFLEX, so 3 WRs start.
    const a = teamStrength("a", [...twoQb, pl("r1", "RB", 14), pl("r2", "RB", 12), pl("chase", "WR", 20), pl("jj", "WR", 19), pl("zay", "WR", 13), pl("t", "TE", 8)], slotsSF, weeks, repl);
    // Team B: no QBs, five decent WRs soak up FLEX and SUPERFLEX.
    const b = teamStrength("b", [pl("r3", "RB", 14), pl("r4", "RB", 12), pl("m", "WR", 15), pl("ds", "WR", 14), pl("ev", "WR", 14), pl("dg", "WR", 13), pl("x", "WR", 13), pl("t2", "TE", 8)], slotsSF, weeks, repl);
    expect(a.byGroup["WR"]!).toBeGreaterThan(b.byGroup["WR"]!);
  });
  it("a room is graded on its dedicated slots plus one flex-level player", () => {
    const s = teamStrength("a", [pl("w1", "WR", 20), pl("w2", "WR", 15), pl("w3", "WR", 10), pl("w4", "WR", 9), pl("w5", "WR", 8)], slotsSF, weeks, { QB: 30, RB: 30, WR: 9, TE: 30 });
    // 20 + 15 + 10 starters, then depth over replacement: (9-9)*0.6 + 0 = 0.
    expect(s.byGroup["WR"]).toBeCloseTo(45, 0);
  });
});

describe("dynasty room grades", () => {
  const values = new Map<string, number>([["chase", 9800], ["jj", 9400], ["zay", 5200], ["mcm", 6000], ["smith", 3600], ["evans", 1400], ["diggs", 900]]);
  const base = (tag: string) => [pl(`${tag}q`, "QB", 20), pl(`${tag}q2`, "QB", 16), pl(`${tag}r1`, "RB", 14), pl(`${tag}r2`, "RB", 12), pl(`${tag}t`, "TE", 8)];
  const filler = (i: number) => teamStrength(`f${i}`, [...base(`f${i}`), pl(`f${i}w1`, "WR", 12), pl(`f${i}w2`, "WR", 11), pl(`f${i}w3`, "WR", 9)], slotsSF, weeks, repl, values);
  it("young elite WRs beat an aging room that projects about the same this week", () => {
    const young = teamStrength("young", [...base("y"), pl("chase", "WR", 17), pl("jj", "WR", 16), pl("zay", "WR", 12)], slotsSF, weeks, repl, values);
    const old = teamStrength("old", [...base("o"), pl("mcm", "WR", 16), pl("smith", "WR", 15), pl("evans", "WR", 14), pl("diggs", "WR", 14)], slotsSF, weeks, repl, values);
    const ranked = rankStrength([young, old, filler(1), filler(2), filler(3)]);
    const g = (id: string) => ranked.find((r) => r.team_id === id)!.grades["WR"]!;
    expect(g("young")).toBeGreaterThan(g("old"));
  });
  it("redraft (no dynasty values) still grades on room points", () => {
    const a = teamStrength("a", [...base("a"), pl("a1", "WR", 18), pl("a2", "WR", 17)], slotsSF, weeks, repl);
    const b = teamStrength("b", [...base("b"), pl("b1", "WR", 10), pl("b2", "WR", 9)], slotsSF, weeks, repl);
    expect(a.dynastyByGroup).toBeUndefined();
    const ranked = rankStrength([a, b]);
    expect(ranked.find((r) => r.team_id === "a")!.grades["WR"]!).toBeGreaterThan(ranked.find((r) => r.team_id === "b")!.grades["WR"]!);
  });
});
