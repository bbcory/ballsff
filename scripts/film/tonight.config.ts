// NO RELOADING (hmr: false): a server that is already running can keep serving a file as it first read it. To compare two
// versions, start a NEW server after every change, or you compare a file with itself.
// The park game by itself, no app and no backend. Never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.config.ts     then open http://127.0.0.1:5292/play.html
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, new URL("../athlete/", import.meta.url)));
export default defineConfig({ root: at("."), publicDir: at("../../public"), cacheDir: `${tmpdir()}/bb-tonight-vite`, plugins: [react(), tailwindcss()], optimizeDeps: { entries: [at("./football/tonight.html")] }, resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: at("../athlete/no-server.ts") }, { find: /^@tanstack\/react-start(\/.*)?$/, replacement: at("../athlete/no-server.ts") }, { find: /^@\//, replacement: `${at("../../src")}/` }] }, server: { host: "127.0.0.1", port: 5873, strictPort: true, hmr: false, fs: { strict: false } } });
