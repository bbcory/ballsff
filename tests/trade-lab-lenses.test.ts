import { describe, expect, it } from "vitest";
import { balanceOptions, dealLenses } from "../src/lib/trade-lab";

describe("dealLenses", () => {
  it("splits a now-vs-playoffs deal into separate lens winners", () => {
    const vet = { value: 3000, playoffValue: 400, nowValue: 900, rosValue: 2100 };
    const riser = { value: 3000, playoffValue: 1200, nowValue: 100, rosValue: 2900 };
    const [now, , playoffs, season] = dealLenses([vet], [riser]);
    expect(now!.edge).toBe("a");
    expect(playoffs!.edge).toBe("b");
    expect(season!.edge).toBeNull();
  });
});

describe("balanceOptions", () => {
  it("offers single pieces within 25% of the gap before pairs", () => {
    const opts = balanceOptions(1000, [{ id: "x", value: 1100 }, { id: "y", value: 600 }, { id: "z", value: 450 }, { id: "big", value: 5000 }]);
    expect(opts[0]!.ids).toEqual(["x"]);
    expect(opts.some((o) => o.ids.includes("big"))).toBe(false);
  });
});

import { applyTrade } from "../src/lib/fantasy-hq";
describe("applyTrade", () => {
  it("moves sent players to the other team and what-if adds onto the roster", () => {
    const asset = (id: string, teamId: string | null, kind = "player") => ({ id, teamId, kind } as never);
    const board = { assets: [asset("x", "A"), asset("y", "B"), asset("fa", null, "fa")] } as never;
    const out = applyTrade(board, { a: "A", b: "B", sendA: ["x"], sendB: ["y"], addA: ["fa"] });
    const by = new Map(out.assets.map((p) => [p.id, p]));
    expect(by.get("x")!.teamId).toBe("B");
    expect(by.get("y")!.teamId).toBe("A");
    expect(by.get("fa")!.teamId).toBe("A");
    expect(by.get("fa")!.kind).toBe("player");
  });
});

import { paceFactor, redZoneFactor } from "../src/lib/trade-lab";
describe("pace and red-zone factors", () => {
  it("stay small and point the right way", () => {
    expect(paceFactor(70, 63)).toBeGreaterThan(1);
    expect(paceFactor(200, 63)).toBeCloseTo(1.03);
    expect(paceFactor(null, 63)).toBe(1);
    expect(redZoneFactor(6, 20, 20, 100)).toBeGreaterThan(1);
    expect(redZoneFactor(1, 20, 25, 100)).toBeLessThan(1);
    expect(redZoneFactor(40, 40, 1, 100)).toBeCloseTo(1.04);
    expect(redZoneFactor(1, 2, 20, 100)).toBe(1);
  });
});
