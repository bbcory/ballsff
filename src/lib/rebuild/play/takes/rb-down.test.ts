import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../../depth";
import { newSave, rosterOf } from "../../season";
import { RUN_PLAYS } from "../design";
import { botStep, PlaySim } from "../sim";
import { RB, type RbTake } from "./rb";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const down = (seed: number, what?: RbTake) => {
  const off = L(6), make = (take?: object) => new PlaySim({ off, def: L(20), play: RUN_PLAYS[seed % RUN_PLAYS.length]!, look: "zone", los: 40, rng: makeRng(seed), ...take } as never);
  const by = make().runner?.id;
  return make(what && by ? { take: { by, what } } : {});
};
const play = (s: PlaySim, each = () => {}) => {
  s.snap();
  for (let i = 0; i < 1500 && !s.result; i++) (botStep(s), s.step(), each());
  return `${s.result?.kind} ${s.result?.yards} ${s.t.toFixed(3)}`;
};
describe("in a real down", () => {
  it("Sees It First only shows: two men at most, and the down comes out the same to the hundredth", () => {
    let most = 0, some = 0;
    for (let i = 0; i < 6; i++) {
      const s = down(i, "seer"), got = play(s, () => { const h = s.hunters(); most = Math.max(most, h.length); some += h.length ? 1 : 0; });
      expect(got).toBe(play(down(i)));
    }
    expect([most, some > 0]).toEqual([RB.seer.men, true]);
  });
  it("nobody else's down has ghosts in it", () => { const s = down(1); play(s, () => expect(s.hunters()).toEqual([])); });
});
