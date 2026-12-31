/**
 * What a basketball game is like to play on defense, in numbers: how long you wait, how often there is something to do,
 * and whether what you do matters.
 *   bun scripts/gameday/hoops-feel.ts <solo|franchise|hs|pro|half> [arcade|now] [defense bot] [offense bot] [games]
 * "A chance" = a moment STEAL or CONTEST could do something: the ball shown or a pass he can reach, a shot going up
 * near him, a rebound coming down near him. (In today's game: the end of a dribble move, a catch, a shot within 9.5 feet.)
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { FIVE } from "../../src/lib/park/game/gold";
import { cueFor } from "../../src/lib/rebuild/nba/play/arcade";
import { WholeThumb, type DefStyle, type OffStyle } from "../../src/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer, type PPlayer } from "../../src/lib/rebuild/nba/play/sim";
import type { NbaPack } from "../../src/lib/rebuild/nba/pack";

const [what = "solo", how = "now", def = "ordinary", off = "ordinary", N = "4"] = process.argv.slice(2) as [string, string, DefStyle, OffStyle, string];
const arcade = how === "arcade";
const games = Number(N);
const FLOW = !!process.env["FLOW"];
const STUNTS = !!process.env["STUNTS"];
/** GUARD=1: Park's defense for his own man (`ArcadeRules.guard`). STEERS=1: the thumb stays on the stick on defense, as most people's does. */
const GUARD = process.env["GUARD"] === "1", STEERS = process.env["STEERS"] === "1";
const PLAYS = !!process.env["PLAYS"];
/** SIM=1: nobody plays, the league's own engine does the whole game (what the box scores should look like). */
const simmed = process.env["SIM"] === "1";
// (FIVE='{"green":0.8}': other sizes for the gold of five on five and career, on trial.)
Object.assign(FIVE, JSON.parse(process.env["FIVE"] ?? "{}"));
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const ORDER = ["PG", "SG", "SF", "PF", "C"];
const roster = (t: number): PPlayer[] => {
  const ps = pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg);
  const five = ps.slice(0, 5).sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht);
  return [...five, ...ps.slice(5, 10)].map(toPlayer);
};

const side = () => ({ trips: 0, sec: [] as number[], pts: 0, stl: 0, blk: 0, lost: 0, fga: 0, fgm: 0, tpa: 0, tpm: 0, fta: 0, dunk: 0, oop: 0 });
const R = { d: side(), o: side(), chances: 0, empty: 0, waits: [] as number[], myStl: 0, myBlk: 0, walls: 0, tips: 0, fires: [0, 0] as [number, number], lead: [] as number[], real: 0, game: 0, res: [] as number[], touch: 0, reach: {} as Record<string, number> };

