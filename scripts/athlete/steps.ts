// Does he actually cover the ground with his feet? bun scripts/athlete/steps.ts
// For each speed and direction: how fast the recording he picked is really going, how much a planted foot would slide
// (heights a second, before the foot is pinned), and how often he jumps to another recording.
import { readFileSync, readdirSync } from "node:fs";
import { Matcher, setLibrary } from "@/components/rebuild/athlete/match";
const dir = new URL("../../public/rebuild-data/athlete/", import.meta.url).pathname;
const f = readFileSync(dir + readdirSync(dir).find((n) => n.startsWith("match"))!);
let t0 = performance.now();
setLibrary(new Int16Array(f.buffer, f.byteOffset, f.byteLength / 2).slice());
console.log("library ready in", Math.round(performance.now() - t0), "ms");
for (const [name, hip, ball] of [["easy", 0.547, false], ["ball", 0.49, true], ["low", 0.435, false], ["low back", 0.475, false]] as const) {
  console.log(`\n${name}: speed wanted -> forward/left speed of the recording (jumps a second)`);
  for (const deg of [0, 45, 90, 135, 180]) {
    let line = String(deg).padStart(4);
    for (const v of [0.3, 0.5, 0.8, 1.2, 1.7, 2.4, 3.4]) {
      const m = new Matcher(0.3) as any;
      const [vl, vf] = [Math.sin((deg * Math.PI) / 180) * v, Math.cos((deg * Math.PI) / 180) * v];
      let [x, z, j, n] = [0, 0, 0, 0];
      let was = -1;
      for (let i = 0; i < 360; i++) {
        m.step({ dt: 1 / 60, vl, vf, al: 0, af: 0, turn: 0, rate: 10, hip, ball, snap: i === 0, ...(ball ? { hand: m.ballCode < 0 ? -1 : 1, loose: Math.abs(m.ballCode) >= 2000 ? -1 : Math.abs(m.ballCode) / 1000, safe: 1 } : {}) });
        if (was >= 0 && (m.i < was || m.i > was + 3)) j++;
        was = m.i;
        if (i < 60) continue;
        const r = m.going();
        x += r[0]; z += r[1]; n++;
      }
      line += `  ${v}: ${(z / n).toFixed(2)}/${(x / n).toFixed(2)} (${(j / 6).toFixed(1)})`;
    }
    console.log(line);
  }
}
const ms: Matcher[] = Array.from({ length: 22 }, (_, i) => new Matcher(i / 22));
t0 = performance.now();
for (let i = 0; i < 600; i++) ms.forEach((m, k) => m.step({ dt: 1 / 60, vl: Math.sin(i / 50 + k), vf: 2 * Math.cos(i / 80 + k), al: 0, af: 0, turn: 0, rate: 10, hip: 0.53, ball: false, snap: false }));
console.log("\n22 players:", ((performance.now() - t0) / 600).toFixed(2), "ms a frame");
