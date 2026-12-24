// bun scripts/athlete/tiles.ts: puts the pictures tiles.html took (BB Players/source/shots/t-*.webp) where the app loads them.
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
const root = new URL("../../", import.meta.url);
const from = new URL("../source/shots/", root);
const to = new URL("public/rebuild-data/look/", root);
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
const out: Record<string, string> = {};
let kb = 0;
for (const f of readdirSync(from).filter((n) => /^t-.*\.webp$/.test(n)).sort()) {
  const b = readFileSync(new URL(f, from));
  const k = f.slice(2, -5).replace("gear-", "");
  const n = `${k}-${createHash("sha1").update(b).digest("hex").slice(0, 8)}.webp`;
  writeFileSync(new URL(n, to), b);
  out[k] = n;
  kb += b.length / 1024;
}
writeFileSync(new URL("src/components/career/look-tiles.ts", root), `// Written by scripts/athlete/tiles.ts: the creator's pictures, one sheet a list, in public/rebuild-data/look/.\nexport const TILES: Record<string, string> = ${JSON.stringify(out, null, 2)};\n`);
console.log(Object.keys(out).length, "sheets", Math.round(kb), "KB");
