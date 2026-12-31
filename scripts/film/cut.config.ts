// Serves scripts/film/play.html: PORT=5741 SHOTS=<folder> bun --bun node_modules/vite/bin/vite.js --config scripts/film/play.config.ts   (POST /shot?name=a/00001 saves a picture there)
import { mkdirSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url)), port = Number(process.env.PORT ?? 5741), out = process.env.SHOTS ?? `${tmpdir()}/bb-play-shots`;
export default defineConfig({
  root: at("."), publicDir: at("../../public"), cacheDir: `${tmpdir()}/bb-film-play`, logLevel: "error",
  // (No server behind these pages: what asks for one gets an empty stand-in, or nothing of the stage can be built.)
  resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: at("../athlete/no-server.ts") }, { find: /^@tanstack\/react-start(\/server)?$/, replacement: at("../athlete/no-server.ts") }, { find: "node:fs", replacement: at("../athlete/football/fs-page.ts") }, { find: /^@\//, replacement: `${at("../../src")}/` }] },
  optimizeDeps: { entries: ["cut.html"] },
  server: { host: "127.0.0.1", port, strictPort: true, hmr: false, watch: { ignored: ["**"] }, fs: { strict: false } },
  plugins: [tailwindcss(), { name: "shots", configureServer(s: { middlewares: { use(p: string, f: (q: IncomingMessage, r: ServerResponse) => void): void } }) {
    s.middlewares.use("/shot", (q, r) => { const b: Buffer[] = []; q.on("data", (d: Buffer) => b.push(d)); q.on("end", () => { const name = (new URL(q.url ?? "", "http://x").searchParams.get("name") ?? "shot").split("/").map((p) => p.replace(/[^\w-]/g, "")).filter(Boolean), file = `${out}/${name.join("/")}.jpg`; mkdirSync(file.replace(/[^\\/]+$/, ""), { recursive: true }); writeFileSync(file, Buffer.concat(b)); r.end("ok"); }); });
  } } as never],
});
