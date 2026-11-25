import { describe, expect, it } from "vitest";
import { draftWhatIf, pickPoints, retroTrade, verdictFor, type RetroPlayerFacts } from "./trade-retro";
import { pickValue } from "./dynasty";

const P = (id: string, position: string, proj: number, pts: (number | null)[]): RetroPlayerFacts => ({
  id, name: id, position, nflTeam: null, headshot: null, injury: null, bye: null,
  proj: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, proj])),
  pts: Object.fromEntries(pts.map((v, i) => [i + 1, v]).filter(([, v]) => v !== null)) as Record<number, number>,
});
const ctx = { lastFinal: 6, currentWeek: 7, finalWeek: 17 };

describe("trade retro", () => {
  it("verdict tiers follow the margin cut-offs (60 heist, 25 clear)", () => {
    expect(verdictFor(61)).toBe("heist");
    expect(verdictFor(-40)).toBe("clear");
    expect(verdictFor(24)).toBe("even");
  });

  it("an even deal that the injured side loses flips to the healthy side", () => {
    const star = P("star", "RB", 18, [20, 20, 20, null, null, null]); // hurt after week 3
    const other = P("other", "WR", 18, [20, 20, 20, 25, 25, 25]);
    star.proj = { ...star.proj, 7: 0, 8: 0 };
    const facts = new Map([[star.id, star], [other.id, other]]);
    const r = retroTrade({ id: "t", date: "", effectiveWeek: 1, teamA: "A", teamB: "B", items: [{ playerId: "star", from: "B", to: "A" }, { playerId: "other", from: "A", to: "B" }] }, facts, ctx);
    expect(r.winnerThen).toBeNull();
    expect(r.winnerNow).toBe("B");
    expect(r.sides[0].receives[0]!.gamesMissed).toBe(3);
  });

  it("three bench bodies don't beat one star (only points above waiver level count)", () => {
    const star = P("star", "WR", 20, [20, 20, 20, 20, 20, 20]);
    const filler = ["a", "b", "c"].map((id) => P(id, "WR", 8, [8, 8, 8, 8, 8, 8]));
    const facts = new Map([star, ...filler].map((p) => [p.id, p]));
    const r = retroTrade({ id: "t", date: "", effectiveWeek: 1, teamA: "A", teamB: "B", items: [{ playerId: "star", from: "B", to: "A" }, ...filler.map((f) => ({ playerId: f.id, from: "A", to: "B" }))] }, facts, ctx);
    expect(r.winnerNow).toBe("A");
  });
});

describe("draft what-if", () => {
  it("starts by pre-game projection, not by actual score", () => {
    const qbHigh = P("q1", "QB", 20, [5]);
    const qbLow = P("q2", "QB", 10, [40]);
    const res = draftWhatIf({
      teams: ["A", "B"],
      drafted: new Map([["A", [qbHigh, qbLow]], ["B", []]]),
      slots: [{ slot: "QB", count: 1 }],
      weeks: [1],
      games: [{ week: 1, home: "A", away: "B" }],
      actual: (t) => (t === "B" ? 10 : 30),
    });
    expect(res[0]!.weeks[0]!.draftedScore).toBe(5);
    // vs B's drafted roster (empty) A wins; vs B's real 10 pts A loses
    expect(res[0]!.drafted.w).toBe(1);
    expect(res[0]!.vsReal.l).toBe(1);
    expect(res[0]!.real.w).toBe(1);
    expect(res[0]!.movesWins).toBe(0);
  });
  it("falls back to prior-week average when a projection is missing", () => {
    const qb: RetroPlayerFacts = { ...P("q", "QB", 0, [20, 20]), proj: {} };
    const res = draftWhatIf({ teams: ["A", "B"], drafted: new Map([["A", [qb]], ["B", []]]), slots: [{ slot: "QB", count: 1 }], weeks: [1, 2], games: [], actual: () => 0 });
    expect(res[0]!.weeks[0]!.draftedScore).toBe(0);
    expect(res[0]!.weeks[1]!.draftedScore).toBe(20);
  });
});

describe("picks in after-the-fact grades", () => {
  it("a 1st-round pick counts for the side that got it", () => {
    const wr = P("wr", "WR", 10, [10, 10, 10, 10, 10, 10]);
    const facts = new Map([[wr.id, wr]]);
    const base = { id: "t", date: "2026-10-01", effectiveWeek: 1, teamA: "A", teamB: "B", items: [{ playerId: "wr", from: "A", to: "B" }] };
    const without = retroTrade(base, facts, ctx);
    const withPick = retroTrade({ ...base, picks: [{ id: "p1", label: "2027 Round 1 pick", from: "B", to: "A", value: pickPoints(pickValue(1, null, 0)) }] }, facts, ctx);
    expect(withPick.sides[0].picksIn.map((k) => k.label)).toEqual(["2027 Round 1 pick"]);
    expect(withPick.sides[0].nowNet).toBeGreaterThan(without.sides[0].nowNet);
  });
});
