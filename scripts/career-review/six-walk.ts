/** The six creation screens walked: bun scripts/career-review/six-walk.ts <w>x<h> nba|nfl <shots folder> walk|old|before (through pics.sh). */
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "vite";
const [size = "390x844", sport = "nba"] = process.argv.slice(2);
const [W, H] = size.split("x").map(Number) as [number, number];
const port = 5295, out = process.argv[4]!, mode = process.argv[5] ?? "walk";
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
    writeFileSync(`${out}/${sport}-${W}x${H}-${name}.jpg`, Buffer.from(r.data, "base64"));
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
  const load = async () => { await call("Page.reload"); await Bun.sleep(1500); for (let i = 0; i < 200 && (await js("document.title")) !== "up"; i++) await Bun.sleep(300); await Bun.sleep(1500); };
  return { load, slow, js, shot, tap, go, down, type, taps: () => taps };
}
const p = await open("&open=1");
/** The screen's name, and every word on it (below the fold too). */
const read = () => p.js(`(() => { const e = document.querySelector('.rx-page'); if (!e) return null; const h = e.querySelector('h1'); return { title: h ? h.textContent.trim() : '', words: e.innerText.split(/\\s+/).filter(Boolean).length }; })()`);
/** The straight way through: the big button on every screen. */
async function straight(shots: boolean) {
  let taps = 0, words = 0, screens = 0;
  for (let i = 0; i < 24; i++) {
    const s = await read();
    if (!s || !(await p.js("!!document.querySelector('.rx-page .rx-cta')"))) break;
    screens++;
    words += s.words;
    if (shots) await p.shot(`${String(screens).padStart(2, "0")}-${s.title.toLowerCase().replace(/[^a-z]+/g, "-")}`, 1200);
    const last = await p.js("/Start (his career|senior year)|Start as|Getting him/i.test([...document.querySelectorAll('.rx-page .rx-cta')].at(-1)?.textContent ?? '')");
    console.log(`  screen ${screens}: ${s.title}, ${s.words} words, button "${await p.js("[...document.querySelectorAll('.rx-page .rx-cta')].filter((b) => !b.disabled && b.getAttribute('aria-pressed') !== 'true').at(-1)?.textContent.trim()")}"`);
    await p.js("[...document.querySelectorAll('.rx-page .rx-cta')].filter((b) => !b.disabled && b.getAttribute('aria-pressed') !== 'true').at(-1)?.click()");
    taps++;
    await Bun.sleep(1500);
    if (last) break;
  }
  console.log(`STRAIGHT ${sport}: ${screens} screens, ${taps} taps, ${words} words`);
}
if (mode === "walk" || mode === "before") {
  await straight(true);
  await p.shot("zz-career", 2500);
  console.log("ends on:", await p.js(`document.body.innerText.replace(/\\s+/g, " ").slice(0, 160)`));
}
if (mode === "walk") {
  // Quick start, from a clean phone.
  await p.js("localStorage.removeItem('bb-career-draft-' + new URLSearchParams(location.search).get('sport'))");
  await p.load();
  let taps = 0;
  if (await p.tap("^\\s*Quick start", 0, 900)) taps++;
  await p.shot("quick", 900);
  console.log("quick start lands on:", (await read())?.title);
  // The side screens.
  await p.tap("^\\s*His looks", 0, 900);
  await p.shot("side-looks", 1500);
  await p.js("document.querySelector('.rx-page button[aria-label=Back]')?.click()");
  await Bun.sleep(700);
  await p.tap("^\\s*Compare him", 0, 900);
  await p.shot("side-compare", 900);
}
if (mode === "old") {
  // A player half made in the old screens, one for each of them.
  const key = "bb-career-draft-" + sport;
  await p.js("localStorage.clear()");
  await p.load();
  await p.tap("^\\s*Build him", 0, 900);
  const kept = JSON.parse(String(await p.js(`localStorage.getItem('${key}')`)));
  let bad = 0;
  for (const old of ["start", "pos", "name", "skill", "body", "size", "ratings", "moves", "take", "compare", "done", "look"]) {
    const { at: _at, v: _v, half: _h, ...rest } = kept;
    const draft = { ...rest, v: 2, way: ["pos", old], who: { first: "Jay", last: "Rivers", num: "7", town: "Akron" }, look: { ...kept.look, skin: "#8d5a3c" } };
    await p.js(`localStorage.setItem('${key}', ${JSON.stringify(JSON.stringify(draft))})`);
    await p.load();
    const asked = await p.js(`[...document.querySelectorAll('.cr-op-why')].map((e) => e.textContent).join(' ')`);
    if (old === "skill") await p.shot("old-asked", 600);
    await p.tap("^\\s*Go on$", 0, 1200);
    const s = await read();
    const after = JSON.parse(String(await p.js(`localStorage.getItem('${key}')`)));
    const same = after.v === 3 && after.who.first === "Jay" && after.who.last === "Rivers" && after.look.skin === "#8d5a3c" && JSON.stringify(after.build.ceil) === JSON.stringify(draft.build.ceil) && after.build.pos === draft.build.pos;
    if (!same || !String(asked).includes("Jay Rivers")) bad++;
    console.log(`  old "${old}": asked ${String(asked).includes("Jay Rivers") ? "yes" : "NO"}, opens on "${s?.title}", name, skin and ratings ${same ? "kept" : "LOST"}`);
  }
  console.log(`OLD ${sport}: ${bad ? bad + " WRONG" : "all opened and kept"}`);
}
await stop();
