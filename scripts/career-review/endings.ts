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
const T = { games: 0, p1: 0, p2: 0, ot: 0, home: 0, tie: 0, fgHalf: 0, back: 0, led: 0, top: 0 };
for (let g = 0; g < Number(n); g++) {
  const game = new Game(L(g % 32), L((g * 7 + 9) % 32), makeRng(g * 13 + 1), { keepPlays: true, ...(process.env["WISE"] ? { wise: true } : {}) } as any) as any, tell = watch(game);
  let half: number[] = [0, 0], at: number[] | null = null; const snap = game.snap.bind(game); game.snap = () => { if (game.q <= 2) half = [...game.score]; if (!at && game.q === 4 && game.clock <= 150) at = [...game.score]; snap(); if (game.q <= 2 || game.clock === 900) half = game.q <= 2 ? [...game.score] : half; };
  game.advance();
  const [a, b] = game.score as [number, number]; T.games++; T.p1 += half[0]! + half[1]!; T.p2 += a + b - half[0]! - half[1]!; T.ot += game.q >= 5 ? 1 : 0; T.home += a > b ? 1 : 0; T.tie += a === b ? 1 : 0; T.top = Math.max(T.top, a, b);
  if (at && at[0] !== at[1] && Math.abs(at[0]! - at[1]!) <= 8) { T.led++; if ((at[0]! > at[1]!) !== a > b) T.back++; }
  tell(Number(show), String(g));
}
console.log(`points a game: first half ${(T.p1 / T.games).toFixed(2)}, after ${(T.p2 / T.games).toFixed(2)} | overtime ${T.ot} | home wins ${((100 * T.home) / T.games).toFixed(1)}% ties ${T.tie} | behind by up to 8 at 2:30 and still won (or tied) ${T.back} of ${T.led} = ${((100 * T.back) / T.led).toFixed(1)}% | most points ${T.top}`);
console.log(JSON.stringify(c, null, 1));
