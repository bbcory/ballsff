import { describe, expect, it } from "vitest";
import { FANTASY_SPORTS } from "../src/lib/fantasy-sports";
import {
  AVG_GAMES_PER_WEEK,
  PRIOR_GAMES,
  availabilityOf,
  bestLineup,
  countsAsStart,
  positionLabel,
  positionRanks,
  projectLine,
  rosterStrength,
  seasonFactor,
  strengthScores,
  startsOverCap,
  todayFactor,
} from "../src/lib/hoops-model";

const ELIG = FANTASY_SPORTS.nba.slotEligibility;
const line = (pts: number, min = 30, extra: Record<string, number> = {}) => ({ pts, reb: 5, ast: 3, stl: 1, blk: 0.5, tpm: 1, to: 2, fgm: 7, fga: 15, ftm: 3, fta: 4, min, ...extra });

describe("projectLine", () => {
  it("uses the ESPN projection alone before any games", () => {
    const p = projectLine({ prior: line(24), season: null, recent: [] });
    expect(p.line["pts"]).toBe(24);
    expect(p.basis).toBe("projection");
    expect(p.evidence).toBe(PRIOR_GAMES);
  });
  it("blends season averages in by games played", () => {
    const p = projectLine({ prior: line(20), season: { avg: line(30), gp: 15 }, recent: [] });
    expect(p.line["pts"]).toBe(25);
    expect(p.evidence).toBe(30);
  });
  it("lets recent form move the line but not take it over", () => {
    const p = projectLine({ prior: line(20), season: { avg: line(20), gp: 20 }, recent: Array.from({ length: 10 }, () => line(40)) });
    expect(p.line["pts"]).toBeGreaterThan(24);
    expect(p.line["pts"]).toBeLessThan(30);
  });
  it("falls back to last season, then recent games alone", () => {
    expect(projectLine({ prior: null, season: null, recent: [], lastSeason: line(18) }).basis).toBe("last-season");
    const r = projectLine({ prior: null, season: null, recent: [line(12), line(14)] });
    expect(r.basis).toBe("recent");
    expect(r.line["pts"]).toBeGreaterThan(12);
    expect(projectLine({ prior: null, season: null, recent: [] }).basis).toBe("none");
  });
  it("ignores games with no minutes", () => {
    const p = projectLine({ prior: null, season: null, recent: [line(0, 0), line(20)] });
    expect(p.line["pts"]).toBe(20);
  });
});

describe("availability", () => {
  it("reads ESPN and feed wording", () => {
    expect(availabilityOf("Out")).toBe("out");
    expect(availabilityOf("Day-to-day")).toBe("questionable");
    expect(availabilityOf("Questionable")).toBe("questionable");
    expect(availabilityOf("Doubtful")).toBe("doubtful");
    expect(availabilityOf("Suspended")).toBe("out");
    expect(availabilityOf(null)).toBe("healthy");
    expect(availabilityOf("Probable")).toBe("probable");
  });
  it("reads baseball IL and hockey IR wording as out", () => {
    for (const s of ["7-Day-IL", "10-Day-IL", "15-Day-IL", "60-Day-IL", "IL", "Injured Reserve", "Long Term Injured Reserve", "LTIR", "IR"]) expect(availabilityOf(s)).toBe("out");
    expect(availabilityOf("Day-To-Day")).toBe("questionable");
  });
  it("today vs season factors", () => {
    expect(todayFactor("out")).toBe(0);
    expect(todayFactor("doubtful")).toBe(0);
    expect(todayFactor("questionable")).toBe(0.75);
    expect(seasonFactor("out")).toBe(0.5);
    expect(seasonFactor("healthy")).toBe(1);
  });
});

describe("positionRanks", () => {
  it("ranks at every eligible position and overall", () => {
    const r = positionRanks([
      { id: "wemby", positions: ["PF", "C"], value: 60 },
      { id: "kat", positions: ["C"], value: 45 },
      { id: "allen", positions: ["C"], value: 40 },
      { id: "lebron", positions: ["SF", "PF"], value: 50 },
      { id: "hurt", positions: ["C"], value: 0 },
    ]);
    expect(r.get("wemby")).toEqual({ overall: 1, byPos: { PF: 1, C: 1 } });
    expect(r.get("kat")!.byPos["C"]).toBe(2);
    expect(r.get("allen")!.byPos["C"]).toBe(3);
    expect(r.get("lebron")!.byPos["PF"]).toBe(2);
    expect(r.has("hurt")).toBe(false);
  });
  it("labels in PG→C order", () => {
    expect(positionLabel(["C", "PF"])).toBe("PF/C");
    expect(positionLabel([])).toBe("UTIL");
  });
});

