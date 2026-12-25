/**
 * Career builder review: whole careers in the real league, every game simmed, training points and ceiling raises spent where they lift
 * the overall most. How many raises a career earns, from what, and where he peaks.   bun scripts/career-review/careers.ts <positions> <careers>
 */
import { readFileSync } from "node:fs";
import type { CareerPos, CareerSport } from "../../src/lib/career/contract";
import { act, newCareer, simGame, tableOf, ovrOf, type Kit } from "../../src/lib/career/core";
import { attrsOf, bestOverall, blankBuild, breakthrough, breakWorth, place, raiseMax } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { climb } from "./builds";

const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const kits: Record<CareerSport, Kit> = {
  nfl: { engine: (await import("../../src/lib/career/nfl/engine")).engine!, world: (await import("../../src/lib/career/nfl/world")).world!, scenes: [] },
  nba: { engine: (await import("../../src/lib/career/nba/engine")).engine!, world: (await import("../../src/lib/career/nba/world")).world!, scenes: [] },
};
// (After the worlds: outside a browser football's own download fails, and takes its data away again.)
await (await import("../../src/lib/career/nfl/world")).ready().catch(() => {});
(await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
(await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const [list = "PG", count = "1", first = "0"] = process.argv.slice(2);
const NBA = ["PG", "SG", "SF", "PF", "C"];
for (const pos of list.split(",") as CareerPos[]) for (let i = Number(first); i < Number(first) + Number(count); i++) {
  const sport: CareerSport = NBA.includes(pos) ? "nba" : "nfl", k = kits[sport], t = k.engine.tables[pos]!;
  const sets = t.pies.sets.skill, blank = blankBuild(t, undefined, pieOf(t, sets[(i * 5 + 1) % sets.length]!, t.pies.sets.body[4]!));
  // i even: spent for him; odd: spent point by point for overall.
  const build = i % 2 ? climb(t, blank) : t.fill(blank);
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, sport === "nfl" ? 2023 : 2025, 21 + i * 17, 0);
  const attrs = attrsOf(t);
  const worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20) + 0.01]; }));
  let [earned, trained, peak, peakAge, lastAge, top] = [0, 0, 0, 0, 0, t.overall(build.ceil)];
  const at: Record<number, number> = {};
  for (let n = 0; n < 6000; n++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage === "retired" || s.player.age > 36) break;
    const o = ovrOf(k, s.player);
    if (o > peak) [peak, peakAge] = [o, s.player.age];
    at[s.player.age] = Math.max(at[s.player.age] ?? 0, o);
    lastAge = s.player.age;
    const todo = now.todos[0]!;
    if (!todo) break;
    s = todo.kind === "game" ? simGame(k, s, todo.id).save : act(k, s, todo.id, { option: todo.options?.find((x) => !x.locked)?.id, score: 85 } as never).save;
    let p = s.player;
    while (p.breaks > 0) {
      const c = attrs.filter((x) => p.ceil[x]! < raiseMax(t, p, x)).sort((x, y) => worth[y]! * breakWorth(p.ceil[y]!) - worth[x]! * breakWorth(p.ceil[x]!))[0];
      if (!c) break;
      earned++;
      p = breakthrough(p, c, t);
    }
    while (p.points > 0) {
      const c = attrs.filter((x) => p.now[x]! < p.ceil[x]!).sort((x, y) => worth[y]! - worth[x]!)[0];
      if (!c) break;
      trained++;
      p = place(p, c);
    }
    s = { ...s, player: p };
    top = Math.max(top, t.overall(p.ceil));
  }
  const why: Record<string, number> = {};
  for (const f of s.facts) if (["award", "allamerican", "title", "record", "allpro", "mvp", "allstar"].includes(f.k)) why[f.k] = (why[f.k] ?? 0) + 1;
  void tableOf; void bestOverall;
  console.log(`${pos} ${t.archetype(build).name} (${i % 2 ? "point by point" : "spent for him"}): ceiling ${t.overall(build.ceil)}, highest ceiling later ${top} | raises earned ${earned}, training points ${trained} | peak ${peak} at ${peakAge} | by age ${[17, 19, 21, 23, 26, 29, 32, 35].map((a) => `${a}: ${at[a] ?? "-"}`).join(", ")} | ends ${lastAge} | ${Object.entries(why).map(([a, b]) => `${a} ${b}`).join(", ")}`);
}
