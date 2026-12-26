// The Park's bench: the career lab (screens and players), saving pictures where the movement bench does, and closing with its job.
import { tmpdir } from "node:os";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mergeConfig } from "vite";
import career from "../vite.career.config";
const shots = { name: "park-shots", enforce: "pre" as const, configureServer(s: any) { s.middlewares.use("/pic", (q: any, r: any) => { const f = `../../source/shots/park-menu/${q.url.replace(/[^\w.-]/g, "")}`; if (existsSync(f)) (r.setHeader("content-type", "image/png"), r.end(readFileSync(f))); else ((r.statusCode = 404), r.end()); }); s.middlewares.use("/shot", (q: any, r: any) => { const b: Buffer[] = []; q.on("data", (d: Buffer) => b.push(d)); q.on("end", () => { const n = new URL(q.url, "http://x").searchParams.get("name")!.split("/").map((p: string) => p.replace(/[^\w-]/g, "")).filter(Boolean).join("/"), f = `../../source/shots/${n}.png`; const d = f.replace(/[^/]+$/, ""); if (!existsSync(d)) mkdirSync(d, { recursive: true }); writeFileSync(f, Buffer.concat(b)); r.end("ok"); }); }); } };
export default mergeConfig(career, { plugins: [shots], cacheDir: `${tmpdir()}/bb-park-menu-lab`, optimizeDeps: { entries: ["park/*.html"] } });
