/** Career basketball: does he get the minutes the plan gives him, and how much of the ball? bun scripts/gameday/career-plan.ts [games] [share] [starter 0|1] */
import { askFor } from "../../src/lib/career/nba/engine/made-up";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
const [N, share, starter] = [Number(process.argv[2] ?? 6), Number(process.argv[3] ?? 0.45), process.argv[4] === "1"];
const T: Record<string, number> = {};
const add = (k: string, v = 1) => (T[k] = (T[k] ?? 0) + v);
for (let seed = 1; seed <= N; seed++) {
  const g = new CareerGame(askFor("full", seed, { role: { starter, share } }), { arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true });
  add("plan", g.coach!.minutes());
  const rng = makeRng(seed);
  while (g.carry()) {
    if (g.bench?.why) add(`out: ${g.bench.why.k}`);
    const w = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
    let [ours, was, cold, n] = [0, -1, 0, 0];
    do {
      w.press();
      if (g.hoop!.trips !== was) (was = g.hoop!.trips), g.hoop!.offTeam === g.side && ours++;
      n++;
      if (g.ball.off) cold++;
    } while (!g.tick());
    add("trips", ours);
    add("cold", cold / n);
    add("shifts");
    g.settle();
  }
  if (g.bench?.why) add(`last out: ${g.bench.why.k}`);
  const b = g.byHand;
  add("got", g.eng.sides[g.side].st[g.idx]![1]! / 60);
  add("his", b.fga + b.tov + b.fta * 0.44);
  add("pts", b.pts);
  add("fga", b.fga);
  add("ast", b.ast);
  if (seed === 1) console.log(`may finish ${Math.round(g.ball.most * 100)}% of trips`);
}
console.log(`share ${share}: ${Object.entries(T).map(([k, v]) => `${k} ${(v / N).toFixed(1)}`).join(", ")}; finishes ${Math.round((T["his"]! / T["trips"]!) * 100)}%, cold ${Math.round((T["cold"]! / T["shifts"]!) * 100)}% of the time`);
