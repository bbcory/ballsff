import { describe, expect, it } from "vitest";
import { RIMS, aim, flight, gold, goesIn, meter, type V } from "./street-ball";

describe("the ball in the street", () => {
  const rim = RIMS[0]!;
  it("is shot at a rim in front of him, not behind him or too far", () => {
    expect(aim(0, 0, Math.PI)).toBe(rim);
    expect(aim(0, 0, 0)).toBeNull();
    expect(aim(0, 40, Math.PI)).toBeNull();
  });
  it("goes in from the gold, which narrows from deep", () => {
    expect(goesIn(0.78, 15)).toBe(true);
    expect(goesIn(0.4, 15)).toBe(false);
    expect(gold(30)[1] - gold(30)[0]).toBeLessThan(gold(8)[1] - gold(8)[0]);
    for (let t = 0; t < 4; t += 0.07) expect(meter(t)).toBeGreaterThanOrEqual(0);
    expect(meter(0.8)).toBeCloseTo(1);
  });
  it("flies from his hands, high, to the rim, and a miss ends beside it", () => {
    const from: V = [0, 7, 1];
    expect(flight(from, rim, 0.78, 0)).toEqual(from);
    expect(flight(from, rim, 0.78, 1)).toEqual(rim);
    expect(flight(from, rim, 0.78, 0.5)[1]).toBeGreaterThan(11);
    expect(flight(from, rim, 0.2, 1)[2]).toBeGreaterThan(rim[2]);
    expect(flight(from, rim, 1, 1)[2]).toBeLessThan(rim[2]);
  });
});
