// Football's movement bench: bun x vite --config scripts/athlete/football/vite.config.ts (port 5321).
// OLD=<path of an older copy of the app> PORT=5322 shows the same pages with that copy's code and files.
// (It does not watch public/: start it again after a new moves file.)
// Pictures (POST /shot?name=x) are saved outside the repo, in BB Players/animations/source/football/shots.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
// (The game's own camera, cut out of the play screen: the screen itself brings the server's code along, which a bench can't load.)
const cam = {
  name: "play-cam",
  resolveId: (id: string) => (id.endsWith("play-cam.virtual.ts") ? "/play-cam.virtual.ts" : null),
  load(id: string) {
    if (!id.includes("play-cam.virtual.ts")) return null;
    const s = readFileSync(`${app}src/components/rebuild/gameday/play-field.tsx`, "utf8").replace(/\r\n/g, "\n"), a = s.indexOf("const landing ="), b = s.indexOf("\n}\n", s.indexOf("function camFor(")) + 3;
    return `import { FIELD_W } from "@/lib/rebuild/play/design"; const camPref = (): string => "game"; type PlaySim = any; type CamWant = any;\n${s.slice(a, b)}\nexport { camFor };`;
  },
};
export default defineConfig({
  plugins: [shots, cam],
  root: here("."),
  cacheDir: here(`../../../../source/football/vite-${port}`),
  publicDir: `${app}public`,
  resolve: { alias: { "@": `${app}src`, "node:fs": here("./fs-page.ts") } },
  server: { watch: { ignored: ["**/node_modules/**", "**/public/**", "**/source/**", "**/.git/**"] }, fs: { strict: false }, host: "127.0.0.1", port, strictPort: true },
});
