import { expect, test } from "vitest";
import { firstsFor, footballFirsts, star, prizeRookie, starterFloor, TRADE_SENSE, tooOldForAFirst } from "./trade-sense";

test("off until Cory says yes", () => expect(TRADE_SENSE.on).toBe(false));

test("a starting quarterback or an 85 starter has a floor", () => {
  expect(starterFloor(true, 83, 778)).toBe(1150);
  expect(starterFloor(true, 96, 3500)).toBe(3500);
  expect(starterFloor(true, 74, 100)).toBe(420);
  expect(starterFloor(true, 65, 10)).toBe(0);
  expect(starterFloor(false, 85, 677)).toBe(677);
  expect(starterFloor(false, 84, 600)).toBe(0);
});

test("firsts", () => {
  expect([tooOldForAFirst(31), tooOldForAFirst(32)]).toEqual([false, true]);
  expect(firstsFor({ ovr: 85, age: 27 })).toBe(2);
  expect(firstsFor({ ovr: 88, age: 30 })).toBe(9);
  expect(firstsFor({ ovr: 92, age: 33 })).toBe(0);
  expect(firstsFor(undefined)).toBe(9);
});

test("a top-five rookie", () => {
  expect(prizeRookie({ exp: 0, draft: [2026, 1, 1] })).toBe(true);
  expect(prizeRookie({ exp: 0, draft: [2026, 1, 6] })).toBe(false);
  expect(prizeRookie({ exp: 1, draft: [2025, 1, 1] })).toBe(false);
  expect(prizeRookie({ exp: 0 })).toBe(false);
});

test("football: two firsts unless he is 90 and under 28; who counts as a star", () => {
  expect([footballFirsts({ ovr: 92, age: 27 }), footballFirsts({ ovr: 92, age: 28 }), footballFirsts({ ovr: 89, age: 24 }), footballFirsts(undefined)]).toEqual([9, 2, 2, 9]);
  expect([star(false, 85), star(false, 84), star(true, 76), star(true, 75)]).toEqual([true, false, true, false]);
});
