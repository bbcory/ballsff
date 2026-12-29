import { describe, expect, it } from "vitest";
import { fallOf, goalYards } from "./goal";

const at = (y: number, o: object = {}) => ({ y, vy: 0, top: 9, ...o });
describe("tackled short is short", () => {
  it("a man stood up half a yard before the line hasn't scored; the ball lies inside the 1", () => {
    expect(goalYards(3, 3, at(2.6))).toBe(2);
    expect(goalYards(21, 21, at(20.9))).toBe(20);
  });
  it("from the 1 he gets nothing for almost: the next down is from the 1 again", () => expect(goalYards(1, 1, at(0.7))).toBe(0));
  it("falling over it at speed counts, with power a little more", () => {
    expect(goalYards(3, 3, at(2.3, { vy: 9 }))).toBe(3);
    expect(goalYards(3, 3, at(2.1, { vy: 9 }))).toBe(2);
    expect(goalYards(3, 3, at(2.1, { vy: 9, power: true }))).toBe(3);
  });
  it("nobody falls more than a yard, whatever his ratings", () => {
    expect(fallOf(at(0, { vy: 20, power: true, more: 4 }))).toBe(1);
    expect(goalYards(5, 4, at(2.9, { vy: 9, power: true, more: 2 }))).toBe(3);
  });
  it("a big hit sends him back, a dive reaches", () => {
    expect(goalYards(2, 2, at(1.9, { vy: 9, back: true }))).toBe(1);
    expect(goalYards(2, 2, at(1.5, { dive: true }))).toBe(2);
    expect(goalYards(2, 2, at(1.4, { dive: true }))).toBe(1);
  });
  it("away from the goal line nothing changes", () => expect(goalYards(7, 30, at(6.6))).toBe(7));
});
