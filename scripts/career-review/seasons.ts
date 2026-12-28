/**
 * The story of the league years, counted: whole careers with every game simmed one by one, the first answer always taken.
 *   bun scripts/career-review/seasons.ts <nba|nfl> <first> <many> [before|story]
 *     "before": careers as they were, without the season's lead. "story": with the new league story's chapters (arcade only so far), its answers taken in turn.
 * One line a career: moments in each league season (new story + older scenes), the chapters, and what had no scene.
 */
import { readFileSync } from "node:fs";
import type { CareerSport } from "../../src/lib/career/contract";
import { act, beforeGame, newCareer, ovrOf, reply, simGame, type Kit } from "../../src/lib/career/core";
import { openTo } from "../../src/lib/career/form";
import { attrsOf, blankBuild, place } from "../../src/lib/career/math";
import { pieOf } from "../../src/lib/career/pie";
import { loadScenes } from "../../src/lib/career/story";
import { isTale } from "../../src/lib/career/tale/engine";
import { loadPacks } from "../../src/lib/career/tale/packs";
import { LED, seasonOf, type Hole } from "../../src/lib/career/tale/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [sport, i0 = "0", n0 = "4", how = ""] = process.argv.slice(2) as [CareerSport, string, string, string], T0 = Date.now(), LIMIT = Number(process.env["SECS"] ?? 90) * 1000;
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const engine = (await import(`../../src/lib/career/${sport}/engine/index.ts`)).engine, WM = await import(`../../src/lib/career/${sport}/world/index.ts`);
if (sport === "nfl") { await WM.ready().catch(() => undefined); (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json")); } else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const k: Kit = { engine, world: WM.world, scenes: await loadScenes(sport, WM.world.scenes), tale: await loadPacks(sport) }, POS = sport === "nba" ? ["PG", "SG", "SF", "PF", "C"] : ["QB", "WR", "RB", "CB", "TE", "LB", "EDGE", "S"];
if (how === "story" && sport === "nba" && !k.tale!.some((p) => p.moments.some((m) => m.id.startsWith("nba.books.")))) k.tale!.push((await import("../../src/lib/career/nba/tale/chair")).CHAIR, (await import("../../src/lib/career/nba/tale/somebody")).SOMEBODY, (await import("../../src/lib/career/nba/tale/name")).NAME, (await import("../../src/lib/career/nba/tale/turn")).TURN, (await import("../../src/lib/career/nba/tale/again")).AGAIN, (await import("../../src/lib/career/nba/tale/last")).LAST);
let asked = 0;
for (let i = Number(i0); i < Number(i0) + Number(n0) && Date.now() - T0 < LIMIT; i++) {
  const pos = POS[i % POS.length]!, t = k.engine.tables[pos as "QB"]!, sets = t.pies.sets.skill, attrs = attrsOf(t);
  const build = t.fill(blankBuild(t, undefined, pieOf(t, sets[(i * 5 + 1) % sets.length]!, t.pies.sets.body[4]!)));
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[i % k.world.origins.length]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, shape: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, tattoos: {} } as any, gear: {} }, 2026, 9000 + i * 17, 0, true);
  if (how === "before" && s.tale) s = { ...s, tale: { ...s.tale, notes: Object.fromEntries(Object.entries(s.tale.notes).filter(([x]) => x !== LED)) } };
  const by = new Map<number, { age: number; tale: number; old: number; ch: string }>(), holes: Hole[] = [];
  let year = 0, first = 0;
  const drain = () => {
    const now = k.world.now(s.world, s.player);
    for (let g = 0; g < 60 && s.story.queue.length; g++) {
      const q = s.story.queue[0]!;
      if (now.stage === "pro") { const x = by.get(now.season) ?? by.set(now.season, { age: s.player.age, tale: 0, old: 0, ch: "" }).get(now.season)!; if (isTale(q)) x.tale++; else x.old++; }
      s = reply(k, s, q.id, q.choices?.[how === "story" ? asked++ % q.choices.length : 0]?.id);
    }
  };
  drain();
  for (let n = 0; n < 6000 && Date.now() - T0 < LIMIT + 60_000; n++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage === "retired" || s.player.age > 38) break;
    if (now.stage === "pro") {
      first ||= now.season;
      const x = by.get(now.season) ?? by.set(now.season, { age: s.player.age, tale: 0, old: 0, ch: "" }).get(now.season)!, d = seasonOf(s.tale);
      if (d && d.y === now.season) { x.ch = d.ch; if (d.was && d.y !== year) (year = d.y), holes.push(...d.was.holes); }
    }
    const td = now.todos[0];
    if (!td) break;
    if (td.kind === "game") (s = beforeGame(k, s, td.id)), drain(), (s = simGame(k, s, td.id, { show: true }).save);
    else s = act(k, s, td.id, { option: (process.env["AGAIN"] && td.id === "retire" ? td.options?.find((x) => x.id === "play") : td.options?.find((x) => !(x as any).locked))?.id, score: 70 } as never, { show: true }).save;
    drain();
    let p = s.player;
    for (let g = 0; p.points > 0 && g < 60; g++) { const o = openTo(p, k.engine), c = attrs.filter((x) => p.now[x]! < o[x]!).sort((a, b) => o[b]! - p.now[b]! - (o[a]! - p.now[a]!))[0]; if (!c) break; p = place(p, c, o); }
    s = { ...s, player: { ...p, points: 0 } };
  }
  console.log(JSON.stringify({ sport, end: k.world.now(s.world, s.player).stage, ends: s.facts.filter((f) => /^(retire|contract|season.over)$/.test(f.k)).slice(-5).map((f) => `${f.s}:${f.k}:${f.v ?? ""}`).join(" "), bye: [(s.world as any).tale?.bye, (s.world as any).tale?.again],  saw: how === "story" ? Object.keys(s.tale?.seen ?? {}).filter((x) => x.startsWith("nba.")).join(" ") : "", how: how || "after", pos, ovr: ovrOf(k, s.player), age: s.player.age, seasons: [...by.values()].map((x, j) => [j + 1, x.age, x.tale, x.old, x.ch]), holes: holes.map((h) => [h.season, h.role, h.team, h.chapter, h.kind, h.beat, h.is.join("+")]), notes: String(s.tale?.notes["base.season"] ?? "").length, sec: Math.round((Date.now() - T0) / 1000) }));
}
process.exit(0);
