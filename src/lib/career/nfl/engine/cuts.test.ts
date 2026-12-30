import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoStep } from "./auto";
import { BIG, bigDay, CUTS } from "./cuts";
import { CareerDown } from "./down";
import { CareerSession } from "./session";

/* eslint-disable @typescript-eslint/no-explicit-any */
afterEach(() => void (CUTS.on = true));
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
/** His pass downs with a man on him, out of games played through. (Twenty-four: with twelve, which downs come up decides more than the cut does.) */
const setups = (() => {
  const out: { s: any; seed: number }[] = [];
  for (let g = 1; g <= 24; g++) {
    const s = new CareerSession(footAsk(pack, "WR", g, "full"), { rotate: true }) as any, rng = makeRng(g);
    s.arcade = [0, 0];
    for (let b = s.next(), k = 0; b && k < 90; b = s.next(), k++) {
      const d = b.down as any, sim = d.sim;
      if (sim.o.play.kind === "pass" && sim.routes[d.me.role] && sim.ents.some((e: any) => e.side === "d" && e.man === d.me.id)) out.push({ s: d.s, seed: g * 100 + k });
      for (let i = 0; i < 2400 && !sim.result; i++) sim.phase === "pre" ? sim.snap() : autoStep(d, 0.5, rng), d.step();
      s.done(d.report());
    }
  }
  return out;
})();
/** Those downs again with a fake of his own in his first second, in and then out or out and then in, and CUT so many seconds after the stick has turned. */
function fakes(ownCuts: boolean, late: number, way: 1 | -1) {
  let open = 0, thrown = 0, caught = 0;
  for (const x of setups) {
    const d = new CareerDown({ ...x.s, rng: makeRng(x.seed), ownCuts }) as any, sim = d.sim, me = d.me, side = me.x < 20 ? -1 : 1;
    let cut = false, saw = false, to = false;
    sim.moveMe(0, 1), sim.snap();
    for (let i = 0; i < 1500 && !sim.result; i++) {
      const t = sim.t;
      if (sim.phase === "live" && !sim.ball.air) {
        t < 0.5 ? sim.moveMe(0, 1) : t < 0.86 ? sim.moveMe(way * side * 0.9, 0.4) : sim.moveMe(-way * side * 0.95, 0.3);
        if (!cut && t >= 0.86 + late) (cut = true), sim.cut();
        if (t > 0.9 && sim.rings[me.id] === 2) (saw = true), i % 12 === 0 && sim.callBall();
      } else if (sim.ball.air) (to ||= sim.ball.air.to === me.id), sim.moveMe(0, 0);
      d.step();
    }
    if (saw) open++;
    if (to) thrown++, sim.result?.kind === "pass" && caught++;
  }
  return { open: open / setups.length, caught: caught / Math.max(1, thrown) };
}
describe("career, a receiver's own cuts", () => {
  it("switched off, are as they were", () => {
    CUTS.on = false;
    const s = new CareerSession(footAsk(pack, "WR", 1, "full"), { rotate: true }) as any;
    s.arcade = [0, 0];
    expect(s.next().down.sim.o.ownCuts).toBeUndefined();
  });
  it("the ball comes to where he is after CUT, not to where his burst would have taken him", () => {
    const [was, now] = [fakes(false, 0.03, 1), fakes(true, 0.03, 1)];
    expect(setups.length).toBeGreaterThan(50);
    expect(now.caught).toBeGreaterThan(was.caught + 0.1);
    expect(now.caught).toBeGreaterThan(0.75);
  });
  it("CUT as his stick turns opens him more often than CUT well after it", () => {
    expect(fakes(true, 0.03, -1).open).toBeGreaterThan(fakes(true, 0.22, -1).open + 0.05);
  });
  it("fake in, then out: the passer waits until he is out of his turn, with an average thumb too", () => {
    expect(fakes(true, 0.08, -1).caught).toBeGreaterThan(0.75);
  });
  it("a big day makes the passer look at the others first; nobody has one before he has the yards, and a back never", () => {
    const day = (y: number) => [{ result: { kind: "pass", target: "me", yards: y } }, { result: { kind: "pass", target: "he", yards: 90 } }] as any;
    expect(bigDay("WR", "me", day(BIG.WR))).toBe(0);
    expect(bigDay("WR", "me", day(BIG.WR + BIG.over / 2))).toBeCloseTo(0.5);
    expect(bigDay("TE", "me", day(300))).toBe(1);
    expect(bigDay("RB", "me", day(300))).toBe(0);
  });
});
