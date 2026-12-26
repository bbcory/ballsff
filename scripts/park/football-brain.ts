/**
 * Park football: a modeled person against the computer's teams (src/lib/park/football/brain).
 *   bun scripts/park/football-brain.ts <teams: all | night,keys,...> <kind: good | average | masher> <games> [men] [sit: on defense the person's man never rushes and stays under the short throws]      through light.sh
 */
import type { Kind } from "../../src/lib/rebuild/play/people";
import { playBrain } from "../../src/lib/park/football/brain/game";
import { levelOf } from "../../src/lib/park/football/brain/mind";
import { FOOT_RULES } from "../../src/lib/park/football/rules";
import { FOOTBALL_TEAMS } from "../../src/lib/park/football/teams";

const [which = "all", kind = "average", games = "40", men = "5", sit = ""] = process.argv.slice(2);
const ids = which === "all" ? [...FOOTBALL_TEAMS].sort((a, b) => levelOf(a) - levelOf(b)).map((t) => t.id) : which.split(",");
const N = Number(games), rules = { ...FOOT_RULES, men: Number(men) as 5 | 6 | 7 };
for (const id of ids) {
  const S: Record<string, number> = {}, add = (k: string, n = 1) => (S[k] = (S[k] ?? 0) + n);
  const pc = (x: string, y: string) => `${((100 * (S[x] ?? 0)) / Math.max(1, S[y] ?? 0)).toFixed(0)}%`;
  for (let n = 0; n < N; n++) {
    let [now, counted] = [1, 0];
    const { g, secs, won } = playBrain(id, kind as Kind, n, rules, ({ g, r, theirs, was, look, t, sits, threw }) => {
      const k = theirs ? "c" : "p";
      add("downs"); add("secs", t);
      const mine = now;
      now = g.drives;
      if (was.tryFor) return;
      if (mine !== counted) (add(`${k}drives`), (counted = mine));
      add(`${k}downs`); if (threw !== null) (add(`${k}thrown`), add(`${k}at`, threw)); if (sits) add(`${k}sat`);
      if (r.td) add(`${k}td`);
      if (["pass", "inc", "int"].includes(r.kind)) add(`${k}throws`);
      if (r.kind === "pass") (add(`${k}caught`), add(`${k}yards`, r.yards));
      if (r.kind === "int") add(`${k}int`);
      if (r.kind === "sack") add(`${k}sack`);
      if (r.kind === "away") add(`${k}away`);
      if (look === "blitz") add(`${k}blitzed`);
    }, sit === "sit");
    add("won", +won); add("secsAll", secs); add("margin", g.score[0] - g.score[1]);
  }
  const t = FOOTBALL_TEAMS.find((x) => x.id === id)!;
  const side = (k: string, who: string) => `${who}: caught ${pc(`${k}caught`, `${k}throws`)}, picked ${pc(`${k}int`, `${k}throws`)}, ${((S[`${k}yards`] ?? 0) / Math.max(1, S[`${k}caught`] ?? 0)).toFixed(1)} yd a catch, sacked ${pc(`${k}sack`, `${k}downs`)}, away ${pc(`${k}away`, `${k}downs`)}, touchdown drives ${pc(`${k}td`, `${k}drives`)}, blitzed on ${pc(`${k}blitzed`, `${k}downs`)}, ball out at ${((S[`${k}at`] ?? 0) / Math.max(1, S[`${k}thrown`] ?? 0)).toFixed(2)} s, sat on ${pc(`${k}sat`, `${k}downs`)}`;
  console.log(`${levelOf(t)}. ${t.name} v ${kind}, ${rules.men} a side, ${N} games: the person won ${((100 * S["won"]!) / N).toFixed(0)}%, by ${(S["margin"]! / N).toFixed(1)} | minutes at 8 s between ${((S["secs"]! / N + 8 * (S["downs"]! / N)) / 60).toFixed(1)}`);
  console.log(`   ${side("c", "they")}`);
  console.log(`   ${side("p", "person")}`);
}
