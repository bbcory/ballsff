// The Cards test bench: bunx vite --config scripts/cards-bench/vite.config.ts --port 5210
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { savePictures } from "./save";
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
  plugins: [react(), tailwindcss(), savePictures()],
  resolve: {
    alias: [
      { find: /^@tanstack\/react-start(\/server)?$/, replacement: fileURLToPath(new URL("./start-stub.ts", import.meta.url)) },
      { find: /^@\/lib\/auth$/, replacement: fileURLToPath(new URL("./auth-stub.ts", import.meta.url)) },
      { find: /^@(?=\/)/, replacement: fileURLToPath(new URL("../../src", import.meta.url)) },
    ],
  },
  build: { target: "esnext" },
  server: { fs: { strict: false }, host: "127.0.0.1" },
});
