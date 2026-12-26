/**
 * Park: what the squad's points are made of, trip by trip.
 *   bun scripts/park/breakdown.ts <team id> <good | average | masher> [games] [first seed]
 * A trip is one time the squad has the ball, from getting it to losing it or scoring. For every shot: who took it (the person
 * or a computer teammate), what it was, how open (−1 smothered … 1 nobody near), whether it went in; and for dunks, whether a
 * body was set in the way at take-off.
 */
import { makeRng } from "../../src/lib/games/rng";
import { ParkGame } from "../../src/lib/park/game/game";
import { parkTeam, testSquad } from "../../src/lib/park/game/teams";
import { ParkThumb, type Skill } from "../../src/lib/park/game/thumbs";

const [TEAM = "sunday", WHO = "good", N = "40", FROM = "2000"] = process.argv.slice(2);
type Row = { n: number; made: number; pts: number; open: number; chance: number; set: number };
const row = (): Row => ({ n: 0, made: 0, pts: 0, open: 0, chance: 0, set: 0 });
const shots: Record<string, Row> = {};
const ends: Record<string, { n: number; pts: number }> = {};
const opens: Record<string, { n: number; made: number; open: number }> = {};
let trips = 0, pts = 0, orb = 0, second = 0, games = 0, wins = 0, them = 0, themTrips = 0;
for (let g = 0; g < Number(N); g++) {
  const seed = Number(FROM) + g;
  const game = new ParkGame({ seed, squad: testSquad(), seats: [0], foe: TEAM });
  const thumb = new ParkThumb(game, makeRng(seed * 31 + 1), WHO as Skill);
  const s = game.sim;
  let seen = 0;
  // The trip in hand: its points, its last shot, whether it had a second chance.
  let ours = false, got = 0, last = "", again = false;
  const pend = new Map<number, string>();
  const pendWhy = new Map<number, string>();
  const close = (how: string) => {
    if (!ours) return;
    trips++;
    pts += got;
    if (again) second += got;
    const k = how || last || "nothing";
    (ends[k] ??= { n: 0, pts: 0 }).n++;
    ends[k]!.pts += got;
    ours = false;
  };
  while (!game.over && s.n < 60 * 60 * 30) {
    thumb.press();
    game.step();
    for (; seen < s.events.length; seen++) {
      const e = s.events[seen]! as any;
      if (e.k === "trip") {
        close("");
        if (s.offTeam === 0) [ours, got, last, again] = [true, 0, "", false];
        else themTrips++;
      } else if (e.k === "release" && e.kind !== "ft") {
        const w = s.ents[e.e]!;
        if (w.team !== 0) continue;
        const what = e.kind === "dunk" ? "dunk" : e.kind === "layup" ? "lay-up" : e.three ? "three" : "mid-range";
        const key = `${w.pl.id === "you" ? "person" : "teammate"} ${what}`;
        const r = (shots[key] ??= row());
        r.n++;
        r.open += w.shot?.open ?? 0;
        r.chance += e.chance;
        if (e.kind === "dunk" && (s.park!.setFor.get(w.i) ?? []).length) r.set++;
        if (w.pl.id === "you" && (what === "three" || what === "mid-range")) {
          // Why was he open? What his defender was doing as it left his hand, and what he himself had just done.
          const d = s.ents[w.man];
          const gap = d ? Math.hypot(d.x - w.x, d.y - w.y) : 99;
          const why = !d ? "nobody on him" : d.down ? "his man on the floor (broke him)" : d.stun > 0 ? "his man frozen by a move" : d.jump > 0 && !d.big ? "his man in the air (pump fake or late)" : s.park!.since < 75 ? "straight after the check or clearing it" : w.caught < 60 ? "off a pass" : gap > 5.5 ? `his man ${gap > 9 ? "far" : "a step"} off, nothing done to him` : "his man on him";
          const o = (opens[`${what}: ${why}`] ??= { n: 0, made: 0, open: 0 });
          o.n++;
          o.open += w.shot?.open ?? 0;
          pendWhy.set(w.i, `${what}: ${why}`);
        }
        pend.set(w.i, key);
        last = `shot: ${what}`;
      } else if (e.k === "make") {
        const w = s.ents[e.e]!;
        if (w.team === 0) {
          const key = pend.get(w.i);
          if (key) (shots[key]!.made++, (shots[key]!.pts += e.pts));
          const wk = pendWhy.get(w.i);
          if (wk) (opens[wk]!.made++, pendWhy.delete(w.i));
          got += e.pts;
        } else them += e.pts;
      } else if (e.k === "reb" && e.off && s.ents[e.e]!.team === 0) (orb++, (again = true));
      else if (e.k === "steal" && s.ents[e.e]!.team === 0) last = "lost: taken off him";
      else if (e.k === "clock" && ours) last = e.lost ? "lost: out of bounds" : "lost: shot clock";
      else if (e.k === "block" && s.ents[e.e]!.team === 0) last = "shot: blocked";
    }
  }
  close("");
  games++;
  if (game.winner === 0) wins++;
}
const f = (v: number, d = 1) => v.toFixed(d);
const t = parkTeam(TEAM);
console.log(`\n${t.level} ${t.name}, ${WHO} player, ${games} games: squad wins ${Math.round((100 * wins) / games)}%; ${f(trips / games)} trips a game, ${f(pts / trips, 2)} points a trip (them ${f(them / themTrips, 2)}); second chances ${f(orb / games)} a game, worth ${f(second / games)} points a game`);
console.log("how a trip ends                 share   points a trip");
for (const [k, v] of Object.entries(ends).sort((a, b) => b[1].n - a[1].n)) console.log(`  ${k.padEnd(28)} ${String(Math.round((100 * v.n) / trips)).padStart(3)}%   ${f(v.pts / v.n, 2)}`);
console.log("shots                      a game   made   points a shot   how open   chance   set body (dunks)");
for (const [k, r] of Object.entries(shots).sort((a, b) => b[1].n - a[1].n)) console.log(`  ${k.padEnd(24)} ${f(r.n / games).padStart(5)}   ${String(Math.round((100 * r.made) / r.n)).padStart(3)}%   ${f(r.pts / r.n, 2).padStart(6)}        ${f(r.open / r.n, 2).padStart(5)}      ${f(r.chance / r.n, 2)}    ${k.endsWith("dunk") ? Math.round((100 * r.set) / r.n) + "%" : ""}`);
console.log("the person's jump shots, by why he had the room      a game   made   how open");
for (const [k, o] of Object.entries(opens).sort((a, b) => b[1].n - a[1].n)) console.log(`  ${k.padEnd(52)} ${f(o.n / games).padStart(4)}   ${String(Math.round((100 * o.made) / o.n)).padStart(3)}%   ${f(o.open / o.n, 2)}`);
