import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom } from "../depth";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { PASS_PLAYS, RUN_PLAYS } from "./design";
import { DEF_ACTIONS, OFF_ACTIONS } from "./net";
import { applyInput, botStep, PlaySim, replayDown, type Input } from "./sim";

// Dec 26, 2026: the carrier's press "dive" became "plunge" and the corner's "jump" (jump the route) became "jumpRoute",
// so JUMP and DIVE can mean the two buttons of the ball in the air and nothing else. What the presses do didn't change.
// A down recorded before that day holds the old words, and has to play back exactly the same.
const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const run = (seed: number) => ({ off: L(6), def: L(20), play: RUN_PLAYS[0]!, look: "deep" as const, los: 30, rng: makeRng(seed) });
const pass = (seed: number) => ({ off: L(6), def: L(20), play: PASS_PLAYS[2]!, look: "man" as const, los: 30, rng: makeRng(seed) });
const where = (s: PlaySim) => JSON.stringify(s.ents.map((e) => [e.x, e.y]));
/** A run, up to the step the back has the ball. */
function handed(s: PlaySim) {
  s.snap();
  for (let i = 0; i < 90 && s.ball.held === s.qb.id; i++) s.step();
  for (let i = 0; i < 12 && !s.result; i++) s.step();
  return s;
}

describe("two presses with names of their own", () => {
  it("the engine has no press called dive or jump any more", () => {
    const sim = new PlaySim(run(1));
    expect("dive" in sim).toBe(false);
    expect("jump" in sim).toBe(false);
    expect(typeof sim.plunge).toBe("function");
    expect(typeof sim.jumpRoute).toBe("function");
  });

  it("the link still takes the old words, and knows the new ones", () => {
    expect(OFF_ACTIONS).toContain("dive");
    expect(OFF_ACTIONS).toContain("plunge");
    expect(DEF_ACTIONS).toContain("jump");
    expect(DEF_ACTIONS).toContain("jumpRoute");
  });

  it("the carrier's old word and new word are the same press, written down as the new one", () => {
    let pressed = 0;
    for (const seed of [11, 12, 13, 14]) {
      const a = handed(new PlaySim(run(seed))), b = handed(new PlaySim(run(seed)));
      if (a.result) continue;
      pressed++;
      applyInput(a, [a.tick, "o", "dive"] as unknown as Input);
      applyInput(b, [b.tick, "o", "plunge"] as unknown as Input);
      for (let k = 0; k < 600 && !a.result; k++) (a.step(), b.step());
      expect(JSON.stringify(a.result), `seed ${seed}`).toBe(JSON.stringify(b.result));
      expect(where(a), `seed ${seed}`).toBe(where(b));
      expect(a.inputs.map((i) => i[2]), `seed ${seed}`).toEqual(b.inputs.map((i) => i[2]));
      expect(a.inputs.some((i) => i[2] === "dive")).toBe(false);
      expect(a.inputs.some((i) => i[2] === "plunge")).toBe(true);
    }
    expect(pressed).toBeGreaterThan(0);
  });

  it("the corner's old word and new word are the same press, written down as the new one", () => {
    for (const seed of [31, 32, 33]) {
      const a = new PlaySim(pass(seed)), b = new PlaySim(pass(seed));
      for (const [s, word] of [[a, "jump"], [b, "jumpRoute"]] as const) {
        s.snap();
        for (let k = 0; k < 60 * 14 && !s.result; k++) {
          if (k === 30) applyInput(s, [s.tick, "d", word] as unknown as Input);
          botStep(s);
        }
      }
      expect(JSON.stringify(a.result), `seed ${seed}`).toBe(JSON.stringify(b.result));
      expect(where(a), `seed ${seed}`).toBe(where(b));
      expect(a.inputs.some((i) => i[2] === "jump")).toBe(false);
      expect(a.inputs.some((i) => i[2] === "jumpRoute")).toBe(true);
    }
  });

  it("a down recorded with the old word replays to the very same down", () => {
    let seen = 0;
    for (const seed of [11, 12, 13, 14]) {
      const live = handed(new PlaySim(run(seed)));
      if (live.result) continue;
      live.plunge();
      for (let k = 0; k < 600 && !live.result; k++) live.step();
      const now = live.inputs.slice();
      const old = now.map((i) => (i[2] === "plunge" ? [i[0], i[1], "dive", ...i.slice(3)] : i)) as Input[];
      expect(old.some((i) => i[2] === "dive")).toBe(true);
      const a = replayDown(run(seed), now), b = replayDown(run(seed), old);
      expect(JSON.stringify(b.result), `seed ${seed}`).toBe(JSON.stringify(live.result));
      expect(JSON.stringify(a.result), `seed ${seed}`).toBe(JSON.stringify(live.result));
      expect(where(b), `seed ${seed}`).toBe(where(a));
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
});
