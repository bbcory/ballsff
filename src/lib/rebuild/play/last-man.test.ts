import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import { newSave, rosterOf } from "../season";
import { RUN_PLAYS } from "./design";
import { DEEP } from "./sight";
import { botStep, PlaySim } from "./sim";

afterEach(() => void (DEEP.honest = true));
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
/** Every run down: what came of it, and how often somebody is still in front of him eight yards on. */
const runs = (honest: boolean, rated: boolean) => {
  DEEP.honest = honest;
  const out: string[] = [];
  let through = 0, met = 0;
  for (let i = 0; i < 160; i++) {
    const o = { off: L(6), def: L(20), play: RUN_PLAYS[i % RUN_PLAYS.length]!, look: "zone", los: 30, rng: makeRng(i), arcade: { o: 0, d: 0 } };
    const by = new PlaySim(o as never).runner?.id, s = new PlaySim({ ...o, rng: makeRng(i), ...(rated ? { rated: by } : {}) } as never);
    let seen = false;
    s.snap();
    for (let k = 0; k < 1500 && !s.result; k++) {
      botStep(s);
      s.step();
      const c = s.carrier();
      if (!seen && c && c.id === by && c.y > 8) (seen = true), through++, (met += s.ents.some((e) => e.role.startsWith("S") && e.side === "d" && e.y > c.y + 1) ? 1 : 0);
    }
    out.push(`${s.result?.kind} ${s.result?.yards} ${s.t.toFixed(3)}`);
  }
  return { out, through, met: met / Math.max(1, through) };
};
describe("the last man stays over the top", () => {
  it("on a career player's own runs there is more often still a safety in front of him", () => {
    const [was, now] = [runs(false, true), runs(true, true)];
    expect(Math.min(was.through, now.through)).toBeGreaterThan(8);
    expect(now.met).toBeGreaterThan(was.met);
  }, 30_000);
  it("nobody else's runs change at all", () => expect(runs(true, false).out).toEqual(runs(false, false).out));
});
