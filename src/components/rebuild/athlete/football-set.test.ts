import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ARCADE, ARCADE_FILE, STRIDE } from "./football-arcade-data";
import { FOOTBALL } from "./football-data";
import { arcadeFootball, footballFile, gaits, strideOf, strideRate } from "./football-set";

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
    const { of, v } = gaits(vf, vl, heavy, low);
    const rate = strideRate(v, of.reduce((s, [g, w]) => s + strideOf(g) * w, 0));
    expect(of.reduce((s, [, w]) => s + w, 0)).toBeCloseTo(1);
    expect(rate).toBeGreaterThan(0);
    expect(rate).toBeLessThanOrEqual(2.3);
  }
});
it("knows what a round of flat out covers, as it is drawn", () => {
  const way = (JSON.parse(readFileSync("scripts/athlete/go/nfl-cut.json", "utf8")) as Record<string, number[][]>)["goFull"]!;
  expect((way.at(-1)![1]! / (way.length - 1)) * way.length).toBeCloseTo(strideOf("goFull"), 2);
  // (And legs can make it at free football's fastest, 3.4 heights a second.)
  expect(3.4 / strideOf("goFull")).toBeLessThan(2.3);
});
