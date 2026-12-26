import { describe, expect, it } from "vitest";
import { Follower, FOLLOW } from "./follow";

const man = (a: Record<string, number>) => ({ id: "c", n: "C", a }) as never;
describe("park football, a corner who follows like a man", () => {
  it("sees a change of direction late by his ratings: the best a quarter second, the worst nearly half", () => {
    expect(new Follower("c", "r", man({ awr: 95, man: 95, agi: 95, acc: 95 })).late).toBeCloseTo(FOLLOW.late[0], 2);
    expect(new Follower("c", "r", man({ awr: 60, man: 60, agi: 60, acc: 60 })).late).toBeCloseTo(FOLLOW.late[1], 2);
  });
  it("still thinks his man runs straight for that long after a cut", () => {
    const f = new Follower("c", "r", man({ awr: 78, man: 78 }));
    const tr = (f as unknown as { trail: { t: number; x: number; y: number }[] }).trail;
    // Up the field at 8 yards a second for a second, then straight across.
    for (let i = 0; i <= 60; i++) tr.push({ t: i / 60, x: 10, y: (i / 60) * 8 });
    for (let i = 1; i <= 12; i++) tr.push({ t: 1 + i / 60, x: 10 + (i / 60) * 8, y: 8 });
    const [x, y] = f.thinks(1.2)!;
    expect(x).toBeCloseTo(10, 0);
    expect(y).toBeGreaterThan(8.5);
  });
  it("turns at his own speed, never at once", () => {
    const f = new Follower("c", "r", man({ agi: 70, acc: 70 }));
    f.stick([0, 0], [0, 10], 1 / 60);
    const [x, y] = f.stick([0, 0], [10, 0], 1 / 60);
    expect(y).toBeGreaterThan(Math.abs(x));
    let s: [number, number] = [0, 0];
    for (let i = 0; i < 60; i++) s = f.stick([0, 0], [10, 0], 1 / 60);
    expect(s[0]).toBeGreaterThan(0.9);
  });
});
