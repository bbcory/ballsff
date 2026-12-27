/**
 * Football, arcade: the receiver's three cameras (gameday/catch-cam.ts), counted. For every kind of ball, in the open field and along a sideline: of the
 * pictures while the ball is in the air, in how many the BALL and the SPOT where it is to be met are out of the picture, hidden behind his own body, or
 * under a button. The camera is the real one (air-shot.ts, catch-cam.ts) and moves as the stage moves it (stage3d.ts aim and frame).
 *   bun scripts/air/cams.ts [width height]        (844 by 390 when not given; a few seconds)
 */
import { AirCam } from "../../src/components/rebuild/gameday/air-shot";
import { CatchCam, CATCH_VIEWS, seesOf, type CatchView } from "../../src/components/rebuild/gameday/catch-cam";
import { makeRng } from "../../src/lib/games/rng";
import { AirPractice, THROWS, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { FIELD_W } from "../../src/lib/rebuild/play/design";
import { L, play } from "./feel";
const [W, H] = [Number(process.argv[2]) || 844, Number(process.argv[3]) || 390], rad = Math.PI / 180, aspect = W / H, hf = aspect < 1 ? 54 : 82;
const vf = Math.max(30, Math.min(96, (2 * Math.atan(Math.tan((hf * rad) / 2) / aspect)) / rad)), T = Math.tan((vf * rad) / 2);
const ease = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, k);
/** The Lot's ground (components/park/football/game.tsx). */
const ROOM = { left: 0, right: FIELD_W, far: 46 };
type P = { x: number; y: number; deep: number; in: boolean; button: boolean };
export function watch(view: CatchView, kind: Throw, seed: number, /** He runs toward this sideline before the ball comes (0: straight up the field). */ drift: -1 | 0 | 1) {
  const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: 25, rng: makeRng(seed) }, "covered", kind, seed % 2 ? 1 : -1, 0.5, ROOM);
  s.feel = "B";
  const eye = new AirCam(), cam = new CatchCam(view), c = { fx: 0, fy: 0, back: 0, height: 0, ahead: 0, look: 0, orbit: 0 };
  const n = { all: 0, ballOut: 0, ballHid: 0, ballBtn: 0, spotOut: 0, spotHid: 0, spotBtn: 0, manOut: 0, edge: 9 };
  s.snap();
  let up = false, first = true;
  for (let i = 0; i < 700 && !s.end; i++) {
    const b = s.free.ball, m = s.me;
    if (!b) s.run(drift * 0.75, 0.66);
    else {
      const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.35 - m.y, d = Math.hypot(dx, dy), k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
      if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k);
      if (left <= 0.35 && !up) (up = true), s.press(kind === "low" || kind === "over" || kind === "wide" ? "dive" : "jump");
    }
    s.step();
    const dt = 1 / 60, w = cam.shot(seesOf(s), eye.shot(s, dt, first, true), dt, first), q = first ? 9 : dt;
    first = false;
    const r = w.rate;
    [c.fx, c.fy, c.back, c.height, c.ahead, c.look, c.orbit] = [ease(c.fx, w.fx, q * (r ?? w.speed)), ease(c.fy, w.fy, q * (r ?? w.speed)), ease(c.back, w.back, q * (r ?? 2.6)), ease(c.height, w.height, q * (r ?? 2.6)), ease(c.ahead, w.ahead, q * (r ?? 2.6)), ease(c.look, w.lookUp ?? 0, q * (r ?? 3)), ease(c.orbit, w.orbit ?? 0, q * (typeof w.round === "number" ? w.round : (r ?? 2.2)))];
    if (!s.flying || !s.free.ball) continue;
    // The stage's camera: so far behind the point along the way it looks, so high; it looks at a point so far past it.
    const [sn, cs] = [Math.sin(c.orbit), Math.cos(c.orbit)], E = [c.fx + sn * c.back, c.fy - cs * c.back, c.height] as const, to = [c.fx - sn * c.ahead, c.fy + cs * c.ahead, c.look] as const;
    const f = [to[0] - E[0], to[1] - E[1], to[2] - E[2]], fl = Math.hypot(...f), F = f.map((v) => v / fl) as [number, number, number];
    const rl = Math.hypot(F[0], F[1]) || 1, R = [F[1] / rl, -F[0] / rl, 0] as const, U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]] as const;
    const put = (x: number, y: number, z: number): P => {
      const d = [x - E[0], y - E[1], z - E[2]] as const, deep = d[0] * F[0] + d[1] * F[1] + d[2] * F[2], px = W / 2 + ((d[0] * R[0] + d[1] * R[1]) / deep / (T * aspect)) * (W / 2), py = H / 2 - ((d[0] * U[0] + d[1] * U[1] + d[2] * U[2]) / deep / T) * (H / 2);
      return { x: px, y: py, deep, in: deep > 0.5 && px > 8 && px < W - 8 && py > 8 && py < H - 8, button: (px > W - 250 && py > H - 150) || (px < 150 && py > H - 150) };
    };
    const bl = s.free.ball, ball = put(bl.x, bl.y, bl.z), spot = put(bl.aim.x, bl.aim.y, 0.03), feet = put(s.me.x, s.me.y, s.me.up), head = put(s.me.x, s.me.y, s.me.up + s.me.tall);
    // (His body in the picture: from his feet to his head, about four tenths as wide.)
    const wide = Math.abs(feet.y - head.y) * 0.2, hid = (p: P) => p.in && feet.deep > 0.5 && p.deep > feet.deep + 0.3 && Math.abs(p.x - feet.x) < wide && p.y > head.y && p.y < feet.y;
    if (process.env["TRACE"] && n.all % 8 === 0) console.log(`  t-${(bl.aim.t - s.free.t).toFixed(2)} spot ${spot.x.toFixed(0)},${spot.y.toFixed(0)} deep ${spot.deep.toFixed(1)} | ball ${ball.x.toFixed(0)},${ball.y.toFixed(0)} | he ${feet.x.toFixed(0)},${feet.y.toFixed(0)} tall ${(feet.y - head.y).toFixed(0)} | back ${c.back.toFixed(1)}/${w.back.toFixed(1)} h ${c.height.toFixed(1)} look ${c.look.toFixed(1)}/${(w.lookUp ?? 0).toFixed(1)}`);
    n.all++;
    if (!ball.in) n.ballOut++;
    else if (hid(ball)) n.ballHid++;
    else if (ball.button) n.ballBtn++;
    if (!spot.in) n.spotOut++;
    else if (hid(spot)) n.spotHid++;
    else if (spot.button) n.spotBtn++;
    if (!feet.in || !head.in) n.manOut++;
  }
  return { ...n, end: s.end?.kind ?? "none" };
}
if (process.env["TRACE"]) { const [v, k, d] = process.env["TRACE"]!.split(","); console.log(watch(v as CatchView, k as Throw, 1, Number(d) as 0)); } else if (import.meta.main) {
  const pc = (a: number, b: number) => `${Math.round((100 * a) / Math.max(1, b))}`.padStart(3);
  console.log(`${W} by ${H}. Of the pictures with the ball in the air, percent: BALL out of the picture / behind his body / under a button, then the SPOT the same, then he himself not whole in the picture. Eight balls each.`);
  for (const [where, drifts] of [["open field", [0]], ["along a sideline", [-1, 1]]] as const)
    for (const kind of Object.keys(THROWS) as Throw[]) {
      const row = CATCH_VIEWS.map((view) => {
        const t = { all: 0, ballOut: 0, ballHid: 0, ballBtn: 0, spotOut: 0, spotHid: 0, spotBtn: 0, manOut: 0 };
        for (const d of drifts) for (let seed = 1; seed <= 8 / drifts.length; seed++) { const r = watch(view, kind, seed, d as -1 | 0 | 1); for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += r[k]; }
        return `${view.padEnd(6)} ball ${pc(t.ballOut, t.all)}/${pc(t.ballHid, t.all)}/${pc(t.ballBtn, t.all)}  spot ${pc(t.spotOut, t.all)}/${pc(t.spotHid, t.all)}/${pc(t.spotBtn, t.all)}  he ${pc(t.manOut, t.all)}`;
      });
      console.log(`${where.padEnd(17)} ${THROWS[kind].name.padEnd(18)} ${row.join("   |   ")}`);
    }
}
