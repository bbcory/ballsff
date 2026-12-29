import { describe, expect, it } from "vitest";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { duelShot } from "./duel-hud";

/** The least of a play the receiver's camera reads: he is 20 yards up the field and the passer is behind the line. */
function play() {
  const me = { id: "me", x: 20, y: 20 }, foe = { id: "foe", x: 21, y: 21 };
  return { oo: { me: me.id, foe: foe.id, guard: false, hips: 0, stance: { up: false, side: 0 } }, byId: new Map([[me.id, me], [foe.id, foe]]), phase: "pre", ball: { x: 26, y: -5, z: 1, air: null as null | { t: number } }, o: { los: 30 } };
}
type Play = ReturnType<typeof play>;
const shot = (s: Play, wide: boolean) => duelShot(s as unknown as PlaySim, wide);
/** Lined up, snapped, and the ball half a second in the air. */
function thrown(atSnap: boolean): Play {
  const s = play();
  shot(s, atSnap);
  s.phase = "live";
  shot(s, atSnap);
  s.phase = "air";
  s.ball.air = { t: 0.5 };
  return s;
}
/** Behind him and not looking off him, as before the ball left. */
const stays = (s: Play, wide: boolean) => {
  const got = shot(s, wide);
  expect([got.fx, got.fy]).toEqual([20, 20]);
  expect(got.back).toBeLessThan(10);
};

describe("receiver's camera, ball in the air", () => {
  it("stays behind him on a phone held upright", () => stays(thrown(false), false));

  it("goes back for the ball on a phone held sideways, and keeps its heading", () => {
    const got = shot(thrown(true), true);
    expect(got.fy).toBeLessThan(20);
    expect(got.fx).toBeGreaterThan(20);
    expect(got.back).toBeGreaterThan(10);
  });

  it("keeps today's camera from start to end for a throw from so far that he would be a dot", () => {
    const s = thrown(true);
    s.ball.y = -30;
    stays(s, true);
    s.ball.y = 10;
    stays(s, true);
  });

  it("turning the phone while the ball flies changes nothing before the next snap", () => {
    stays(thrown(false), true);
    expect(shot(thrown(true), false).back).toBeGreaterThan(10);
  });
});
