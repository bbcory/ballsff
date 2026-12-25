import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({ root: at("."), publicDir: at("../../public"), cacheDir: `${tmpdir()}/bb-arcade-play`, plugins: [react(), tailwindcss()], resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: at("../athlete/no-server.ts") }, { find: /^@tanstack\/react-start(\/server)?$/, replacement: at("../athlete/no-server.ts") }, { find: /^@\//, replacement: `${at("../../src")}/` }] }, server: { host: "127.0.0.1", port: 5277, strictPort: true, hmr: false, fs: { strict: false } } });
