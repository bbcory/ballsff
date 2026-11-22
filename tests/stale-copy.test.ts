import { describe, expect, it } from "vitest";
import { COPY_FRESH_MS, COPY_PENDING_MAX_MS, outdatedCopy } from "@/lib/stale-copy";

const now = Date.parse("2026-11-22T19:10:00Z"); // Sunday afternoon
const ago = (ms: number) => now - ms;
const HOUR = 3_600_000;
const row = (gameStatus: string, kickoff: string | null = null) => ({ slot: "RB", player: { id: "p", gameStatus, kickoff, points: 4.2 } });

describe("outdatedCopy", () => {
  it("drops a copy taken during a game that is long over", () => {
    const thursday = { live: true, slots: [row("in", "2026-11-20T01:15:00Z"), row("pre", "2026-11-22T18:00:00Z")] };
    expect(outdatedCopy(thursday, ago(66 * HOUR), now)).toBe(true);
  });
  it("keeps a copy from seconds ago even while games are live", () => {
    expect(outdatedCopy({ live: true, slots: [row("in")] }, ago(COPY_FRESH_MS - 1_000), now)).toBe(false);
  });
  it("drops a quiet copy once one of its players' games has kicked off", () => {
    const saturday = { live: false, gameWindow: false, slots: [row("post", "2026-11-20T01:15:00Z"), row("pre", "2026-11-22T18:00:00Z")] };
    expect(outdatedCopy(saturday, ago(20 * HOUR), now)).toBe(true);
  });
  it("keeps a quiet copy when nothing has started since", () => {
    const earlier = { live: false, gameWindow: false, slots: [row("post", "2026-11-20T01:15:00Z"), row("pre", "2026-11-24T01:15:00Z"), row("bye")] };
    expect(outdatedCopy(earlier, ago(20 * HOUR), now)).toBe(false);
    expect(outdatedCopy({ week: 12, weeks: 17, season: 2026 }, ago(48 * HOUR), now)).toBe(false);
  });
  it("reads matchup totals on a league scoreboard copy", () => {
    const side = (inPlay: number, yetToPlay: number) => ({ id: "t", actual: 50, inPlay, yetToPlay });
    expect(outdatedCopy({ live: false, games: [{ home: side(2, 3), away: side(0, 4) }] }, ago(10 * 60_000), now)).toBe(true);
    expect(outdatedCopy({ live: false, games: [{ home: side(0, 3), away: side(0, 4) }] }, ago(10 * 60_000), now)).toBe(false);
    expect(outdatedCopy({ live: false, games: [{ home: side(0, 3), away: side(0, 4) }] }, ago(COPY_PENDING_MAX_MS + 1_000), now)).toBe(true);
    expect(outdatedCopy({ live: false, games: [{ home: side(0, 0), away: side(0, 0) }] }, ago(100 * HOUR), now)).toBe(false);
  });
  it("treats a copy with no saved time as old", () => {
    expect(outdatedCopy({ live: true }, 0, now)).toBe(true);
    expect(outdatedCopy({ live: true }, undefined, now)).toBe(true);
    expect(outdatedCopy({ live: false, slots: [row("post")] }, 0, now)).toBe(false);
  });
  it("flags a copy taken right around a kickoff", () => {
    expect(outdatedCopy({ live: false, gameWindow: true }, ago(5 * 60_000), now)).toBe(true);
  });
});
