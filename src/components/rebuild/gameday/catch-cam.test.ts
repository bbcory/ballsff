import { describe, expect, it } from "vitest";
import { CatchCam, CATCH_VIEWS, END, faces, frontShot, nextView, TURN, type CatchSees } from "./catch-cam";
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
    // (Up to 30 yards ahead of him: farther than that no ball of the catch game comes down, and the camera would lose him.)
    for (const far of [2, 10, 25]) {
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
    // Twenty degrees round to the picture's right: where it was still means up the field, and he bears to the PICTURE's right, which from in front of
    // him is the field's left.
    const [x, y] = cam.thumb(Math.sin(0.35), Math.cos(0.35));
    expect(x).toBeCloseTo(-Math.sin(0.35), 9);
    expect(y).toBeCloseTo(Math.cos(0.35), 9);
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
  // Found by Checking, Dec 26, 2026: right after the catch, as the picture swings back behind him, a small roll of the thumb to the left sent him right,
  // because the thumb still meant what it had meant from in front of him. That is the very moment of the dodge.
  it("after the catch, at every step of the turn back: a roll of 20 degrees to the picture's left takes him to the left of his way, as the picture shows it", () => {
    const deg = Math.PI / 180;
    for (const x of [12, 40]) for (const roll of [-20, 20]) for (let n = 0; n <= 36; n++) {
      const cam = new CatchCam("ball"), s = sees({ me: { x, y: 30 }, ball: BALL }), his = sees({ me: { x, y: 30 }, has: true, over: true });
      cam.shot(sees({ me: { x, y: 30 } }), behind(s), 1 / 60, true);
      run(cam, s, 1);
      // He pushes toward the bottom of the picture (up the field), catches it, and holds it while the picture comes round.
      cam.thumb(0, -1);
      for (let i = 0; i < n; i++) cam.shot(his, behind(his), 1 / 60), expect(cam.thumb(0, -1)).toEqual([-0, 1]);
      // The thumb's tip goes to the picture's left (roll > 0) or right: it points down, so that is clockwise for left.
      const [fx, fy] = cam.thumb(Math.cos((-90 - roll) * deg), Math.sin((-90 - roll) * deg));
      // Where he was heading and where he heads now, as the picture shows them: across the picture, to its right is +.
      const was = Math.cos(Math.PI / 2 + cam.turned), now = Math.cos(Math.atan2(fy, fx) + cam.turned), toLeft = (was - now) * Math.sign(roll);
      expect(toLeft, `step ${n}, ${roll}`).toBeGreaterThanOrEqual(-1e-9);
      // (Seen from the side there is no left of his way: there a roll does next to nothing. Everywhere else it is plain.)
      if (cam.round > 0.7 || cam.round < 0.3) expect(toLeft, `step ${n}, ${roll}`).toBeGreaterThan(0.1);
      if (cam.round === 0) expect(Math.atan2(fy, fx) / deg).toBeCloseTo(90 + roll, 6);
    }
  });
  it("thumb down through the catch, the picture behind him again: 30 to 85 degrees to a side takes him to that side by as much, and past a quarter turn too", () => {
    const deg = Math.PI / 180;
    for (const d of [-100, -85, -60, -30, 30, 60, 85, 100]) {
      const cam = thrown(), s = sees({ ball: BALL }), his = sees({ has: true, over: true });
      run(cam, s, 1);
      cam.thumb(0, -1);
      run(cam, his, 0.7);
      expect(cam.round).toBe(0);
      const [fx, fy] = cam.thumb(Math.cos((-90 - d) * deg), Math.sin((-90 - d) * deg));
      // (To the picture's left of straight up the field is more than 90 degrees. Past a quarter turn the thumb means the picture: it points left and up or down.)
      if (Math.abs(d) <= 90) expect(Math.atan2(fy, fx) / deg).toBeCloseTo(90 + d, 6);
      else expect(Math.sign(fx)).toBe(-Math.sign(d));
    }
  });
  // Found by Checking, Dec 26, 2026: whoever knows the swing turns his thumb round early, as the new picture wants it. Done in the first quarter second
  // of the turn that took the picture that was going away, and he ran 60 degrees off until he let go.
  it("the thumb turned round as the picture begins to turn, 0.05 to 0.6 s after it, straight and 25 degrees to each side: he goes where the new picture shows it", () => {
    const deg = Math.PI / 180;
    for (let wait = 3; wait <= 36; wait += 3) for (const aim of [-25, 0, 25]) for (const by of [1, -1]) {
      const cam = thrown(), s = sees({ ball: BALL });
      cam.thumb(0, 1);
      for (let i = 0; i < wait; i++) cam.shot(s, behind(s), 1 / 60), cam.thumb(0, 1);
      // Round to the other side in a tenth of a second, by the picture's right or by its left.
      const to = -90 + aim;
      let out: [number, number] = [0, 0];
      for (let i = 1; i <= 6; i++) {
        cam.shot(s, behind(s), 1 / 60);
        const a = (90 + ((by > 0 ? to - 90 : to + 270) * i) / 6) * deg;
        out = cam.thumb(Math.cos(a), Math.sin(a));
      }
      // From in front of him: the bottom of the picture is up the field, its left is the field's right.
      for (let i = 0; i < 60; i++) {
        expect(out[0], `wait ${wait}, aim ${aim}`).toBeCloseTo(-Math.cos(to * deg), 9);
        expect(out[1], `wait ${wait}, aim ${aim}`).toBeCloseTo(-Math.sin(to * deg), 9);
        cam.shot(s, behind(s), 1 / 60);
        out = cam.thumb(Math.cos(to * deg), Math.sin(to * deg));
      }
    }
  });
  it("comes back at the catch; told to, before it, and then stays behind him when the ball was not caught", () => {
    const fly = (left: number) => sees({ ball: { ...BALL, left } });
    // (As it is used: the ball is seen coming from the front to the last.)
    expect(END).toEqual({ early: 0, qbEarly: 0 });
    const last = thrown();
    run(last, fly(0.05), 1);
    expect(last.round).toBe(1);
    const was = { ...END };
    try {
      Object.assign(END, { early: 0.3, qbEarly: 0.3 });
      for (const view of ["ball", "qb"] as const) {
        const cam = new CatchCam(view);
        cam.shot(sees(), behind(sees()), 1 / 60, true);
        run(cam, fly(1), 1);
        expect(cam.round).toBe(1);
        run(cam, fly(0.3), 0.3);
        expect(cam.round).toBeLessThan(0.2);
        run(cam, sees({ over: true }), 0.5);
        expect(cam.round).toBe(0);
        // The next ball is in the air: round to the front again.
        run(cam, fly(1), 0.5);
        expect(cam.round).toBe(1);
      }
    } finally {
      Object.assign(END, was);
    }
  });
  // Found by Checking, Dec 26, 2026: he ran ahead with the thumb up, the picture came round at the throw, and the ball came short. Back toward the
  // passer is up in that picture, less than a quarter turn from where the thumb was, so it counted as a roll of "ahead": wanted 120 degrees round, he went 60.
  it("switched off for now (TURN.open): held up in the picture from the front, the top half of the stick is a roll of ahead; he lets go once to go back", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    cam.thumb(0, 1);
    run(cam, s, 1);
    expect(TURN.open).toBe(TURN.change);
    expect(cam.thumb(Math.cos(1), Math.sin(1))[1]).toBeGreaterThan(0);
    cam.thumb(0, 0);
    expect(cam.thumb(0, 1)).toEqual([-0, -1]);
  });
  it("switched on at 25 degrees: going for a ball in the picture from the front, thumb held from before: moved 100, 120 or 150 degrees from ahead as the picture shows it, he goes there", () => {
    const was = TURN.open;
    TURN.open = (25 * Math.PI) / 180;
    try {
      const deg = Math.PI / 180;
      for (const d of [-150, -120, -100, 100, 120, 150]) {
        const cam = thrown(), s = sees({ ball: BALL });
        cam.thumb(0, 1);
        run(cam, s, 1);
        // (Ahead is the bottom of the picture now.)
        const a = (-90 + d) * deg, [x, y] = cam.thumb(Math.cos(a), Math.sin(a));
        expect(x).toBeCloseTo(-Math.cos(a), 9);
        expect(y).toBeCloseTo(-Math.sin(a), 9);
      }
      // A thumb that is where it was says nothing new: he goes on ahead. For straight back he has to let go and push again, or come round by a side.
      const cam = thrown(), s = sees({ ball: BALL });
      cam.thumb(0, 1);
      run(cam, s, 1);
      expect(cam.thumb(0, 1)).toEqual([0, 1]);
      expect(cam.thumb(Math.cos(60 * deg), Math.sin(60 * deg))[1]).toBeLessThan(0);
      expect(cam.thumb(0, 1)).toEqual([-0, -1]);
  
    } finally {
      TURN.open = was;
    }
  });
  it("a thumb that goes down in the middle of a turn means the picture that is coming", () => {
    const cam = thrown(), s = sees({ ball: BALL });
    run(cam, s, 0.1);
    expect(cam.thumb(0, -1)).toEqual([-0, 1]);
  });
});
