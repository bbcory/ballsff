/**
 * Career builder review: walks the real builder at phone size, a picture and a few counts at every step.
 *   bun scripts/career-review/walk.ts <width>x<height> nba|nfl      (through heavy.sh)
 * Pictures go to places/source/shots as walk-<sport>-<size>-<step>.jpg. Everything it starts ends with it, after four minutes at the latest.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const [size = "390x844", sport = "nba"] = process.argv.slice(2);
const [W, H] = size.split("x").map(Number) as [number, number];
const port = 5293, out = "../source/shots";
if (!existsSync(out)) mkdirSync(out, { recursive: true });
const lab = await createServer({ configFile: "scripts/athlete/vite.career.config.ts", server: { port, strictPort: true }, logLevel: "error", optimizeDeps: { entries: ["builder-walk.html"] } });
await lab.listen();
const dbg = 9700 + Math.floor(Math.random() * 90), dir = `${tmpdir()}/bb-walk-${dbg}`;
const chrome = Bun.spawn([process.env["BROWSER_EXE"] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", "--headless=new", `--remote-debugging-port=${dbg}`, `--user-data-dir=${dir}`, "--no-first-run", "--mute-audio", "about:blank"], { stdout: "ignore", stderr: "ignore" });
const stop = async (why = "") => {
  if (why) console.log("stopped:", why);
  Bun.spawnSync(["taskkill", "/F", "/T", "/PID", String(chrome.pid)], { stdout: "ignore", stderr: "ignore" });
  await chrome.exited;
  try { rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } catch { /* still letting go of it */ }
  process.exit(why ? 1 : 0);
};
const boss = process.ppid;
setTimeout(() => void stop("four minutes are up"), 240000);
setInterval(() => { try { process.kill(boss, 0); } catch { void stop("whoever started it is gone"); } }, 1000);
for (let i = 0; i < 80; i++) if (await fetch(`http://127.0.0.1:${dbg}/json/version`).then((r) => r.ok, () => false)) break; else await Bun.sleep(200);

