import { describe, expect, it } from "vitest";
import feel from "@/components/rebuild/athlete/packs/nba-guard";
import { ComesOut } from "./guarding";

const run = (speeds: number[], far: (k: number) => number, on = true) => {
  const c = new ComesOut();
  return speeds.map((v, k) => c.step(on, v, far(k), 1 / 60)).flatMap((x, k) => (x ? [k] : []));
};
describe("comes out at the shooter", () => {
  const out = [...Array(30).fill(15), ...Array.from({ length: 30 }, (_, k) => Math.max(0, 15 - k))];
  it("once, as he starts to brake in front of him", () => {
    const at = run(out, (k) => Math.max(4, 14 - k * 0.25));
    expect(at).toHaveLength(1);
    expect(at[0]).toBeGreaterThanOrEqual(30);
    expect(at[0]).toBeLessThan(38);
  });
  it("not from across the floor, not at anybody else, and not out of a slide", () => {
    expect(run(out, () => 20)).toEqual([]);
    expect(run(out, () => 5, false)).toEqual([]);
    expect(run([...Array(30).fill(8), ...Array(30).fill(2)], () => 5)).toEqual([]);
  });
  it("has them all drawn", () => {
    expect(Object.keys(feel.like).sort()).toEqual(["h_face", "sl_bar", "sl_dig", "sl_stay", "x_chest", "x_close", "x_drop", "x_past", "x_ride"]);
  });
});
