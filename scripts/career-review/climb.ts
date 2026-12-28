/**
 * Overall by pick (CAREER-LEAGUE.md 6.7): careers from the first day to the draft, each game answered by a lazy, an average or a good thumb, points spent evenly.
 *   bun scripts/career-review/climb.ts <nba|nfl> <first> <many> [years in college, 1] [seasons in the league, 0]
 * One line a career: position, thumb, overall at the start, after high school, on draft day, pick; and each summer in the league.
 */
import { readFileSync } from "node:fs";
import type { CareerSport, GameResult } from "../../src/lib/career/contract";
import { act, askFor, finishGame, newCareer, ovrOf, tableOf, type Kit } from "../../src/lib/career/core";
import { openTo } from "../../src/lib/career/form";
import { attrsOf, blankBuild, breakthrough, breakWorth, place, raiseMax } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { makeRng } from "../../src/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [sport, i0 = "0", n0 = "6", stay = "1", league = "0"] = process.argv.slice(2) as [CareerSport, string, string, string, string], T0 = Date.now(), LIMIT = Number(process.env["SECS"] ?? 90) * 1000;
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const engine = (await import(`../../src/lib/career/${sport}/engine/index.ts`)).engine, WM = await import(`../../src/lib/career/${sport}/world/index.ts`);
if (sport === "nfl") { await WM.ready().catch(() => undefined); (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json")); } else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const k: Kit = { engine, world: WM.world, scenes: [] }, POS = sport === "nba" ? ["PG", "SG", "SF", "PF", "C"] : ["QB", "WR", "RB", "CB", "TE", "LB", "EDGE", "S"], THUMBS = process.env["MID"] ? { weak: 0.35, decent: 0.62, fine: 0.74 } : { lazy: 0.05, average: 0.5, good: 0.9 };
for (let i = Number(i0); i < Number(i0) + Number(n0) && Date.now() - T0 < LIMIT; i++) {
  const who = Object.keys(THUMBS)[i % 3]!, way = (THUMBS as unknown as Record<string, number>)[who]!, pos = POS[Math.floor(i / 3) % POS.length]!, t = k.engine.tables[pos as "QB"]!, rng = makeRng(77 + i * 31), sets = t.pies.sets.skill;
  const build = t.fill(blankBuild(t, undefined, pieOf(t, sets[(i * 5 + 1) % sets.length]!, t.pies.sets.body[4]!)));
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[i % k.world.origins.length]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, shape: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, tattoos: {} } as any, gear: {} }, 2026, 9000 + i * 17, 0, true);
  const attrs = attrsOf(t), o0 = ovrOf(k, s.player), [lazy, good] = k.engine.growth.hand!.of[pos as "QB"]!, seasons: string[] = [];
  let hs = 0, day = 0, pick = "", games: Record<string, number> = {}, cols = 0, last = "", year = 0;
  for (let n = 0; n < 4000 && Date.now() - T0 < LIMIT + 60000; n++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage !== "hs" && !hs) hs = ovrOf(k, s.player);
    if (now.stage === "college" && last !== `${now.season}`) (last = `${now.season}`), cols++;
    if ((now.stage === "predraft" || now.stage === "pro") && !day) day = ovrOf(k, s.player);
    if (now.stage === "pro") { if (!pick) { const f = s.facts.find((x) => x.k === "draft.pick"); pick = f ? String(f.v) : "none"; year = now.season; day = ovrOf(k, s.player); } if (now.season > year) (year = now.season), seasons.push(String(ovrOf(k, s.player))); if (seasons.length >= Number(league)) break; }
    if (now.stage === "retired") break;
    const td = now.todos[0];
    if (!td) break;
    if (td.kind === "game") {
      const ask = askFor(k, s, td.id, "sim", {}), r = k.world.sim(ask) as GameResult, h = Math.max(0, Math.min(1, way + rng.normal() * 0.16));
      games[now.stage] = (games[now.stage] ?? 0) + 1;
      const was = s.player;
      s = finishGame(k, s, td.id, ask, { ...r, mode: "moments", hand: { v: lazy + (good - lazy) * h, n: 60 }, grade: Math.max(20, Math.min(99, r.grade + (h - 0.5) * 24)) }, { show: true }).save;
      // (School is getting shorter: two games of high school, whatever this checkout still has.)
      if (now.stage === "hs" && games["hs"]! > 2) s = { ...s, player: { ...s.player, now: was.now, part: was.part, points: 0, ...(was.climb ? { climb: was.climb } : {}) } };
    } else {
      // (And football may leave after one season.)
      const col = (s.world as any).col;
      if (sport === "nfl" && td.id === "c:next" && cols >= Number(stay)) col.years = Math.max(3, col.years);
      const op = k.world.now(s.world, s.player).todos.find((x) => x.id === td.id)?.options ?? [], want = cols >= Number(stay) ? op.find((x) => x.id === "declare" && !(x as any).locked) : op.find((x) => /^(stay|return|back)$/.test(x.id));
      s = act(k, s, td.id, { option: (want ?? op.find((x) => !(x as any).locked))?.id, score: 40 + way * 50 } as never, { show: true }).save;
    }
    // (Every point where he has the most room, one after another.)
    let p = s.player;
    for (let g = 0; p.breaks > 0 && g < 20; g++) { const c = attrs.filter((x) => p.ceil[x]! < raiseMax(t, p, x)).sort((a, b) => breakWorth(p.ceil[b]!) - breakWorth(p.ceil[a]!))[0]; if (!c) break; p = breakthrough(p, c, t); }
    for (let g = 0; p.points > 0 && g < 60; g++) { const open = openTo(p, k.engine), c = attrs.filter((x) => p.now[x]! < open[x]!).sort((a, b) => open[b]! - p.now[b]! - (open[a]! - p.now[a]!))[0]; if (!c) break; p = place(p, c, open); }
    s = { ...s, player: { ...p, points: 0 } };
  }
  console.log(JSON.stringify({ sport, pos, who, start: o0, hs, day, pick, cols, games, ...(seasons.length ? { seasons: seasons.join(" ") } : {}), top: Math.round(tableOf(k, s.player)!.overall(s.player.ceil)), sec: Math.round((Date.now() - T0) / 1000) }));
}
process.exit(0);
