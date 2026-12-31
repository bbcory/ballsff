import { describe, expect, it } from "vitest";
import { cameraOf, cutAt, KICK_CAMS, kickCam, SCRIPTS, type CamKind, type Spot, BLOCK_CUT, blockedCam } from "./kick-cam";
import { arms, NET, UNDER } from "./kick-set";
import { kickUnit } from "./kick-unit";

/** A kick of each kind as the career's screen flies it (kick-watch.tsx): from, to, how high, how long. */
const KICKS: Record<CamKind, { yl: number; from: number; x: number; y: number; peak: number; hang: number; carry: number }[]> = {
  fg: [{ yl: 72, from: -7, x: 20.8, y: 44, peak: 7.5, hang: 1.8, carry: 3 }, { yl: 55, from: -7, x: 14.6, y: 61, peak: 7.5, hang: 1.8, carry: 3 }, { yl: 50, from: -7, x: 22, y: 51, peak: 6, hang: 1.8, carry: 0 }],
  xp: [{ yl: 85, from: -7, x: 20.5, y: 31, peak: 6, hang: 1.3, carry: 3 }],
  punt: [{ yl: 30, from: -13, x: 24, y: 45, peak: 17, hang: 2.4, carry: 0 }, { yl: 65, from: -13, x: 24, y: 34, peak: 17, hang: 2.4, carry: 0 }],
  kickoff: [{ yl: 35, from: 0, x: 22, y: 63, peak: 20, hang: 2.3, carry: 0 }],
  onside: [{ yl: 35, from: 0, x: 26, y: 12, peak: 2.2, hang: 1.1, carry: 0 }],
};
const SCREENS = [{ w: 390, h: 844 }, { w: 844, h: 390 }];

/** Every moment of every kick under every script, with where the camera is. */
function* moments() {
  for (const kind of Object.keys(KICKS) as CamKind[])
    for (const k of KICKS[kind])
      for (let seed = 0; seed < SCRIPTS[kind].length; seed++)
        for (let t = -0.5; t <= k.hang + 0.001; t += 0.05) {
          const u = Math.max(0, Math.min(1, t / k.hang));
          const ball: Spot = { x: 20 + (k.x - 20) * u, y: k.from + (k.y - k.from) * u, z: 4 * k.peak * u * (1 - u) + k.carry * u };
          const man = kind === "punt" || kind === "kickoff" ? { x: k.x, y: k.y } : undefined;
          const shot = { kind, from: k.from, hang: k.hang, posts: 110 - k.yl, seed };
          const c = kickCam(shot, t, ball, man);
          yield { kind, k, seed, t, ball, shot, ...c, ...cameraOf(c.want) };
        }
}

const sub = (a: Spot, b: Spot) => [a.x - b.x, a.y - b.y, a.z - b.z] as const;
const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const unit = (a: readonly number[]) => a.map((v) => v / Math.hypot(...a));

