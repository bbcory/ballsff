/**
 * The ball taken off somebody, to listen to: on the street, then on boards. A dribble, then it is stripped; a dribble, then his pass is picked off. Twice each.
 *   bun scripts/sound/steals.ts <wav>
 */
import { writeFileSync } from "node:fs";
import { dice, make } from "../../src/components/rebuild/gameday/audio/bodies";
import type { Cue } from "../../src/components/rebuild/gameday/audio/ear";
import { mixdown, wav } from "./tape";

const cues: Cue[] = [], roll = dice(31);
const c = (id: Cue["id"], at: number, vol: number, take: number) => cues.push({ id, take, vol, pan: 0, rate: 1 + (roll() - 0.5) * 0.06, at });
let at = 0.2;
for (const floor of ["stone", "wood"] as const)
  for (const [k, id] of (["taken", "pickedOff", "taken", "pickedOff"] as const).entries()) {
    for (let i = 0; i < 4; i++, at += 0.42) c(`${floor}Soft`, at, 0.26, i % 3);
    // (A strip in the middle of a dribble; a pass is on its way for a moment first.)
    const t = id === "taken" ? at - 0.16 : at + 0.2;
    c(id, t, 0.6, k % 3);
    console.log(`${t.toFixed(1)} s ${floor}: ${id === "taken" ? "stripped" : "picked off"}`);
    at += 1.2;
  }
writeFileSync(process.argv[2]!, wav(mixdown(cues, Math.ceil(at), make, "cage")));
