/**
 * The short school, walked: many careers from the first day to the draft, games simmed, answers at random.
 * `bun scripts/career-review/short-school.ts nfl|nba [careers] [long]`. Prints what was played and which story moments came.
 */
import { readFileSync } from "node:fs";
import { act, beforeGame, newCareer, reply, simGame } from "../../src/lib/career/core";
import { loadScenes } from "../../src/lib/career/story";
import { loadPacks } from "../../src/lib/career/tale/packs";
import { blankBuild } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { makeRng } from "../../src/lib/games/rng";

const sport = process.argv[2] as "nba" | "nfl", N = Number(process.argv[3] ?? 40), long = process.argv[4] === "long";
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const E = (await import(`../../src/lib/career/${sport}/engine/index.ts`)).engine;
const WM = await import(`../../src/lib/career/${sport}/world/index.ts`), W = WM.world;
if (sport === "nfl") {
  await WM.ready().catch(() => {});
  (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
} else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const k: any = { engine: E, world: W, scenes: await loadScenes(sport, W.scenes), tale: await loadPacks(sport) };
const poss = sport === "nba" ? ["PG", "SG", "SF", "PF", "C"] : ["QB", "WR", "RB", "CB", "TE", "LB"];

const moments: Record<string, number> = {}, tally: Record<string, number> = {}, bad: string[] = [];
const add = (k: string, n = 1) => (tally[k] = (tally[k] ?? 0) + n);
const T0 = Date.now();
let ran = 0;
for (let i = 0; i < N && Date.now() - T0 < Number(process.env["BUDGET"] ?? 200) * 1000; i++) {
  ran++;
  if (i && i % 2 === 0) console.log("PART " + JSON.stringify({ ran: i, tally, bad: bad.slice(0, 5) }) + "\nMOMENTS " + JSON.stringify(moments));
  const t = k.engine.tables[poss[i % poss.length]!], rng = makeRng(77 + i * 31);
  const sets = t.pies.sets.skill, build = t.fill(blankBuild(t, undefined, pieOf(t, sets[(i * 5 + 1) % sets.length]!, t.pies.sets.body[4]!)));
  const look = { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
  let s: any = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: W.origins[i % W.origins.length].id, build, look: look as never, gear: {} } as never, sport === "nfl" ? 2023 : 2025, 21 + i * 17, 0, !long);
  const drain = () => {
    for (let g = 0; g < 80 && s.story.queue.length; g++) {
      const q = s.story.queue[0];
      s = reply(k, s, q.id, q.choices?.length ? q.choices[Math.floor(rng.next() * q.choices.length)].id : undefined);
    }
  };
  drain();
  let seasons = 0, offered = false, end = "";
  for (let n = 0; n < 500; n++) {
    const now = W.now(s.world, s.player);
    if (now.stage === "predraft" || now.stage === "pro") { end = "drafting"; break; }
    const td = now.todos[0];
    if (!td) { end = `stuck in ${now.stage}`; break; }
    if (td.kind === "game") {
      s = beforeGame(k, s, td.id);
      drain();
      add(`${now.stage} games`);
      s = simGame(k, s, td.id, { show: true } as any).save;
    } else {
      const open = (td.options ?? []).filter((x: any) => !x.locked);
      const go = open.find((x: any) => x.id === "declare");
      if (td.id === "c:next" || td.id === "decide") {
        seasons++;
        if (seasons === 1 && go && open[0]!.id === "declare") offered = true;
      }
      if (/visit/i.test(td.id)) add("visit steps");
      // (Every third one stays a year, to walk that road too.)
      const want = go && (i % 3 !== 0 || seasons > 1) ? go : td.id === "c:next" || td.id === "decide" ? (open.find((x: any) => x.id === "stay") ?? open[0]) : open[0];
      s = act(k, s, td.id, { option: want?.id, score: 80 } as never, { show: true }).save;
    }
    drain();
    if (s.player.points) s = { ...s, player: { ...s.player, points: 0 } };
  }
  add(`end: ${end || "ran out"}`);
  if (offered) add("draft first on the list after one season");
  add(`offers at signing (sum)`, (s.facts.filter((f: any) => f.k === "offer").length));
  if (!s.facts.some((f: any) => f.k === "offer")) add("careers with no offer");
  for (const id of Object.keys(s.tale?.seen ?? {})) moments[id] = (moments[id] ?? 0) + 1;
  if (end !== "drafting") bad.push(`${i}: ${end}`);
}
console.log(JSON.stringify({ sport, long, N: ran, tally, bad: bad.slice(0, 5) }));
console.log("MOMENTS " + JSON.stringify(moments));
process.exit(0);
