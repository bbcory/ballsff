import { describe, expect, it } from "vitest";
import {
  FRESH_LIVE_MS, FRESH_QUIET_MS, FRESH_WINDOW_MS, STALE_MAX_MS,
  copyKey, decideCopy, freshFor, storable, teamWeekPlayerIds,
} from "@/lib/fantasy-copy";

const now = 1_000_000_000;
const copy = (ageMs: number, version: number, data: unknown = { live: false }) => ({ version, builtAt: now - ageMs, data });

describe("decideCopy", () => {
  it("builds when there is no copy", () => {
    expect(decideCopy(null, 3, now)).toBe("miss");
    expect(decideCopy({ version: 3, builtAt: now, data: null }, 3, now)).toBe("miss");
  });
  it("never shows a copy from before a league change", () => {
    expect(decideCopy(copy(1_000, 2), 3, now)).toBe("miss");
  });
  it("shows a young copy as is", () => {
    expect(decideCopy(copy(FRESH_LIVE_MS - 1, 3, { live: true }), 3, now)).toBe("hit");
    expect(decideCopy(copy(FRESH_QUIET_MS - 1, 3), 3, now)).toBe("hit");
  });
  it("shows an older copy instantly while a new one builds", () => {
    expect(decideCopy(copy(FRESH_LIVE_MS + 1, 3, { live: true }), 3, now)).toBe("stale");
    expect(decideCopy(copy(FRESH_QUIET_MS + 1, 3), 3, now)).toBe("stale");
    expect(decideCopy(copy(60 * 60_000, 3), 3, now)).toBe("stale");
  });
  it("stops showing a copy after a day", () => {
    expect(decideCopy(copy(STALE_MAX_MS + 1, 3), 3, now)).toBe("miss");
  });
  it("treats a copy dated in the future as needing a rebuild, but still shows it", () => {
    expect(decideCopy(copy(-5_000, 3), 3, now)).toBe("stale");
  });
});

describe("freshFor", () => {
  it("is shortest while games are on", () => {
    expect(freshFor({ live: true })).toBe(FRESH_LIVE_MS);
    expect(freshFor({ live: false, gameWindow: true })).toBe(FRESH_WINDOW_MS);
    expect(freshFor({})).toBe(FRESH_QUIET_MS);
    expect(freshFor(null)).toBe(FRESH_QUIET_MS);
  });
});

describe("copy helpers", () => {
  it("keys each screen answer", () => {
    expect(copyKey("teamweek", "L", "T", 12)).toBe("fc1:teamweek:L:T:12");
    expect(copyKey("matchup", "L", "T", null)).toBe("fc1:matchup:L:T:now");
    expect(copyKey("board", "L", null, 12)).toBe("fc1:board:L:-:12");
  });
  it("collects every player on a team week", () => {
    const tw = { slots: [{ player: { id: "a" } }, { player: null }, { player: { id: "b" } }], unassigned: [{ id: "c" }, { id: "a" }] };
    expect(teamWeekPlayerIds(tw).sort()).toEqual(["a", "b", "c"]);
    expect(teamWeekPlayerIds(null)).toEqual([]);
  });
  it("stores an answer without the rebuilding flag", () => {
    expect(storable({ week: 3, refreshing: true })).toEqual({ week: 3 });
    expect(storable({ week: 3 })).toEqual({ week: 3 });
  });
});

describe("finished weeks (Dec 15, 2026)", () => {
  it("serve their copy at once even after the league changed, and refresh it behind the reply", async () => {
    const { decideCopy, FINAL_FRESH_MS } = await import("@/lib/fantasy-copy");
    const ended = 1_000_000;
    const copy = { version: 3, builtAt: ended + 10, readAt: ended + 10, data: { slots: [] } };
    expect(decideCopy(copy, 3, ended + 20, ended)).toBe("hit");
    // A league change this week doesn't touch a finished week (Dec 18, 2026).
    expect(decideCopy(copy, 4, ended + 20, ended)).toBe("hit");
    expect(decideCopy(copy, 3, ended + 10 + FINAL_FRESH_MS + 1, ended)).toBe("stale");
    // Built while the week was still being played: not trusted as final.
    expect(decideCopy({ ...copy, builtAt: ended - 5 }, 4, ended + 20, ended)).toBe("miss");
  });
});
