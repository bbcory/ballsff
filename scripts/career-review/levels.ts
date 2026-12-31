/**
 * How the open builder's football player plays at each step of his career: first high school game (60), rookie (about 80), finished (95). Whole games, scripted thumb.
 *   bun scripts/career-review/levels.ts <POS> <hs|rookie|done|real|flat90> <games> [thumb 0.55] [first seed]
 * One JSON line a game. Every game another build (the position's roles in turn), another opponent.
 */
import { readFileSync } from "node:fs";
import type { CareerPlayer, CareerPos, Ratings } from "@/lib/career/contract";
import { askFor, newCareer, ovrOf, tableOf, type Kit } from "@/lib/career/core";
import { attrsOf, blankBuild } from "@/lib/career/math";
import { rolesOf, scratch, spendFor } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { CareerSession, TUNE } from "@/lib/career/nfl/engine/session";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { makeRoster } from "@/lib/career/nfl/world/roster";
import { makeRng } from "@/lib/games/rng";
import { autoStep } from "@/lib/career/nfl/engine/auto";
import type { CareerDown } from "@/lib/career/nfl/engine/down";
import { thumbDown } from "../gameday/thumbs";
// WINDOWS=1: his short throws judged as in me.ts WINDOWS, still off in the game. BACKERS=0: linebacker and safety without their bonuses.
{ const me = await import("@/lib/career/nfl/engine/me"); if (process.env["WINDOWS"] === "0") me.WINDOWS.on = false; else if (process.env["WINDOWS"]) me.WINDOWS.on = true; if (process.env["BACKERS"]) me.BACKERS.on = process.env["BACKERS"] !== "0"; if (process.env["LINE"]) (await import("@/lib/rebuild/play/rated")).SOLID.line = Number(process.env["LINE"]); if (process.env["HOLD"]) me.WINDOWS.hold = Number(process.env["HOLD"]); if (process.env["CATCHERS"] === "0") me.CATCHERS.on = false; }
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "QB", at = "hs", n0 = "4", thumb = "0.55", first = "0"] = process.argv.slice(2) as [CareerPos, string, string, string, string], SKILL = Number(thumb), T0 = Date.now(), LIMIT = Number(process.env["SECS"] ?? 540) * 1000;
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const WM = await import("@/lib/career/nfl/world"), k: Kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: WM.world!, scenes: [] };
await WM.ready().catch(() => {}); (await import("@/lib/career/nfl/world/world")).setPack(pack);
/** Throws at the man he covers (a corner's other half: the balls that never come). */
let at_ = 0;
/** A passer by the thumb that can be lazy; everybody else by the career's own, which reads the hole, the corner and the release as a person does. */
function play(d: CareerDown, rng: ReturnType<typeof makeRng>) {
  if (d.job === "qb") return thumbDown(d, SKILL, rng);
  for (let i = 0; i < 2400 && !d.sim.result; i++) {
    autoStep(d, SKILL, rng), d.step();
    const s = d.sim as any, to = s.ball.air?.to;
    if (to && !(s as any).counted && ((s.counted = true), d.me.man === to)) at_++;
  }
  return d.report();
}
// STYLES=1: every team its own way (rebuild/play/style.ts).
// FIELD=rain, snow: slippery (rebuild/play/weather.ts).
// FEET=1: as a new game is played (me.ts FEET, LEVELS); FEET=0: that without the floor for slow feet. Left out: as before both.
if (process.env["FEET"] === "0") (await import("@/lib/career/nfl/engine/me")).FEET.on = false;
// EASE=-0.5: another lean for this position's job (session.ts TUNE).
if (process.env["EASE"]) for (const j of ["qb", "skill", "def"] as const) TUNE.ease[j] = Number(process.env["EASE"]);
const t = k.engine.tables[pos]!, roles = rolesOf(t), attrs = attrsOf(t), save = newSave(pack, 6, 0, 3);
const team = (i: number) => ({ name: save.teams[i]!.nick, ab: save.teams[i]!.ab, c: "#112233", c2: "#ffffff", ovr: 80, roster: rosterOf(save, i) });
for (let i = Number(first); i < Number(first) + Number(n0) && Date.now() - T0 < LIMIT; i++) {
  const cut = t.pies.sets.skill[i % t.pies.sets.skill.length]!, body = t.pies.sets.body[i % t.pies.sets.body.length]!, role = roles[i % roles.length]!;
  const build = spendFor(t, scratch(t, blankBuild(t).body, pieOf(t, cut, body)), role);
  const s = newCareer(k, "nfl", 0, { first: "Test", last: "Player", num: "7", town: "Town", origin: k.world.origins[i % 4]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} } as never, gear: {} }, 2026, 700 + i * 13, 1, true);
  let ask: any;
  if (at === "college") {
    // (A college as the world makes it, his team and theirs from the middle of the pack.)
    let p: CareerPlayer = s.player;
    for (let q = 0; q <= 100; q++) { const now: Ratings = { ...s.player.now }; for (const a of attrs) now[a] = Math.round(s.player.now[a]! + ((build.ceil[a]! - s.player.now[a]!) * q) / 100); p = { ...s.player, now, age: 20, wear: 0 }; if (ovrOf(k, p) >= 70) break; }
    const side = (key: string, str: number) => ({ name: key, ab: key.slice(0, 3).toUpperCase(), c: "#112233", c2: "#ffffff", ovr: str, roster: makeRoster(3, key, str, "college", 2027) });
    ask = { sport: "nfl", mode: "full", level: "college", seed: 700 + i, player: p, us: side("us" + (i % 5), 60), them: side("them" + i, 54 + (i % 4) * 5), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 };
  } else if (at === "hs") {
    const td = k.world.now(s.world, s.player).todos.find((x) => x.kind === "game")!;
    ask = askFor(k, s, td.id, "full");
  } else {
    // (Between how he starts and what he is built to be, everything at the same pace, as far as that overall.)
    const want = at === "rookie" ? 80 : 95, from = s.player.now;
    let p: CareerPlayer = s.player;
    for (let q = 0; q <= 100; q++) { const now: Ratings = { ...from }; for (const a of attrs) now[a] = Math.round(from[a]! + ((build.ceil[a]! - from[a]!) * q) / 100); p = { ...s.player, now, age: at === "rookie" ? 22 : 27, wear: 0 }; if (ovrOf(k, p) >= want) break; }
    // real: one of the league's ten best at the spot, as he is, with the same thumb. flat90: 90 in everything (what the builder never sells).
    if (at === "real") { const m = [...save.players].filter((x) => x.p === pos).sort((x, y) => y.ovr - x.ovr)[i % 10]!; p = { ...p, now: { ...p.now, ...m.a } as Ratings, ceil: { ...p.now, ...m.a } as Ratings }; delete (p as any).open; delete (p as any).pie; }
    if (at === "flat90") p = { ...p, now: Object.fromEntries(Object.keys(p.now).map((x) => [x, 90])) };
    ask = { sport: "nfl", mode: "full", level: "pro", seed: 700 + i, player: p, us: team(i % 32), them: team((i * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60 };
  }
  // WET=acc:-6,agi:-10: everybody on the field so much less, he too (what rain and snow could be: no change in the engine).
  if (process.env["WET"]) {
    const by = process.env["WET"].split(",").map((x) => x.split(":")).map(([k2, v]) => [k2!, Number(v)] as const), wet = (r: any) => ({ ...r, ...Object.fromEntries(by.filter(([k2]) => typeof r[k2] === "number").map(([k2, v]) => [k2, Math.max(25, r[k2] + v)])) });
    ask = { ...ask, player: { ...ask.player, now: wet(ask.player.now) }, us: { ...ask.us, roster: (ask.us.roster as any[]).map((x) => ({ ...x, a: wet(x.a) })) }, them: { ...ask.them, roster: (ask.them.roster as any[]).map((x) => ({ ...x, a: wet(x.a) })) } } as GameAsk;
  }
  // (SET=thp:25: exactly that, at every step.)
  if (process.env["SET"]) ask = { ...ask, player: { ...ask.player, now: { ...ask.player.now, ...Object.fromEntries(process.env["SET"].split(",").map((x) => x.split(":")).map(([a, v]) => [a!, Number(v)])) } } };
  const g: any = new CareerSession(ask, { ...(at === "hs" || at === "college" ? { rotate: true } : {}), ...(process.env["FEET"] ? { steps: true, guess: true, sharp: true } : {}), ...(process.env["WISE"] ? { wise: true } : {}), ...(process.env["STYLES"] ? { styles: true } : {}), ...(process.env["FIELD"] ? { wet: process.env["FIELD"] as "rain" | "snow" } : {}) }), rng = makeRng(i * 31 + 5); g.arcade = [0, 0];
  const ends = process.env["ENDS"] ? (await import("./endings-watch")).watch(g.game) : null;
  let snaps = 0, lit = 0;
  at_ = 0;
  for (let b = g.next(), q = 0; b && q < 400; b = g.next(), q++) { if (b.ready && g.takeOver()) { lit++; b = g.next(); if (!b) break; } g.done(play(b.down, rng)); snaps++; }
  ends?.(Number(process.env["ENDS"]), String(i));
  const r = g.result(), low = attrs.map((a) => [a, ask.player.now[a]] as const).filter(([a]) => !t.open.idle?.includes(a)).sort((x, y) => x[1] - y[1]);
  console.log(JSON.stringify({ pos, at, ease: process.env["EASE"] ?? "", thumb: SKILL, i, role: role.skill.join("+") || "even", ovr: ovrOf(k, { ...s.player, ...ask.player }), us: ask.us.ovr, them: ask.them.ovr, grade: r.grade, won: r.won, score: r.score, snaps, lit, stats: { ...r.stats, ...(pos === "CB" ? { at: at_ } : {}) }, low: low.slice(0, 4), high: low.slice(-3), sec: Math.round((Date.now() - T0) / 1000) }));
}
if (process.env["ENDS"]) console.log(JSON.stringify((await import("./endings-watch")).c, null, 1));
void tableOf; process.exit(0);
