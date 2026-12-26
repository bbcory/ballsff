/**
 * Person against person: what happens to each light a defender is shown, and what the trip is worth afterwards, for an average player, the
 * same one noticing as much as a good one, and the same one reacting as fast. bun scripts/gameday/why-notice.ts (under 15 seconds)
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { cueFor } from "../../src/lib/rebuild/nba/play/arcade";
import { PERSON, WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const base = { ...PERSON.ordinary }; const P = PERSON as any;
for (const [name, more] of [["average", {}], ["average, notices 92%", { sees: 0.92 }], ["average, reacts in 260 ms", { react: 15.6, sd: 1.5, least: 13.2 }]] as const) {
  P.ordinary = { ...base, ...more };
  const c: Record<string, number> = {}; const add = (k: string, v = 1) => (c[k] = (c[k] ?? 0) + v); let pts = 0, trips = 0;
  // Points on the rest of the trip after what he did with his first light of it.
  const after: Record<string, [number, number]> = {};
  for (let g = 0; g < 14; g++) {
    const sim = new HoopSim({ seed: g + 1, off: [], teams: [ros(g), ros(g)] as any, mode: "game", quarter: 4, human: [true, true], arcade: {} });
    const D: any = g & 1; let first = ""; let from = 0; let lit = "";
    const flush = () => { if (first) { const a = (after[first] ??= [0, 0]); a[0]++; a[1] += sim.score[1 - D]! - from; } first = ""; };
    const press = (k: "steal" | "contest") => { const f = (sim as any)[k].bind(sim); (sim as any)[k] = (t: any) => { if (t === D && sim.phase === "live" && sim.offTeam !== D) { const d = sim.ents[sim.ctrl[1]]!; const q = cueFor(sim, d); const l = k === "steal" ? q.steal : q.big; const free = d.stun <= 0 && d.jump <= 0 && (k !== "steal" || d.rcd <= 0); const what = !free ? "ignored" : l === 2 ? "on gold" : l === 1 ? "on green" : "too late, light gone"; add(what); if (!first && free) first = what; } f(t); }; };
    press("steal"); press("contest");
    const a = new WholeThumb(sim, D, makeRng(g * 9 + 1), "slower", "ordinary"), b = new WholeThumb(sim, (1 - D) as any, makeRng(g * 9 + 2), "sharp", "sharp"); a.steers = b.steers = true;
    let key = "";
    while (sim.phase !== "final") { a.press(); b.press(); sim.step(); const now = `${sim.trips}${sim.offTeam}`; if (now !== key) { flush(); key = now; from = sim.score[1 - D]!; if (sim.offTeam !== D) trips++; }
      if (sim.offTeam !== D && sim.phase === "live") { const d = sim.ents[sim.ctrl[1]]!; const q = cueFor(sim, d); if ((q.steal === 2 || q.big === 2) && q.id !== lit) (lit = q.id), add("lights"); } }
    pts += sim.score[1 - D]!;
  }
  const L = c["lights"]!;
  console.log(`${name}: gives up ${(pts / trips).toFixed(2)} a trip · of 100 gold lights he presses on gold ${((100 * (c["on gold"] ?? 0)) / L).toFixed(0)}, too late ${((100 * (c["too late, light gone"] ?? 0)) / L).toFixed(0)}, on green ${((100 * (c["on green"] ?? 0)) / L).toFixed(0)}, ignored ${((100 * (c["ignored"] ?? 0)) / L).toFixed(0)}`);
  console.log("   points on trips by what his first press was: " + Object.entries(after).map(([k, [n, p]]) => `${k} ${(p / n).toFixed(2)} (${n})`).join(" · "));
}
