// The real Lab screens with real saved Lab data (scripts/lab-speed/data, not committed) and a fake server (window.__srv), for timing.
// bunx vite --config scripts/lab-speed/vite.config.ts --port 5197 --host 127.0.0.1
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default defineConfig({
  root: here("."), publicDir: here("./public"),
  resolve: { alias: [{ find: /^@tanstack\/react-start(\/.*)?$/, replacement: here("./start.ts") }, { find: "@", replacement: here("../../src") }], dedupe: ["react", "react-dom"] },
  optimizeDeps: { entries: ["./main.tsx"], exclude: ["@tanstack/react-start", "@tanstack/start-server-core"] },
  server: { fs: { allow: [here("../..")] } },
  plugins: [
    {
      name: "fake-server", enforce: "pre",
      resolveId(id: string) {
        if (/lib\/(auth|active-league)(\.tsx)?$/.test(id) || id === "./auth" || id === "./active-league") return here("./stubs.tsx");
        if (id === "@tanstack/react-start") return here("./start.ts");
        if (/integrations\/supabase\/client(\.ts)?$/.test(id)) return here("./supabase.ts");
        return null;
      },
      load(id: string) { return /\.server\.tsx?(\?|$)/.test(id) ? "export {}" : null; },
      transform(code: string, id: string) {
        if (!/\.functions\.ts(\?|$)/.test(id)) return null;
        // Keep the file as written (some export query helpers too); name each server function after its export.
        const names = [...code.matchAll(/export const (\w+)\s*=/g)].map((m) => m[1]);
        return { code: `${code}\nfor (const [k, v] of Object.entries({ ${names.join(", ")} })) if (v && v.__stub) v.__name = k;`, map: null };
      },
    },
    react(), tailwind(),
  ],
});
