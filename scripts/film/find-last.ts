/** Career games whose very last play is a field goal right after his last down, and downs with a made one after them (for rec.html: g and k).   bun scripts/film/find-last.ts <QB|WR|RB> <take> <from> <to> */
import { readFileSync } from "node:fs";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { makeRng } from "../../src/lib/games/rng";
import { recAsk, recStep } from "./rec-ask";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "WR", take = "main.hands", from = "0", to = "40"] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
for (let g = Number(from); g < Number(to); g++) {
  const s = new CareerSession(recAsk(pack, pos, g, take), { rotate: true, kicks: true }) as any;
  s.arcade = [0, 0];
  const lit = (b: any) => (b ? ((s.heat = 1), (s.hotLeft = 0), s.takeOver() ? s.beat : b) : b), made: number[] = [];
  let n = 0;
  for (let b = lit(s.next()); b && n < 400; b = lit(s.next()), n++) {
    if (b.kick?.kind === "fg" && b.kick.good) made.push(n - 1);
    const d = b.down, w = { faked: -9 }, rng = makeRng(g * 100 + n);
    for (let i = 0; i < 2400 && !d.sim.result; i++) { if (d.sim.phase === "pre" && i > 5) d.sim.snap(); recStep(d, rng, w as any); d.step(); }
    s.done(d.report());
  }
  const k = s.lastKick;
  if (k) console.log(`LAST g=${g} k=${n - 1} ${k.ours ? "ours" : "theirs"} ${k.good ? "good" : "no good"} ${k.forWhat ?? "-"} ${k.left}s, final ${s.score.join("-")}`);
  else if (g < 4) console.log(`made fg g=${g} after downs ${made.slice(0, 4).join(",")} of ${n}, final ${s.score.join("-")}`);
}
process.exit(0);
