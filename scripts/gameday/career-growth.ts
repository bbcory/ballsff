// How a career's rating goes, season by season, both sports: a man of the open builder, every so many games really played by a scripted thumb and the ones between
// them like the last one. One line of JSON a career goes to OUT.   [OUT=file] [SHOW=1] bun scripts/gameday/career-growth.ts <POS,POS> <0.2|0.55|0.9|sim> <seed> [every]
import { appendFileSync, readFileSync } from "node:fs";
import type { CareerPos, CareerSport } from "@/lib/career/contract";
import { act, askFor, finishGame, newCareer, ovrOf, simGame, type Kit } from "@/lib/career/core";
import { openTo } from "@/lib/career/form";
import { attrsOf, blankBuild, breakthrough, breakWorth, place, raiseMax } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { Thumb } from "@/lib/career/nba/engine/thumb";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { makeRng } from "@/lib/games/rng";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const kits: Record<CareerSport, Kit> = {
  nfl: { engine: (await import("@/lib/career/nfl/engine")).engine!, world: (await import("@/lib/career/nfl/world")).world!, scenes: [] },
  nba: { engine: (await import("@/lib/career/nba/engine")).engine!, world: (await import("@/lib/career/nba/world")).world!, scenes: [] },
};
await (await import("@/lib/career/nfl/world")).ready().catch(() => {});
(await import("@/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json"));
(await import("@/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
// NOFORM=1: without how-he-plays (form.ts), for the "before" of a count.
if (process.env["NOFORM"]) for (const x of Object.values(kits)) delete x.engine.growth.hand;
// SHOW=1: with the arcade look's rules (one lesson a game in football).
const SHOW = !!process.env["SHOW"];
const [list = "WR", thumb = "sim", seed0 = "1", every0 = "8"] = process.argv.slice(2), skill = thumb === "sim" ? null : Number(thumb), EVERY = Number(every0), OUT = process.env["OUT"], T0 = Date.now();
// MODE=moments: the short game. YEARS=2: only the first so many seasons. OLD="open: nfl rookie": goes on with a career of the old set (career/old).
const MODE = (process.env["MODE"] ?? "full") as "full" | "moments", MOST = Number(process.env["YEARS"] ?? 99), OLD = process.env["OLD"];
const old = OLD ? JSON.parse((await import("node:zlib")).brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [(await import("node:zlib")).constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString())[OLD] : null;
const NBA = new Set(["PG", "SG", "SF", "PF", "C"]);
for (const pos of (old ? [old.player.pos] : list.split(",")) as CareerPos[]) {
  const sport: CareerSport = NBA.has(pos) ? "nba" : "nfl", k = kits[sport], t = k.engine.tables[pos]!, i = Number(seed0), earn = sport === "nba" ? { earn: true } : undefined;
  const cut = t.pies!.sets.skill[i % t.pies!.sets.skill.length]!, body = t.pies!.sets.body[i % t.pies!.sets.body.length]!, roles = rolesOf(t);
  const build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, cut, body)), roles[i % roles.length]!);
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[i % 4]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 700 + i * 13, 1, SHOW);
  if (old) s = { ...old, story: { ...old.story, queue: [] } };
  const opt = { ...earn, show: SHOW };
  const attrs = attrsOf(t), worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20) + 0.01]; }));
  const years: any[] = []; let y: any = null, last: any = null, since = 0, stage = "", hands = 0, games = 0, firstUp = 0, firstOvr = 0; const trouble: string[] = [];
  const whole = (p: any) => attrs.reduce((n, a) => n + p.now[a]! + (p.part[a] ?? 0), 0);
  const o0 = ovrOf(k, s.player);
  for (let n = 0; n < 6000; n++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage === "retired" || s.player.age > 36) break;
    const key = `${now.season}${now.stage === "predraft" ? "college" : now.stage}`;
    if ((!y || y.key !== key) && years.length >= MOST) break;
    if (!y || y.key !== key) years.push((y = { key, stage: now.stage, age: s.player.age, from: ovrOf(k, s.player), to: 0, best: 0, games: 0, ups: 0, none: 0, grade: 0, by: 0, pts: 0, raw: 0, fromPts: 0, stats: {}, hand: {} }));
    const todo = now.todos[0];
    if (!todo) break;
    if (todo.kind === "game") {
      const was = s.player; let out: any;
      if (skill === null) out = simGame(k, s, todo.id, opt);
      else {
        const ask = askFor(k, s, todo.id, MODE, earn);
        if (!last || now.stage !== stage || ++since >= EVERY) {
          since = 0; stage = now.stage; hands++;
          const rng = makeRng(hands * 7 + i);
          try {
          if (sport === "nba") {
            const g = new CareerGame(ask, { ease: 0.3, cpu: 0, arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true } as any);
            while (g.carry()) { const th = new Thumb(g.hoop as any, rng, skill); for (let q = 0; q < 32400; q++) { th.press(); if (g.tick()) break; } g.settle(); }
            last = g.result();
          } else {
            const g = new CareerSession(ask, { rotate: true }); (g as any).arcade = [0, 0];
            for (let b = g.next(), q = 0; b && q < 400; b = g.next(), q++) g.done(thumbDown(b.down, skill, rng));
            last = g.result();
          }
          } catch (e) { trouble.push(`${now.season} ${now.stage} ${s.player.age}: ${(e as Error).message} | role ${JSON.stringify(ask.role)}, his team has ${(ask.us.roster as any[]).filter((x) => x.p === pos).length} at his spot, seed ${ask.seed}`); if (process.env["KEEP"]) (await import("node:fs")).writeFileSync(process.env["KEEP"]!, JSON.stringify(ask)); last = simGame(k, s, todo.id, opt).result; }
          y.by++;
          for (const [a, v] of Object.entries(last.stats as Record<string, number>)) y.hand[a] = (y.hand[a] ?? 0) + v;
          out = { ...finishGame(k, s, todo.id, ask, last, opt), result: last };
        } else {
          // (Between them his line and what it taught him are the last one's; who won is the simulated game's.)
          const sim = simGame(k, s, todo.id, opt).result, r = { ...last, won: sim.won, score: sim.score, moments: sim.moments, injury: undefined, ...(sim.box ? { box: sim.box } : {}) };
          out = { ...finishGame(k, s, todo.id, ask, r, opt), result: r };
        }
      }
      s = out.save; games++;
      const up = attrs.filter((a) => s.player.now[a]! > was.now[a]!).length;
      y.raw += whole(s.player) - whole(was);
      y.games++; y.ups += up; if (!up) y.none++; y.grade += out.result.grade; y.form = s.player.form;
      for (const [a, v] of Object.entries(out.result.stats as Record<string, number>)) y.stats[a] = (y.stats[a] ?? 0) + v;
      if (up && !firstUp) firstUp = games;
      if (!firstOvr && ovrOf(k, s.player) > o0) firstOvr = games;
    } else {
      const open = todo.options?.filter((x) => !x.locked) ?? [], col = k.world.history(s.world).filter((l) => l.stage === "college").length;
      const o = open.find((x) => x.id === "declare" && col >= (sport === "nfl" ? 3 : 1)) ?? (/choice/.test(todo.id) ? (open.find((x) => x.id === "film" && now.stage !== "hs" && sport === "nfl") ?? open.find((x) => /reps|weights|lift|extra/.test(x.id))) : undefined) ?? open.find((x) => !/retire|declare|transfer/.test(x.id)) ?? open[0];
      s = act(k, s, todo.id, { ...(o ? { option: o.id } : {}), score: skill === null ? 60 : Math.round(34 + skill * 57) }, { show: SHOW }).save;
    }
    s = { ...s, story: { ...s.story, queue: [] } };
    let p = s.player, gave = 0;
    while (p.breaks > 0) { const c = attrs.filter((x) => p.ceil[x]! < raiseMax(t, p, x)).sort((a, b) => worth[b]! * breakWorth(p.ceil[b]!) - worth[a]! * breakWorth(p.ceil[a]!))[0]; if (!c) break; const q = breakthrough(p, c, t); if (q === p) break; p = q; }
    while (p.points > 0) { const top = SHOW ? openTo(p, k.engine) : p.ceil, c = attrs.filter((x) => p.now[x]! < top[x]!).sort((a, b) => worth[b]! - worth[a]!)[0]; if (!c) break; p = place(p, c, top); y.pts++; y.fromPts += whole(p) - whole(s.player) - gave; gave = whole(p) - whole(s.player); }
    s = { ...s, player: p };
    y.to = ovrOf(k, p); y.best = Math.max(y.best, y.to);
  }
  const won: Record<string, number> = {};
  for (const f of s.facts) if (["award", "title", "record", "allpro", "mvp", "allstar", "allamerican"].includes(f.k)) won[f.k] = (won[f.k] ?? 0) + 1;
  const row = JSON.stringify({ sport, pos, thumb, seed: i, mend: SHOW ? "arcade" : "", mode: skill === null ? "sim" : MODE, old: OLD ?? "", start: o0, goal: t.overall(build.ceil), firstUp, firstOvr, games, hands, trouble, won, sec: Math.round((Date.now() - T0) / 1000), years });
  if (OUT) appendFileSync(OUT, row + "\n");
  else console.log("JSON " + row);
  for (const x of trouble) console.log("TROUBLE", pos, thumb, i, x);
  console.log(pos, thumb, i, `${o0} to ${Math.max(...years.map((q) => q.best))} (goal ${t.overall(build.ceil)}), first rating up in game ${firstUp}, first overall in ${firstOvr}, ${years.length} seasons, ${hands} by hand, ${Math.round((Date.now() - T0) / 1000)} s`, years.map((q) => `${q.age}:${q.to}`).join(" "));
}
process.exit(0);
