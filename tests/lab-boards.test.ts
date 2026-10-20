import { describe, expect, it } from "vitest";
import { dash, gameFlags, handcuffBoard, waiverRisers, type LabIntel } from "@/lib/lab-boards";
import { buildNameIndex, searchPlayers } from "@/lib/lab-ask";
import type { LabPlayer } from "@/lib/lab";

const P = (id: string, over: Partial<LabPlayer> = {}): LabPlayer => ({
  id, name: id, pos: "RB", team: "AAA", headshot: null, injury: "", sleeperId: null, espnId: null, week: 10, next: 10, trend: 0, ppg: 10, games: 5,
  floor: 6, ceiling: 15, boom: 0.2, perWeek: 10, ros: 100, vor: 2, value: 50, opp: "BBB", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50, ...over,
});
const intel = (over: Partial<LabIntel>): LabIntel => ({ season: 2026, week: 6, lastWeek: 5, usage: {}, allowed: [], games: [], odds: [], weather: [], rostered: {}, rosPrev: {}, ...over });
const wk = (w: number, carShare: number, tgtShare = 0.05) => ({ w, tgt: 2, tgtShare, air: 0, car: 10, carShare, ppr: 8 });

describe("handcuffs", () => {
  it("sorts backups by points if the starter sits", () => {
    const players = [P("s1", { perWeek: 18 }), P("b1", { perWeek: 4 }), P("s2", { team: "CCC", perWeek: 10 }), P("b2", { team: "CCC", perWeek: 3 })];
    const board = handcuffBoard(players, intel({ usage: { s1: [wk(5, 0.7)], b1: [wk(5, 0.3)], s2: [wk(5, 0.6)], b2: [wk(5, 0.4)] } }));
    expect(board.map((h) => h.backup.id)).toEqual(["b1", "b2"]);
    expect(board[0]!.ifOut).toBeGreaterThan(board[1]!.ifOut);
  });
});

describe("waiver risers", () => {
  it("ranks by share jump and skips jumps under 5 points", () => {
    const players = [P("big"), P("small")];
    const usage = {
      big: [wk(2, 0.1), wk(3, 0.1), wk(4, 0.1), wk(5, 0.5)],
      small: [wk(2, 0.1), wk(3, 0.1), wk(4, 0.1), wk(5, 0.13)],
    };
    const r = waiverRisers(players, intel({ usage }));
    expect(r.map((x) => x.player.id)).toEqual(["big"]);
    expect(r[0]!.jump).toBe(40);
  });
});

describe("game flags", () => {
  it("flags wind 15+, rain 50%+ and spreads of 7+", () => {
    const flags = gameFlags(intel({
      odds: [{ home: "AAA", away: "BBB", total: 44, spreadHome: -7, impliedHome: 25, impliedAway: 18 }, { home: "CCC", away: "DDD", total: 44, spreadHome: -3, impliedHome: 23, impliedAway: 20 }],
      weather: [{ home: "AAA", windMph: 15, precipPct: 50, tempF: 50, dome: false }, { home: "CCC", windMph: 14, precipPct: 49, tempF: 50, dome: false }],
    }));
    expect(flags).toHaveLength(1);
    expect(flags[0]!.flags).toHaveLength(3);
  });
  it("shows a dash for missing numbers", () => {
    expect(dash(null)).toBe("—");
    expect(dash(12, "%")).toBe("12%");
  });
});

describe("fuzzy search", () => {
  const index = buildNameIndex([{ id: "1", name: "Jaxon Smith-Njigba" }, { id: "2", name: "Amon-Ra St. Brown" }, { id: "3", name: "Puka Nacua" }]);
  it("handles nicknames, initials and typos", () => {
    expect(searchPlayers("jsn", index)[0]?.id).toBe("1");
    expect(searchPlayers("amon ra", index)[0]?.id).toBe("2");
    expect(searchPlayers("nacau", index)[0]?.id).toBe("3");
  });
});

import { splitCsv } from "../src/lib/lab-usage-extra.server";
describe("nflverse csv", () => {
  it("keeps quoted commas inside one field", () => {
    expect(splitCsv('1,"A, B ""x""",3')).toEqual(["1", 'A, B "x"', "3"]);
  });
});

describe("comboLeaders", () => {
  it("averages per-stat percentiles and drops players missing a stat", async () => {
    const B = await import("../src/lib/lab-boards");
    const mk = (id: string) => ({ id, name: id, pos: "WR", team: "X" }) as never;
    const wk = (tgt: number, share: number) => ({ w: 1, tgt, tgtShare: share, air: null, car: 0, carShare: null, ppr: 10 });
    const intel = { lastWeek: 1, usage: { a: [wk(10, 0.3)], b: [wk(5, 0.1)], c: [{ ...wk(8, 0.2), tgtShare: null }] }, extra: {} } as never;
    const rows = B.comboLeaders([mk("a"), mk("b"), mk("c")], intel, ["tgt", "tgtShare"]);
    expect(rows.map((r) => r.player.id)).toEqual(["a", "b"]);
    expect(rows[0]!.score).toBe(100);
    expect(rows[1]!.score).toBe(0);
  });
});
