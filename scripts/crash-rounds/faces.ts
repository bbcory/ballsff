// The long dreads put on in the builder, then him on the career home screen, in a basketball and in a football game: one picture each.
//   PW=<playwright> bun faces.ts <built career> <public> <out>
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
const shot = async (name: string) => { await p.screenshot({ path: `${out}/${name}.png`, scale: "css", timeout: 60000 }).catch(() => undefined); console.log(`SUMMARY picture ${name}`); };
const buttons = async () => (await p.locator("button:visible").allInnerTexts().catch(() => [])).map((t: string) => t.replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 30).join(" / ");
const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 40000 }); await x.click({ timeout: 30000 }); await p.waitForTimeout(2500); };
const step = async (what: string, run: () => Promise<void>) => { try { await run(); } catch (e: any) { console.log(`SUMMARY ${what}: did not get there (${String(e.message).split("\n")[0]!.slice(0, 100)}); buttons: ${await buttons()}`); await shot(`stuck-${what}`); } };
for (const sport of ["nfl", "nba"]) {
  const builderOnly = !!process.env["BUILDER"];
  await step(`builder-${sport}`, async () => {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await p.locator("button:visible").first().waitFor({ timeout: 150000 });
    await p.waitForTimeout(4000);
    await p.waitForTimeout(8000);
    for (let i = 0; i < 4 && !(await p.getByRole("button", { name: /look and gear/i }).count()); i++) {
      const tab = p.locator("button:visible").filter({ hasText: /^Player$/ }).last();
      if (i < 2) await tab.click({ timeout: 20000 }).catch((e: any) => console.log(`SUMMARY tab click: ${String(e.message).split("\n").slice(0, 6).join(" | ").slice(0, 400)}`));
      else await tab.dispatchEvent("click").catch(() => undefined);
      await p.waitForTimeout(4000);
      console.log(`SUMMARY after tab ${i}: ${await buttons()}`);
    }
    await press(/look and gear/i);
    await press(/^Hair$/i);
    await press(/long dreads/i);
    await p.waitForTimeout(5000);
    await shot(`builder-${sport}-long-dreads`);
    await press(/^Done$/);
    await shot(`you-tab-${sport}`);
  });
  if (builderOnly) continue;
  await step(`home-${sport}`, async () => {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=home&sport=${sport}`, { timeout: 200000 });
    await p.locator("canvas, button:visible").first().waitFor({ state: "attached", timeout: 150000 });
    await p.waitForTimeout(12000);
    await shot(`home-${sport}`);
  });
  await step(`game-${sport}`, async () => {
    await p.goto(`http://127.0.0.1:${srv.port}/career.html?arcade=1&go=game&sport=${sport}`, { timeout: 200000 });
    await p.locator("canvas, button:visible").first().waitFor({ state: "attached", timeout: 150000 });
    const WORDS = /^(deuce|ready|again|kick ?off|tip ?off|start|play|resume|continue|got it|next|snap|hike|man|skip)\b/i;
    for (let i = 0; i < 40; i++) {
      await p.waitForTimeout(1500);
      const list = p.locator("button:visible"), texts: string[] = await list.allInnerTexts().catch(() => []);
      const at = texts.findIndex((t) => WORDS.test(t.replace(/\s+/g, " ").trim()));
      if (at >= 0) await list.nth(at).click({ timeout: 3000 }).catch(() => undefined);
      if (i === 15 || i === 25 || i === 39) await shot(`game-${sport}-${i}`);
    }
  });
}
console.log("SUMMARY faces app END");
process.exit(0);
