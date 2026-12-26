/**
 * Park football: a modeled person playing his ONE man through the played game (src/lib/park/football/lot), whole games to 26.
 *   bun scripts/park/lot-thumbs.ts <teams: all | night,keys,...> <kind: good | average | lazy> <games> [who: me | mate | mix]
 */
import type { Kind } from "../../src/lib/rebuild/play/people";
import { playLot, type LotWho } from "../../src/lib/park/football/lot/thumb";
import { FOOTBALL_TEAMS } from "../../src/lib/park/football/teams";

import { menTune } from "../../src/lib/park/football/brain/men";
import { LADDER } from "../../src/lib/park/football/brain/mind";

// After the four: from=<first game number> and trials like lean=0, level=3 (for the teams named), form=-4.
const [which = "all", kind = "average", games = "20", who = "me", ...more] = process.argv.slice(2);
const opt = Object.fromEntries(more.map((m: string) => m.split("=") as [string, string]));
const from = Number(opt["from"] ?? 0);
if (opt["lean"]) menTune.lean = Number(opt["lean"]);
const ids = which === "all" ? [...FOOTBALL_TEAMS].sort((a, b) => a.level - b.level).map((t) => t.id) : which.split(",");
const N = Number(games);
console.log(`${kind}, ${who} throws, ${N} games each from ${from}${more.length ? `, ${more.join(" ")}` : ""}`);
for (const form of (opt["form"] ?? "").split(",")) for (const id of ids) {
  if (opt["level"]) LADDER[id] = Number(opt["level"]);
  if (form !== "") menTune.form[id] = Number(form);
  let [won, mine, theirs, downs, secs, stuck] = [0, 0, 0, 0, 0, 0];
  const J: Record<string, number> = {};
  for (let n = from; n < from + N; n++) {
    const p = playLot(id, kind as Kind, n, who as LotWho);
    if (p.won) won++;
    mine += p.score[0]; theirs += p.score[1]; downs += p.downs; secs += p.secs; stuck += p.stuck;
    for (const [k, v] of Object.entries(p.jobs)) J[k] = (J[k] ?? 0) + v;
  }
  if (opt["detail"])
    for (const k of Object.keys(J).filter((k) => k.startsWith("#") && !k.includes(":")).sort())
      console.log(`   ${k.slice(1).padEnd(22)} ${String(J[k]).padStart(4)} downs  ${((J[`${k}:yards`] ?? 0) / J[k]!).toFixed(1)} yd  td ${((J[`${k}:td`] ?? 0) / J[k]!).toFixed(2)}  inc ${((J[`${k}:inc`] ?? 0) / J[k]!).toFixed(2)}  int ${((J[`${k}:int`] ?? 0) / J[k]!).toFixed(2)}  sack ${((J[`${k}:sack`] ?? 0) / J[k]!).toFixed(2)}`);
  const per = (a: string, b: string) => ((J[a] ?? 0) / Math.max(1, J[b] ?? 0)).toFixed(2);
  console.log(
    `${id.padEnd(8)}${form !== "" ? ` form ${form.padStart(3)}` : ""} won ${String(won).padStart(3)}/${N}  ${(mine / N).toFixed(1)}-${(theirs / N).toFixed(1)}  downs ${(downs / N).toFixed(0)}  ${(secs / downs).toFixed(1)}s a down` +
      `  | throws: ${J["qb"] ?? 0} downs, td ${per("qb:td", "qb")}, int ${per("qb:int", "qb")}, sack ${per("qb:sack", "qb")}` +
      `  | catches/runs: ${J["skill"] ?? 0} downs, td ${per("skill:td", "skill")}` +
      `  | defends: ${J["def"] ?? 0} downs, td ${per("def:td", "def")}, int ${per("def:int", "def")}${stuck ? `  STUCK ${stuck}` : ""}`,
  );
}
