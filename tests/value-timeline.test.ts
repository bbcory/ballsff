import { describe, expect, it } from "vitest";
import { dynastyLine, dynastyTimeline, formScore, gradeFor, packRedraft, readTimeline, scoringVariant, STARTABLE_SF, redraftTier, redraftTimelines, unpackRedraft, type WeekPoints } from "../src/lib/value-timeline";

describe("form score", () => {
  it("is empty before his first game", () => expect(formScore([{ week: 3, pts: 20 }], 2)).toBeNull());
  it("leans on recent games", () => {
    const hot = formScore([{ week: 1, pts: 5 }, { week: 2, pts: 5 }, { week: 3, pts: 5 }, { week: 4, pts: 25 }, { week: 5, pts: 25 }, { week: 6, pts: 25 }], 6)!;
    const cold = formScore([{ week: 1, pts: 25 }, { week: 2, pts: 25 }, { week: 3, pts: 25 }, { week: 4, pts: 5 }, { week: 5, pts: 5 }, { week: 6, pts: 5 }], 6)!;
    expect(hot).toBeGreaterThan(cold);
  });
  it("trusts one game less than several", () => {
    expect(formScore([{ week: 1, pts: 20 }], 1)!).toBeLessThan(formScore([{ week: 1, pts: 20 }, { week: 2, pts: 20 }, { week: 3, pts: 20 }], 3)!);
  });
  it("a bye costs nothing, a long absence does", () => {
    const games = [{ week: 1, pts: 20 }, { week: 2, pts: 20 }, { week: 3, pts: 20 }];
    expect(formScore(games, 4)).toBe(formScore(games, 3));
    expect(formScore(games, 5)!).toBeLessThan(formScore(games, 3)!);
    expect(formScore(games, 7)!).toBeLessThan(formScore(games, 5)!);
  });
});

describe("grade", () => {
  it("55 at the last startable player, 99 at the top, 1 at nothing", () => {
    expect(gradeFor(10, 10, 12)).toBe(55);
    expect(gradeFor(22, 10, 12)).toBe(99);
    expect(gradeFor(0, 10, 12)).toBe(1);
    expect(gradeFor(16, 10, 12)).toBe(84);
    expect(gradeFor(5, 10, 12)).toBe(24);
    expect(redraftTier(84)).toBe("Every-week starter");
    expect(redraftTier(55)).toBe("Fringe starter");
    expect(redraftTier(24)).toBe("Waiver wire");
  });
});

