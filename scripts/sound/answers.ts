/**
 * The five things the street's people answer by name, each twice (two takes), as loud as in the game, to listen to.
 *   bun scripts/sound/answers.ts <wav>
 */
import { writeFileSync } from "node:fs";
import { dice, make, RATE, type SoundId } from "../../src/components/rebuild/gameday/audio/bodies";
import { Ear, type Cue } from "../../src/components/rebuild/gameday/audio/ear";
import { mixdown, wav } from "./tape";

const list: [string, SoundId, number][] = [["sack", "sackOhh", 0.5], ["deep ball", "bombWhoa", 0.55], ["block", "blockNo", 0.48], ["ankles", "anklesOoh", 0.5], ["poster", "posterRoar", 0.6]];
const ear = new Ear("cage", dice(5)), cues: Cue[] = [];
let at = 0.5;
for (const [name, id, vol] of list)
  for (let k = 0; k < 2; k++) {
    console.log(`${at.toFixed(1)} s ${name}`);
    ear.now = at;
    ear.say(id, vol);
    cues.push(...ear.take());
    at += make(id, 0).length / RATE + 0.8;
  }
writeFileSync(process.argv[2]!, wav(mixdown(cues, Math.ceil(at), make, "cage")));
