/** Five on five at the Lot: how every ball in the air ends, in the words the game gives it.   bun scripts/air/clean-five.ts [games] */
import { mixSeed, makeRng } from "../../src/lib/games/rng";
import { LotGame } from "../../src/lib/park/football/lot/game";
import { lotThumb } from "../../src/lib/park/football/lot/thumb";
import { setParkField } from "../../src/lib/park/field";
import { Person } from "../../src/lib/rebuild/play/people";
const N = Number(process.argv[2]) || 12;
setParkField("lot");
for (const kind of ["average", "good"] as const) for (const who of ["mate", "me"] as const) {
  const how: Record<string, number> = {}; let n = 0, won = 0;
  for (let g = 0; g < N; g++) {
    const game = new LotGame(["night", "bus", "cold"][g % 3]!, mixSeed(41, `x${g}`), undefined, (g & 1) as 0 | 1), person = new Person(kind, makeRng(mixSeed(g, "person"))), rng = makeRng(mixSeed(g, "thumb")), calls = makeRng(mixSeed(g, "calls"));
    for (let downs = 0; !game.over && downs < 300; downs++) {
      if (game.choosing) game.tryFor(1);
      const ours = game.ours, d = game.start(ours ? { play: (["cross", "deep", "flood", "pitch"] as const)[calls.int(4)]!, mine: who === "me" } : undefined);
      person.newDown(); d.down.sim.snap();
      for (let i = 0; i < 2400 && !d.down.sim.result; i++) lotThumb(game, person, rng), game.step();
      const r = d.down.sim.result;
      if (r && ours && ["pass", "inc", "int"].includes(r.kind)) { n++; const k = r.kind === "pass" ? "caught" : r.kind === "int" ? "picked" : (r.note ?? "?").replace(/ by .*| can't.*/, "").replace(/^Thrown where.*/, "Thrown away from him"); how[k] = (how[k] ?? 0) + 1; }
      if (!r) break;
      game.finish?.();
    }
    if (game.g.won === 0) won++;
  }
  console.log(kind, who === "me" ? "he throws" : "he catches", `balls ${n}, won ${won} of ${N} |`, Object.entries(how).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / n).toFixed(1)}`).join(", "));
}
