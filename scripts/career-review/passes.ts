import { PlaySim } from "@/lib/rebuild/play/sim";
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
{ const me = await import("@/lib/career/nfl/engine/me"); if (process.env["WINDOWS"] === "0") me.WINDOWS.on = false; else if (process.env["WINDOWS"]) (me.WINDOWS.on = true), Number(process.env["WINDOWS"]) > 1 && ((me.WINDOWS.from = Number(process.env["WINDOWS"])), (me.WINDOWS.full = me.WINDOWS.from + 8)); if (process.env["BACKERS"]) me.BACKERS.on = process.env["BACKERS"] !== "0"; if (process.env["LINE"]) (await import("@/lib/rebuild/play/rated")).SOLID.line = Number(process.env["LINE"]); if (process.env["HOLD"]) me.WINDOWS.hold = Number(process.env["HOLD"]); if (process.env["CATCHERS"] === "0") me.CATCHERS.on = false; }
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "QB", at = "hs", n0 = "4", thumb = "0.55", first = "0"] = process.argv.slice(2) as [CareerPos, string, string, string, string], SKILL = Number(thumb), T0 = Date.now(), LIMIT = Number(process.env["SECS"] ?? 540) * 1000;
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8"));
const WM = await import("@/lib/career/nfl/world"), k: Kit = { engine: (await import("@/lib/career/nfl/engine")).engine!, world: WM.world!, scenes: [] };
await WM.ready().catch(() => {}); (await import("@/lib/career/nfl/world/world")).setPack(pack);
/** Throws at the man he covers (a corner's other half: the balls that never come). */
let at_ = 0;
const THROWN: any[] = [], BOLD = Number(process.env["BOLD"] ?? 0); let FOE = 0;
/** TRIALS on top of the game, only here: TIGHT = how much sooner a good defender breaks on a ball under ten yards (0.3: by up to 30 %), LONG = how much later on one of 18 and up, HANG = this much easier to catch that far. */
const [TIGHT, LONG, HANG] = ["TIGHT", "LONG", "HANG"].map((x) => Number(process.env[x] ?? 0)) as [number, number, number];
{
  const P = PlaySim.prototype as any, react = P.reactOf, odds = P.catchOdds;
  P.reactOf = function (e: any, to: any) {
    const v = react.call(this, e, to), good = Math.max(0, Math.min(1, ((e.man === to.id ? e.p.a.man : e.p.a.zon) - 65) / 25));
    return (BACK || to.y > 0) && to.y < 10 ? v * (1 - TIGHT * good) : to.y >= 18 ? v * (1 + LONG) : v;
  };
  P.catchOdds = function (r: any, d: any, dR: number, dD: number, depth: number, ...x: any[]) {
    if (BACK && depth < 1) depth = 1;
    const o = odds.call(this, r, d, dR, dD, depth, ...x);
    if (depth >= 18) o.p += HANG;
    if (SNUG && o.contested && depth > 0 && depth < 10) o.p -= SNUG * ((o.reach - dD) / o.reach);
    return o;
  };
}
// BACK=1: a ball behind the line is covered like any short one. SPRAY=1.5: he misses by so much more under 18 yards.
const SNUG = Number(process.env["SNUG"] ?? 0), BACK = !!process.env["BACK"], SPRAY = Number(process.env["SPRAY"] ?? 1);
{ const P = PlaySim.prototype as any, spread = P.spread; P.spread = function (depth: number, ...x: any[]) { return spread.call(this, depth, ...x) * (depth < 18 ? SPRAY : 1); }; }
/** A passer by the thumb that can be lazy; everybody else by the career's own, which reads the hole, the corner and the release as a person does. */
function play(d: CareerDown, rng: ReturnType<typeof makeRng>) {
  if (d.job === "qb") {
    const sim = d.sim as any, launch = sim.launch; let shot: any = null;
    sim.launch = (r: any, ...x: any[]) => { shot ??= { foe: FOE, ring: sim.rings[r.id] ?? -1, t: sim.t, screen: sim.o.play.kind === "screen" }; return launch.call(sim, r, ...x); };
    // BOLD: a person also goes for the long one that isn't green, this often each look when it is better than two in five.
    if (BOLD) { const step = d.step.bind(d); let n = 0; (d as any).step = () => { if (sim.phase === "live" && !shot && sim.t > 1.7 && ++n % 6 === 0 && rng.next() < BOLD) { const far = [...sim.targets].filter((x: any) => x.y >= 17 && (sim.open[x.id] ?? 0) > 0.4).sort((a: any, b: any) => sim.open[b.id] - sim.open[a.id])[0] as any; if (far && sim.lookAt(far.id)) sim.throwTo(far.id, 0.5); } return step(); }; }
    const rep = thumbDown(d, SKILL, rng), res = sim.result;
    if (shot && res) THROWN.push({ ...shot, air: res.air ?? 0, kind: res.kind, yards: res.yards ?? 0, td: !!res.td, note: String(res.note ?? "").replace(/ by .*| knocks.*/, "") });
    return rep;
  }
  for (let i = 0; i < 2400 && !d.sim.result; i++) {
    autoStep(d, SKILL, rng), d.step();
    const s = d.sim as any, to = s.ball.air?.to;
    if (to && !(s as any).counted && ((s.counted = true), d.me.man === to)) at_++;
  }
  return d.report();
}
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
  // (SET=thp:25: exactly that, at every step.)
  if (process.env["SET"]) ask = { ...ask, player: { ...ask.player, now: { ...ask.player.now, ...Object.fromEntries(process.env["SET"].split(",").map((x) => x.split(":")).map(([a, v]) => [a!, Number(v)])) } } };
  const g: any = new CareerSession(ask, { ...(at === "hs" || at === "college" ? { rotate: true } : {}), ...(process.env["FEET"] ? { steps: true, sharp: true } : {}) }), rng = makeRng(i * 31 + 5); g.arcade = [0, 0];
  FOE = (ask.them.roster as any[]).filter((x) => ["CB", "S", "LB"].includes(x.p)).map((x) => (x.a.man + x.a.zon) / 2).sort((x, y) => y - x).slice(0, 6).reduce((x, y) => x + y / 6, 0);
  let snaps = 0, lit = 0;
  at_ = 0;
  for (let b = g.next(), q = 0; b && q < 400; b = g.next(), q++) { if (b.ready && g.takeOver()) { lit++; b = g.next(); if (!b) break; } g.done(play(b.down, rng)); snaps++; }
  const r = g.result(), low = attrs.map((a) => [a, ask.player.now[a]] as const).filter(([a]) => !t.open.idle?.includes(a)).sort((x, y) => x[1] - y[1]);
  console.log(JSON.stringify({ pos, at, ease: process.env["EASE"] ?? "", thumb: SKILL, i, role: role.skill.join("+") || "even", ovr: ovrOf(k, { ...s.player, ...ask.player }), us: ask.us.ovr, them: ask.them.ovr, grade: r.grade, won: r.won, score: r.score, snaps, lit, stats: { ...r.stats, ...(pos === "CB" ? { at: at_ } : {}) }, low: low.slice(0, 4), high: low.slice(-3), sec: Math.round((Date.now() - T0) / 1000) }));
}
const foes = THROWN.map((x) => x.foe).sort((x, y) => x - y), MID = foes[Math.floor(foes.length / 2)] ?? 0;
const rows: [string, (x: any) => boolean][] = [["behind", (x) => x.air <= 0], ["1-9", (x) => x.air > 0 && x.air < 10], ["10-17", (x) => x.air >= 10 && x.air < 18], ["18+", (x) => x.air >= 18], ["all", () => true], ["weak defenses", (x) => x.foe < MID], ["good defenses", (x) => x.foe >= MID]];
for (const [name, f] of rows) { const r = THROWN.filter(f), n = r.length || 1, c = (g: (x: any) => boolean) => r.filter(g).length; console.log("DEPTH " + [process.env["NAME"] ?? "now", SKILL, at, name, `${((100 * r.length) / Math.max(1, THROWN.length)).toFixed(0)}% of throws`, `${((100 * c((x) => x.kind === "pass")) / n).toFixed(0)}% complete`, `${(r.reduce((t, x) => t + x.yards, 0) / n).toFixed(1)} yd a throw`, `green ${((100 * c((x) => x.ring === 2)) / n).toFixed(0)}% yellow ${((100 * c((x) => x.ring === 1)) / n).toFixed(0)}%`, `td ${c((x) => x.td)} int ${c((x) => x.kind === "int")}`].join(" | ")); }
const why: Record<string, number> = {}; for (const x of THROWN) if (x.kind !== "pass") why[`${x.kind}:${x.note}`] = (why[`${x.kind}:${x.note}`] ?? 0) + 1;
console.log("WHY " + JSON.stringify(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 9)));
void tableOf; process.exit(0);
