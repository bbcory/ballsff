import { describe, expect, it } from "vitest";
import { chainRetros, retroTrade, type RetroPlayerFacts, type RetroTradeInput } from "../src/lib/trade-retro";
import { tradeHoldRows, tradeStats, type LoreRosterRow, type LoreTrade } from "../src/lib/league-lore";

const P = (id: string, position: string, proj: number, pts: number[]): RetroPlayerFacts => ({
  id, name: id, position, nflTeam: null, headshot: null, injury: null, bye: null,
  proj: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, proj])),
  pts: Object.fromEntries(pts.map((v, i) => [i + 1, v])),
});
const ctx = { lastFinal: 6, currentWeek: 7, finalWeek: 8 };

describe("chain credit in trade retros", () => {
  // Week 2: A gets "bust" (scores nothing) from B for "mid".
  // Week 2, an hour later: A flips "bust" to C for "stud".
  const facts = new Map([
    ["bust", P("bust", "WR", 12, [0, 0, 0, 0, 0, 0])],
    ["mid", P("mid", "WR", 12, [12, 12, 12, 12, 12, 12])],
    ["stud", P("stud", "WR", 20, [30, 30, 30, 30, 30, 30])],
  ]);
  const t1: RetroTradeInput = { id: "t1", date: "2026-09-15T16:00:00Z", effectiveWeek: 2, teamA: "A", teamB: "B", items: [{ playerId: "bust", from: "B", to: "A" }, { playerId: "mid", from: "A", to: "B" }] };
  const t2: RetroTradeInput = { id: "t2", date: "2026-09-15T17:00:00Z", effectiveWeek: 2, teamA: "A", teamB: "C", items: [{ playerId: "bust", from: "A", to: "C" }, { playerId: "stud", from: "C", to: "A" }] };
  const raw = [retroTrade(t1, facts, ctx), retroTrade(t2, facts, ctx)];
  const [c1, c2] = chainRetros([t1, t2], raw, ctx);

  it("without chain credit the flip looks like a loss for A", () => {
    expect(raw[0]!.winnerNow).not.toBe("A");
  });
  it("A's first deal counts what A got for the flipped player", () => {
    expect(c1!.winnerNow).toBe("A");
    const bust = c1!.sides[0].receives[0]!;
    expect(bust.flip).toMatchObject({ tradeId: "t2", got: ["stud"], heldPts: 0 });
    expect(bust.valueNow).toBe(c2!.sides[0].nowIn);
  });
  it("both sides of the first deal use the same number", () => {
    expect(c1!.sides[1].nowOut).toBe(c1!.sides[0].nowIn);
  });
  it("the later deal is unchanged", () => {
    expect(c2).toEqual(raw[1]);
  });
  it("trades with no flips pass through untouched", () => {
    const solo = [retroTrade(t2, facts, ctx)];
    expect(chainRetros([t2], solo, ctx)).toEqual(solo);
  });
});

describe("chain credit in league lore trade stats", () => {
  const row = (week: number, team: string, player: string, pts: number): LoreRosterRow => ({ season: 2026, week, team, player, name: player, pos: "WR", slot: "WR", pts });
  const rows: LoreRosterRow[] = [];
  for (let w = 1; w <= 6; w++) {
    rows.push(row(w, w < 3 ? "A" : "B", "mid", 12));
    rows.push(row(w, w < 3 ? "C" : "A", "stud", 30));
  }
  const trades: LoreTrade[] = [
    { id: "t1", season: 2026, week: 3, teamA: "A", teamB: "B", aGets: [{ id: "bust", name: "bust", pos: "WR" }], bGets: [{ id: "mid", name: "mid", pos: "WR" }], at: "2026-09-15T16:00:00Z" },
    { id: "t2", season: 2026, week: 3, teamA: "A", teamB: "C", aGets: [{ id: "stud", name: "stud", pos: "WR" }], bGets: [{ id: "bust", name: "bust", pos: "WR" }], at: "2026-09-15T17:00:00Z" },
  ];
  const st = tradeStats(trades, rows);
  it("A wins the first deal through the flip", () => {
    const w = st.biggestWins.find((x) => x.tradeId === "t1");
    expect(w).toMatchObject({ winner: "A", won: 120, lost: 48 });
    expect(st.assets.find((x) => x.tradeId === "t1" && x.player === "bust")).toMatchObject({ pts: 0, value: 120, flip: { tradeId: "t2", held: 0, share: 1 } });
  });
  it("team totals still count each point once", () => {
    const a = st.teams.find((t) => t.team === "A")!;
    expect(a.got).toBe(120);
    expect(a.gave).toBe(48);
    expect(a.won).toBe(2);
  });
});

describe("players a team no longer has", () => {
  const facts = new Map([
    ["cut", P("cut", "WR", 15, [15, 15, 15, 15, 15, 15])],
    ["kept", P("kept", "WR", 15, [15, 15, 15, 15, 15, 15])],
  ]);
  const t: RetroTradeInput = { id: "t", date: "2026-09-15T16:00:00Z", effectiveWeek: 2, teamA: "A", teamB: "B", items: [{ playerId: "cut", from: "B", to: "A" }, { playerId: "kept", from: "A", to: "B" }] };
  it("stop earning rest-of-season value once off the roster", () => {
    const current = new Map([["A", new Set<string>()], ["B", new Set(["kept"])]]);
    const r = retroTrade(t, facts, { ...ctx, current });
    const cut = r.sides[0].receives[0]!;
    expect(cut.gone).toBe(true);
    expect(cut.rosNow).toBe(0);
    expect(r.sides[1].receives[0]!.rosNow).toBeGreaterThan(0);
    expect(r.winnerNow === "B" || r.sides[1].nowNet > 0).toBe(true);
  });
  it("without roster info nothing changes", () => {
    expect(retroTrade(t, facts, ctx).sides[0].receives[0]!.gone).toBe(false);
  });
});

describe("current-season trade rows", () => {
  const trades: LoreTrade[] = [
    { id: "t1", season: 2026, week: 3, teamA: "A", teamB: "B", aGets: [{ id: "p", name: "p", pos: "WR" }], bGets: [{ id: "q", name: "q", pos: "RB" }], at: "2026-09-20T00:00:00Z" },
    { id: "t2", season: 2026, week: 5, teamA: "C", teamB: "A", aGets: [{ id: "p", name: "p", pos: "WR" }], bGets: [{ id: "r", name: "r", pos: "TE" }], at: "2026-10-04T00:00:00Z" },
  ];
  const pts = new Map([["p", { 1: 10, 2: 10, 3: 20, 4: 20, 5: 30, 6: 30, 7: 99 }], ["q", { 3: 5, 4: 5 }], ["r", { 5: 8, 6: 8 }]]);
  const rows = tradeHoldRows(trades, 2026, pts, 6);
  it("follows each player from team to team through the trades", () => {
    const p = rows.filter((r) => r.player === "p").map((r) => `${r.week}${r.team}`);
    expect(p).toEqual(["1B", "2B", "3A", "4A", "5C", "6C"]);
  });
  it("gives the deals real values", () => {
    const st = tradeStats(trades, rows);
    expect(st.assets.find((x) => x.tradeId === "t1" && x.player === "p")).toMatchObject({ pts: 40, value: 56, flip: { tradeId: "t2" } });
    expect(st.biggestWins.find((x) => x.tradeId === "t1")?.winner).toBe("A");
  });
});
