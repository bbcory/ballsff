// quick-34 alone on the Mac: Gameday's extra point and try before the half by hand, the 28 and 53 yard field goals, each
// both ways held, with WHEN any long frame falls (before the pull, while the ring closes, after release), and one
// contract talk upright.   PW=<playwright> bun kickfr.ts <port> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [port, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const SIZES = { sideways: { width: 844, height: 390 }, upright: { width: 390, height: 844 } } as const;
async function page(html: string, how: keyof typeof SIZES) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: SIZES[how], hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port}/${html}`, { timeout: 240000 });
  return { b, p, errs };
}
const shot = (p: any, n: string) => p.screenshot({ path: `${out}/${n}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
const CASES: { name: string; gameday?: any; open?: any; aside?: number }[] = [
  { name: "half-try-first", gameday: { seed: 14, hand: "half" } },
  { name: "extra-point", gameday: { seed: 3, hand: "xp" } },
  { name: "extra-point-crooked", gameday: { seed: 3, hand: "xp" }, aside: 90 },
  { name: "fg-28", open: { seed: 5, pos: "QB", hand: "fg" } },
  { name: "fg-53", open: { seed: 11, pos: "WR", hand: "fg" } },
  { name: "fg-53-crooked", open: { seed: 11, pos: "WR", hand: "fg" }, aside: 15 },
];
for (const how of ["sideways", "upright"] as const)
  for (const k of process.env["TALK"] ? [] : CASES) {
    let x: any;
    try {
      x = await page("hits-way.html", how);
      const p = x.p;
      await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
      const began = Date.now();
      let stood = 0;
      const opening = p.evaluate(([f, c]: any) => (window as any)[f](c), [k.gameday ? "gameday" : "open", k.gameday ?? k.open]) as Promise<any>;
      const there = () => p.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.offsetParent !== null && /sim it/i.test(b.innerText))) as Promise<boolean>;
      while (!stood && Date.now() - began < 90000) { if (await there().catch(() => false)) stood = Date.now() - began; else await p.waitForTimeout(100); }
      const o = await opening;
      if (o?.none) throw new Error("no such kick in this game");
      for (let i = 0; i < 100 && !(await there()); i++) await p.evaluate(() => (window as any).wait(300));
      if (!(await there())) { await shot(p, `${how}-${k.name}-nofield`); throw new Error(`no Sim it on screen: ${(o?.text ?? "").slice(0, 200)}`); }
      const before = k.gameday ? await p.evaluate(() => (window as any).gd().score) : null;
      await p.evaluate(() => {
        const w = window as any;
        w.F = []; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f);
        let last = 0; const f = () => { const t = performance.now(); if (last) w.F.push([t, t - last]); last = t; if (w.F.length < 2000) requestAnimationFrame(f); }; requestAnimationFrame(f);
      });
      const now = () => p.evaluate(() => performance.now()) as Promise<number>;
      await p.waitForTimeout(1500);
      await shot(p, `${how}-${k.name}-1`);
      const { width: w, height: h } = SIZES[how], side = how === "sideways", x0 = w * (side ? 0.72 : 0.6), y0 = h * (side ? 0.55 : 0.72), aside = k.aside ?? 0;
      await p.mouse.move(x0, y0);
      const pull = await now();
      await p.mouse.down();
      // (Held upright the picture is turned: down in the picture is to the LEFT on the glass, aside is down.)
      for (let i = 1; i <= 6; i++) { await p.mouse.move(side ? x0 + (aside * i) / 6 : x0 - 25 * i, side ? y0 + 25 * i : y0 + (aside * i) / 6); await p.waitForTimeout(16); }
      await p.waitForTimeout(1380);
      const release = await now();
      await p.mouse.up();
      for (let i = 2; i <= 5; i++) { await p.waitForTimeout(1100); await shot(p, `${how}-${k.name}-${i}`); }
      await p.waitForTimeout(1500);
      const F = (await p.evaluate(() => (window as any).F)) as [number, number][];
      const after = k.gameday ? await p.evaluate(() => (window as any).gd()) : await p.evaluate(() => (window as any).look());
      const when = (t: number) => (t < pull ? `${((pull - t) / 1000).toFixed(2)} s before the pull` : t < release ? `WHILE THE RING CLOSES ${((t - pull) / 1000).toFixed(2)} s in` : `${((t - release) / 1000).toFixed(2)} s after release`);
      // (A screenshot stops the frames for a moment, so what falls at 1.1, 2.2, 3.3, 4.4 s after release is checked against the no-picture run below.)
      const long = F.filter(([, d]) => d > 80).map(([t, d]) => `${d.toFixed(0)} ms ${when(t - d)}`);
      console.log(`SUMMARY fr ${how} ${k.name}: field there after ${(stood / 1000).toFixed(1)} s | ${k.gameday ? `score ${JSON.stringify(before)} -> ${JSON.stringify(after.score)}; ${after.last?.at(-1) ?? ""}` : `kick ${JSON.stringify(after.shots)}`} | long frames: ${long.join("; ") || "none"}${x.errs.length ? " | ERR " + x.errs[0] : ""}`);
    } catch (e: any) { console.log(`SUMMARY fr ${how} ${k.name} FAILED: ${String(e.message).slice(0, 300)}`); }
    finally { await x?.b.close().catch(() => undefined); }
  }
