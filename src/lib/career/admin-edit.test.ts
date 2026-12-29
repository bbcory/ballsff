import { describe, expect, it } from "vitest";
import { stepsTo } from "./admin-edit";
import type { BuilderTable } from "./contract";

const t = { pos: "QB", overall: (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0) / Object.values(r).length } as unknown as BuilderTable;
const p = { pos: "QB", now: { a: 60, b: 97 }, ceil: { a: 70, b: 99 } } as never;

describe("steps to an overall", () => {
  it("moves every rating until it gets there", () => {
    expect(stepsTo(t, p, 82)).toEqual({ ovr: 82, by: { a: 4, b: 2 } });
  });
  it("says how far it goes when ratings stop at 99", () => {
    expect(stepsTo(t, p, 120).ovr).toBe(99);
  });
  it("goes down too, never under 25", () => {
    const r = stepsTo(t, p, 0);
    expect(r.ovr).toBeGreaterThanOrEqual(25);
    expect(60 + r.by["a"]!).toBe(25);
  });
});
