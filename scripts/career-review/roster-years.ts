/** Franchise: does a team ever run out of men? Thirty seasons with every team on autopilot, looked at before every week. bun scripts/career-review/roster-years.ts [seasons 30] [seed 3] */
import { readFileSync } from "node:fs";
import { beginWeek, depthOf, newSave, rosterOf, SEASON_OVER, simWeek } from "@/lib/rebuild/season";
import { isActive, lineupFrom } from "@/lib/rebuild/depth";
import { POSITIONS, STARTERS } from "@/lib/rebuild/positions";
import { simOffseason } from "@/lib/rebuild/offseason";
/* eslint-disable @typescript-eslint/no-explicit-any */
if (process.env["ARCADE"]) (globalThis as any).localStorage = { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem: () => undefined, removeItem: () => undefined };
const [Y = "30", SEED = "3"] = process.argv.slice(2), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, Number(SEED)) as any;
const mine = save.team, T = () => ({ looks: 0, under53: 0, least: 99, healthy: 99, short: {} as Record<string, number>, none: {} as Record<string, number>, stand: 0 }), all = { mine: T(), others: T() }, ex: string[] = [];
const years: string[] = [];
for (let y = 0; y < Number(Y); y++) {
  let low = 99;
  for (let g = 0; save.week < SEASON_OVER && g < 40; g++) {
    // (Before the games, as they are played: the week's moves are made first. LOOK=early: before those.)
    if (process.env["LOOK"] !== "early") beginWeek(save);
    for (let t = 0; t < 32; t++) {
      const k = t === mine ? all.mine : all.others, r = rosterOf(save, t) as any[], act = r.filter((p) => p.st === "act"), ok = r.filter(isActive); k.looks++;
      if (act.length < 53) { k.under53++; if (ex.length < 3) ex.push(`season ${y + 1} week ${save.week} ${save.teams[t].nick}: ${act.length} on the 53, ${ok.length} healthy`); }
      k.least = Math.min(k.least, act.length); k.healthy = Math.min(k.healthy, ok.length); if (t === mine) low = Math.min(low, act.length);
      for (const pos of POSITIONS) { const n = ok.filter((p) => p.p === pos).length; if (n < (STARTERS as any)[pos]) k.short[pos] = (k.short[pos] ?? 0) + 1; if (!n) { k.none[pos] = (k.none[pos] ?? 0) + 1; if (ex.length < 24) ex.push(`season ${y + 1} week ${save.week} ${save.teams[t].nick}${t === mine ? " (yours)" : ""}: no healthy ${pos} (free ones: ${save.players.filter((p: any) => p.t === -1 && p.p === pos && !p.inj).length})`); } }
      const L = lineupFrom(depthOf(save, t), r as any) as any, men = Object.entries(L).filter(([a]) => a !== "rating").flatMap(([a, v]) => [v].flat().map((p: any) => [a, p])); if (men.some(([a, p]) => p && p.p !== a)) k.stand++;
      if (men.some(([, p]) => !p)) ex.push(`EMPTY SPOT season ${y + 1} ${save.teams[t].nick}`);
    }
    try { simWeek(save); } catch (e) { ex.push(`THREW season ${y + 1} week ${save.week}: ${(e as Error).message}`); y = 99; break; }
  }
  years.push(String(low));
  if (y < 90) try { simOffseason(save, { auto: true }); } catch (e) { ex.push(`THREW offseason ${y + 1}: ${(e as Error).message}`); break; }
}
console.log(JSON.stringify(all, null, 1)); console.log("the person's fewest on the 53, by season:", years.join(" ")); console.log(ex.join("\n")); console.log("players", save.players.length, "save MB", (JSON.stringify(save).length / 1e6).toFixed(2));
