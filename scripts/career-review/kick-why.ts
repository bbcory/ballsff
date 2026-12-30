/** Fourth downs of single games with the coach's kicks and without: how many were his to play, what the coach's rule said to each, how many kicks there were.   bun scripts/career-review/kick-why.ts [WR,QB] [games] */
import { readFileSync } from "node:fs";
import { autoDown } from "@/lib/career/nfl/engine/auto";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { makeRng } from "@/lib/games/rng";
import { footAsk } from "../film/ask";
/* eslint-disable @typescript-eslint/no-explicit-any */
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
for (const pos of (process.argv[2] ?? "WR,QB").split(","))
  for (let n = 1; n <= Number(process.argv[3] ?? 4); n++)
    for (const kicks of [false, true]) {
      const s = new CareerSession(footAsk(pack, pos, n, "full"), { kicks }) as any, rng = makeRng(n), said: string[] = [];
      s.arcade = [0, 0];
      let his = 0;
      for (let b = s.next(), i = 0; b && i < 300; b = s.next(), i++) {
        his++;
        if (b.q.down === 4) { const was = s.game.rng; s.game.rng = makeRng(1); said.push(`${b.q.togo}@${b.q.yl} ${s.game.fourthDown()}`); s.game.rng = was; }
        s.done(autoDown(b.down, 0.6, rng));
      }
      const of = (k: RegExp) => s.game.plays.filter((p: any) => k.test(p.k)).length;
      console.log(`WHY ${pos} ${n} ${kicks ? "kicks" : "as it was"}: his downs ${his}, his fourths [${said.join(", ")}], punts ${of(/^punt$/)}, field goals ${of(/^fgx?$/)}, plays ${s.game.plays.length}, ${s.score.join("-")}`);
    }
process.exit(0);
