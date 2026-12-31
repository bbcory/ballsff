import { describe, expect, it } from "vitest";
import { Clear5, FAR, GAP, type Near } from "./clear5";

const man = (x: number, z: number, o: Partial<Near> = {}): Near => ({ x, z, up: 0, vx: 0, vz: 0, fixed: false, out: false, ...o });
const far = () => Array.from({ length: 8 }, (_, i) => man(20 + i * 5, 0));
const run = (two: Near[]) => {
  const c = new Clear5(), men = [...two, ...far()];
  let at: readonly { x: number; z: number }[] = [];
  for (let i = 0; i < 30; i++) at = c.step(men, 1 / 60, false);
  return { gap: Math.hypot(two[1]!.x + at[1]!.x - two[0]!.x - at[0]!.x, two[1]!.z + at[1]!.z - two[0]!.z - at[0]!.z), at };
};

describe("five on five, after the shot", () => {
  it("draws two in one spot apart, and never moves the shooter", () => {
    expect(run([man(0, 0, { up: 2 }), man(0.3, 0, { up: 2 })]).gap).toBeGreaterThan(GAP - 0.1);
    const r = run([man(0, 0, { fixed: true }), man(0.4, 0.2)]);
    expect(r.at[0]).toEqual({ x: 0, z: 0 });
    expect(Math.hypot(r.at[1]!.x, r.at[1]!.z)).toBeLessThanOrEqual(FAR + 0.001);
    expect(r.gap).toBeGreaterThan(1.4);
  });
  it("leaves alone a man on the floor, one far above another, and the small courts", () => {
    expect(run([man(0, 0), man(0.2, 0, { out: true })]).at[0]).toEqual({ x: 0, z: 0 });
    expect(run([man(0, 0), man(0.2, 0, { up: 4 })]).at[0]).toEqual({ x: 0, z: 0 });
    expect(new Clear5().step([man(0, 0), man(0.1, 0)], 1 / 60, false)[0]).toEqual({ x: 0, z: 0 });
  });
});
