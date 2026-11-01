import { describe, expect, it } from "vitest";
import { blockFits, isFreshListing } from "@/lib/trade-block-match";
import type { HubPlayer } from "@/lib/trade-block-types";

const pl = (id: string, teamId: string, position: string, value: number, extra: Partial<HubPlayer> = {}): HubPlayer => ({
  playerId: id, teamId, name: id, position, nflTeam: "", headshot: null, injury: "", value,
  status: null, note: "", targetedBy: [], ...extra,
});

describe("trade block fits", () => {
  it("surfaces a listed player that fills my thin spot and whose owner wants my depth", () => {
    const players = [
      // me: weak RB, deep WR
      pl("myRb1", "me", "RB", 5), pl("myRb2", "me", "RB", 4),
      pl("w1", "me", "WR", 30), pl("w2", "me", "WR", 30), pl("w3", "me", "WR", 30), pl("w4", "me", "WR", 28),
      // them: strong RB listed, weak WR
      pl("rb1", "them", "RB", 30, { status: "shopping", asking: ["WR"] }), pl("rb2", "them", "RB", 28),
      pl("tw1", "them", "WR", 5), pl("tw2", "them", "WR", 5), pl("tw3", "them", "WR", 5),
      pl("x1", "x", "RB", 20), pl("x2", "x", "RB", 20), pl("xw", "x", "WR", 20), pl("xw2", "x", "WR", 20), pl("xw3", "x", "WR", 20),
    ];
    const fits = blockFits({ players, wants: [], teamIds: ["me", "them", "x"], myTeamId: "me", sport: "nfl" });
    expect(fits[0]?.player.playerId).toBe("rb1");
    expect(fits[0]?.reasons.length).toBe(2);
  });
  it("never suggests unlisted or my own players", () => {
    const players = [pl("a", "me", "RB", 1, { status: "shopping" }), pl("b", "them", "RB", 30)];
    expect(blockFits({ players, wants: [], teamIds: ["me", "them"], myTeamId: "me", sport: "nfl" })).toEqual([]);
  });
  it("marks listings new for 48 hours", () => {
    const now = Date.parse("2026-11-01T12:00:00Z");
    expect(isFreshListing("2026-10-30T13:00:00Z", now)).toBe(true);
    expect(isFreshListing("2026-10-30T11:00:00Z", now)).toBe(false);
  });
});
