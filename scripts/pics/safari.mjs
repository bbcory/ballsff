// On GitHub only, run from a folder that has playwright: node safari.mjs <fr|ring|timeout|spike|block|two> <checkout>
import { spawn } from "node:child_process";
import { webkit } from "playwright";
const [flow, repo] = process.argv.slice(2);
const server = spawn("bun", ["--bun", "node_modules/vite/bin/vite.js", "--config", "scripts/pics/safari.config.ts"], { cwd: repo, stdio: "ignore" });
const base = "http://127.0.0.1:5875/safari.html";
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 150; i++) { if (await fetch(base).then((r) => r.ok, () => false)) break; await nap(1000); }
const browser = await webkit.launch();
const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
await context.addInitScript(() => { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-hoop-moves", "1"); });
const errors = [], said = [];
let page;
const js = (code) => page.evaluate(code);
const text = () => js("document.body.innerText.replace(/\\s+/g,' ').slice(0,400)");
const buttons = () => js("[...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>(b.getAttribute('aria-label')||b.innerText).replace(/\\s+/g,' ').trim()).join(' | ')");
const log = (s) => { said.push(s); console.log(s); };
const until = async (code, secs = 120) => { const t = Date.now(); while (Date.now() - t < secs * 1000) { if (await js(code).catch(() => false)) return true; await nap(500); } return false; };
const press = async (re) => js(`(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && !b.disabled && ${re}.test((b.getAttribute('aria-label')||b.innerText).replace(/\\s+/g,' ').trim())); if (!b) return false; b.click(); return true; })()`);
async function open(query) {
  page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 300)));
  await page.goto(`${base}?${query}`, { waitUntil: "load", timeout: 300000 });
  if (!(await until("!!window.__up", 400))) throw new Error("page never came up");
  if (await js("!!window.__found")) log("state: " + (await js("window.__found")));
  await nap(6000);
}
const shot = async (name) => console.log(`PIC ${name} ${(await page.screenshot({ type: "jpeg", quality: 75, timeout: 180000 })).toString("base64")}`);
const tap = async (label) => { const b = page.locator(`button[aria-label="${label}"]`).first(); const box = await b.boundingBox({ timeout: 30000 }); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); };
let verdict = "not reached";
try {
  if (flow === "fr") {
    await open("go=fr");
    for (let i = 0; i < 6 && !(await js("!!window.__hoop")); i++) { log("buttons: " + (await buttons())); await press(/take the floor|tip|jump in|^play|start|got it|continue/i); await nap(8000); }
    if (!(await until("!!window.__hoop", 120))) throw new Error("no game on the floor: " + (await text()));
    await nap(8000);
    await js("(() => { const s = window.__hoop; s.humanTeam = [false,false]; s.human = [false,false]; for (let i=0;i<400000 && !(s.q===2 && s.gclock<4);i++) s.step(); })()");
    if (!(await until("!!document.querySelector('[aria-label=\"Halftime\"]')", 180))) throw new Error("no halftime card: " + (await text()));
    await shot("fr-card");
    if (!(await press(/second half/i))) throw new Error("no button on the card");
    verdict = "doesn't";
    if (!(await until("!document.querySelector('[aria-label=\"Halftime\"]')", 60))) throw new Error("card stays");
    const a = await js("[window.__hoop.q, window.__hoop.gclock, window.__hoop.n]");
    await nap(20000);
    const b = await js("[window.__hoop.q, window.__hoop.gclock, window.__hoop.n]");
    log(`after the card: q${a[0]} ${a[1].toFixed(1)}s step ${a[2]} -> q${b[0]} ${b[1].toFixed(1)}s step ${b[2]}`);
    await shot("fr-on");
    if (b[2] > a[2] && b[0] >= 3) verdict = "works";
  } else if (flow === "ring") {
    await open("go=hoops&mode=half");
    await until("!!window.__hoop", 200);
    await nap(8000);
    let passes = 0;
    for (let i = 0; i < 12 && passes < 3; i++) {
      if (!(await until("(() => { const s = window.__hoop; return s.phase === 'live' && s.ball.state === 'held' && s.ball.holder === s.ctrl[0]; })()", 90))) { log("never got the ball back: " + (await text())); break; }
      const was = await js("window.__hoop.ball.holder");
      const at = await js("(() => { const s = window.__hoop, c = window.__court; const open = s.side(0).filter(m => m.i !== s.ctrl[0]).map(m => c.project(m.x, m.y, m.pl.ht / 24)).filter(p => p && p[0] > 40 && p[0] < 800 && p[1] > 70 && p[1] < 330); open.sort((a, b) => b[0] - a[0]); return open[0] ?? null; })()");
      if (!at) { log("no teammate on screen"); await nap(3000); continue; }
      await page.mouse.move(at[0], at[1]); await page.mouse.down(); await nap(60); await page.mouse.up();
      if (await until(`(() => { const s = window.__hoop; return s.ball.state !== 'held' || s.ball.holder !== ${JSON.stringify(was)}; })()`, 30)) { passes++; if (passes === 2) await shot("ring-pass"); }
      await nap(2500);
    }
    log(`passes that left the hand: ${passes} of 3`);
    await shot("ring-after");
    await page.close();
    await open("go=hoops&mode=def");
    await until("!!window.__hoop", 200);
    let switched = 0;
    if (await until("!!document.querySelector('button[aria-label=\"Switch player\"]')", 120)) {
      for (let i = 0; i < 6 && switched < 2; i++) {
        await nap(3000);
        const was = await js("window.__hoop.ctrl.join()");
        await tap("Switch player");
        if (await until(`window.__hoop.ctrl.join() !== ${JSON.stringify(was)}`, 15)) switched++;
      }
    } else log("no switch button: " + (await buttons()));
    log(`switches that moved him: ${switched} of 2`);
    await shot("ring-switch");
    verdict = passes >= 3 && switched >= 2 ? "works" : "doesn't";
  } else {
    await open(`go=${flow === "timeout" || flow === "spike" ? "late" : flow}`);
    const calls = () => js("window.__save.call ? window.__save.call.answers.length : -1");
    const somethingToDo = async (secs) => until("(() => [...document.querySelectorAll('button')].some(b => b.offsetParent && !b.disabled && /kick|go for|next|snap|ready|punt|timeout|spike|second half|got it|all plays/i.test(b.innerText + ' ' + (b.getAttribute('aria-label')||''))) || !!document.querySelector('.jp-card'))()", secs);
    log("buttons: " + (await buttons()));
    await shot(`${flow}-before`);
    const before = await calls();
    if (flow === "timeout") {
      const label = await js("document.querySelector('button[aria-label^=\"Timeout\"]')?.getAttribute('aria-label') ?? ''");
      if (!label) throw new Error("no timeout button");
      await press(/^Timeout,/); await nap(5000);
      const tp = await js("window.__save.call.tp ?? 0");
      log(`had "${label}", timeout marked ${tp}, buttons now: ${await buttons()}`);
      await shot("timeout-after");
      verdict = tp === 1 && (await somethingToDo(30)) ? "works" : "doesn't";
    } else if (flow === "spike") {
      if (!(await press(/^spike$/i))) throw new Error("no spike button");
      verdict = "doesn't";
      await until(`window.__save.call && window.__save.call.answers.length > ${before}`, 90);
      let back = false;
      for (let i = 0; i < 40; i++) { await nap(2000); if (await press(/^next/i)) continue; const b = await buttons(); if (/snap|ready|kick|go for|timeout|all plays/i.test(b) || (await js("!!document.querySelector('.jp-card')"))) { back = true; if (i > 2) break; } }
      log(`calls ${before} -> ${await calls()}; now: ${await buttons()} || ${await text()}`);
      await shot("spike-after");
      if ((await calls()) > before && back) verdict = "works";
    } else if (flow === "block") {
      let k = await buttons();
      if (/field goal/i.test(k)) { await press(/field goal/i); await nap(4000); }
      await nap(12000);
      await shot("block-ready");
      await page.mouse.move(630, 175); await page.mouse.down();
      for (let i = 1; i <= 8; i++) { await page.mouse.move(630, 175 + 14 * i); await nap(40); }
      await nap(1000); await page.mouse.up();
      const said2 = await until("document.body.innerText.includes('BLOCKED')", 90);
      log(said2 ? "BLOCKED! was said" : "the word was not seen: " + (await text()));
      if (said2) await shot("block-said");
      verdict = "doesn't";
      const on = await until(`window.__save.call && window.__save.call.answers.length > ${before}`, 120);
      let next = false;
      for (let i = 0; i < 30 && on; i++) { await nap(2000); if (await press(/^next/i)) continue; if (await somethingToDo(1)) { next = true; if (i > 2) break; } }
      log(`calls ${before} -> ${await calls()}; now: ${await buttons()} || ${await text()}`);
      await shot("block-next");
      if (said2 && next) verdict = "works";
    } else {
      if (!(await press(/^Kick$/))) throw new Error("no one-or-two bar: " + (await text()));
      await nap(12000);
      const kick = await text();
      log("after Kick: " + kick);
      await shot("two-kick");
      const k = /extra point/i.test(kick) || (await calls()) > before;
      await page.close();
      await open("go=two");
      const was = await js("window.__save.call.answers.length");
      await press(/^Go for two$/);
      const g = await until(`window.__save.call.answers.length > ${was} && (!!document.querySelector('.jp-card') || [...document.querySelectorAll('button')].some(b => /snap|ready|all plays/i.test(b.innerText)))`, 90);
      await nap(5000);
      log("after Go for two: " + (await buttons()));
      await shot("two-go");
      verdict = k && g ? "works" : "doesn't";
    }
  }
} catch (e) {
  log("stopped: " + String(e.message).slice(0, 400));
  try { log("on screen: " + (await text()) + " || " + (await buttons())); await shot(`${flow}-stopped`); } catch {}
}
console.log(`VERDICT ${flow}: ${verdict}; page errors: ${errors.length}${errors.length ? " — " + [...new Set(errors)].slice(0, 5).join(" / ") : ""}`);
await browser.close().catch(() => {});
server.kill();
process.exit(0);
