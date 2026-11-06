import { describe, expect, it } from "vitest";

import {
  STANDARD_KICK_RULES,
  driveProfile,
  emptyKickAgg,
  fgTryValue,
  kickPoints,
  kickVenue,
  kickerEdge,
  kickerStreams,
  matchupChances,
  teamKickers,
  weekBucket,
  type KickAgg,
  type KickingContext,
  type KickPlayer,
} from "@/lib/kicker-streams";

const agg = (over: Partial<KickAgg>): KickAgg => ({ ...emptyKickAgg(), games: 8, drives: 84, rng: 37, rngTd: 17, rngFga: 14, outTd: 2, outFga: 2, fga: 16, fgm: 14, xpa: 18, xpm: 17, ...over });

function ctx(): KickingContext {
  const teams = ["AAA", "BBB", "CCC", "DDD"];
  const off: Record<string, KickAgg> = Object.fromEntries(teams.map((t) => [t, agg({})]));
  const def: Record<string, KickAgg> = Object.fromEntries(teams.map((t) => [t, agg({})]));
  // AAA reaches range a lot but stalls; BBB scores touchdowns; CCC rarely gets there.
  off.AAA = agg({ rng: 48, rngTd: 16, rngFga: 26 });
  off.BBB = agg({ rng: 44, rngTd: 30, rngFga: 10 });
  off.CCC = agg({ rng: 24, rngTd: 9, rngFga: 9 });
  def.DDD = agg({ rng: 46, rngTd: 22, rngFga: 18 });
  return { off, def };
}

const neutralVenue = { indoor: false, tempF: 60, windMph: 6, altitude: false, source: "forecast" as const };

describe("kickPoints", () => {
  it("averages about 7.6 points outdoors in mild weather at a league-average team total", () => {
    const { points } = kickPoints({ implied: 22.2, venue: neutralVenue, kickerEdge: 0 });
    expect(points).toBeGreaterThan(7.3);
    expect(points).toBeLessThan(7.9);
  });

  it("rewards higher team totals, domes and altitude; punishes cold and wind", () => {
    const base = kickPoints({ implied: 22, venue: neutralVenue, kickerEdge: 0 }).points;
    expect(kickPoints({ implied: 28, venue: neutralVenue, kickerEdge: 0 }).points).toBeGreaterThan(base);
    expect(kickPoints({ implied: 22, venue: { ...neutralVenue, indoor: true, source: "dome" }, kickerEdge: 0 }).points).toBeGreaterThan(base);
    expect(kickPoints({ implied: 22, venue: { ...neutralVenue, altitude: true }, kickerEdge: 0 }).points).toBeGreaterThan(base);
    expect(kickPoints({ implied: 22, venue: { ...neutralVenue, tempF: 20 }, kickerEdge: 0 }).points).toBeLessThan(base);
    expect(kickPoints({ implied: 22, venue: { ...neutralVenue, windMph: 25 }, kickerEdge: 0 }).points).toBeLessThan(base);
  });

  it("ignores outdoor weather in a dome", () => {
    const dome = { indoor: true, tempF: 10, windMph: 30, altitude: false, source: "dome" as const };
    const a = kickPoints({ implied: 22, venue: dome, kickerEdge: 0 });
    expect(a.parts.weather).toBe(0);
  });

  it("applies league scoring: bigger long-kick bonuses raise the number", () => {
    const std = kickPoints({ implied: 22, venue: neutralVenue, kickerEdge: 0 }).points;
    const rich = kickPoints({ implied: 22, venue: neutralVenue, kickerEdge: 0, rules: { ...STANDARD_KICK_RULES, fg_50_plus: 6, fg_miss: 0 } }).points;
    expect(rich).toBeGreaterThan(std);
    expect(fgTryValue(STANDARD_KICK_RULES)).toBeCloseTo(2.94, 1);
  });

  it("never goes below zero", () => {
    expect(kickPoints({ implied: 3, venue: { ...neutralVenue, tempF: -10, windMph: 45 }, kickerEdge: -5 }).points).toBeGreaterThanOrEqual(0);
  });
});

describe("drive profile and matchup chances", () => {
  it("measures range trips and how they end", () => {
    const p = driveProfile(ctx(), "AAA")!;
    expect(p.games).toBe(8);
    expect(p.fgRate).toBeGreaterThan(p.tdRate);
    expect(p.tdRate + p.fgRate + p.emptyRate).toBeCloseTo(1, 2);
  });

  it("gives a stalling offense more field-goal tries than a touchdown offense", () => {
    const c = ctx();
    const stall = matchupChances(c, "AAA", "CCC")!;
    const tds = matchupChances(c, "BBB", "CCC")!;
    expect(stall.fgas).toBeGreaterThan(tds.fgas);
    expect(tds.tds).toBeGreaterThan(stall.tds);
  });

  it("credits a soft defense with more chances", () => {
    const c = ctx();
    expect(matchupChances(c, "CCC", "DDD")!.rangeTrips).toBeGreaterThan(matchupChances(c, "CCC", "AAA")!.rangeTrips);
  });

  it("returns null without drive data", () => {
    expect(matchupChances(undefined, "AAA", "BBB")).toBeNull();
    expect(driveProfile(null, "AAA")).toBeNull();
  });
});

