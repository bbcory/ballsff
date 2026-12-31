// Basketball's start in portions, Mac WebKit: from the tap to the first moment it can be played, without and with ?portions=1,
// franchise and one career game, six each in turns after one uncounted round. Pages: scripts/career (claude/early-halves).
//   PW=<playwright> bun bbstart.ts <built pages> <public> <out>
import { existsSync, mkdirSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [build, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(req) { const rel = decodeURIComponent(new URL(req.url).pathname); const f = [build + rel, pub + rel].find((x) => !rel.includes("..") && existsSync(x) && statSync(x).isFile()); return f ? new Response(Bun.file(f)) : new Response("no", { status: 404 }); } });
const site = `http://127.0.0.1:${srv.port}`;
async function run(what: "franchise" | "career", on: boolean, n: number) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 120)));
  const btn = (re: RegExp) => p.locator("button").filter({ hasText: re }).first();
  const taps: string[] = [];
  try {
    await p.goto(`${site}/seed.html?what=${what}&sport=nba`, { timeout: 200000 });
    await p.waitForFunction(() => document.title === "seeded" || /^(no game|next is)/.test(document.title), null, { timeout: 180000 });
    if ((await p.title()) !== "seeded") throw new Error("seed: " + (await p.title()));
    await p.goto(`${site}/real.html?sport=nba&screen=${what === "franchise" ? "franchise" : "home"}${on ? "&portions=1" : ""}`, { timeout: 200000 });
    await p.evaluate(() => { const w = window as any; w.__g = []; let was = 0; const f = (t: number) => { if (was && w.__on && t - was > 30) w.__g.push(t - was); was = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
    const first = what === "franchise" ? btn(/Play the game/) : p.locator("button.hm-go").first();
    await first.waitFor({ timeout: 120000 });
    await p.waitForTimeout(6000);
    const names = [/^No, I.ll tap/, /^Skip/, /^Put the phone away/, /Play the game/, /^(Tip ?off|Kick off|Go on)/, /Take the floor/];
    const t = (await p.evaluate(() => (((window as any).__on = 1), performance.now()))) as number;
    await first.click({ force: true });
    let ready = 0, last = Date.now(), began = Date.now();
    while (!ready && Date.now() - began < 180000) {
      await p.waitForTimeout(100);
      ready = (await p.evaluate(() => (!document.querySelector(".gs-root") && document.querySelector("canvas") && !document.body.innerText.includes("Loading the court") && /SHOOT|BLOCK/.test(document.body.innerText) ? performance.now() : 0))) as number;
      if (ready) break;
      let did = false;
      for (const re of names) {
        const el = btn(re);
        if (await el.isVisible()) { did = await el.click({ timeout: 800 }).then(() => true, () => false); if (did) { taps.push(re.source.slice(0, 14)); break; } }
      }
      if (did) last = Date.now();
      else if (Date.now() - last > 2500) { await p.mouse.click(200, 330); taps.push("screen"); last = Date.now(); }
    }
    if (!ready) throw new Error("never ready");
    if (n <= 1) await p.screenshot({ path: `${out}/${what}-${on ? "with" : "without"}-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    await p.waitForTimeout(3000);
    const g = (await p.evaluate(() => (window as any).__g)) as number[];
    const r = { ms: Math.round(ready - t), longest: Math.round(Math.max(0, ...g)), sum: Math.round(g.reduce((a, x) => a + x, 0)) };
    console.log(`SUMMARY bb ${what} ${on ? "with" : "without"} ${n}${n ? "" : " (uncounted)"}: tap to play ${r.ms} ms, longest standstill ${r.longest} ms, all standstills ${r.sum} ms in ${g.length}; taps ${taps.join(",")}${errs.length ? " ERR " + errs[0] : ""}`);
    return r;
  } catch (e: any) {
    await p.screenshot({ path: `${out}/${what}-${on ? "with" : "without"}-${n}-stuck.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    console.log(`SUMMARY bb ${what} ${on ? "with" : "without"} ${n} FAILED: ${String(e.message).slice(0, 200)}; taps ${taps.join(",")}${errs.length ? " ERR " + errs[0] : ""}`);
    return null;
  } finally { await b.close().catch(() => undefined); }
}
const rounds = Number(process.env["ROUNDS"] || 6);
for (const what of ["franchise", "career"] as const) {
  const got: Record<string, { ms: number; longest: number; sum: number }[]> = { without: [], with: [] };
  for (let n = 0; n <= rounds; n++) for (const on of n % 2 ? [true, false] : [false, true]) {
    const r = (await run(what, on, n)) ?? (await run(what, on, n));
    if (n && r) got[on ? "with" : "without"]!.push(r);
  }
  const med = (v: number[]) => { const o = [...v].sort((a, b) => a - b); return o.length ? Math.round((o[(o.length - 1) >> 1]! + o[o.length >> 1]!) / 2) : 0; };
  const m = (k: string, f: "ms" | "longest" | "sum") => med(got[k]!.map((x) => x[f]));
  console.log(`SUMMARY bb ${what} MEDIANS (${got["without"]!.length}/${got["with"]!.length}): tap to play without ${m("without", "ms")} with ${m("with", "ms")} (later by ${m("with", "ms") - m("without", "ms")}, limit 300); longest standstill without ${m("without", "longest")} with ${m("with", "longest")}; all standstills without ${m("without", "sum")} with ${m("with", "sum")}`);
}
srv.stop(true); process.exit(0);
