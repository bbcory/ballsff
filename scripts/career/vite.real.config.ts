// real.html and seed.html as a finished build, for timing a start: bun x vite build -c scripts/career/vite.real.config.ts --outDir <folder>
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const stub = at("./no-server-admin.ts");
export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: at("."),
  publicDir: at("../../public"),
  resolve: {
    alias: [
      { find: /^@\/lib\/auth$/, replacement: stub },
      { find: /^@tanstack\/react-start(\/server)?$/, replacement: stub },
      { find: "@", replacement: at("../../src") },
    ],
  },
  build: { copyPublicDir: false, emptyOutDir: true, rollupOptions: { input: [at("./real.html"), at("./seed.html")] } },
});
