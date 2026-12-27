import { describe, expect, it } from "vitest";
import { CatchCam, CATCH_VIEWS, faces, frontShot, nextView, TURN, type CatchSees } from "./catch-cam";
import type { CamWant } from "./stage3d";

const sees = (o: Partial<CatchSees> = {}): CatchSees => ({ me: { x: 20, y: 30 }, heading: 0, mid: 26, ball: null, has: false, over: false, ...o });
const BALL = { x: 22, y: 12, z: 6, aim: { x: 21, y: 48 } };
const behind = (s: CatchSees): CamWant => ({ fx: s.me.x, fy: s.me.y, back: 8.6, height: 4.8, ahead: 7, speed: 7, flip: false, lift: 0, pan: 1, orbit: -s.heading, round: 2.2 });
const run = (cam: CatchCam, s: CatchSees, secs: number) => {
  let w = behind(s);
  for (let i = 0; i < Math.round(secs * 60); i++) w = cam.shot(s, behind(s), 1 / 60);
  return w;
};

describe("the receiver's three cameras", () => {
  it("go round one after another, and back to the first", () => {
    expect(CATCH_VIEWS.map(nextView)).toEqual(["qb", "ball", "behind"]);
  });
  it("behind: never from the front, and the game's own shot untouched", () => {
    const cam = new CatchCam("behind"), s = sees({ ball: BALL }), b = behind(s);
    expect(faces("behind", s)).toBe(false);
    expect(cam.shot(s, b, 1 / 60)).toBe(b);
    expect(cam.thumb(0.3, 0.9)).toEqual([0.3, 0.9]);
  });
  it("qb: from the front from the line-up on; ball: only once it is thrown; both behind him once he has it", () => {
    expect(faces("qb", sees())).toBe(true);
    expect(faces("ball", sees())).toBe(false);
    expect(faces("ball", sees({ ball: BALL }))).toBe(true);
    // (A ball that wasn't caught: it stays where it is until the next line-up.)
    expect(faces("ball", sees({ over: true }))).toBe(true);
    for (const v of CATCH_VIEWS) expect(faces(v, sees({ ball: BALL, has: true, over: true }))).toBe(false);
    for (const v of CATCH_VIEWS) expect(faces(v, sees({ ball: BALL, covers: true }))).toBe(false);
  });
  it("a line-up begins where it belongs, with no turn", () => {
    const cam = new CatchCam("qb"), s = sees();
    const w = cam.shot(s, behind(s), 1 / 60, true);
    expect(cam.round).toBe(1);
    expect(Math.abs((w.orbit ?? 0) - -s.heading)).toBeCloseTo(Math.PI, 6);
  });
  it("comes round in the time it says, eased at both ends, always the same way, by the inside of the field", () => {
    const cam = new CatchCam("ball");
    cam.shot(sees(), behind(sees()), 1 / 60, true);
    const s = sees({ ball: BALL }), at: number[] = [];
    for (let i = 0; i < 60; i++) at.push(cam.shot(s, behind(s), 1 / 60).orbit ?? 0);
    const steps = at.map((o, i) => o - (at[i - 1] ?? 0));
    // (He is left of the middle: round by the right, which is a growing angle here.)
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(at[at.length - 1]).toBeCloseTo(Math.PI, 6);
    const n = steps.filter((d) => d > 1e-9).length;
    expect(n / 60).toBeGreaterThanOrEqual(0.35);
    expect(n / 60).toBeLessThanOrEqual(0.5);
    expect(n / 60).toBeCloseTo(TURN.secs, 1);
    // (Running back down the field, the inside is the other way round.)
    const back = new CatchCam("ball"), b = sees({ heading: Math.PI });
    back.shot(b, behind(b), 1 / 60, true);
    const w = back.shot({ ...b, ball: BALL }, behind(b), 0.2);
    expect(Math.sin(w.orbit!) * (b.me.x > b.mid ? -1 : 1)).toBeGreaterThan(0);
    // Slow at both ends, fastest in the middle.
    expect(steps[0]!).toBeLessThan(steps[13]! / 3);
    expect(steps[n - 1]!).toBeLessThan(steps[13]! / 3);
    const other = new CatchCam("ball"), r = sees({ ball: BALL, me: { x: 40, y: 30 } });
    other.shot(sees({ me: r.me }), behind(r), 1 / 60, true);
    expect(run(other, r, 1).orbit).toBeCloseTo(-Math.PI, 6);
  });
  it("keeps the spot where the ball comes down in front of the camera, however far off it is", () => {
    for (const far of [2, 10, 25, 40]) {
      const s = sees({ ball: { ...BALL, aim: { x: 23, y: 30 + far } } }), f = frontShot(s);
      // (The camera stands past the followed point, up the field.)
      expect(f.fy + f.back).toBeGreaterThan(30 + far + 5);
    }
  });
});

