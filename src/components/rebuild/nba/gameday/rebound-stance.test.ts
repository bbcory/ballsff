import { describe, expect, it } from "vitest";
import { APART, reboundStance, STACKED, type Stander } from "./rebound-stance";

const man = (x: number, z: number, team = 0, free = true): Stander => ({ x, z, team, free });
const rim = { x: 0, z: 0 }, deg = (r: number | null) => Math.round(((r ?? NaN) * 180) / Math.PI);

describe("rebound stances", () => {
  it("boxes out only with an opponent within reach", () => {
    expect(reboundStance([man(0, 8), man(0, 10, 1), man(6, 8), man(8, 8)], rim).narrow).toEqual([false, false, true, true]);
  });
  it("turns two that are one behind the other the same way, off the rim line", () => {
    const t = reboundStance([man(0, 8), man(0, 10, 1)], rim).turn;
    expect([deg(t[0]!), deg(t[1]!)]).toEqual([180 + STACKED, 180 + STACKED]);
  });
  it("turns two teammates side by side away from each other", () => {
    const [a, b] = reboundStance([man(-1, 10), man(1, 10)], rim).turn;
    // (Facing the rim is facing -z: a man on the left turns further left, the other right.)
    const x = (r: number) => Math.sin(r);
    expect(x(a!)).toBeLessThan(x(Math.atan2(1, -10)) - 0.2);
    expect(x(b!)).toBeGreaterThan(x(Math.atan2(-1, -10)) + 0.2);
    expect(APART).toBeGreaterThan(0);
  });
  it("leaves alone rivals side by side, men far from the rim and men who aren't free", () => {
    expect(reboundStance([man(-1, 10), man(1, 10, 1)], rim).turn).toEqual([null, null]);
    expect(reboundStance([man(0, 30), man(0, 32, 1)], rim).turn).toEqual([null, null]);
    expect(reboundStance([man(0, 8, 0, false), man(0, 10, 1)], rim).turn).toEqual([null, null]);
  });
});
