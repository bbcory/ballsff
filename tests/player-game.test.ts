import { describe, expect, it } from "vitest";
import { gameTag, splitByPlayed, type RowGame } from "@/lib/player-game";

const G = (o: Partial<RowGame>): RowGame => ({ opp: "SF", home: false, status: "pre", kickoff: "2026-12-06T18:00:00Z", period: null, clock: null, teamScore: 0, oppScore: 0, ...o });

describe("player game tag", () => {
  it("shows who and when before kickoff", () => {
    expect(gameTag(G({}), { timeZone: "America/New_York" })).toEqual({ state: "pre", matchup: "@ SF", detail: "Sun 1:00 PM" });
    expect(gameTag(G({ home: true, kickoff: null })).matchup).toBe("vs SF");
  });
  it("shows the clock and score while live", () => {
    expect(gameTag(G({ status: "in", period: 3, clock: "4:12", teamScore: 14, oppScore: 10 }))).toEqual({ state: "live", matchup: "@ SF", detail: "Q3 4:12 · 14-10" });
    expect(gameTag(G({ status: "in", period: 2, clock: "0:00" })).detail).toBe("Half · 0-0");
    expect(gameTag(G({ status: "in", period: 5, clock: "8:01", teamScore: 20, oppScore: 20 })).detail).toBe("OT 8:01 · 20-20");
  });
  it("shows the result when final, and a bye when there is no game", () => {
    expect(gameTag(G({ status: "post", teamScore: 27, oppScore: 20 }))).toEqual({ state: "final", matchup: "@ SF", detail: "W 27-20" });
    expect(gameTag(G({ status: "post", teamScore: 17, oppScore: 20 })).detail).toBe("L 17-20");
    expect(gameTag(null)).toEqual({ state: "bye", matchup: "Bye", detail: "" });
  });
  it("puts players still to play ahead of finished ones without reordering either group", () => {
    const list = [{ id: "a", played: true }, { id: "b", played: false }, { id: "c", played: true }, { id: "d", played: false }];
    const s = splitByPlayed(list);
    expect(s.upcoming.map((p) => p.id)).toEqual(["b", "d"]);
    expect(s.played.map((p) => p.id)).toEqual(["a", "c"]);
  });
});
