/**
 * The open builder, walked at phone size: a picture and a few counts at every step.
 *   bun scripts/career-review/open-walk.ts <width>x<height> nba|nfl      (through heavy.sh)
 * Pictures go to places/source/shots as open-<sport>-<size>-<step>.jpg. Everything it starts ends with it, after four minutes at the latest.
 */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const [size = "390x844", sport = "nba"] = process.argv.slice(2);
const [W, H] = size.split("x").map(Number) as [number, number];
const port = 5295, out = "../source/shots";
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
    writeFileSync(`${out}/open-${sport}-${W}x${H}-${name}.jpg`, Buffer.from(r.data, "base64"));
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
  const slow = (rate: number) => call("Emulation.setCPUThrottlingRate", { rate });
  return { slow, js, shot, tap, go, down, type, taps: () => taps };
}
console.log(`== ${sport} ${size}: the open builder`);
const p = await open(`&open=1&pos=${process.argv[4] ?? (sport === "nba" ? "SG" : "WR")}`);
await p.shot("0-position", 900);
await p.tap("Start from a style", 0, 900);
await p.shot("0-styles");
await p.js("document.querySelectorAll('.cr-op-style')[1]?.click()");
await p.shot("0-style-done", 1500);
await p.js("document.querySelector('.rx-page button[aria-label=Back]')?.click()");
await Bun.sleep(700);
await p.js(`[...document.querySelectorAll('.cr-op-ticks button')].find((b) => b.getAttribute("aria-checked") === "false")?.click()`);
await Bun.sleep(400);
await p.js(`[...document.querySelectorAll('.cr-op-ticks button')].find((b) => b.textContent.startsWith("${process.argv[4] ?? (sport === "nba" ? "SG" : "WR")}"))?.click()`);
await Bun.sleep(400);
await p.go();
/** Sets a slider the way a thumb does: the value, then the event React listens for. */
const slide = (label: string, v: number) => p.js(`(() => { const e = [...document.querySelectorAll('input[type=range]')].find((x) => (x.getAttribute('aria-label') || x.closest('label')?.textContent || '').startsWith(${JSON.stringify(label)})); if (!e) return "no slider"; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${v}); e.dispatchEvent(new Event('input', { bubbles: true })); return e.value; })()`);
await p.shot("1-skill", 900);
await p.js("document.querySelectorAll('.cr-op-cuts button')[3]?.click()");
await p.tap("^More finishing|^More contested", 0, 500);
await p.shot("2-skill-cut");
await p.go();
await p.shot("3-physical");
await p.go();
console.log("height", await slide("Height", sport === "nba" ? 78 : 76), "weight", await slide("Weight", sport === "nba" ? 214 : 222));
await p.shot("4-size", 1200);
console.log("Undo on Size:", await p.js("[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Undo')"));
// How much of him changes with his size: the smallest and the largest his position can be.
for (const [n, e] of [["small", "min"], ["large", "max"]] as const) {
  for (const l of ["Height", "Weight"]) await p.js(`(() => { const e = [...document.querySelectorAll('input[type=range]')].find((x) => (x.closest('label')?.textContent || '').startsWith("${l}")); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, e.${e}); e.dispatchEvent(new Event('input', { bubbles: true })); })()`), await Bun.sleep(150);
  await p.shot(`4-size-${n}`, 1600);
}
await slide("Height", sport === "nba" ? 78 : 76);
await slide("Weight", sport === "nba" ? 214 : 222);
await p.go();
await p.shot("5-ratings", 900);
const want = sport === "nba" ? { "Three-point": 93, "Mid-range": 88, "Free throw": 88, "Driving dunk": 90, "Driving lay-up": 84, "Close shot": 72, Vertical: 90, "Speed:": 88, Acceleration: 86, "Ball handle": 80, "Speed with ball": 78, "Perimeter defense": 74, Stamina: 80, Strength: 62, "Pass accuracy": 66, Vision: 66, "Defensive rebound": 60 } : { Speed: 91, Acceleration: 90, "Route running": 90, "Contested catch": 93, Catching: 86, Release: 84, Agility: 82, Strength: 74, Awareness: 72, "After the catch": 72, Elusiveness: 66 };
for (const [k, v] of Object.entries(want)) { const got = await slide(k, v); if (String(got) !== String(v)) console.log(`  ${k}: wanted ${v}, got ${got}`); }
await p.js("document.querySelector('.cr-mk-scroll').scrollTo({ top: 0 })");
await p.shot("6-ratings-spent", 900);
await p.js("document.querySelectorAll('.cr-op-gem')[3]?.click()");
await p.shot("6-gem");
// Minus takes back exactly what plus did, on every row, and plus after minus the same.
console.log("plus then minus:", await p.js(`(async () => { const nap = () => new Promise((r) => setTimeout(r, 60)); let n = 0, bad = []; for (const row of [...document.querySelectorAll('.cr-op-row')]) { const v = () => row.querySelector('input').value, b = [...row.querySelectorAll('.cr-op-slide > button')], name = row.querySelector('.cr-op-name').textContent.slice(0, 18); for (const [x, y] of [[b.at(-1), b[0]], [b[0], b.at(-1)]]) { const from = v(); let k = 0; for (let i = 0; i < 3 && !x.disabled; i++) { const u = v(); x.click(); await nap(); if (v() !== u) k++; } for (let i = 0; i < k; i++) { y.click(); await nap(); } n++; if (v() !== from) bad.push(name + ' ' + from + '>' + v()); } } return n + ' tries, wrong: ' + (bad.join(', ') || 'none'); })()`));
await p.go();
await p.shot("6-left", 900);
await p.tap("Spend them for me", 0, 30);
// The very first moment of the next screen: is he there?
await p.shot("7-first-moment", 0);
await Bun.sleep(900);
await p.shot("7-moves");
// A move picked by mistake: one Undo takes back the move and nothing else.
const head = () => p.js("(document.querySelector('.cr-mk-who p b')?.textContent ?? '') + ' ' + (document.querySelector('.cr-mk-who h2')?.textContent ?? '')");
const picked = () => p.js("[...document.querySelectorAll('.cr-op-moves [aria-checked=true]')].map((b) => b.firstChild.textContent).join(', ')");
const isUndo = () => p.js("[...document.querySelectorAll('.rx-page button')].some((b) => b.textContent.trim() === 'Undo')");
const [h0, m0, u0] = [await head(), await picked(), await isUndo()];
await p.js("document.querySelector('.cr-op-moves [aria-checked=false]:not(:disabled)').click()");
await Bun.sleep(300);
const m1 = await picked();
await p.tap("^\\s*Undo", 0, 400);
console.log("one Undo on Moves:", m1 !== m0 && (await picked()) === m0 && (await head()) === h0 && !u0 && !(await isUndo()) ? "takes back the move and nothing else" : `WRONG ${h0} > ${await head()} | ${m0} > ${m1} > ${await picked()} | ${u0} ${await isUndo()}`);
console.log("rows of moves scrolled:", await p.js("[...document.querySelectorAll('.cr-op-moves > div')].map((d) => Math.round(d.scrollLeft)).join(' ')"));
await p.go();
await p.shot("8-takeovers");
await p.go();
await p.shot("8-compare", 1500);
await p.go();
await p.shot("9-done", 1200);
await p.go();
await p.shot("10-look", 1500);
// How long the ready-made faces stay, on a processor six times slower (a phone of some years ago; the graphics stay this PC's).
const drawn = () => p.js("[...document.querySelectorAll('.cr-tiles i')].filter((e) => e.style.getPropertyValue('--t').includes('data:')).length");
if (process.env["SLOW"]) { await p.slow(6); await p.tap("^\\s*Hair", 0, 400); await p.js("document.querySelectorAll('.cr-tiles button')[4]?.click()"); await Bun.sleep(1500); await p.tap("^\\s*Face\\s*$", 0, 0); }
const at0 = Date.now(), marks: string[] = [];
for (let n = 0; n < 20 && Date.now() - at0 < 45000; ) { const d = Number(await drawn()); if (d > n && (d === 1 || (n < 8 && d >= 8) || d === 20)) marks.push(`${d} after ${((Date.now() - at0) / 1000).toFixed(1)} s`); n = Math.max(n, d); await Bun.sleep(100); }
console.log("his own faces:", marks.join(", "));
await p.slow(1);
await p.shot("10-faces", 300);
// The app is closed in the middle, and opened again: he is still there.
// (He had backed out a few screens first: he still goes on from the furthest one.)
for (let i = 0; i < 4; i++) { await p.js("document.querySelector('.rx-page button[aria-label=Back]')?.click()"); await Bun.sleep(400); }
await p.js("location.assign(location.href.replace(/&pos=[A-Z]+/, ''))");
await Bun.sleep(2500);
for (let i = 0; i < 100 && !(await p.js("[...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Go on')")); i++) await Bun.sleep(300);
await p.shot("10-again", 900);
await p.tap("Go on$", 0, 1200);
await p.shot("10-back", 900);
console.log("went on at:", await p.js("document.body.innerText.slice(0, 40).replace(/\\s+/g, ' ')"));
// Back to the first step, and a stray tap on another position: he is asked, and keeps him.
const title = () => p.js("document.querySelector('.rx-page h1, .rx-page header')?.textContent ?? document.body.innerText.slice(0, 40)");
const who = () => p.js("(document.querySelector('.cr-mk-who')?.textContent ?? '').slice(0, 60)");
for (let i = 0; i < 14 && !(await p.js("!!document.querySelector('.cr-op-ticks button')")); i++) { await p.js("document.querySelector('.rx-page button[aria-label=Back]')?.click()"); await Bun.sleep(500); }
await p.js("[...document.querySelectorAll('.cr-op-ticks button')].filter((b) => b.getAttribute('aria-checked') === 'false').at(-3)?.click()");
await p.shot("10-stray", 900);
await p.tap("^\\s*Keep him", 0, 700);
for (let i = 0; i < 12 && !/Your look/.test(String(await title())); i++) await p.go();
console.log("after a stray tap:", await title(), "|", await who());
await p.go();
await p.type("First name", "Jay");
await p.type("Last name", "Rivers");
await p.shot("11-name", 900);
await p.go();
await p.shot("12-career", 3000);
const first = await p.js(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 200)`);
await p.tap("^\\s*Abilities", 0, 900);
await p.shot("13-abilities");
await p.js("[...document.querySelectorAll('.rx-page-body')].at(-1)?.scrollTo({ top: 420 })");
await p.shot("13-abilities-lower");
await p.tap("Choose other takeovers", 0, 900);
await p.shot("14-choose", 900);
await p.go();
await p.js("document.querySelector('.rx-page button[aria-label=Back]')?.click()");
await Bun.sleep(700);
await p.js("document.querySelector('.rx-page button[aria-label=Back]')?.click()");
await Bun.sleep(700);
await p.tap("^\\s*Badges", 0, 900);
await p.shot("15-badges");
await p.js("document.querySelector('.rx-page h1').textContent = 'Week 1: vs Stonebridge Warriors'");
await p.shot("15-long-title", 200);
console.log("after Start senior year:", first);
await stop();
