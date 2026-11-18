import { describe, expect, it } from "vitest";
import { draftJourneys } from "../src/lib/draft-journey";

const pick = (overall: number, team: string, player: string, pos = "RB") => ({ season: 2024, overall, round: 1, team, player, name: player, pos });
const row = (week: number, team: string, player: string, pts: number, slot = "RB") => ({ season: 2024, week, team, player, name: player, pos: "RB", slot, pts });

describe("draftJourneys", () => {
  it("splits points per game before and after a trade and shows the trade", () => {
    const rows = [1, 2, 3, 4].map((w) => row(w, "A", "p1", 10)).concat([5, 6, 7, 8].map((w) => row(w, "B", "p1", 20)));
    const trades = [{ id: "t", season: 2024, week: 5, teamA: "A", teamB: "B", aGets: [{ id: "x", name: "X", pos: "WR" }], bGets: [{ id: "p1", name: "p1", pos: "RB" }] }];
    const [j] = draftJourneys([pick(1, "A", "p1")], rows, trades);
    expect(j!.withTeam.ppg).toBe(10);
    expect(j!.after).toMatchObject({ kind: "trade", ppg: 20, games: 4 });
    expect(j!.path).toEqual([{ season: 2024, week: 5, kind: "trade", from: "A", to: "B", got: ["X"] }]);
    expect(j!.endTeam).toBe("B");
    expect(j!.season.ppg).toBe(15);
  });

  it("flags a drop when he disappears before the season ends", () => {
    const rows = [row(1, "A", "p1", 5), row(2, "A", "p1", 3), ...[1, 2, 3, 4, 5, 6].map((w) => row(w, "C", "other", 9))];
    const [j] = draftJourneys([pick(1, "A", "p1")], rows, []);
    expect(j!.path.at(-1)).toMatchObject({ kind: "dropped", week: 3, from: "A" });
    expect(j!.endTeam).toBeNull();
  });

  it("uses weekly points plus trades for a season with no roster rows", () => {
    const trades = [{ id: "t", season: 2024, week: 3, teamA: "A", teamB: "B", aGets: [], bGets: [{ id: "p1", name: "p1", pos: "RB" }] }];
    const [j] = draftJourneys([pick(1, "A", "p1"), pick(2, "B", "p2")], [], trades, { season: 2024, lastWeek: 4, pts: new Map([["p1", { 1: 10, 2: 12, 3: 30, 4: 0 }], ["p2", { 1: 60 }]]) });
    expect(j!.withTeam).toMatchObject({ games: 2, ppg: 11 });
    expect(j!.after).toMatchObject({ kind: "trade", games: 1, ppg: 30 });
    expect(j!.finish).toBe(2);
    expect(j!.posRank).toBe(1);
  });
});

describe("draftJourneys current season", () => {
  const trades = [{ id: "t", season: 2024, week: 9, teamA: "B", teamB: "A", aGets: [{ id: "p1", name: "p1", pos: "WR" }], bGets: [] }];
  it("ends a traded player on his new team even when the trade is newer than the last finished week", () => {
    const [j] = draftJourneys([pick(1, "A", "p1")], [], trades, { season: 2024, lastWeek: 8, pts: new Map([["p1", { 1: 10, 8: 12 }]]), now: new Map([["p1", "B"]]) });
    expect(j!.endTeam).toBe("B");
    expect(j!.current).toBe(true);
    expect(j!.path.filter((s) => s.kind === "dropped")).toHaveLength(0);
  });
  it("doesn't call an injured player dropped, and uses today's roster for real drops", () => {
    const pts = new Map([["inj", { 1: 20, 2: 18 }], ["cut", { 1: 4, 2: 5, 3: 6 }]]);
    const now = new Map([["inj", "A"]]);
    const [inj, cut] = draftJourneys([pick(1, "A", "inj"), pick(2, "A", "cut")], [], [], { season: 2024, lastWeek: 8, pts, now });
    expect(inj!.endTeam).toBe("A");
    expect(inj!.path).toHaveLength(0);
    expect(cut!.endTeam).toBeNull();
    expect(cut!.path.at(-1)).toMatchObject({ kind: "dropped", approx: true });
  });
  it("reads ESPN weekly owners: drop week and pickup", () => {
    const owners = new Map([["p1", { 1: "A", 2: "A", 3: null, 4: "C" } as Record<number, string | null>]]);
    const [j] = draftJourneys([pick(1, "A", "p1")], [], [], { season: 2024, lastWeek: 4, pts: new Map([["p1", { 1: 9, 2: 9, 3: 2, 4: 15 }]]), owners, now: new Map([["p1", "C"]]) });
    expect(j!.path).toEqual([{ season: 2024, week: 3, kind: "dropped", from: "A", to: null }, { season: 2024, week: 4, kind: "moved", from: null, to: "C" }]);
    expect(j!.withTeam).toMatchObject({ games: 2, ppg: 9 });
    expect(j!.after).toMatchObject({ kind: "dropped" });
    expect(j!.endTeam).toBe("C");
  });
});

describe("draftJourneys mid-season startup league", () => {
  it("counts points for the team only from the league's first week", () => {
    // Drafted before week 11; weeks 1–10 were before the league existed.
    const pts = new Map([["star", { 1: 25, 2: 30, 9: 20, 10: 22 }]]);
    const [j] = draftJourneys([pick(1, "A", "star")], [], [], { season: 2024, lastWeek: 10, pts, now: new Map([["star", "A"]]), firstWeek: 11 });
    expect(j!.withTeam.pts).toBe(0);
    expect(j!.withTeam.games).toBe(0);
    expect(j!.path).toHaveLength(0); // no "dropped" for the weeks before the league
    expect(j!.endTeam).toBe("A");
    expect(j!.season.pts).toBe(97); // his own season stays complete
  });
  it("counts the league weeks once they're played", () => {
    const pts = new Map([["star", { 10: 22, 11: 18, 12: 12 }]]);
    const [j] = draftJourneys([pick(1, "A", "star")], [], [], { season: 2024, lastWeek: 12, pts, now: new Map([["star", "A"]]), firstWeek: 11 });
    expect(j!.withTeam.pts).toBe(30);
    expect(j!.withTeam.games).toBe(2);
  });
});
