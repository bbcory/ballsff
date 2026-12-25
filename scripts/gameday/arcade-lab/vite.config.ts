// The arcade basketball game by itself, no app and no backend: bun --bun node_modules/vite/bin/vite.js --config scripts/gameday/arcade-lab/vite.config.ts
// ?arcade=1 (or 0) and ?m=game | half | def | career. Open it at phone size, sideways.
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
// film.html hands its pictures over here. (Only into FILM_DIR, and only when that is set.)
const film = { name: "film", configureServer(s: any) { s.middlewares.use("/save", (req: any, res: any) => { const parts: any[] = []; req.on("data", (b: any) => parts.push(b)); req.on("end", () => { const f = basename(new URLSearchParams(String(req.url).split("?")[1]).get("f") ?? ""); if (process.env["FILM_DIR"] && /^\d+\.jpg$/.test(f)) writeFileSync(join(process.env["FILM_DIR"], f), Buffer.concat(parts)); res.end("ok"); }); }); } };
export default defineConfig({ root: at("."), publicDir: at("../../../public"), cacheDir: `${tmpdir()}/arcade-lab-vite`, plugins: [film, react(), tailwindcss()], optimizeDeps: { entries: [at("./index.html")] }, resolve: { alias: [{ find: /^@tanstack\/react-start(\/.*)?$/, replacement: at("./no-server.ts") }, { find: /^@\//, replacement: at("../../../src/") }] }, server: { host: "127.0.0.1", port: 5411, strictPort: true, fs: { strict: false } } });
