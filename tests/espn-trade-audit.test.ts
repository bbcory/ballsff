import { describe, expect, it } from "vitest";

import { auditTrades, isTrade, mergeTrades, pairsOf, parseActivity, parseTransactions, rosterTrades, sameTrade } from "@/lib/espn-trade-audit";
import { tradeStats, type LoreRosterRow, type LoreTrade } from "@/lib/league-lore";

describe("reading ESPN's logs", () => {
  it("activity log: traded messages become moves; a missing 'from' is the other team", () => {
    const topics = [
      { date: 1730900000000, messages: [{ messageTypeId: 244, targetId: 4262921, from: 3, to: 7 }, { messageTypeId: 244, targetId: 3916387, to: 3 }] },
      { date: 1730800000000, messages: [{ messageTypeId: 178, targetId: 1, to: 2 }] },
      { date: 1730700000000, messages: [{ messageTypeId: 244, targetId: 9, to: 4 }] },
    ];
    const t = parseActivity(topics, () => 10);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ week: 10, teams: [3, 7], moves: [{ player: "4262921", from: 3, to: 7 }, { player: "3916387", from: 7, to: 3 }], sources: ["activity"] });
  });
  it("transaction log: executed trades only", () => {
    const tx = (type: string, status: string) => ({ type, status, scoringPeriodId: 8, items: [{ type: "TRADE", playerId: 1, fromTeamId: 1, toTeamId: 2 }, { type: "TRADE", playerId: 2, fromTeamId: 2, toTeamId: 1 }] });
    const t = parseTransactions([{ week: 8, data: { transactions: [tx("TRADE_ACCEPT", "EXECUTED"), tx("TRADE_PROPOSAL", "PENDING"), tx("TRADE_ACCEPT", "CANCELED")] } }]);
    expect(t.map((x) => x.week)).toEqual([8]);
  });
  it("roster changes: two- and three-team deals, but not one-way moves", () => {
    const wk = (o: Record<string, number>) => new Map(Object.entries(o));
    const t = rosterTrades([
      { week: 4, owners: wk({ a: 1, b: 2, c: 3, d: 1, x: 5 }) },
      { week: 5, owners: wk({ a: 2, b: 3, c: 1, d: 1, x: 6 }) },
    ]);
    expect(t).toHaveLength(1);
    expect(t[0]!.teams).toEqual([1, 2, 3]);
    expect(isTrade([{ player: "x", from: 5, to: 6 }])).toBe(false);
  });
});

describe("matching", () => {
  const A = { week: 6, moves: [{ player: "1", from: 1, to: 2 }, { player: "2", from: 2, to: 1 }] };
  it("same trade if most moves match within two weeks", () => {
    expect(sameTrade(A, { week: 7, moves: [{ player: "1", from: 1, to: 2 }, { player: "2", from: 2, to: 1 }, { player: "3", from: 2, to: 1 }] })).toBe(true);
    expect(sameTrade(A, { week: 10, moves: A.moves })).toBe(false);
    expect(sameTrade(A, { week: 6, moves: [{ player: "1", from: 2, to: 1 }, { player: "9", from: 1, to: 2 }] })).toBe(false);
  });
  it("merges sources, keeping the log's makeup and week over snapshots", () => {
    const snap = { key: "s", week: 7, at: null, teams: [1, 2], moves: A.moves, sources: ["rosters" as const] };
    const log = { key: "l", week: 6, at: 123, teams: [1, 2], moves: [...A.moves, { player: "3", from: 1, to: 2 }], sources: ["transactions" as const] };
    const m = mergeTrades([[log], [snap]]);
    expect(m).toHaveLength(1);
    expect(m[0]).toMatchObject({ week: 6, at: 123, sources: ["transactions", "rosters"] });
    expect(m[0]!.moves).toHaveLength(3);
  });
  it("flags what's missing and what the app has that ESPN doesn't", () => {
    const espn = [{ key: "k1", week: 6, at: null, teams: [1, 2], moves: A.moves, sources: ["activity" as const] }, { key: "k2", week: 9, at: null, teams: [3, 4], moves: [{ player: "5", from: 3, to: 4 }, { player: "6", from: 4, to: 3 }], sources: ["activity" as const] }];
    const { rows, extra } = auditTrades(espn, [{ id: "app1", week: 6, moves: A.moves, source: "espn" }, { id: "app2", week: 2, moves: [{ player: "8", from: 1, to: 3 }, { player: "9", from: 3, to: 1 }], source: "manual" }]);
    expect(rows.map((r) => r.status)).toEqual(["in_app", "missing"]);
    expect(extra.map((e) => e.id)).toEqual(["app2"]);
  });
  it("splits a three-team deal into pairs for two-team storage", () => {
    expect(pairsOf([{ player: "a", from: 1, to: 2 }, { player: "b", from: 2, to: 3 }, { player: "c", from: 3, to: 1 }])).toEqual([{ a: 1, b: 2, aGets: [], bGets: ["a"] }, { a: 2, b: 3, aGets: [], bGets: ["b"] }, { a: 1, b: 3, aGets: ["c"], bGets: [] }]);
  });
});

