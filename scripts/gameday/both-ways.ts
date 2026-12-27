// 3 on 3, the two ways of guarding ("normal" and "cuts you off"): what differs for the person.   bun scripts/gameday/both-ways.ts <good|average> <games>
import { makeRng } from "@/lib/games/rng"; import { isPast } from "@/lib/rebuild/nba/play/ahead"; import { rimDist } from "@/lib/rebuild/nba/play/court"; import { bothered } from "@/lib/park/game/gold"; import { ParkGame } from "@/lib/park/game/game"; import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams"; import { ParkThumb } from "@/lib/park/game/thumbs";
import { CT } from "@/lib/rebuild/nba/play/court";
/** Takes his man on every time: a step to one side, a move back the other way, and at the rim; what comes of it is the finish. Its hand is off by about three steps. */
function driver(g: ParkGame, th: ParkThumb, rng: () => number) {
  let dir = 1, t0 = -999, off = 0, n0 = 0; const wasnt = { shot: false };
  return () => { const s: any = g.sim, me = g.manOf(0)!; if (g.checking || !g.has(0) || !g.cleared) return th.press();
    if (me.shot) { if (!wasnt.shot) ((wasnt.shot = true), (off = Math.round((rng() + rng() + rng() - 1.5) * 6))); if (me.shot.rel < 0 && me.shot.t >= me.shot.ideal + off) g.shootUp(0); return; } wasnt.shot = false;
    if (s.n - n0 > 40) ((t0 = s.n), (dir = rng() < 0.5 ? 1 : -1)); n0 = s.n; const t = s.n - t0, r = rimDist(me.x, me.y) || 1, [ux, uy] = [(CT.rimX - me.x) / r, (CT.rimY - me.y) / r];
    const go = (side: number, on: number) => { const [x, y] = [-uy * side + ux * on, ux * side + uy * on], l = Math.hypot(x, y) || 1; g.stick(0, x / l, y / l); };
    if (t < 22) return go(dir, 0); if (t === 22) return (go(-dir, 0.5), g.dribble(0)); if (r < 8 || t > 190) return g.shootDown(0); if (t % 50 === 0) return (go(rng() < 0.5 ? 1 : -1, 0.6), g.dribble(0)); go(t < 50 ? -dir * 0.5 : 0, 1); }; }
const [kind = "average", N = "20"] = process.argv.slice(2);
for (const ahead of [false, true]) {
  const side = () => ({ moves: 0, past: 0, down: 0, froze: 0, shots: 0, in: 0, dunk: 0, layup: 0, three: 0, on: 0, stops: 0, pts: 0, drives: 0, paint: 0 }); const me = side(), him = side(); let won = 0, min = 0, trips = 0;
  for (let S = 1; S <= Number(N); S++) {
    const t = PARK_TEAMS[S % 8]!; const g = new ParkGame({ seed: S * 7, squad: testSquad(), seats: [0], foe: t.id, away: { squad: t.players, seats: [] }, awayBrain: t.brain, ahead } as any), th = new ParkThumb(g, makeRng(S + 1), (kind === "driver" ? "average" : kind) as "good", true), rr = makeRng(S + 9), dr = driver(g, th, () => rr.next()), s: any = g.sim; let at = 0, i = 0, paint = -1; const wait: any[] = []; const con: number[] = [];
    for (; i < 60 * 60 * 12 && !g.over; i++) {
      kind === "driver" ? dr() : th.press(); for (const e of s.ents) if (e.shot && e.shot.rel < 0) con[e.i] = bothered(s, e); g.step(); const mine = g.manOf(0)!; const who = (k: number) => (s.ents[k] === mine ? me : s.ents[k]?.man === mine.i && s.ents[k].team === 1 ? him : null);
      const h = s.handler(); if (h && who(h.i)) { const inside = rimDist(h.x, h.y) < 9; if (inside && paint !== h.i) (who(h.i)!.paint++, (paint = h.i)); } else if (!h) paint = -1;
      for (const w of wait) if (!w.done && s.n - w.n < 75 && s.ents[w.e].act === "idle" && isPast(s.ents[w.e], s.ents[w.d])) ((w.done = true), w.o.past++);
      for (; at < s.events.length; at++) { const e = s.events[at], o = who(e.e); if (e.k === "check") trips++; if (!o) continue;
        if (e.k === "move") (o.moves++, (o.froze += e.beat), wait.push({ e: e.e, d: s.ents[e.e].man, n: e.n, o }));
        if (e.k === "wall") o.stops++; if (e.k === "release") (o.shots++, (o.on += (con[e.e] ?? 0) >= 0.33 ? 1 : 0), e.three && o.three++, e.kind === "dunk" && o.dunk++, e.kind === "layup" && o.layup++); if (e.k === "make") (o.in++, (o.pts += e.pts ?? 0)); }
      for (const e of s.events.slice(-3)) if (e.n === s.n - 1 && e.k === "down" && e.how === "ankles") { const o = who(e.by); if (o) o.down++; }
    }
    if (g.winner === 0) won++; min += i / 3600;
  }
  const n = Number(N), f = (o: any) => `moves ${(o.moves / n).toFixed(1)}, past his man after ${Math.round((100 * o.past) / o.moves)}%, freezes him ${(o.froze / o.moves / 60).toFixed(2)} s, down ${(o.down / n).toFixed(1)}, stopped ${(o.stops / n).toFixed(1)}, at the rim ${(o.paint / n).toFixed(1)}, shots ${(o.shots / n).toFixed(1)} (in ${Math.round((100 * o.in) / o.shots)}%, contested ${Math.round((100 * o.on) / o.shots)}%, dunks ${(o.dunk / n).toFixed(1)}, lay-ups ${(o.layup / n).toFixed(1)}, threes ${(o.three / n).toFixed(1)})`;
  console.log(`${kind} ${ahead ? "CUTS" : "NORMAL"}: won ${won} of ${n}, ${(min / n).toFixed(2)} min\n   HIM WITH THE BALL: ${f(me)}\n   THE MAN HE GUARDS: ${f(him)}`);
}
