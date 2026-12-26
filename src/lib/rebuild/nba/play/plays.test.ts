import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { WholeThumb } from "./bot";
import { CT } from "./court";
import { breakHim } from "./plays";
import { HoopSim, type PPlayer, type SimOptions } from "./sim";

const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const five = (v: number, tag: string, over: Partial<NAttrs> = {}): PPlayer[] =>
  Array.from({ length: 10 }, (_, k) => ({ id: `${tag}${k}`, n: `${tag} ${k}`, j: String(k), p: POS[k % 5]!, ht: 75 + (k % 5) * 2, wt: 210, a: { ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v, ...over } as NAttrs, td: { us: 50, t3: 50, rim: 60, fd: 45 } }));
const opts = (seed: number, more: Partial<SimOptions> = {}): SimOptions => ({ seed, off: [], teams: [five(80, "h"), five(78, "a")], mode: "game", quarter: 2, human: [true, true], arcade: { flow: true, plays: true }, ...more });
/** The man with the ball at the top, his own man in front of him. */
function facing(seed: number) {
  const sim = new HoopSim(opts(seed, { human: [true, false] }));
  const h = sim.ents[sim.ball.holder]!;
  const d = sim.ents[h.man]!;
  [h.x, h.y] = [CT.rimX, 27];
  [d.x, d.y] = [CT.rimX, 24];
  return { sim, h, d };
}

describe("ankle breakers", () => {
  it("a man who went the wrong way goes down, and is out of the play well over a second", () => {
    let fell = 0;
    let stumbled = 0;
    for (let seed = 1; seed < 240; seed++) {
      const { sim, h, d } = facing(seed);
      const T = breakHim(sim, h, d, 26, true, "cross", 6, 0);
      const ev = sim.events.at(-1)!;
      // (Beaten, and he kept his feet.)
      if (ev.k !== "down") continue;
      if (ev.how === "ankles") {
        fell++;
        expect(T).toBeGreaterThanOrEqual(72);
        expect(T).toBeLessThanOrEqual(108);
        d.stun = T;
        for (let k = 0; k < 45; k++) sim.step();
        // He isn't sliding back into place, and he bothers nothing from there.
        if (sim.ball.holder === h.i) expect(Math.hypot(d.x - h.x, d.y - h.y)).toBeGreaterThan(4.5);
        expect(d.jump).toBe(0);
      } else stumbled++;
    }
    // It is not every time: some go down, more lose a step, and most of them keep their feet.
    expect(fell).toBeGreaterThan(8);
    expect(stumbled).toBeGreaterThan(fell);
    expect(fell + stumbled).toBeLessThan(200);
  });
  it("a man who wasn't fooled goes down seldom, more after a move that set it up, and never for a poor handle, in Park, or for the computer", () => {
    const falls = (hnd: number, combo: number, beat: number, more: { park?: boolean; side?: boolean } = {}) => {
      let [n, stumbled] = [0, 0];
      for (let seed = 1; seed < 200; seed++) {
        const { sim, h, d } = facing(seed);
        h.pl = { ...h.pl, a: { ...h.pl.a, hnd } };
        h.combo = combo;
        if (more.park) Object.assign(sim, { park: {} });
        if (more.side) (sim.human as [boolean, boolean])[0] = false;
        breakHim(sim, h, d, beat, false, "cross", 6, 0);
        const ev = sim.events.at(-1)!;
        if (ev.k === "down") ev.how === "ankles" ? n++ : stumbled++;
      }
      expect(stumbled).toBeLessThan(110);
      return n / 199;
    };
    expect(falls(92, 1, 31)).toBeGreaterThan(0.4);
    expect(falls(92, 1, 31)).toBeLessThan(0.6);
    expect(falls(92, 0, 36)).toBeGreaterThan(0.05);
    expect(falls(92, 0, 36)).toBeLessThan(0.2);
    expect(falls(73, 1, 31)).toBeLessThan(0.35);
    expect([falls(92, 0, 31), falls(92, 1, 28), falls(64, 2, 36), falls(92, 1, 36, { park: true }), falls(92, 1, 36, { side: true })]).toEqual([0, 0, 0, 0, 0]);
  });
  it("the shot is really easier while he is down, and not after", () => {
    for (let seed = 1; seed < 240; seed++) {
      const { sim, h, d } = facing(seed);
      const before = sim.peek(h).base;
      d.stun = breakHim(sim, h, d, 26, true, "cross", 6, 0);
      const ev = sim.events.at(-1)!;
      if (ev.k !== "down" || ev.how !== "ankles") continue;
      expect(sim.peek(h).base).toBeGreaterThan(before + 0.12);
      return;
    }
    throw new Error("nobody fell");
  });
});

describe("a charge", () => {
  it("a dunk held to the top into a man who is set is their ball, and the game goes on", () => {
    let seen = 0;
    for (let seed = 1; seed < 40; seed++) {
      const { sim, h, d } = facing(seed);
      for (const e of sim.ents) if (e !== h && e !== d) [e.x, e.y] = [e.side ? 3 : 47, 50 + e.i];
      [h.x, h.y, h.vx, h.vy] = [CT.rimX, 14, 0, -16];
      sim.stick(0, 0, -1);
      sim.shootDown(0);
      if (h.shot?.kind !== "dunk") continue;
      for (let k = 0; k < 90 && !sim.events.some((e) => e.k === "charge"); k++) {
        // He stands right in the way, and has for a while.
        [d.x, d.y, d.vx, d.vy, d.still] = [CT.rimX, 8.5, 0, 0, 60];
        sim.step();
      }
      if (!sim.events.some((e) => e.k === "charge")) continue;
      seen++;
      expect(sim.offTeam).toBe(1);
      for (let k = 0; k < 200; k++) sim.step();
    }
    expect(seen).toBeGreaterThan(2);
  });
});

