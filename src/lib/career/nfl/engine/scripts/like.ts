/**
 * Writes ../like-data.ts: the real players a build is compared with ("plays like"), from the Rebuild pack's own
 * ratings. Run after a new pack: `bun src/lib/career/nfl/engine/scripts/like.ts`
 */
import { readFileSync, writeFileSync } from "node:fs";
import { LIKE_KEYS } from "../tables";

const pack = JSON.parse(readFileSync(new URL("../../../../../../public/rebuild-data/nfl.v7.json", import.meta.url), "utf8")) as { players: { n: string; p: string; t: number; ovr: number; ht: number; wt: number; a: Record<string, number> }[] };
const out: Record<string, unknown[]> = {};
for (const pos of Object.keys(LIKE_KEYS) as (keyof typeof LIKE_KEYS)[]) {
  const best = pack.players.filter((p) => p.p === pos && p.t >= 0 && p.ht > 0 && p.wt > 0).sort((a, b) => b.ovr - a.ovr).slice(0, pos === "QB" || pos === "TE" ? 20 : 28);
  out[pos] = best.map((p) => [p.n, p.ht, p.wt, LIKE_KEYS[pos].map((k) => p.a[k] ?? -1)]);
}
const body = Object.entries(out).map(([pos, rows]) => `  ${pos}: [\n${rows.map((r) => `    ${JSON.stringify(r)},`).join("\n")}\n  ],`).join("\n");
writeFileSync(new URL("../like-data.ts", import.meta.url), `/** Made by scripts/like.ts from the Rebuild pack. Do not edit by hand. [name, height, weight, ratings in LIKE_KEYS order] */\nexport const LIKE: Record<string, [string, number, number, number[]][]> = {\n${body}\n};\n`);
console.log("wrote like-data.ts", Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
