// The Park test page (play.html) as a finished build, for timing a first open the way a phone gets it: packed, split
// and shrunk the way the app's own build does it (vite's defaults; the app's config adds none of its own for that).
// Never shipped. The public folder is not copied: scripts/park/first-open.ts serves it from where it is.
//   bash heavy.sh bun --bun node_modules/vite/bin/vite.js build --config scripts/park/vite.build.config.ts --outDir <folder>
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: at("."),
  publicDir: at("../../public"),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: /^@\/lib\/auth$/, replacement: at("../athlete/no-server.ts") },
      { find: /^@tanstack\/react-start(\/.*)?$/, replacement: at("../athlete/no-server.ts") },
      { find: /^@\//, replacement: `${at("../../src")}/` },
    ],
  },
  build: { copyPublicDir: false, emptyOutDir: true, rollupOptions: { input: at("./play.html") } },
});
