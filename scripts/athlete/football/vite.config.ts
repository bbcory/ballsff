// Football's movement bench: bun x vite --config scripts/athlete/football/vite.config.ts (port 5321).
// OLD=<path of an older copy of the app> PORT=5322 shows the same pages with that copy's code and files.
// (It does not watch public/: start it again after a new moves file.)
// Pictures (POST /shot?name=x) are saved outside the repo, in BB Players/animations/source/football/shots.
import { mkdirSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const app = process.env.OLD ? `${process.env.OLD}/` : here("../../../");
const port = Number(process.env.PORT ?? 5321);
const shots = {
  name: "shots",
  configureServer(s: { middlewares: { use(p: string, f: (q: IncomingMessage, r: ServerResponse) => void): void } }) {
    s.middlewares.use("/shot", (q, r) => {
      const b: Buffer[] = [];
      q.on("data", (d: Buffer) => b.push(d));
      q.on("end", () => {
        const name = (new URL(q.url ?? "", "http://x").searchParams.get("name") ?? "shot").split("/").map((p) => p.replace(/[^\w-]/g, "")).filter(Boolean);
        const file = here(`../../../../source/football/shots/${name.join("/")}.png`);
        mkdirSync(file.replace(/[^\\/]+$/, ""), { recursive: true });
        writeFileSync(file, Buffer.concat(b));
        r.end("ok");
      });
    });
  },
};
export default defineConfig({
  plugins: [shots],
  root: here("."),
  cacheDir: here(`../../../../source/football/vite-${port}`),
  publicDir: `${app}public`,
  resolve: { alias: { "@": `${app}src`, "node:fs": here("./fs-page.ts") } },
  server: { watch: { ignored: ["**/node_modules/**", "**/public/**", "**/source/**", "**/.git/**"] }, fs: { strict: false }, host: "127.0.0.1", port, strictPort: true },
});
