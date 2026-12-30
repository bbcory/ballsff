// The whole app's first opening, two builds taking turns, a fresh browser each time.   PW=<playwright> [TIMES=3] bun app-open.ts <app A> <app B> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [a, b, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const kids = [a, b].map((dir, i) => Bun.spawn(["node", ".output/server/index.mjs"], { cwd: dir, stdout: "inherit", stderr: "inherit", env: { ...process.env, PORT: String(4601 + i), HOST: "127.0.0.1", NITRO_PORT: String(4601 + i), NITRO_HOST: "127.0.0.1", VITE_SUPABASE_URL: "http://127.0.0.1:9", SUPABASE_URL: "http://127.0.0.1:9" } }));
for (const i of [0, 1]) for (let n = 0; n < 90; n++) { if (await fetch(`http://127.0.0.1:${4601 + i}/`).then((r) => r.ok, () => false)) break; await Bun.sleep(1000); if (n === 89) console.log(`SUMMARY app ${"AB"[i]}: the server never answered`); }
const got: Record<string, number[][]> = { A: [], B: [] };
for (let n = 1; n <= Number(process.env["TIMES"] || 3); n++)
  for (const i of [0, 1]) {
    const br = await webkit.launch({ headless: true });
    const c = await br.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    const p = await c.newPage();
    let bytes = 0, files = 0;
    const errs: string[] = [];
    p.on("response", async (r: any) => { const x = await r.body().catch(() => null); if (x) { bytes += x.length; files++; } });
    p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 120)));
    const t = Date.now();
    await p.goto(`http://127.0.0.1:${4601 + i}/`, { timeout: 200000, waitUntil: "commit" });
    await p.locator("button:visible, a:visible").first().waitFor({ timeout: 120000 }).catch(() => undefined);
    const usable = Date.now() - t;
    await p.waitForLoadState("networkidle", { timeout: 120000 }).catch(() => undefined);
    const quiet = Date.now() - t;
    await p.screenshot({ path: `${out}/app-${"AB"[i]}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    got["AB"[i]!]!.push([usable, quiet, bytes / 1048576]);
    console.log(`SUMMARY app ${"AB"[i]} ${n}: first button after ${usable} ms, all quiet after ${quiet} ms, ${(bytes / 1048576).toFixed(2)} MB in ${files} files${errs.length ? " ERR " + errs[0] : ""}`);
    await br.close().catch(() => undefined);
  }
for (const k of ["A", "B"]) { const m = [0, 1, 2].map((j) => got[k]!.map((x) => x[j]!).sort((x, y) => x - y)[got[k]!.length >> 1]!); console.log(`SUMMARY app ${k} median: first button ${m[0]} ms, quiet ${m[1]} ms, ${m[2]!.toFixed(2)} MB`); }
for (const k of kids) k.kill();
process.exit(0);
