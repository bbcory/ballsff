/**
 * A passer's whole career in the real league, every so many games really played by hand (thumbs.ts), the games between counting like the last one: per league season his line, his marks and what
 * he won, and who won it otherwise. For: do awards and grades still fit after a change to the game (Dec 30, 2026: me.ts LEVELS).
 *   [OFF=1] bun scripts/gameday/career-awards.ts <POS> <thumb 0.55> <first seed> <careers> [every 4]
 */
import { readFileSync } from "node:fs";
import { act, askFor, finishGame, newCareer, ovrOf, simGame, type Kit } from "@/lib/career/core";
import { attrsOf, blankBuild, breakthrough, breakWorth, place, raiseMax } from "@/lib/career/math";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { LEVELS } from "@/lib/career/nfl/engine/me";
import { openSession } from "@/lib/career/nfl/engine/open";
import { makeRng } from "@/lib/games/rng";
import { thumbDown } from "./thumbs";
// WINDOWS=1: his short throws judged as in me.ts WINDOWS, still off in the game. BACKERS=0: linebacker and safety without their bonuses.
// FAIR=0: no shared tackles, and the vote as it was.
if (process.env["FAIR"] === "0") { (await import("@/lib/career/nfl/engine/down")).SHARED.on = false; Object.assign((await import("@/lib/rebuild/awards")).OWN, { LB: undefined, S: undefined, CB: undefined, EDGE: undefined }); }
{ const me = await import("@/lib/career/nfl/engine/me"); if (process.env["WINDOWS"] === "0") me.WINDOWS.on = false; else if (process.env["WINDOWS"]) (me.WINDOWS.on = true), Number(process.env["WINDOWS"]) > 1 && ((me.WINDOWS.from = Number(process.env["WINDOWS"])), (me.WINDOWS.full = me.WINDOWS.from + 8)); if (process.env["BACKERS"]) me.BACKERS.on = process.env["BACKERS"] !== "0"; if (process.env["LINE"]) (await import("@/lib/rebuild/play/rated")).SOLID.line = Number(process.env["LINE"]); if (process.env["HOLD"]) me.WINDOWS.hold = Number(process.env["HOLD"]); if (process.env["CATCHERS"] === "0") me.CATCHERS.on = false; }
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "QB", th0 = "0.55", first = "0", many = "1", every = "4"] = process.argv.slice(2), TH = Number(th0), T0 = Date.now(), LIMIT = Number(process.env["SECS"] ?? 1500) * 1000;
if (process.env["OFF"]) LEVELS.on = false;
// TOP=-3,5: the rush and the coverage a finished passer meets in the pros.
if (process.env["TOP"]) { const [r, c] = process.env["TOP"].split(",").map(Number); LEVELS.pro.rush[1] = r!; LEVELS.pro.cover = c!; }
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), WM = await import("@/lib/career/nfl/world");
await WM.ready().catch(() => undefined);
(await import("@/lib/career/nfl/world/world")).setPack(pack);
const k: Kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: WM.world!, scenes: [] }, t = k.engine.tables[pos as "QB"]!, attrs = attrsOf(t);
const worth = Object.fromEntries(attrs.map((x) => { const at = (v: number) => t.overall(Object.fromEntries(attrs.map((y) => [y, 75 + (y === x ? v : 0)]))); return [x, at(20) - at(-20)]; }));
for (let i = Number(first); i < Number(first) + Number(many) && Date.now() - T0 < LIMIT; i++) {
  const roles = rolesOf(t), build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[i % t.pies.sets.skill.length]!, t.pies.sets.body[i % t.pies.sets.body.length]!)), roles[i % roles.length]!);
  let s: any = newCareer(k, "nfl", 0, { first: "T", last: "P", num: "7", town: "Town", origin: k.world.origins[0]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 40 + i * 31, 1);
  let last: any = null, since = 0, at = "", hands = 0, filed = 0;
  const marks: number[] = [];
  for (let n = 0; n < 6000 && Date.now() - T0 < LIMIT; n++) {
    const now = k.world.now(s.world, s.player), todo = now.todos[0];
    if (!todo || now.stage === "retired" || s.player.age > 31) break;
    const pro = s.world.pro, season = pro?.league?.season, rated = ovrOf(k, s.player), age = s.player.age;
    if (todo.kind === "game") {
      const ask: any = askFor(k, s, todo.id, "full"), sits = !(ask.role.starter || ask.role.share >= 0.5), key = `${now.stage}:${season ?? age}`;
      if (sits) s = simGame(k, s, todo.id, { show: true }).save;
      else {
        if (!last || at !== key || ++since >= Number(every)) {
          (since = 0), (at = key), hands++;
          const g = openSession(ask, { arcade: true, rotate: true }), rng = makeRng(i * 1009 + hands);
          for (let b = g.next(), q = 0; b && q < 400; b = g.next(), q++) { if (b.ready && g.takeOver()) { b = g.next(); if (!b) break; } g.done(thumbDown(b.down, TH, rng)); }
          last = g.result();
        }
        // (Between: his line and his mark are the last one's, who won is the simmed game's.)
        const sim = since ? simGame(k, s, todo.id, {}).result : last;
        marks.push(last.grade);
        s = finishGame(k, s, todo.id, ask, { ...last, won: sim.won, score: sim.score, moments: sim.moments }, { show: true }).save;
      }
    } else { const o: any[] = todo.options?.filter((x) => !x.locked) ?? [], col = k.world.history(s.world).filter((l) => l.stage === "college").length; const p = o.find((x) => x.id === "declare" && col >= 3) ?? (/choice/.test(todo.id) ? (o.find((x) => x.id === "film" && now.stage !== "hs") ?? o.find((x) => /reps|weights|lift|extra/.test(x.id))) : undefined) ?? o.find((x) => !/retire|declare|transfer/.test(x.id)) ?? o[0]; s = act(k, s, todo.id, { ...(p ? { option: p.id } : {}), score: 65 }).save; }
    let p = s.player;
    while (p.breaks > 0) { const c = attrs.filter((x) => p.ceil[x]! < raiseMax(t, p, x)).sort((a, b) => worth[b]! * breakWorth(p.ceil[b]!) - worth[a]! * breakWorth(p.ceil[a]!))[0]; if (!c) break; p = breakthrough(p, c, t); }
    while (p.points > 0) { const c = attrs.filter((x) => p.now[x]! < p.ceil[x]!).sort((a, b) => worth[b]! - worth[a]!)[0]; if (!c) break; p = place(p, c); }
    s = { ...s, player: p, story: { ...s.story, queue: [] } };
    // A league season went into the book.
    const book = k.world.history(s.world).filter((l: any) => l.stage === "pro");
    if (book.length > filed) {
      filed = book.length;
      const l: any = book.at(-1), y = l.season, aw = s.world.pro.league.awards.filter((a: any) => a.s === y), mvp = aw.find((a: any) => a.k === "mvp"), ap = aw.find((a: any) => a.k === "ap1" && a.pos === pos), has = (f: string) => s.facts.filter((x: any) => x.k === f).length;
      console.log(JSON.stringify({ i, off: !!process.env["OFF"], top: process.env["TOP"] ?? "", th: TH, year: filed, age, ovr: rated, gp: l.gp, rec: l.record, st: l.stats, mark: marks.length ? Math.round(marks.reduce((a, b) => a + b, 0) / marks.length) : null, mvp: has("mvp"), ap1: has("allpro"), pb: has("allstar"), who: mvp && { pos: mvp.pos, why: mvp.why }, ap: ap?.why, grade: l.grade, finish: l.finish }));
      marks.length = 0;
    }
  }
  console.log(JSON.stringify({ i, end: true, age: s.player.age, seasons: filed, hands, sec: Math.round((Date.now() - T0) / 1000) }));
}
process.exit(0);
