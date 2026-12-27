import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { MOST } from "./football/one/go";
import { countGo, dayOf, manOf, numberFor, TODAY, today, todayAfter } from "./today";

const box = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), size: () => m.size };
};
const at = (s: string) => new Date(s);
afterEach(() => void (TODAY.on = false));

describe("today's man", () => {
  it("is switched on as it ships; switched off it shows nobody and keeps nothing", () => {
    const s = box();
    expect(TODAY.on).toBe(true);
    TODAY.on = false;
    countGo(20, at("2026-12-27T15:00:00Z"), s);
    expect([today(at("2026-12-27T15:00:00Z"), s), todayAfter(40, at("2026-12-27T15:00:00Z"), s), s.size()]).toEqual([null, null, 0]);
  });
  it("changes at midnight in one time zone, on every day of the year, also when the clocks do", () => {
    expect(dayOf(at("2026-12-28T04:59:59Z"))).toBe(dayOf(at("2026-12-27T05:00:00Z")));
    expect(dayOf(at("2026-12-28T05:00:00Z"))).toBe(dayOf(at("2026-12-28T04:59:59Z")) + 1);
    const days = Array.from({ length: 800 }, (_, i) => dayOf(new Date(Date.UTC(2026, 11, 27, 17) + i * 864e5)));
    expect(days.every((d, i) => !i || d === days[i - 1]! + 1)).toBe(true);
  });
  it("is somebody else for forty days, and never from yesterday's team", () => {
    for (let d = 20000; d < 20200; d++) {
      expect(new Set(Array.from({ length: 40 }, (_, i) => manOf(d + i).id)).size).toBe(40);
      expect(manOf(d).team.id).not.toBe(manOf(d + 1).team.id);
    }
  });
  it("keeps the day's number whatever he scores that day, and is beaten once", () => {
    TODAY.on = true;
    const s = box(), noon = at("2026-12-27T17:00:00Z"), first = today(noon, s)!;
    for (let i = 0; i < 12; i++) countGo(first.num, noon, s);
    expect(today(noon, s)).toMatchObject({ num: first.num, beaten: false });
    expect(todayAfter(first.num, noon, s)!.now).toBe(false);
    expect(todayAfter(first.num + 1, noon, s)!.now).toBe(true);
    countGo(first.num + 1, noon, s);
    expect(todayAfter(40, noon, s)).toMatchObject({ now: false, beaten: true });
    const next = today(at("2026-12-28T17:00:00Z"), s)!;
    expect(next.beaten).toBe(false);
    expect(next.man.id).not.toBe(first.man.id);
  });
  it("reads anything out of the phone without falling over", () => {
    TODAY.on = true;
    for (const bad of ["", "null", "7", "[]", "{", '{"goes":"x","day":1}', '{"goes":[1,-3,99,"4",null,2.5],"num":-1}']) expect(today(at("2026-12-27T17:00:00Z"), { getItem: () => bad, setItem: () => undefined })!.num).toBeGreaterThanOrEqual(2);
    const broken = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
    expect(today(at("2026-12-27T17:00:00Z"), broken)).not.toBeNull();
  });
  it("takes about one go in four, for weak and strong, once it knows him", () => {
    TODAY.on = true;
    // (What a ball gives, and how often: three thumbs.)
    const thumbs = { weak: [[0, 60], [1, 25], [2, 10], [4, 5]], middle: [[0, 35], [1, 15], [2, 20], [4, 15], [5, 10], [8, 3], [10, 2]], strong: [[0, 20], [2, 20], [4, 20], [5, 20], [8, 8], [10, 12]] } as const;
    for (const [who, balls] of Object.entries(thumbs)) {
      const r = makeRng(7), s = box();
      const ball = () => { let k = r.next() * 100; for (const [p, w] of balls) if ((k -= w) < 0) return p as number; return 0; };
      let beat = 0, goes = 0;
      for (let d = 0; d < 400; d++) {
        const now = new Date(Date.UTC(2026, 11, 27, 17) + d * 864e5), num = today(now, s)!.num;
        for (let g = 0; g < 5; g++) {
          const score = ball() + ball() + ball() + ball();
          if (d > 5) (goes++, (beat += score > num ? 1 : 0));
          countGo(score, now, s);
        }
      }
      expect(beat / goes, who).toBeGreaterThan(0.14);
      expect(beat / goes, who).toBeLessThan(0.32);
      console.log(`${who}: ${(beat / goes).toFixed(2)}`);
    }
    expect(numberFor(Array(20).fill(MOST.go))).toBe(MOST.go - 1);
    expect(numberFor(Array(20).fill(0))).toBe(2);
  });
});
