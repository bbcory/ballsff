/** Does getting open pay, with the corner who thinks and without him?   bun scripts/air/openpays.ts [drives] [rows] */
import { BITES } from "../../src/lib/park/football/two/bites";
import { drives } from "./two";
const N = Number(process.argv[2]) || 100, rows = (process.argv[3] ?? "0,2,4").split(",").map(Number), pc = (a: number, b: number) => String(Math.round((100 * a) / Math.max(1, b))).padStart(3);
for (const row of rows) for (const on of [false, true]) for (const who of ["good", "average", "random"] as const) {
  BITES.on = on;
  const best = new Map<object, number>(), at = new Map<object, number>();
  const { downs, ends } = drives("B", who, N, 0, (s) => { if (s.gone0 && s.phase !== "pre") { const f = s.freeBy(s.me); best.set(s, Math.max(best.get(s) ?? -9, f)); at.set(s, f); } }, (process.argv[4] ?? "calm") as never, row);
  const got = (s: (typeof downs)[number]) => s.wr === s.me && (s.end?.kind === "caught" || s.end?.kind === "saved"), mean = (m: Map<object, number>) => ([...m.values()].reduce((a, b) => a + b, 0) / m.size).toFixed(2);
  const to = downs.filter((s) => s.wr === s.me && !s.thrownAway), T = (lo: number, hi: number) => { const d = downs.filter((s) => (best.get(s) ?? 0) >= lo && (best.get(s) ?? 0) < hi); return `${pc(d.length, downs.length)}%: ${pc(d.filter(got).length, d.length)}`; };
  console.log(`pair ${row + 1} ${on ? "ON " : "off"} ${who.padEnd(7)} caught by him ${pc(downs.filter(got).length, downs.length)} | to him ${pc(to.length, downs.length)} caught of those ${pc(to.filter(got).length, to.length)} | td ${pc(ends.filter((d) => d.over === "touchdown").length, ends.length)} | fooled ${pc(downs.filter((s) => s.fooled).length, downs.length)} | most open ${mean(best)}, at the throw ${mean(at)} | by most open: <1.9 ${T(-99, 1.9)}  1.9-2.7 ${T(1.9, 2.7)}  >2.7 ${T(2.7, 99)} | thrown at ${(downs.reduce((a, s) => a + (s.passer.throws?.at ?? 0), 0) / downs.length).toFixed(2)}`);
}
