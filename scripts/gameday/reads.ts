// 3 on 3, defense: what a thumb gets for reading them, against one that just stands in front.   bun scripts/gameday/reads.ts <games> [A|B] [average|good]
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { PERSON, WholeThumb } from "@/lib/rebuild/nba/play/bot";
const [N = "100", feel = "A", off = "average"] = process.argv.slice(2);
const real = { ...PERSON.sharp };
for (const how of ["stands in front", "average", "reads well", "reads all of it", "presses for everything"] as const) {
  Object.assign(PERSON.sharp, real);
  const o = { trips: 0, scored: 0, pts: 0, steal: 0, mate: 0, block: 0, tip: 0, clock: 0, miss: 0, won: 0, min: 0, his: 0, hisScored: 0, press: 0, tipTrips: 0, tipScored: 0 };
  for (let S = 1; S <= Number(N); S++) {
    const g = new ParkGame({ seed: S * 7, squad: testSquad(), seats: [S % 3], ahead: feel === "B", foe: PARK_TEAMS[S % 8]!.id } as any), t: any = new ParkThumb(g, makeRng(S + 1), off as "good"), s: any = g.sim;
    const d: any = new WholeThumb(s, 0, makeRng(S + 77), off === "good" ? "sharp" : "slower", how === "stands in front" ? "lazy" : how === "average" ? "ordinary" : how === "presses for everything" ? "mashBoth" : "sharp");
    t.inner = d;
    if (how === "reads all of it") d.perfect = true;
    let at = 0, i = 0, was = -1, on = -1, tipped = false;
    for (; i < 43200 && !g.over; i++) {
      if (d.perfect) Object.assign(PERSON.sharp, { sees: 1, wrong: 0, jumpy: 0 });
      t.press(); g.step();
      const live = !g.checking && s.phase === "live", side = live ? s.offTeam : -1, me = g.manOf(0);
      if (side === 1 && was !== 1 && g.cleared) (o.trips++, (was = 1), (on = -1), (tipped = false));
      if (side === 0) was = 0;
      const h = s.handler(); if (side === 1 && h?.team === 1 && me) on = h.man === me.i ? 1 : 0;
      for (; at < s.events.length; at++) { const e = s.events[at], m = s.ents[e.e];
        if (e.k === "make" && m?.team === 1) { o.scored++; if (tipped) o.tipScored++; o.pts += e.pts; if (was === 1 && s.ents[m.man]?.i === me?.i) o.hisScored++; was = -1; }
        if (e.k === "miss" && m?.team === 1) o.miss++;
        if (e.k === "steal" && s.ents[e.by ?? -1]?.team !== undefined) { const by = s.ents[e.by]; if (by?.team === 0) by === me ? o.steal++ : o.mate++; }
        if (e.k === "block" && s.ents[e.by]?.team === 0) s.ents[e.by] === me ? o.block++ : 0;
        if (e.k === "tip" && e.by === me?.i && side !== 0) (o.tip++, tipped || (o.tipTrips++, (tipped = true)));
        if (e.k === "clock") o.clock++; }
    }
    void on; o.min += i / 3600; if (g.winner === 0) o.won++;
  }
  const n = Number(N), p = (x: number) => (x / n).toFixed(1);
  console.log(`READS ${feel} ${off} ${how.padEnd(22)}: won ${Math.round((100 * o.won) / n)} | their trips ${p(o.trips)}, baskets ${p(o.scored)}, stopped ${Math.round(100 * (1 - o.scored / o.trips))} of 100 = ${(((1 - o.scored / o.trips) * 20)).toFixed(1)} of 20, ${p(o.trips - o.scored)} a game | a trip is worth ${(o.pts / o.trips).toFixed(2)} | his steals ${p(o.steal)}, tips ${p(o.tip)} (in ${p(o.tipTrips)} trips, those stopped ${Math.round(100 * (1 - o.tipScored / Math.max(1, o.tipTrips)))} of 100), blocks ${p(o.block)}, mates' steals ${p(o.mate)} | misses ${p(o.miss)} | ${p(o.min)} min`);
}
