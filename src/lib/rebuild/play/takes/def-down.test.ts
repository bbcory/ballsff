import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newSave } from "@/lib/rebuild/season";
import { backGame } from "../../../../../scripts/gameday/takeover-down";
import { EDGE } from "./def";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Staged downs: real ones of a career game, the same with the takeover on and off, and a thumb that presses the one thing it is for. */
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
type Down = { sim: any; me: any; k: number };
const beats = new Map<string, { s: any; list: any[] }>();
function game(pos: string, id: string) {
  const key = pos + id;
  if (!beats.has(key)) {
    const s = backGame(save, id, 4, 0, pos) as any, list: any[] = [];
    for (let b = s.next(), n = 0; b && n < 45; b = s.next(), n++) {
      list.push({ q: b.q, play: b.down.sim.o.play, look: b.down.sim.o.look });
      for (let i = 0; i < 2400 && !b.down.sim.result; i++) (b.down.sim.phase === "pre" && b.down.sim.snap(), b.down.step());
      s.done(b.down.report());
    }
    beats.set(key, { s, list });
  }
  return beats.get(key)!;
}
/** `thumb` on every step; `end` counts what came of the down. */
function staged(pos: string, id: string, kind: "run" | "pass", on: boolean, times: number, thumb: (d: Down) => void, end: (d: Down) => number, before: (sim: any, me: any) => void = () => {}) {
  const { s, list } = game(pos, id);
  let sum = 0;
  for (const b of list.filter((x) => x.play.kind === kind)) for (let i = 0; i < times; i++) {
    s.hotLeft = on ? 3 : 0;
    const d = s.make(b.q, s.them, s.mine.inn, b.play, b.look, i * 97 + 5), sim = d.sim;
    s.hotLeft = 0;
    for (let k = 0; k < 1800 && !sim.result; k++) {
      if (sim.phase === "pre") (before(sim, d.me), sim.snap());
      thumb({ sim, me: d.me, k });
      d.step();
    }
    sum += end({ sim, me: d.me, k: 0 });
  }
  return sum;
}
const to = (sim: any, me: any, x: number, y: number) => { const m = Math.hypot(x - me.x, y - me.y) || 1; sim.moveDef((x - me.x) / m, (y - me.y) / m); };
/** Before the snap he drags himself off the line. */
const back = (sim: any, me: any) => { for (let i = 0; i < 60 && me.y < 5; i++) (sim.moveDef(0, 1), sim.step()); sim.moveDef(0, 0); };
const far = (a: any, b: any) => Math.hypot(a.x - b.x, a.y - b.y);
const loose = ({ sim, me }: Down) => (sim.result.by === me.id && (sim.result.kind === "fum" || /^Fumbled/.test(sim.result.note)) ? 1 : 0);
/** After the man with the ball, and `press` when he is that near. */
const after = (near: number, press: (sim: any) => void) => ({ sim, me }: Down) => {
  const c = sim.phase === "run" ? sim.carrier() : null;
  if (!c) return;
  // (In his way once, two yards off.)
  if (!sim.put && c.y > 1) (sim.put = true), (me.x = c.x), (me.y = c.y + 3), (me.blk = undefined), (me.stun = 0);
  to(sim, me, c.x + c.vx * 0.25, c.y + c.vy * 0.25);
  if (far(c, me) < near) press(sim);
};
const both = (f: (on: boolean) => number) => [f(false), f(true)] as const;

