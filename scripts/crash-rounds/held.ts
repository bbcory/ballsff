// The tour from the football franchise game on, in one page. After each screen: a forced clean-up, then the memory that
// stays and what the page still holds.   PW=<playwright> [ENGINE=chrome] bun held.ts <built root> <public> <out> [seconds a game]
import { mkdirSync, existsSync, statSync } from "node:fs";
import { count } from "./count";
import { reader } from "./now";
const pw = await import(process.env["PW"]!), chrome = process.env["ENGINE"] === "chrome";
const [root, pub, out, secs = "40"] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
let dir = "career";
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [`${root}/${dir}`, pub!]) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const b = chrome ? await pw.chromium.launch({ channel: "chrome", headless: true, args: ["--enable-precise-memory-info"] }) : await pw.webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, serviceWorkers: "block" });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
await c.addInitScript(count);
const p = await c.newPage();
let crashed = false, errs: string[] = [];
p.on("crash", () => (crashed = true));
p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 140)));
const cdp = chrome ? await b.newBrowserCDPSession() : null;
const now = reader(cdp);
const ROUNDS = Number(process.env["ROUNDS"] || 1);
const SCREENS: [string, string, string][] = [
  ["career home first", "career", "career.html?arcade=1&go=home&sport=nba"],
  ["football franchise", "play", "arcade-play.html?arcade=1&go=franchise"],
  ["basketball franchise", "career", "career.html?arcade=1&go=cpu&sport=nba"],
  ["2 on 2", "two", "park/two.html?go=1"],
  ["career home", "career", "career.html?arcade=1&go=home&sport=nba"],
];
const WORDS = /^(deuce|ready|again|kick ?off|tip ?off|start|play|resume|continue|got it|next|snap|hike|man|two-man|blitz|cover|zone|inside|outside|quick|deep|screen|slant|mesh|verts|four verts|run)\b/i;
for (const [round, [name, d, path]] of Array.from({ length: ROUNDS }, (_, r) => SCREENS.map((s) => [r + 1, s] as const)).flat()) {
  if (crashed) break;
  dir = d; errs = [];
  let taps = 0, peak = 0, note = "";
  const sample = async () => (peak = Math.max(peak, (await now()).web));
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/${path}`, { timeout: 200000 });
    await p.locator("canvas, button:visible").first().waitFor({ state: "attached", timeout: 150000 });
  } catch (e: any) { note = " DID NOT OPEN: " + String(e.message).split("\n")[0]!.slice(0, 100); }
  const until = Date.now() + (name.startsWith("career home") ? 12 : Number(secs)) * 1000;
  while (!note && Date.now() < until && !crashed) {
    await p.waitForTimeout(1500);
    await sample();
    if (name.startsWith("career home") || (name === "2 on 2" && (await p.locator("canvas").count()))) continue;
    const list = p.locator("button:visible");
    const texts: string[] = await list.allInnerTexts().catch(() => []);
    const fits = texts.map((t, i) => [t.replace(/\s+/g, " ").trim(), i] as const).filter(([t]) => WORDS.test(t));
    if (fits.length) await list.nth(fits[taps % fits.length]![1]).click({ timeout: 3000 }).then(() => taps++, () => undefined);
    else await p.mouse.click(780, 320).then(() => taps++, () => undefined);
  }
  for (let i = 0; i < 2 && !crashed; i++) { await p.requestGC().catch(() => undefined); await p.waitForTimeout(3000); }
  const after = await now(), held = await p.evaluate(() => (window as any).HELD()).catch(() => null);
  const dom = chrome ? await (await c.newCDPSession(p)).send("Memory.getDOMCounters").catch(() => null) : null;
  console.log(`SUMMARY r${round} ${name}: ${dom ? `dom nodes ${dom.nodes} listeners ${dom.jsEventListeners} documents ${dom.documents}, ` : ""}peak ${Math.max(peak, after.web)} stays ${after.web} gpu ${after.gpu} MB; ${held ? Object.entries(held).map(([k, v]) => `${k} ${v}`).join(", ") : "no count"}${crashed ? " CRASH" : ""}${note}${errs.length ? " ERR " + errs[0] : ""}`);
  await p.screenshot({ path: `${out}/${name.replace(/\W+/g, "-")}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
}
console.log("SUMMARY END " + (crashed ? "CRASHED" : "no crash"));
await b.close().catch(() => undefined); srv.stop(true); process.exit(0);
