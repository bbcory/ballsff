/**
 * Does swiping at random on defense pay? The computer's points a trip against one person's defense, same teams and seeds:
 *   bun scripts/gameday/hoop-swipes.ts [trips a line, 600]      (READ=1: with the `read` rules too)
 * hands off / a random swipe or tap every so often / reading it (260 ms behind, wrong now and then) with swipes / the same reading with the stick.
 * Swipes press exactly what the screen presses (nba/gameday/thumb.ts, practice.tsx): sideways is the stick that way until the move is over (slideOver).
 */
import { readFileSync } from "node:fs";
import { slideOver } from "../../src/components/rebuild/nba/gameday/thumb";
import { makeRng } from "../../src/lib/games/rng";
import { cueFor } from "../../src/lib/rebuild/nba/play/arcade";
import { HoopSim, toPlayer } from "../../src/lib/rebuild/nba/play/sim";
import type { NbaPack } from "../../src/lib/rebuild/nba/pack";

const N = Number(process.argv[2] ?? 600);
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const ORDER = ["PG", "SG", "SF", "PF", "C"];
const five = (t: number) => pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg).slice(0, 5).sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht).map(toPlayer);
type Who = "hands off" | "random, every 0.4 s" | "random, every 0.9 s" | "reads it, swipes" | "reads it, stick";
const LAG = 16;
for (const who of ["hands off", "random, every 0.4 s", "random, every 0.9 s", "reads it, swipes", "reads it, stick"] as Who[]) {
  let [pts, trips, walls, steals, blocks] = [0, 0, 0, 0, 0];
  const per: number[] = [];
  for (let g = 0; trips < N; g++) {
    const s = new HoopSim({ seed: 1000 + g, off: five(g % 30), def: five((g * 7 + 5) % 30), mode: "half", human: [false, true], arcade: { flow: true, plays: true, stunts: true, ...(process.env["READ"] === "1" ? { read: true } : {}) } });
    const r = makeRng(g * 13 + 5);
    let [until, next, did] = [-1, 20, ""];
    const film: { id: string; go: [number, number] | null; steal: number; big: number }[] = [];
    for (let i = 0; i < 60 * 150; i++) {
      const me = s.ents[s.ctrl[1]];
      if (until >= 0 && slideOver(s, until)) (s.stick(1, 0, 0), (until = -1));
      const push = (x: number, y: number) => (s.stick(1, x, y), (until = s.n));
      if (me && s.phase === "live") {
        const c = cueFor(s, me);
        film.push({ id: c.id, go: c.go ? [c.go[2], c.go[3]] : null, steal: c.steal, big: c.big });
        if (who.startsWith("random") && i >= next) {
          next = i + Math.round((who.includes("0.4") ? 24 : 54) * (0.6 + r.next() * 0.8));
          // A swipe any way at all, or a tap (one in four), read just as the screen reads it.
          const a = r.next() * Math.PI * 2;
          const [x, y] = [Math.cos(a), Math.sin(a)];
          if (r.next() < 0.25) s.steal(1);
          else if (c.go || Math.abs(x) > Math.abs(y)) push(x, y);
          else if (y < 0) s.contest(1);
        } else if (who.startsWith("reads")) {
          const old = film[film.length - 1 - LAG];
          if (old?.id && old.id !== did) {
            const hit = r.next() < 0.85;
            if (old.go) {
              did = old.id;
              // The arrow: with it, or (a misread) against it. A swipe is rougher than a stick: 15 degrees off, give or take.
              const a = Math.atan2(old.go[1], old.go[0]) + (hit ? 0 : Math.PI) + (who.endsWith("swipes") ? r.normal() * 0.26 : 0);
              push(Math.cos(a), Math.sin(a));
            } else if (old.steal === 2 || old.big === 2) {
              did = old.id;
              if (hit) old.big === 2 ? s.contest(1) : s.steal(1);
            }
          }
        }
      }
      s.step();
    }
    pts += s.pts[0];
    const n = Math.max(1, s.trips - 1);
    trips += n;
    per.push(s.pts[0] / n);
    for (const e of s.events) (walls += +(e.k === "wall"), (steals += +(e.k === "steal")), (blocks += +(e.k === "block")));
  }
  const m = pts / trips;
  const sd = Math.sqrt(per.reduce((a, x) => a + (x - m) ** 2, 0) / per.length / per.length);
  console.log(`${who.padEnd(20)} ${m.toFixed(2)} points a trip (±${(1.96 * sd).toFixed(2)}), ${trips} trips | walls ${((100 * walls) / trips).toFixed(1)}, steals ${((100 * steals) / trips).toFixed(1)}, blocks ${((100 * blocks) / trips).toFixed(1)} per 100`);
}
