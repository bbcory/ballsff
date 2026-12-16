/**
 * Jump In Tester (Agent HQ): plays a fixed batch of bot downs and prints the balance numbers as JSON,
 * checked against the same ranges src/lib/rebuild/play/play.test.ts holds. Run on every push to main by
 * .github/workflows/ci.yml, which posts the result to the app's Agent HQ (agent "balance").
 *   bun scripts/jump-balance/run.ts
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { rebuildPackUrl, type RebuildPack } from "../../src/lib/rebuild/pack";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { DEF_LOOKS, PASS_PLAYS, RUN_PLAYS } from "../../src/lib/rebuild/play/design";
import { runBot, type PlayResult } from "../../src/lib/rebuild/play/sim";
import { balanceReport } from "../../src/lib/agent-desks";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const save = newSave(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const passes: PlayResult[] = [];
const runs: PlayResult[] = [];
let seed = 1;
for (let o = 0; o < 32; o += 2) {
  for (const play of PASS_PLAYS) for (const look of DEF_LOOKS) passes.push(runBot({ off: L(o), def: L((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }));
  for (const play of RUN_PLAYS) for (const look of DEF_LOOKS) runs.push(runBot({ off: L(o), def: L((o + 7) % 32), play, look, los: 30, rng: makeRng(seed++) }));
}
const att = passes.filter((r) => r.kind !== "sack");
const done = att.filter((r) => r.kind === "pass");
const numbers = {
  cmp: done.length / att.length,
  ypa: done.reduce((s, r) => s + r.yards, 0) / att.length,
  int: att.filter((r) => r.kind === "int").length / att.length,
  sack: passes.filter((r) => r.kind === "sack").length / passes.length,
  ypc: runs.reduce((s, r) => s + r.yards, 0) / Math.max(1, runs.length),
  downs: passes.length + runs.length,
};
console.log(JSON.stringify(balanceReport(numbers, new Date().toISOString())));
