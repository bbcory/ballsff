// The same as career-marks.ts for basketball.   bun scripts/gameday/career-marks-nba.ts <POS> <games> [seed]
import { readFileSync } from "node:fs";
import { act, askFor, newCareer, simGame, type Kit } from "@/lib/career/core";
import { attrsOf, blankBuild, place } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { makeRng } from "@/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const k: Kit = { engine: (await import("@/lib/career/nba/engine")).engine!, world: (await import("@/lib/career/nba/world")).world!, scenes: [] };
(await import("@/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const G = Number(process.argv[3] ?? 10), seed = Number(process.argv[4] ?? 1);
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), sd = (a: number[]) => Math.sqrt(avg(a.map((x) => (x - avg(a)) ** 2)));
for (const pos of process.argv[2]!.split(",")) {
  const t = k.engine.tables[pos as "PG"]!, r = rolesOf(t), attrs = attrsOf(t);
  const build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies!.sets.skill[seed % t.pies!.sets.skill.length]!, t.pies!.sets.body[seed % t.pies!.sets.body.length]!)), r[seed % r.length]!);
  const worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20)]; }));
  let s: any = newCareer(k, "nba", 0, { first: "T", last: "P", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 40 + seed * 31, 1);
  const asks: Record<string, any[]> = {};
  for (let n = 0; n < 3000 && s.player.age < 29; n++) {
    const now = k.world.now(s.world, s.player), todo = now.todos[0];
    if (!todo || now.stage === "retired") break;
    if (todo.kind === "game") {
      const ask: any = askFor(k, s, todo.id, "full", { earn: true }), at = now.stage === "hs" ? "1 hs" : now.stage === "college" ? "2 college" : s.player.age <= 23 ? "3 pro to 23" : s.player.age >= 26 ? "4 pro 26+" : "";
      if (at && (ask.role.starter || ask.role.share >= 0.4)) (asks[at] ??= []).push(ask);
      s = simGame(k, s, todo.id, { show: true, earn: true }).save;
    } else { const o = todo.options?.filter((x) => !x.locked) ?? [], col = k.world.history(s.world).filter((l) => l.stage === "college").length; const p = o.find((x) => x.id === "declare" && col >= 1) ?? o.find((x) => !/retire|declare|transfer/.test(x.id)) ?? o[0]; s = act(k, s, todo.id, { ...(p ? { option: p.id } : {}), score: 65 }).save; }
    let p = s.player;
    while (p.points > 0) { const c = attrs.filter((x) => p.now[x] < p.ceil[x]).sort((a, b) => worth[b]! - worth[a]!)[0]; if (!c) break; p = place(p, c); }
    s = { ...s, player: p, story: { ...s.story, queue: [] } };
  }
  for (const [at, all] of Object.entries(asks).sort()) {
    const step = Math.max(1, Math.floor(all.length / G)), use = all.filter((_, i) => i % step === 0).slice(0, G);
    for (const th of [0.2, 0.55, 0.9]) {
      const mark: number[] = [], n: number[] = [], grow: number[] = [], hand: number[] = [], asked: number[] = [];
      for (let i = 0; i < G; i++) {
        const ask = use[i % use.length]!, g = new CareerGame({ ...ask, seed: ask.seed + Math.floor(i / use.length) * 7919 }, { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(i * 17 + 3);
        while (g.carry()) { const t2 = new Thumb(g.hoop as any, rng, th); for (let q = 0; q < 32400; q++) { t2.press(); if (g.tick()) break; } g.settle(); }
        const res = g.result();
        mark.push(res.grade); if (res.hand) (hand.push(res.hand.v), asked.push(res.hand.n)); n.push(res.plays); grow.push(res.growth.reduce((a, x) => a + x.amount, 0));
      }
      console.log(`MARK ${pos.padEnd(3)} ${at.padEnd(12)} thumb ${th}: mark ${avg(mark).toFixed(1)} (${sd(mark).toFixed(1)}) over ${avg(n).toFixed(0)} plays, teaches ${avg(grow).toFixed(1)}, HANDS ${avg(hand).toFixed(3)} (${sd(hand).toFixed(3)}) over ${avg(asked).toFixed(0)}`);
    }
  }
}
process.exit(0);
