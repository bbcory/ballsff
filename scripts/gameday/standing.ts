/** Tip-off, and the person touches nothing: what do the other four do? bun scripts/gameday/standing.ts [seed] */
import { readFileSync } from "node:fs";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
const s = new HoopSim({ seed: Number(process.argv[2] ?? 1), off: [], teams: [ros(3), ros(12)] as any, mode: "game", quarter: 4, human: [true, false], arcade: { flow: true, plays: true, stunts: true } });
const h0 = s.ball.holder;
for (let k = 0; k < 720 && s.offTeam === 0; k++) {
  if (k % 30 === 0) { const h = s.ents[s.ball.holder]; const d = h && s.ents[h.man]; console.log((k / 60).toFixed(1).padStart(4), `ball ${h?.x.toFixed(0)},${h?.y.toFixed(0)} held ${s.arc!.held}${s.arc!.setUp === s.trips ? " SET" : ""} his man ${d?.x.toFixed(0)},${d?.y.toFixed(0)} |`, s.side(0).filter((e) => e.i !== h0).map((e) => `${e.pl.p} ${e.x.toFixed(0)},${e.y.toFixed(0)}${e.cut ? " cut" : ""} (${Math.hypot(e.vx, e.vy).toFixed(0)})`).join("  ")); }
  s.step();
}
