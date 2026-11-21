import { describe, expect, it } from "vitest";
import { newStarterPrior, pickQbStarter, type QbCandidate } from "../src/lib/qb-starter";

const q = (id: string, o: Partial<QbCandidate> = {}): QbCandidate => ({ id, available: 1, market: null, seasonPerGame: 5, ...o });

describe("who starts at quarterback", () => {
  it("follows the depth chart over a preseason projection when the market is silent", () => {
    // Cleveland: Sanders projected higher in August, Watson named the starter.
    const r = pickQbStarter([q("sanders", { seasonPerGame: 11 }), q("watson", { seasonPerGame: 7 })], ["watson", "sanders"]);
    expect(r).toEqual({ starter: "watson", order: ["watson", "sanders"], source: "depth" });
  });
  it("skips a depth-chart starter who is no longer on the team", () => {
    // Indianapolis: Jones released (not among the team's QBs), Richardson next.
    const r = pickQbStarter([q("richardson", { seasonPerGame: 3 }), q("leonard", { seasonPerGame: 2, available: 0 })], ["jones", "richardson", "leonard"]);
    expect(r.starter).toBe("richardson");
  });
  it("trusts a posted weekly number first, and skips the injured", () => {
    expect(pickQbStarter([q("a", { market: 17 }), q("b")], ["b", "a"]).source).toBe("market");
    expect(pickQbStarter([q("a", { market: 17, available: 0 }), q("b")], ["a", "b"]).starter).toBe("b");
  });
  it("falls back to the season projection with no depth chart", () => {
    expect(pickQbStarter([q("a", { seasonPerGame: 4 }), q("b", { seasonPerGame: 15 })], []).starter).toBe("b");
  });
  it("lifts a promoted backup to a starter's baseline, never lowers anyone", () => {
    expect(newStarterPrior(3, [14, 16, 18, 20, 22])).toBe(15.3);
    expect(newStarterPrior(21, [14, 16, 18])).toBe(21);
  });
});