describe("the thumb under a picture that turns", () => {
  const thrown = () => {
    const cam = new CatchCam("ball");
    cam.shot(sees(), behind(sees()), 1 / 60, true);
    return cam;
  };
  it("goes on meaning the same way on the field while it is held, through the whole turn and after", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    expect(cam.thumb(0.2, 0.9)).toEqual([0.2, 0.9]);
    for (let i = 0; i < 90; i++) {
      cam.shot(s, behind(s), 1 / 60);
      expect(cam.thumb(0.2, 0.9)).toEqual([0.2, 0.9]);
    }
  });
  it("a thumb that is never quite still stays within a hair of the same way on the field", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    cam.thumb(0.2, 0.9);
    for (let i = 0; i < 90; i++) {
      cam.shot(s, behind(s), 1 / 60);
      const [x, y] = cam.thumb(0.2 + (i % 3) * 0.02, 0.9);
      expect(Math.abs(Math.atan2(x, y) - Math.atan2(0.2, 0.9))).toBeLessThan(0.05);
    }
  });
  it("the picture has come round and the thumb is put down on its first move a quarter turn away: that is a clear change (it was missed before)", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    cam.thumb(0, 1);
    run(cam, s, 0.6);
    expect(cam.thumb(-1, -0.2)).toEqual([1, 0.2]);
  });
  it("means what the picture shows once he lets go", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    cam.thumb(0, 1);
    run(cam, s, 0.2);
    cam.thumb(0, 0);
    run(cam, s, 0.05);
    // Toward the bottom of the picture is up the field now: that is where he runs in it.
    expect(cam.thumb(0, -1)).toEqual([-0, 1]);
    expect(cam.thumb(1, 0)).toEqual([-1, -0]);
  });
  it("means what the picture shows once he clearly changes it, and not before", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    cam.thumb(0, 1);
    run(cam, s, 0.6);
    // Forty degrees round to the picture's right: where it was still means up the field, and he bears to the PICTURE's right, which from in front of
    // him is the field's left.
    const [x, y] = cam.thumb(Math.sin(0.7), Math.cos(0.7));
    expect(x).toBeCloseTo(-Math.sin(0.7), 9);
    expect(y).toBeCloseTo(Math.cos(0.7), 9);
    // A quarter turn and more: the new one.
    expect(cam.thumb(1, -0.2)).toEqual([-1, 0.2]);
    expect(cam.thumb(0, 1)).toEqual([-0, -1]);
  });
  it("does not turn over when the camera goes back behind him after the catch", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    run(cam, s, 1);
    // He pushes toward the bottom of the picture (up the field), and catches it.
    expect(cam.thumb(0, -1)).toEqual([-0, 1]);
    const his = sees({ has: true, over: true });
    for (let i = 0; i < 60; i++) {
      cam.shot(his, behind(his), 1 / 60);
      expect(cam.thumb(0, -1)).toEqual([-0, 1]);
    }
    expect(cam.round).toBe(0);
    cam.thumb(0, 0);
    cam.shot(his, behind(his), 1 / 60);
    expect(cam.thumb(0, 1)).toEqual([0, 1]);
  });
  it("a thumb that goes down in the middle of a turn means the picture that is coming", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    run(cam, s, 0.1);
    expect(cam.thumb(0, -1)).toEqual([-0, 1]);
  });
});
