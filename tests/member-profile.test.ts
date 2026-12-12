import { describe, expect, it } from "vitest";
import { headToHead, lastSeenText, memberSince, mergeHeadToHead, mutualIds, recordText, teamRecord, type ProfileGame } from "../src/lib/member-profile";

const g = (season: number, week: number, homeId: string, awayId: string, homePts: number, awayPts: number, playoff = false): ProfileGame => ({ season, week, homeId, awayId, homePts, awayPts, playoff });
const games = [g(2025, 3, "me", "them", 100, 90), g(2025, 9, "them", "me", 120, 80), g(2026, 2, "me", "them", 95, 95), g(2026, 15, "them", "me", 88, 101, true), g(2026, 4, "me", "other", 70, 99), g(2026, 5, "them", "other", 110, 60)];

describe("member profile", () => {
  it("builds the viewer's head-to-head from both home and away games", () => {
    const h = headToHead(games, new Set(["me"]), new Set(["them"]));
    expect(h).toMatchObject({ w: 2, l: 1, t: 1, games: 4, playoffs: 1 });
    expect(h.last).toEqual({ season: 2026, week: 15, mine: 101, theirs: 88 });
  });

  it("gives a team's record, overall or for one season", () => {
    expect(recordText(teamRecord(games, new Set(["them"])))).toBe("2-2-1");
    expect(recordText(teamRecord(games, new Set(["them"]), 2026))).toBe("1-1-1");
    expect(teamRecord(games, new Set(["nobody"]))).toEqual({ w: 0, l: 0, t: 0 });
  });

  it("merges leagues and keeps the latest meeting", () => {
    const a = headToHead(games, new Set(["me"]), new Set(["them"]));
    const b = headToHead([g(2027, 1, "x", "y", 10, 20)], new Set(["x"]), new Set(["y"]));
    const m = mergeHeadToHead([a, b]);
    expect(m).toMatchObject({ w: 2, l: 2, t: 1, games: 5 });
    expect(m.last?.season).toBe(2027);
  });

  it("finds mutual friends, leaving out the two of you", () => {
    expect(mutualIds(["a", "b", "them"], ["b", "c", "a", "me"], ["me", "them"])).toEqual(["b", "a"]);
  });

  it("formats member since and last seen", () => {
    expect(memberSince("2026-11-03T10:00:00Z")).toBe("Nov 2026");
    expect(memberSince(null)).toBeNull();
    const now = new Date("2026-12-12T12:00:00Z");
    expect(lastSeenText("2026-12-12T11:55:00Z", now)).toBe("Active now");
    expect(lastSeenText("2026-12-12T09:00:00Z", now)).toBe("Active 3h ago");
    expect(lastSeenText("2026-12-10T12:00:00Z", now)).toBe("Active 2d ago");
    expect(lastSeenText("2026-11-02T12:00:00Z", now)).toBe("Active Nov 2");
    expect(lastSeenText(null, now)).toBeNull();
  });
});
