/** Turns what felt.ts measured (/tmp/felt/<POS>.jsonl) into lib/career/felt-data.ts, and prints the table.   bun scripts/career-review/felt-write.ts <folder> */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2]!, LESS = /he is tired$|picked off|loses the ball|against him|beat him|Sacks taken|Fumbles/, RATE = /he is tired$|go in|near the basket|are dunks|picked off|against him|beat his man|beat him|shot off|caught|he catches/;
const out: Record<string, Record<string, object>> = {}, table: string[] = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith(".jsonl"))) for (const line of readFileSync(`${dir}/${f}`, "utf8").trim().split("\n")) {
  const r = JSON.parse(line) as { pos: string; k: string; name: string; best: { m: string; v: [number, number, number]; z: number } | null; sure: boolean; all?: string[] };
  // The thing it moves the most in the right direction. (Better dunkers try harder dunks, so a lower share going in isn't "worse": how many he throws down says it.)
  const every = (r.all ?? []).map((x) => /^(.*) (-?[\d.]+)\/(-?[\d.]+)\/(-?[\d.]+) \(z ([\d.]+)\)$/.exec(x)).filter((x) => !!x).map((x) => ({ m: x[1]!, v: [+x[2]!, +x[3]!, +x[4]!] as [number, number, number], z: +x[5]! })).filter((x) => x.m !== "Points");
  // Where one of them is what the rating is plainly for, that one: close shot and post control both decide the ones with a man on him, which is nearly all of them.
  const PLAIN: Record<string, string> = { cls: "Covered shots near the basket", pst: "Covered shots near the basket", dnk: "Shots at the rim that are dunks", vrt: "Shots at the rim that are dunks", acc: "Times he leaves his man behind", sta: "Time on the floor he is tired", vsn: "A teammate's shot off his pass" };
  const good = every.filter((x) => x.m === PLAIN[r.k] && x.z > 2.2 && (LESS.test(x.m) ? x.v[2] < x.v[0] : x.v[2] > x.v[0]))[0] ?? every.filter((x) => (LESS.test(x.m) ? x.v[2] < x.v[0] : x.v[2] > x.v[0])).sort((x, y) => y.z - x.z)[0];
  if (good) [r.best, r.sure] = [good, good.z > 2.2];
  const b = r.best, less = !!b && LESS.test(b.m), right = !!b && (less ? b.v[2] < b.v[0] : b.v[2] > b.v[0]), ok = r.sure && right;
  table.push(`| ${r.pos} | ${r.name} | ${b ? `${b.m}: ${b.v.join(", ")}` : "nothing to count"} | ${ok ? (Math.abs(b!.v[2] - b!.v[0]) / Math.max(1, Math.abs(b!.v[1])) > 0.12 ? "felt" : "a little") : r.sure ? "the wrong way" : "not sure"} |`);
  if (ok) (out[r.pos] ??= {})[r.k] = { label: b!.m === "Lay-ups from a stop that go in" ? "Close shots that go in" : b!.m, unit: RATE.test(b!.m) ? "%" : /peed/.test(b!.m) ? " mph" : /ards/.test(b!.m) ? " yards" : "", at: b!.v, ...(less ? { less: true } : {}) };
}
if (!process.argv[3]) writeFileSync("src/lib/career/felt-data.ts", `/** Written by scripts/career-review/felt-write.ts from games really played. Don't edit by hand: measure again. */\nimport type { Felt } from "./felt";\nexport const FELT: Record<string, Record<string, Felt>> = ${JSON.stringify(out, null, 2)};\n`);
console.log(`| Position | Rating | At 60, 75 and 90 | |\n|---|---|---|---|\n${table.join("\n")}`);
