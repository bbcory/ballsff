import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import { newSave, rosterOf } from "../season";
import { foresee } from "./ahead";
import { PASS_PLAYS } from "./design";
import { botStep, PlaySim } from "./sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const save = newSave(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const down = (p: number) => new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: PASS_PLAYS[p % PASS_PLAYS.length]!, look: p % 3 ? "zone" : "man", los: 25 + ((p * 7) % 50), rng: makeRng(100 + p) } as never);
/** The whole down, and what was foreseen of the pass a third of a second before it landed. */
const play = (p: number, ask: boolean) => {
  const sim = down(p);
  sim.snap();
  let said = "";
  let real = "";
  const trace: string[] = [];
  for (let k = 0; k < 900 && !sim.result; k++) {
    botStep(sim);
    const air = sim.ball.air;
    if (ask && air) {
      const f = foresee(sim, 0.34);
      if (f && !said) said = `${f.end} ${f.who}`;
    }
    sim.step();
    if (air && !sim.ball.air && !real) {
      const held = sim.ball.held;
      const res = sim.result as { by?: string; note: string } | null;
      const by = res?.by ?? null;
      const end = held ? (sim.byId.get(held)!.side === "o" ? "caught" : "picked") : by ? "broken" : res?.note === "Dropped" ? "dropped" : "missed";
      real = `${end} ${end === "dropped" ? air.to : (held ?? by)}`;
    }
    trace.push(`${sim.ball.x.toFixed(3)},${sim.ball.y.toFixed(3)}`);
  }
  return { said, real, end: JSON.stringify(sim.result), trace: trace.join(" ") };
};

describe("how a pass is going to end", () => {
  it("is what happens, and asking changes nothing", () => {
    let asked = 0;
    for (let p = 0; p < 40; p++) {
      const [a, b] = [play(p, true), play(p, false)];
      expect(a.end).toBe(b.end);
      expect(a.trace).toBe(b.trace);
      if (a.said && a.real) {
        asked++;
        expect(a.said, `down ${p}`).toBe(a.real);
      }
    }
    expect(asked).toBeGreaterThan(20);
  });
});

describe("arcade: what an incomplete pass is called", () => {
  it("is only a drop when the ball was near enough to him to be his", () => {
    let [drops, wide] = [0, 0];
    for (let p = 0; p < 800; p++) {
      const r = makeRng(700 + p);
      const sim = new PlaySim({ off: L(p % 32), def: L((p * 5 + 3) % 32), play: PASS_PLAYS[p % PASS_PLAYS.length]!, look: p % 3 ? "zone" : "man", los: 30, rng: makeRng(100 + p), arcade: { o: 0, d: 0 } } as never);
      sim.snap();
      let far = 0;
      for (let k = 0; k < 500 && !sim.result && sim.phase !== "run" && sim.phase !== "ret"; k++) {
        if (sim.phase === "live" && sim.t > 1.1) {
          const t = sim.targets[Math.floor(r.next() * sim.targets.length)];
          if (t) sim.throwAt(t.x + t.vx * 0.6 + r.normal() * 1.8, t.y + t.vy * 0.6 + r.normal() * 1.8, "bullet", 0.4);
        }
        sim.step();
        const air = sim.ball.air;
        const to = air && sim.byId.get(air.to);
        if (air && to) far = Math.hypot(to.x - air.x1, to.y - air.y1);
      }
      if (sim.result?.kind !== "inc" || sim.result.by) continue;
      // (He moves up to a fifth of a yard in the last step.)
      if (sim.result.note === "Dropped") (drops++, expect(far, `down ${p}`).toBeLessThan(2));
      else if (/Off target|Overthrown/.test(sim.result.note)) wide++;
    }
    expect(drops).toBeGreaterThan(2);
    expect(wide).toBeGreaterThan(2);
  });
});
