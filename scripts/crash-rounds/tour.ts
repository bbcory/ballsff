// One page through every screen: career home, both career games, both franchise games (formations), 2 on 2, home again; each
// played for a while. Memory and 3D contexts per screen.   PW=<playwright> bun tour.ts <built root> <public> <out> [seconds a game]
import { mkdirSync, existsSync, statSync } from "node:fs";
import { execSync } from "node:child_process";
const { webkit } = await import(process.env["PW"]!);
const [root, pub, out, secs = "45"] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
let dir = "career";
const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of [`${root}/${dir}`, pub!]) { if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); } return new Response("", { status: 404 }); } });
const b = await webkit.launch({ headless: true });
const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
await c.addInitScript(() => {
  try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {}
  const all: any[] = ((window as any).CTX = []), real = HTMLCanvasElement.prototype.getContext;
  (HTMLCanvasElement.prototype as any).getContext = function (this: HTMLCanvasElement, type: string, ...rest: any[]) { const g = (real as any).call(this, type, ...rest); if (g && /webgl/.test(type) && !all.includes(g)) all.push(g); return g; };
});
const p = await c.newPage();
let crashed = false, errs: string[] = [];
p.on("crash", () => (crashed = true));
p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 140)));
let web = 0, gpu = 0;
setInterval(() => { try { for (const l of execSync("ps -axo rss=,command=").toString().split("\n")) { const mb = Math.round(Number(l.trim().split(" ")[0]) / 1024); if (/com\.apple\.WebKit\.WebContent|WebKitWebProcess/.test(l)) web = Math.max(web, mb); if (/com\.apple\.WebKit\.GPU|WebKitGPUProcess/.test(l)) gpu = Math.max(gpu, mb); } } catch {} }, 1500);
const SCREENS: [string, string, string][] = [
  ["career home", "career", "career.html?arcade=1&go=home&sport=nfl"],
  ["basketball career game", "career", "career.html?arcade=1&go=game&sport=nba"],
  ["football career game", "career", "career.html?arcade=1&go=game&sport=nfl"],
  ["football franchise game", "play", "arcade-play.html?arcade=1&go=franchise"],
  ["basketball franchise game", "career", "career.html?arcade=1&go=cpu&sport=nba"],
  ["2 on 2", "two", "park/two.html?go=1"],
  ["career home again", "career", "career.html?arcade=1&go=home&sport=nba"],
];
const WORDS = /^(deuce|ready|again|kick ?off|tip ?off|start|play|resume|continue|got it|next|snap|hike|man|two-man|blitz|cover|zone|inside|outside|quick|deep|screen|slant|mesh|verts|four verts|run)\b/i;
// (SEQ="name|name|...": these screens in this order, a name as often as it is named. Each is a new page load in the one tab.)
const ORDER = process.env["SEQ"] ? process.env["SEQ"]!.split("|").map((n) => SCREENS.find(([m]) => m === n)!) : SCREENS.filter(([n]) => !process.env["ONLY"] || process.env["ONLY"]!.split("|").includes(n));
for (const [name, d, path] of ORDER) {
  if (crashed) break;
  dir = d; web = gpu = 0; errs = [];
  let taps = 0, note = "";
  const t0 = Date.now();
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/${path}`, { timeout: 200000 });
    await p.locator("canvas, button:visible").first().waitFor({ state: "attached", timeout: 150000 });
  } catch (e: any) { note = "DID NOT OPEN: " + String(e.message).split("\n")[0]!.slice(0, 120); }
  const opened = (Date.now() - t0) / 1000;
  const until = Date.now() + (name.startsWith("career home") ? 15 : Number(secs)) * 1000;
  while (!note && Date.now() < until && !crashed) {
    await p.waitForTimeout(1500);
    if (name.startsWith("career home")) continue;
    // (2 on 2 plays itself once a quarterback is picked.)
    if (name === "2 on 2" && (await p.locator("canvas").count())) continue;
    const list = p.locator("button:visible");
    const texts: string[] = await list.allInnerTexts().catch(() => []);
    const fits = texts.map((t, i) => [t.replace(/\s+/g, " ").trim(), i] as const).filter(([t]) => WORDS.test(t));
    if (fits.length) await list.nth(fits[taps % fits.length]![1]).click({ timeout: 3000 }).then(() => taps++, () => undefined);
    else await p.mouse.click(780, 320).then(() => taps++, () => undefined);
  }
  const ctx = await p.evaluate(() => (window as any).CTX.filter((g: any) => !g.isContextLost()).length).catch(() => "?");
  await p.screenshot({ path: `${out}/${name.replace(/\W+/g, "-")}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  // (What it holds as it is left, beside the highest of the screen.)
  const peak = [web, gpu];
  web = gpu = 0;
  await p.waitForTimeout(3000);
  const end = [web, gpu];
  [web, gpu] = [peak[0]!, peak[1]!];
  if (process.env["SEQ"]) console.log(`SUMMARY ${name}: at the end web ${end[0]} gpu ${end[1]} MB`);
  console.log(`SUMMARY ${name}: opened ${opened.toFixed(1)} s, ${taps} taps, web ${web} gpu ${gpu} MB, ctx ${ctx}${crashed ? " CRASH" : ""}${note ? " " + note : ""}${errs.length ? " ERR " + errs[0] : ""}`);
}
console.log("SUMMARY TOUR END " + (crashed ? "CRASHED" : "no crash"));
process.exit(0);