describe("redraft timelines", () => {
  const pos = new Map<string, string>();
  const rows: WeekPoints[] = [];
  // 40 receivers with steady scores, one who breaks out in week 4, one kicker who is ignored.
  for (let i = 0; i < 40; i++) { pos.set(`wr${i}`, "WR"); for (let w = 1; w <= 6; w++) rows.push({ playerId: `wr${i}`, week: w, pts: 20 - i * 0.4 }); }
  pos.set("riser", "WR"); for (let w = 1; w <= 6; w++) rows.push({ playerId: "riser", week: w, pts: w >= 4 ? 28 : 2 });
  pos.set("k", "K"); rows.push({ playerId: "k", week: 1, pts: 9 });
  const t = redraftTimelines(rows, pos);
  it("gives one point per week with a grade and a position rank", () => {
    expect(t.get("wr0")!.map((p) => p.week)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(t.get("wr0")![0]!.posRank).toBe(1);
    expect(t.get("wr0")![0]!.grade).toBe(99);
    expect(t.has("k")).toBe(false);
  });
  it("a breakout climbs week by week", () => {
    const g = t.get("riser")!.map((p) => p.grade);
    expect(g[2]!).toBeLessThan(25);
    expect(g[3]!).toBeGreaterThan(g[2]!);
    expect(g[5]!).toBeGreaterThan(g[3]!);
    expect(t.get("riser")![5]!.posRank).toBe(1);
  });
  it("carries the week's points", () => expect(t.get("riser")![3]!.pts).toBe(28));
});

describe("dynasty timeline and the headline read", () => {
  const weekOf = (day: string) => Math.max(0, Math.floor((Date.parse(day) - Date.parse("2026-09-08")) / (7 * 86_400_000)) + 1);
  it("keeps the last value of each week", () => {
    const out = dynastyTimeline([{ day: "2026-09-08", value: 5000, sf: 5200 }, { day: "2026-09-13", value: 5400, sf: 5600 }, { day: "2026-09-16", value: 6000, sf: 6100 }], weekOf, (v) => Math.round(v / 100));
    expect(out).toEqual([{ week: 1, grade: 54, sfGrade: 56 }, { week: 2, grade: 60, sfGrade: 61 }]);
  });
  it("reads start, now, change, high, low and the last four weeks", () => {
    const r = readTimeline([70, 72, 80, 66, 60, 75].map((grade, i) => ({ week: i + 1, grade })))!;
    expect(r).toEqual({ now: 75, start: 70, change: 5, high: { week: 3, grade: 80 }, low: { week: 5, grade: 60 }, last4: 3 });
    expect(readTimeline([])).toBeNull();
    expect(readTimeline([{ week: 1, grade: 50 }])!.last4).toBeNull();
  });
});

describe("dynasty line", () => {
  const market = [{ week: 11, grade: 80 }, { week: 12, grade: 80 }, { week: 13, grade: 81 }, { week: 14, grade: 81 }];
  it("covers the whole season and marks the weeks before the market was saved", () => {
    const line = dynastyLine(market, [], 14);
    expect(line.map((p) => p.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(line.filter((p) => p.est).map((p) => p.week)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(line[0]!.grade).toBe(80);
  });
  it("a breakout moves a flat market, within the cap", () => {
    const flat = market.map((p) => ({ ...p, grade: 80 }));
    const redraft = [9, 10, 11, 12, 13, 14].map((week, i) => ({ week, grade: [50, 50, 52, 62, 72, 95][i]! }));
    const line = dynastyLine(flat, redraft, 14);
    const at = (w: number) => line.find((p) => p.week === w)!;
    expect(at(11).grade).toBe(80);
    expect(at(12).grade).toBe(83);
    expect(at(13).grade).toBe(86);
    expect(at(14)).toEqual({ week: 14, grade: 88, market: 80, play: 8, est: false });
    expect(at(9).play).toBe(-1);
  });
  it("a player who has not played just follows the market, and no market means no line", () => {
    expect(dynastyLine(market, [], 14).every((p) => p.play === 0)).toBe(true);
    expect(dynastyLine([], [{ week: 1, grade: 60 }], 14)).toEqual([]);
  });
  it("ignores the first two weeks of play when the market covers the full season", () => {
    const full = Array.from({ length: 6 }, (_, i) => ({ week: i, grade: 70 }));
    const line = dynastyLine(full, [{ week: 1, grade: 20 }, { week: 2, grade: 40 }, { week: 3, grade: 60 }, { week: 4, grade: 60 }, { week: 5, grade: 80 }], 5);
    expect(line.map((p) => p.play)).toEqual([0, 0, 0, 0, 0, 6]);
  });
});

describe("saved form", () => {
  it("round-trips, including a week he did not play", () => {
    const weeks = [{ week: 1, grade: 70, posRank: 9, pts: 18.4, games: 1, avg: 18.4 }, { week: 2, grade: 66, posRank: 12, pts: null, games: 1, avg: 18.4 }];
    expect(unpackRedraft(packRedraft(weeks))).toEqual(weeks);
    expect(unpackRedraft(undefined)).toEqual([]);
  });
});

describe("league scoring", () => {
  it("presets read the saved totals; custom rules get their own build", () => {
    expect(scoringVariant(null, false)).toEqual({ key: "ppr-1qb", column: "pts_ppr" });
    expect(scoringVariant({ preset: "half_ppr" }, true)).toEqual({ key: "half-sf", column: "pts_half_ppr" });
    expect(scoringVariant({ preset: "standard" }, false).column).toBe("pts_std");
    const te = scoringVariant({ preset: "custom", rec: 1, rec_te_bonus: 0.5 }, false);
    const te2 = scoringVariant({ rec_te_bonus: 0.5, rec: 1, preset: "custom" }, false);
    expect(te.column).toBeNull();
    expect(te.key).toBe(te2.key);
    expect(scoringVariant({ preset: "custom", rec: 1, rec_te_bonus: 1 }, false).key).not.toBe(te.key);
  });
  it("superflex doubles the startable quarterbacks", () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ playerId: `q${i}`, week: 1, pts: 30 - i }));
    const pos = new Map(rows.map((r) => [r.playerId, "QB"]));
    const one = redraftTimelines(rows, pos).get("q18")![0]!.grade;
    const sf = redraftTimelines(rows, pos, STARTABLE_SF).get("q18")![0]!.grade;
    expect(one).toBeLessThan(55);
    expect(sf).toBeGreaterThan(55);
  });
});

describe("team value lines", () => {
  it("sums today's roster by week and carries a missing week forward", async () => {
    const { teamValueLines } = await import("../src/lib/value-timeline");
    const lines = teamValueLines(
      [{ teamId: "a", playerIds: ["p1", "p2"] }, { teamId: "b", playerIds: ["p3"] }],
      [{ playerId: "p1", week: 11, value: 100 }, { playerId: "p1", week: 12, value: 120 }, { playerId: "p2", week: 11, value: 50 }, { playerId: "p3", week: 12, value: 70 }],
    );
    expect(lines).toEqual([
      { teamId: "a", points: [{ week: 11, total: 150 }, { week: 12, total: 170 }] },
      { teamId: "b", points: [{ week: 11, total: 0 }, { week: 12, total: 70 }] },
    ]);
  });
});

describe("estimated early weeks for the team chart", () => {
  it("moves the first saved value by how he was playing then, within the cap, and flags where real values start", async () => {
    const { backfillValues } = await import("../src/lib/value-timeline");
    const history = [{ playerId: "star", week: 11, value: 8000 }, { playerId: "star", week: 12, value: 8100 }, { playerId: "rook", week: 11, value: 3000 }];
    const redraft = new Map([["star", [{ week: 1, grade: 40 }, { week: 3, grade: 50 }, { week: 7, grade: 70 }, { week: 11, grade: 80 }]]]);
    const { rows, realFrom } = backfillValues(history, redraft);
    expect(realFrom).toBe(11);
    const v = (id: string, w: number) => rows.find((r) => r.playerId === id && r.week === w)?.value;
    expect(v("star", 1)).toBe(8000);   // before week 3: no play read yet
    expect(v("star", 3)).toBe(6000);   // 30 points worse then: capped at 25% lower
    expect(v("star", 7)).toBe(7040);   // 10 points worse: 12% lower
    expect(v("star", 10)).toBe(7040);
    expect(v("rook", 5)).toBe(3000);   // never played: held flat
    expect(rows.some((r) => r.week >= 11)).toBe(false);
  });
  it("nothing to estimate when nothing is saved", async () => {
    const { backfillValues } = await import("../src/lib/value-timeline");
    expect(backfillValues([], new Map())).toEqual({ rows: [], realFrom: null });
  });
});