describe("venue", () => {
  it("treats domes as indoor and Denver as altitude", () => {
    expect(kickVenue("DET", 14).indoor).toBe(true);
    expect(kickVenue("DEN", 14).altitude).toBe(true);
  });

  it("uses the forecast this week and the usual weather later", () => {
    expect(kickVenue("GB", 10, { tempF: 50, windMph: 20, dome: false }).source).toBe("forecast");
    const later = kickVenue("GB", 16);
    expect(later.source).toBe("typical");
    expect(later.tempF).toBeLessThan(35);
    expect(weekBucket(16)).toBe(4);
  });
});

describe("kicker edge", () => {
  it("shrinks a hot start hard toward average", () => {
    expect(kickerEdge(12, 2, 8)).toBeCloseTo(4 * 2 / 6, 5);
    expect(kickerEdge(12, 0, 8)).toBe(0);
  });
});

describe("kickerStreams board", () => {
  const players: KickPlayer[] = [
    { id: "k1", team: "AAA", pos: "K", ppg: 9, games: 8, week: 8.5, injury: "" },
    { id: "k1b", team: "AAA", pos: "K", ppg: 0, games: 0, week: 0, injury: "" },
    { id: "k2", team: "BBB", pos: "K", ppg: 7, games: 8, week: 7.2, injury: "" },
    { id: "k3", team: "CCC", pos: "K", ppg: 6, games: 8, week: 6.1, injury: "Out" },
    { id: "k4", team: "DDD", pos: "K", ppg: 8, games: 8, week: 0, injury: "" },
  ];
  const intel = {
    games: [
      { week: 10, home: "DET", away: "AAA" }, { week: 10, home: "BBB", away: "CCC" },
      { week: 11, home: "AAA", away: "BBB" }, { week: 11, home: "CCC", away: "DET" },
    ],
    odds: [{ home: "DET", away: "AAA", impliedHome: 24, impliedAway: 27.5 }, { home: "BBB", away: "CCC", impliedHome: 20, impliedAway: 17 }],
    weather: [{ home: "BBB", windMph: 22, tempF: 30, dome: false }],
    kicking: ctx(),
  };

  it("picks one kicker per team", () => {
    expect(teamKickers(players).map((p) => p.id).sort()).toEqual(["k1", "k2", "k3", "k4"]);
  });

  it("uses this week's line and forecast, then estimates later weeks", () => {
    const rows = kickerStreams(players, intel, 10, 2);
    const a = rows.find((r) => r.team === "AAA")!;
    expect(a.cells[0]!.impliedSource).toBe("line");
    expect(a.cells[0]!.implied).toBe(27.5);
    expect(a.cells[0]!.venue!.indoor).toBe(true);
    expect(a.cells[1]!.impliedSource).toBe("estimate");
    const b = rows.find((r) => r.team === "BBB")!;
    expect(b.cells[0]!.venue!.source).toBe("forecast");
    expect(b.cells[0]!.notes).toContain("22 mph wind");
  });

  it("marks byes and ruled-out kickers without points", () => {
    const rows = kickerStreams(players, intel, 10, 2);
    expect(rows.find((r) => r.team === "DDD")!.cells[0]!.opp).toBeNull();
    const out = rows.find((r) => r.team === "CCC")!;
    expect(out.cells[0]!.points).toBeNull();
    expect(out.cells[1]!.points).not.toBeNull();
  });

  it("sums only the counted weeks into the window", () => {
    const rows = kickerStreams(players, intel, 10, 2, { windowWeeks: [10, 11] });
    const a = rows.find((r) => r.team === "AAA")!;
    expect(a.window).toBeCloseTo((a.cells[0]!.points ?? 0) + (a.cells[1]!.points ?? 0), 1);
  });

  it("ranks the dome kicker with a big total above the cold, windy, low-total one this week", () => {
    const rows = kickerStreams(players, intel, 10, 1);
    const a = rows.find((r) => r.team === "AAA")!.window;
    const b = rows.find((r) => r.team === "BBB")!.window;
    expect(a).toBeGreaterThan(b);
  });

  it("falls back to league-average chances with no drive data", () => {
    const rows = kickerStreams(players, { ...intel, kicking: undefined }, 10, 2);
    expect(rows.find((r) => r.team === "AAA")!.cells[1]!.impliedSource).toBe("average");
  });
});
