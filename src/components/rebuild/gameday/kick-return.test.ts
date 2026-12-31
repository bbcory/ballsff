import { describe, expect, it } from "vitest";
import { kickUnit } from "./kick-unit";
import { cue, HALO, planReturn, returnStep, ROOM, SET, type Man, type ReturnKick, type Told } from "./kick-return";

const PACE = 7, DT = 1 / 60;
const plain: ReturnKick = { kind: "punt", fair: false, touchback: false, td: false };
/** A whole kick, instant by instant: `see` is shown every one. */
function play(kick: ReturnKick, end: { x: number; y: number }, runs: number, see: (men: Man[], k: number, late: number) => void, dur = 2.4) {
  const { fake } = kickUnit(kick.kind, 30);
  const men = (fake as unknown as { ents: Man[] }).ents;
  const plan = planReturn(men);
  for (let t = DT; t < dur + runs + SET + 1; t += DT) {
    const k = Math.min(1, t / dur), late = Math.max(0, t - dur);
    returnStep(men, plan, kick, end, { k, late, gone: t, air: dur, dt: DT, runs, pace: PACE });
    see(men, k, late);
  }
  return men;
}
const all: ReturnKick[] = (["punt", "ko"] as const).flatMap((kind) => [
  { ...plain, kind }, { ...plain, kind, fair: true }, { ...plain, kind, touchback: true }, { ...plain, kind, td: true },
]);
const endOf = (k: ReturnKick) => (k.kind === "ko" ? { x: 21, y: 63 } : { x: 24, y: 44 });
const gap = (a: Man, b: Man) => Math.hypot(a.x - b.x, a.y - b.y);

describe("the receiving side of a watched kick", () => {
  it("never puts one man inside another", () => {
    for (const kick of all) {
      let least = 99;
      play(kick, endOf(kick), 1.5, (men) => {
        for (let i = 0; i < men.length; i++)
          for (let j = i + 1; j < men.length; j++)
            // (The line starts shoulder to shoulder; after that it only has to keep what it had.)
            if (men[i]!.id !== "K" && men[j]!.id !== "K") least = Math.min(least, gap(men[i]!, men[j]!));
      });
      expect(least, JSON.stringify(kick)).toBeGreaterThan(ROOM * 0.85);
    }
  });

  it("has the man back under the ball when it arrives, and as far back at the end as the game said", () => {
    const men = play(plain, { x: 24, y: 44 }, 1.2, (m, k, late) => {
      const back = m.find((x) => x.id === "R")!;
      if (k === 1 && late < DT) expect(Math.hypot(back.x - 24, back.y - 44)).toBeLessThan(0.3);
    });
    const back = men.find((x) => x.id === "R")!;
    expect(44 - back.y).toBeCloseTo(1.2 * PACE, 1);
    expect(Math.abs(back.x - 24)).toBeGreaterThan(3);
  });

  it("leaves a fair catch and a ball into the end zone alone", () => {
    for (const kick of all.filter((k) => k.fair || k.touchback)) {
      const men = play(kick, endOf(kick), 0, () => {});
      const back = men.find((x) => x.id === "R")!;
      for (const m of men.filter((x) => x.side === "o" && x.id !== "K" && x.id !== "H")) expect(gap(m, back), `${m.id} ${JSON.stringify(kick)}`).toBeGreaterThan(HALO - 0.6);
    }
  });

  it("moves nobody on a kickoff before it comes down", () => {
    const { fake } = kickUnit("ko", 35);
    const start = (fake as unknown as { ents: Man[] }).ents.map((m) => [m.id, m.x, m.y]);
    play({ ...plain, kind: "ko" }, { x: 21, y: 63 }, 1, (men, k) => {
      if (k < 1) for (const [id, x, y] of start) if (id !== "R") expect(men.find((m) => m.id === id)).toMatchObject({ x, y });
    });
  });

  it("has none of his blockers close in front of him or behind him where the run ends", () => {
    for (const [kind, end] of [["ko", { x: 21, y: 63 }], ["punt", { x: 24, y: 44 }]] as const) {
      const men = play({ ...plain, kind }, end, 2.6, () => {});
      const back = men.find((x) => x.id === "R")!;
      for (const m of men.filter((x) => x.side === "d" && x.id !== "R" && Math.abs(x.y - back.y) < 4)) expect(Math.abs(m.x - back.x), `${kind} ${m.id}`).toBeGreaterThan(2.5);
    }
  });

  it("begins each of the man back's moves once, in the right order", () => {
    for (const kick of all) {
      const told: Told = {}, seen: string[] = [], dur = 2.4;
      const plan = { from: [21, 63] as [number, number], lane: {}, cut: 0, his: {}, last: [] };
      for (let t = DT; t < dur + 1.5; t += DT) {
        const k = Math.min(1, t / dur), late = Math.max(0, t - dur);
        if (late > 0.25) plan.cut = 1;
        const got = cue(told, kick, plan, { left: (1 - k) * dur, k, late, gone: t, fast: 1 });
        if (got && got.move !== "ptTrack") seen.push(got.move);
      }
      const cut = kick.fair || kick.touchback ? [] : ["juke1L"];
      expect(seen, JSON.stringify(kick)).toEqual(kick.touchback ? ["ptAway"] : [...(kick.fair ? ["fcWave"] : []), "ptCatch", ...cut]);
    }
  });
});
