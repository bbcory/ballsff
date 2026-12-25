/**
 * Players and whole saves made by the career code as it was before the builder was rebuilt (Dec 25, 2026), for the tests that old ones load and lose nothing.
 * Run once, on that code: bun scripts/career-review/fixtures.ts > src/lib/career/old-saves.json . Never made again.
 */
import { CAREER_POSITIONS, type CareerPlayer, type CareerPos, type CareerSport } from "../../src/lib/career/contract";
import { newCareer, simGame, act, ovrOf, type Kit } from "../../src/lib/career/core";
import { attrsOf, blankBuild, bestOverall, buildOf, maxOf, poolOf, raiseMax, setCeil } from "../../src/lib/career/math";
import { abilitiesOf, pieOf } from "../../src/lib/career/pie";
import { categories } from "../../src/lib/career/badge-points";
import { climb } from "./builds";
import { readFileSync } from "node:fs";
(await import("../../src/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const kits: Record<CareerSport, Kit> = {
  nba: { engine: (await import("../../src/lib/career/nba/engine")).engine!, world: (await import("../../src/lib/career/nba/world")).world!, scenes: [] },
  nfl: { engine: (await import("../../src/lib/career/nfl/engine")).engine!, world: (await import("../../src/lib/career/nfl/world")).world!, scenes: [] },
};
const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
const players: unknown[] = [], saves: unknown[] = [];
for (const sport of ["nba", "nfl"] as const) for (const pos of CAREER_POSITIONS[sport] as CareerPos[]) {
  const k = kits[sport], t = k.engine.tables[pos]!, sets = t.pies.sets;
  const short = blankBuild(t, { ...t.starters[5]!.build.body, ...(pos === "PG" ? { ht: 69, wt: 180, arm: 73 } : {}) }, pieOf(t, pos === "PG" ? [10, 15, 40, 30, 5] : sets.skill[1]!, pos === "PG" ? [40, 15, 15, 30] : sets.body[4]!));
  for (const [kind, build] of [["spent for him", t.fill(short)], ["point by point", climb(t, short)], ["before pies", (() => { let b = blankBuild(t); for (const a of attrsOf(t).slice(0, 8)) b = setCeil(t, b, a, 90); return b; })()]] as const) {
    let s = newCareer(k, sport, 0, { first: "Old", last: "Player", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: look as never, gear: {} }, sport === "nfl" ? 2026 : 2026, 21, 0);
    const p: CareerPlayer = { ...s.player, age: 27, now: { ...s.player.now, ...t.start(build, 27) }, breaks: 2, points: 3 };
    const view = (x: CareerPlayer) => ({ overall: ovrOf(k, x), limit: t.overall(x.ceil), max: Object.fromEntries(attrsOf(t).map((a) => [a, maxOf(t, x.body, a, x.pie)])), raise: Object.fromEntries(attrsOf(t).map((a) => [a, raiseMax(t, x, a)])), points: Math.round(poolOf(t, buildOf(x))), best: x.pie ? bestOverall(t, x) : null, takeover: x.pie ? abilitiesOf(t, x.pie).main.ability.id : null, second: x.pie ? abilitiesOf(t, x.pie).second.ability.id : null, badges: Object.fromEntries(categories(t, x, k.engine.badges).map((c) => [c.k, c.max])) });
    players.push({ kind, player: p, was: view(p) });
    if (kind === "spent for him" && (pos === "SG" || pos === "WR")) {
      for (let i = 0; i < 8; i++) { const todo = k.world.now(s.world, s.player).todos[0]!; s = todo.kind === "game" ? simGame(k, s, todo.id).save : act(k, s, todo.id, { option: todo.options?.find((o) => !o.locked)?.id, score: 60 } as never).save; }
      // (A basketball save carries its whole league: too big to keep. The test puts the old player into a fresh one.)
      if (sport === "nfl") saves.push(s);
    }
  }
}
process.stdout.write(JSON.stringify({ made: "2026-12-25", players, saves }));
process.exit(0);
