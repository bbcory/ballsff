// Everything that can be started from the City, tried: where does it end? in Safari's engine at phone size; memory of the browser's processes along.
//   PW=<playwright> [ROUNDS=4] RELEASE=asis|ctx|canvas|both SIDES="name|built|public;..." bun city-back.ts
// (RELEASE is an experiment: what the town's page lets go of by itself as it is taken away.)
import { execSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
const pw = await import(process.env["PW"]!);
const RELEASE = process.env["RELEASE"] || "asis";
const sides = process.env["SIDES"]!.split(";").map((x) => { const [name, ...dirs] = x.split("|"); return { name: name!, dirs }; });
/** Megabytes held now: the page's process(es), the graphics process, the rest. */
const mem = () => {
  const by = { web: 0, gpu: 0, rest: 0 };
  for (const l of execSync("ps -axo rss=,command=").toString().split("\n")) {
    const m = l.trim().match(/^(\d+)\s+(.*)$/);
    if (!m || !/ms-playwright|com\.apple\.WebKit/.test(m[2]!)) continue;
    by[/WebContent/.test(m[2]!) ? "web" : /\.GPU/.test(m[2]!) ? "gpu" : "rest"] += Number(m[1]) / 1024;
  }
  return `web ${Math.round(by.web)} gpu ${Math.round(by.gpu)} rest ${Math.round(by.rest)} all ${Math.round(by.web + by.gpu + by.rest)}`;
};
for (const s of sides) {
  const srv = Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of s.dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
  const b = await pw.webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { try { localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-career-toured", "1"); localStorage.setItem("bb-career-intro", "012345"); } catch {} });
  await c.addInitScript((how: string) => {
    if (how === "asis" || !location.pathname.includes("park-town")) return;
    window.addEventListener("pagehide", () => {
      const w = window as any, r = w.TOWN?.town?.r;
      if (how !== "canvas" && r) { r.forceContextLoss(); r.dispose(); }
      if (how !== "ctx") for (const cv of document.querySelectorAll("canvas")) cv.width = cv.height = 1;
      (window.parent as any).__released = ((window.parent as any).__released || 0) + 1;
    });
  }, RELEASE);
  const p = await c.newPage();
  const tag = `${s.name} ${RELEASE}`;
  p.on("crash", () => console.log(`SUMMARY ${tag}: CRASH, the page's process died`));
  p.on("pageerror", (e: any) => console.log(`SUMMARY ${tag}: pageerror ${String(e).slice(0, 200)}`));
  const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); await x.click({ timeout: 20000 }); };
  const dismiss = async () => { for (let i = 0; i < 8; i++) { const d = p.locator(".cr-story, [role=dialog][aria-label=Previously]").first(); if (!(await d.isVisible().catch(() => false))) return; const k = d.getByRole("button", { name: /^Skip|^Go on|^Tap/ }).first(); await k.click({ timeout: 2000 }).catch(() => d.click({ timeout: 2000 }).catch(() => undefined)); await p.waitForTimeout(600); } };
  /** What is on the career's page: headings and buttons. */
  const screen = async () => (await p.evaluate(() => [...document.querySelectorAll("button,h1,h2,iframe")].filter((e: any) => e.getBoundingClientRect().width).map((e: any) => e.tagName === "IFRAME" ? "(CITY)" : (e.tagName === "BUTTON" ? "[" : "<") + (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30)).join(" "))).slice(0, 500);
  try {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${process.env["SPORT"] || "nfl"}`, { timeout: 200000 });
    await p.waitForTimeout(6000);
    console.log(`SUMMARY ${tag} home: ${mem()}`);
    const town = async () => { for (let i = 0; i < 900; i++) { const f = p.frames().find((x: any) => x.url().includes("park-town.html")); if (f && (await f.evaluate(() => document.title === "done" && !!(window as any).WALK).catch(() => false))) return f; await p.waitForTimeout(100); } return null; };
    const at = () => `${(window as any).TOWN.town.at} x ${(window as any).WALK.x.toFixed(1)} z ${(window as any).WALK.z.toFixed(1)} h ${(window as any).WALK.heading.toFixed(2)}`;
    const click = async (re: RegExp) => p.getByRole("button", { name: re }).first().click({ timeout: 4000 }).then(() => true, () => false);
    await dismiss();
    await press(/^(Go to the City|Back to the City|City|Back to City)$/);
    // Each turn: in the City, press what can be started there (its own button, then every other turn the game's chip), and then finish it or back out of it.
    for (let n = 1; n <= 12; n++) {
      let f: any = await town();
      if (!f) { console.log(`SUMMARY ${tag} turn ${n}: NOT BACK IN THE CITY: ${await screen()}`); await dismiss(); if (!(await click(/^(City|Back to City|Back to the City)$/))) break; continue; }
      await p.waitForTimeout(2500);
      const left = await f.evaluate(at);
      const what = await f.evaluate((chip: boolean) => { const all = [...document.querySelectorAll("button")]; const line = all.find((e) => /^Next/.test(e.textContent || "")); const own = all.find((e) => /^(Start practice|Play the game|Go on|Decide)$/.test((e.textContent || "").trim())); const b = (chip ? line : own) || own || line; if (!b) return "nothing"; const said = (b.textContent || "").trim(); b.click(); return said; }, n % 2 === 0);
      console.log(`SUMMARY ${tag} turn ${n}: presses "${what}" at ${left}`);
      if (what === "nothing") break;
      await p.waitForTimeout(6000);
      await dismiss();
      console.log(`SUMMARY ${tag} turn ${n}: on screen ${await screen()}`);
      const finish = n > 4;
      for (let k = 0; k < 14; k++) {
        if (p.frames().some((x: any) => x.url().includes("park-town.html"))) break;
        await dismiss();
        if (finish && ((await click(/^Skip practice/)) || (await click(/^Sim it/)) || (await click(/^Done$/)))) { await p.waitForTimeout(3000); continue; }
        if (finish && (await p.locator(".rx-choice").first().click({ timeout: 2000 }).then(() => true, () => false))) { await p.waitForTimeout(1500); await click(/^(Pick|Sign|Confirm|Go)/); await p.waitForTimeout(1500); continue; }
        // A game or a practice on the screen: paused, and left.
        if (await click(/^Pause$/)) { await p.waitForTimeout(1500); console.log(`SUMMARY ${tag} turn ${n}: paused: ${await screen()}`); if (!(await click(/^(Quit|Leave|Exit|End|Forfeit|Stop)/))) console.log(`SUMMARY ${tag} turn ${n}: no way out of the pause menu`); await p.waitForTimeout(2000); await click(/^(Quit|Leave|Yes|Exit)/); await p.waitForTimeout(3000); continue; }
        // A page of the career's: its own arrow back (never "Back to City", which lies under it).
        if (!(await click(/^(Back|Close|Done|Continue|OK)$|^(✕|×|←)$/))) await p.waitForTimeout(1500); else await p.waitForTimeout(2500);
      }
      f = await town();
      console.log(`SUMMARY ${tag} turn ${n}: ${finish ? "finished" : "backed out"} -> ${f ? "IN THE CITY at " + (await f.evaluate(at)) : "NOT in the City: " + (await screen())}`);
    }
  } catch (e: any) { console.log(`SUMMARY ${tag}: FAILED ${String(e.message).slice(0, 300)}`); }
  finally { await b.close().catch(() => undefined); srv.stop(true); }
}
process.exit(0);
