import { describe, expect, it } from "vitest";
import { GAME_OVER_MS, settleFinishedGames } from "@/lib/stale-copy";

const now = Date.parse("2026-11-22T19:10:00Z"); // Sunday afternoon
const THURSDAY = "2026-11-20T01:15:00Z";
const EARLY = "2026-11-22T18:00:00Z"; // kicked off 70 minutes ago
const row = (gameStatus: string, kickoff: string | null, extra: Record<string, unknown> = {}) => ({
  slot: "RB", player: { id: "p", gameStatus, kickoff, points: 8.4, liveProjected: 15.1, isRedZone: true, hasPossession: true, liveScript: "2-min drill", clock: "5:12", ...extra },
});

describe("settleFinishedGames", () => {
  it("shows a game from days ago as finished, keeping the saved numbers", () => {
    const copy = { live: true, team: { name: "Chasin Flowers" }, slots: [row("in", THURSDAY), row("pre", EARLY)] };
    const out = settleFinishedGames(copy, now);
    expect(out.slots[0]?.player).toMatchObject({ gameStatus: "post", points: 8.4, liveProjected: 8.4, isRedZone: false, hasPossession: false, liveScript: "" });
    expect(out.slots[1]?.player.gameStatus).toBe("pre");
    expect(out.live).toBe(false);
    expect(out.team).toBe(copy.team);
  });
  it("leaves a game that could still be going alone, and the screen stays live", () => {
    const copy = { live: true, slots: [row("in", THURSDAY), row("in", EARLY)] };
    const out = settleFinishedGames(copy, now);
    expect(out.slots[0]?.player.gameStatus).toBe("post");
    expect(out.slots[1]?.player.gameStatus).toBe("in");
    expect(out.live).toBe(true);
  });
  it("returns the same object when nothing needs changing", () => {
    const current = { live: true, slots: [row("in", EARLY), row("post", THURSDAY), row("bye", null)] };
    expect(settleFinishedGames(current, now)).toBe(current);
    const board = { live: false, games: [{ home: { id: "a", inPlay: 2 }, away: { id: "b", inPlay: 0 } }] };
    expect(settleFinishedGames(board, now)).toBe(board);
    expect(settleFinishedGames(null, now)).toBeNull();
  });
  it("does not guess when a row has no kickoff time", () => {
    const copy = { live: true, slots: [row("in", null)] };
    expect(settleFinishedGames(copy, now)).toBe(copy);
  });
  it("waits the full window after kickoff", () => {
    const kickoff = new Date(now - GAME_OVER_MS + 60_000).toISOString();
    const copy = { slots: [row("in", kickoff)] };
    expect(settleFinishedGames(copy, now)).toBe(copy);
    expect(settleFinishedGames(copy, now + 120_000).slots[0]?.player.gameStatus).toBe("post");
  });
});
