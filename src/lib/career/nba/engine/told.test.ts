import { describe, expect, it } from "vitest";
import { HZ, type Ev, type HoopSim } from "@/lib/rebuild/nba/play/sim";
import { Told } from "./told";

const man = (i: number, side: number, id: string) => ({ i, side, x: 25, y: 30, pl: { id, n: id } });
function floor() {
  const ents = [man(0, 0, "you"), man(1, 0, "nickel"), man(2, 1, "them")];
  const sim = { ents, q: 1, gclock: 100 * HZ, open: 0.5, holder: 0, me: () => ents[0], handler: () => ents[sim.holder], openness: () => sim.open };
  const said = (t: Told, ev: unknown) => t.event(sim as unknown as HoopSim, ev as Ev, 0);
  return { ents, sim, said, step: (t: Told) => t.step(sim as unknown as HoopSim) };
}

describe("what the game tells the story", () => {
  it("counts his passes and only the baskets that came straight from them", () => {
    const { said } = floor(), t = new Told();
    said(t, { k: "pass", e: 0, to: 1 });
    said(t, { k: "make", e: 1, pts: 3 });
    said(t, { k: "pass", e: 0, to: 1 });
    said(t, { k: "pass", e: 1, to: 0 });
    said(t, { k: "make", e: 1, pts: 2 });
    expect(t.result(4)?.to).toEqual([{ id: "nickel", name: "nickel", passes: 2, scored: 1, missed: 0, pts: 3, min: 0 }]);
  });
  it("knows his first shot and the last one, and drops a last shot the game went on from", () => {
    const { sim, said } = floor(), t = new Told();
    said(t, { k: "release", e: 0 });
    said(t, { k: "miss", e: 0 });
    [sim.q, sim.gclock, sim.open] = [4, 5 * HZ, -0.5];
    said(t, { k: "release", e: 1 });
    said(t, { k: "make", e: 1, pts: 2 });
    expect(t.result(4)?.first).toEqual({ open: true, made: false });
    expect(t.result(4)?.last).toEqual({ id: "nickel", name: "nickel", mine: false, open: false, made: true, fromMe: false });
    expect(t.result(5)?.last).toBeUndefined();
    t.lost();
    expect(t.result(4)?.last).toBeUndefined();
  });
  it("counts a drive once, by the side he came down", () => {
    const { ents, step } = floor(), t = new Told();
    step(t);
    Object.assign(ents[0]!, { x: 20, y: 9 });
    step(t);
    step(t);
    Object.assign(ents[0]!, { x: 40, y: 30 });
    step(t);
    Object.assign(ents[0]!, { x: 30, y: 9 });
    step(t);
    expect(t.result(4)?.drives).toEqual({ left: 1, right: 1 });
  });
  it("says nothing when nothing was seen", () => {
    expect(new Told().result(4)).toBeUndefined();
  });
});
