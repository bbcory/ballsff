import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newSave } from "@/lib/rebuild/season";
import { downsLeft } from "@/lib/rebuild/play/takes";
import { makeRng } from "@/lib/games/rng";
import { backGame } from "../../../../../scripts/gameday/takeover-down";
import { autoStep } from "./auto";

/* eslint-disable @typescript-eslint/no-explicit-any */
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
/** Lit on his first down, and then down after down; `pickAt`: on that one he picks it off. How many downs it was on. */
const lit = (pos: string, id: string, pickAt = 0, arcade = true) => {
  const s = backGame(save, id, 3, 90, pos) as any, rng = makeRng(5);
  if (!arcade) s.arcade = null;
  let on = 0, still = 0;
  for (let b = s.next(), n = 0; b && n < 40; b = s.next(), n++) {
    if (n === 0) (s.heat = 1), arcade ? s.takeOver() : s.light(), (b = s.beat);
    else if (s.hotLeft <= 0) break;
    on++;
    if (s.waitsOn) still++;
    const d = b.down, sim = d.sim;
    for (let i = 0; i < 2400 && !sim.result; i++) sim.phase === "pre" ? sim.snap() : autoStep(d, 0, rng), d.step();
    const r = d.report();
    r.result = { ...r.result, kind: on === pickAt ? "int" : "inc", by: on === pickAt ? s.me.id : null, td: false };
    s.done(r);
  }
  return { on, still, usual: s.sigs[0].downs, downs: s.downs };
};
describe("a takeover that is for one moment stays on for it", () => {
  it("the numbers: its usual downs always, then until it has come, never more than twice as long", () => {
    const run = (waits: boolean, at: number) => { let left = 5, n = 0, came = false; while (left > 0) (n++, (came ||= n === at), (left = downsLeft(left, n, 5, waits, came))); return n; };
    expect([run(false, 0), run(true, 0), run(true, 2), run(true, 5), run(true, 7)]).toEqual([5, 10, 5, 5, 7]);
  });
  it("Ball Hawk: no pick, twice its downs; a pick in time, its usual; a pick later, until then", () => {
    const u = lit("CB", "main.ball").usual;
    expect([lit("CB", "main.ball").on, lit("CB", "main.ball", 2).on, lit("CB", "main.ball", u + 2).on]).toEqual([2 * u, u, u + 2]);
    expect(lit("CB", "main.ball").still).toBe(u);
    expect(lit("CB", "main.ball", 2).downs.map((d: any) => !!d.came).slice(0, 3)).toEqual([false, true, true]);
  });
  it("one that isn't for a moment, and the old look: its usual downs", () => {
    const a = lit("CB", "main.man"), b = lit("CB", "main.ball", 0, false);
    expect([a.on, b.on]).toEqual([a.usual, b.usual]);
  });
});
