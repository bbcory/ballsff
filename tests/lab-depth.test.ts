import { describe, expect, it } from "vitest";
import { depthLine, depthMovers, teamDepthCharts } from "@/lib/lab-depth";
import type { LabPlayer } from "@/lib/lab";
import type { UsageWeek } from "@/lib/lab-boards";

const P = (id: string, pos: string, perWeek: number, extra: Partial<LabPlayer> = {}): LabPlayer =>
  ({ id, name: id, pos, team: "CLE", headshot: null, injury: "", sleeperId: null, espnId: null, week: perWeek, next: perWeek, trend: 0, ppg: perWeek, games: 8, floor: 0, ceiling: 0, boom: 0, perWeek, ros: 0, vor: 0, value: 50, opp: "SF", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50, ...extra }) as LabPlayer;
const U = (w: number, o: Partial<UsageWeek>): UsageWeek => ({ w, team: "CLE", tgt: 0, tgtShare: 0, air: null, car: 0, carShare: 0, ppr: 8, ...o });
const weeks = (ws: number[], f: (w: number) => Partial<UsageWeek>) => ws.map((w) => U(w, f(w)));
const ALL = [7, 8, 9, 10, 11, 12];

function league(over: { usage?: Record<string, UsageWeek[]>; players?: LabPlayer[] } = {}) {
  const players = over.players ?? [
    P("watson", "QB", 15), P("sanders", "QB", 2),
    P("lead", "RB", 14), P("change", "RB", 7), P("third", "RB", 2),
    P("wr1", "WR", 15), P("wr2", "WR", 11), P("wr3", "WR", 7), P("te1", "TE", 9),
  ];
  const usage: Record<string, UsageWeek[]> = {
    watson: weeks(ALL, () => ({ att: 34 })),
    sanders: [],
    lead: weeks(ALL, () => ({ car: 17, carShare: 0.62, tgt: 3, tgtShare: 0.09 })),
    change: weeks(ALL, () => ({ car: 7, carShare: 0.26, tgt: 2, tgtShare: 0.06 })),
    third: weeks(ALL, () => ({ car: 2, carShare: 0.07, tgt: 0, tgtShare: 0 })),
    wr1: weeks(ALL, () => ({ tgt: 10, tgtShare: 0.29 })),
    wr2: weeks(ALL, () => ({ tgt: 7, tgtShare: 0.2 })),
    wr3: weeks(ALL, () => ({ tgt: 4, tgtShare: 0.12 })),
    te1: weeks(ALL, () => ({ tgt: 5, tgtShare: 0.15 })),
    ...over.usage,
  };
  const extra = Object.fromEntries(Object.keys(usage).map((id) => [id, { snap: Object.fromEntries(ALL.map((w) => [String(w), id === "lead" ? 64 : 40])), rz: {}, gl: {} }]));
  return { players, intel: { usage, extra, lastWeek: 12 } };
}
const chart = (l = league()) => teamDepthCharts(l.players, l.intel)[0]!;

describe("team depth charts", () => {
  it("orders each position by who has been getting the work", () => {
    const c = chart();
    expect(c.rows.RB.map((r) => r.p.id)).toEqual(["lead", "change", "third"]);
    expect(c.rows.WR.map((r) => r.label)).toEqual(["WR1", "WR2", "WR3"]);
    expect(c.rows.QB[0]!.p.id).toBe("watson");
    expect(c.rows.RB[0]).toMatchObject({ label: "RB1", carries: 17, snap: 64, share: 62, moved: 0, trend: null });
    expect(depthLine(c.rows.RB[0]!)).toBe("64% of snaps · 17 carries · 3 targets · 62% of carries · last 3 games");
  });

  it("shows who moved after the latest week", () => {
    // The change-of-pace back took over the backfield in the latest game.
    const l = league({ usage: {
      lead: [...weeks([7, 8, 9, 10, 11], () => ({ car: 17, carShare: 0.62 })), U(12, { car: 4, carShare: 0.14 })],
      change: [...weeks([7, 8, 9, 10], () => ({ car: 7, carShare: 0.26 })), U(11, { car: 16, carShare: 0.6 }), U(12, { car: 21, carShare: 0.75 })],
    }, players: [P("lead", "RB", 9), P("change", "RB", 12), P("third", "RB", 2), P("watson", "QB", 15)] });
    const c = teamDepthCharts(l.players, l.intel)[0]!;
    expect(c.rows.RB[0]!.p.id).toBe("change");
    expect(c.rows.RB[0]!.trend).toBe("up");
    const movers = depthMovers([c]);
    expect(movers.find((r) => r.p.id === "change")?.moved).toBeGreaterThan(0);
    expect(movers.find((r) => r.p.id === "lead")?.moved).toBeLessThan(0);
  });

  it("starts the quarterback who threw last and can play", () => {
    const took = league({ usage: { watson: weeks([7, 8, 9, 10, 11], () => ({ att: 34 })), sanders: [U(12, { att: 31 })] } });
    const c = chart(took);
    expect(c.rows.QB.map((r) => r.p.id)).toEqual(["sanders", "watson"]);
    expect(c.rows.QB[0]!.note).toBe("New starter");
    // The usual starter is ruled out: the other one starts even though he hasn't thrown.
    const hurt = league();
    hurt.players.find((p) => p.id === "watson")!.injury = "Out";
    expect(chart(hurt).rows.QB[0]!.p.id).toBe("sanders");
  });

  it("takes an IR player off the chart and flags the fill-in for a lead who is out this week", () => {
    const ir = league();
    ir.players.find((p) => p.id === "lead")!.injury = "IR";
    const c = chart(ir);
    expect(c.rows.RB[0]!.p.id).toBe("change");
    expect(c.rows.RB.at(-1)).toMatchObject({ label: "IR", order: 99 });
    const out = league();
    out.players.find((p) => p.id === "lead")!.injury = "Out";
    const c2 = chart(out);
    expect(c2.rows.RB[0]!.p.id).toBe("lead");
    expect(c2.rows.RB[1]).toMatchObject({ fillIn: true, note: "Filling in while lead is out" });
    expect(c.rows.RB[0]!.note).toBe("Lead role with lead on IR");
  });

  it("ignores games for another team and never breaks on missing data", () => {
    const traded = league({ usage: { wr3: weeks(ALL, () => ({ tgt: 11, tgtShare: 0.32, team: "DAL" })) } });
    const row = chart(traded).rows.WR.find((r) => r.p.id === "wr3")!;
    expect(row.targets).toBeNull();
    expect(depthLine(row)).toContain("No games with this team yet");
    expect(teamDepthCharts(league().players, null)).toEqual([]);
    expect(teamDepthCharts(league().players, { usage: {}, lastWeek: null })).toEqual([]);
  });
});
