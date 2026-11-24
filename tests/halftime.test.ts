import { describe, expect, it } from "vitest";

import { halftimeCountdown, halftimePhase, isAtHalftime } from "@/lib/halftime";

const at = (iso: string) => Date.parse(iso);
const nfl = { sport: "nfl" as const, status: "in" as const, period: 2, clock: "0:00", statusDetail: "" };

describe("isAtHalftime", () => {
  it("reads end of Q2 and the Halftime status", () => {
    expect(isAtHalftime(nfl)).toBe(true);
    expect(isAtHalftime({ ...nfl, clock: "0:07" })).toBe(false);
    expect(isAtHalftime({ ...nfl, clock: "5:00", statusDetail: "Halftime" })).toBe(true);
    expect(isAtHalftime({ ...nfl, period: 1 })).toBe(false);
  });
  it("uses halves for men's college hoops and only the status for soccer", () => {
    expect(isAtHalftime({ ...nfl, sport: "ncaam", period: 1, clock: "0.0" })).toBe(true);
    expect(isAtHalftime({ ...nfl, sport: "soccer", period: 1, clock: "45'" })).toBe(false);
    expect(isAtHalftime({ ...nfl, sport: "soccer", period: 1, clock: "45'", statusDetail: "HT" })).toBe(true);
  });
  it("never fires for sports without a halftime or games not live", () => {
    expect(isAtHalftime({ ...nfl, sport: "nhl" })).toBe(false);
    expect(isAtHalftime({ ...nfl, status: "post" })).toBe(false);
  });
});

describe("halftimePhase", () => {
  const endOfHalf = [{ period: 2, wallclock: "2026-11-23T21:00:00Z" }, { period: 2, wallclock: "2026-11-23T20:59:30Z" }];

  it("counts down from the end-of-half play", () => {
    const p = halftimePhase(nfl, endOfHalf, at("2026-11-23T21:05:00Z"));
    expect(p).toMatchObject({ kind: "halftime", ending: false, minutesLeft: 8 });
    expect(halftimeCountdown(p, "nfl")).toBe("3rd quarter in ~8 min");
  });

  it("flips to ending in the last minutes and past the expected end", () => {
    expect(halftimePhase(nfl, endOfHalf, at("2026-11-23T21:11:00Z"))).toMatchObject({ ending: true, minutesLeft: 2 });
    const late = halftimePhase(nfl, endOfHalf, at("2026-11-23T21:20:00Z"));
    expect(late).toMatchObject({ ending: true, minutesLeft: 0, progress: 1 });
    expect(halftimeCountdown(late, "nfl")).toBe("3rd quarter any moment");
  });

  it("falls back to when this device first saw the break, then to no countdown", () => {
    expect(halftimePhase(nfl, [{ period: 2 }], at("2026-11-23T21:05:00Z"), at("2026-11-23T21:00:00Z"))).toMatchObject({ minutesLeft: 8 });
    expect(halftimePhase(nfl, [{ period: 2 }], at("2026-11-23T21:05:00Z"))).toMatchObject({ minutesLeft: null, ending: false });
  });

  it("shows the restart for a few minutes, or a few plays without times", () => {
    const g = { ...nfl, period: 3, clock: "14:20" };
    const plays = [{ period: 3, wallclock: "2026-11-23T21:15:00Z" }, ...endOfHalf];
    expect(halftimePhase(g, plays, at("2026-11-23T21:17:00Z"))).toEqual({ kind: "resumed" });
    expect(halftimePhase(g, plays, at("2026-11-23T21:19:00Z"))).toBeNull();
    expect(halftimePhase(g, [{ period: 3 }, { period: 3 }, { period: 2 }], 0)).toEqual({ kind: "resumed" });
    expect(halftimePhase(g, [{ period: 3 }, { period: 3 }, { period: 3 }, { period: 3 }], 0)).toBeNull();
  });
});
