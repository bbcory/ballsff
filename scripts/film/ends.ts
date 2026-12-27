/** How often he is out there when it ends, and which games end how: bun scripts/film/ends.ts <games> [moments|full] [POS,POS] */
import { readFileSync } from "node:fs";
import { autoStep } from "../../src/lib/career/nfl/engine/auto";
import { CareerSession } from "../../src/lib/career/nfl/engine/session";
import { makeRng } from "../../src/lib/games/rng";
import { footAsk } from "./ask";
const [games = "6", mode = "moments", list = "QB,RB,WR,TE,EDGE,LB,CB,S"] = process.argv.slice(2), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
for (const pos of list.split(",")) {
  let out = 0;
  const say: string[] = [], why: Record<string, number> = {};
  for (let seed = 1; seed <= Number(games); seed++) {
    const g = new CareerSession(footAsk(pack, pos, seed, mode as "full"), { rotate: true }), rng = makeRng(seed + 1);
    g.arcade = [0, 0];
    let n = 0;
    for (let b = g.next(); b; b = g.next()) {
      const d = b.down;
      for (let i = 0; i < 2400 && !d.sim.result; i++) {
        if (d.sim.phase === "pre") d.sim.snap();
        else autoStep(d, 0.7, rng);
        d.step();
      }
      const r = d.report();
      g.done(r), n++;
      if (!g.over) continue;
      if (g.outThere) out++, say.push(`seed ${seed}: ${n} downs, ${g.score.join("-")}, ${r.result.kind}${r.result.td ? " TD" : ""}`);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      else { const x = g as any, k = x.out.n ? "somebody was on for him" : x.game.plays.slice(x.from).find((p: { o: number; k: string }) => p.k !== "end" && p.o !== (x.job === "def" ? 1 - x.side : x.side)) ? "the other unit" : "a kick"; why[k] = (why[k] ?? 0) + 1; }
    }
  }
  console.log(`${pos} ${mode}: out there at the end in ${out} of ${games} ${JSON.stringify(why)} | ${say.join(" | ")}`);
}
