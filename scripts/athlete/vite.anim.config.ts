// The movement bench: the same pages as vite.lab.config.ts, on their own port, and able to save what they draw
// (POST /shot?name=x, a PNG) outside the repo, in BB Players/animations/source/shots.
import { mkdirSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const shots = {
  name: "shots",
  configureServer(s: { middlewares: { use(p: string, f: (q: IncomingMessage, r: ServerResponse) => void): void } }) {
    s.middlewares.use("/shot", (q, r) => {
      const b: Buffer[] = [];
      q.on("data", (d: Buffer) => b.push(d));
      q.on("end", () => {
        const name = (new URL(q.url ?? "", "http://x").searchParams.get("name") ?? "shot").split("/").map((p) => p.replace(/[^\w-]/g, "")).filter(Boolean);
        const file = fileURLToPath(new URL(`../../../source/shots/${name.join("/")}.png`, import.meta.url));
        mkdirSync(file.replace(/[^\\/]+$/, ""), { recursive: true });
        writeFileSync(file, Buffer.concat(b));
        r.end("ok");
      });
    });
  },
};
export default defineConfig({
  plugins: [shots],
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: fileURLToPath(new URL("../../public", import.meta.url)),
  resolve: { alias: { "@": fileURLToPath(new URL("../../src", import.meta.url)) } },
  server: { watch: { ignored: (f: string) => /[\\/](node_modules|\.git|source)([\\/]|$)/.test(f) || (/[\\/]public[\\/]./.test(f) && !/public[\\/]rebuild-data([\\/]athlete.*)?$/.test(f)) }, fs: { strict: false }, host: "127.0.0.1", port: 5311, strictPort: true },
});
