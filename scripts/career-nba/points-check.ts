/**
 * Career, both sports: how fast a career unlocks its badge points (career/badge-points.ts PACE). Sims whole careers for
 * a few builds and prints the points he has in each category at the end of each stage.
 * Run: bun scripts/career-nba/points-check.ts
 */
import { readFileSync } from "node:fs";
import { categories } from "../../src/lib/career/badge-points";
import type { CareerPos, CareerSport } from "../../src/lib/career/contract";
import { act, newCareer, simGame, tableOf, ovrOf, type Kit } from "../../src/lib/career/core";
import { blankBuild } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";

const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
(await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
(await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const kits: Record<CareerSport, Kit> = {
  nfl: { engine: (await import("../../src/lib/career/nfl/engine")).engine!, world: (await import("../../src/lib/career/nfl/world")).world!, scenes: [] },
  nba: { engine: (await import("../../src/lib/career/nba/engine")).engine!, world: (await import("../../src/lib/career/nba/world")).world!, scenes: [] },
};
for (const [sport, pos, i] of [["nba", "SG", 0], ["nba", "PG", 13], ["nba", "C", 11], ["nfl", "QB", 0], ["nfl", "WR", 2], ["nfl", "CB", 1], ["nfl", "EDGE", 1]] as [CareerSport, CareerPos, number][]) {
  const k = kits[sport];
  const t = k.engine.tables[pos]!;
  const build = t.fill(blankBuild(t, undefined, pieOf(t, t.pies.sets.skill[i]!, t.pies.sets.body[4]!)));
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} }, gear: {} }, sport === "nfl" ? 2023 : 2025, 21, 0);
  console.log(`\n${sport} ${pos} ${t.archetype(build).name}`);
  let at = "";
  let games = 0;
  for (let n = 0; n < 2500; n++) {
    const now = k.world.now(s.world, s.player);
    const key = `${now.stage} ${now.season}`;
    if (key !== at) {
      const c = categories(tableOf(k, s.player)!, s.player, k.engine.badges);
      console.log(`  ${key.padEnd(15)} age ${s.player.age} ovr ${ovrOf(k, s.player)} games ${String(games).padEnd(4)} points ${String(c.reduce((a, x) => a + x.have, 0)).padEnd(3)} of ${c.reduce((a, x) => a + x.max, 0)}   ${c.map((x) => `${x.k} ${x.have}/${x.max}`).join("  ")}`);
      at = key;
    }
    if (now.stage === "retired" || s.player.age > 27) break;
    const todo = now.todos[0]!;
    if (todo.kind === "game") { s = simGame(k, s, todo.id).save; games++; }
    else s = act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 60 } as never).save;
  }
}
