// Draft night in both sports through the hug, and once closed in the middle of it and opened again.
//   PW=<playwright> bun night.ts <built career> <public> <out>
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [dist, pub, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [dist, pub]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const b = await webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
const p = await c.newPage();
let errs: string[] = [];
p.on("crash", () => errs.push("PAGE DIED"));
p.on("pageerror", (e: any) => errs.push("pageerror " + e.message.slice(0, 160)));
p.on("console", (m: any) => { if (m.type() === "error" || /context lost|too many active/i.test(m.text())) errs.push("console " + m.text().slice(0, 160)); });
const state = () => p.evaluate(() => ({ hug: !!document.querySelector("[data-hug]"), end: [...document.querySelectorAll(".cr-draft-foot button")].map((x) => x.textContent).join("") })).catch(() => null);
const watch = async (name: string, leaveAfter = 0) => {
  const began = Date.now();
  let first = 0, last = 0, shots = 0, ended = "";
  while (Date.now() - began < 90000) {
    const s = await state(), t = Date.now() - began;
    if (s?.hug) { if (!first) first = t; last = t; }
    if (leaveAfter && first && t - first > leaveAfter) return console.log(`SUMMARY ${name}: left after ${((t - first) / 1000).toFixed(1)} s of the hug`);
    if (s?.hug && shots < 14) await p.screenshot({ path: `${out}/${name}-hug-${String(shots++).padStart(2, "0")}.png`, scale: "device", timeout: 60000 }).catch(() => undefined);
    if (s?.end) { ended = s.end; if (!s.hug) break; }
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}/${name}-end.png`, scale: "device", timeout: 60000 }).catch(() => undefined);
  console.log(`SUMMARY ${name}: hug ${first ? `from ${(first / 1000).toFixed(1)} to ${(last / 1000).toFixed(1)} s, ${shots} pictures` : "NEVER SHOWN"}; end button "${ended}"; ${errs.length ? errs.slice(0, 4).join(" | ") : "no errors"}`);
  errs = [];
};
for (const sport of ["nfl", "nba"]) {
  const url = `http://127.0.0.1:${srv.port}/career.html?arcade=1&go=draft&sport=${sport}`;
  await p.goto(url, { timeout: 200000 });
  await watch(`${sport}-whole`);
  await p.goto(url, { timeout: 200000 });
  await watch(`${sport}-leave`, 2000);
  await p.goto(url.replace("go=draft", "go=home"), { timeout: 200000 });
  await p.waitForTimeout(6000);
  await p.screenshot({ path: `${out}/${sport}-home-after-leaving.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  await p.goto(url, { timeout: 200000 });
  await watch(`${sport}-again`);
}
console.log("SUMMARY draft END");
await b.close().catch(() => undefined); srv.stop(true); process.exit(0);
