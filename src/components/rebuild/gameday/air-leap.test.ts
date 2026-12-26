import { describe, expect, it } from "vitest";
import { BALLS, watch } from "../../../../scripts/air/see-leap";
import { airShot } from "./air-shot";
import { LEAP_CAM, leapLook, leapShot } from "./air-leap";
import type { AirPractice } from "@/lib/rebuild/play/air-practice";

const shot = (s: AirPractice) => leapShot(s, airShot(s));
const man = (leap: "jump" | "dive" | null, vx = 0, x = 20) => ({ mode: "alone", me: { x, y: 40, vx, vy: 6, up: 0, tall: 2, leap: leap && { kind: leap }, down: 0 }, free: { ball: null, held: null, dead: false } }) as unknown as AirPractice;
const base = { fx: 20, fy: 40, back: 9, height: 5, ahead: 6, flip: false, lift: 0, speed: 7, pan: 1 };

describe("the camera at a jump and a dive", () => {
  it("leaves the shot alone while he is on his feet, and when it is off", () => {
    expect(leapShot(man(null), base)).toBe(base);
    LEAP_CAM.on = false;
    expect(leapShot(man("dive"), base)).toBe(base);
    LEAP_CAM.on = true;
  });
  it("comes closer and round to the side, more for a dive, never a quarter turn", () => {
    const [j, d] = [leapShot(man("jump"), base), leapShot(man("dive"), base)];
    expect(j.back).toBeLessThan(base.back);
    expect(d.back).toBeLessThan(j.back);
    expect(Math.abs(d.orbit!)).toBeGreaterThan(Math.abs(j.orbit!));
    expect(Math.abs(d.orbit!)).toBeLessThan(0.75);
    expect(d.height).toBeLessThan(base.height);
    // (Where it follows and looks stays: only where it stands changes.)
    expect([d.fx, d.fy, d.ahead, d.speed]).toEqual([base.fx, base.fy, base.ahead, base.speed]);
  });
  it("goes to the side he is not going to, and hardly round at all when he is already going across", () => {
    expect(leapLook(man("dive", 3))!.way).toBeLessThan(0);
    expect(leapLook(man("dive", -3))!.way).toBeGreaterThan(0);
    expect(Math.abs(leapLook(man("dive", 6))!.way)).toBeLessThan(0.35);
    // (Straight up the field: toward the middle of it.)
    expect(leapLook(man("dive", 0, 10))!.way).toBe(1);
    expect(leapLook(man("dive", 0, 45))!.way).toBe(-1);
  });
  it("shows the ball as long as the camera there is, on every ball, and never loses it or him while he is off his feet", () => {
    for (const [name, mode, kind, move] of BALLS)
      for (const seed of [1, 2, 3, 4]) {
        const [a, b] = [watch(mode, kind, seed, airShot, move), watch(mode, kind, seed, shot, move)];
        expect(b.first, name).toBeGreaterThanOrEqual(a.first - 0.02);
        expect(b.lost, name).toBeLessThanOrEqual(a.lost + 0.02);
        expect(b.out, name).toBe(0);
        // (Gently: never faster than a quarter turn a second.)
        expect(b.turn, name).toBeLessThan(90);
      }
  });
});
