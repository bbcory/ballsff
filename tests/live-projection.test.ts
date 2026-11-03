import { describe, expect, it } from "vitest";
import { situationalLiveProjection, liveScript, type LiveGameFacts } from "../src/lib/live-projection";

const g = (o: Partial<LiveGameFacts>): LiveGameFacts => ({
  status: "in", period: 2, secondsRemaining: 2700, clock: "15:00", teamScore: 0, oppScore: 0, hasPossession: false, isRedZone: false, ...o,
});

describe("situational live projections", () => {
  it("down 7 with 2:00 left gives a WR far more than clock decay", () => {
    const game = g({ period: 4, secondsRemaining: 120, clock: "2:00", teamScore: 14, oppScore: 21, hasPossession: true });
    expect(liveScript(game)).toBe("two_minute");
    const r = situationalLiveProjection({ points: 5, projected: 12, position: "WR", game });
    const linear = 5 + 12 * (120 / 3600);
    expect(r.liveProjected - 5).toBeGreaterThan((linear - 5) * 3);
  });

  it("overtime keeps live projections moving instead of freezing at zero time", () => {
    const game = g({ period: 5, secondsRemaining: 600, clock: "10:00", teamScore: 20, oppScore: 20 });
    const r = situationalLiveProjection({ points: 8, projected: 15, position: "WR", game });
    expect(r.script).toBe("overtime");
    expect(r.liveProjected).toBeGreaterThan(9);
  });

  it("leading by 14 late shrinks pass-catchers and boosts the running back", () => {
    const game = g({ period: 4, secondsRemaining: 240, clock: "4:00", teamScore: 28, oppScore: 14 });
    const wr = situationalLiveProjection({ points: 0, projected: 12, position: "WR", game }).liveProjected;
    const rb = situationalLiveProjection({ points: 0, projected: 12, position: "RB", game }).liveProjected;
    expect(rb).toBeGreaterThan(wr * 3);
  });

  it("never drops below points already scored and zeros remaining when out", () => {
    const game = g({ period: 3 });
    expect(situationalLiveProjection({ points: 9.4, projected: 14, position: "RB", game, outForGame: true }).liveProjected).toBe(9.4);
    expect(situationalLiveProjection({ points: 9.4, projected: 0, position: "RB", game }).liveProjected).toBe(9.4);
  });

  it("stale feeds never pad projections", () => {
    expect(situationalLiveProjection({ points: 3, projected: 15, position: "QB", game: g({ stale: true }) }).liveProjected).toBe(3);
  });
});
