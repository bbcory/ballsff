import { describe, expect, it } from "vitest";
import { run } from "../../../../scripts/air/on";
import { THUMBS } from "../../../../scripts/air/goals";
import { bring, BRING, type Contact } from "./contact";
import { LEAP, leap, newAir, newMan, press, stepAir, throwBall, type Man } from "./air";

const man = (id = "a", x = 20, y = 0, side: "o" | "d" = "o"): Man => newMan({ id, side, tall: 3, x, y, spd: 85, acc: 85, agi: 85, spring: 80, hands: 80, hold: 80 });

describe("the contact", () => {
  it("what is announced is what happens, at its moment; and nobody ever jumps from one place to another", () => {
    for (const [thumb, level] of [[THUMBS.good, 0.5], [THUMBS.first, 0.9]] as const) {
      let last: Contact | null = null, n0 = 0, seen = 0;
      const o = run(40, 7, 15, thumb, level, undefined, (s) => {
        const w = s.free;
        for (const e of w.events.slice(n0)) {
          if (!e.startsWith(`hands:${s.me.id}:`) || /nothing/.test(e)) continue;
          seen++;
          expect(last, e).not.toBeNull();
          expect(last!.ends).toBe(/snap/.test(e) ? "caught" : "bobbled");
          expect(Math.abs(w.t - last!.t)).toBeLessThan(0.02);
        }
        n0 = w.events.length;
        last = s.me.contact;
      });
      expect(o.k).toBe(40);
      expect(seen).toBeGreaterThan(20);
      expect(o.jump).toBeLessThan(0.35);
    }
  });
  it("a moved thumb doesn't change it, a new press does", () => {
    const m = man(), w = newAir([m]);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 0.4, z: 4 }, 1.5);
    while (w.t < 1.25) stepAir(w);
    leap(w, m, "jump");
    stepAir(w);
    const c = m.contact!;
    expect([c.ends, c.stance]).toEqual(["caught", "jump"]);
    m.stick = [1, 0];
    stepAir(w);
    expect(m.contact!.n).toBe(c.n);
    stepAir(w), stepAir(w), stepAir(w);
    leap(w, m, "dive");
    stepAir(w);
    expect(m.contact!.n).not.toBe(c.n);
    expect(m.contact!.stance).toBe("stretch");
  });
  it("the drawing can have him brought to it, but no farther than it may", () => {
    const m = man(), w = newAir([m]);
    throwBall(w, { x: 20, y: -20, z: 3 }, { x: 20, y: 0.4, z: 2 }, 1.2);
    while (!m.contact) stepAir(w);
    const had = m.brought, [x, y] = [m.x, m.y], [dx, dy] = bring(w, m, 2, 0);
    expect(Math.hypot(dx, dy)).toBeCloseTo(BRING - had, 5);
    while (!w.held && !w.dead) stepAir(w);
    expect(w.held).toBe("a");
    expect(Math.hypot(m.x - x, m.y - y)).toBeLessThan(BRING + 0.05);
  });
});
describe("the feel", () => {
  it("off the ground two pictures after the press", () => {
    const m = man(), w = newAir([m]);
    leap(w, m, "jump");
    stepAir(w), stepAir(w);
    stepAir(w);
    expect(m.up).toBeGreaterThan(0.05);
  });
  it("a press a little too early is done as soon as it can be; one much too early is forgotten", () => {
    const again = (left: number) => {
      const m = man(), w = newAir([m]);
      leap(w, m, "jump");
      while (LEAP.jump.len - w.t > left) stepAir(w);
      press(w, m, "jump");
      for (let i = 0; i < 40; i++) stepAir(w);
      return w.events.filter((e) => e.startsWith("up:")).length;
    };
    expect([again(0.2), again(0.45)]).toEqual([2, 1]);
  });
  it("after a dive he is running again within half a second of landing, stays down with the thumb off, and JUMP gets him up", () => {
    const up = (stick: [number, number], jump = false) => {
      const m = man(), w = newAir([m]);
      m.stick = [0, 1];
      leap(w, m, "dive");
      m.stick = stick;
      while (m.leap) stepAir(w);
      const t = w.t;
      if (jump) stepAir(w), press(w, m, "jump");
      while (m.down > 0) stepAir(w);
      return w.t - t;
    };
    expect(up([0, 1])).toBeLessThan(0.55);
    expect(up([0, 0])).toBeGreaterThan(1.2);
    expect(up([0, 0], true)).toBeLessThan(0.3);
  });
});
