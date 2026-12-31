/** Career: how open he is when a teammate throws it to him, and where.   bun scripts/gameday/deny.ts [games] */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { toPlayer, type PPlayer } from "../../src/lib/rebuild/nba/play/sim";
import { rimDist } from "../../src/lib/rebuild/nba/play/court";
const games = Number(process.argv[2] ?? 4), what = "pro" as string, arcade = true, FLOW = true, PLAYS = true, STUNTS = true;
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")); const ORDER = ["PG", "SG", "SF", "PF", "C"];
const roster = (t: number): PPlayer[] => { const ps = pack.players.filter((p: any) => p.t === t && p.r !== "tw" && !p.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...ps.slice(0, 5).sort((a: any, b: any) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht), ...ps.slice(5, 10)].map(toPlayer); };
const S: { o: number; gap: number; where: string; att: number }[] = []; const Z: any[][] = []; let ends = 0, trips = 0, n = 0; const pts: number[] = [], pct: number[] = [0, 0];
{
  const { newCareer } = await import("../../src/lib/career/core");
  const { loadScenes } = await import("../../src/lib/career/story");
  const { CareerGame } = await import("../../src/lib/career/nba/engine/game");
  const { hsAsk } = await import("../../src/lib/career/nba/world/hs");
  const E: any = await import("../../src/lib/career/nba/engine/index.ts");
  const W: any = await import("../../src/lib/career/nba/world/index.ts");
  (await import("../../src/lib/career/nba/world/league")).givePack(pack as never);
  const kit: any = { engine: E.engine, world: W.world, scenes: await loadScenes("nba", W.world.scenes) };
  const only = undefined as string | undefined;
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
    const game = new CareerGame(ask, { ease: 0.3, ...(arcade ? { arcade: true, sharp: true, flow: FLOW, plays: PLAYS, stunts: STUNTS, read: !!"" } : {}) });
    while (game.carry()) {
      const h = game.hoop!; const th = new WholeThumb(h, game.side, makeRng(g + 1), "ordinary", "ordinary"); let seen = 0;
      for (;;) {
        th.press(); const over = game.tick();
        { const me = h.me(), b = h.handler(); if (me && b && b !== me && me.side === 0 && h.phase === "live" && !h.arc!.out && b.y < 34 && me.y < 34 && rimDist(me.x, me.y) > 12 && h.n % 15 === 0) { const d = h.ents[me.man]!; const A = h.attention() > 0.4 ? 1 : 0; const w = (Z[A] ??= []); w.push({ gap: Math.hypot(d.x - me.x, d.y - me.y), aim: Math.hypot(d.tx - me.x, d.ty - me.y), lag: Math.hypot(d.tx - d.x, d.ty - d.y), back: d.man === me.i, late: d.late > 0, stun: d.stun > 0, cover: h.cover, trip: h.playT, sp: Math.hypot(me.vx, me.vy) }); } }
        for (; seen < h.events.length; seen++) {
          const e = h.events[seen]! as any; const me = h.me();
          if (e.k === "trip" && h.offTeam === game.side) trips++;
          if ((e.k === "release" && e.kind !== "ft") && me && e.e === me.i) ends++;
          if (e.k === "pass" && me && e.to === me.i) { const d = h.ents[me.man]!; const up = h.ball.y > 34 || me.y > 34; S.push({ o: h.openness(me), gap: Math.hypot(d.x - me.x, d.y - me.y), where: up ? "coming up the floor" : rimDist(me.x, me.y) < 12 ? "near the rim" : me.cut > 0 ? "cutting" : "set, outside", att: h.attention() }); }
        }
        if (over) break;
      }
      game.settle();
    }
    const r = game.result(); const st = r.stats as any; n++; pts.push(st.pts); pct[0]! += st.fgm; pct[1]! += st.fga;
  }
}
const q = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)] ?? NaN; const m = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
for (const w of ["all", ...new Set(S.map((x) => x.where))]) for (const hi of [false, true]) { const l = S.filter((x) => (w === "all" || x.where === w) && x.att > 0.4 === hi); if (l.length > 3) console.log(`${w.padEnd(20)} ${hi ? "keyed on him " : "not          "} ${String(l.length).padStart(4)} passes · open ${q(l.map((x) => x.o), 0.5).toFixed(2)} (30% mark ${q(l.map((x) => x.o), 0.3).toFixed(2)}) · his man ${m(l.map((x) => x.gap)).toFixed(1)} ft off`); }
console.log(`shoots on ${((100 * ends) / trips).toFixed(0)}% of trips · ${m(pts).toFixed(1)} points, ${((100 * pct[0]!) / pct[1]!).toFixed(0)}% · passes to him ${(S.length / n).toFixed(0)} a game`);
Z.forEach((w, A) => { const f = (k: string) => m(w.map((x: any) => +x[k])).toFixed(2); console.log(`${A ? "keyed" : "not  "} all the time, set (${w.length}): gap ${f("gap")} · where he is meant to be ${f("aim")} from him · how far from there ${f("lag")} · the same pair ${f("back")} · late ${f("late")} · down/frozen ${f("stun")} · his speed ${f("sp")} · covers ${[...new Set(w.map((x: any) => x.cover))]}`); for (const [a, b] of [[0, 60], [60, 150], [150, 999]]) { const l = w.filter((x: any) => x.trip >= a! && x.trip < b!); if (l.length) console.log(`     ${a}-${b} steps in: gap ${m(l.map((x: any) => x.gap)).toFixed(1)}, meant ${m(l.map((x: any) => x.aim)).toFixed(1)}`); } });
