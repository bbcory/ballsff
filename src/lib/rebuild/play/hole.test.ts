import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { ALL_PLAYS } from "./design";
import { atHole, HOLE, type Show } from "./hole";
import { PlaySim } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = [6, 20].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const me = L[0]!.RB[0]!.id, RUNS = ALL_PLAYS.filter((p) => p.kind === "run" && p.run?.carrier === "RB");
const make = (n: number, on = true) => new PlaySim({ off: L[0]!, def: L[1]!, play: RUNS[n % RUNS.length]!, look: "zone", los: 40, rng: makeRng(n + 1), arcade: { o: 0, d: 0 }, ...(on ? { hole: { me } } : {}) });
const show = (real: boolean): Show => ({ way: 1, real, at: 1, sinks: 1.2, goes: 1.5 });
/** Runs it until he really goes, and then does this. */
const run = (n: number, f: (s: PlaySim) => void) => {
  const s = make(n);
  s.takeOff(me, 1);
  s.snap();
  for (let i = 0; i < 600 && !s.result && !(s.holeOn && s.gap!.show?.real && s.t >= s.gap!.show.sinks + 0.05); i++) s.step();
  f(s);
  return s;
};

describe("the back against the man in the hole", () => {
  it("the other way as he goes is through; into him, too soon, or on a fake is not", () => {
    expect(atHole(-1, show(true), 1.3)).toEqual({ says: "through", grade: 2 });
    expect(atHole(-1, show(true), 1.5 + HOLE.after / 2)).toEqual({ says: "through", grade: 1 });
    expect(atHole(1, show(true), 1.3).says).toBe("there");
    expect(atHole(-1, show(true), 1.1).says).toBe("soon");
    expect(atHole(-1, show(false), 1.3).says).toBe("soon");
    expect(atHole(-1, null, 1.3).says).toBe("soon");
  });
  it("read right, he is past him on every run, whatever the dice; never touched by the man he beat while he is beaten", () => {
    for (let n = 0; n < 30; n++) {
      const s = run(n, (x) => x.hit(x.gap!.show!.way < 0 ? "right" : "left"));
      expect(s.gap?.said, `run ${n}`).toMatchObject({ k: "through", grade: 2 });
      const at = s.t;
      while (!s.result && s.t < at + 0.6) s.step();
      expect(s.result?.by, `run ${n}`).not.toBe(s.gap!.foe);
    }
  });
  it("he can see the man: the line is out of the hole before he shows anything, and somebody else comes after", () => {
    for (let n = 0; n < RUNS.length; n++) {
    const s = run(n, () => {});
    if (!s.gap || s.result) continue;
    const near = s.ents.filter((e) => e.id !== s.gap!.foe && e.id !== me && e.role !== "QB" && Math.abs(e.x - s.gap!.x) < 1.6 && e.y > -2 && e.y < 2.5);
    expect(near.map((e) => e.role), RUNS[n]!.id).toEqual([]);
    }
    const s = run(0, () => {});
    expect(s.ents.filter((e) => e.side === "d" && !e.blk && e.y > 4.5 && e.y < 13 && Math.abs(e.x - s.gap!.x) < 6).length).toBeGreaterThan(0);
  });
  it("a run without it is the run it was", () => {
    const go = (extra: object) => {
      const s = new PlaySim({ off: L[0]!, def: L[1]!, play: RUNS[0]!, look: "zone", los: 40, rng: makeRng(5), arcade: { o: 0, d: 0 }, ...extra });
      s.snap();
      for (let i = 0; i < 900 && !s.result; i++) s.step();
      return JSON.stringify([s.t, s.result]);
    };
    expect(go({})).toBe(go({ hole: undefined }));
    expect(make(3, false).gap).toBeNull();
  });
});
