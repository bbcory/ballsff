// Serves the corner's page here, for looking at it move and for measuring it (corner-live.md):
//   bun scripts/city/corner-serve.ts [port=5378]
// then http://127.0.0.1:5378/corner.html?hour=day&w=844&h=390&pr=2&live=1
// For a phone on the same Wi-Fi (only when Cory has said yes: it opens this PC's port to the home network for as long as it runs):
//   HOST=0.0.0.0 bun scripts/city/corner-serve.ts   then on the phone http://<this PC's address>:5378/corner.html?hour=day&fit=1&meter=1&live=1
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { crowd } from "./crowd-plugin";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const port = Number(process.argv[2] ?? 5378);
/** corner.html?save=name sends its picture here: it is written to SHOTS (a folder outside the repo), as name.png. */
const shots = { name: "shots", configureServer(sv: { middlewares: { use: (path: string, f: (req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse) => void) => void } }) {
  sv.middlewares.use("/shot", (req, res) => {
    const name = (new URL(req.url ?? "", "http://x").searchParams.get("name") ?? "shot").replace(/[^a-z0-9-]/gi, "");
    const parts: Buffer[] = [];
    req.on("data", (d: Buffer) => parts.push(d));
    req.on("end", () => {
      const dir = process.env.SHOTS ?? `${tmpdir()}/city-shots`;
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}/${name}.png`, Buffer.concat(parts));
      res.end("ok");
    });
  });
} };
const v = await createServer({ configFile: false, plugins: [crowd, shots], root: at("."), publicDir: at("../../public"), resolve: { alias: { "@": at("../../src") } }, server: { host: process.env.HOST ?? "127.0.0.1", port, strictPort: true, fs: { strict: false }, hmr: false }, cacheDir: `${tmpdir()}/vite-city-${port}`, logLevel: "warn" });
await v.listen();
console.log(`corner at http://127.0.0.1:${port}/corner.html`);
