import { expect, test } from "vitest";
import { CROWD_SAYS, gasps, stopped } from "./crowd-says";

test("off until Cory has seen them", () => expect(CROWD_SAYS).toEqual({ stop: false, rimOut: false, wave: false }));

test("a stop is third or fourth down ending short", () => {
  expect(stopped(3, 8, { kind: "inc", yards: 0 })).toBe(true);
  expect(stopped(4, 2, { kind: "run", yards: 1 })).toBe(true);
  expect(stopped(3, 8, { kind: "pass", yards: 8 })).toBe(false);
  expect(stopped(2, 8, { kind: "inc", yards: 0 })).toBe(false);
  expect(stopped(3, 8, { kind: "int", yards: 0 })).toBe(false);
  expect(stopped(3, 0, { kind: "run", yards: -2 })).toBe(false);
});

test("a gasp is for a three, or late in a close game", () => {
  expect(gasps(3, 1, 40000, 20)).toBe(true);
  expect(gasps(2, 4, 3000, 4)).toBe(true);
  expect(gasps(2, 4, 3000, 12)).toBe(false);
  expect(gasps(2, 2, 3000, 0)).toBe(false);
});
