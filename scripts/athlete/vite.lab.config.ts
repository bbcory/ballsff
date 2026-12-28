// The players' test bench: bunx vite --config scripts/athlete/vite.lab.config.ts --port 5201
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
/** Pictures the benches take of themselves: POST /shot?name=x with a PNG, saved in BB Players/source/shots. */
const shots = {
  name: "shots",
  configureServer(s: { moduleGraph: { invalidateAll(): void }; middlewares: { use(p: string, f: (q: import("node:http").IncomingMessage, r: import("node:http").ServerResponse) => void): void } }) {
    // GET /fresh: read every file again (a busy PC sometimes misses that one changed).
    s.middlewares.use("/fresh", (_q, r) => (s.moduleGraph.invalidateAll(), r.end("ok")));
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
/** `import { camFor } from "virtual:football-cam"`: the game's own camera, cut straight out of play-field.tsx, so a bench can't drift from it. */
const cam = {
  name: "football-cam",
  resolveId: (id: string) => (id === "virtual:football-cam" ? "/@football-cam.tsx" : undefined),
  load(id: string) {
    if (id !== "/@football-cam.tsx") return;
    const s = readFileSync(fileURLToPath(new URL("../../src/components/rebuild/gameday/play-field.tsx", import.meta.url)), "utf8");
    const [a, b] = [s.indexOf("const landing ="), s.indexOf("export function PlayField(")];
    if (a < 0 || b < a) throw new Error("play-field.tsx: the camera has moved");
    return `import { FIELD_W } from "@/lib/rebuild/play/design";\nconst camPref = () => "standard";\ntype PlaySim = any; type CamWant = any;\n${s.slice(a, b)}\nexport { camFor };`;
  },
};
export default defineConfig({
  plugins: [shots, cam, react(), tailwindcss()],
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  server: { fs: { strict: false }, host: "127.0.0.1", watch: { ignored: (f: string) => /node_modules|[\/]\.git|[\/](source|places)[\/]/.test(f) || /[\/]public[\/](?!rebuild-data($|[\/](look-)?arcade))/.test(f.replace(/$/, "")) } },
});
