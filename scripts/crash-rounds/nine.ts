// The franchise assistant's button and a touchdown dance, on one build.   PW=<playwright> bun nine.ts <built hub> <built play> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
import { reader } from "./now";
const { webkit } = await import(process.env["PW"]!);
const [hub, play, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const serve = (dirs: string[]) => Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p), { headers: { "cache-control": "no-store" } }); return new Response("no", { status: 404 }); } });
const open = async (dist: string, page: string, w: number, h: number) => {
  const srv = serve([dist, pub!]), b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); } catch {} });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${srv.port}/${page}`, { timeout: 200000 });
  return { p, errs, close: async () => { await b.close().catch(() => undefined); srv.stop(true); } };
};
const words = (p: any) => p.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
{ // The assistant.
  const s = await open(hub!, "nine-hub.html", 390, 844);
  try {
    const go = s.p.locator("button:visible").filter({ hasText: /Let my assistant do this/i }).first();
    await go.waitFor({ timeout: 180000 });
    await go.scrollIntoViewIfNeeded(); await s.p.screenshot({ path: `${out}/assist-before.png`, scale: "css" });
    await go.click();
    await s.p.waitForTimeout(2500);
    const head = s.p.getByText(/What your assistant did|Your assistant signed nobody/i).first();
    await head.scrollIntoViewIfNeeded(); await s.p.screenshot({ path: `${out}/assist-after.png`, scale: "css" });
    const rows = await s.p.evaluate(() => (window as any).__save.off?.aide?.length ?? -1);
    const t = await words(s.p), at = t.search(/What your assistant did|Your assistant signed nobody/i);
    console.log(`SUMMARY assistant: ${rows} moves | ${t.slice(at, at + 500)}`);
    console.log(`SUMMARY assistant done${s.errs.length ? " ERR " + s.errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) { console.log(`SUMMARY assistant FAILED: ${String(e.message).slice(0, 300)}${s.errs.length ? " ERR " + s.errs[0] : ""}`); await s.p.screenshot({ path: `${out}/assist-failed.png`, scale: "css" }).catch(() => undefined); }
  await s.close();
}
{ // A touchdown, and the pictures after it.
  const s = await open(play!, "arcade-play.html?arcade=1&go=franchise", 874, 402);
  try {
    await s.p.waitForFunction(() => !!(window as any).__go, null, { timeout: 200000 });
    await s.p.waitForTimeout(6000);
    await s.p.evaluate(() => { const w = window as any, b = w.__btn; w.__btn = (t: string) => (w.__stop ? undefined : b(t)); void w.__go(() => false, 80); });
    const began = Date.now();
    let td = false;
    while (!td && Date.now() - began < 900000) {
      await s.p.waitForTimeout(150);
      td = await s.p.evaluate(() => { const w = window as any; if (w.__sim?.result?.td) { w.__stop = true; return true; } return false; });
    }
    if (!td) throw new Error("no touchdown in 15 minutes of downs");
    for (const [i, ms] of [1500, 1200, 1200, 1500].entries()) { await s.p.waitForTimeout(ms); await s.p.screenshot({ path: `${out}/td-${i + 1}.png`, scale: "css", timeout: 60000 }).catch(() => undefined); }
    const m = await reader(null)();
    console.log(`SUMMARY touchdown: seen after ${Math.round((Date.now() - began) / 1000)} s of downs; web ${m.web} MB, graphics ${m.gpu} MB; ${await s.p.evaluate(() => (window as any).__sim?.result?.note ?? "")}`);
    console.log(`SUMMARY touchdown done${s.errs.length ? " ERR " + s.errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) { console.log(`SUMMARY touchdown FAILED: ${String(e.message).slice(0, 300)}${s.errs.length ? " ERR " + s.errs[0] : ""}`); await s.p.screenshot({ path: `${out}/td-failed.png`, scale: "css" }).catch(() => undefined); }
  await s.close();
}
process.exit(0);
