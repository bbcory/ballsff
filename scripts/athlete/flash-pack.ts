// bun scripts/athlete/flash-pack.ts: puts the tattoo sheet flash.html drew (BB Players/source/shots/flash.webp) where the app loads it.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const root = new URL("../../", import.meta.url);
const b = readFileSync(new URL("../source/shots/flash.webp", root));
const name = `ink-${createHash("sha1").update(b).digest("hex").slice(0, 8)}.webp`;
writeFileSync(new URL(`public/rebuild-data/arcade/${name}`, root), b);
const at = new URL("src/components/rebuild/athlete/arcade.ts", root);
writeFileSync(at, readFileSync(at, "utf8").replace(/const INK_FILE = "[^"]*"/, `const INK_FILE = "${name}"`));
console.log(name, Math.round(b.length / 1024), "KB");
