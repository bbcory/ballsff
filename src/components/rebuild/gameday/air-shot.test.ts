import { describe, expect, it } from "vitest";
import { Looking } from "./air-shot";
import type { AirPractice } from "@/lib/rebuild/play/air-practice";

const down = (mode = "alone") => ({ mode, room: { left: 0, right: 53, far: 90 }, me: { x: 30, y: 20 }, free: { held: null as string | null, dead: false, ball: { x: 28, y: 5, z: 7, vx: 1, vy: 14, vz: 2, loose: false } } }) as unknown as AirPractice;
const run = (e: Looking, s: AirPractice, sec: number) => {
  let w = e.shot(s, 1 / 60), most = 0;
  for (let t = 0; t < sec; t += 1 / 60) {
    const was = w.orbit ?? 0;
    w = e.shot(s, 1 / 60);
    most = Math.max(most, Math.abs((w.orbit ?? 0) - was));
  }
  return { w, most };
};
describe("LOOK", () => {
  it("held, the camera goes round in front of him; let go, it comes back, neither in one jump", () => {
    const e = new Looking(), s = down();
    e.held = true;
    const on = run(e, s, 0.6);
    expect(Math.abs(on.w.orbit!)).toBeGreaterThan(2.6);
    e.held = false;
    const off = run(e, s, 0.6);
    expect(off.w.orbit ?? 0).toBe(0);
    expect(Math.max(on.most, off.most)).toBeLessThan(0.3);
  });
  it("slid over to JUMP the picture stays until the ball is decided, then it goes back by itself", () => {
    const e = new Looking(), s = down();
    e.stay = true;
    expect(Math.abs(run(e, s, 0.6).w.orbit!)).toBeGreaterThan(2.6);
    s.free.held = "a";
    expect(run(e, s, 0.6).w.orbit ?? 0).toBe(0);
    expect(e.stay).toBe(false);
  });
  it("near the end of a small field it stays on this side of the fence", () => {
    const e = new Looking(), s = down();
    e.held = true;
    s.room = { left: 0, right: 40, far: 26 };
    const w = run(e, s, 0.8).w;
    expect(w.fy + w.back).toBeLessThanOrEqual(27.01);
  });
  it("he covers: he looks at the ball already", () => {
    const e = new Looking();
    e.held = true;
    expect(run(e, down("corner"), 0.6).w.orbit ?? 0).toBe(0);
  });
});
