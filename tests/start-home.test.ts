import { describe, expect, it } from "vitest";
import { isWaiverWindow, laneRecord, pickHero, processLabel, sortLanes, startBadges, tokenSpot } from "../src/lib/start-home";

const side = (inPlay = 0, yetToPlay = 0) => ({ name: "", actual: 0, liveProjected: 0, inPlay, yetToPlay });
const lane = (id: string, chance: number, opts: { live?: boolean; decided?: boolean; mineIn?: number } = {}) => ({
  id,
  chance,
  decided: Boolean(opts.decided),
  mine: side(opts.mineIn ?? (opts.live ? 1 : 0), 2),
  them: side(0, 2),
});

describe("start screen lanes", () => {
  it("puts live games first, then the closest race, finals last", () => {
    const out = sortLanes([lane("blowout", 92), lane("final", 100, { decided: true }), lane("close", 48), lane("live", 80, { live: true })]);
    expect(out.map((l) => l.id)).toEqual(["live", "close", "blowout", "final"]);
  });

  it("counts ahead vs behind and ignores coin flips", () => {
    expect(laneRecord([{ chance: 68 }, { chance: 31 }, { chance: 91 }, { chance: 50 }])).toEqual({ up: 2, down: 1 });
  });

  it("keeps tokens on the track", () => {
    expect(tokenSpot(0)).toBe(6);
    expect(tokenSpot(100)).toBe(94);
    expect(tokenSpot(150)).toBe(94);
  });
});

describe("hero moment", () => {
  it("live beats waivers beats matchups beats quiet", () => {
    expect(pickHero({ lanes: [lane("a", 60, { live: true })], waiverWindow: true, hasWaiverLeague: true })).toBe("live");
    expect(pickHero({ lanes: [lane("a", 60)], waiverWindow: true, hasWaiverLeague: true })).toBe("waivers");
    expect(pickHero({ lanes: [lane("a", 60)], waiverWindow: true, hasWaiverLeague: false })).toBe("matchups");
    expect(pickHero({ lanes: [], waiverWindow: false, hasWaiverLeague: false })).toBe("quiet");
  });

  it("waiver night is Tuesday until Wednesday's claims run (New York time)", () => {
    expect(isWaiverWindow(new Date("2026-11-10T23:00:00-05:00"))).toBe(true); // Tue 11 PM
    expect(isWaiverWindow(new Date("2026-11-11T05:30:00-05:00"))).toBe(true); // Wed 5:30 AM
    expect(isWaiverWindow(new Date("2026-11-11T06:30:00-05:00"))).toBe(false); // Wed after 6 AM
    expect(isWaiverWindow(new Date("2026-11-11T08:30:00-05:00"), "09:00")).toBe(true);
    expect(isWaiverWindow(new Date("2026-11-08T20:00:00-05:00"))).toBe(false); // Sunday
  });
});

describe("launcher badges", () => {
  it("only counts live things and what's yours", () => {
    const b = startBadges({ lanes: [lane("a", 60, { mineIn: 3 }), lane("b", 40)], liveGames: 9, packReady: true });
    expect(b).toEqual({ fantasy: 1, live: 9, status: 3, cards: true });
    expect(startBadges({ lanes: [], liveGames: 0, packReady: false })).toEqual({ fantasy: null, live: null, status: null, cards: false });
  });

  it("formats the claims time", () => {
    expect(processLabel("06:00")).toBe("6:00 AM");
    expect(processLabel("00:30")).toBe("12:30 AM");
    expect(processLabel("13:05")).toBe("1:05 PM");
  });
});