describe("whole games with it", () => {
  it("replay the same, and the box still adds up", () => {
    const o = opts(21);
    const sim = new HoopSim(o);
    const P = [0, 1].map((t) => new WholeThumb(sim, t as 0 | 1, makeRng(t + 5), "sharp", "ordinary"));
    while (sim.phase !== "final") {
      for (const p of P) p.press();
      sim.step();
    }
    expect(HoopSim.replay(o, sim.inputs, sim.n).print()).toBe(sim.print());
    const r = sim.final();
    expect(r.hl.reduce((a, l) => a + l.pts, 0)).toBe(r.hs);
    expect(sim.events.some((e) => e.k === "down" && e.how !== "stumble")).toBe(true);
  });
  it("changes nothing when it is off", () => {
    const sim = new HoopSim(opts(22, { arcade: { flow: true }, human: [false, false] }));
    while (sim.phase !== "final") sim.step();
    expect(sim.events.some((e) => e.k === "down" || e.k === "charge")).toBe(false);
  });
});

describe("chase-downs, lobs, off the glass, dives", () => {
  const on = { arcade: { flow: true, plays: true, stunts: true } };
  /** He is going at the rim alone; one man is behind him, running. */
  function alone(seed: number, behind = 5) {
    const sim = new HoopSim(opts(seed, on));
    const h = sim.ents[sim.ball.holder]!;
    for (const e of sim.side(1)) [e.x, e.y] = [4, 60 + e.i];
    for (const e of sim.side(0)) if (e !== h) [e.x, e.y] = [46, 60 + e.i];
    const d = sim.ents[h.man]!;
    [h.x, h.y, h.vx, h.vy] = [CT.rimX + 2, 15, 0, -15];
    [d.x, d.y, d.vx, d.vy] = [CT.rimX + 2, 15 + behind, 0, -17];
    sim.ctrl[1] = d.i;
    return { sim, h, d };
  }
  /** BLOCK with this many steps left. Returns what came of it. */
  function press(seed: number, left: number) {
    const { sim, h, d } = alone(seed);
    sim.stick(0, 0, -1);
    sim.stick(1, 0, -1);
    sim.shootDown(0);
    if (!h.shot) return null;
    let done = false;
    for (let k = 0; k < 70 && sim.offTeam === 0; k++) {
      if (!done && h.shot && h.shot.ideal - h.shot.t <= left) (done = true), sim.contest(1);
      if (h.shot && h.shot.t === h.shot.ideal && h.shot.kind !== "dunk") sim.shootUp(0);
      sim.step();
      if (sim.events.some((e) => e.k === "make" || e.k === "miss" || e.k === "foul")) break;
    }
    return { block: sim.events.some((e) => e.k === "block" && e.by === d.i), up: sim.events.find((e) => e.k === "up") };
  }
  it("BLOCK from behind works in its moment, and hardly ever before or after it", () => {
    const rate = (left: number) => {
      const all = Array.from({ length: 80 }, (_, k) => press(k + 1, left)).filter((x) => x);
      return all.filter((x) => x!.block).length / all.length;
    };
    const right = rate(16);
    expect(right).toBeGreaterThan(0.2);
    expect(right).toBeLessThan(0.75);
    expect(rate(32)).toBeLessThan(right * 0.5);
    expect(rate(3)).toBeLessThan(right * 0.5);
  });
  it("the jump is announced as he leaves the floor, without saying how it ends", () => {
    const r = press(3, 16);
    expect(r?.up).toMatchObject({ k: "up", how: "chase", early: false });
  });
  it("off the glass is his when he presses SHOOT as it gets there, and anybody's when he doesn't", () => {
    let good = 0;
    let bad = 0;
    for (let seed = 1; seed < 40; seed++) {
      for (const time of [true, false]) {
        const { sim, h, d } = alone(seed, 30);
        [d.vx, d.vy] = [0, 0];
        sim.stick(0, 0, -1);
        sim.dribble(0);
        if (!sim.events.some((e) => e.k === "glass")) continue;
        for (let k = 0; k < 80 && sim.offTeam === 0; k++) {
          if (time && sim.ball.lob && sim.ball.pT - sim.ball.pt === 10) sim.shootDown(0);
          sim.step();
        }
        const how = sim.events.find((e) => e.k === "lob");
        if (how?.k !== "lob") continue;
        if (time) good += how.how === "slam" && how.e === h.i ? 1 : 0;
        else bad += how.how === "slam" ? 1 : 0;
      }
    }
    expect(good).toBeGreaterThan(20);
    expect(bad).toBe(0);
  });
  it("whole games with all of it replay the same, and the box adds up", () => {
    const o = opts(31, on);
    const sim = new HoopSim(o);
    const P = [0, 1].map((t) => new WholeThumb(sim, t as 0 | 1, makeRng(t + 9), "sharp", "sharp"));
    while (sim.phase !== "final") {
      for (const p of P) p.press();
      sim.step();
    }
    expect(HoopSim.replay(o, sim.inputs, sim.n).print()).toBe(sim.print());
    const r = sim.final();
    for (const [l, s] of [[r.hl, r.hs], [r.al, r.as]] as const) expect(l.reduce((a, p) => a + p.pts, 0)).toBe(s);
  });
});
