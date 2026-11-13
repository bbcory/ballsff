import { describe, expect, it } from "vitest";
import {
  DEFAULT_PACK_SETTINGS,
  UNLIMITED_PACKS,
  boostCovers,
  combinedLuck,
  inTarget,
  normalizePackSettings,
  packsLeft,
  typeLimit,
  usedToday,
  validTarget,
  type OpenCount,
} from "./pack-types";

describe("pack settings", () => {
  it("defaults to 5 regular, 3 team per sport, 2 player", () => {
    const s = normalizePackSettings(null);
    expect(s.regular.perDay).toBe(5);
    expect(s.team.perDay).toBe(3);
    expect(s.team.perSport).toBe(true);
    expect(s.player.perDay).toBe(2);
    expect(s.player.requireCard).toBe(false);
    expect(s.player.moments).toBe(false);
    expect(s.player.black).toBe(true);
    expect(s.team.pity).toBe(false);
    expect(s.totalOn).toBe(false);
  });

  it("carries the older limit switches until settings are saved", () => {
    const s = normalizePackSettings(null, { boughtOn: false, freeOn: false, adminOn: false });
    expect(s.regular.limitOn).toBe(false);
    expect(s.freeOn).toBe(false);
    expect(s.adminOn).toBe(false);
    // Saved settings win over the old switches.
    expect(normalizePackSettings({ freeOn: true }, { freeOn: false }).freeOn).toBe(true);
  });

  it("clamps bad values", () => {
    const s = normalizePackSettings({ team: { perDay: -3, luck: 500, prices: { nba: 0 } } });
    expect(s.team.perDay).toBe(0);
    expect(s.team.luck).toBe(100);
    expect(s.team.prices.nba).toBe(1);
    expect(s.team.prices.nfl_def).toBe(DEFAULT_PACK_SETTINGS.team.prices.nfl_def);
  });
});

describe("daily limits", () => {
  const s = DEFAULT_PACK_SETTINGS;
  const opens: OpenCount[] = [
    { free: true, type: "regular", sport: "nba" },
    { free: false, type: "regular", sport: "nba" },
    { free: false, type: "team", sport: "nfl" },
    { free: false, type: "team", sport: "nfl" },
    { free: false, type: "team", sport: "nba" },
    { free: false, type: "player", sport: "nba" },
  ];

  it("counts the free pack separately from bought regular packs", () => {
    expect(usedToday(opens, "regular", "nba", false)).toBe(1);
    expect(packsLeft(s, "regular", "nfl", opens)).toBe(4);
  });

  it("team packs count per sport; NFL Offense and Defense share", () => {
    expect(packsLeft(s, "team", "nfl", opens)).toBe(1);
    expect(packsLeft(s, "team", "nba", opens)).toBe(2);
  });

  it("player packs count across sports", () => {
    expect(packsLeft(s, "player", "nfl", opens)).toBe(1);
  });

  it("adds the BB Level perk to regular only", () => {
    expect(typeLimit(s, "regular", 1)).toBe(6);
    expect(typeLimit(s, "team", 1)).toBe(3);
  });

  it("goes unlimited when the limit is off or for the admin", () => {
    expect(typeLimit({ ...s, team: { ...s.team, limitOn: false } }, "team")).toBe(UNLIMITED_PACKS);
    expect(typeLimit(s, "player", 0, true)).toBe(UNLIMITED_PACKS);
  });

  it("applies the total cap across types", () => {
    const capped = { ...s, totalOn: true, totalPerDay: 6 };
    expect(packsLeft(capped, "regular", "nba", opens)).toBe(1);
    expect(packsLeft({ ...capped, totalPerDay: 5 }, "regular", "nba", opens)).toBe(0);
  });
});

describe("targets and luck", () => {
  it("validates targets", () => {
    expect(validTarget("regular", null)).toBe(true);
    expect(validTarget("regular", "CIN")).toBe(false);
    expect(validTarget("team", "CIN")).toBe(true);
    expect(validTarget("team", "cin!")).toBe(false);
    expect(validTarget("player", "3915511")).toBe(true);
    expect(validTarget("player", "")).toBe(false);
  });

  it("filters pool rows to the target", () => {
    const row = { teamCode: "CIN", athleteId: "3915511" };
    expect(inTarget("team", "cin", row)).toBe(true);
    expect(inTarget("team", "BAL", row)).toBe(false);
    expect(inTarget("player", "3915511", row)).toBe(true);
    expect(inTarget("regular", null, row)).toBe(true);
  });

  it("multiplies type luck by a boost and caps it", () => {
    expect(combinedLuck(1, null)).toBe(1);
    expect(combinedLuck(2, 3)).toBe(6);
    expect(combinedLuck(50, 10)).toBe(100);
  });

  it("boosts cover every type unless limited", () => {
    expect(boostCovers(null, "player")).toBe(true);
    expect(boostCovers(["regular"], "player")).toBe(false);
    expect(boostCovers(["regular", "team"], "team")).toBe(true);
  });
});
