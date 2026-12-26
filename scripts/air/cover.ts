/** Free football, You cover: what stops the ball, by where the corner goes (yards in front of the ring, toward the passer), by his thumb, and by how good the receiver is.   bun scripts/air/cover.ts */
import { makeRng } from "../../src/lib/games/rng";
import { one } from "./feel";
const KINDS = ["deep", "fade", "shoulder", "short"] as const;
const run = (front: number, sd: number, level: number, press = 0.38, n = 240) => { let [p, a] = [0, 0]; for (let i = 0; i < n; i++) { const q = makeRng(i * 5 + 3), s = one("corner", KINDS[i % 4]!, i + 1, Math.max(0.02, press + q.normal() * sd), front + q.normal() * sd * 3, level); if (s.end?.kind === "picked") p++; else if (s.end && !["caught", "saved"].includes(s.end.kind)) a++; } return `picked ${String(Math.round((100 * p) / n)).padStart(2)} away ${String(Math.round((100 * a) / n)).padStart(2)}`; };
for (const front of [0, 0.6, 1.2, 1.8]) console.log(`stands ${front} in front:`, [0.3, 0.38, 0.46, 0.54].map((p) => `press ${p}: ${run(front, 0.02, 0.3, p)}`).join(" | "));
for (const [who, sd] of [["good", 0.06], ["average", 0.13], ["first time", 0.24]] as const) console.log(who.padEnd(11), [0.1, 0.3, 0.5, 0.9].map((l) => `receiver ${l}: ${run(1.2, sd, l, 0.42)}`).join(" | "));
