// Builds the corner as a few plain files for a private page (nothing in the app):
//   bun scripts/city/corner-build.ts <folder to make>
// index.html, page.js (three.js inside), town.js (the players' files as one script: a private page does not serve plain .bin files),
// pics.js (the two pictures, as a script) and three fonts, all flat. Nothing is asked from anywhere else, nothing is kept in the browser.
// In this page the arcade look is always on (window.CITY_PAGE): off this PC the game's own switch says no, and the people would be
// missing. Only this page's copy is changed; the site's lock (src/lib/rebuild/arcade.ts) stays as it is.
// The players' files are the ones the page asked for when it was last looked at (page-files.txt); if the game's files change their
// names or somebody on the street wears something new, open page.html on corner-serve.ts by day and by night and list them again.
import { cpSync, existsSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "vite";
import { crowd } from "./crowd-plugin";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// `town`: the whole town (town-page.ts: three streets, the football side, the shops) in place of the corner alone. Looks only: what opens
// a game in the app (the Cage's and the gym's doors, the Lot's gate) is left out of the page.
//   bun scripts/city/corner-build.ts <folder> [town]
const [out = "", what = ""] = process.argv.slice(2);
const TOWN = what === "town";
const looks: Plugin = {
  name: "city-page-looks-only",
  enforce: "pre",
  load(id) {
    const p = id.replace(/\\/g, "/").split("?")[0]!;
    if (p.endsWith("/scripts/city/hoops-cage.tsx")) return "export const doorSays = () => 'This game opens in the app'; export function openGame(_id, _night, done) { setTimeout(done, 0); }";
    if (p.endsWith("/scripts/city/football-door.tsx")) return "export function openLot(_night, back) { setTimeout(back, 0); }";
    return null;
  },
};
if (!out) throw new Error("which folder?");
rmSync(out, { recursive: true, force: true });
const SWITCH = /export function arcadeOn\(\)(?:: boolean)? \{/;
const always: Plugin = {
  name: "city-page-arcade",
  enforce: "pre",
  transform(code, id) {
    if (!id.replace(/\\/g, "/").split("?")[0]!.endsWith("/src/lib/rebuild/arcade.ts")) return null;
    if (!SWITCH.test(code)) throw new Error("the arcade switch has changed: corner-build.ts");
    return code.replace(SWITCH, (m) => m + '\n  if (typeof window !== "undefined" && window["CITY_PAGE" as never]) return true;');
  },
};
if (TOWN) writeFileSync(at("./town-build.tmp.html"), readFileSync(at("./page.html"), "utf8").replace('src="./corner.ts"', 'src="./town-page.ts"'));
await build({ configFile: false, plugins: [looks, always, crowd], root: at("."), base: "./", publicDir: false, resolve: { alias: { "@": at("../../src") } }, logLevel: "warn", build: { outDir: out, emptyOutDir: true, target: "es2022", modulePreload: false, assetsInlineLimit: 400_000, rollupOptions: { input: at(TOWN ? "./town-build.tmp.html" : "./page.html"), output: { entryFileNames: "page.js", inlineDynamicImports: true } } } });
if (TOWN) rmSync(at("./town-build.tmp.html"));
renameSync(join(out, TOWN ? "town-build.tmp.html" : "page.html"), join(out, "index.html"));
// (Everything page.js asks for goes through the page's own TAKE, which knows where each file lies.)
const js = readFileSync(join(out, "page.js"), "utf8");
const asks = js.match(/(?<![.\w$])fetch\(/g)?.length ?? 0;
if (!js.includes("CITY_PAGE") || !asks) throw new Error("page.js is not what it was: " + asks);
writeFileSync(join(out, "page.js"), js.replace(/(?<![.\w$])fetch\(/g, "TAKE("));
const listed = (f: string) => (existsSync(at(f)) ? readFileSync(at(f), "utf8").split("\n").map((l) => l.trim()).filter(Boolean) : []);
const files = [...new Set([...listed("./page-files.txt"), ...(TOWN ? listed("./town-files.txt") : [])])];
const [man, parts, pics]: [Record<string, [number, number]>, Buffer[], Record<string, string>] = [{}, [], {}];
let from = 0;
for (const f of files) {
  const file = at("../../public/" + f);
  if (!existsSync(file)) throw new Error("missing: " + f);
  if (f.endsWith(".bin")) {
    const b = readFileSync(file);
    man[f] = [from, b.length];
    from += b.length;
    parts.push(b);
  } else if (f.endsWith(".webp")) pics[basename(f)] = "data:image/webp;base64," + readFileSync(file).toString("base64");
  else cpSync(file, join(out, basename(f)));
}
writeFileSync(join(out, "town.js"), `window.TOWNBIN="${Buffer.concat(parts).toString("base64")}";\n`);
writeFileSync(join(out, "pics.js"), `window.PICS=${JSON.stringify(pics)};\n`);
const html = readFileSync(join(out, "index.html"), "utf8");
for (const mark of ["/*BUILT*/false", "/*MAN*/{}", "<!--PICS-->"]) if (!html.includes(mark)) throw new Error("page.html has lost " + mark);
writeFileSync(join(out, "index.html"), html.replace("/*BUILT*/false", "true").replace("/*MAN*/{}", JSON.stringify(man)).replace("<!--PICS-->", '<script src="./pics.js"></script>'));
let [n, bytes, big] = [0, 0, 0];
for (const e of readdirSync(out, { withFileTypes: true })) {
  if (e.isDirectory()) throw new Error("a folder in the page: " + e.name);
  const s = statSync(join(out, e.name)).size;
  n++;
  bytes += s;
  big = Math.max(big, s);
  console.log(`${(s / 1024).toFixed(0).padStart(7)} KB  ${e.name}`);
}
console.log(`${n} files, ${(bytes / 1048576).toFixed(1)} MB in all, the largest ${(big / 1048576).toFixed(1)} MB; the players' files ${(from / 1048576).toFixed(1)} MB before packing (${Object.keys(man).length} of them)`);
