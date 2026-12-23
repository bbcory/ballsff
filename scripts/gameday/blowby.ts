/** How often a career guard beats his man off the dribble: bun scripts/gameday/blowby.ts [games]. High school by origin, against a good pro for reference. */
import { newCareer, type Kit } from "../../src/lib/career/core";
import { loadScenes } from "../../src/lib/career/story";
import { readFileSync } from "node:fs";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
import { Thumb } from "../../src/lib/career/nba/engine/thumb";
import { makeRng } from "../../src/lib/games/rng";
import { CT, rimDist } from "../../src/lib/rebuild/nba/play/court";
import { hsAsk, starsOf } from "../../src/lib/career/nba/world/hs";
import { overall } from "../../src/lib/career/nba/world/ratings";
const N = Number(process.argv[2] ?? 10);
const E = await import("../../src/lib/career/nba/engine/index.ts");
const W = await import("../../src/lib/career/nba/world/index.ts");
(await import("../../src/lib/career/nba/world/league")).givePack(JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")));
const k = { engine: E.engine, world: W.world, scenes: await loadScenes("nba", W.world.scenes) } as Kit;
const career = (origin: string, pos: string, b: number, seed: number) => newCareer(k, "nba", 0, { first: "D", last: "H", num: "4", town: "Morristown, TN", origin, build: k.engine.tables[pos]!.starters[b]!.build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} }, gear: {} }, 2025, seed, 0);
function play(ask: any, seed: number, moves: boolean) {
  const g = new CareerGame(ask); const rng = makeRng(seed); const r = { tries: 0, past: 0, strip: 0, beat: 0, kinds: {} as Record<string, [number, number]> };
  while (g.carry()) {
    const h = g.hoop!; const thumb = new Thumb(h, rng, 0.75); let guard = 0; let watch: { at: number; kind: string } | null = null; let seen = h.events.length;
    for (;;) {
      const me = h.me(); const t = h.career!.team;
      const has = !!me && h.ball.state === "held" && h.ball.holder === me.i && h.phase === "live" && me.side === 0;
      const man = me ? h.ents[me.man] : null; const rd = me ? rimDist(me.x, me.y) : 0;
      if (moves && has && me && !me.shot && rd > 13 && rd < 30 && man) {
        // Bring it at his man, then hit a move toward the rim or across him.
        const ux = (CT.rimX - me.x) / rd, uy = (CT.rimY - me.y) / rd; const near = Math.hypot(man.x - me.x, man.y - me.y);
        h.stick(t, ux, uy);
        if (near < 5.5 && me.cd === 0 && me.mv === 0 && !watch) { const cross = rng.next() < 0.5; const s = rng.next() < 0.5 ? 1 : -1; if (cross) h.stick(t, -uy * s * 0.9 + ux * 0.3, ux * s * 0.9 + uy * 0.3); h.dribble(t); watch = { at: h.n, kind: cross ? "cross" : "burst" }; r.tries++; }
      } else thumb.press();
      if (g.tick()) break;
      for (; seen < h.events.length; seen++) { const e = h.events[seen]! as any; if (e.k === "move" && watch && me && e.e === me.i) r.beat += e.beat; }
      if (watch && me && h.n - watch.at === 50) {
        const d = h.ents[me.man]; const kk = (r.kinds[watch.kind] ??= [0, 0]); kk[1]++;
        const lost = h.ball.state !== "held" || h.ball.holder !== me.i;
        if (lost && !me.shot && me.side === 1) r.strip++;
        else if (d && rimDist(me.x, me.y) < rimDist(d.x, d.y) - 0.5) { r.past++; kk[0]++; }
      }
      if (watch && h.n - watch.at > 50) watch = null;
      if (guard++ > 60 * 60 * 8) break;
    }
    g.settle();
  }
  return { r, res: g.result(), me: g.byHand };
}
for (const [origin, pos, b] of [["bluechip", "PG", 0], ["bluechip", "PG", 1], ["smalltown", "PG", 0], ["bluechip", "SF", 0], ["bluechip", "C", 0]] as const) {
  const T = { tries: 0, past: 0, strip: 0, beat: 0 }; let [pts, sec, fgm, fga, win, us, them, tov, gp, ga, gt] = Array(11).fill(0); let stars = 0, ovr = 0, mates = 0, opp = 0;
  for (let i = 0; i < N; i++) {
    const s = career(origin, pos, b, 40 + i); const w = s.world as any; stars = starsOf(w.hs.rs); ovr = overall(s.player);
    const ask = hsAsk(w, s.player, i % 5, "full"); mates += ask.us.ovr; opp += ask.them.ovr;
    const m = play(ask, i, true); for (const q of ["tries", "past", "strip", "beat"] as const) T[q] += m.r[q];
    const n = play(ask, i, false); pts += n.me.pts; sec += n.me.sec; fgm += n.me.fgm; fga += n.me.fga; tov += n.me.tov; us += n.res.score[0]; them += n.res.score[1]; win += +(n.res.score[0] > n.res.score[1]); const st = n.res.stats as any; gp += st.pts ?? 0; ga += st.ast ?? 0; gt += st.min ?? 0;
  }
  console.log(`${origin} ${pos}${b} ${stars}★ ovr ${ovr} us ${(mates / N).toFixed(0)} them ${(opp / N).toFixed(0)} | moves ${T.tries}, past him ${Math.round((T.past / T.tries) * 100)}%, lost it ${Math.round((T.strip / T.tries) * 100)}%, freeze ${(T.beat / T.tries).toFixed(1)} | ordinary play: by hand ${((pts / sec) * 3600 * 32 / 60 / 1).toFixed(1)} pts/32m on ${Math.round((fgm / fga) * 100)}%, game ${(gp / N).toFixed(1)} pts ${(ga / N).toFixed(1)} ast, score ${(us / N).toFixed(0)}-${(them / N).toFixed(0)}, won ${win}/${N}`);
}
