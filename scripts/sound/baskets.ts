/**
 * Every kind of basket, one after another, as the ear decides them (audio/hoops.ts): to listen to.
 *   bun scripts/sound/baskets.ts <wav> [cage|shore|arena]
 */
import { writeFileSync } from "node:fs";
import { dice, make } from "../../src/components/rebuild/gameday/audio/bodies";
import type { Cue, Venue } from "../../src/components/rebuild/gameday/audio/ear";
import { HoopEar } from "../../src/components/rebuild/gameday/audio/hoops";
import { mixdown, wav } from "./tape";

const [out, venue = "cage"] = process.argv.slice(2) as [string, Venue?];
const ear = new HoopEar(venue, dice(8)), cues: Cue[] = [];
const ents = Array.from({ length: 6 }, (_, i) => ({ i, x: 25, y: 10, vx: 0, vy: 0, z: 0, mv: 0, team: i < 3 ? 0 : 1, side: i < 3 ? 0 : 1, shot: null as { kind: string } | null }));
const sim = { ents, mode: "half", game: true, ...(venue === "arena" ? {} : { park: {} }), score: [0, 0], q: 1, n: 0, ball: { state: "held", holder: 0, x: 25, y: 10 } };
const basket = { k: "make", e: 0, pts: 2, swish: true, kind: "jumper", grade: "good" };
const scenes: [string, number, [number, object][]][] = [
  ["a layup", 2, [[0, { ...basket, kind: "layup" }]]],
  ["a jumper, nothing but net", 2, [[0, basket]]],
  ["a jumper that rolls in", 2.2, [[0, { ...basket, swish: false }]]],
  ["a perfect three", 3.2, [[-0.9, { k: "release", e: 0, err: 0 }], [0, { ...basket, pts: 3, grade: "perfect" }]]],
  ["a dunk", 2.8, [[0, { ...basket, kind: "dunk", swish: false }]]],
  ["a dunk over somebody", 5.2, [[-0.25, { k: "down", e: 4, by: 0, how: "flat", dx: 0, dy: 1, T: 60 }], [0, { ...basket, kind: "dunk", swish: false }]]],
];
let at = 1;
for (const [name, long, evs] of scenes) {
  const from = cues.length;
  for (const [late, ev] of evs) {
    ear.now = at + late;
    ents[0]!.shot = "k" in ev && ev.k === "down" ? { kind: "dunk" } : null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ear.events(sim as any, [{ n: Math.round((at + late) * 60), ...ev } as any]);
    cues.push(...ear.take());
  }
  console.log(`${at.toFixed(1)} s ${name}: ${cues.slice(from).map((c) => `${(c.at - at).toFixed(2)} ${c.id} ${c.vol.toFixed(2)}`).join(" | ")}`);
  at += long;
}
writeFileSync(out, wav(mixdown(cues, Math.ceil(at), make, venue)));
