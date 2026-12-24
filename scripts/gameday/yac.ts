/** What a computer receiver does after the catch, with and without his own instincts: bun scripts/gameday/yac.ts */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { DEF_LOOKS, PASS_PLAYS } from "../../src/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "../../src/lib/rebuild/play/sim";
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
for (const smart of [false, true]) {
  let [n, yac, oob, td, big, yds, all] = [0, 0, 0, 0, 0, 0, 0]; let seed = 1;
  for (let o = 0; o < 32; o += 3) for (const play of PASS_PLAYS.filter((p) => !p.form)) for (const look of DEF_LOOKS) {
    const s = new PlaySim({ off: L(o), def: L((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }); s.snap(); let at: number | null = null;
    for (let i = 0; i < 60 * 14 && !s.result; i++) { if (smart && at !== null) cpuCarry(s); else botStep(s); s.step(); if (at === null && s.phase === "run" && s.ball.held !== s.qb.id) at = s.carrier()?.y ?? 0; }
    all++; yds += s.result?.kind === "pass" ? s.result.yards : 0;
    if (s.result?.kind === "pass" && at !== null) { n++; yac += s.result.yards - at; oob += +(s.result.note === "Out of bounds"); td += +s.result.td; big += +(s.result.yards - at > 10); }
  }
  console.log(smart ? "his own instincts" : "as he was      ", `${n} catches, ${(yac / n).toFixed(1)} after the catch, out of bounds ${((oob / n) * 100).toFixed(0)}%, 10+ after ${((big / n) * 100).toFixed(0)}%, TD ${td}, ${(yds / all).toFixed(1)} a throw`);
}
