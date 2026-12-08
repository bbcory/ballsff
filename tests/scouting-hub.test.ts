import { describe, expect, it } from "vitest";
import { hubSide, hubState, pickChip, SIDE_MEMORY_MS, type HubInput } from "../src/lib/scouting-hub";

const base: HubInput = { format: "dynasty", sport: "nfl", stage: "in_season", week: 10, deadlineWeek: 12, regularWeeks: 14, tradesOpen: true, prospectsLive: true };

describe("when the Trades tab becomes Scouting", () => {
  it("stays Trades before the deadline", () => {
    expect(hubState(base).scouting).toBe(false);
    expect(hubState({ ...base, week: 12 }).scouting).toBe(false);
  });
  it("swaps the week after the deadline", () => {
    expect(hubState({ ...base, week: 13, tradesOpen: false })).toEqual({ scouting: true, tradesOpen: false });
  });
  it("with no deadline, swaps when the regular season ends", () => {
    expect(hubState({ ...base, deadlineWeek: null, week: 14 }).scouting).toBe(false);
    expect(hubState({ ...base, deadlineWeek: null, week: 15 }).scouting).toBe(true);
  });
  it("holds the tab through the offseason and hands it back after the rookie draft", () => {
    for (const stage of ["rollover", "cut_resign", "order_set", "rookie_draft"] as const) expect(hubState({ ...base, stage, week: 1 }).scouting).toBe(true);
    expect(hubState({ ...base, stage: "preseason", week: 1 }).scouting).toBe(false);
  });
  it("only football dynasty leagues, and only while Prospects is on", () => {
    expect(hubState({ ...base, week: 15, format: "redraft" }).scouting).toBe(false);
    expect(hubState({ ...base, week: 15, format: "keeper" }).scouting).toBe(false);
    expect(hubState({ ...base, week: 15, sport: "nba" }).scouting).toBe(false);
    expect(hubState({ ...base, week: 15, prospectsLive: false }).scouting).toBe(false);
  });
});

describe("which side of the tab opens", () => {
  const now = 1_000_000_000;
  it("a trade link always opens Trades", () => expect(hubSide({ hasTradeLink: true, stored: null, now })).toBe("trades"));
  it("defaults to Scouting", () => expect(hubSide({ hasTradeLink: false, stored: null, now })).toBe("scouting"));
  it("remembers Trades for 15 minutes", () => {
    expect(hubSide({ hasTradeLink: false, stored: { side: "trades", at: now - 60_000 }, now })).toBe("trades");
    expect(hubSide({ hasTradeLink: false, stored: { side: "trades", at: now - SIDE_MEMORY_MS - 1 }, now })).toBe("scouting");
    expect(hubSide({ hasTradeLink: false, stored: { side: "scouting", at: now - 1 }, now })).toBe("scouting");
  });
});

describe("pick chips", () => {
  it("labels set, projected and unknown slots", () => {
    expect(pickChip({ round: 1, slot: 3 })).toBe("1.03");
    expect(pickChip({ round: 2, slot: null, projectedSlot: 8 })).toBe("~2.08");
    expect(pickChip({ round: 4, slot: null })).toBe("4th");
  });
});

import { commonNeed, pickTargets, valuePlace } from "../src/lib/scouting-hub";
describe("targets at a pick", () => {
  const rows = [{ id: "a", espnId: "e1", rank: { mine: 1 } }, { id: "b", espnId: "e2", rank: { mine: 2 } }, { id: "c", espnId: "e3", rank: { mine: 3 } }, { id: "d", espnId: undefined, rank: { mine: 4 } }, { id: "e", espnId: "e5", rank: { mine: 5 } }];
  const order = [{ pickId: "p1", rookieId: "e1" }, { pickId: "p2", rookieId: "e3" }, { pickId: "p3", rookieId: "e2" }, { pickId: "p4", rookieId: null }];
  it("everyone is there at the first pick", () => expect(pickTargets(order, "p1", rows).map((r) => r.id)).toEqual(["a", "b", "c"]));
  it("players the mock takes earlier are out", () => expect(pickTargets(order, "p3", rows).map((r) => r.id)).toEqual(["b", "d", "e"]));
  it("the player mocked at your own pick is still a target", () => expect(pickTargets(order, "p2", rows).map((r) => r.id)).toContain("c"));
  it("an unknown pick has no targets", () => expect(pickTargets(order, "zz", rows)).toEqual([]));
});
describe("pick value place and common need", () => {
  it("places a pick among the class", () => {
    const v = [{ id: "a", value: 900 }, { id: "b", value: 700 }, { id: "c", value: 700 }, { id: "d", value: 0 }];
    expect(valuePlace(v, "a")).toEqual({ place: 1, of: 4 });
    expect(valuePlace(v, "c")).toEqual({ place: 2, of: 4 });
    expect(valuePlace(v, "d")).toBeNull();
  });
  it("finds the position most teams need", () => {
    expect(commonNeed([{ needs: ["RB", "TE"] }, { needs: ["RB"] }, { needs: [] }])).toEqual({ pos: "RB", teams: 2 });
    expect(commonNeed([{ needs: [] }])).toBeNull();
  });
});
