// City start at the Old Gym on Safari's engine, three times each in turns: how each ends and the memory held. (Park courts, for Checking's Mac round)
//   PW=<playwright module> bun gym-mac.ts <built A> <publicA> <built B> <publicB> <out>     built: bun scripts/city/town-build.ts <dir> in that checkout
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const [aDir, aPub, bDir, bPub, out] = process.argv.slice(2) as string[];
mkdirSync(out!, { recursive: true });
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".bin": "application/octet-stream", ".svg": "image/svg+xml" };
const serve = (dir: string, pub: string, port: number) =>
  Bun.serve({
    port, hostname: "127.0.0.1",
    fetch(req) {
      const path = decodeURIComponent(new URL(req.url).pathname);
      const file = [join(dir, path), join(pub, path)].find((f) => !path.includes("..") && existsSync(f) && statSync(f).isFile());
      return file ? new Response(Bun.file(file), { headers: { "content-type": TYPES[extname(file)] ?? "application/octet-stream" } }) : new Response("not there", { status: 404 });
    },
  });
const servers = [serve(aDir!, aPub!, 5461), serve(bDir!, bPub!, 5462)];
const { webkit, devices } = await import(process.env["PW"]!);
/** Megabytes held by the engine's processes now (pages and graphics). */
const held = () => {
  try {
    return execSync("ps -axo rss=,command=").toString().split("\n").filter((l) => /WebContent|WebKit\.GPU|WebKit\.WebContent|com\.apple\.WebKit/.test(l)).reduce((s, l) => s + Number(l.trim().split(/\s+/)[0]), 0) / 1024;
  } catch {
    return 0;
  }
};
for (let n = 1; n <= Number(process.env["REPS"] || 3); n++)
  for (const [who, port] of [["A", 5461], ["B", 5462]] as const) {
    const browser = await webkit.launch();
    const ctx = await browser.newContext({ ...(devices["iPhone 14"] ?? {}), viewport: { width: 390, height: 844 } });
    await ctx.route("**/*", (r: any) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    await ctx.addInitScript(() => localStorage.setItem("bb-city-looks", "2"));
    const page = await ctx.newPage();
    const said: string[] = [], last: string[] = [];
    let ended = "", peak = 0, mark = "", done = 0;
    const t0 = Date.now(), sec = () => Math.round((Date.now() - t0) / 1000);
    page.on("crash", () => (ended = `PAGE CRASHED at ${sec()} s`));
    page.on("pageerror", (e: unknown) => said.push("threw " + String(e).slice(0, 200)));
    page.on("console", (m: any) => said.push(m.type() + " " + m.text().slice(0, 160)));
    page.on("requestfinished", (r: any) => last.push(r.url().split("/").pop()));
    const watch = setInterval(() => (peak = Math.max(peak, held())), 500);
    try {
      await page.goto(`http://127.0.0.1:${port}/town.html?hour=day&place=gym`, { timeout: 180000 });
      while (!ended && sec() < 900) {
        await new Promise((r) => setTimeout(r, 1000));
        const got = await page.evaluate(() => [document.title, ((s: any) => (s ? s[0] + " " + s[1] : ""))((window as any).TOWN?.town?.steps?.at(-1))]);
        mark = got[1] || mark;
        if (got[0] === "done" && !done) done = sec();
        if (done && sec() - done > 60) break;
      }
      if (!ended) await page.screenshot({ path: join(out!, `gym-${who}${n}.png`) });
    } catch (e) {
      ended ||= "script lost the page: " + String(e).slice(0, 160);
    }
    clearInterval(watch);
    console.log(`SUMMARY ${who}${n}: ${ended || (done ? "STOOD" : "NEVER STARTED")}; cover gone ${done || "-"} s; memory peak ${Math.round(peak)} MB; last mark ${mark}`);
    if (ended || !done) console.log(`SUMMARY ${who}${n} last said: ${said.slice(-6).join(" | ")}; last loaded: ${last.slice(-6).join(" ")}`);
    await browser.close().catch(() => undefined);
  }
for (const s of servers) s.stop(true);
process.exit(0);
