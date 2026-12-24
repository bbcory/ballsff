// bun scripts/athlete/phone/serve.ts [host] [port] : hands out the built test pages, read only, and writes down what the phone reports.
import { appendFileSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
const root = normalize(fileURLToPath(new URL("../../../../source/phone", import.meta.url)));
const notes = join(root, "..", "phone-report.jsonl");
const TYPE: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".bin": "application/octet-stream", ".json": "application/json", ".woff2": "font/woff2" };
let left = 5000;
const s = Bun.serve({
  hostname: process.argv[2] ?? "127.0.0.1",
  port: Number(process.argv[3] ?? 8642),
  maxRequestBodySize: 4096,
  async fetch(q) {
    const path = decodeURIComponent(new URL(q.url).pathname);
    if (q.method === "POST" && path === "/report") {
      if (left-- > 0) {
        try {
          appendFileSync(notes, `${JSON.stringify({ at: new Date().toISOString(), ...(JSON.parse(await q.text()) as object) })}\n`);
        } catch {
          return new Response("no", { status: 400 });
        }
      }
      return new Response("ok");
    }
    if (q.method !== "GET") return new Response("no", { status: 405 });
    const f = normalize(join(root, path === "/" ? "index.html" : path));
    const type = TYPE[extname(f)];
    if (!f.startsWith(root + sep) || !type || !existsSync(f) || !statSync(f).isFile()) return new Response("not here", { status: 404 });
    return new Response(Bun.file(f), { headers: { "content-type": type, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  },
});
console.log("ready", s.hostname, s.port);