describe("bestLineup", () => {
  const slots = FANTASY_SPORTS.nba.defaultSlots;
  it("fills restrictive slots first and keeps the best players starting", () => {
    const roster = [
      { id: "c1", positions: ["C"], value: 50 },
      { id: "c2", positions: ["PF", "C"], value: 48 },
      { id: "c3", positions: ["C"], value: 30 },
      { id: "pg", positions: ["PG"], value: 40 },
      { id: "sg", positions: ["SG"], value: 38 },
      { id: "sf", positions: ["SF"], value: 36 },
      { id: "pf", positions: ["PF"], value: 20 },
      { id: "g", positions: ["PG", "SG"], value: 35 },
      { id: "f", positions: ["SF", "PF"], value: 34 },
      { id: "u", positions: ["SG", "SF"], value: 33 },
      { id: "bench", positions: ["PG"], value: 10 },
    ];
    const r = bestLineup(slots, roster, ELIG);
    const ids = r.starters.map((s) => s.id);
    expect(ids).toHaveLength(9);
    expect(ids).toContain("c1");
    expect(ids).toContain("c2");
    expect(ids).toContain("c3");
    expect(ids).not.toContain("pf");
    expect(r.bench.map((b) => b.id)).toEqual(["pf", "bench"]);
    expect(r.total).toBe(50 + 48 + 30 + 40 + 38 + 36 + 35 + 34 + 33);
  });
  it("leaves slots empty rather than playing out-of-position", () => {
    const r = bestLineup(slots, [{ id: "pg", positions: ["PG"], value: 30 }], ELIG);
    expect(r.starters.find((s) => s.slot === "C")!.id).toBeNull();
    expect(r.starters.find((s) => s.slot === "PG")!.id).toBe("pg");
  });
});

describe("rosterStrength", () => {
  const slots = FANTASY_SPORTS.nba.defaultSlots;
  const mk = (id: string, pos: string[], perGame: number, availability: "healthy" | "out" = "healthy") => ({ id, name: id, positions: pos, value: perGame, perGame, availability, gamesThisWeek: null });
  it("counts starters by games per week and leaves out injured players", () => {
    const roster = [mk("a", ["C"], 50), mk("b", ["PG"], 40), mk("x", ["SG"], 45, "out")];
    const s = rosterStrength("t", roster, slots, ELIG);
    expect(s.starters).toBe((50 + 40) * AVG_GAMES_PER_WEEK);
    expect(s.hurt).toBe(45 * AVG_GAMES_PER_WEEK);
    expect(s.lineup.find((l) => l.slot === "C")!.name).toBe("a");
  });
  it("scores teams on a 55–100 band", () => {
    const rows = [
      rosterStrength("a", [mk("p", ["C"], 50)], slots, ELIG),
      rosterStrength("b", [mk("q", ["C"], 30)], slots, ELIG),
    ];
    expect(strengthScores(rows)).toEqual([{ teamId: "a", rank: 1, score: 100 }, { teamId: "b", rank: 2, score: 55 }]);
  });
});

import { tradeValue, waiverLines } from "../src/lib/hoops-model";

describe("trade values", () => {
  const slots = FANTASY_SPORTS.nba.defaultSlots;
  const pool = Array.from({ length: 60 }, (_, i) => ({ id: `p${i}`, positions: [["PG", "SG", "SF", "PF", "C"][i % 5]!], proj: 60 - i, availability: "healthy" as const }));
  it("finds a waiver line per position and values players above it", () => {
    const lines = waiverLines(pool, 2, slots, ELIG);
    for (const pos of ["PG", "SG", "SF", "PF", "C"]) expect(lines[pos]).toBeGreaterThan(0);
    const star = tradeValue({ id: "s", positions: ["C"], proj: 60, availability: "healthy" }, lines);
    const scrub = tradeValue({ id: "x", positions: ["C"], proj: lines["C"]! - 5, availability: "healthy" }, lines);
    expect(star).toBeGreaterThan(scrub * 3);
    expect(scrub).toBeGreaterThan(0);
    expect(tradeValue({ id: "o", positions: ["C"], proj: 60, availability: "out" }, lines)).toBeCloseTo(star / 2, 0);
  });
});

