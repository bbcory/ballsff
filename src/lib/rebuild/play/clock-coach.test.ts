import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { pickOffPlay } from "./ai";
import { CLOCK_COACH, getsOut, onTheClock, toSideline, wishOf, type Moment } from "./clock-coach";
import { ALL_PLAYS, playById, type Play } from "./design";
import { botStep, cpuCarry, PlaySim } from "./sim";
import { lineupFrom } from "../depth";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { depthOf, newSave, rosterOf } from "../season";

const at = (o: Partial<Moment>): Moment => ({ q: 4, clock: 60, half: o.clock ?? 60, margin: -4, down: 1, togo: 10, yl: 50, ...o });
/** What he calls over many snaps of one moment. */
const calls = (m: Moment, o?: Parameters<typeof onTheClock>[3]) => Array.from({ length: 400 }, (_, i) => onTheClock(pickOffPlay(m.down, m.togo, m.yl, makeRng(i)), m, makeRng(9000 + i), o));
const share = (x: Play[], f: (p: Play) => boolean) => x.filter(f).length / x.length;
const run = (p: Play) => p.kind === "run", near = (p: Play) => p.kind === "pass" && toSideline(p) <= 5;

describe("the computer's coach late in a half", () => {
  it("behind in the last two minutes he throws, by the sideline more than before", () => {
    const m = at({ clock: 45 }), now = calls(m), was = Array.from({ length: 400 }, (_, i) => pickOffPlay(m.down, m.togo, m.yl, makeRng(i)));
    expect(share(now, run)).toBe(0);
    expect(share(was, run)).toBeGreaterThan(0.2);
    expect(share(now, near)).toBeGreaterThan(share(was, near) * 1.5);
    // (And still not always the same: more than eight different plays.)
    expect(new Set(now.map((p) => p.id)).size).toBeGreaterThan(8);
  });
  it("with one snap left and far to go he throws deep", () => expect(share(calls(at({ clock: 6, yl: 60 })), (p) => p.cat === "deep")).toBeGreaterThan(0.9));
  it("ahead late he runs, inside most of the time, and throws at most on third and long", () => {
    const now = calls(at({ margin: 4, clock: 100 }));
    expect(share(now, run)).toBe(1);
    expect(share(now, (p) => p.cat === "inside")).toBeGreaterThan(0.75);
    const third = calls(at({ margin: 4, clock: 100, down: 3, togo: 8 }));
    expect(share(third, (p) => !run(p))).toBeGreaterThan(0.25);
    expect(share(third, (p) => !run(p))).toBeLessThan(0.8);
    expect(share(third, (p) => p.cat === "deep")).toBe(0);
  });
  it("early, in a level game in range, or switched off, the call stays as it was", () => {
    for (const m of [at({ q: 1, clock: 400, half: 1300 }), at({ q: 4, clock: 700 }), at({ margin: 0, yl: 80 }), at({ q: 3, clock: 60, half: 960 })]) {
      expect(wishOf(m)).toBeNull();
      expect(calls(m).every((p, i) => p === pickOffPlay(m.down, m.togo, m.yl, makeRng(i)))).toBe(true);
    }
    CLOCK_COACH.on = false;
    expect(share(calls(at({ clock: 45 })), run)).toBeGreaterThan(0.2);
    CLOCK_COACH.on = true;
  });
  it("a career player keeps his part in it", () => expect(calls(at({ clock: 45 }), { keep: (p) => !!p.routes["TE"] }).filter((p, i) => p !== pickOffPlay(1, 10, 50, makeRng(i))).every((p) => !!p.routes["TE"])).toBe(true));
  it("knows the sideline routes", () => {
    expect(["outs", "comebacks", "sail", "tripsquick"].every((id) => toSideline(playById(id)!) <= 5)).toBe(true);
    expect(["drive", "mesh", "ycross"].some((id) => toSideline(playById(id)!) <= 5)).toBe(false);
    expect(ALL_PLAYS.filter(near).length).toBeGreaterThan(6);
  });
});

describe("a runner by the sideline when the clock has to stop", () => {
  const L = (() => { const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack, s = newSave(pack, 6, 0, 3); return (t: number) => lineupFrom(depthOf(s, t), rosterOf(s, t)); })();
  const outs = (out: boolean | undefined) => {
    let n = 0, caught = 0;
    for (let i = 0; i < 260; i++) {
      const s = new PlaySim({ off: L(i % 32), def: L((i + 5) % 32), play: playById(["outs", "comebacks", "sail"][i % 3]!)!, look: "zone", los: 45, rng: makeRng(i), arcade: { o: 0, d: 0 }, ...(out === undefined ? {} : { out }) });
      s.snap();
      for (let k = 0; k < 900 && !s.result; k++) (s.phase === "run" ? cpuCarry(s) : botStep(s)), s.step();
      if (s.result?.kind === "pass") (caught++, s.result.note === "Out of bounds" && n++);
    }
    return n / caught;
  };
  it("steps out far more often, and only then", () => {
    const [was, off, now] = [outs(undefined), outs(false), outs(true)];
    expect(off).toBe(was);
    expect(now).toBeGreaterThan(was * 2);
  });
  it("only a side that needs it", () => expect([getsOut(at({ clock: 45 })), getsOut(at({ margin: 4 })), getsOut(at({ q: 1, half: 1500 }))]).toEqual([true, false, false]));
});
