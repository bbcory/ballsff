// bun scripts/athlete/tiles.ts [arcade] [add]: puts the pictures tiles.html took (BB Players/source/shots/t-*.webp) where the app loads them.
// add = keep the sheets already there and only put in the new ones (football's come from football/gear.html?tile=1).
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
const root = new URL("../../", import.meta.url);
const from = new URL("../source/shots/", root);
const arcade = process.argv[2] === "arcade";
const dir = arcade ? "look-arcade" : "look";
const to = new URL(`public/rebuild-data/${dir}/`, root);
const add = process.argv.includes("add");
if (!add) rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
const out: Record<string, string> = {};
if (add) for (const f of readdirSync(to).sort()) out[f.replace(/-[0-9a-f]{8}\.webp$/, "")] = f;
let kb = 0;
for (const f of readdirSync(from).filter((n) => (arcade ? /^ta-.*\.webp$/ : /^t-.*\.webp$/).test(n)).sort()) {
  const b = readFileSync(new URL(f, from));
  const k = f.slice(arcade ? 3 : 2, -5).replace("gear-", "");
  const n = `${k}-${createHash("sha1").update(b).digest("hex").slice(0, 8)}.webp`;
  if (out[k] && out[k] !== n) rmSync(new URL(out[k], to), { force: true });
  writeFileSync(new URL(n, to), b);
  out[k] = n;
  kb += b.length / 1024;
}
writeFileSync(new URL(`src/components/career/look-tiles${arcade ? "-arcade" : ""}.ts`, root), `// Written by scripts/athlete/tiles.ts: the creator's pictures, one sheet a list, in public/rebuild-data/${dir}/.\nexport const ${arcade ? "ARCADE_TILES" : "TILES"}: Record<string, string> = ${JSON.stringify(out, null, 2)};\n`);
console.log(Object.keys(out).length, "sheets", Math.round(kb), "KB");
