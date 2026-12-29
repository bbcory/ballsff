// The joined town as finished files, as the app would hand them out (small pieces, each loaded when it is asked for), and a server that packs them on the
// way as a real one does:
//   bun scripts/city/town-build.ts <folder>            builds it
//   bun scripts/city/town-build.ts <folder> serve 5386 hands it out: http://127.0.0.1:5386/town.html?hour=day
// Only for looking and measuring (town-speed.ts). The arcade look is on in it because the page switches it on for itself (corner.ts).
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { build, type Plugin } from "vite";
import { crowd } from "./crowd-plugin";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
/** The streets are pages that do things as they load, not parts that are only taken from; package.json says of everything here that it can be left out. */
const stay: Plugin = {
  name: "town-stays",
  enforce: "pre",
  transform: (code, id) => (/\/scripts\/city\/|\.css$/.test(id.replace(/\\/g, "/").split("?")[0]!) ? { code, map: null, moduleSideEffects: true } : null),
};
/** `env`: the folder whose .env the page may read (the test page that uses the real service); left out, none. */
export async function buildTown(out: string, page = "./town.html", env?: string, auth?: string) {
  rmSync(out, { recursive: true, force: true });
  const none = at("../athlete/no-server.ts");
  await build({
    configFile: false, ...(env ? { envDir: env } : {}), plugins: [stay, crowd, react(), tailwindcss()], root: at("."), publicDir: false, logLevel: "warn",
    resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: auth ? at(auth) : none }, { find: /^@tanstack\/react-start(\/server)?$/, replacement: none }, { find: /^@\//, replacement: `${at("../../src")}/` }] },
    // (NAMES=1: with the names left in, to read a profile.)
    build: { outDir: out, emptyOutDir: true, target: "es2022", minify: process.env["NAMES"] === "1" ? false : undefined, rollupOptions: { input: at(page) } },
  });
}
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".bin": "application/octet-stream", ".svg": "image/svg+xml" };
/** Built files first, then the app's own public ones. What packs well goes out packed. `sent`: how many bytes went over the line for what. */
export function serveTown(out: string, port: number) {
  const packed = new Map<string, Uint8Array<ArrayBuffer>>();
  const sent = new Map<string, number>();
  const server = Bun.serve({
    port, hostname: "127.0.0.1",
    async fetch(req) {
      const path = decodeURIComponent(new URL(req.url).pathname);
      const file = [join(out, path), join(at("../../public"), path)].find((f) => !path.includes("..") && existsSync(f) && statSync(f).isFile());
      if (!file) return new Response("not there", { status: 404 });
      const ext = extname(file), type = TYPES[ext] ?? "application/octet-stream";
      if ([".webp", ".png", ".woff2"].includes(ext)) return sent.set(path, statSync(file).size), new Response(Bun.file(file), { headers: { "content-type": type } });
      if (!packed.has(file)) packed.set(file, new Uint8Array(gzipSync(await Bun.file(file).bytes())));
      const body = packed.get(file)!;
      sent.set(path, body.length);
      return new Response(body, { headers: { "content-type": type, "content-encoding": "gzip" } });
    },
  });
  return { sent, stop: () => server.stop(true) };
}
if (import.meta.main) {
  const [out = "", what = "", port = "5386"] = process.argv.slice(2);
  if (!out) throw new Error("which folder?");
  if (what !== "serve") {
    await buildTown(out);
    const all = readdirSync(join(out, "assets")).map((f) => [f, statSync(join(out, "assets", f)).size] as const).sort((a, b) => b[1] - a[1]);
    console.log(`${all.length} files, ${(all.reduce((s, x) => s + x[1], 0) / 1048576).toFixed(1)} MB unpacked; the largest: ${all.slice(0, 8).map(([f, n]) => `${f} ${(n / 1024).toFixed(0)} KB`).join(", ")}`);
  } else serveTown(out, Number(port)), console.log(`http://127.0.0.1:${port}/town.html?hour=day`);
}
