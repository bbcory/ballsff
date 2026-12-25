// The players' test bench: bunx vite --config scripts/athlete/vite.lab.config.ts --port 5201
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
/** Pictures the benches take of themselves: POST /shot?name=x with a PNG, saved in BB Players/source/shots. */
const shots = {
  name: "shots",
  configureServer(s: { middlewares: { use(p: string, f: (q: import("node:http").IncomingMessage, r: import("node:http").ServerResponse) => void): void } }) {
    s.middlewares.use("/shot", (q, r) => {
      const b: Buffer[] = [];
      q.on("data", (d) => b.push(d));
      q.on("end", () => {
        const dir = fileURLToPath(new URL("../../../source/shots/", import.meta.url));
        mkdirSync(dir, { recursive: true });
        writeFileSync(dir + (new URL(q.url ?? "", "http://x").searchParams.get("name") ?? "shot").replace(/[^\w-]/g, "") + (q.url?.includes("ext=webp") ? ".webp" : ".png"), Buffer.concat(b));
        r.end("ok");
      });
    });
  },
};
export default defineConfig({
  plugins: [shots, react(), tailwindcss()],
  root: fileURLToPath(new URL(".", import.meta.url)),
  // (Its own cache, so two copies of the app sharing one node_modules never rebuild each other's.)
  cacheDir: fileURLToPath(new URL("../../.tanstack/vite-lab", import.meta.url)),
  publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  server: { fs: { strict: false }, host: "127.0.0.1", watch: { ignored: ["**/node_modules/**", "**/public/**", "**/source/**", "**/.git/**"] } },
});
