/** Downs worth filming for one takeover: how lonely its moment is and how long the play goes on.   bun scripts/film/find-take.ts <take id> <word> [WR|TE] [games] */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { recAsk, recStep } from "./rec-ask";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [take = "hot.yac", word = "take:spin:won", pos = "WR", games = "24"] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), out: any[] = [];
for (let g = 1; g <= Number(games); g++) {
  const s = new CareerSession(recAsk(pack, pos, g, take), { rotate: true }) as any;
  s.arcade = [0, 0];
  for (let b = s.next(), k = 0; b && k < 45; b = s.next(), k++) {
    [s.heat, s.hotLeft] = [1, 0];
    if (s.takeOver()) b = s.beat;
    const d = b.down, sim = d.sim, w: any = { faked: -9 }, rng = makeRng(g * 100 + k);
    let hit: any = null;
    for (let i = 0; i < 2400 && !sim.result; i++) {
      const was = sim.events.length;
      if (sim.phase === "pre" && i > 5) sim.snap();
      recStep(d, rng, w);
      d.step();
      if (!hit && sim.events.slice(was).some((e: string) => e.startsWith(word))) hit = { t: sim.t, near: sim.ents.filter((e: any) => e !== d.me && Math.hypot(e.x - d.me.x, e.y - d.me.y) < 4).length };
    }
    const r = sim.result;
    if (hit) out.push({ g, k, play: sim.o.play.id, at: +hit.t.toFixed(1), end: +sim.t.toFixed(1), near: hit.near, yards: r?.yards, mine: r?.kind === "pass" && r.target === "me-1" });
    s.done(d.report());
  }
}
console.log(`${out.length} downs of ${Number(games) * 45} at most with its moment, ${out.filter((x) => x.mine).length} of them his catch`);
console.log(out.filter((x) => (process.argv[6] || x.mine) && x.end < 5.6).sort((a, b) => a.near - b.near || b.end - b.at - (a.end - a.at)).slice(0, 10).map((x) => JSON.stringify(x)).join("\n"));
