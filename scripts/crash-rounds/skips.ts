// Football story scenes, Skip one after another (WebKit): memory and 3D contexts after each.   PW=<playwright> bun skips.ts <build> <public> <out> [sport] [skips]
import { mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out, sport = "nfl", n = "40"] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) { const f = Bun.file(d + p); if (await f.exists()) return new Response(f); } return new Response("", { status: 404 }); } });
const b = await webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => {
  try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
  // Every 3D context ever made: the canvas it drew on and where it first stood.
  const all: any[] = ((window as any).CTX = []);
  const name = (e: any) => { const path: string[] = []; for (let x = e; x && x !== document.body && path.length < 3; x = x.parentElement) path.push(x.tagName.toLowerCase() + "." + String(x.className || "").split(" ")[0]); return path.join("<"); };
  const real = HTMLCanvasElement.prototype.getContext;
  (HTMLCanvasElement.prototype as any).getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) {
    const g = (real as any).call(this, type, ...rest);
    if (g && /webgl/.test(type) && !all.some((x) => x.g === g)) { const x = { g, cv: this, born: "", size: "" }; all.push(x); setTimeout(() => { x.born = name(this); x.size = this.width + "x" + this.height; }, 400); }
    return g;
  };
});
const p = await c.newPage();
let dead = false;
p.on("crash", () => { dead = true; console.log("CRASH"); });
p.on("pageerror", (e: any) => console.log("PAGEERROR " + e.message.slice(0, 200)));
await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}&stack=1`, { timeout: 200000 });
await p.waitForFunction(() => (window as any).STACK, null, { timeout: 200000 });
await p.waitForTimeout(8000);
const mem = () => { try { return execSync("ps -axo rss=,command=").toString().split("\n").map((l) => l.trim()).filter((l) => /com\.apple\.WebKit\.(WebContent|GPU)|WebKit(Web|GPU)Process/.test(l)).map((l) => ({ k: /GPU/.test(l) ? "gpu" : "web", mb: Math.round(Number(l.split(" ")[0]) / 1024) })); } catch { return []; } };
const big = (k: string) => Math.max(0, ...mem().filter((x) => x.k === k).map((x) => x.mb));
const ctx = () => p.evaluate(() => { const a = (window as any).CTX as any[]; const live = a.filter((x) => !x.g.isContextLost()); return { made: a.length, live: live.length, gone: live.filter((x) => !x.cv.isConnected).length, who: live.map((x) => `${x.born || "?"} ${x.size}${x.cv.isConnected ? "" : " OFF-PAGE"}`) }; });
const rows: string[] = []; let done = 0, worst = 0, last: any = { who: [] };
const line = async (label: string) => { last = await ctx(); const s = `${label}: web ${big("web")} gpu ${big("gpu")} ctx ${last.live}/${last.made}${last.gone ? ` offpage ${last.gone}` : ""}`; console.log(s); return s; };
rows.push(await line("start"));
for (let i = 1; i <= Number(n) && !dead; i++) {
  try {
    const skip = p.locator('.ct-skip:visible, button[aria-label="Skip the story for now"]:visible').first();
    if (!(await skip.isVisible().catch(() => false))) {
      await p.locator(".cr-ping:visible").or(p.getByRole("button", { name: /is waiting|are waiting|wants|waiting for/i })).first().dispatchEvent("click", undefined, { timeout: 30000 });
      await p.waitForTimeout(900);
    }
    const t0 = Date.now();
    await skip.dispatchEvent("click", undefined, { timeout: 30000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => 1);
    worst = Math.max(worst, Date.now() - t0 - 1200);
    done = i;
    const s = await line(`skip ${i}`);
    if (i % 10 === 0 || i === 1 || i === 5) rows.push(s);
  } catch (e: any) { console.log(`STOPPED at ${i}: ${String(e.message).slice(0, 200)}`); await p.screenshot({ path: `${out}/stopped.png`, scale: "css", timeout: 30000 }).catch(() => undefined); break; }
}
const count: Record<string, number> = {};
for (const w of last.who) count[w] = (count[w] ?? 0) + 1;
console.log("LIVE CONTEXTS at the end: " + Object.entries(count).map(([k, v]) => `${v}x ${k}`).join(" ; "));
console.log(`SUMMARY ${done} skips${dead ? " CRASHED" : ""}, worst ${worst} ms | ${rows.join(" | ")}`);
await b.close().catch(() => undefined); srv.stop(true);