describe("staged: with the one press it is for, each of them does it", () => {
  it("Takeaway: a wrap that rips the ball out", () => {
    const [off, on] = both((x) => staged("CB", "hot.ball", "run", x, 12, after(1.5, (s) => s.wrap()), loose));
    expect(on).toBeGreaterThan(off);
  });
  it("Lights Out: a hit in time", () => {
    const [off, on] = both((x) => [2.4, 3, 3.6].reduce((n, near) => n + staged("S", "pure.box", "run", x, 16, after(near, (s) => s.lunge()), loose), 0));
    expect(on).toBeGreaterThan(off);
  });
  it("Sent Every Down: a dive into the passer", () => {
    const [off, on] = both((x) => staged("LB", "pure.blitz", "pass", x, 14, ({ sim, me }) => { if (sim.phase !== "live") return; to(sim, me, sim.qb.x, sim.qb.y); if (far(sim.qb, me) < 1.9) sim.lunge(); }, ({ sim, me }) => (sim.events.includes("fumble") || (sim.result.kind === "fum" && sim.result.by === me.id) ? 1 : 0)));
    expect(on).toBeGreaterThan(off);
  });
  it("Everywhere at Once: he gets to more of them", () => {
    const [off, on] = both((x) => staged("S", "pure.center", "pass", x, 6, ({ sim, me }) => { const a = sim.ball.air; if (!a) return; to(sim, me, a.x1, a.y1); if (a.dur - a.t < 0.15) sim.playBall(0); }, ({ sim, me }) => (sim.result.by === me.id && /inc|int/.test(sim.result.kind) ? 1 : 0)));
    expect(on).toBeGreaterThan(off);
  });
  it("Robber at linebacker: standing still, he is off sooner when the ball leaves", () => {
    const wait = (x: boolean) => { let sum = 0, n = 0; staged("LB", "hot.cover", "pass", x, 3, ({ sim, me }) => { sim.moveDef(0, 0); if (sim.phase === "live" && me.pose !== "rush" && !me.man) (me.vx = 0), (me.vy = 0); if (sim.ball.air && sim.ball.air.t <= 0.02 && me.pose !== "rush" && !me.man) (sum += me.react), n++; }, () => 0); return [sum / Math.max(1, n), n] as const; };
    const [off, on] = [wait(false), wait(true)];
    expect(Math.min(off[1], on[1])).toBeGreaterThan(3);
    expect(on[0]).toBeLessThan(off[0] * 0.6);
  });
  it("Freight Train on the edge: his man goes farther back", () => {
    const back = (x: boolean) => { let sum = 0; staged("EDGE", "main.pow", "pass", x, 3, ({ sim, me }) => { const b = sim.lockedBy; if (sim.phase === "live" && b && sim.tellNow === 0) sim.rushMove(0); if (sim.t < sim.drive?.until && b) sum += sim.drive.v / 60; void me; }, () => 0); return sum; };
    const [off, on] = [back(false), back(true)];
    expect(on).toBeGreaterThan(off * 1.3);
  });
  it("Drop and Rob: dragged off the line he drops back, and the passer thinks his man is open", () => {
    let [open, as, n] = [0, 0, 0];
    const rushed = (x: boolean) => {
      let r = 0;
      staged("EDGE", "hot.drop", "pass", x, 3, ({ sim, me }) => {
        if (sim.phase !== "live") return;
        r += sim.rushes(me) ? 1 : 0;
        const m = [...sim.targets].sort((a: any, b: any) => far(a, me) - far(b, me))[0];
        if (!m || sim.t < 0.4) return;
        [me.x, me.y] = [m.x, m.y - 1];
        if (!x || sim.t < 0.6) return;
        // The same moment, as he sees it and as it is.
        const real = sim.readCatch(m).p;
        (as += real), (open += Math.max(real, sim.readCatch(m, undefined, true).p)), n++;
      }, () => 0, back);
      return r;
    };
    expect([rushed(false) > 0, rushed(true)]).toEqual([true, 0]);
    expect(open / n).toBeGreaterThan(as / n + 0.01);
  });
  it("Travels With Him: the man he taps is his; no tap, their best one; not after the snap, and nobody else can", () => {
    const { s, list } = game("S", "hot.match"), b = list.find((x) => x.play.kind === "pass");
    const make = (on: boolean) => { s.hotLeft = on ? 3 : 0; const d = s.make(b.q, s.them, s.mine.inn, b.play, b.look, 11); s.hotLeft = 0; return d; };
    const a = make(true), last = a.sim.targets.at(-1);
    expect([a.sim.travels, a.sim.travel(last.id), a.me.man, Math.abs(a.me.x - last.x) < 1]).toEqual([true, true, last.id, true]);
    a.sim.snap();
    expect([a.me.man, a.sim.travels, a.sim.travel(a.sim.targets[0].id), a.me.man]).toEqual([last.id, false, false, last.id]);
    const c = make(true);
    c.sim.snap();
    if (c.sim.phase === "motion") c.sim.snap();
    const best = c.sim.targets.filter((r: any) => c.sim.routeOf(r) && r.role !== "RB").sort((x: any, y: any) => y.p.ovr - x.p.ovr)[0];
    expect(c.me.man).toBe(best.id);
    const d = make(false), was = d.me.man;
    expect([d.sim.travels, d.sim.travel(last.id), d.me.man]).toEqual([false, false, was]);
  });
  it("Ninth Man: his jump is on a ball to the man beside the one he jumped", () => {
    const hits = (x: boolean) => staged("EDGE", "pure.drop", "pass", x, 4, ({ sim, me }) => {
      if (sim.phase !== "live" || sim.t < 0.8 || sim.did || sim.targets.length < 2) return;
      // (He jumps one, and the ball goes to the other who is close to that one.)
      const [a, b] = sim.targets.flatMap((p: any) => sim.targets.filter((q: any) => q !== p).map((q: any) => [p, q])).sort((p: any, q: any) => far(p[0], p[1]) - far(q[0], q[1]))[0];
      if (far(a, b) >= EDGE.ninth) return;
      (me.x = a.x), (me.y = a.y - 3), (sim.did = true);
      if (sim.jumpRoute()) sim.throwTo((sim.jumpTo === a.id ? b : a).id, 0.1);
    }, ({ sim }) => (sim.jumpHit ? 1 : 0), back);
    const [off, on] = both(hits);
    expect(off).toBe(0);
    expect(on).toBeGreaterThan(0);
  });
});
