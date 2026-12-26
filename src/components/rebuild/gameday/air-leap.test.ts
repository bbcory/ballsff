import { describe, expect, it } from "vitest";
import { BALLS, watch } from "../../../../scripts/air/see-leap";
import { airShot } from "./air-shot";
import { LEAP_CAM, leapLook, leapShot } from "./air-leap";
import type { AirPractice } from "@/lib/rebuild/play/air-practice";

const shot = (s: AirPractice) => leapShot(s, airShot(s));
/** He, `into` seconds after the press, with his hands on the ball 0.3 s after it. */
const man = (leap: "jump" | "dive" | null, vx = 0, x = 20, into = 0.3) => ({ mode: "alone", me: { x, y: 40, vx, vy: 6, up: 0, tall: 2, leap: leap && { kind: leap, at: 10, len: 0.8, meets: { t: 10.3 } }, down: 0 }, free: { t: 10 + into, ball: null, held: null, dead: false } }) as unknown as AirPractice;
const base = { fx: 20, fy: 40, back: 9, height: 5, ahead: 6, flip: false, lift: 0, speed: 7, pan: 1 };

describe("the camera at a jump and a dive", () => {
  it("leaves the shot alone while he is on his feet, and when it is off", () => {
    expect(leapShot(man(null), base)).toBe(base);
    LEAP_CAM.on = false;
    expect(leapShot(man("dive"), base)).toBe(base);
    LEAP_CAM.on = true;
  });
  it("comes closer and round to the side, more for a dive, never a quarter turn", () => {
    // (0.6 s after the press: it is where it wants to be.)
    const [j, d] = [leapShot(man("jump", 0, 20, 0.6), base), leapShot(man("dive", 0, 20, 0.6), base)];
    expect(j.back).toBeLessThan(base.back);
    expect(d.back).toBeLessThan(j.back);
    expect(Math.abs(d.orbit!)).toBeGreaterThan(Math.abs(j.orbit!));
    expect(Math.abs(d.orbit!)).toBeLessThan(0.5);
    // (Half way to the catch it is half way there, and asks for that much more as the stage will lag behind.)
    const half = leapShot(man("dive", 0, 20, 0.15), base);
    expect(base.back - half.back).toBeGreaterThan((base.back - d.back) * 0.5);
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
  it("adds its swing to a shot that already stands round him, on the picture's own left and right", () => {
    // (He runs back down the field: the shot there is has turned half round with him, and eases fast.)
    const back = { ...base, orbit: -Math.PI, round: 30 } as typeof base;
    const up = leapShot(man("dive", 3, 20, 0.6), base), down = leapShot(man("dive", 3, 20, 0.6), back);
    expect(Math.abs(down.orbit! + Math.PI)).toBeCloseTo(Math.abs(up.orbit!), 5);
    // (Seen from the other end his way across is the other way: so is the side it goes to.)
    expect(Math.sign(down.orbit! + Math.PI)).toBe(-Math.sign(up.orbit!));
  });
  it("shows the ball as long as the camera there is, on every ball, and never loses it or him while he is off his feet", () => {
    for (const [name, mode, kind, move] of BALLS)
      for (const seed of [1, 2, 3, 4]) {
        const [a, b] = [watch(mode, kind, seed, airShot, move), watch(mode, kind, seed, shot, move)];
        // (A ball that needs a dive turns the camera for its whole flight: it may come into the picture two frames later.)
        expect(b.first, name).toBeGreaterThanOrEqual(a.first - 0.04);
        expect(b.lost, name).toBeLessThanOrEqual(a.lost + 0.02);
        expect(b.out, name).toBe(0);
        // (Gently: never faster than a quarter turn a second.)
        expect(b.turn, name).toBeLessThan(76);
      }
  });
  it("at the catch he is taller in the picture and seen from round him: slice A's four", () => {
    for (const [name, mode, kind, move] of BALLS.slice(0, 4)) {
      const [a, b] = [watch(mode, kind, 1, airShot, move), watch(mode, kind, 1, shot, move)];
      expect(b.hitMan / a.hitMan, name).toBeGreaterThan(1.12);
      // (A dive to the side already crosses the picture: it needs next to no swing.)
      if (move !== "dive") expect(b.round, name).toBeGreaterThan(7);
    }
  });
  it("a ball that needs a dive is swung round from the throw, slowly, and only as far as his flight still needs", () => {
    const most: Record<string, number> = {};
    for (const [name, mode, kind, move] of BALLS.filter((b) => b[3] === "dive" && b[1] !== "corner"))
      for (const seed of [1, 2, 3, 4]) {
        const b = watch(mode, kind, seed, shot, move);
        most[name] = Math.max(most[name] ?? 0, b.round);
        expect(b.round, name).toBeLessThan(31);
        expect(b.turn, name).toBeLessThan(40);
      }
    // (Straight ahead he would be shoes and a back: there it comes well round. To the side he crosses the picture by himself.)
    expect(most["over, dive"]).toBeGreaterThan(15);
    expect(most["A dive to the side"]).toBeLessThan(10);
  });
});
