// The arcade basketball game by itself, no app and no backend: bun --bun node_modules/vite/bin/vite.js --config scripts/gameday/arcade-lab/vite.config.ts
// ?arcade=1 (or 0) and ?m=game | half | def | career. Open it at phone size, sideways.
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({ root: at("."), publicDir: at("../../../public"), cacheDir: `${tmpdir()}/arcade-lab-vite`, plugins: [react(), tailwindcss()], optimizeDeps: { entries: [at("./index.html")] }, resolve: { alias: [{ find: /^@tanstack\/react-start(\/.*)?$/, replacement: at("./no-server.ts") }, { find: /^@\//, replacement: at("../../../src/") }] }, server: { host: "127.0.0.1", port: 5411, strictPort: true, fs: { strict: false } } });
