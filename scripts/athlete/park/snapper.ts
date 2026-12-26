// Which way the snapper really goes when he slips out: bun scripts/athlete/park/snapper.ts
import { makeRng } from "@/lib/games/rng";
import { botStep } from "@/lib/rebuild/play/sim";
import { lineupOf, ParkDown } from "@/lib/park/football/down";
import { crew } from "@/lib/park/football/people";
import { playOf } from "@/lib/park/football/plays";
for (const id of ["flood", "cross"] as const) {
  let [l, r, straight, no] = [0, 0, 0, 0];
  for (let k = 0; k < 200; k++) {
    const d = new ParkDown({ off: lineupOf(crew("a", 5)), def: lineupOf(crew("b", 5)), play: playOf(id), look: k % 2 ? "man" : "zone", men: 5, count: 2, los: 30, rng: makeRng(k + 1), heat: { o: 0, d: 0 } });
    d.sim.snap();
    const e = d.sim.at("o", "TE");
    let g: [number, number][] = [];
    for (let i = 0; i < 400 && !d.sim.result && !g.length; i++) { botStep(d.sim); d.step(); if ((d as unknown as { out: boolean }).out) g = d.sim.guide(e); }
    if (!g.length) no++; else if (g.at(-1)![0] > g[0]![0] + 1) r++; else if (g.at(-1)![0] < g[0]![0] - 1) l++; else straight++;
  }
  console.log(`${id}: to the left ${l}, to the right ${r}, straight ${straight}, never out ${no} of 200`);
}
