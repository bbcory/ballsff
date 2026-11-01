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
