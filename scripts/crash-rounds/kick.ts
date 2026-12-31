// Kicking by hand in the career's real screen, in Safari's engine, sideways and upright.   PW=<playwright> bun kick.ts <port of the film server> <out>
// (The touches are a mouse's pointer events: not a finger, so Safari's own scrolling and zooming are only read from the page's style.)
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [port, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
type Case = { gameday?: boolean; simit?: boolean; name: string; open: any; pull?: number; let?: number; aside?: number; real?: boolean; tap?: boolean };
const CASES: Case[] = [
  { name: "fg", open: { pos: "QB", hand: "fg", seed: 5 } },
  { name: "fg-bad-short-early", open: { pos: "QB", hand: "fg", seed: 5 }, pull: 70, let: 0.5 },
  { name: "fg-bad-aside", open: { pos: "QB", hand: "fg", seed: 5 }, aside: 90 },
  { name: "fg-simit", open: { pos: "QB", hand: "fg", seed: 5 }, simit: true },
  { name: "fg-long", open: { pos: "WR", hand: "fg", seed: 11 } },
  { name: "fg-long-crooked", open: { pos: "WR", hand: "fg", seed: 11 }, aside: 15 },
  { name: "gameday-fg", open: { seed: 3, hand: "fg" }, gameday: true },
  { name: "punt-real-speed", open: { pos: "QB", hand: "punt", seed: 5 }, real: true },
  { name: "xp", open: { pos: "QB", hand: "xp", seed: 5 } },
  { name: "punt", open: { pos: "QB", hand: "punt", seed: 5 } },
  { name: "fg-real-speed", open: { pos: "QB", hand: "fg", seed: 5 }, real: true },
  { name: "kickoff", open: { pos: "CB", i: 19, seed: 8, kickoffs: true } },
  { name: "kickoff-tapped", open: { pos: "CB", i: 19, seed: 8, kickoffs: true }, tap: true },
];
for (const [how, w, h] of [["sideways", 844, 390], ["upright", 390, 844]] as const) {
  const up = how === "upright";
  for (const k of CASES) {
    if (process.env["ONLY"] && !process.env["ONLY"].split(",").includes(k.name)) continue;
    const b = await webkit.launch({ headless: true });
    const tag = `${k.name} ${how}`, errs: string[] = [];
    try {
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
      await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
      const p = await c.newPage();
      p.on("pageerror", (e: any) => errs.push(String(e.message).slice(0, 200)));
      await p.goto(`http://127.0.0.1:${port}/hits-way.html`, { timeout: 240000 });
      await p.waitForFunction(() => document.title === "ready", null, { timeout: 240000 });
      const ev = (f: string, ...a: any[]) => p.evaluate(([f, a]: any) => (window as any)[f](...a), [f, a] as const) as Promise<any>;
      const pic = (x: string) => p.screenshot({ path: `${out}/${k.name}-${how}-${x}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
      let s: any;
      if (k.gameday) {
        s = await ev("gameday", k.open);
        await p.locator("button:visible").filter({ hasText: /^\s*field goal/i }).first().click({ timeout: 60000 }).catch((e: any) => errs.push("no Field goal button: " + String(e.message).slice(0, 80)));
        s = (await ev("wait", 3000)) ?? {}; s.buttons ??= [];
      } else for (const seed of k.open.hand === "xp" ? [5, 6, 7, 9, 11, 13, 15, 21] : [k.open.seed]) { s = await ev("open", { ...k.open, seed }); if (!s.none) break; }
      if (s.none) { console.log(`SUMMARY ${tag}: NO such kick came up in these games`); continue; }
      // (What does not fit the screen: a button or a line of words past an edge.)
      const cut = () => p.evaluate(() => { const bad: string[] = []; for (const e of document.querySelectorAll("button, [aria-label], p, span, div")) { const el = e as HTMLElement; if (el.children.length || !el.offsetParent) continue; const t = (el.innerText || "").trim(); if (!t) continue; const r = el.getBoundingClientRect(), m = getComputedStyle(el); if (r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || (el.scrollWidth > el.clientWidth + 1 && m.overflow !== "visible"))) bad.push(t.slice(0, 30)); } return [...new Set(bad)].slice(0, 8); });
      if (k.tap || k.open.kickoffs) {
        await pic("1"); if (k.tap) { await p.mouse.click(w / 2, h / 2); await ev("adv", 3); }
        await ev("adv", 30); await pic("2"); await ev("adv", 90); await pic("3"); s = await ev("wait", 6000); await pic("4");
      } else {
        for (let i = 0; i < 3; i++) { const x = s.buttons.find((x: any) => /^(ok|got it|kick|let.s|start|go)/i.test(x[0] ?? "")); if (!x) break; await p.mouse.click(x[1], x[2]); s = await ev("wait", 400); }
        s = await ev("adv", 60); await pic("1");
        const [x0, y0] = up ? [w * 0.6, h * 0.72] : [w * 0.72, h * 0.55], d = k.pull ?? 150, side = k.aside ?? 0, hold = k.let ?? 1.4;
        const style = await p.evaluate(([x, y]: any) => { let e = document.elementFromPoint(x, y) as HTMLElement | null; const own = e?.tagName ?? "-"; let ta = "", us = ""; for (; e; e = e.parentElement) { const m = getComputedStyle(e) as any; if (!ta && m.touchAction && m.touchAction !== "auto") ta = m.touchAction; if (!us && (m.userSelect === "none" || m.webkitUserSelect === "none")) us = "none"; } return `${own} touch-action ${ta || "auto"}, select ${us || "allowed"}, page scrolls ${document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1}`; }, [x0, y0] as const);
        const before = await cut();
        if (k.real) await p.evaluate(() => { (window as any).__on = false; for (const f of (window as any).__q.splice(0)) requestAnimationFrame(f); });
        const rates: string[] = [];
        for (let turn = 0; turn < 1; turn++) {
          await p.mouse.move(x0, y0); await p.mouse.down();
          for (let i = 1; i <= 6; i++) { await p.mouse.move(up ? x0 - (d * i) / 6 : x0 + (side * i) / 6, up ? y0 + (side * i) / 6 : y0 + (d * i) / 6); if (!k.real) await ev("adv", 1); }
          if (k.real) { await p.waitForTimeout(hold * 1000); } else for (let n = 0; n + 6 < hold * 60; n += 2) { await ev("adv", 2); if (n === 40) await pic("2"); }
          if (k.real) await pic("2");
          if (k.simit) {
            const at = await p.locator("button:visible").filter({ hasText: /^\s*sim it/i }).first().boundingBox({ timeout: 5000 }).catch(() => null);
            if (at) await p.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2); else errs.push("no Sim it button during the pull");
            await ev("adv", 6); await pic("sim");
          }
          if (k.real) await p.evaluate(() => { const w = window as any, d: number[] = []; let last = 0; const f = (t: number) => { if (last) d.push(t - last); last = t; if (d.length < 2000 && !w.__stopRate) requestAnimationFrame(f); }; w.__deltas = d; w.__stopRate = false; requestAnimationFrame(f); });
          await p.mouse.up();
          if (k.real) {
            await p.waitForTimeout(3000);
            const d: number[] = await p.evaluate(() => { const w = window as any; w.__stopRate = true; return w.__deltas; });
            const o = [...d].sort((x, y) => x - y), av = d.reduce((x, y) => x + y, 0) / (d.length || 1);
            rates.push(`${d.length} frames in 3 s, average ${av.toFixed(1)} ms, slowest tenth ${o[Math.floor(o.length * 0.9)]?.toFixed(1)}, worst ${o.at(-1)?.toFixed(0)}`);
          } else { await ev("adv", 3); await pic("3"); }
        }
        const during = await cut();
        if (!k.real) for (let i = 0; i < 150 && s?.mine !== null; i++) { s = await ev("adv", 6); if (i === 8) await pic("4"); if (i === 24) await pic("5"); }
        s = await ev("wait", k.real ? 1000 : 2500); await pic("6");
        console.log(`SUMMARY ${tag}: ${style}${k.real ? `; while the ball flies: ${rates.join(", ")}` : ""}; cut off: ${[...new Set([...before, ...during])].join(" / ") || "nothing found"}`);
      }
      console.log(`SUMMARY ${tag} after: ${JSON.stringify({ last: s.last?.slice(-2), shots: s.shots?.slice(-1), truth: s.truth && { q: s.truth.q, clock: s.truth.clock, down: s.truth.down, togo: s.truth.togo, yl: s.truth.yl, score: s.truth.score }, waiting: s.mine, errs: [...s.errs, ...errs].slice(0, 2) })}`);
    } catch (e: any) { console.log(`SUMMARY ${tag} FAILED: ${String(e.message).slice(0, 260)} ${errs[0] ?? ""}`); }
    finally { await b.close().catch(() => undefined); }
  }
}
process.exit(0);