describe("trade stats", () => {
  const T = (id: string, season: number, week: number, a: string, b: string, aGets: string[], bGets: string[]): LoreTrade => ({ id, season, week, teamA: a, teamB: b, aGets: aGets.map((p) => ({ id: p, name: p.toUpperCase(), pos: "RB" })), bGets: bGets.map((p) => ({ id: p, name: p.toUpperCase(), pos: "WR" })) });
  const R = (season: number, week: number, team: string, player: string, pts: number, slot = "RB"): LoreRosterRow => ({ season, week, team, player, name: player, pos: "RB", slot, pts });
  const trades = [T("t1", 2025, 5, "A", "B", ["x"], ["y"]), T("t2", 2025, 9, "B", "C", ["x"], ["z"]), T("t3", 2026, 3, "A", "B", ["w"], ["v"])];
  const rows = [R(2025, 5, "A", "x", 20), R(2025, 6, "A", "x", 15), R(2025, 4, "A", "x", 30), R(2025, 5, "B", "y", 8), R(2025, 6, "B", "y", 9, "BE"), R(2025, 9, "B", "x", 25), R(2025, 9, "C", "z", 4)];
  const st = tradeStats(trades, rows);
  it("counts the most traded players", () => {
    expect(st.mostTraded[0]).toMatchObject({ player: "x", times: 2, seasons: [2025], teams: ["A", "B"] });
  });
  it("ranks the best players traded for by started points after the trade", () => {
    expect(st.bestAssets.map((a) => [a.player, a.to, a.pts, a.starts])).toEqual([["x", "A", 35, 2], ["x", "B", 25, 1], ["y", "B", 8, 1], ["z", "C", 4, 1]]);
  });
  it("totals each team's net and the most lopsided deals", () => {
    expect(st.teams.find((t) => t.team === "A")).toMatchObject({ trades: 2, got: 35, gave: 8, net: 27 });
    expect(st.biggestWins[0]).toMatchObject({ tradeId: "t1", winner: "A", margin: 27 });
    expect(st.partners[0]).toMatchObject({ a: "A", b: "B", count: 2 });
    expect(st.bySeason).toEqual([{ season: 2026, count: 1 }, { season: 2025, count: 2 }]);
  });
  it("records each team's trade record, best and worst deal, and the player's journey", () => {
    expect(st.teams.find((t) => t.team === "A")).toMatchObject({ won: 1, lost: 0, even: 1, best: { tradeId: "t1", margin: 27 } });
    expect(st.teams.find((t) => t.team === "B")).toMatchObject({ won: 1, lost: 1, worst: { tradeId: "t1", margin: -27 } });
    expect(st.mostTraded[0]!.moves.map((m) => `${m.from}>${m.to}`)).toEqual(["B>A", "C>B"]);
    expect(st.summary).toMatchObject({ trades: 3, players: 6, managers: 3 });
  });
  it("finds steals and busts from points per start before vs after", () => {
    const tr = [T("s1", 2025, 6, "A", "B", ["hot"], ["cold"])];
    const rs = [R(2025, 3, "B", "hot", 6), R(2025, 4, "B", "hot", 6), R(2025, 6, "A", "hot", 20), R(2025, 7, "A", "hot", 22),
      R(2025, 3, "A", "cold", 18), R(2025, 4, "A", "cold", 16), R(2025, 6, "B", "cold", 5), R(2025, 7, "B", "cold", 3)];
    const s2 = tradeStats(tr, rs);
    expect(s2.steals[0]).toMatchObject({ player: "hot", ppgBefore: 6, ppgAfter: 21, jump: 15 });
    expect(s2.busts[0]).toMatchObject({ player: "cold", ppgBefore: 17, ppgAfter: 4, drop: 13 });
    expect(s2.assets.find((x) => x.player === "hot")).toMatchObject({ beforePts: 12, beforeStarts: 2, pts: 42, starts: 2 });
  });
});
