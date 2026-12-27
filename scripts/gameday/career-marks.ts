// What does a thumb change in a career's game? The same games of the same man at four ages, played by a lazy, an ordinary and a good thumb: the mark, how much it swings from
// game to game, what it is made of, and what it teaches.   bun scripts/gameday/career-marks.ts <POS,POS> <games> [seed]
import { readFileSync } from "node:fs";
import { act, askFor, newCareer, ovrOf, simGame, type Kit } from "@/lib/career/core";
import { attrsOf, blankBuild, place } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { makeRng } from "@/lib/games/rng";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const k: Kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: (await import("@/lib/career/nfl/world")).world!, scenes: [] };
await (await import("@/lib/career/nfl/world")).ready().catch(() => {});
(await import("@/lib/career/nfl/world/world")).setPack(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")));
const G = Number(process.argv[3] ?? 10), seed = Number(process.argv[4] ?? 1);
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), sd = (a: number[]) => Math.sqrt(avg(a.map((x) => (x - avg(a)) ** 2)));
for (const pos of process.argv[2]!.split(",")) {
  const t = k.engine.tables[pos as "WR"]!, r = rolesOf(t), attrs = attrsOf(t);
  const build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies!.sets.skill[seed % t.pies!.sets.skill.length]!, t.pies!.sets.body[seed % t.pies!.sets.body.length]!)), r[seed % r.length]!);
  const worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20)]; }));
  let s: any = newCareer(k, "nfl", 0, { first: "T", last: "P", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 40 + seed * 31, 1);
  const asks: Record<string, { ask: any; s: any }[]> = {};
  for (let n = 0; n < 3000 && s.player.age < 29; n++) {
    const now = k.world.now(s.world, s.player), todo = now.todos[0];
    if (!todo || now.stage === "retired") break;
    if (todo.kind === "game") {
      const ask: any = askFor(k, s, todo.id, "full"), at = now.stage === "hs" ? "1 hs" : now.stage === "college" ? "2 college" : s.player.age <= 23 ? "3 pro to 23" : s.player.age >= 26 ? "4 pro 26+" : "";
      if (at && (ask.role.starter || ask.role.share >= 0.5)) (asks[at] ??= []).push({ ask, s: null });
      s = simGame(k, s, todo.id, { show: true }).save;
    } else { const o = todo.options?.filter((x) => !x.locked) ?? [], col = k.world.history(s.world).filter((l) => l.stage === "college").length; const p = o.find((x) => x.id === "declare" && col >= 3) ?? (/choice/.test(todo.id) ? (o.find((x) => x.id === "film" && now.stage !== "hs") ?? o.find((x) => /reps|weights|lift|extra/.test(x.id))) : undefined) ?? o.find((x) => !/retire|declare|transfer/.test(x.id)) ?? o[0]; s = act(k, s, todo.id, { ...(p ? { option: p.id } : {}), score: 65 }).save; }
    let p = s.player;
    while (p.points > 0) { const c = attrs.filter((x) => p.now[x] < p.ceil[x]).sort((a, b) => worth[b]! - worth[a]!)[0]; if (!c) break; p = place(p, c); }
    s = { ...s, player: p, story: { ...s.story, queue: [] } };
  }
  for (const [at, all] of Object.entries(asks).sort()) {
    const step = Math.max(1, Math.floor(all.length / G)), use = all.filter((_, i) => i % step === 0).slice(0, G);
    for (const th of [0.2, 0.55, 0.9]) {
      const mark: number[] = [], score: number[] = [], snaps: number[] = [], grow: number[] = [], line: Record<string, number> = {}, hand: number[] = [], asked: number[] = [];
      // (High school has five games: each is played a few times over.)
      for (let i = 0; i < G; i++) {
        const { ask } = use[i % use.length]!, g = new CareerSession({ ...ask, seed: ask.seed + Math.floor(i / use.length) * 7919 }, { rotate: true }), rng = makeRng(i * 17 + 3);
        (g as any).arcade = [0, 0];
        try { for (let b = g.next(), q = 0; b && q < 400; b = g.next(), q++) g.done(thumbDown(b.down, th, rng)); } catch (e) { console.log("TROUBLE", pos, at, (e as Error).message); continue; }
        const res = g.result();
        mark.push(res.grade); if (res.hand) (hand.push(res.hand.v), asked.push(res.hand.n)); snaps.push(g.reports.length); score.push(avg(g.reports.map((x) => x.score))); grow.push(res.growth.reduce((n, x) => n + x.amount, 0));
        for (const [a, v] of Object.entries(res.stats)) line[a] = (line[a] ?? 0) + v / G;
      }
      console.log(`MARK ${pos.padEnd(4)} ${at.padEnd(12)} ovr ${use[0]!.ask.player ? t.overall(use[0]!.ask.player.now) : "?"} thumb ${th}: mark ${avg(mark).toFixed(1)} (swings ${sd(mark).toFixed(1)}), a snap ${avg(score).toFixed(3)} (${sd(score).toFixed(3)}), by hand ${avg(snaps).toFixed(0)}, teaches ${avg(grow).toFixed(1)}, HANDS ${avg(hand).toFixed(3)} (${sd(hand).toFixed(3)}) over ${avg(asked).toFixed(0)} plays | ${Object.entries(line).filter(([, v]) => v >= 0.05).map(([a, v]) => `${a} ${v.toFixed(1)}`).join(" ")}`);
    }
  }
}
process.exit(0);
