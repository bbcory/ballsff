/** Career basketball: minutes got against minutes planned, by share. bun scripts/gameday/career-turns.ts [games] [first seed] */
import { makeRng } from "../../src/lib/games/rng";
import { askFor } from "../../src/lib/career/nba/engine/made-up";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
const [N, S] = [Number(process.argv[2] ?? 10), Number(process.argv[3] ?? 70)];
for (const [share, starter] of [[0.07, false], [0.25, false], [0.45, false], [0.65, true]] as const) {
  let [got, plan, wait, outs, none] = [0, 0, 0, 0, 0];
  for (let seed = S; seed < S + N; seed++) {
    const g = new CareerGame(askFor("full", seed, { role: { starter, share } }), { arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true });
    plan += g.coach!.minutes();
    const rng = makeRng(seed + 5);
    while (g.carry()) {
      const t = new WholeThumb(g.hoop!, g.side, rng, "ordinary", "ordinary");
      do t.press();
      while (!g.tick());
      if (g.leaving) (outs++, (wait += g.leaving.since - Math.max(0, g.hoop!.gclock / 60)));
      g.settle();
    }
    const m = g.result().stats["min"]!;
    got += m;
    if (!m) none++;
  }
  console.log(`share ${share}: planned ${(plan / N).toFixed(1)}, got ${(got / N).toFixed(1)} (${(got / plan).toFixed(2)}), waited ${(wait / Math.max(1, outs)).toFixed(0)} s for a whistle, never in ${none}`);
}
