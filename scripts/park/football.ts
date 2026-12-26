/**
 * Park football, computer against computer: does the format hold? (docs/park-football.md, "The biggest risk")
 *   bun scripts/park/football.ts <pair> <games> [men] [count] [key=value ...]      good-average, average-average ...   through light.sh
 */
import type { Kind } from "../../src/lib/rebuild/play/people";
import { lineupOf } from "../../src/lib/park/football/down";
import { crew, playFoot, tune } from "../../src/lib/park/football/people";
import { FOOT_RULES } from "../../src/lib/park/football/rules";

const [pair = "average-average", games = "40", men = "5", count = "2", ...more] = process.argv.slice(2);
const [a, b] = pair.split("-") as [Kind, Kind], N = Number(games), rules = { ...FOOT_RULES, men: Number(men) as 5 | 6 | 7, count: Number(count) };
for (const x of more) { const [k, v] = x.split("=") as [string, string]; Object.assign(tune, { [k]: k === "who" ? v : Number(v) }); }
if ("to" in tune) rules.to = Number((tune as { to?: number }).to);
const teams = [lineupOf(crew("A", rules.men)), lineupOf(crew("B", rules.men))] as const;
const S: Record<string, number> = {}, add = (k: string, n = 1) => (S[k] = (S[k] ?? 0) + n), pc = (x: string, y: string) => `${((100 * (S[x] ?? 0)) / Math.max(1, S[y] ?? 0)).toFixed(0)}%`;
const by: Record<string, [number, number, number]> = {};
let win = 0;
for (let n = 0; n < N; n++) {
  const { g, seat, secs, first } = playFoot(a, b, n + (tune.fresh ?? 0), teams, rules, ({ r, play, look, was, t }) => {
    const y = ["run", "pass", "sack"].includes(r.kind) ? r.yards : 0;
    for (const k of [play, `v ${look}`]) { const x = (by[k] ??= [0, 0, 0]); x[0]++; x[1] += y; x[2] += +r.td; }
    add("downs"); add("secs", t);
    if (was.tryFor) return void (add(`try${was.tryFor}`), add(`good${was.tryFor}`, +r.td), add(`t${was.tryFor}${play}`), add(`g${was.tryFor}${play}`, +r.td));
    add(r.kind);
    if (r.td) add("td");
    if (["pass", "inc", "int"].includes(r.kind)) add("throws");
    if (r.kind === "pass") (add("passYards", r.yards), add("air", r.air));
    if (y >= 20) add("big");
  });
  win += +(g.won === seat);
  add("firstWon", +(g.won === first));
  add("drives", g.drives); add("points", g.score[0] + g.score[1]); add("margin", Math.abs(g.score[0] - g.score[1])); add("secsAll", secs);
}
const per = (k: string) => ((S[k] ?? 0) / N).toFixed(1);
console.log(`${pair}, ${rules.men} a side, count ${rules.count}${more.length ? `, ${more.join(" ")}` : ""}: ${a} won ${((100 * win) / N).toFixed(0)}% of ${N}, ball first won ${((100 * S["firstWon"]!) / N).toFixed(0)}%`);
console.log(`  passes caught ${pc("pass", "throws")}, picked ${pc("int", "throws")}, yards a catch ${((S["passYards"] ?? 0) / Math.max(1, S["pass"]!)).toFixed(1)} (in the air ${((S["air"] ?? 0) / Math.max(1, S["pass"]!)).toFixed(1)}) | sacks ${pc("sack", "downs")}, thrown away ${pc("away", "downs")}, fumbles lost ${pc("fum", "downs")}`);
console.log(`  drives that end in a touchdown ${pc("td", "drives")} | downs a game ${per("downs")}, drives ${per("drives")}, seconds a down ${(S["secs"]! / S["downs"]!).toFixed(1)}, minutes at 8 s between ${((S["secs"]! / N + 8 * (S["downs"]! / N)) / 60).toFixed(1)}, won by ${per("margin")} | 20 yards or more ${pc("big", "downs")} | tries for 1 ${pc("good1", "try1")}, for 2 ${pc("good2", "try2")}`);
console.log(`  ${Object.entries(by).map(([k, [n, y, t]]) => `${k}: ${n}, ${(y / n).toFixed(1)} yd, td ${((100 * t) / n).toFixed(0)}%`).join(" | ")}`);
console.log(`  tries by play: ${[1, 2].map((n) => `for ${n}: ${["cross", "flood", "pitch", "deep"].map((k) => `${k} ${pc(`g${n}${k}`, `t${n}${k}`)} of ${S[`t${n}${k}`] ?? 0}`).join(", ")}`).join(" | ")}`);
