import { describe, expect, it } from "vitest";
import { dynastyTimeline, formScore, gradeFor, readTimeline, redraftTimelines, type WeekPoints } from "../src/lib/value-timeline";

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
  it("25 at the last startable player, 99 at the top, 1 at nothing", () => {
    expect(gradeFor(10, 10, 12)).toBe(25);
    expect(gradeFor(22, 10, 12)).toBe(99);
    expect(gradeFor(0, 10, 12)).toBe(1);
    expect(gradeFor(16, 10, 12)).toBeGreaterThan(50);
    expect(gradeFor(5, 10, 12)).toBe(13);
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
