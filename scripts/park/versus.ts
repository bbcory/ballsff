/**
 * Park, people on both teams: who wins when the same plain thumb plays one man on each side? A first look at whether the two
 * sides are equal. `bun scripts/park/versus.ts [games]`. No screen, no phones.
 */
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { AWAY, ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";

function thumb(g: ParkGame, seat: number) {
  const sim = g.sim;
  const me = g.manOf(seat);
  if (!me || g.checking || sim.phase !== "live") return;
  const to = (x: number, y: number) => {
    const l = Math.hypot(x - me.x, y - me.y);
    g.stick(seat, l > 1 ? (x - me.x) / l : 0, l > 1 ? (y - me.y) / l : 0);
  };
  if (g.has(seat)) {
    if (me.shot) {
      if (me.shot.rel < 0 && me.shot.t >= me.shot.ideal) g.shootUp(seat);
      return;
    }
    const r = rimDist(me.x, me.y) || 1;
    if (!g.cleared) return to(me.x + ((me.x - CT.rimX) / r) * 9, me.y + Math.max(0.5, (me.y - CT.rimY) / r) * 9);
    if (r > 9) return to(CT.rimX, CT.rimY);
    if (me.act === "idle") g.shootDown(seat);
    return;
  }
  if (me.side === 1) {
    const his = sim.ents.find((e) => e.side === 0 && e.man === me.i);
    if (!his) return;
    to(his.x + (CT.rimX - his.x) * 0.15, his.y + (CT.rimY - his.y) * 0.15);
    if (his.shot && his.shot.rel < 0 && me.act === "idle" && Math.hypot(his.x - me.x, his.y - me.y) < 6) g.contest(seat);
    return;
  }
  if (sim.n % 90 === 0) g.call(seat, 0);
  g.stick(seat, 0, 0);
}

const games = Number(process.argv[2] ?? 40);
const wins = [0, 0];
const pts = [0, 0];
const mine = [0, 0];
let unfinished = 0;
for (let k = 0; k < games; k++) {
  // The same three men on both sides; who has the ball first alternates.
  const g = new ParkGame({ seed: 1000 + k, squad: testSquad(), seats: [0], foe: "rooftop", first: (k % 2) as 0 | 1, away: { squad: testSquad().map((p, j) => ({ ...p, id: `away${j}` })), seats: [0] } });
  for (let n = 0; n < 60 * 900 && !g.over; n++) {
    thumb(g, 0);
    thumb(g, AWAY);
    g.step();
  }
  if (!g.over) {
    unfinished++;
    continue;
  }
  wins[g.winner as 0 | 1]++;
  pts[0] += g.sim.score[0];
  pts[1] += g.sim.score[1];
  const box = g.final();
  mine[0] += box.hl.find((p) => p.id === "you")!.pts;
  mine[1] += box.al.find((p) => p.id === "away0")!.pts;
}
const done = games - unfinished;
console.log(JSON.stringify({ games, unfinished, squadWins: wins[0], otherWins: wins[1], squadPts: +(pts[0] / done).toFixed(1), otherPts: +(pts[1] / done).toFixed(1), squadPersonPts: +(mine[0] / done).toFixed(1), otherPersonPts: +(mine[1] / done).toFixed(1) }));
