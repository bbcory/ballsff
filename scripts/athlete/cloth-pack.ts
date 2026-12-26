// bun scripts/athlete/cloth-pack.ts: puts the sheet cloth-art.html drew (source/shots/cloth.png, a webp by another name) where the app loads it.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
const root = new URL("../../", import.meta.url), dir = new URL("public/rebuild-data/arcade/", root);
const b = readFileSync(new URL("../source/shots/cloth.png", root)), name = `cloth-${createHash("sha1").update(b).digest("hex").slice(0, 8)}.webp`;
for (const f of readdirSync(dir)) if (/^cloth-[0-9a-f]{8}\.webp$/.test(f) && f !== name) rmSync(new URL(f, dir));
writeFileSync(new URL(name, dir), b);
const at = new URL("src/components/park/clothes/art.ts", root);
writeFileSync(at, readFileSync(at, "utf8").replace(/CLOTH_FILE = "[^"]*"/, `CLOTH_FILE = "${name}"`));
console.log(name, Math.round(b.length / 1024), "KB");
