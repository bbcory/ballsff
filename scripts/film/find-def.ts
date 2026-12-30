/** Downs worth filming for a defender's takeover: when its picture lights up and how long the play is.   bun scripts/film/find-def.ts <LB|S|CB|EDGE> <slice, hot.mind> [games=6] [from=1] */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { defStep, handOf, lit, watcher } from "./def-step";
import { recAsk } from "./rec-ask";
const [pos = "LB", take = "hot.mind", games = "6", from = "1"] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), out: any[] = [];
let downs = 0, what = "";
for (let g = Number(from); g < Number(from) + Number(games); g++) {
  const s = new CareerSession(recAsk(pack, pos, g, take), { rotate: true }) as any;
  s.arcade = [0, 0];
  for (let b = lit(s, s.next()), k = 0; b && k < 40; k++) {
    const card = s.hotLeft >= 8, d = b.down, sim = d.sim, h = handOf(d, g, k), w = watcher(d);
    downs++, (what ||= sim.o.take?.what ?? "");
    for (let i = 0; i < 2400 && !sim.result; i++) defStep(d, h), d.step(), w.look();
    const r = sim.result, near = sim.ents.filter((e: any) => e !== d.me && Math.hypot(e.x - d.me.x, e.y - d.me.y) < 4).length;
    if (w.at.length && !card) out.push({ g, k, at: w.at, end: +sim.t.toFixed(1), run: sim.o.play.kind === "run", kind: r?.kind, yards: r?.yards, mine: r?.by === "me-1", near });
    s.done(d.report());
    b = s.next();
    if (b) b = lit(s, b);
  }
}
console.log(`${pos} ${take} (${what}): ${out.length} of ${downs} downs show it`);
console.log(out.sort((a, b) => Number(b.mine) - Number(a.mine) || a.near - b.near || a.end - b.end).slice(0, 8).map((x) => JSON.stringify(x)).join("\n"));