describe("the kick cameras", () => {
  it("are on", () => expect(KICK_CAMS.on).toBe(true));
  it("keep the ball in the picture, upright and sideways", () => {
    const lost: string[] = [];
    for (const m of moments())
      for (const s of SCREENS) {
        // (Once it is there or not, the picture is of the two men who did it.)
        if (m.name === "after") continue;
        // (The stage's own lens: stage3d.ts.)
        const aspect = s.w / s.h, hf = aspect < 1 ? 54 : 82;
        const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * Math.PI) / 360) / aspect) * 180) / Math.PI));
        const f = unit(sub(m.look, m.at)), r = unit([f[1]!, -f[0]!, 0]);
        const up = [r[1]! * f[2]! - r[2]! * f[1]!, r[2]! * f[0]! - r[0]! * f[2]!, r[0]! * f[1]! - r[1]! * f[0]!];
        const d = sub(m.ball, m.at), depth = dot(d, f), v = Math.tan((vf * Math.PI) / 360);
        if (!(depth > 0 && Math.abs(dot(d, r) / depth) <= v * aspect && Math.abs(dot(d, up) / depth) <= v))
          lost.push(`${m.kind} ${m.seed} ${m.name} t=${m.t.toFixed(2)} ${s.w}`);
      }
    expect(lost).toEqual([]);
  });
  it("put the ball under the hand control's ring before the kick, both ways held", () => {
    for (const kind of ["fg", "xp", "punt", "kickoff", "onside"] as const) {
      const k = KICKS[kind][0]!, shot = { kind, from: k.from, hang: k.hang, posts: 110 - k.yl, seed: 0 };
      for (const s of SCREENS) {
        const { want } = kickCam(shot, -1, { x: 20, y: k.from, z: 0 }, undefined, s);
        const { at, look } = cameraOf(want), aspect = s.w / s.h, hf = aspect < 1 ? 54 : 82;
        const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * Math.PI) / 360) / aspect) * 180) / Math.PI));
        const below = Math.atan2(at.z, k.from - at.y) - Math.atan2(at.z - look.z, look.y - at.y);
        // (Down the screen, 0 top to 1 bottom; the lift moves the whole picture up.)
        const down = 0.5 + Math.tan(below) / Math.tan((vf * Math.PI) / 360) / 2 - want.lift / s.h;
        expect(down, `${kind} ${s.w}`).toBeGreaterThan(0.56);
        expect(down, `${kind} ${s.w}`).toBeLessThan(0.74);
      }
    }
  });
  it("look over a man who stands between the lens and the tackle", () => {
    const shot = { kind: "kickoff" as const, from: 0, hang: 2.3, posts: 75, seed: 0 }, him = { x: 22, y: 35, z: 1.1 };
    const { at } = cameraOf(kickCam(shot, 2.3 + 3, him, him).want), near = 2.5, far = Math.abs(at.y - him.y);
    // (The line from the lens to him, where the other stands: over his helmet.)
    expect(1 + (at.z - 1) * (near / far)).toBeGreaterThan(2.95);
    // (And while he waits under it, low behind him as before.)
    expect(cameraOf(kickCam(shot, 2.3, him, him).want).at.z).toBeCloseTo(4.6, 3);
  });
  it("have nobody and nothing in front of the lens", () => {
    const close: string[] = [];
    for (const m of moments()) {
      const { sim } = kickUnit(m.kind === "punt" ? "punt" : m.kind === "kickoff" || m.kind === "onside" ? "ko" : "fg", m.k.yl, undefined, m.kind === "onside");
      const stand: { x: number; y: number }[] = sim.ents.map((e) => ({ x: e.x, y: e.y }));
      if (m.kind === "fg" || m.kind === "xp") for (const s of [-1, 1]) stand.push({ x: 20 + s * UNDER.x, y: m.shot.posts + UNDER.y });
      if (m.at.z < 2) close.push(`${m.kind} ${m.name}: on the grass`);
      if (m.at.z >= 6) continue;
      for (const p of stand) if (Math.hypot(p.x - m.at.x, p.y - m.at.y) < 3) close.push(`${m.kind} ${m.seed} ${m.name} t=${m.t.toFixed(2)} (${p.x}, ${p.y})`);
    }
    expect(close).toEqual([]);
  });
  it("stay in front of the net when behind the posts", () => {
    for (const m of moments()) if (m.name === "posts") expect(m.at.y).toBeLessThan(m.shot.posts + NET.y);
  });
  it("cut three or four ways, forward only", () => {
    for (const kind of ["fg", "punt", "kickoff"] as const) expect(SCRIPTS[kind].length).toBeGreaterThanOrEqual(3);
    expect(SCRIPTS.xp).toEqual([[[0, "behind"]]]);
    for (const m of moments()) expect(cutAt(m.shot, m.t + 0.05).cut).toBeGreaterThanOrEqual(m.cut);
  });
  it("the officials put both arms up, or swing them", () => {
    expect(arms("good", 1)).toEqual([Math.PI, Math.PI]);
    expect(arms("no", 0.5)[0]).toBeLessThan(Math.PI * 0.6);
    expect(arms("", 3)[0]).toBeLessThan(0.2);
  });
});

it("blocked: the picture of any kick until the hand is on it, then low and behind the line, on the ball all the way", () => {
  const shot = { kind: "fg" as const, from: -7, hang: 1.9, posts: 38, seed: 1 }, ball = { x: 20, y: 1.2, z: 2.9 };
  expect(blockedCam(shot, 0.1, ball).cut).toBe(kickCam(shot, -0.01, ball).cut);
  for (const y of [1.2, 0, -3, -7, -9]) {
    const c = blockedCam(shot, BLOCK_CUT + 0.1, { ...ball, y }), { at, look } = cameraOf(c.want);
    // (The linemen stand from 14 to 26 across, a yard or two either side of the line.)
    expect(at.y).toBeLessThan(-3);
    expect(at.z).toBeLessThan(3);
    expect(Math.hypot(look.x - 20, look.y - y)).toBeLessThan(0.1);
  }
});
