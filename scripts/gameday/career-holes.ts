// How often is he taken to fill a hole in his team and is missing at his own spot (his game by hand stopped there: engine/me.ts lineups)?   bun scripts/gameday/career-holes.ts <POS,POS> <seeds>
import { readFileSync } from "node:fs";
import { act, askFor, newCareer, simGame, type Kit } from "@/lib/career/core";
import { attrsOf, blankBuild, breakthrough, breakWorth, place, raiseMax } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { toPlayer } from "@/lib/career/nfl/engine/me";
/* eslint-disable @typescript-eslint/no-explicit-any */
const k: Kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: (await import("@/lib/career/nfl/world")).world!, scenes: [] };
await (await import("@/lib/career/nfl/world")).ready().catch(() => {});
(await import("@/lib/career/nfl/world/world")).setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
const ON: Record<string, number> = { QB: 1, RB: 1, WR: 3, TE: 1, EDGE: 2, LB: 2, CB: 3, S: 2 };
for (const pos of process.argv[2]!.split(",")) for (const seed of process.argv[3]!.split(",").map(Number)) {
  const t = k.engine.tables[pos as "WR"]!;
  const build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies!.sets.skill[seed % t.pies!.sets.skill.length]!, t.pies!.sets.body[seed % t.pies!.sets.body.length]!)), rolesOf(t)[seed % rolesOf(t).length]!);
  const attrs = attrsOf(t), worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20) + 0.01]; }));
  let s: any = newCareer(k, "nfl", 0, { first: "T", last: "P", num: "7", town: "Town", origin: k.world.origins[seed % 4]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 40 + seed * 31, 1);
  const g: Record<string, number> = {}, bad: Record<string, number> = {}, filled: Record<string, number> = {}, seasons = new Set<number>(), on = [0, 0], off = [0, 0];
  for (let n = 0; n < 6000; n++) {
    const now = k.world.now(s.world, s.player), todo = now.todos[0];
    if (!todo || now.stage === "retired" || s.player.age > 36) break;
    if (todo.kind === "game") {
      const ask = askFor(k, s, todo.id, "full"), me = { ...toPlayer(s.player), id: s.player.id } as any, roster: any[] = [...(ask.us.roster as any[]).filter((p) => p.id !== me.id), me], depth: any = autoDepth(roster), order = (depth[pos] ?? []).filter((x: string) => x !== me.id), by = new Map(roster.map((p) => [p.id, p]));
      const at = Math.min(order.filter((x: string) => (by.get(x)?.ovr ?? 0) > me.ovr).length, ON[pos]! - 1), inn: any = lineupFrom({ ...depth, [pos]: [...order.slice(0, at), me.id, ...order.slice(at)] }, roster), mine = [inn[pos]].flat().slice(0, ON[pos]);
      const miss = !mine.some((p: any) => p.id === me.id);
      g[now.stage] = (g[now.stage] ?? 0) + 1;
      if (miss) { bad[now.stage] = (bad[now.stage] ?? 0) + 1; seasons.add(now.season); const where = Object.entries(inn).find(([q, v]) => q !== "rating" && [v].flat().some((p: any) => p?.id === me.id))?.[0] ?? "nowhere"; filled[where] = (filled[where] ?? 0) + 1; }
      const out = simGame(k, s, todo.id), st: any = out.result.stats, does = (st.recyd ?? 0) + (st.tkl ?? 0) * 10; const row = miss ? off : on; if (now.stage === "pro") (row[0]++, (row[1] += does));
      s = out.save;
    } else { const o = todo.options?.filter((x) => !x.locked) ?? [], col = k.world.history(s.world).filter((l) => l.stage === "college").length; const p = o.find((x) => x.id === "declare" && col >= 3) ?? (/choice/.test(todo.id) ? (o.find((x) => x.id === "film" && now.stage !== "hs") ?? o.find((x) => /reps|weights/.test(x.id))) : undefined) ?? o.find((x) => !/retire|declare|transfer/.test(x.id)) ?? o[0]; s = act(k, s, todo.id, { ...(p ? { option: p.id } : {}), score: 65 }).save; }
    let p = s.player;
    while (p.breaks > 0) { const c = attrs.filter((x) => p.ceil[x] < raiseMax(t, p, x)).sort((a, b) => worth[b]! * breakWorth(p.ceil[b]) - worth[a]! * breakWorth(p.ceil[a]))[0]; if (!c) break; const q = breakthrough(p, c, t); if (q === p) break; p = q; }
    while (p.points > 0) { const c = attrs.filter((x) => p.now[x] < p.ceil[x]).sort((a, b) => worth[b]! - worth[a]!)[0]; if (!c) break; p = place(p, c); }
    s = { ...s, player: p, story: { ...s.story, queue: [] } };
  }
  console.log("ROW " + JSON.stringify({ pos, seed, games: g, stopped: bad, seasons: seasons.size, filled, skippedNormal: on[0] ? Math.round(on[1]! / on[0]!) : 0, skippedThen: off[0] ? Math.round(off[1]! / off[0]!) : null }));
}
process.exit(0);
