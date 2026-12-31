/** Field goals by hand (lib/rebuild/play/kick-hand.ts handFg), counted: bun scripts/gameday/fg-hand-count.ts. The thumbs are assumed, nobody has measured one. */
import { handFg, strike } from "../../src/lib/rebuild/play/kick-hand";
import { seeded } from "../../src/lib/rebuild/ratings";
import { TUNE } from "../../src/lib/rebuild/sim";

const YARDS = [28, 33, 38, 43, 48, 52, 55, 57, 60], N = 20_000, pc = (x: number) => String(Math.round(x * 100)).padStart(4);
/** How far each scatters: to the side (of a full pull), how far he pulls and how that scatters, and in time (seconds). */
// (The first two are kick-hand.test.ts's.)
const THUMBS = { "very good": [0.085, 0.95, 0.03, 0.035], ordinary: [0.11, 0.95, 0.05, 0.055], sloppy: [0.22, 0.85, 0.12, 0.1] } as const;
console.log("yards".padEnd(16), YARDS.map((d) => String(d).padStart(4)).join(""));
for (const r of [70, 80, 90]) {
  console.log(`${r} computer`.padEnd(16), YARDS.map((d) => pc(1 / (1 + Math.exp(-(TUNE.fgCenter + (r - 80) * 0.4 - d) / TUNE.fgScale)))).join(""));
  for (const [who, [side, far, spread, time]] of Object.entries(THUMBS)) {
    const g = seeded(4711);
    console.log(`${r} ${who}`.padEnd(16), YARDS.map((d) => {
      let good = 0;
      for (let i = 0; i < N; i++) if (handFg(d, r, r, strike({ x: Math.max(-1, Math.min(1, g.normal() * side)), y: Math.max(0.25, Math.min(1, far + g.normal() * spread)), late: Math.min(0.15, g.normal() * time) })).good) good++;
      return pc(good / N);
    }).join(""));
  }
}
