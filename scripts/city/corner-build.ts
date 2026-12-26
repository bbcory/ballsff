// Builds the corner as a folder of plain files that any file server can serve (for a private page; nothing in the app):
//   bun scripts/city/corner-build.ts <folder to make> [folder with city-corner-day.wav and city-corner-night.wav]
// index.html at the top, everything beside it with relative paths, three.js inside, nothing asked from anywhere else.
// The players' files are the ones the page asked for when it was last looked at (page-files.txt); if the game's files
// change their names, open corner.html?live=1 here and list them again.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { crowd } from "./crowd-plugin";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const [out = "", sounds = ""] = process.argv.slice(2);
if (!out) throw new Error("which folder?");
rmSync(out, { recursive: true, force: true });
await build({ configFile: false, plugins: [crowd], root: at("."), base: "./", publicDir: false, resolve: { alias: { "@": at("../../src") } }, logLevel: "warn", build: { outDir: out, emptyOutDir: true, target: "es2022", modulePreload: false, rollupOptions: { input: at("./page.html") } } });
renameSync(join(out, "page.html"), join(out, "index.html"));
for (const f of readFileSync(at("./page-files.txt"), "utf8").split("\n").map((l) => l.trim()).filter(Boolean)) {
  const from = at("../../public/" + f);
  if (!existsSync(from)) throw new Error("missing: " + f);
  mkdirSync(dirname(join(out, f)), { recursive: true });
  cpSync(from, join(out, f));
}
if (sounds)
  for (const h of ["day", "night"]) {
    mkdirSync(join(out, "sound"), { recursive: true });
    cpSync(join(sounds, `city-corner-${h}.wav`), join(out, "sound", `city-corner-${h}.wav`));
  }
let [n, bytes, big] = [0, 0, 0];
const walk = (d: string) => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p);
    else {
      const s = statSync(p).size;
      n++;
      bytes += s;
      big = Math.max(big, s);
    }
  }
};
walk(out);
console.log(`${n} files, ${(bytes / 1048576).toFixed(1)} MB in all, the largest ${(big / 1048576).toFixed(1)} MB`);
