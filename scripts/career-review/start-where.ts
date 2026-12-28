/**
 * The three places a career can start (start-at.ts): does each get there, how long it takes, and what overall and pick come of it with games simmed.
 * `bun scripts/career-review/start-where.ts nfl|nba [careers]`
 */
import { readFileSync } from "node:fs";
import { act, beforeGame, newCareer, ovrOf, reply, simGame } from "../../src/lib/career/core";
import { loadScenes } from "../../src/lib/career/story";
import { loadPacks } from "../../src/lib/career/tale/packs";
import { blankBuild } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { makeRng } from "../../src/lib/games/rng";

import { startAt } from "../../src/lib/career/start-at";
import { mainStory } from "../../src/lib/career/main-story";

const sport = process.argv[2] as "nba" | "nfl", N = Number(process.argv[3] ?? 40);
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const E = (await import(`../../src/lib/career/${sport}/engine/index.ts`)).engine;
const WM = await import(`../../src/lib/career/${sport}/world/index.ts`), W = WM.world;
if (sport === "nfl") {
  await WM.ready().catch(() => {});
  (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
} else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const k: any = { engine: E, world: W, scenes: await loadScenes(sport, W.scenes), tale: await loadPacks(sport) };
const poss = sport === "nba" ? ["PG", "SG", "SF", "PF", "C"] : ["QB", "WR", "RB", "CB", "TE", "LB"];

const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
for (const where of ["hs", "college", "draft"] as const) {
  const out: string[] = [];
  for (let i = 0; i < N; i++) {
    const t = k.engine.tables[poss[i % poss.length]!], rng = makeRng(77 + i * 31);
    const sets = t.pies.sets.skill, build = t.fill(blankBuild(t, undefined, pieOf(t, sets[(i * 5 + 1) % sets.length]!, t.pies.sets.body[4]!)));
    let s: any = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: W.origins[i % W.origins.length].id, build, look: look as never, gear: {} } as never, sport === "nfl" ? 2023 : 2025, 21 + i * 17, 0, true);
    const t0 = Date.now();
    try {
      s = startAt(k, s, where);
    } catch (e) {
      out.push(`${i}: ${(e as Error).message}`);
      continue;
    }
    const now = W.now(s.world, s.player), hist = W.history(s.world);
    out.push(`${now.stage} ovr ${ovrOf(k, s.player)} bar ${mainStory(s, hist, now.stage).pct}% games ${hist.reduce((n: number, h: any) => n + h.gp, 0)} waiting ${s.story.queue.length} ${Date.now() - t0}ms`);
  }
  console.log(where, "\n  " + out.join("\n  "));
}
process.exit(0);
