/** Who of your own men is hurt after a Franchise game, and how much of it the game says: bun scripts/career-review/hurt.ts [franchises 20] */
import { readFileSync } from "node:fs";
import { forceArcade } from "@/lib/rebuild/arcade";
import { lineupFrom } from "@/lib/rebuild/depth";
import { depthOf, newSave, rosterOf, simWeek } from "@/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
forceArcade(true);
const N = Number(process.argv[2] ?? 20), pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")); let games = 0, hurt = 0, first = 0, long = 0, news = 0, none = 0, qb = 0;
for (let i = 0; i < N; i++) { const s = newSave(pack, (i * 7) % 32, 0, 100 + i) as any;
  for (let w = 1; w <= 17; w++) { const wk = s.week, L = lineupFrom(depthOf(s, s.team), rosterOf(s, s.team)) as any, start = new Set([L.QB, L.RB[0], ...L.WR.slice(0, 3), L.TE[0], ...L.OT.slice(0, 2), ...L.IOL.slice(0, 3), ...L.EDGE.slice(0, 2), ...L.IDL.slice(0, 2), ...L.LB.slice(0, 3), ...L.CB.slice(0, 3), ...L.S.slice(0, 2)].filter(Boolean).map((p: any) => p.id));
    if (!s.schedule.some((g: any) => g.week === wk && (g.h === s.team || g.a === s.team))) { simWeek(s); continue; }
    simWeek(s); const out = s.players.filter((p: any) => p.t === s.team && p.inj && p.inj.at === wk && p.inj.w > 0); games++; hurt += out.length; if (!out.length) none++; first += out.filter((p: any) => start.has(p.id)).length; qb += out.some((p: any) => p.id === L.QB.id) ? 1 : 0; long += out.filter((p: any) => p.inj.w >= 4).length; news += out.filter((p: any) => p.ovr >= 84 && p.inj.w >= 3).length; } }
console.log(`HURT ${games} games: ${(hurt / games).toFixed(2)} of his men a game, ${(first / games).toFixed(2)} of them starters; a game without any ${((100 * none) / games).toFixed(0)}%; quarterback ${((17 * qb) / games).toFixed(2)} a season; in the log (4 weeks and more) ${(long / games).toFixed(2)}, in the news ${(news / games).toFixed(2)}`); process.exit(0);
