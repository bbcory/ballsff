/**
 * Park football: a modeled person playing his ONE man through the played game (src/lib/park/football/lot), whole games to 26.
 *   bun scripts/park/lot-thumbs.ts <teams: all | night,keys,...> <kind: good | average | lazy> <games> [who: me | mate | mix]
 */
import type { Kind } from "../../src/lib/rebuild/play/people";
import { playLot, type LotWho } from "../../src/lib/park/football/lot/thumb";
import { FOOTBALL_TEAMS } from "../../src/lib/park/football/teams";

const [which = "all", kind = "average", games = "20", who = "me"] = process.argv.slice(2);
const ids = which === "all" ? [...FOOTBALL_TEAMS].sort((a, b) => a.level - b.level).map((t) => t.id) : which.split(",");
const N = Number(games);
console.log(`${kind}, ${who} throws, ${N} games each`);
for (const id of ids) {
  let [won, mine, theirs, downs, secs, stuck] = [0, 0, 0, 0, 0, 0];
  const J: Record<string, number> = {};
  for (let n = 0; n < N; n++) {
    const p = playLot(id, kind as Kind, n, who as LotWho);
    if (p.won) won++;
    mine += p.score[0]; theirs += p.score[1]; downs += p.downs; secs += p.secs; stuck += p.stuck;
    for (const [k, v] of Object.entries(p.jobs)) J[k] = (J[k] ?? 0) + v;
  }
  const per = (a: string, b: string) => ((J[a] ?? 0) / Math.max(1, J[b] ?? 0)).toFixed(2);
  console.log(
    `${id.padEnd(8)} won ${String(won).padStart(3)}/${N}  ${(mine / N).toFixed(1)}-${(theirs / N).toFixed(1)}  downs ${(downs / N).toFixed(0)}  ${(secs / downs).toFixed(1)}s a down` +
      `  | throws: ${J["qb"] ?? 0} downs, td ${per("qb:td", "qb")}, int ${per("qb:int", "qb")}, sack ${per("qb:sack", "qb")}` +
      `  | catches/runs: ${J["skill"] ?? 0} downs, td ${per("skill:td", "skill")}` +
      `  | defends: ${J["def"] ?? 0} downs, td ${per("def:td", "def")}, int ${per("def:int", "def")}${stuck ? `  STUCK ${stuck}` : ""}`,
  );
}
