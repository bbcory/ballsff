import { describe, expect, it } from "vitest";

import { orderClaims, waiverRound } from "./waiver-rules";

const claim = (id: string, team: string, player: string, rank: number | null, bid = 0, created = "2026-11-01T00:00:00Z") => ({
  id,
  team_id: team,
  player_key: player,
  rank,
  bid,
  created_at: created,
});

describe("waiverRound", () => {
  it("considers only each team's top-ranked claim", () => {
    const round = waiverRound([claim("a2", "A", "Y", 2), claim("a1", "A", "X", 1), claim("b1", "B", "Y", 1)]);
    expect([...round.keys()].sort()).toEqual(["X", "Y"]);
    expect(round.get("X")!.map((c) => c.id)).toEqual(["a1"]);
    expect(round.get("Y")!.map((c) => c.id)).toEqual(["b1"]);
  });

  it("falls back to the order claims were placed when a team hasn't ranked them", () => {
    const round = waiverRound([
      claim("late", "A", "Y", null, 0, "2026-11-02T00:00:00Z"),
      claim("early", "A", "X", null, 0, "2026-11-01T00:00:00Z"),
    ]);
    expect([...round.values()].flat().map((c) => c.id)).toEqual(["early"]);
  });

  it("groups teams whose top claim is the same player, decided by bid", () => {
    const round = waiverRound([claim("a", "A", "X", 1, 10), claim("b", "B", "X", 1, 25)]);
    const contenders = orderClaims(round.get("X")!, "faab", new Map([["A", 1], ["B", 2]]));
    expect(contenders.map((c) => c.id)).toEqual(["b", "a"]);
  });

  it("keeps a lower choice from spending budget before the top choice is decided", () => {
    // A ranks X first ($30) and Y second ($40). Round 1 only bids on X.
    const round = waiverRound([claim("ay", "A", "Y", 2, 40), claim("ax", "A", "X", 1, 30)]);
    expect([...round.values()].flat().map((c) => c.id)).toEqual(["ax"]);
  });
});