/** Watch one HoopSim from the person's chair. Returns a function to call after each step. */
function watch(sim: HoopSim, team: 0 | 1, thumb: WholeThumb) {
  let seen = sim.events.length;
  let key = "";
  let t = 0;
  let quiet = 0;
  let longest = 0;
  let got = 0;
  let was = false;
  let touched = false;
  let role: 0 | 1 = 0;
  // (Who he was before this step: a steal hands a person the thief.)
  let mine = thumb.me()?.i ?? -1;
  let cues = "";
  const close = () => {
    if (!key || t < 20) return;
    const z = role === 1 ? R.d : R.o;
    z.trips++;
    z.sec.push(t / 60);
    if (role === 1) {
      R.waits.push(Math.max(longest, quiet) / 60);
      if (!got) R.empty++;
    } else if (touched) R.touch++;
  };
  return () => {
    const me = thumb.me();
    const r: 0 | 1 = sim.game ? (sim.offTeam === team ? 0 : 1) : sim.human[1] ? 1 : 0;
    const now = sim.phase === "live" ? `${sim.trips}:${sim.offTeam}` : "";
    if (now !== key) {
      close();
      key = now;
      t = quiet = longest = got = 0;
      was = touched = false;
      role = r;
    }
    if (key) {
      t++;
      R.real++;
      if (me && role === 0 && sim.ball.state === "held" && sim.ball.holder === me.i) touched = true;
      if (me && role === 1) {
        let on = false;
        if (sim.arcade) on = cueFor(sim, me).act !== "";
        else {
          const h = sim.ball.state === "held" ? sim.ents[sim.ball.holder] : null;
          on = (!!h && h.side === 0 && Math.hypot(h.x - me.x, h.y - me.y) < 4.3 && ((h.mv > 0 && h.mv < 11) || h.caught < 14)) || sim.ents.some((o) => o.side === 0 && o.shot && o.shot.rel < 0 && Math.hypot(o.x - me.x, o.y - me.y) < 9.5) || (sim.reb && Math.hypot(sim.ball.x - me.x, sim.ball.y - me.y) < 8);
        }
        if (on && !was) {
          got++;
          R.chances++;
          longest = Math.max(longest, quiet);
          quiet = 0;
        }
        was = on;
        if (!on) quiet++;
      }
    }
    const after = thumb.me();
    for (; seen < sim.events.length; seen++) {
      const e = sim.events[seen]! as any;
      const ent = sim.ents[e.by ?? e.e];
      const d = r === 1 || (e.k === "steal" && sim.game && sim.ents[e.by]?.team === team);
      const z = d ? R.d : R.o;
      if (e.k === "steal") {
        z.stl++;
        if (d && ent?.i === mine) R.myStl++;
      } else if (e.k === "block") {
        z.blk++;
        if (d && ent?.i === mine) R.myBlk++;
      } else if (e.k === "clock") z.lost++;
      else if (e.k === "make") {
        z.pts += e.pts;
        if (e.oop) z.oop++;
      } else if (e.k === "ft" && e.made) z.pts++;
      else if (e.k === "wall") R.walls++;
      else if (e.k === "tip") R.tips++;
      else if (e.k === "fire") R.fires[e.team === team ? 0 : 1]++;
      else if (e.k === "release") {
        if (e.kind === "ft") z.fta++;
        else {
          z.fga++;
          if (e.three) z.tpa++;
          if (e.kind === "dunk") z.dunk++;
        }
      }
      if (e.k === "reach" && e.e === mine) {
        const c = arcade ? cues : "";
        const k = `${c}${e.timed ? " gold" : " off"}${e.ok ? " got it" : ""}`;
        R.reach[k] = (R.reach[k] ?? 0) + 1;
      }
      if (e.k === "make") {
        z.fgm++;
        if (e.pts === 3) z.tpm++;
      }
    }
    mine = after?.i ?? -1;
    cues = after && sim.arc ? cueFor(sim, after).what || "nothing" : "";
  };
}
const box: Record<string, number>[] = [];

