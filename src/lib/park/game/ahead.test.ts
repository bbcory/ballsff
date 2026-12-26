import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { canMove, moveFor } from "@/components/rebuild/nba/gameday/thumb";
import { ParkGame, type ParkSetup } from "./game";
import { testSquad } from "./teams";
import { ParkThumb } from "./thumbs";

const setup = (seed: number, ahead?: boolean): ParkSetup => ({ seed, squad: testSquad(), seats: [0], foe: "regulars", first: 0, ...(ahead === undefined ? {} : { ahead }) });
/** The ball is his, past the arc, and in play. */
function ready(seed: number, ahead: boolean) {
  const g = new ParkGame(setup(seed, ahead));
  for (let k = 0; k < 1500 && !(g.has(0) && g.cleared && !g.checking && g.sim.phase === "live"); k++) g.step();
  const me = g.manOf(0)!;
  const d = g.sim.ents[me.man]!;
  // (Only the two of them, out front.)
  for (const e of g.sim.ents) if (e !== me && e !== d) Object.assign(e, { x: e.i % 2 ? 2 : 48, y: 40, vx: 0, vy: 0 });
  Object.assign(me, { x: 25, y: 29, vx: 0, vy: 0, cd: 0, mv: 0 });
  Object.assign(d, { x: 25, y: 26, vx: 0, vy: 0, stun: 0, jump: 0 });
  return { g, me, d };
}
const past = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - 25, a.y - 5.25) < Math.hypot(b.x - 25, b.y - 5.25);
/** One step aside, no move, then at the rim: is he past his man by then? */
function aside(seed: number, ahead: boolean) {
  const { g, me, d } = ready(seed, ahead);
  for (let k = 0; k < 240 && g.has(0) && me.act === "idle"; k++) {
    const r = Math.hypot(25 - me.x, 5.25 - me.y);
    if (r < 7) return past(me, d);
    if (k < 45) g.stick(0, 0.8, -0.6);
    else g.stick(0, (25 - me.x) / r, (5.25 - me.y) / r);
    g.step();
  }
  return false;
}

describe("Park's button: how the man on the ball guards", () => {
  it("B: one step aside doesn't get him past his man, as it does with A", () => {
    const n = 12;
    const of = (b: boolean) => Array.from({ length: n }, (_, k) => aside(k + 1, b)).filter(Boolean).length;
    expect(of(false)).toBeGreaterThan(n * 0.7);
    expect(of(true)).toBeLessThan(n * 0.5);
  });
  it("B: a move does what his man's own feet let it do: more when he was going the other way than when he was coming along", () => {
    const frozen = (v: number) => {
      const { g, me, d } = ready(4, true);
      d.vx = v;
      g.stick(0, 1, -0.2);
      g.dribble(0, "cross", 1);
      g.step();
      void me;
      return d.stun;
    };
    expect(frozen(-6)).toBeGreaterThan(frozen(0));
    expect(frozen(0)).toBeGreaterThan(frozen(6));
  });
  it("B: a man who has been beaten is no wall: he goes by him, and isn't stuck on somebody who is frozen", () => {
    let by = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const { g, me, d } = ready(seed, true);
      d.vx = -7;
      g.stick(0, 1, -0.4);
      g.dribble(0, "cross", 1);
      for (let k = 0; k < 40 && g.has(0); k++) {
        const r = Math.hypot(25 - me.x, 5.25 - me.y);
        if (k > 8) g.stick(0, (25 - me.x) / r, (5.25 - me.y) / r);
        g.step();
      }
      if (past(me, d)) by++;
    }
    expect(by).toBeGreaterThanOrEqual(9);
  });
  it("B: a dunk needs a lane, A doesn't ask", () => {
    const kind = (b: boolean, x: number) => {
      const { g, me, d } = ready(6, b);
      Object.assign(me, { x: 25, y: 12, vx: 0, vy: -14 });
      Object.assign(d, { x: 25 + x, y: 8.5, vx: 0, vy: 0 });
      return g.sim.peek(me).kind;
    };
    expect(kind(false, 0)).toBe("dunk");
    expect(kind(true, 0)).not.toBe("dunk");
    expect(kind(true, 6)).toBe("dunk");
  });
  it("can be turned over in the middle of a game, and the recording has it", () => {
    const g = new ParkGame(setup(9));
    const t = new ParkThumb(g, makeRng(3), "average");
    for (let k = 0; k < 60 * 60; k++) {
      if (k === 900) g.guard(true);
      if (k === 2400) g.guard(false);
      t.press();
      g.step();
    }
    // (The thumb presses the game underneath: what the recording has is the button.)
    expect(g.inputs.filter((i) => i[2] === 21).map((i) => i[3])).toEqual([1, 0]);
    expect(!!g.sim.arc!.rules.ahead).toBe(false);
    const go = () => {
      const h = new ParkGame(setup(11, true));
      for (let k = 0; k < 3000; k++) {
        if (k % 50 === 0) h.stick(0, k % 100 ? 0.9 : -0.9, -0.3);
        if (k % 50 === 30) h.dribble(0);
        if (k === 1500) h.guard(false);
        h.step();
      }
      return h;
    };
    const one = go();
    const two = ParkGame.replay(setup(11, true), one.inputs, 3000);
    expect(JSON.stringify(two.sim.ents.map((e) => [e.x, e.y]))).toBe(JSON.stringify(one.sim.ents.map((e) => [e.x, e.y])));
  });
  it("knows when a second swipe can be done, exactly as the game does", () => {
    for (const w of ["right", "left", "up", "down"] as const)
      for (let wait = 1; wait < 60; wait += 2) {
        const { g, me } = ready(5, true);
        g.stick(0, 0.8, -0.3);
        g.dribble(0, "cross", 1);
        for (let k = 0; k < wait; k++) g.step();
        if (!g.has(0)) continue;
        const a = moveFor(w, g.sim, me);
        if (a.k !== "move") continue;
        const can = canMove(g.sim, me, a.kind);
        const n = g.sim.events.length;
        g.dribble(0, a.kind, 1);
        const did = g.sim.events.slice(n).some((e) => e.k === "move" && e.e === me.i);
        expect([w, wait, did]).toEqual([w, wait, can]);
      }
  });
});
