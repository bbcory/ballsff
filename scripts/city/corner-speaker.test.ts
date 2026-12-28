import { describe, expect, it } from "vitest";
import { dice } from "@/components/rebuild/gameday/audio/bodies";
import { Keeper } from "@/components/rebuild/gameday/audio/keeper";
import { footfall } from "./city-steps";
import * as M from "./corner-makers";
import { beatAt, BEATS, hearing, LOOP, SPEAKER } from "./corner-speaker";

const all = (g: M.Making) => {
  for (;;) {
    const s = g.next();
    if (s.done) return s.value;
  }
};
const loud = (o: Float32Array) => Math.sqrt(o.reduce((a, v) => a + v * v, 0) / o.length);
const top = (o: Float32Array) => o.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
/** North is +z; looking north, the camera's right is −x. */
const from = (dx: number, dz: number, yaw = 0) => hearing(SPEAKER.x - dx, SPEAKER.z - dz, yaw);

describe("the loudspeaker on Coral Street", () => {
  it("is louder near, a good half at 25 feet and gone at 60", () => {
    const at = (m: number) => from(0, m).gain;
    expect(at(3)).toBe(1);
    expect(at(25)).toBeCloseTo(0.55, 2);
    expect(at(40)).toBeLessThan(0.25);
    expect(at(59)).toBeGreaterThan(0);
    expect(at(60.001)).toBe(0);
    for (let ft = 0; ft < 65; ft += 0.5) expect(at(ft + 0.5)).toBeLessThanOrEqual(at(ft) + 1e-9);
  });
  it("comes from the side it stands on", () => {
    expect(from(-15, 0).pan).toBeGreaterThan(0.6);
    expect(from(15, 0).pan).toBeLessThan(-0.6);
    expect(from(-15, 0, Math.PI).pan).toBeLessThan(-0.6);
    expect(Math.abs(from(0, 15).pan)).toBeLessThan(0.01);
  });
  it("plays eight bars on the dancers' beat", () => {
    expect(all(M.block(dice(5))).length / M.BOX_RATE).toBeCloseTo(LOOP, 3);
    for (const k of [0, 7, 100, 12345]) {
      const at = beatAt((k + 0.5) / BEATS) * BEATS;
      expect(Math.abs(at - Math.round(at))).toBeLessThan(1e-6);
    }
  });
  it("is warm, unbroken, without a click where it goes round, and under his steps", () => {
    const o = all(M.block(dice(5)));
    expect(o.every(Number.isFinite)).toBe(true);
    expect(top(o)).toBeGreaterThan(0.2);
    expect(top(o)).toBeLessThan(1.6);
    expect(Math.abs(o[0]! - o[o.length - 1]!)).toBeLessThan(0.05);
    // (Right beside it: 0.05 of this, against 0.07 of a step.)
    const step = footfall("pave", 0);
    expect(top(o) * 0.05).toBeLessThan(top(step) * 0.07 * 1.5);
    console.log("LEVELS", JSON.stringify({ boxTop: +(top(o) * 0.05).toFixed(4), boxRms: +(loud(o) * 0.05).toFixed(4), stepTop: +(top(step) * 0.07).toFixed(4), stepRms: +(loud(step) * 0.07).toFixed(4), manTop: +(top(all(M.man(dice(5)))) * 0.29).toFixed(4), manRms: +(loud(all(M.man(dice(5)))) * 0.29).toFixed(4) }));
  });
  it("its engine can be built before a tap, once, and the tap only wakes it", () => {
    let [made, woken] = [0, 0];
    const k = new Keeper({
      make: () => (made++, { state: "suspended", currentTime: 0, resume: () => (woken++, Promise.resolve()), suspend: () => Promise.resolve(), close: () => Promise.resolve() }) as unknown as AudioContext,
      now: () => 10,
      shown: () => true,
    });
    k.ready();
    k.ready();
    expect([made, woken]).toEqual([1, 0]);
    k.want();
    k.tap();
    expect([made, woken]).toEqual([1, 1]);
  });
  /** An engine built ahead that never wakes, and whatever is built after it. */
  const phone = (first: () => Promise<void>) => {
    let [made, t] = [0, 10];
    const k = new Keeper({
      make: () => {
        const mine = ++made;
        const c = { state: "suspended", currentTime: 0, resume: () => (mine === 1 ? first() : ((c.state = "running"), Promise.resolve())), suspend: () => Promise.resolve(), close: () => Promise.resolve() };
        return c as unknown as AudioContext;
      },
      now: () => t,
      shown: () => true,
    });
    return { k, made: () => made, at: (s: number) => (t = 10 + s), tap: () => (k.want(), k.tap()) };
  };
  it("if it stays asleep, the next tap builds a new one, the old way", () => {
    const p = phone(() => new Promise<void>(() => undefined));
    p.k.ready();
    p.tap();
    p.at(0.05);
    p.tap(); // (the same finger: touchend, click)
    expect(p.made()).toBe(1);
    p.at(0.4);
    p.tap();
    expect(p.made()).toBe(2);
  });
  it("if it says no, the next event of the finger builds a new one", async () => {
    const p = phone(() => Promise.reject(new Error("not allowed")));
    p.k.ready();
    p.tap();
    await new Promise((ok) => setTimeout(ok, 0));
    p.at(0.01);
    p.tap();
    expect(p.made()).toBe(2);
  });
});
