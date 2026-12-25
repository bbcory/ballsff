import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { ARCADE, ARCADE_FILE, STRIDE } from "./arcade-football-data";
import { FOOTBALL } from "./football-data";
import { arcadeFootball, footballFile, gaits } from "./football-set";

it("plays the ordinary set until the arcade look is switched on", () => {
  expect(arcadeFootball()).toBe(false);
  expect(footballFile()).toMatch(/^football-/);
});
it("has every move of the ordinary set, and the ones only it uses", () => {
  for (const id of Object.keys(FOOTBALL)) expect(id in ARCADE, id).toBe(true);
  for (const id of [...Object.keys(STRIDE), "pkAim", "stOlC", "stOl3b", "stOl2b", "stDl3b"]) expect(id in ARCADE, id).toBe(true);
  expect(existsSync(`public/rebuild-data/athlete/arcade-football-${ARCADE_FILE}.bin`)).toBe(true);
});
it("always knows what his legs do", () => {
  for (const vf of [-2, -0.5, 0, 0.3, 1, 2, 3.5]) for (const vl of [-1.5, 0, 0.4]) for (const heavy of [true, false]) for (const low of [true, false]) {
    const { of, rate } = gaits(vf, vl, heavy, low);
    expect(of.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1);
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThanOrEqual(2.2);
  }
});
