/** Kickoffs by hand (lib/rebuild/play/kick-hand.ts kickoff, handOnside) against the kicker: bun scripts/gameday/kickoff-hand-count.ts. The thumbs are kick-hand.test.ts's, assumed. */
import { handOnside, kickoff, strike } from "../../src/lib/rebuild/play/kick-hand";
import { seeded } from "../../src/lib/rebuild/ratings";
import { TUNE } from "../../src/lib/rebuild/sim";

const N = 20_000, g = seeded(7), cl = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const THUMBS = { perfect: [0, 0, 0], "very good": [0.085, 0.035, 0.03], ordinary: [0.11, 0.055, 0.05] } as const;
const pull = (t: readonly [number, number, number], y: number) => strike({ x: g.normal() * t[0], y: cl(y + g.normal() * t[2], 0.25, 1), late: g.normal() * t[1] });
for (const leg of [70, 80, 90]) {
  let sum = 0;
  for (let i = 0; i < N; i++) sum += g.next() > TUNE.touchback + (leg - 80) * 0.006 ? Math.round(cl(20 + g.normal() * 7 + g.next() * 8, 8, 60)) : 35;
  console.log(`leg ${leg}: with the kicker they start at the ${(sum / N).toFixed(1)}`);
  for (const [who, t] of Object.entries(THUMBS)) {
    const at = (way: "deep" | "squib", y: number) => { let s = 0; for (let i = 0; i < N; i++) s += kickoff(way, leg, pull(t, y)).theirs; return s / N; };
    const best = Array.from({ length: 18 }, (_, i) => 0.66 + i * 0.02).map((y) => [at("deep", y), y] as const).sort((a, b) => a[0] - b[0])[0]!;
    console.log(`  ${who.padEnd(10)} all the way ${at("deep", 0.97).toFixed(1)} | best ${best[0].toFixed(1)} at ${Math.round(best[1] * 100)} % | squib ${at("squib", 0.95).toFixed(1)}`);
  }
}
for (const [who, t] of Object.entries(THUMBS)) { let n = 0; for (let i = 0; i < N; i++) if (handOnside(pull(t, 0.517))) n++; console.log(`onside ${who}: ${Math.round((n / N) * 100)} % (the kicker 10 %)`); }
