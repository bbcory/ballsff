/**
 * The street's small life, one after another, to listen to (each twice, two kinds): dog, chalk, steam, hand truck, box, busker.
 *   bun scripts/city/life-listen.ts <wav>
 */
import { writeFileSync } from "node:fs";
import { dice, RATE } from "../../src/components/rebuild/gameday/audio/bodies";
import { wav } from "../sound/tape";
import * as M from "./corner-makers";

const list = [["dog", M.dog, 0.6], ["chalk", M.chalk, 0.3], ["steam", M.steam, 0.4], ["hand truck", M.truck, 0.5], ["box", M.box, 0.6], ["busker", M.busker, 0.45], ["shop door", M.door, 0.5], ["hangers", M.hanger, 0.35], ["putting it on", M.cloth, 0.35]] as const;
const parts: Float32Array[] = [];
let t = 0;
for (const [name, m, vol] of list)
  for (const seed of [3, 8]) {
    const g = m(dice(seed));
    let s = g.next();
    while (!s.done) s = g.next();
    let top = 0;
    for (const v of s.value) top = Math.max(top, Math.abs(v));
    parts.push(s.value.map((v) => (v / top) * vol), new Float32Array(Math.round(RATE * 0.7)));
    console.log(`${(t / RATE).toFixed(1)} s ${name}`);
    t += s.value.length + Math.round(RATE * 0.7);
  }
const all = new Float32Array(t);
let at = 0;
for (const p of parts) all.set(p, at), (at += p.length);
writeFileSync(process.argv[2]!, wav(all));
