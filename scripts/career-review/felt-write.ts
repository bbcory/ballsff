/** Turns what felt.ts measured (/tmp/felt/<POS>.jsonl) into lib/career/felt-data.ts, and prints the table.   bun scripts/career-review/felt-write.ts <folder> */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2]!, LESS = /picked off|loses the ball|against him|beat him|Sacks taken|Fumbles/, RATE = /go in|picked off|against him|beat his man|beat him|shot off|caught|he catches/;
const out: Record<string, Record<string, object>> = {}, table: string[] = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith(".jsonl"))) for (const line of readFileSync(`${dir}/${f}`, "utf8").trim().split("\n")) {
  const r = JSON.parse(line) as { pos: string; k: string; name: string; best: { m: string; v: [number, number, number]; z: number } | null; sure: boolean };
  const b = r.best, less = !!b && LESS.test(b.m), right = !!b && (less ? b.v[2] < b.v[0] : b.v[2] > b.v[0]), ok = r.sure && right;
  table.push(`| ${r.pos} | ${r.name} | ${b ? `${b.m}: ${b.v.join(", ")}` : "nothing to count"} | ${ok ? (Math.abs(b!.v[2] - b!.v[0]) / Math.max(1, Math.abs(b!.v[1])) > 0.12 ? "felt" : "a little") : r.sure ? "the wrong way" : "not sure"} |`);
  if (ok) (out[r.pos] ??= {})[r.k] = { label: b!.m, unit: RATE.test(b!.m) ? "%" : /peed/.test(b!.m) ? " mph" : /ards/.test(b!.m) ? " yards" : "", at: b!.v, ...(less ? { less: true } : {}) };
}
if (!process.argv[3]) writeFileSync("src/lib/career/felt-data.ts", `/** Written by scripts/career-review/felt-write.ts from games really played. Don't edit by hand: measure again. */\nimport type { Felt } from "./felt";\nexport const FELT: Record<string, Record<string, Felt>> = ${JSON.stringify(out, null, 2)};\n`);
console.log(`| Position | Rating | At 60, 75 and 90 | |\n|---|---|---|---|\n${table.join("\n")}`);
