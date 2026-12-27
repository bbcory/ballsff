import { describe, expect, it } from "vitest";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { ParkGame } from "./game";
import { oneSetup } from "./one";
import { testSquad } from "./teams";

/** The Cage, the other man has it, and a thumb that says each step which way he goes. */
function guard(thumb: (g: ParkGame) => [number, number], man = 4, games = 6) {
  const r = { walls: 0, front: 0, steps: 0, side: 0 };
  for (let seed = 1; seed <= games; seed++) {
    const g = new ParkGame(oneSetup(testSquad()[0]!, man, seed * 13));
    for (let k = 0; k < 60 * 60 && !g.over; k++) {
      const h = g.sim.handler();
      const me = g.manOf(0)!;
      const on = !g.checking && !!h && h !== me;
      if (on) g.stick(0, ...thumb(g));
      else g.stick(0, 0, 0);
      g.step();
      if (!on || !h || h.act !== "idle" || Math.hypot(h.vx, h.vy) < 5) continue;
      r.steps++;
      if (rimDist(me.x, me.y) < rimDist(h.x, h.y) && Math.hypot(me.x - h.x, me.y - h.y) < 6) r.front++;
    }
    r.walls += g.sim.events.filter((e) => e.k === "wall" && e.by === g.manOf(0)!.i).length;
  }
  return r;
}
/** Only to the side he goes to, never to the spot: what a thumb does that has seen it. */
const withHim = (g: ParkGame): [number, number] => {
  const h = g.sim.handler()!;
  const r = rimDist(h.x, h.y) || 1;
  const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
  const side = h.vx * -uy + h.vy * ux;
  return Math.abs(side) < 2 ? [0, 0] : [-uy * Math.sign(side), ux * Math.sign(side)];
};
/** A thumb of flesh: a quarter of a second behind what it sees. */
const late = (f: (g: ParkGame) => [number, number]) => {
  const q: [number, number][] = [];
  return (g: ParkGame): [number, number] => (q.push(f(g)), q.length > 15 ? q.shift()! : [0, 0]);
};
/** He goes up at every shot as its bar is in the gold for him. */
function hands(near: number) {
  const said: boolean[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const g = new ParkGame(oneSetup(testSquad()[0]!, 1, seed * 13));
    for (let k = 0; k < 60 * 40 && !g.over; k++) {
      const h = g.sim.handler();
      const me = g.manOf(0)!;
      if (h && h !== me && h.shot && h.shot.rel < 0 && h.shot.kind === "jumper" && !me.jump && !me.load && h.shot.ideal - h.shot.t === 12) {
        Object.assign(me, { x: h.x, y: h.y - near });
        g.contest(0);
        said.push(g.sim.events.some((e) => e.k === "hand" && e.n === g.sim.n && e.by === me.i));
      }
      g.step();
    }
  }
  return said;
}
describe("in front of the man with the ball", () => {
  it("a thumb that goes with him keeps him in front, even a quarter of a second late; the wrong way it doesn't", () => {
    for (const man of [4, 9]) {
      const right = guard(withHim, man);
      const behind = guard(late(withHim), man);
      const wrong = guard((g) => withHim(g).map((v) => -v) as [number, number], man);
      expect(right.front / right.steps).toBeGreaterThan(0.75);
      expect(behind.front / behind.steps).toBeGreaterThan(0.7);
      expect(wrong.front / wrong.steps).toBeLessThan(0.4);
      expect(right.walls).toBeGreaterThan(wrong.walls);
    }
  });
  it("a hand up on time is told as he presses, and only from near enough to matter", () => {
    const near = hands(3);
    expect(near.length).toBeGreaterThan(5);
    expect(near.every(Boolean)).toBe(true);
    expect(hands(6).some(Boolean)).toBe(false);
  });
});