// The hitch itself, without any pictures: the same pull, three times each, on the 28 yard kick and the extra point.
for (const how of ["sideways", "upright"] as const)
  for (const k of [CASES[1]!, CASES[3]!])
    for (let n = 1; n <= (process.env["TALK"] ? 0 : 3); n++) {
      let x: any;
      try {
        x = await page("hits-way.html", how);
        const p = x.p;
        await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
        const o = await (p.evaluate(([f, c]: any) => (window as any)[f](c), [k.gameday ? "gameday" : "open", k.gameday ?? k.open]) as Promise<any>);
        if (o?.none) throw new Error("no such kick");
        for (let i = 0; i < 100 && !(await p.evaluate(() => [...document.querySelectorAll("button")].some((b) => b.offsetParent !== null && /sim it/i.test(b.innerText)))); i++) await p.evaluate(() => (window as any).wait(300));
        await p.evaluate(() => { const w = window as any; w.F = []; w.__on = false; for (const f of w.__q.splice(0)) requestAnimationFrame(f); let last = 0; const f = () => { const t = performance.now(); if (last) w.F.push([t, t - last]); last = t; if (w.F.length < 2000) requestAnimationFrame(f); }; requestAnimationFrame(f); });
        const now = () => p.evaluate(() => performance.now()) as Promise<number>;
        await p.waitForTimeout(1500);
        const { width: w, height: h } = SIZES[how], side = how === "sideways", x0 = w * (side ? 0.72 : 0.6), y0 = h * (side ? 0.55 : 0.72);
        await p.mouse.move(x0, y0);
        const pull = await now();
        await p.mouse.down();
        for (let i = 1; i <= 6; i++) { await p.mouse.move(side ? x0 : x0 - 25 * i, side ? y0 + 25 * i : y0); await p.waitForTimeout(16); }
        await p.waitForTimeout(1380);
        const release = await now();
        await p.mouse.up();
        await p.waitForTimeout(5500);
        const F = (await p.evaluate(() => (window as any).F)) as [number, number][];
        const when = (t: number) => (t < pull ? `${((pull - t) / 1000).toFixed(2)} s before the pull` : t < release ? `WHILE THE RING CLOSES ${((t - pull) / 1000).toFixed(2)} s in` : `${((t - release) / 1000).toFixed(2)} s after release`);
        console.log(`SUMMARY hitch ${how} ${k.name} ${n}: ${F.filter(([, d]) => d > 80).map(([t, d]) => `${d.toFixed(0)} ms ${when(t - d)}`).join("; ") || "none over 80 ms"}`);
      } catch (e: any) { console.log(`SUMMARY hitch ${how} ${k.name} ${n} FAILED: ${String(e.message).slice(0, 200)}`); }
      finally { await x?.b.close().catch(() => undefined); }
    }
// One contract talk, upright: the offers, a counter, the answer.
{
  let x: any;
  try {
    x = await page("talksp.html", "upright");
    const p = x.p;
    const buttons = () => p.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.offsetParent !== null).map((b) => (b.getAttribute("aria-label") || b.innerText).replace(/\s+/g, " ").slice(0, 50))) as Promise<string[]>;
    const tap = async (re: RegExp) => { const list = await buttons(), i = list.findIndex((t) => re.test(t)); if (i < 0) return false; await p.locator("button:visible").nth(i).click({ timeout: 20000 }); await p.waitForTimeout(900); return true; };
    await p.getByRole("button").first().waitFor({ timeout: 240000 }); await p.waitForTimeout(2000);
    const say = async (n: string) => { await shot(p, `talk-${n}`); console.log(`SUMMARY talk ${n}: ${(await buttons()).join(" | ")}`); };
    await say("1-offers");
    await tap(/green bay|a year|million|\$/i); await say("2-one-offer");
    await tap(/counter|ask for more/i); await say("3-counter");
    for (let i = 0; i < 3; i++) await tap(/more .*(year|money)|raise|^\+|increase/i);
    await say("4-counter-raised");
    await tap(/send|make the counter|ask him|put it|offer it/i); await say("5-answer");
    console.log(`SUMMARY talk done${x.errs.length ? " ERR " + x.errs[0] : " no errors"}`);
  } catch (e: any) { console.log(`SUMMARY talk FAILED: ${String(e.message).slice(0, 300)}`); }
  finally { await x?.b.close().catch(() => undefined); }
}
process.exit(0);