async function open(query: string) {
  const page = (await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok) => (ws.onopen = ok));
  let id = 0;
  const waits = new Map<number, (v: any) => void>();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id) waits.get(m.id)?.(m.result ?? m.error);
    else if (m.method === "Runtime.exceptionThrown") console.log("  page error:", String(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300));
  };
  const call = (method: string, params: object = {}) => new Promise<any>((ok) => (waits.set(++id, ok), ws.send(JSON.stringify({ id, method, params }))));
  await call("Runtime.enable");
  await call("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1.5, mobile: true });
  await call("Emulation.setTouchEmulationEnabled", { enabled: true });
  await call("Page.navigate", { url: `http://127.0.0.1:${port}/builder-walk.html?arcade=1&sport=${sport}${query}` });
  const js = async (expression: string) => (await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }))?.result?.value;
  for (let i = 0; i < 200 && (await js("document.title")) !== "up"; i++) await Bun.sleep(300);
  if ((await js("document.title")) !== "up") await stop("the page never came up");
  await Bun.sleep(1800);
  let taps = 0;
  /** What is on this screen: is there more below, words to read, small things to tap, small print. */
  const look = `(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? r : null; };
    const top = [...document.querySelectorAll('.rx-page-body, .cr-mk-scroll, .cr-mk-styles, .rx-sheet')].filter((e) => vis(e));
    const deep = Math.max(1, ...top.map((e) => e.scrollHeight / Math.max(1, e.clientHeight)));
    const ctl = [...document.querySelectorAll('button, input, a, [role=option]')].filter((e) => !e.disabled).map((e) => [e, vis(e)]).filter((x) => x[1]);
    const small = ctl.filter(([, r]) => r.width < 44 || r.height < 44);
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let words = 0, tiny = 0, n;
    while ((n = walk.nextNode())) { const s = n.textContent.trim(); if (!s) continue; const p = n.parentElement; if (!vis(p) || /SCRIPT|STYLE/.test(p.tagName)) continue; const c = s.split(/\\s+/).length; words += c; if (parseFloat(getComputedStyle(p).fontSize) < 12) tiny += c; }
    return { screens: Math.round(deep * 10) / 10, words, tiny, controls: ctl.length, small: small.length, smallest: small.map(([e, r]) => (e.getAttribute('aria-label') || e.textContent || e.tagName).trim().slice(0, 22) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)).slice(0, 5) };
  })()`;
  const shot = async (name: string, wait = 500) => {
    await Bun.sleep(wait);
    const r = await call("Page.captureScreenshot", { format: "jpeg", quality: 82 });
    writeFileSync(`${out}/new-${sport}-${W}x${H}-${name}.jpg`, Buffer.from(r.data, "base64"));
    const l = await js(look);
    console.log(`${name.padEnd(18)} taps so far ${String(taps).padEnd(3)} ${l.screens} screens tall, ${l.words} words (${l.tiny} under 12 px), ${l.controls} controls, ${l.small} under 44 px${l.small ? `: ${l.smallest.join(", ")}` : ""}`);
  };
  /** Taps the first thing on screen whose words match. */
  const tap = async (re: string, nth = 0, wait = 450) => {
    const ok = await js(`(() => { const l = [...document.querySelectorAll('button, [role=option]')].filter((e) => !e.disabled && new RegExp(${JSON.stringify(re)}, 'i').test((e.getAttribute('aria-label') || '') + ' ' + e.textContent) && e.getBoundingClientRect().width); const e = l[${nth}]; if (!e) return false; e.scrollIntoView({ block: 'nearest' }); e.click(); return true; })()`);
    if (!ok) console.log(`  nothing to tap for /${re}/`);
    else taps++;
    await Bun.sleep(wait);
    return !!ok;
  };
  const cta = () => tap(".", -1).then(() => js("document.querySelector('.rx-cta')?.click()")).then(() => (taps++, Bun.sleep(700)));
  const go = async () => { await js("document.querySelector('.rx-cta')?.click()"); taps++; await Bun.sleep(800); };
  void cta;
  const down = (px: number) => js(`(() => { const e = [...document.querySelectorAll('.rx-page-body, .cr-sliders')].filter((x) => x.scrollHeight > x.clientHeight + 4)[0]; if (e) e.scrollTop = ${px}; })()`);
  const type = (label: string, v: string) => js(`(() => { const l = [...document.querySelectorAll('label')].find((x) => x.textContent.includes(${JSON.stringify(label)})); const i = l?.querySelector('input'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  return { js, shot, tap, go, down, type, taps: () => taps };
}
console.log(`== ${sport} ${size}: making a player, the quick way`);
const quick = await open("");
await quick.shot("01-position");
await quick.tap(sport === "nba" ? "^\\s*SG" : "^\\s*WR", 0, 2500);
await quick.shot("02-style");
await quick.tap("Play as this player", 0, 2000);
for (const [l, v] of [["First", "Jay"], ["Last", "Rivers"]] as const) await quick.type(l, v);
await quick.shot("03-name");
await quick.go();
await quick.shot("04-done", 2500);
console.log(`a finished player took ${quick.taps()} taps, 2 fields to type`);
console.log(`== ${sport} ${size}: making a player, everything`);
const p = await open("");
await p.tap(sport === "nba" ? "^\\s*SG" : "^\\s*WR", 0, 2500);
await p.js("document.querySelectorAll('.cr-mk-styles button')[2]?.click()");
await p.shot("05-style-other", 1800);
await p.tap("Change the build first", 0, 2500);
await p.shot("06-skills");
await p.js("document.querySelectorAll('.cr-mk-bars li button')[1]?.click()");
await p.shot("07-skills-pushed", 350);
await p.tap("Undo", 0, 1500);
await p.shot("08-skills-undone");
await p.tap("^\\s*Body", 0, 900);
await p.shot("09-body");
await p.tap("Fine tune", 0, 900);
await p.shot("10-fine");
await p.tap("^About", 0, 700);
await p.shot("11-fine-help");
await p.js("document.querySelector('.rx-sheet-top button, .rx-sheet button')?.click()");
await Bun.sleep(600);
await p.tap("^\\s*Takeover$", 0, 1500);
await p.shot("12-takeover");
await p.js("document.querySelectorAll('.cr-mk-rare button')[4]?.click()");
await p.shot("13-takeover-legend");
await p.go();
await p.shot("14-look", 1500);
await p.go();
await p.shot("15-name");
console.log(`== ${sport} ${size}: later`);
const l = await open("&later=1");
await l.shot("20-player", 2500);
await l.tap("^\\s*Skills");
await l.shot("21-skills", 900);
await l.tap("Can reach", 0);
await l.shot("21-skills-after-one");
await l.tap("Raise a ceiling");
await l.shot("22-raise");
await l.tap("back", 0);
await l.tap("^\\s*Badges", 0, 900);
await l.shot("23-badges");
await l.js("document.querySelectorAll('.cr-badges button')[0]?.click()");
await l.shot("23-badges-one", 900);
await l.tap("close", 0);
await l.tap("back", 0);
await l.tap("^\\s*Abilities", 0, 900);
await l.shot("24-abilities");
await l.down(500);
await l.shot("24-abilities-lower");
await l.tap("change|choose", 0, 900);
await l.shot("25-choose");
await stop();
