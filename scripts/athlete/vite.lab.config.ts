// The players' test bench: bunx vite --config scripts/athlete/vite.lab.config.ts --port 5201
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  server: { fs: { strict: false }, host: "127.0.0.1" },
});
