import { describe, expect, it } from "vitest";
import { situationalLiveProjection, LIVE_INJURY } from "../src/lib/live-projection";
import { boxToFantasyStats, type Summary } from "../src/lib/fantasy-live.server";

const game = { status: "in" as const, period: 2, secondsRemaining: 2400, clock: "5:00", teamScore: 7, oppScore: 7, hasPossession: false, isRedZone: false, stale: false };

describe("in-game injuries in live projections", () => {
  it("ruled out mid-game keeps only points already scored", () => {
    const r = situationalLiveProjection({ points: 6.4, projected: 15, position: "WR", game, liveInjury: LIVE_INJURY.out });
    expect(r.liveProjected).toBe(6.4);
  });
  it("questionable to return keeps less remaining than healthy, more than out", () => {
    const healthy = situationalLiveProjection({ points: 5, projected: 15, position: "RB", game }).liveProjected;
    const q = situationalLiveProjection({ points: 5, projected: 15, position: "RB", game, liveInjury: LIVE_INJURY.questionable }).liveProjected;
    expect(q).toBeLessThan(healthy);
    expect(q).toBeGreaterThan(5);
  });
  it("feed play text marks the right athlete by ID and clears on return", () => {
    const box = (id: string, name: string) => ({ athlete: { id, displayName: name }, stats: ["3", "40", "0", "4"] });
    const json: Summary = {
      boxscore: { players: [{ team: { abbreviation: "DAL" }, statistics: [{ name: "receiving", keys: ["receptions", "receivingYards", "receivingTouchdowns", "receivingTargets"], athletes: [box("1", "CeeDee Lamb"), box("2", "Jake Ferguson")] }] }] },
      drives: { previous: [{ plays: [
        { id: "a", text: "DAL-88-C.Lamb was injured during the play." },
        { id: "b", text: "C.Lamb has been ruled out for the rest of the game." },
        { id: "c", text: "DAL-87-J.Ferguson was injured during the play." },
        { id: "d", text: "J.Ferguson has returned to the game." },
      ] }] },
    };
    const { athletes } = boxToFantasyStats(json);
    expect(athletes.get("1")?.live_inj).toBe(LIVE_INJURY.out);
    expect(athletes.get("2")?.live_inj).toBeUndefined();
  });
});
