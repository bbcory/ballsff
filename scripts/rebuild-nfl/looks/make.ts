// Writes src/lib/rebuild/play/looks-data.ts from read.txt (what somebody saw in each photo on the sheets, in sheet order), the
// skin colors sheet.ts measured and gear.txt: bun scripts/rebuild-nfl/looks/make.ts <the sheets' folder>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { FACE_CODE, HAIR_CODE } from "../../../src/lib/rebuild/play/looks";
const dir = process.argv[2]!;
const here = "scripts/rebuild-nfl/looks";
type P = { id: string; n: string; t: number; ovr: number; h?: string; e?: string };
const all = (JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as { players: P[] }).players;
const list = all.filter((p) => p.h || p.e).sort((x, y) => Number(y.t >= 0) - Number(x.t >= 0) || y.ovr - x.ovr || (x.id < y.id ? -1 : 1));
const lines = (f: string) => (existsSync(f) ? readFileSync(f, "utf8").trim().split("\n") : []);
const gear = new Map(lines(`${here}/gear.txt`).filter((l) => l && l[0] !== "#").map((l) => [l.slice(l.indexOf(" ") + 1).trim(), l.split(" ")[0]!]));
const out: string[] = [];
const bad: string[] = [];
for (const l of lines(`${here}/read.txt`)) {
  const [k, ...codes] = l.trim().split(/\s+/);
  const skins = JSON.parse(readFileSync(`${dir}/skin${k}.json`, "utf8")) as Record<string, string>;
  const men = list.slice(Number(k) * 40, Number(k) * 40 + 40);
  if (men.length !== codes.length) throw new Error(`sheet ${k}: ${codes.length} codes for ${men.length} men`);
  men.forEach((p, i) => {
    const c = codes[i]!;
    // "--" = no photo came, or it shows nobody.
    if (c === "--") return;
    if (!HAIR_CODE[c[0]!] || !FACE_CODE[c[1]!] || !/^[NLYRPGyre]*$/.test(c.slice(2))) bad.push(`${k}/${i} ${c}`);
    if (!skins[p.id]) return void bad.push(`${p.n}: no skin color`);
    out.push(`${p.id.slice(5)} ${c} ${skins[p.id]}${gear.has(p.n) ? ` ${gear.get(p.n)}` : ""}`);
    gear.delete(p.n);
  });
}
out.sort();
console.log(out.length, "players", bad.length ? bad : "", gear.size ? `gear for nobody: ${[...gear.keys()].join(", ")}` : "");
writeFileSync("src/lib/rebuild/play/looks-data.ts", `/**
 * What each NFL player looks like, read off the headshot the app already shows, by eye (Dec 25, 2026): one line a player.
 *   league id without "00-00" · hair, face hair, then any of: N/L/Y/R/P/G hair color (brown, light brown, blond, red,
 *   platinum, grey; black when none), y/r/e colored ends (gold, red, green) · skin color · notes
 *   notes: V dark visor, b bare hands, g gloves (for a quarterback), l/r/B sleeve on his left, right or both arms
 * The letters are spelled out in looks.ts. To fix a player, change his line. Players without one get a plain look.
 * Made by scripts/rebuild-nfl/looks (sheet.ts, read.txt, make.ts).
 */
export const LOOKS = \`
${out.join("\n")}
\`;
`);
