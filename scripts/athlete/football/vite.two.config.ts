// Football chat 2: bun x vite --config scripts/athlete/football/vite.two.config.ts (port 5340).
// OLD=<path of an older copy of the app> PORT=5322 shows the same pages with that copy's code and files.
// (It does not watch public/: start it again after a new moves file.)
// Pictures (POST /shot?name=x) are saved outside the repo, in BB Players/animations/source/football2/shots.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const app = process.env.OLD ? `${process.env.OLD}/` : here("../../../");
const port = Number(process.env.PORT ?? 5340);
const shots = {
  name: "shots",
  configureServer(s: { middlewares: { use(p: string, f: (q: IncomingMessage, r: ServerResponse) => void): void } }) {
    // (Moves just written: vite only knows the files that were there when it started.)
    s.middlewares.use("/rebuild-data/athlete", (q, r, next?: () => void) => {
      const f = `${app}public/rebuild-data/athlete/${(q.url ?? "").split("?")[0]!.replace(/[^\w.-]/g, "")}`;
      if (/\.bin$/.test(f) && existsSync(f)) r.end(readFileSync(f));
      else next?.();
    });
    s.middlewares.use("/shot", (q, r) => {
      const b: Buffer[] = [];
      q.on("data", (d: Buffer) => b.push(d));
      q.on("end", () => {
        const name = (new URL(q.url ?? "", "http://x").searchParams.get("name") ?? "shot").split("/").map((p) => p.replace(/[^\w-]/g, "")).filter(Boolean);
        const file = here(`../../../../source/football2/shots/${name.join("/")}.png`);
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
  cacheDir: here(`../../../../source/football2/vite-${port}`),
  publicDir: `${app}public`,
  resolve: { alias: { "@": `${app}src` } },
  server: { watch: { ignored: ["**/node_modules/**", "**/public/**", "**/source/**", "**/.git/**"] }, fs: { strict: false }, host: "127.0.0.1", port, strictPort: true },
});
