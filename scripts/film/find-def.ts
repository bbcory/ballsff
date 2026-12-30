/** Downs worth filming for a defender's takeover: when its picture lights up and how long the play is.   bun scripts/film/find-def.ts <LB|S|CB|EDGE|RB> <slice, hot.mind> [games=6] [from=1] */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { defStep, handOf, lit, madeAsk, watcher } from "./def-step";
import { takeOf } from "../../src/lib/rebuild/play/takes";
const [pos = "LB", take = "hot.mind", games = "6", from = "1"] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), out: any[] = [];
const own = takeOf(pos as never, take);
let downs = 0;
for (let g = Number(from); g < Number(from) + Number(games); g++) {
  const s = new CareerSession(madeAsk(pack, pos, g, take), { rotate: true }) as any;
  s.arcade = [0, 0];
  for (let b = lit(s, s.next()), k = 0; b && k < 40; k++) {
    const card = s.hotLeft >= 8, d = b.down, sim = d.sim, h = handOf(d, g, k, take), w = watcher(d);
    downs++;
    for (let i = 0; i < 2400 && !sim.result; i++) defStep(d, h), d.step(), w.look(), own === "daylight" && sim.lane && sim.phase === "run" && !w.at.length && w.at.push(+sim.t.toFixed(2));
    const r = sim.result, near = sim.ents.filter((e: any) => e !== d.me && Math.hypot(e.x - d.me.x, e.y - d.me.y) < 4).length;
    if (w.at.length && !card && sim.o.take?.what === own) out.push({ g, k, at: w.at, end: +sim.t.toFixed(1), run: sim.o.play.kind === "run", kind: r?.kind, yards: r?.yards, mine: r?.by === "me-1", near });
    s.done(d.report());
    b = s.next();
    if (b) b = lit(s, b);
  }
}
console.log(`${pos} ${take} (${own}): ${out.length} of ${downs} downs show it`);
console.log(out.sort((a, b) => Number(b.mine) - Number(a.mine) || a.near - b.near || a.end - b.end).slice(0, 8).map((x) => JSON.stringify(x)).join("\n"));
// (LIST=1: one line for a film list instead: name, who, slice, game, down, and the first and last picture around its moment.)
if (process.env["LIST"]) { const fit = out.filter((x) => x.at[0] < 3.4 && x.at[0] < x.end + 0.1), b = fit.find((x) => x.at[0] > 0.3 && x.near > 1) ?? fit[0] ?? out[0]; if (b) console.log("LIST", own, pos, take, b.g, b.k, Math.round(19 + b.at[0] * 30), Math.round(58 + b.at[0] * 30)); }
