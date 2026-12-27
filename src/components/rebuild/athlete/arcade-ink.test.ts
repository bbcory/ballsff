import { describe, expect, it } from "vitest";
import { ALL_INKS, FLASH, FLASH_COLS, INK_AT, INK_ROWS, needsNew, NEW_AT, NEW_FLASH, NEW_SINGLES, NEW_SLEEVES, inkFor, inkSpec, oldInk, PATTERNS } from "./arcade-ink";
import { INKS } from "./hero-look";

describe("arcade tattoos", () => {
  it("every pick has its own id and lands on him somewhere, wherever it goes", () => {
    expect(new Set(ALL_INKS.map((i) => i.v)).size).toBe(ALL_INKS.length);
    expect(ALL_INKS.length).toBeGreaterThan(190);
    for (const i of ALL_INKS) for (const p of INK_AT) {
      const s = inkSpec(i.v, p);
      expect(s[0], `${i.v} on ${p}`).toBeGreaterThan(0);
      expect(s.every(Number.isFinite)).toBe(true);
      expect(s[7]).toBeGreaterThan(0);
      // Never past the end of the sheet.
      if (s[0] > 1) expect(s[3] + (s[0] === 3 ? 1 : s[6])).toBeLessThanOrEqual(needsNew(s) ? NEW_AT + NEW_FLASH.length : FLASH.length);
    }
  });
  it("old careers keep the design they picked, in both looks", () => {
    INKS.forEach((i, k) => {
      expect(PATTERNS.find((p) => p.v === i.v)?.label).toBe(i.label);
      expect(inkSpec(i.v, "armL").slice(0, 4)).toEqual([1, 0, 0, k]);
      expect(oldInk(i.v)).toBe(i.v);
    });
    expect(oldInk(undefined)).toBeUndefined();
    for (const i of ALL_INKS) expect("abcdef").toContain(oldInk(i.v));
  });
  it("the new ones are on their own sheet, each in its own place, and nobody's old ink moved", () => {
    expect(NEW_FLASH.length).toBeGreaterThanOrEqual(20);
    expect(new Set(NEW_FLASH.map((x) => x.v)).size).toBe(NEW_FLASH.length);
    expect(NEW_FLASH.filter((x) => FLASH.some((f) => f.v === x.v))).toEqual([]);
    expect(NEW_AT % FLASH_COLS).toBe(0);
    expect(INK_ROWS * FLASH_COLS).toBeGreaterThanOrEqual(NEW_AT + NEW_FLASH.length);
    for (const i of NEW_SINGLES) for (const p of INK_AT) expect(needsNew(inkSpec(i.v, p)), `${i.v} on ${p}`).toBe(true);
    expect(NEW_SLEEVES.map((i) => needsNew(inkSpec(i.v, "armL")))).toEqual([false, false, true]);
    // (A real player's own mix is picked from the first sheet only.)
    for (let s = 0; s < 400; s++) for (const [p, v] of Object.entries(inkFor("both", s * 31))) expect(needsNew(inkSpec(v, p as "armL")), v).toBe(false);
    // (A design made for a hand goes on the hand; put on a leg it takes the leg's place.)
    expect(inkSpec("x-dice", "armL")[1]).toBe(4);
    expect(inkSpec("x-dice", "legL")[4]).toBe(0.215);
  });
  it("something unknown is bare skin, never an error", () => {
    for (const v of ["", "zz", "x-nobody", "s-nothing-0", "q"]) expect(inkSpec(v, "armR")[0]).toBe(0);
  });
  it("a real player's own mix never changes, goes only on the arms he has ink on, and few share one", () => {
    const seen = new Set<string>();
    for (let s = 0; s < 400; s++) {
      const a = inkFor("both", s * 7919);
      expect(inkFor("both", s * 7919)).toEqual(a);
      expect(a["armL"] && a["armR"]).toBeTruthy();
      seen.add(JSON.stringify(a));
      for (const [p, v] of Object.entries(a)) expect(inkSpec(v, p as "armL")[0], v).toBeGreaterThan(0);
      expect(inkFor("left", s)["armR"]).toBeUndefined();
      expect(inkFor("right", s)["armL"]).toBeUndefined();
    }
    expect(seen.size).toBeGreaterThan(396);
    expect(inkFor("none", 5)).toEqual({});
  });
});
