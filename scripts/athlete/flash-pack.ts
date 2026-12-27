// bun scripts/athlete/flash-pack.ts [2]: puts the tattoo sheet flash.html drew (BB Players/source/shots/flash.webp, or flash2.webp) where the app loads it.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const root = new URL("../../", import.meta.url), two = process.argv[2] === "2";
const b = readFileSync(new URL(`../source/shots/flash${two ? "2" : ""}.webp`, root));
const name = `ink${two ? "2" : ""}-${createHash("sha1").update(b).digest("hex").slice(0, 8)}.webp`;
writeFileSync(new URL(`public/rebuild-data/arcade/${name}`, root), b);
const at = new URL("src/components/rebuild/athlete/arcade.ts", root);
writeFileSync(at, readFileSync(at, "utf8").replace(two ? /const INK_FILE_2 = "[^"]*"/ : /const INK_FILE = "[^"]*"/, `const INK_FILE${two ? "_2" : ""} = "${name}"`));
console.log(name, Math.round(b.length / 1024), "KB");
