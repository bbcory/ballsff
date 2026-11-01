import { describe, expect, it } from "vitest";
import { allAccepted, findTradeIdeas, ledgerByTeam, validateMultiTrade, waitingOn, type FinderPlayer } from "../src/lib/trade-multi";

describe("validateMultiTrade", () => {
  it("allows a 3-team deal where everyone sends and receives", () => {
    expect(validateMultiTrade(["a", "b", "c"], [
      { kind: "player", id: "1", from: "a", to: "b" },
      { kind: "player", id: "2", from: "b", to: "c" },
      { kind: "pick", id: "p", from: "c", to: "a" },
    ])).toEqual([]);
  });
  it("rejects a fifth team", () => {
    const teams = ["a", "b", "c", "d", "e"];
    const items = teams.map((t, i) => ({ kind: "player" as const, id: String(i), from: t, to: teams[(i + 1) % 5]! }));
    expect(validateMultiTrade(teams, items).join(" ")).toMatch(/at most 4/);
  });
  it("rejects a 3-team deal where one team only receives", () => {
    expect(validateMultiTrade(["a", "b", "c"], [
      { kind: "player", id: "1", from: "a", to: "b" },
      { kind: "player", id: "2", from: "b", to: "c" },
    ]).join(" ")).toMatch(/every team must send and receive/);
  });
  it("still allows a lopsided 2-team offer", () => {
    expect(validateMultiTrade(["a", "b"], [{ kind: "player", id: "1", from: "a", to: "b" }])).toEqual([]);
  });
});

describe("acceptance", () => {
  it("waits until every team has accepted", () => {
    const parties = [
      { teamId: "a", isProposer: true, acceptedAt: "x" },
      { teamId: "b", isProposer: false, acceptedAt: "y" },
      { teamId: "c", isProposer: false, acceptedAt: null },
    ];
    expect(waitingOn(parties)).toEqual(["c"]);
    expect(allAccepted(parties)).toBe(false);
    parties[2]!.acceptedAt = "z";
    expect(allAccepted(parties)).toBe(true);
  });
});

describe("ledgerByTeam", () => {
  it("marks within 12% as fair", () => {
    const v: Record<string, number> = { "1": 100, "2": 95 };
    const l = ledgerByTeam(["a", "b"], [
      { kind: "player", id: "1", from: "a", to: "b" },
      { kind: "player", id: "2", from: "b", to: "a" },
    ], (i) => v[i.id]!);
    expect(l.map((x) => x.verdict)).toEqual(["fair", "fair"]);
  });
});

describe("findTradeIdeas", () => {
  const p = (playerId: string, teamId: string, position: string, value: number, untouchable = false): FinderPlayer => ({ playerId, teamId, name: playerId, position, value, untouchable });
  const base = (t: string) => [p(`${t}qb`, t, "QB", 50), p(`${t}te`, t, "TE", 30)];
  const players = [
    ...base("me"), ...base("x"), ...base("y"),
    // me: deep WR, thin RB
    p("mw1", "me", "WR", 60), p("mw2", "me", "WR", 55), p("mw3", "me", "WR", 50), p("mw4", "me", "WR", 48),
    p("mr1", "me", "RB", 20), p("mr2", "me", "RB", 10),
    // x: deep RB, thin WR
    p("xr1", "x", "RB", 60), p("xr2", "x", "RB", 55), p("xr3", "x", "RB", 50),
    p("xw1", "x", "WR", 25), p("xw2", "x", "WR", 15), p("xw3", "x", "WR", 10),
    // y: balanced
    p("yr1", "y", "RB", 45), p("yr2", "y", "RB", 40), p("yw1", "y", "WR", 50), p("yw2", "y", "WR", 45), p("yw3", "y", "WR", 40),
  ];
  it("pairs my WR depth with a team deep at RB", () => {
    const ideas = findTradeIdeas({ players, teamIds: ["me", "x", "y"], myTeamId: "me" });
    expect(ideas.length).toBeGreaterThan(0);
    expect(ideas[0]!.partnerTeamId).toBe("x");
    expect(ideas[0]!.give.every((id) => id.startsWith("mw"))).toBe(true);
    expect(ideas[0]!.get.every((id) => id.startsWith("xr"))).toBe(true);
  });
  it("never offers untouchable players", () => {
    const locked = players.map((x) => (x.teamId === "x" && x.position === "RB" ? { ...x, untouchable: true } : x));
    const ideas = findTradeIdeas({ players: locked, teamIds: ["me", "x", "y"], myTeamId: "me" });
    expect(ideas.some((i) => i.get.some((id) => id.startsWith("xr")))).toBe(false);
  });
});
