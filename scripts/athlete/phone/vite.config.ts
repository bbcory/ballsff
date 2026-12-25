// bun --bun node_modules/vite/bin/vite.js build --config scripts/athlete/phone/vite.config.ts  -> BB Players/source/phone
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const out = "C:/Users/User/Desktop/BB Players/source/phone";
/** Only what these pages load, not the whole public folder. */
const files = { name: "files", closeBundle() {
  mkdirSync(`${out}/rebuild-data`, { recursive: true });
  for (const d of ["athlete", "hero", "look", "arcade", "look-arcade"]) cpSync(at(`../../../public/rebuild-data/${d}`), `${out}/rebuild-data/${d}`, { recursive: true });
  cpSync(at("../../../public/rebuild-data/nfl.v7.json"), `${out}/rebuild-data/nfl.v7.json`);
  mkdirSync(`${out}/fonts`, { recursive: true });
  for (const f of readdirSync(at("../../../public/fonts"))) if (f.endsWith(".woff2")) cpSync(at(`../../../public/fonts/${f}`), `${out}/fonts/${f}`);
} };
export default defineConfig({ root: at("."), publicDir: false, plugins: [react(), tailwindcss(), files], resolve: { alias: { "@": at("../../../src") } }, build: { outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 4000 } });
