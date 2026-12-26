/** Free football, version 2: do catches stick, what does DIVE get that JUMP doesn't, what does timing decide against a corner.   bun scripts/air/v2.ts */
import { makeRng } from "../../src/lib/games/rng";
import { ORDER, THROWS, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { one } from "./feel";
const N = 40, got = (k?: string) => k === "caught" || k === "saved";
const K = Object.keys(THROWS) as Throw[];
console.log("ALONE, by the moment of the press (a jump's top on the ball = 0), out of 100; and how often it was off his hands");
const T = [-0.35, -0.25, -0.15, 0, 0.15, 0.25, 0.3];
for (const [off, name] of [[0, "right under it"], [0.5, "half a yard off"], [1, "a yard off"]] as const) for (const kind of ["deep", "fade", "shoulder", "short"] as const) {
  let bad = 0;
  const row = T.map((late) => { let n = 0; for (let i = 0; i < N; i++) { const r = makeRng(i * 3 + 1), s = one("alone", kind, i + 1, 0.36 - late, 0.35 + (r.next() * 2 - 1) * off, 0.5); if (got(s.end?.kind)) n++; if (s.free.events.some((e) => /:(off|bobble)$/.test(e))) bad++; } return `${late}: ${Math.round((100 * n) / N)}`; });
  console.log(`  ${name.padEnd(16)} ${kind.padEnd(9)} ${row.join("  ")} | off his hands ${bad}`);
}
console.log("\nWHAT GETS IT, alone, best of any press (0.5 to 0.1 before): running, JUMP, DIVE, DIVE out of a jump");
for (const kind of K) console.log(`  ${kind.padEnd(9)}`, ([[null, "run"], ["jump", "jump"], ["dive", "dive"], ["both", "jump+dive"]] as const).map(([m, name]) => { let top = 0; for (const p of m ? [0.7, 0.6, 0.5, 0.4, 0.3, 0.2, 0.1] : [0]) { let n = 0; for (let i = 0; i < N; i++) if (got(one("alone", kind, i + 1, m ? p : null, 0, 0.5, undefined, m ?? undefined).end?.kind)) n++; top = Math.max(top, n); } return `${name} ${Math.round((100 * top) / N)}`; }).join("  "));
console.log(`  of ${ORDER.length} balls alone ${ORDER.filter((k) => THROWS[k].past).length} need a dive (and ${ORDER.filter((k) => k === "low").length} low)`);
console.log("\nWITH A CORNER: caught (and saved after a bobble), by the press");
for (const level of [0.1, 0.5, 0.9]) console.log(`  corner ${level}: `, [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((late) => { let [n, b] = [0, 0]; for (let i = 0; i < 80; i++) { const s = one("covered", (["deep", "fade", "shoulder", "short"] as const)[i % 4]!, i + 1, 0.36 - late, 0.35, level); if (s.end?.kind === "caught") n++; if (s.end?.kind === "saved") b++; } return `${late}: ${Math.round((100 * n) / 80)}+${Math.round((100 * b) / 80)}`; }).join("  "));
