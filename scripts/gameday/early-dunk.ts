/**
 * Today's game (no arcade option): is a dunk let go early worth more than the same dunk held to the top? Two thumbs drive the same way
 * and go up at the same moment, when the button says DUNK; one lets go 3 steps later, the other at the top of the jump.
 *   bun scripts/gameday/early-dunk.ts [games] : a line against the computer, and one against a person who contests (the ranked rules)
 */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { CT, rimDist } from "../../src/lib/rebuild/nba/play/court";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
const N = Number(process.argv[2] ?? 60);
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => { const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg); return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer); };
for (const foe of ["the computer", "a person"]) for (const how of ["let go early", "held to the top"]) {
  let [win, pts, opp, trips, dunks, made, blocked, up] = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let g = 0; g < N; g++) {
    const seat = (g & 1) as 0 | 1;
    const other = (1 - seat) as 0 | 1;
    const t = (g * 7) % 30;
    const sim = new HoopSim({ seed: 300 + g, off: [], teams: [ros(t), ros(t)], mode: "game", quarter: 4, human: foe === "a person" ? [true, true] : seat ? [false, true] : [true, false] });
    const him = foe === "a person" ? new WholeThumb(sim, other, makeRng(g + 1), "ordinary", "ordinary") : null;
    // On defense and at the line he is the same ordinary person both times.
    const rest = new WholeThumb(sim, seat, makeRng(g + 500), "ordinary", "ordinary");
    let seen = 0;
    while (sim.phase !== "final") {
      const me = rest.me();
      if (me && me.side === 0 && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i) {
        const r = rimDist(me.x, me.y);
        const s = me.shot;
        if (s) {
          if (s.rel < 0 && s.t >= (s.kind === "dunk" && how === "let go early" ? 3 : s.ideal)) sim.shootUp(seat);
        } else if (sim.peek(me).kind === "dunk" || r < 4.5 || sim.clock < 80) sim.shootDown(seat);
        else {
          const [ux, uy, c, d] = [(CT.rimX - me.x) / r, (CT.rimY - me.y) / r, Math.cos(0.4), Math.sin(0.4)];
          sim.stick(seat, ux * c - uy * d, ux * d + uy * c);
        }
      } else rest.press();
      him?.press();
      sim.step();
      for (; seen < sim.events.length; seen++) {
        const e = sim.events[seen]!;
        if (e.k === "trip" && sim.offTeam === seat) trips++;
        const mine = "e" in e && sim.ents[e.e]?.team === seat;
        if (e.k === "release" && mine && e.kind === "dunk") {
          dunks++;
          const d = sim.ents[sim.ents[e.e]!.man];
          if (d && d.jump > 0) up++;
        }
        if (e.k === "make" && mine && e.kind === "dunk") made++;
        if (e.k === "block" && mine) blocked++;
      }
    }
    win += +(sim.score[seat] > sim.score[other]);
    pts += sim.score[seat];
    opp += sim.score[other];
  }
  const w = win / N;
  console.log(`against ${foe}, ${how}: wins ${(100 * w).toFixed(0)}% (±${(196 * Math.sqrt((w * (1 - w)) / N)).toFixed(0)}) of ${N} · ${(pts / N).toFixed(0)}-${(opp / N).toFixed(0)} · ${(pts / trips).toFixed(2)} points a trip · dunks ${((100 * dunks) / trips).toFixed(0)} per 100 trips, ${((100 * made) / Math.max(1, dunks)).toFixed(0)}% go in, his man in the air on ${((100 * up) / Math.max(1, dunks)).toFixed(0)}% · blocked ${((100 * blocked) / trips).toFixed(0)} per 100 trips`);
}