import { blowoutRisk, cappedGames, minutesShift, streamGain } from "../src/lib/hoops-model";

describe("games cap, blowouts, minutes, streaming", () => {
  it("counts games in tip order up to the cap", () => {
    const g = [
      { key: "b", starts: "2026-11-03T00:00Z", proj: 20 },
      { key: "a", starts: "2026-11-02T00:00Z", proj: 10 },
      { key: "c", starts: "2026-11-04T00:00Z", proj: 30 },
    ];
    expect([...cappedGames(g, 2)]).toEqual(["a", "b"]);
    expect(cappedGames(g, null).size).toBe(3);
  });
  it("flags blowouts late", () => {
    expect(blowoutRisk(4, -22)).toBe("high");
    expect(blowoutRisk(3, 26)).toBe("high");
    expect(blowoutRisk(4, 16)).toBe("watch");
    expect(blowoutRisk(2, 30)).toBeNull();
  });
  it("measures minutes shifts", () => {
    expect(minutesShift([34, 33, 35, 24, 25, 23, 24])).toEqual({ recent: 34, before: 24, delta: 10 });
    expect(minutesShift([30, 30])).toBeNull();
  });
  it("values a stream by the lineup points he adds on his game days", () => {
    const slots = [{ slot: "C", count: 1 }, { slot: "UTIL", count: 1 }, { slot: "BN", count: 2 }];
    const days = [
      { day: "mon", playing: [{ id: "c1", positions: ["C"], value: 30 }] },
      { day: "tue", playing: [{ id: "c1", positions: ["C"], value: 30 }, { id: "g1", positions: ["PG"], value: 25 }] },
    ];
    const r = streamGain(days, { id: "fa", positions: ["SF"], byDay: { mon: 20, tue: 20 } }, null, slots, ELIG);
    expect(r).toEqual({ gain: 20, days: ["mon"] });
  });
});

describe("weekly starts limit", () => {
  it("counts baseball starts, not relief outings or hitters", () => {
    expect(countsAsStart("mlb", ["SP"], { gs: 1, ip: 6 }, false, true)).toBe(true);
    expect(countsAsStart("mlb", ["SP", "RP"], { gs: 0, ip: 1 }, false, true)).toBe(false);
    expect(countsAsStart("mlb", ["SP"], null, true, true)).toBe(true);
    expect(countsAsStart("mlb", ["SP"], null, false, true)).toBe(false);
    expect(countsAsStart("mlb", ["SP", "DH"], { gs: 1 }, false, true)).toBe(false);
  });
  it("counts hockey goalie games, and an unannounced goalie as a possible start", () => {
    expect(countsAsStart("nhl", ["G"], { gmin: 60 }, false, true)).toBe(true);
    expect(countsAsStart("nhl", ["G"], { gmin: 0, min: 0 }, false, true)).toBe(false);
    expect(countsAsStart("nhl", ["G"], null, false, false)).toBe(true);
    expect(countsAsStart("nhl", ["G"], null, false, true)).toBe(false);
    expect(countsAsStart("nhl", ["C"], { min: 18 }, false, true)).toBe(false);
    expect(countsAsStart("nba", ["C"], { min: 30 }, true, true)).toBe(false);
  });
  it("drops starts past the cap in start-time order", () => {
    const e = (key: string, hour: number, start = true) => ({ key, starts: `2026-04-0${hour < 10 ? 1 : 2}T${String(hour).padStart(2, "0")}:00:00Z`, start });
    const over = startsOverCap([e("c", 20), e("a", 1), e("x", 2, false), e("b", 5)], 2);
    expect([...over]).toEqual(["c"]);
    expect(startsOverCap([e("a", 1)], null).size).toBe(0);
  });
});
