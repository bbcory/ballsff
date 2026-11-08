import { describe, expect, it } from "vitest";
import { DISMISS_MS, fixCount, isNewSet, isRecapWindow, isWaiverWindow, laneRecord, pickHero, pickMoment, processLabel, rankLiveGames, sortLanes, startBadges, tokenSpot, upNextGames, type GameLite } from "../src/lib/start-home";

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
    const b = startBadges({ lanes: [{ ...lane("a", 60, { mineIn: 3 }), issues: [{ name: "X", why: "out" }], emptySlots: 1 }, lane("b", 40)], liveGames: 9, packReady: true, tradesWaiting: 1 });
    expect(b).toEqual({ fantasy: 3, live: 9, status: 3, cards: true });
    expect(startBadges({ lanes: [], liveGames: 0, packReady: false })).toEqual({ fantasy: null, live: null, status: null, cards: false });
  });

  it("formats the claims time", () => {
    expect(processLabel("06:00")).toBe("6:00 AM");
    expect(processLabel("00:30")).toBe("12:30 AM");
    expect(processLabel("13:05")).toBe("1:05 PM");
  });
});

describe("hero moments", () => {
  const now = Date.parse("2026-11-08T20:00:00Z");
  it("takes the highest moment that isn't dismissed", () => {
    expect(pickMoment({ fix: "a", matchups: "10" }, {}, now)).toBe("fix");
    expect(pickMoment({ fix: "a", matchups: "10" }, { "fix:a": now - 1000 }, now)).toBe("matchups");
    expect(pickMoment({ fix: "a", matchups: "10" }, { "fix:a": now - DISMISS_MS - 1 }, now)).toBe("fix");
    // A changed card comes back even inside the 6 hours.
    expect(pickMoment({ fix: "b" }, { "fix:a": now - 1000 }, now)).toBe("fix");
    // Live can't be dismissed.
    expect(pickMoment({ live: "on" }, { "live:on": now }, now)).toBe("live");
    expect(pickMoment({}, {}, now)).toBe("quiet");
  });

  it("orders urgent things before waivers and matchups", () => {
    expect(pickMoment({ trade: "t", waivers: "w", matchups: "m" }, {}, now)).toBe("trade");
    expect(pickMoment({ recap: "r", waivers: "w" }, {}, now)).toBe("recap");
    expect(pickMoment({ newset: "s", closecall: "c", matchups: "m", pack: "p" }, {}, now)).toBe("newset");
  });

  it("recap is Tuesday morning, new set is three days", () => {
    expect(isRecapWindow(new Date("2026-11-10T09:00:00-05:00"))).toBe(true);
    expect(isRecapWindow(new Date("2026-11-10T13:00:00-05:00"))).toBe(false);
    expect(isNewSet("2026-11-06", "2026-11-08")).toBe(true);
    expect(isNewSet("2026-11-05", "2026-11-08")).toBe(false);
    expect(isNewSet("2026-11-09", "2026-11-08")).toBe(false);
  });

  it("counts lineup problems", () => {
    expect(fixCount([{ issues: [{ name: "A", why: "out" }, { name: "B", why: "on bye" }], emptySlots: 2 }, { issues: [], emptySlots: 0 }])).toBe(3);
  });
});

describe("games for you", () => {
  const g = (id: string, home: string, away: string, extra: Partial<GameLite> = {}): GameLite => ({
    sport: "nfl", id, status: "in", home, away, homeScore: 10, awayScore: 3, period: 2, detail: "", startTime: null, ...extra,
  });
  it("your starters first (more leagues first), then follows, then close finishes", () => {
    const out = rankLiveGames(
      [g("other", "NYG", "DAL"), g("close", "SF", "SEA", { period: 4, homeScore: 21, awayScore: 17 }), g("fav", "DET", "GB"), g("one", "KC", "BUF"), g("two", "PHI", "WAS")],
      { "nfl:KC": 1, "nfl:WAS": 2 },
      { nfl: ["GB"] },
    );
    expect(out.map((x) => x.id)).toEqual(["two", "one", "fav", "close", "other"]);
    expect(out[0]).toMatchObject({ reason: "starters", leagues: 2, team: "WAS" });
  });

  it("up next only lists your games still to come, soonest first", () => {
    const now = new Date("2026-11-08T17:00:00Z");
    const out = upNextGames(
      [
        g("late", "KC", "BUF", { status: "pre", startTime: "2026-11-09T01:20:00Z" }),
        g("soon", "DET", "GB", { status: "pre", startTime: "2026-11-08T18:00:00Z" }),
        g("past", "KC", "DEN", { status: "pre", startTime: "2026-11-08T16:00:00Z" }),
        g("none", "NYG", "DAL", { status: "pre", startTime: "2026-11-08T18:00:00Z" }),
      ],
      { "nfl:KC": 1 },
      { nfl: ["GB"] },
      now,
    );
    expect(out.map((x) => x.id)).toEqual(["soon", "late"]);
  });
});
