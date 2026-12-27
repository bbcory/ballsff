import { afterEach, describe, expect, it } from "vitest";
import { countWeek, teamOf, thisWeek, WEEK, weekLine, weekOf, weekOn, weekWord } from "./week";

const box = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const MON = new Date("2026-12-28T12:00:00-05:00"), SUN = new Date("2027-01-03T23:00:00-05:00"), NEXT = new Date("2027-01-04T00:30:00-05:00");
afterEach(() => void (WEEK.on = false));

describe("TWO ON TWO: this week's team", () => {
  it("is off, and then there is nothing", () => {
    expect(weekOn()).toBe(false);
    expect(thisWeek(MON, box())).toBeNull();
    expect(countWeek(true, MON, box())).toBeNull();
  });
  it("the same team from Monday to Sunday, another one the Monday after, and all eight before one comes again", () => {
    expect(weekOf(SUN)).toBe(weekOf(MON));
    expect(weekOf(NEXT)).toBe(weekOf(MON) + 1);
    const w = weekOf(MON), ids = Array.from({ length: 8 }, (_, i) => teamOf(w + i).id);
    expect(new Set(ids).size).toBe(8);
    expect(teamOf(w + 8).id).toBe(ids[0]);
  });
  it("three touchdowns in a row beat them, once; a stop starts the row again; next week it is a new team unbeaten", () => {
    WEEK.on = true;
    const s = box(), name = thisWeek(MON, s)!.team.name;
    expect(weekLine(thisWeek(MON, s)!)).toBe(`This week: ${name}. 3 touchdowns in a row beats them`);
    expect(weekWord(countWeek(true, MON, s)!)).toBe(`${name}: 1 of 3`);
    expect(weekWord(countWeek(true, MON, s)!)).toBe(`${name}: 2 of 3`);
    expect(weekWord(countWeek(false, MON, s)!)).toBe(`${name}: start again`);
    countWeek(true, MON, s), countWeek(true, MON, s);
    const won = countWeek(true, SUN, s)!;
    expect([won.now, won.beaten, weekWord(won)]).toEqual([true, true, `You beat ${name}`]);
    const more = countWeek(true, SUN, s)!;
    expect([more.now, weekWord(more)]).toEqual([false, ""]);
    expect(weekLine(thisWeek(SUN, s)!)).toBe(`You beat ${name} this week`);
    const next = thisWeek(NEXT, s)!;
    expect([next.beaten, next.row, next.team.name === name]).toEqual([false, 0, false]);
  });
});
