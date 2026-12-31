/** How football games end when the computer coaches both: every last two minutes that was close, and what no coach would have done. Counts only. bun scripts/career-review/endings.ts [games 600] [show 0] */
import { readFileSync } from "node:fs";
import { Game } from "@/lib/rebuild/sim";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { c, watch } from "./endings-watch";
import { makeRng } from "@/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [n = "600", show = "0"] = process.argv.slice(2), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3) as any;
const L = (i: number) => { const r = rosterOf(save, i) as any; return lineupFrom(autoDepth(r), r); };
for (let g = 0; g < Number(n); g++) {
  const game = new Game(L(g % 32), L((g * 7 + 9) % 32), makeRng(g * 13 + 1), { keepPlays: true } as any) as any, tell = watch(game);
  game.advance();
  tell(Number(show), String(g));
}
console.log(JSON.stringify(c, null, 1));
