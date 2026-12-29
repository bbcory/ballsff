import { describe, expect, test } from "vitest";
import { DOWN, pullBack, type Seen } from "./pull-back";

const TAN = 0.215;
const inside = (s: Seen, move: { back: number; up: number }, below: number, above: number) => {
  const h = TAN * (s.ahead + move.back);
  expect(s.y - move.up).toBeGreaterThanOrEqual(-below * h - 1e-6);
  expect(s.y - move.up).toBeLessThanOrEqual(above * h + 1e-6);
};

describe("the picture backs off instead of going down to his knees", () => {
  const rest: Seen[] = [
    { x: 0, y: -23, ahead: 12 },
    { x: 0, y: 14, ahead: 70 },
    { x: 0, y: 16, ahead: 100 },
  ];
  test("a foot or two out of it: nothing changes", () =>
    expect(pullBack([{ x: 0, y: -12, ahead: 50 }], rest, TAN)).toBeNull());
  test("far behind the play: he, the ball and the basket are all in", () => {
    const feet: Seen = { x: 0, y: -29, ahead: 10 };
    const move = pullBack([feet], rest, TAN)!;
    expect(move.back).toBeGreaterThan(20);
    expect(move.up).toBeGreaterThanOrEqual(-DOWN - 1e-6);
    inside(feet, move, 0.8, 0.9);
    for (const r of rest) inside(r, move, 2, 0.9);
  });
  test("it starts from nothing, with no jump", () => {
    const at = (y: number) =>
      pullBack([{ x: 0, y, ahead: 50 }], [{ x: 0, y: 0, ahead: 80 }], TAN)?.back ?? 0;
    const edge = -DOWN - 0.8 * TAN * 50;
    expect(at(edge + 0.01)).toBe(0);
    expect(at(edge - 0.01)).toBeLessThan(0.2);
  });
});
