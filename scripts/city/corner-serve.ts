// Serves the corner's page here, for looking at it move and for measuring it (corner-live.md):
//   bun scripts/city/corner-serve.ts [port=5378]
// then http://127.0.0.1:5378/corner.html?hour=day&w=844&h=390&pr=2&live=1
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { crowd } from "./crowd-plugin";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const port = Number(process.argv[2] ?? 5378);
const v = await createServer({ configFile: false, plugins: [crowd], root: at("."), publicDir: at("../../public"), resolve: { alias: { "@": at("../../src") } }, server: { host: "127.0.0.1", port, strictPort: true, fs: { strict: false }, hmr: false }, cacheDir: `${tmpdir()}/vite-city-${port}`, logLevel: "warn" });
await v.listen();
console.log(`corner at http://127.0.0.1:${port}/corner.html`);