if (what === "solo" || what === "half") {
  for (let g = 0; g < games; g++) {
    const a = roster((g * 5) % 30);
    const b = roster((g * 5 + 7) % 30);
    const opt = arcade ? { arcade: { ...(process.env["READ"] ? { read: true } : {}), ...(FLOW ? { flow: true } : {}), ...(PLAYS ? { plays: true } : {}), ...(STUNTS ? { stunts: true } : {}), ...(GUARD ? { guard: true } : {}) } } : {};
    const sim = what === "solo" ? new HoopSim({ seed: 100 + g, off: [], teams: [a, b], mode: "game", quarter: 4, human: [true, false], ease: 0.3, ...opt }) : new HoopSim({ seed: 100 + g, off: b.slice(0, 5), def: a.slice(0, 5), mode: "half", human: [false, true], ...opt });
    const th = new WholeThumb(sim, what === "solo" ? 0 : 1, makeRng(g + 1), off, def);
      th.steers = STEERS;
    const w = watch(sim, what === "solo" ? 0 : 1, th);
    for (let k = 0; k < 60 * 60 * (what === "half" ? 6 : 60) && sim.phase !== "final"; k++) {
      th.press();
      sim.step();
      w();
    }
    if (what === "solo") {
      R.res.push(sim.score[0] - sim.score[1]);
      box.push({ hs: sim.score[0], as: sim.score[1] });
    }
  }
} else if (what === "franchise") {
  await import("../../src/lib/rebuild/nba/wire");
  const { newSave } = await import("../../src/lib/rebuild/nba/league");
  const { simDay, userGameToday } = await import("../../src/lib/rebuild/nba/season");
  const { PlayedGame, startPlayed } = await import("../../src/lib/rebuild/nba/play/franchise");
  for (let g = 0; g < games; g++) {
    const s = newSave(pack, { slot: 0, team: (g * 3) % 30, seed: 5 + g, start: "today" } as Parameters<typeof newSave>[1]);
    for (let k = 0; k < 10 && !userGameToday(s); k++) simDay(s);
    startPlayed(s, arcade);
    const game = new PlayedGame(s, userGameToday(s)!, (Number(process.env["AMOUNT"]) || 2) as 2, { ease: 0.3, ...(arcade ? { arcade: true, flow: FLOW, plays: PLAYS, stunts: STUNTS, guard: GUARD } : {}) });
    while (game.carry()) {
      if (simmed) {
        game.leave();
        break;
      }
      const h = game.hoop!;
      const th = new WholeThumb(h, game.me, makeRng(g + 1), off, def);
      th.steers = STEERS;
      const w = watch(h, game.me, th);
      while (h.phase !== "final") {
        th.press();
        h.step();
        w();
      }
      game.settle();
    }
    const r = game.result();
    const mine = game.me === 0 ? r.hs - r.as : r.as - r.hs;
    R.res.push(mine);
    const { BX } = await import("../../src/lib/rebuild/nba/types");
    const sum = (ls: number[][], k: number) => ls.reduce((a, l) => a + l[k]!, 0);
    const L = game.me === 0 ? r.hl : r.al;
    const T = game.me === 0 ? r.al : r.hl;
    box.push({ us: sum(L, BX.pts), them: sum(T, BX.pts), stl: sum(L, BX.stl), blk: sum(L, BX.blk), tov: sum(L, BX.tov), themTov: sum(T, BX.tov), fga: sum(L, BX.fga), fgPct: Math.round((100 * sum(L, BX.fgm)) / sum(L, BX.fga)), themFg: Math.round((100 * sum(T, BX.fgm)) / sum(T, BX.fga)), themFga: sum(T, BX.fga), reb: sum(L, BX.orb) + sum(L, BX.drb), fta: sum(L, BX.fta), ast: sum(L, BX.ast), bestStl: Math.max(...L.map((l) => l[BX.stl]!)), bestBlk: Math.max(...L.map((l) => l[BX.blk]!)) });
  }
} else {
  const { newCareer } = await import("../../src/lib/career/core");
  const { loadScenes } = await import("../../src/lib/career/story");
  const { CareerGame } = await import("../../src/lib/career/nba/engine/game");
  const { hsAsk } = await import("../../src/lib/career/nba/world/hs");
  const E: any = await import("../../src/lib/career/nba/engine/index.ts");
  const W: any = await import("../../src/lib/career/nba/world/index.ts");
  (await import("../../src/lib/career/nba/world/league")).givePack(pack as never);
  const kit: any = { engine: E.engine, world: W.world, scenes: await loadScenes("nba", W.world.scenes) };
  const only = process.env["POS"];
  for (let g = 0; g < games; g++) {
    const pos = only ?? ORDER[g % 5]!;
    const s: any = newCareer(kit, "nba", 0, { first: "D", last: "H", num: "4", town: "Morristown, TN", origin: "bluechip", build: kit.engine.tables[pos].starters[1].build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} }, gear: {} } as any, 2025, 40 + g, 0);
    let ask: any = hsAsk(s.world, s.player, g % 5, "full");
    if (what === "pro") {
      // The same player with a few years behind him, on a league team, a starter.
      const now: Record<string, number> = {};
      for (const k of Object.keys(s.player.now)) now[k] = Math.round(s.player.now[k] + ((s.player.ceil[k] ?? s.player.now[k]) - s.player.now[k]) * 0.6);
      const p = { ...s.player, now, age: 24 };
      const { mePlayer } = await import("../../src/lib/career/nba/world/ratings");
      const t = (g * 5) % 30;
      const o = (g * 5 + 11) % 30;
      const view = (x: number, r: PPlayer[]) => ({ name: pack.teams[x]!.n, ab: pack.teams[x]!.ab, c: pack.teams[x]!.c, c2: pack.teams[x]!.c2, ovr: 78, roster: r });
      const r = roster(t);
      const at = r.findIndex((x) => x.p === pos);
      r[at < 0 ? 4 : at] = mePlayer(p);
      ask = { sport: "nba", mode: "full", level: "pro", seed: 900 + g, player: p, us: view(t, r), them: view(o, roster(o)), home: g % 2 === 0, role: { starter: true, share: 0.7 }, trust: 65, chem: 60 };
    }
    const game = new CareerGame(ask, { ease: 0.3, ...(arcade ? { arcade: true, sharp: true, flow: FLOW, plays: PLAYS, stunts: STUNTS, guard: GUARD, read: !!process.env["READ"] } : {}) });
    while (game.carry()) {
      if (simmed) {
        game.simRest();
        break;
      }
      const h = game.hoop!;
      const th = new WholeThumb(h, game.side, makeRng(g + 1), off, def);
      th.steers = STEERS;
      const w = watch(h, game.side, th);
      for (;;) {
        th.press();
        const over = game.tick();
        w();
        if (over) break;
      }
      game.settle();
    }
    const r = game.result();
    R.res.push(r.score[0] - r.score[1]);
    const st = r.stats as Record<string, number>;
    box.push({ us: r.score[0], them: r.score[1], min: Math.round(st["min"]!), pts: st["pts"]!, reb: st["reb"]!, ast: st["ast"]!, stl: st["stl"]!, blk: st["blk"]!, tov: st["tov"]!, fga: st["fga"]!, fgm: st["fgm"]!, pf: st["pf"]!, grade: r.grade });
  }
}

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
const D = R.d;
const O = R.o;
const f = (v: number, d = 1) => v.toFixed(d);
console.log(`${what} ${how} · defense ${def} · offense ${off} · ${games} games, ${D.trips} trips to defend`);
console.log(`  wait: a trip ${f(mean(D.sec))}s, slowest tenth ${f(q(D.sec, 0.9))}s+ | a chance every ${f(D.sec.reduce((a, b) => a + b, 0) / Math.max(1, R.chances))}s, longest wait ${f(mean(R.waits))}s (slowest tenth ${f(q(R.waits, 0.9))}s) | nothing to do in ${f((100 * R.empty) / D.trips, 0)}%`);
const line = (z: typeof D) => `${f(z.pts / z.trips, 2)} pts a trip · fg ${f((100 * z.fgm) / Math.max(1, z.fga), 0)}% · 3s ${f((100 * z.tpa) / Math.max(1, z.fga), 0)}% at ${f((100 * z.tpm) / Math.max(1, z.tpa), 0)}% · steals ${f((100 * z.stl) / z.trips)}% · blocks ${f((100 * z.blk) / z.trips)}% · lost ${f((100 * z.lost) / z.trips)}% · dunks ${f((100 * z.dunk) / z.trips, 0)}% oops ${f((100 * z.oop) / z.trips)}% · fta ${f((100 * z.fta) / z.trips, 0)}%`;
console.log(`  them: ${line(D)} | his: steals ${f((100 * R.myStl) / D.trips)}% blocks ${f((100 * R.myBlk) / D.trips)}% tips ${f((100 * R.tips) / D.trips)}% walls ${f((100 * R.walls) / D.trips)}%`);
if (O.trips) console.log(`  us:   ${line(O)} · ${f(mean(O.sec))}s a trip · touches ${f((100 * R.touch) / O.trips, 0)}% | fires ${R.fires.join("/")}`);
if (Object.keys(R.reach).length) console.log("  reaches: " + Object.entries(R.reach).map(([k, v]) => `${k} ${v}`).join(" · "));
if (R.res.length) console.log(`  margin ${f(mean(R.res))} · won ${R.res.filter((x) => x > 0).length}/${R.res.length}`);
if (box.length) console.log("  a game: " + Object.keys(box[0]!).map((k) => `${k} ${f(mean(box.map((b) => b[k]!)))}`).join(" · "));
