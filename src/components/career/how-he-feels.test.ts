import { describe, expect, it } from "vitest";
import { HIMSELF, howHeFeels } from "./how-he-feels";

const W = { result: "70-61", won: true }, L = { result: "L 14-21", won: false }, T = { result: "20-20", won: false }, NEXT = {};
describe("how he feels", () => {
  it("is himself before anything was played, and after a tie", () => {
    expect(howHeFeels([], 0)).toEqual(HIMSELF);
    expect(howHeFeels([NEXT, NEXT], 20)).toEqual(HIMSELF);
    expect(howHeFeels([W, T, NEXT], 0)).toEqual(HIMSELF);
  });
  it("goes by his last game, not by the ones before or to come", () => {
    expect(howHeFeels([L, L, W, NEXT], 0).rest[0]).toBe("smile");
    expect(howHeFeels([W, W, L, NEXT], 0).rest[0]).toBe("sad");
  });
  it("shows it more after three alike in a row", () => {
    expect(howHeFeels([W, W, W], 0).rest[1]).toBeGreaterThan(howHeFeels([L, W, W], 0).rest[1]);
    expect(howHeFeels([L, L, L], 0).rest[1]).toBeGreaterThan(howHeFeels([W, L, L], 0).rest[1]);
  });
  it("is tired only when he is worn down", () => {
    expect(howHeFeels([W], 50).tired).toBe(0);
    expect(howHeFeels([W], 100).tired).toBe(1);
    expect(howHeFeels([], 72).tired).toBeGreaterThan(0.3);
  });
});
