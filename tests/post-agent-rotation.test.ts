import { describe, expect, it } from "vitest";

import { addDays, planDay } from "../src/lib/post-agent";
import { FUN_SLOTS, FUN_TEMPLATES, gapTo, isOff, OFF_TEMPLATES, planFun, rankFun, tryOrder, type Use } from "../src/lib/post-agent-rotation";

const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const run = (from: string, n: number, broken: readonly string[] = []) => {
  const uses: Use[] = [];
  for (const day of days(from, n)) for (const slot of FUN_SLOTS) {
    const plan = planFun(day, uses)[slot - 11]!;
    const t = tryOrder(plan, day, slot, uses, []).find((x) => !broken.includes(x));
    if (t) uses.push({ day, slot, template: t });
  }
  return uses;
};

describe("fun TikTok rotation", () => {
  it("never repeats within two days, uses everything, and leans on nothing", () => {
    const uses = run("2026-12-26", 28);
    expect(uses).toHaveLength(84);
    const count = new Map<string, number>();
    uses.forEach((u, i) => {
      expect(gapTo(u.template, u.day, uses.filter((_, j) => j !== i)), `${u.day} ${u.template}`).toBeGreaterThanOrEqual(3);
      count.set(u.template, (count.get(u.template) ?? 0) + 1);
    });
    expect(count.size).toBe(Object.keys(FUN_TEMPLATES).filter((t) => !isOff(t)).length);
    for (const [t, n] of count) expect(n, t).toBeLessThanOrEqual(8);
  });
  it("still never doubles up in a day when half the templates can't be made", () => {
    const uses = run("2026-12-26", 14, ["blind-rank", "fleece-or-fair", "odd-one-out", "stat-shock", "guess-the-player", "birthday-picks", "sim-10000"]);
    expect(uses).toHaveLength(42);
    uses.forEach((u, i) => expect(gapTo(u.template, u.day, uses.filter((_, j) => j !== i))).toBeGreaterThanOrEqual(1));
  });
  it("Dec 25: two failures don't become two more brackets", () => {
    const made: Use[] = [{ day: "2026-12-24", slot: 11, template: "stat-by-stat" }, { day: "2026-12-24", slot: 12, template: "fleece-or-fair" }, { day: "2026-12-24", slot: 13, template: "sim-10000" }];
    const planned: Use[] = [{ day: "2026-12-25", slot: 12, template: "fleece-or-fair" }, { day: "2026-12-25", slot: 13, template: "random-week-bracket" }];
    const first = tryOrder("blind-rank", "2026-12-25", 11, made, planned);
    expect(first[0]).toBe("blind-rank");
    expect(first).not.toContain("random-week-bracket");
    // The Fleece went out the day before, so it isn't tried first either.
    expect(tryOrder("fleece-or-fair", "2026-12-25", 12, made, [planned[1]!])[0]).not.toBe("fleece-or-fair");
  });
  it("never plans or makes one that is off, and a post already planned with one gets another", () => {
    expect([...OFF_TEMPLATES].sort()).toEqual(["app-spotlight", "go-nuclear", "guess-the-player", "power-12", "sim-10000"]);
    for (const day of days("2026-12-26", 28)) for (const slot of [11, 12, 13, 15]) expect(rankFun(day, slot, []).filter(isOff)).toEqual([]);
    for (const off of OFF_TEMPLATES) {
      const order = tryOrder(off, "2026-12-26", 12, [], []);
      expect(order.length).toBeGreaterThan(8);
      expect(order).not.toContain(off);
    }
    // Every slot of every day, seven a day too, gets a video that is on.
    const uses: Use[] = [];
    for (const day of days("2026-12-26", 28)) for (const videos of [5, 7] as const) {
      const p = planDay(day, [], uses, undefined, { videos }).filter((x) => x.platform === "tiktok");
      expect(p).toHaveLength(videos);
      expect(new Set(p.map((x) => x.template)).size).toBe(videos);
      expect(p.filter((x) => isOff(x.template))).toEqual([]);
      if (videos === 5) p.forEach((x) => uses.push({ day, slot: x.slot, template: x.template }));
    }
  });
  it("the year bracket at most once in seven days, the week bracket twice, and never both on one day", () => {
    // Even when half of everything else can't be made.
    for (const broken of [[], ["blind-rank", "fleece-or-fair", "odd-one-out", "stat-shock", "guess-the-player", "birthday-picks", "sim-10000"]]) {
      const uses = run("2026-12-26", 56, broken), on = (t: string) => uses.filter((u) => u.template === t).map((u) => u.day);
      const week = on("random-week-bracket"), year = on("random-year-bracket");
      expect(week.length).toBeGreaterThan(3);
      expect(year.length).toBeGreaterThan(2);
      expect(year.filter((d) => week.includes(d))).toEqual([]);
      for (const from of days("2026-12-26", 50)) {
        const in7 = days(from, 7);
        expect(year.filter((d) => in7.includes(d)).length).toBeLessThanOrEqual(1);
        expect(week.filter((d) => in7.includes(d)).length).toBeLessThanOrEqual(2);
      }
    }
    // Planned days ago, but the other one has gone out today since.
    expect(tryOrder("random-year-bracket", "2026-12-25", 13, [{ day: "2026-12-25", slot: 11, template: "random-week-bracket" }], [])).not.toContain("random-year-bracket");
  });
  it("skips a planned template that a backup already used that day", () => {
    const made: Use[] = [{ day: "2026-12-25", slot: 11, template: "random-week-bracket" }];
    expect(tryOrder("random-week-bracket", "2026-12-25", 13, made, [])).not.toContain("random-week-bracket");
  });
  it("keeps football-week videos on their days when they can be", () => {
    for (const day of days("2026-12-26", 7)) for (const slot of FUN_SLOTS) {
      const d = new Date(`${day}T12:00:00Z`).getUTCDay();
      const f = FUN_TEMPLATES[rankFun(day, slot, [])[0]!] as { days?: readonly number[] };
      expect(!f.days || f.days.includes(d)).toBe(true);
    }
  });
  it("leaves slots that are already laid out alone", () => {
    const uses: Use[] = [{ day: "2026-12-28", slot: 12, template: "guess-the-player" }];
    const p = planDay("2026-12-28", [], uses);
    expect(p.find((x) => x.slot === 12)!.template).toBe("guess-the-player");
    expect(p.filter((x) => x.template === "guess-the-player")).toHaveLength(1);
  });
});
