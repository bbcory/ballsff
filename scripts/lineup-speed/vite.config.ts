// The real My Team screen with a made-up team and a fake server (window.__srv), for timing taps.
// bunx vite --config scripts/lineup-speed/vite.config.ts --port 5198 --host 127.0.0.1
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: here("."),
  resolve: { alias: [{ find: /^@tanstack\/react-start(\/.*)?$/, replacement: here("./start.ts") }, { find: "@", replacement: here("../../src") }], dedupe: ["react", "react-dom"] },
  optimizeDeps: { entries: ["./main.tsx"], exclude: ["@tanstack/react-start", "@tanstack/start-server-core"] },
  server: { fs: { allow: [here("../..")] } },
  plugins: [
    {
      name: "fake-server", enforce: "pre",
      resolveId(id: string) {
        if (/lib\/(auth|active-league)(\.tsx)?$/.test(id) || id === "./auth" || id === "./active-league") return here("./stubs.tsx");
        if (id === "@tanstack/react-start") return here("./start.ts");
        return null;
      },
      load(id: string) { return /\.server\.tsx?(\?|$)/.test(id) ? "export {}" : null; },
      transform(code: string, id: string) {
        if (!/\.functions\.ts(\?|$)/.test(id)) return null;
        const names = [...code.matchAll(/export (?:const|async function|function) (\w+)/g)].map((m) => m[1]);
        return { code: names.map((n) => `export const ${n} = (a) => globalThis.__srv(${JSON.stringify(n)}, a);`).join("\n"), map: null };
      },
    },
    react(), tailwind(),
  ],
});
