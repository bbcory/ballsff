import { describe, expect, it } from "vitest";
import {
  assertAllInLeague,
  chunk,
  collectByIds,
  pickInLeague,
  pickYearRows,
  storedTradeItemsProblem,
  tradeScopeProblem,
  type TradeScope,
} from "./league-write-scope";

const mine = new Set(["a1", "a2", "a3"]);

describe("chunk", () => {
  it("splits evenly and keeps the remainder", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
  it("returns nothing for an empty list", () => {
    expect(chunk([], 3)).toEqual([]);
  });
});

describe("collectByIds", () => {
  it("pages past the row cap instead of dropping rows", async () => {
    const all = Array.from({ length: 25 }, (_, i) => ({ n: i }));
    const calls: [number, number][] = [];
    const rows = await collectByIds(["x"], async (_ids, from, to) => {
      calls.push([from, to]);
      return { data: all.slice(from, to + 1), error: null };
    }, 100, 10);
    expect(rows).toHaveLength(25);
    expect(calls).toEqual([[0, 9], [10, 19], [20, 29]]);
  });

  it("chunks ids and de-duplicates them", async () => {
    const seen: string[][] = [];
    await collectByIds(["a", "b", "a", "c"], async (ids) => {
      seen.push(ids);
      return { data: [], error: null };
    }, 2);
    expect(seen).toEqual([["a", "b"], ["c"]]);
  });

  it("makes no request when there are no ids", async () => {
    let calls = 0;
    const rows = await collectByIds([], async () => {
      calls += 1;
      return { data: [], error: null };
    });
    expect(rows).toEqual([]);
    expect(calls).toBe(0);
  });

  it("surfaces database errors", async () => {
    await expect(
      collectByIds(["a"], async () => ({ data: null, error: { message: "boom" } })),
    ).rejects.toThrow("boom");
  });
});

describe("assertAllInLeague", () => {
  it("passes when every id is in the league", () => {
    expect(() => assertAllInLeague(["a1", "a2"], mine)).not.toThrow();
  });
  it("rejects another league's id", () => {
    expect(() => assertAllInLeague(["a1", "b1"], mine)).toThrow();
  });
  it("rejects missing ids", () => {
    expect(() => assertAllInLeague([null], mine)).toThrow();
    expect(() => assertAllInLeague([""], mine)).toThrow();
  });
});

describe("pickInLeague", () => {
  it("accepts a pick originally or currently owned in the league", () => {
    expect(pickInLeague({ original_team_id: "a1", current_team_id: "a2" }, mine)).toBe(true);
    expect(pickInLeague({ original_team_id: "b1", current_team_id: "a2" }, mine)).toBe(true);
  });
  it("rejects another league's pick and missing picks", () => {
    expect(pickInLeague({ original_team_id: "b1", current_team_id: "b2" }, mine)).toBe(false);
    expect(pickInLeague(null, mine)).toBe(false);
  });
});

describe("pickYearRows", () => {
  it("creates one pick per round for each of this league's teams only", () => {
    const rows = pickYearRows(["a1", "a2"], 2029, 3);
    expect(rows).toHaveLength(6);
    expect(new Set(rows.map((r) => r.original_team_id))).toEqual(new Set(["a1", "a2"]));
    expect(rows.every((r) => r.original_team_id === r.current_team_id && r.year === 2029)).toBe(true);
  });
  it("refuses absurd round counts and years", () => {
    expect(() => pickYearRows(["a1"], 2029, 0)).toThrow();
    expect(() => pickYearRows(["a1"], 2029, 1_000_000)).toThrow();
    expect(() => pickYearRows(["a1"], 2029, 2.5)).toThrow();
    expect(() => pickYearRows(["a1"], 99999, 3)).toThrow();
  });
});

describe("tradeScopeProblem", () => {
  const scope: TradeScope = {
    teamIds: mine,
    playerIds: new Set(["p1", "p2"]),
    pickIds: new Set(["k1"]),
  };
  const ok = {
    team_a_id: "a1",
    team_b_id: "a2",
    items: [
      { kind: "player", id: "p1", from_team_id: "a1", to_team_id: "a2" },
      { kind: "pick", id: "k1", from_team_id: "a2", to_team_id: "a1" },
    ],
  };

  it("allows a trade fully inside the league", () => {
    expect(tradeScopeProblem(ok, scope)).toBeNull();
  });
  it("blocks a team from another league", () => {
    expect(tradeScopeProblem({ ...ok, team_b_id: "b1" }, scope)).not.toBeNull();
  });
  it("blocks a player from another league", () => {
    const items = [{ kind: "player", id: "other-league-player", from_team_id: "a1", to_team_id: "a2" }];
    expect(tradeScopeProblem({ ...ok, items }, scope)).not.toBeNull();
  });
  it("blocks a pick from another league", () => {
    const items = [{ kind: "pick", id: "other-league-pick", from_team_id: "a1", to_team_id: "a2" }];
    expect(tradeScopeProblem({ ...ok, items }, scope)).not.toBeNull();
  });
  it("allows a three-team trade inside the league", () => {
    const items = [
      { kind: "player", id: "p1", from_team_id: "a1", to_team_id: "a3" },
      { kind: "player", id: "p2", from_team_id: "a3", to_team_id: "a2" },
      { kind: "pick", id: "k1", from_team_id: "a2", to_team_id: "a1" },
    ];
    expect(tradeScopeProblem({ ...ok, items }, scope)).toBeNull();
  });
  it("allows four teams but not five", () => {
    const wide: TradeScope = { ...scope, teamIds: new Set(["a1", "a2", "a3", "a4", "a5"]) };
    const four = [
      { kind: "player", id: "p1", from_team_id: "a1", to_team_id: "a3" },
      { kind: "player", id: "p2", from_team_id: "a2", to_team_id: "a4" },
    ];
    expect(tradeScopeProblem({ ...ok, items: four }, wide)).toBeNull();
    const five = [...four, { kind: "pick", id: "k1", from_team_id: "a4", to_team_id: "a5" }];
    expect(tradeScopeProblem({ ...ok, items: five }, wide)).not.toBeNull();
  });
  it("blocks a third team from another league", () => {
    const items = [{ kind: "player", id: "p1", from_team_id: "a1", to_team_id: "b1" }];
    expect(tradeScopeProblem({ ...ok, items }, scope)).not.toBeNull();
  });
  it("blocks a team sending a piece to itself", () => {
    const items = [{ kind: "player", id: "p1", from_team_id: "a1", to_team_id: "a1" }];
    expect(tradeScopeProblem({ ...ok, items }, scope)).not.toBeNull();
  });
  it("blocks a team trading with itself and unknown asset kinds", () => {
    expect(tradeScopeProblem({ ...ok, team_b_id: "a1" }, scope)).not.toBeNull();
    const items = [{ kind: "cash", id: "p1", from_team_id: "a1", to_team_id: "a2" }];
    expect(tradeScopeProblem({ ...ok, items }, scope)).not.toBeNull();
  });
  it("re-checks stored items before a trade is applied", () => {
    const stored = [
      { kind: "player", player_id: "p1", pick_id: null, from_team_id: "a1", to_team_id: "a2" },
      { kind: "player", player_id: "stolen", pick_id: null, from_team_id: "a1", to_team_id: "a2" },
    ];
    expect(storedTradeItemsProblem({ team_a_id: "a1", team_b_id: "a2" }, stored, scope)).not.toBeNull();
    expect(storedTradeItemsProblem({ team_a_id: "a1", team_b_id: "a2" }, stored.slice(0, 1), scope)).toBeNull();
  });
});
