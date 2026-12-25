// bun --bun node_modules/vite/bin/vite.js build --config scripts/athlete/phone/vite.config.ts  -> BB Players/source/phone
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const out = process.env["PHONE_OUT"] ?? "C:/Users/User/Desktop/BB Players/source/phone";
/** Only what these pages load, not the whole public folder. */
const files = { name: "files", closeBundle() {
  mkdirSync(`${out}/rebuild-data`, { recursive: true });
  for (const d of ["athlete", "hero", "look", "arcade", "look-arcade"]) cpSync(at(`../../../public/rebuild-data/${d}`), `${out}/rebuild-data/${d}`, { recursive: true });
  for (const f of ["nfl.v7.json", "nba.v1.json", "nba-bios.v1.json"]) cpSync(at(`../../../public/rebuild-data/${f}`), `${out}/rebuild-data/${f}`);
  mkdirSync(`${out}/fonts`, { recursive: true });
  for (const f of readdirSync(at("../../../public/fonts"))) if (f.endsWith(".woff2")) cpSync(at(`../../../public/fonts/${f}`), `${out}/fonts/${f}`);
} };
export default defineConfig({ root: at("."), publicDir: false, plugins: [react(), tailwindcss(), files], resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: at("../no-server.ts") }, { find: /^@tanstack\/react-start(\/server)?$/, replacement: at("../no-server.ts") }, { find: /^@\//, replacement: `${at("../../../src")}/` }] }, build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 4000 } });
