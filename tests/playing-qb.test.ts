import { describe, expect, it } from "vitest";
import { playingQbProjection } from "../src/lib/projection-selection";

describe("a quarterback the model had as the backup who is actually playing", () => {
  it("gets a starter's number once he has thrown five passes", () => {
    // Brock Purdy, Dec 6, 2026: saved at 1.5, feed had 19.5, and he started.
    expect(playingQbProjection({ position: "QB", projected: 1.5, feedPoints: 19.5, passAttempts: 12 })).toBe(19.5);
    // The feed has him as a backup too: a typical starter's floor.
    expect(playingQbProjection({ position: "QB", projected: 1.5, feedPoints: 2, passAttempts: 5 })).toBe(14.5);
  });
  it("leaves everyone else alone", () => {
    // Not yet playing (pregame, or a backup who came in for one snap).
    expect(playingQbProjection({ position: "QB", projected: 1.5, feedPoints: 19.5, passAttempts: 0 })).toBe(1.5);
    expect(playingQbProjection({ position: "QB", projected: 1.5, feedPoints: 19.5, passAttempts: 4 })).toBe(1.5);
    // Already projected as a starter: never touched, even if the feed is higher.
    expect(playingQbProjection({ position: "QB", projected: 17.2, feedPoints: 21, passAttempts: 30 })).toBe(17.2);
    // A receiver who threw a trick pass or five.
    expect(playingQbProjection({ position: "WR", projected: 1.5, feedPoints: 9, passAttempts: 6 })).toBe(1.5);
    // Ruled out players sit at 0 and have no attempts.
    expect(playingQbProjection({ position: "QB", projected: 0, feedPoints: 18, passAttempts: 0 })).toBe(0);
  });
});
