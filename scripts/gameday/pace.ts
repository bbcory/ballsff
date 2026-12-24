import { newCareer } from "../../src/lib/career/core";
import { loadScenes } from "../../src/lib/career/story";
import { readFileSync } from "node:fs";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
import { Thumb } from "../../src/lib/career/nba/engine/thumb";
import { makeRng } from "../../src/lib/games/rng";
import { dunkReach } from "../../src/lib/rebuild/nba/play/shot";
import { rimDist } from "../../src/lib/rebuild/nba/play/court";
import { hsAsk, starsOf } from "../../src/lib/career/nba/world/hs";
import { overall } from "../../src/lib/career/nba/world/ratings";
const E: any = await import("../../src/lib/career/nba/engine/index.ts");
const W: any = await import("../../src/lib/career/nba/world/index.ts");
(await import("../../src/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const k: any = { engine: E.engine, world: W.world, scenes: await loadScenes("nba", W.world.scenes) };
const N = Number(process.argv[2] ?? 8);
for (const pos of ["PG", "SG"]) (E.engine.tables[pos].starters as any[]).forEach((s, b) => { if (pos === "PG") console.log(pos, b, s.name ?? s.id ?? "", JSON.stringify(s.build).slice(0, 260)); });
for (const [origin, b] of [["bluechip", 1], ["bluechip", 2], ["smalltown", 2]] as const) {
  const side = [0, 0, 0, 0].map(() => ({ trips: 0, clock: 0, steps: 0, early: 0, up: 0, upn: 0, dunk: 0, lay: 0, jump: 0, pts: 0, tov: 0 }));
  let me = "", stars = 0, md = 0, ml = 0, mj = 0;
  for (let i = 0; i < N; i++) {
    const s: any = newCareer(k, "nba", 0, { first: "D", last: "H", num: "4", town: "Morristown, TN", origin, build: k.engine.tables.PG.starters[b].build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} }, gear: {} } as any, 2025, 40 + i, 0);
    stars = starsOf(s.world.hs.rs);
    const g = new CareerGame(hsAsk(s.world, s.player, i % 5, "full")); const rng = makeRng(i);
    while (g.carry()) {
      const h: any = g.hoop!; const t = h.career.team; const th = new Thumb(h, rng, 0.75); let seen = h.events.length; let last = h.trips, st = h.n, off = h.ents.find((e: any) => e.side === 0)?.team;
      const m = h.me(); if (m && !me) me = `ht ${m.pl.ht} dnk ${m.pl.cx.f.dnk} vrt ${m.pl.cx.f.vrt} lay ${m.pl.cx.f.lay} hnd ${m.pl.cx.f.hnd} reach ${dunkReach(m.pl.a, m.pl.ht, m.pl.cx.f).toFixed(1)} raw dnk ${s.player.now.dnk} vrt ${s.player.now.vrt} ovr ${overall(s.player)}`;
      for (let q = 0; q < 60 * 60 * 8; q++) {
        th.press(); if (g.tick()) break;
        for (; seen < h.events.length; seen++) { const e = h.events[seen]; const who = h.ents[e.e];
          const z = side[off === t ? 0 : 1]!;
          if (e.k === "gather" && who) { if (e.kind === "dunk") z.dunk++; else if (e.kind === "layup") z.lay++; else if (e.kind === "jumper") z.jump++; if (who === h.me() && who.side === 0) { if (e.kind === "dunk") md++; else if (e.kind === "layup") ml++; else mj++; } }
          if (e.k === "clock") z.clock++; if (e.k === "make") z.pts += e.pts; if (e.k === "steal") z.tov++; }
        const now = h.ents.find((e: any) => e.side === 0)?.team;
        if (h.trips !== last || now !== off) { const z = side[off === t ? 0 : 1]!; z.trips++; z.steps += h.n - st; last = h.trips; off = now; st = h.n; }
      }
      g.settle();
    }
  }
  console.log(`\n${origin} build ${b} ${stars}★ | ${me}\n  my shots: dunks ${md} layups ${ml} jumpers ${mj}`);
  for (const [n, z] of [["us", side[0]], ["them", side[1]]] as any) console.log(`  ${n}: ${z.trips} trips, ${(z.steps / z.trips / 60).toFixed(1)}s each, clock/lost ${(100 * z.clock / z.trips).toFixed(0)}%, steals ${(100 * z.tov / z.trips).toFixed(0)}%, ${(z.pts / z.trips).toFixed(2)} pts, dunk ${z.dunk} lay ${z.lay} jump ${z.jump}`);
}
