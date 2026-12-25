// ink.txt (names) to src/lib/rebuild/ink-data.ts (ids). Stops at a name it can't find or that two players share.
//   bun scripts/rebuild-nfl/looks/ink.ts
import { readFileSync, writeFileSync } from "node:fs";
type P = { id: string; n: string; t: number };
const men = (f: string) => (JSON.parse(readFileSync(`public/rebuild-data/${f}.json`, "utf8")) as { players: P[] }).players;
const all: Record<string, P[]> = { nba: men("nba.v1"), nfl: men("nfl.v7") };
const out: Record<string, Map<string, string>> = { nba: new Map(), nfl: new Map() };
const bad: string[] = [];
let sport = "";
for (const l of readFileSync("scripts/rebuild-nfl/looks/ink.txt", "utf8").split(/\r?\n/)) {
  if (/^\[/.test(l)) sport = l.slice(1, 4);
  const m = /^([dsuml0]{2}[ncLR]*): (.+?)( \(p\))?$/.exec(l);
  if (!m) {
    if (l && !/^[#[]/.test(l)) bad.push(`what is this: ${l}`);
    continue;
  }
  for (const n of m[2]!.split(", ")) {
    const found = all[sport]!.filter((p) => p.n === n);
    if (found.length !== 1) bad.push(`${sport} ${n}: ${found.length} players`);
    else if (out[sport]!.has(found[0]!.id)) bad.push(`${sport} ${n}: twice`);
    else out[sport]!.set(found[0]!.id, m[1]!);
  }
}
if (bad.length) (console.error(bad.join("\n")), process.exit(1));
const lines = (s: string, cut: string) => [...out[s]!].map(([id, c]) => `${id.slice(cut.length)} ${c}`).sort().join("\n");
writeFileSync(
  "src/lib/rebuild/ink-data.ts",
  `/**
 * Which real players have tattoos anybody can see: league id · where and how much, never what they are (Dec 25, 2026).
 *   left arm, right arm (d full and dark, s full sleeve, u upper, l lower, m a few, 0 none), then n neck, c top of the chest, L/R that leg.
 * Made by scripts/rebuild-nfl/looks/ink.ts from ink.txt, where the names are. Change it there. No line = no tattoos.
 */
export const NBA_INK = \`
${lines("nba", "")}
\`;
/** (Ids without their "00-00".) */
export const NFL_INK = \`
${lines("nfl", "00-00")}
\`;
`,
);
console.log(`nba ${out.nba!.size}, nfl ${out.nfl!.size}`);
