// The Park courts' bench: today's game drawn on a Park place (court.html?place=cage), or on the arena (no place), from
// the same page so the two are measured the same way. Saves what it draws (POST /shot?name=x, a PNG) outside the repo,
// in BB Players/source/park-shots. Never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.park.config.ts
import { mkdirSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const shots = {
  name: "shots",
  configureServer(s: {
    middlewares: { use(p: string, f: (q: IncomingMessage, r: ServerResponse) => void): void };
  }) {
    s.middlewares.use("/shot", (q, r) => {
      const b: Buffer[] = [];
      q.on("data", (d: Buffer) => b.push(d));
      q.on("end", () => {
        const name = (new URL(q.url ?? "", "http://x").searchParams.get("name") ?? "shot").replace(
          /[^\w-]/g,
          "",
        );
        const dir = here("../../../../source/park-shots/");
        mkdirSync(dir, { recursive: true });
        writeFileSync(`${dir}${name}.png`, Buffer.concat(b));
        r.end("ok");
      });
    });
  },
};
/** court3d.ts asks for the arena's set by a path of its own; here it gets the stand-in, which can be either. */
const standIn = {
  name: "park-stand-in",
  enforce: "pre" as const,
  resolveId(source: string, importer?: string) {
    if (source === "./arcade-scene" && importer && /court3d\.ts/.test(importer))
      return here("./stand-in.ts");
    return null;
  },
};
export default defineConfig({
  plugins: [standIn, shots],
  root: here("."),
  publicDir: here("../../public"),
  cacheDir: `${tmpdir()}/bb-park-courts`,
  resolve: { alias: { "@": here("../../src") } },
  build: { target: "esnext" },
  esbuild: { target: "esnext" },
  optimizeDeps: { esbuildOptions: { target: "esnext" } },
  server: {
    watch: {
      ignored: (f: string) =>
        /[\\/](node_modules|\.git|source)([\\/]|$)/.test(f) || /[\\/]public[\\/]./.test(f),
    },
    fs: { strict: false },
    host: "127.0.0.1",
    port: 5333,
    strictPort: true,
    hmr: false,
  },
});
