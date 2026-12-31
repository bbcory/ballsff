// A whole basketball career of a player from the open builder, 17 to 35, with one kind of thumb: every so many nights a game really played by hand, and the nights
// between them count like the last one. Overall by age, minutes, points and what he won.   bun scripts/gameday/whole-career.ts <POS> <poor|average|good|sim> <seed> [every]
import { readFileSync } from "node:fs";
import { act, askFor, finishGame, newCareer, ovrOf, simGame, type Kit } from "@/lib/career/core";
import { attrsOf, blankBuild, breakthrough, breakWorth, place, raiseMax } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { engine } from "@/lib/career/nba/engine";
import { world } from "@/lib/career/nba/world";
import { givePack } from "@/lib/career/nba/world/league";
import { makeRng } from "@/lib/games/rng";
givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const [pos = "SG", thumb = "average", seed0 = "1", every0 = "12"] = process.argv.slice(2), k: Kit = { engine: engine!, world: world!, scenes: [] }, skill = { poor: 0.25, average: 0.6, good: 0.9 }[thumb], EVERY = Number(every0), T0 = Date.now(), MOST = Number(process.env["SECS"] ?? 225) * 1000;
const by: Record<number, { n: number; pts: number; min: number; grade: number }> = {}; let last: any = null, since = 0, stage = "", hands = 0;
function night(s: any, id: string): any {
  if (skill === undefined) { const o = simGame(k, s, id, { earn: true }); note(s.player.age, o.result); return o.save; }
  const ask = askFor(k, s, id, "full", { earn: true }), now = k.world.now(s.world, s.player).stage;
  if (!last || now !== stage || ++since >= EVERY) {
    since = 0; stage = now; hands++;
    const g = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(hands * 7 + Number(seed0));
    while (g.carry()) { const t = new Thumb(g.hoop as any, rng, skill); for (let q = 0; q < 32400; q++) { t.press(); if (g.tick()) break; } g.settle(); }
    last = g.result();
  }
  note(s.player.age, last);
  // (The nights between: his line and what it taught him are the last one's, who won is the simmed game's. A won playoff game mustn't be won over and over.)
  const sim = since ? simGame(k, s, id, { earn: true }).result : last;
  return finishGame(k, s, id, ask, { ...last, won: sim.won, score: sim.score, moments: sim.moments }).save;
}
function note(age: number, r: any) { const b = (by[age] ??= { n: 0, pts: 0, min: 0, grade: 0 }); b.n++; b.pts += r.stats.pts ?? 0; b.min += r.stats.min ?? 0; b.grade += r.grade; }
{
  const i = Number(seed0) * 2, sport = "nba" as const, t = k.engine.tables[pos]!;
  const sets = t.pies.sets.skill, blank = blankBuild(t, undefined, pieOf(t, sets[(i * 5 + 1) % sets.length]!, t.pies.sets.body[4]!));
  // i even: spent for him; odd: spent point by point for overall.
  const build = i % 2 ? climb(t, blank) : t.fill(blank);
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, sport === "nfl" ? 2023 : 2025, 21 + i * 17, 0);
  const attrs = attrsOf(t);
  const worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20) + 0.01]; }));
  (s.player as any).open = true;
  let [earned, trained, peak, peakAge, lastAge, top] = [0, 0, 0, 0, 0, t.overall(build.ceil)];
  const at: Record<number, number> = {};
  for (let n = 0; n < 6000 && Date.now() - T0 < MOST; n++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage === "retired" || s.player.age > 36) break;
    const o = ovrOf(k, s.player);
    if (o > peak) [peak, peakAge] = [o, s.player.age];
    at[s.player.age] = Math.max(at[s.player.age] ?? 0, o);
    lastAge = s.player.age;
    const todo = now.todos[0]!;
    if (!todo) break;
    s = todo.kind === "game" ? night(s, todo.id) : act(k, s, todo.id, { option: todo.options?.find((x) => !x.locked)?.id, score: thumb === "poor" ? 45 : thumb === "good" ? 85 : 65 } as never).save;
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
  for (const f of s.facts) if (["award", "allamerican", "title", "record", "mvp", "allstar"].includes(f.k)) why[f.k] = (why[f.k] ?? 0) + 1;
  const row = (a: number) => { const b = by[a]; return `${a}: ${at[a] ?? "-"}${b ? ` (${(b.pts / b.n).toFixed(0)} pts, ${(b.min / b.n).toFixed(0)} min, grade ${(b.grade / b.n).toFixed(0)})` : ""}`; };
  void earned; void trained; void top;
  console.log(`${pos} ${thumb} #${seed0} · ${[17, 18, 20, 22, 25, 28, 30, 33, 35].map(row).join(" | ")} · best ${peak} at ${peakAge}, ended at ${lastAge} · ${JSON.stringify(why)} · ${hands} games by hand, ${Math.round((Date.now() - T0) / 1000)} s`);
}
