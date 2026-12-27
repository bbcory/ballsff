// Park with friends by itself (friends.html), no app and no backend. Never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.friends.config.ts     then open http://127.0.0.1:5293/friends.html?phones=2
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({ root: at("."), publicDir: at("../../public"), cacheDir: `${tmpdir()}/bb-park-online-vite`, plugins: [react(), tailwindcss()], optimizeDeps: { entries: [at("./friends.html"), at("./ends.html")] }, resolve: { alias: [{ find: /^@\/lib\/park\/net\/supabase-wire$/, replacement: at("./hop-wire.ts") }, { find: /^@\/lib\/auth$/, replacement: at("../athlete/no-server.ts") }, { find: /^@tanstack\/react-start(\/.*)?$/, replacement: at("../athlete/no-server.ts") }, { find: /^@\//, replacement: `${at("../../src")}/` }] }, server: { host: "127.0.0.1", port: 5293, strictPort: true, hmr: false, fs: { strict: false } } });
