import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { franchiseCost, transitionCost } from "./market";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave } from "./season";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("real tag prices", () => {
  it("matches 2026 and grows with the save's own cap", () => {
    const s = newSave(pack, 6, 0, 5);
    s.cap = 301_200;
    expect([franchiseCost(s, "S"), transitionCost(s, "S"), franchiseCost(s, "LB"), franchiseCost(s, "QB")]).toEqual([20_149, 16_012, 26_865, 43_895]);
    s.cap = 331_320;
    expect(franchiseCost(s, "S")).toBe(22_164);
  });
});
