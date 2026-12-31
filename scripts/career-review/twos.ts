/** Two-point tries: when the computer's coach goes for two, by the score after the touchdown. bun scripts/career-review/twos.ts [games 6000]   CARD=1: by the card (rebuild/coach-clock.ts) */
import { readFileSync } from "node:fs";
import { Game } from "@/lib/rebuild/sim";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { makeRng } from "@/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const n = Number(process.argv[2] ?? 6000), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3) as any, L = (i: number) => { const r = rosterOf(save, i) as any; return lineupFrom(autoDepth(r), r); };
let pts = 0;
const t = { td: 0, two: 0, early: 0, earlyTd: 0, late: 0, lateTd: 0, good: 0, over: 0, silly: 0 }, by: Record<string, [number, number]> = {}, ex: string[] = [];
for (let g = 0; g < n; g++) {
  const game = new Game(L(g % 32), L((g * 7 + 9) % 32), makeRng(g * 13 + 1), { keepPlays: true, wise: true, ...(process.env["CARD"] ? { card: true } : {}) } as any) as any, td = game.touchdown.bind(game);
  game.touchdown = (side: 0 | 1, ...x: any[]) => {
    const q = game.q, left = game.clock, k = game.plays.length, lead = game.score[side] + 6 - game.score[1 - side]; td(side, ...x);
    const p = game.plays.slice(k).find((z: any) => ["xp", "xpx", "two", "twox"].includes(z.k)); if (!p) return; const two = p.k.startsWith("two"), late = q >= 4;
    t.td++; if (two) { t.two++; if (p.k === "two") t.good++; } if (late) { t.lateTd++; if (two) t.late++; const b = (by[lead] ??= [0, 0]); b[0]++; if (two) b[1]++; } else { t.earlyTd++; if (two) t.early++; }
    if (left <= 0 && late && lead > 0) t.over++;
    if (two && late && (lead === 0 || lead === -1) && left < 60) { t.silly++; if (ex.length < 5) ex.push(`Q${q} ${Math.round(left)}s, ${lead === 0 ? "level" : "one behind"} after the touchdown: goes for two`); }
  };
  game.run();
  pts += game.score[0] + game.score[1];
}
console.log("points a game", (pts / n).toFixed(2), JSON.stringify(t)); console.log(Object.entries(by).map(([k, v]) => [Number(k), v] as const).filter(([k]) => k >= -20 && k <= 20).sort((a, b) => a[0] - b[0]).map(([k, [a, b]]) => `${k > 0 ? "+" : ""}${k}: ${Math.round((100 * b) / a)}% of ${a}`).join(" | ")); console.log(ex.join("\n"));
