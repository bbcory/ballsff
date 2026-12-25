// Is there one middle pose for each arm joint that no arcade move ever turns half a turn away from? Prints the best, and how far the worst is.
import { readFileSync, readdirSync } from "node:fs";
import { BONES } from "../../../src/components/rebuild/athlete/athlete-data";
import { ARCADE, ARCADE_FILE } from "../../../src/components/rebuild/athlete/arcade-moves-data";
import { openMove, readPack } from "../../../src/components/rebuild/athlete/packs";
const DIR = new URL("../../../public/rebuild-data/athlete/", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const cut = (f: string) => { const b = readFileSync(DIR + f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const S = BONES.length * 4 + 4, raw = new Int16Array(cut(`arcade-moves-${ARCADE_FILE}.bin`));
const clips: [string, number, number, Int16Array][] = Object.entries(ARCADE).map(([k, c]) => [k, c.n, c.o, raw]);
for (const f of readdirSync(DIR).filter((x) => /^pack-nba/.test(x))) { const p = readPack(cut(f)); for (const [k, r] of Object.entries(p.moves)) { const m = openMove(p, r); clips.push([k, m.n, 0, m.A]); } }
for (const j of ["clav", "arm", "fore", "twist", "hand"]) {
  // Both sides at once: the left one turned over.
  const Q: [number[], string][] = [];
  for (const [s, f] of [["p", 1], ["n", -1]] as const) { const b = BONES.indexOf((j + s) as never) * 4; for (const [k, n, o, A] of clips) for (let i = 0; i < n; i += 2) { const a = o + i * S + b; Q.push([[A[a]! / 32767, (f * A[a + 1]!) / 32767, (f * A[a + 2]!) / 32767, A[a + 3]! / 32767], k]); } }
  let m = [0, 0, 0, 1];
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]! + a[3]! * b[3]!;
  let best = m, most = -1;
  for (let go = 0; go < 3000; go++) {
    let least = 2, w = Q[0]![0];
    for (const [q] of Q) { const d = Math.abs(dot(q, m)); if (d < least) [least, w] = [d, q]; }
    if (least > most) [most, best] = [least, m];
    const g = (dot(w, m) < 0 ? -1 : 1) * (0.4 / (1 + go * 0.05));
    m = m.map((x, i) => x + w[i]! * g); const l = Math.hypot(...m); m = m.map((x) => x / l);
  }
  const far = new Map<string, number>(); for (const [q, k] of Q) { const a = (2 * Math.acos(Math.min(1, Math.abs(dot(q, best)))) * 180) / Math.PI; if (a > (far.get(k) ?? 0)) far.set(k, a); }
  console.log(j, best.map((x) => +x.toFixed(4)), [...far].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, a]) => `${k} ${a.toFixed(0)}`).join(", "));
}
