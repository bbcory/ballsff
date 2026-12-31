import { describe, expect, it } from "vitest";
import { GAMES_FROM_CORAL, headingTo, arriveLook, LOOK_SECONDS, takesALook } from "./arrival";

const behind = { from: [0, 6, 0] as [number, number, number], to: [0, 6, 60] as [number, number, number], deg: 38 };
describe("coming into the City", () => {
  it("faces the way to the games", () => {
    const h = headingTo(-2.6, 17, GAMES_FROM_CORAL);
    expect(Math.cos(h)).toBeGreaterThan(0.95);
  });
  it("looks on the first two visits only", () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect([takesALook(store), takesALook(store), takesALook(store)]).toEqual([true, true, false]);
  });
  it("starts behind him and ends there", () => {
    expect(arriveLook(0, behind)!.from).toEqual(behind.from);
    expect(arriveLook(LOOK_SECONDS - 0.001, behind)!.from[2]).toBeCloseTo(behind.from[2], 1);
    expect(arriveLook(LOOK_SECONDS, behind)).toBeNull();
  });
});
