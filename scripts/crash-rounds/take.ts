// Takeovers on the career's own game screen in Safari's engine, upright: does the picture show, are there dots that are no numbers or far too bright,
// does the screen go white.   PW=<playwright> bun take.ts <app> <out> <football|basketball>
import { appendFileSync, mkdirSync } from "node:fs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const { webkit } = await import(process.env["PW"]!);
const [app, out, sport, only] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const foot = sport === "football", STUTTER = !!process.env["STUTTER"];
// (Shooting, finishing and playmaking draw on the floor, not as a moment picture: their test page, this run's copy only, counts what comes up there.)
if (!foot) appendFileSync(`${app}/scripts/gameday/takeover-look.tsx`, `
import { TakeoverFloor } from "@/components/rebuild/nba/gameday/takeover-floor";
const show0 = TakeoverFloor.prototype.show; let now0 = new Set<string>();
(TakeoverFloor.prototype as any).show = function (this: any, list: any[], ...rest: any[]) {
  const now = new Set<string>(list.filter((s) => s.k === "shock" || s.k === "fall" || (s.k === "zone" && s.at > 0)).map((s) => s.k as string));
  for (const k of now) if (!now0.has(k)) (W.__floor = (W.__floor ?? 0) + 1);
  now0 = now;
  return (show0 as any).call(this, list, ...rest);
};
`);
// (The same play with the takeover never coming on: a switch in this run's copy of the pages, ?none=1.)
if (STUTTER) {
  if (!foot) appendFileSync(`${app}/scripts/gameday/takeover-look.tsx`, `
if (q.get("none")) (HoopSim.prototype as any).takeOver = () => false;
`);
  else for (const f of ["def", "rec"]) appendFileSync(`${app}/scripts/film/${f}.tsx`, `
if (q.get("none")) (CareerSession.prototype as any).takeOver = () => false;
import { Stage as Seen } from "@/components/rebuild/gameday/stage3d";
const seen0 = (Seen.prototype as any).frame;
(Seen.prototype as any).frame = function (this: any, ...a: any[]) { W.__sim = { take: a[0]?.o?.take?.what ?? "none", phase: a[0]?.phase }; const t0 = new Event("x").timeStamp; const r = seen0.apply(this, a); W.__stageMs = (W.__stageMs ?? 0) + new Event("x").timeStamp - t0; return r; };
`);
}
const srv = Bun.spawn(["bun", "x", "vite", "--config", foot ? "scripts/film/vite.mac.config.ts" : "scripts/gameday/arcade-play.config.ts", "--port", "5277", "--strictPort", "--host", "127.0.0.1"], { cwd: app, stdout: "inherit", stderr: "inherit" });
const home = `http://127.0.0.1:5277/`;
for (let n = 0; n < 120; n++) { if (await fetch(home + (foot ? "def.html" : "takeover-look.html")).then((r) => r.ok, () => false)) break; await Bun.sleep(1000); }
const WHAT: [string, string][] = foot
  ? [["def", "pos=RB&take=hot.block&g=14&k=1"], ["def", "pos=LB&take=hot.blitz&g=1"], ["rec", "pos=WR&take=main.hands&g=17&k=12&seed=1"], ["rec", "pos=WR&take=pure.yac&g=11&k=30&seed=1"], ["rec", "pos=QB&take=hot.arm&g=11&k=3"]]
  : [["takeover-look", "id=pure.sht&pos=SG"], ["takeover-look", "id=pure.fin&pos=PF"], ["takeover-look", "id=hot.ply&pos=PG"], ["takeover-look", "id=hot.def&pos=C"]];
// (Every buffer of fractions that is resolved while `__count` is on is read back; the worst is kept.)
const hook = () => {
  const G = WebGL2RenderingContext.prototype as any, w = window as any;
  w.__seenDots = { read: 0, bad: 0, big: 0 };
  const blit = G.blitFramebuffer;
  G.blitFramebuffer = function (...a: any[]) {
    blit.apply(this, a);
    if (!w.__count) return;
    const gl = this, W = Math.abs(a[6] - a[4]), H = Math.abs(a[7] - a[5]), was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING));
    if (gl.getFramebufferAttachmentParameter(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) !== gl.NONE && gl.getFramebufferAttachmentParameter(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE) === gl.FLOAT && W * H > 100000) {
      const buf = new Float32Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, buf);
      if (!gl.getError()) {
        const S = w.__seenDots;
        S.read++;
        let bad = 0, big = 0;
        for (let i = 0; i < buf.length; i += 4) { let n = false, g = false; for (let k = 0; k < 3; k++) { const v = buf[i + k]!; if (!Number.isFinite(v)) n = true; else if (v >= 8) g = true; } if (n) bad++; else if (g) big++; }
        S.bad = Math.max(S.bad, bad); S.big = Math.max(S.big, big);
      }
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was);
  };
};
// (A clock of our own for the football pages, as the basketball page has its own: nothing moves between two ticks.)
const clock = () => {
  const w = window as any, raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance), q = new Map<number, any>();
  let virt = false, t = 0, id = 1e6;
  const run = (at: number) => { const all = [...q.values()]; q.clear(); for (const f of all) f(at); };
  performance.now = () => (virt ? t : now());
  window.requestAnimationFrame = (f: any) => { const k = ++id; q.set(k, f); if (!virt) raf(() => virt || run(now())); return k; };
  window.cancelAnimationFrame = (k: number) => void q.delete(k);
  w.__vgo = () => { if (!virt) (t = now()), (virt = true); };
  w.__vtick = (ms: number) => { t += ms; run(t); };
};
const b = await webkit.launch({ headless: true });
/** Each drawn picture's own time, 1/60 s of the game apart (so the game never thinks the phone is slow and steps its quality down), with the court waited for. */
const timed = async (page: string, query: string, none: boolean, want: number[], shots: number[] = []) => {
  const notes: [number, string][] = [], inStage: number[] = [];
  let look = "";
  let state = "";
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { (window as any).__real = performance.now.bind(performance); });
  if (foot) await c.addInitScript(clock);
  if (process.env["LOOK"]) await c.addInitScript(() => { (window as any).__LOOK = 1; });
  const p = await c.newPage();
  await p.goto(`${home}${page}.html?arcade=1&${query}${none ? "&none=1" : ""}`, { timeout: 200000 });
  const ms: number[] = [], at: number[] = [];
  const began = Date.now();
  let extra = 0;
  while (Date.now() - began < 300000) {
    const next = shots.find((x) => x >= ms.length), n = next === undefined ? 30 : Math.min(30, next - ms.length + 1);
    const s = await p.evaluate(async ([foot, n]: any) => {
      const w = window as any, out: number[] = [], hits: number[] = [], said: [number, string][] = [], own: number[] = [];
      const up = () => (foot && location.search.includes("pos=QB") ? (w.__log ?? []).filter((x: any) => /^snap/.test(x.e ?? "")).length : foot ? (location.pathname.includes("rec") ? (w.__log ?? []).filter((x: any) => /^take:/.test(x.e ?? "") && !x.e.endsWith(":no")).length : w.__stage?.marks?.showing ? 1 : 0) : (w.__moments ?? 0) + (w.__floor ?? 0));
      const ready = foot ? !!w.__stage : (w.__steps ?? 0) > 0;
      if (ready) foot ? w.__vgo() : w.__virt || w.__go();
      else if (!foot) [...document.querySelectorAll("button")].find((x) => /^(tip ?off|ready|start|got it|continue)/i.test(x.innerText.trim()))?.click();
      const court = () => [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0]?.getContext("webgl2");
      for (let i = 0; i < n; i++) {
        const was = up(), from = w.__real(), before = w.__stageMs ?? 0;
        if (foot) { w.__on = true; w.__pic = (w.__pic ?? 0) + 1; w.__tick?.(); if (ready) w.__vtick(1000 / 60); }
        else if (w.__virt) w.__tick(1000 / 60);
        const gl = court();
        if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        const took = w.__real() - from;
        await new Promise((ok) => setTimeout(ok, ready ? 0 : 33));
        if (ready) {
          out.push(took); own.push((w.__stageMs ?? 0) - before); if (up() > was) hits.push(out.length - 1);
          const L = w.__log ?? [], S = w.__sim;
          for (w.__seen ??= 0; w.__seen < L.length; w.__seen++) said.push([out.length - 1, L[w.__seen].k === "gpu" ? `gpu ${L[w.__seen].now}` : String(L[w.__seen].e ?? L[w.__seen].k)]);
          if (S) said.push([out.length - 1, `state take=${S.take} phase=${S.phase}`]);
          const G = w.__stage;
          if (G) said.push([out.length - 1, `look level=${G.pace?.level} width=${G.renderer?.domElement.width}`]);
        }
      }
      return { out, hits, said, own };
    }, [foot, n]).catch(() => null);
    if (!s) continue;
    for (const h of s.hits) if (!at.length || ms.length + h - at.at(-1)! > 90) at.push(ms.length + h);
    for (const [i, e] of s.said) { if (e.startsWith("look")) { if (e === look) continue; look = e; } else if (e.startsWith("state")) { if (e === state) continue; state = e; } notes.push([ms.length + i, e]); }
    ms.push(...s.out); inStage.push(...s.own);
    if (s.out.length && shots.includes(ms.length - 1)) await p.screenshot({ path: `${out}/picture-${ms.length - 1}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    if (shots.length ? ms.length > Math.max(...shots) : none ? ms.length > Math.max(...want) + 90 : at.length >= 2 && (extra += s.out.length) > 90) break;
  }
  await c.close();
  return { ms, at, notes, inStage };
};
for (const [page, query] of STUTTER && !process.env["REAL"] && !process.env["OTHER"] && !process.env["KICK"] ? WHAT.filter((w) => !only || w[1].includes(only)) : []) {
  const name = query.replace(/^(pos=\w+&take=|id=)/, "").replace(/[&=].*$/, "");
  const on = await timed(page, query, false, []);
  if (!on.at.length) { console.log(`SUMMARY stutter ${name}: no moment came in ${on.ms.length} pictures`); continue; }
  const off = await timed(page, query, true, on.at.slice(0, 2));
  // (The second around it: 30 pictures of 1/60 s each way.)
  const worst = (all: number[], i: number) => Math.round(Math.max(0, ...all.slice(Math.max(0, i - 30), i + 31)));
  const usual = (all: number[]) => { const m: number[] = []; for (let i = 120; i + 61 <= all.length; i += 61) m.push(Math.max(...all.slice(i, i + 61))); m.sort((a, b) => a - b); return Math.round(m[m.length >> 1] ?? 0); };
  console.log(`SUMMARY stutter ${name}: ${on.at.slice(0, 2).map((i, n) => `moment ${n + 1} (picture ${i}): longest ${worst(on.ms, i)} ms, without takeover ${worst(off.ms, i)} ms`).join("; ")}; usual longest in any second ${usual(on.ms)} ms (without ${usual(off.ms)} ms)`);
  console.log(`SUMMARY look ${name}: every change of level or width: ${on.notes.filter(([, e]) => e.startsWith("look")).map(([i, e]) => `${i}:${e.slice(5)}`).join(" | ")}`);
  const early = (all: number[]) => `${Math.round(Math.max(0, ...all.slice(0, 120)))} ms (next longest ${Math.round([...all.slice(0, 120)].sort((a, b) => b - a)[1] ?? 0)})`;
  console.log(`SUMMARY stutter ${name}: first two seconds of the first down (it lights there): longest ${early(on.ms)}, without takeover ${early(off.ms)}`);
  // (The longest picture around the second moment: what happened there, and the pictures before, at and after it.)
  if (foot && on.at.length > 1) {
    const from = Math.max(0, on.at[1]! - 30), top = from + on.ms.slice(from, on.at[1]! + 31).reduce((k, v, i, a) => (v > a[k]! ? i : k), 0);
    console.log(`SUMMARY long ${name}: picture ${top}, ${Math.round(on.ms[top]!)} ms, of which in Stage.frame ${Math.round(on.inStage[top]!)} ms (without takeover ${Math.round(off.ms[top] ?? 0)} ms, ${Math.round(off.inStage[top] ?? 0)}); events ${on.notes.filter(([i]) => i >= top - 60 && i <= top + 60).map(([i, e]) => `${i}:${e}`).join(" | ")}`);
    const again = await timed(page, query, false, [], [top - 1, top, top + 1]);
    console.log(`SUMMARY long ${name}: seen again for its pictures: ${Math.round(again.ms[top] ?? 0)} ms at ${top}, in Stage.frame ${Math.round(again.inStage[top] ?? 0)}; events ${again.notes.filter(([i]) => i >= top - 90 && i <= top + 1).map(([i, e]) => `${i}:${e}`).join(" | ")}`);
  }
}
// (REAL=1: the real clock and the browser's own drawn pictures, nothing stepped by hand: what a player would feel. With and without the takeover, in turns.)
const real = async (page: string, query: string, none: boolean, until: number) => {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage();
  await p.goto(`${home}${page}.html?arcade=1&${query}${none ? "&none=1" : ""}`, { timeout: 200000 });
  const got = await p.evaluate(([foot, until]: [boolean, number]) => new Promise<{ pics: [number, number][]; at: number[] }>((done) => {
    const w = window as any, pics: [number, number][] = [], at: number[] = [], began = performance.now();
    let was = 0, started = 0, seen = 0, looked = 0;
    const up = () => (foot && location.search.includes("pos=QB") ? (w.__log ?? []).filter((x: any) => /^snap/.test(x.e ?? "")).length : foot ? (location.pathname.includes("rec") ? (w.__log ?? []).filter((x: any) => /^take:/.test(x.e ?? "") && !x.e.endsWith(":no")).length : w.__stage?.marks?.showing ? 1 : 0) : (w.__moments ?? 0) + (w.__floor ?? 0));
    const go = (t: number) => {
      const ready = foot ? !!w.__stage : (w.__steps ?? 0) > 0;
      if (foot) { w.__on = true; w.__pic = (w.__pic ?? 0) + 1; w.__tick?.(); }
      else if (!ready && ++looked % 30 === 0) [...document.querySelectorAll("button")].find((x) => /^(tip ?off|ready|start|got it|continue)/i.test(x.innerText.trim()))?.click();
      if (ready) {
        started ||= t;
        if (was) pics.push([t - started, t - was]);
        const n = up();
        if (n > seen) { if (!at.length || t - started - at.at(-1)! > 1500) at.push(t - started); }
        seen = foot ? n : Math.max(seen, n);
      }
      was = t;
      const now = t - started;
      if (performance.now() - began > 280000 || (started && until && now > until) || (!until && at.length >= 2 && now > at[1]! + 1500)) return done({ pics, at: at.slice(0, 2) });
      requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }), [foot, until]);
  await c.close();
  return got;
};
if (process.env["REAL"]) for (const [page, query] of WHAT.filter((w) => !only || w[1].includes(only))) {
  const name = query.replace(/^(pos=\w+&take=|id=)/, "").replace(/[&=].*$/, "");
  const max = (pics: [number, number][], from: number, to: number) => Math.round(Math.max(0, ...pics.filter(([t]) => t >= from && t <= to).map(([, d]) => d)));
  const usual = (pics: [number, number][]) => { const m = new Map<number, number>(); for (const [t, d] of pics) if (t > 3000) m.set(Math.floor(t / 1000), Math.max(d, m.get(Math.floor(t / 1000)) ?? 0)); const a = [...m.values()].sort((x, y) => x - y); return Math.round(a[a.length >> 1] ?? 0); };
  for (let n = 1; n <= 2; n++) {
    const on = await real(page, query, false, 0);
    console.log(`SUMMARY real ${name} run ${n}: ${on.at.length ? on.at.map((t, i) => `moment ${i + 1} at ${(t / 1000).toFixed(1)} s: longest picture within half a second ${max(on.pics, t - 500, t + 500)} ms`).join("; ") : "no moment came"}; usual longest in a second ${usual(on.pics)} ms, ${on.pics.length} pictures`);
    if (!on.at.length) continue;
    const off = await real(page, query, true, on.at.at(-1)! + 1500);
    console.log(`SUMMARY real ${name} run ${n} without takeover: ${on.at.map((t, i) => `at the same time ${i + 1}: ${max(off.pics, t - 500, t + 500)} ms`).join("; ")}; usual ${usual(off.pics)} ms; longest anywhere after 3 s ${max(off.pics, 3000, 1e9)} ms`);
  }
}
// (OTHER=<app>: how long the game takes to start, this app and the other in turns: from asking for the page to the first step of play.)
if (process.env["OTHER"]) {
  const two = Bun.spawn(["bun", "x", "vite", "--config", "scripts/gameday/arcade-play.config.ts", "--port", "5278", "--strictPort", "--host", "127.0.0.1"], { cwd: process.env["OTHER"]!, stdout: "inherit", stderr: "inherit" });
  const other = "http://127.0.0.1:5278/";
  for (let n = 0; n < 120; n++) { if (await fetch(other + "takeover-look.html").then((r) => r.ok, () => false)) break; await Bun.sleep(1000); }
  const took: Record<string, number[]> = { A: [], B: [] };
  for (let n = 0; n <= 6; n++) for (const [v, at] of [["A", home], ["B", other]] as const) {
    const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    const p = await c.newPage();
    const began = Date.now();
    await p.goto(`${at}takeover-look.html?arcade=1&${only ? `id=${only}&pos=C` : "id=hot.def&pos=C"}`, { timeout: 200000 });
    let ms = -1;
    while (Date.now() - began < 180000) { if (await p.evaluate(() => { if ((window as any).__steps > 0) return true; [...document.querySelectorAll("button")].find((x) => /^(tip ?off|ready|start|got it|continue)/i.test(x.innerText.trim()))?.click(); return false; }).catch(() => false)) { ms = Date.now() - began; break; } await p.waitForTimeout(100); }
    await c.close();
    // (The first of each is the server's own building of the files.)
    if (n) took[v]!.push(ms);
    console.log(`SUMMARY loadgame ${v} ${n}: playing after ${ms} ms${n ? "" : " (warming the server, not counted)"}`);
  }
  for (const [v, a] of Object.entries(took)) console.log(`SUMMARY loadgame ${v} middle of ${a.length}: ${[...a].sort((x, y) => x - y)[a.length >> 1]} ms (${a.join(", ")})`);
  two.kill();
}
// (KICK=1: a field goal on the kicking screen: aim, kick, and what is on screen before and after.)
if (process.env["KICK"]) {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 200)));
  await p.goto(`${home}arcade-play.html?arcade=1&go=kick`, { timeout: 200000 });
  const press = async (re: RegExp) => { const x = p.getByRole("button", { name: re }).first(); await x.waitFor({ timeout: 120000 }); await x.dispatchEvent("pointerdown", { pointerId: 1, bubbles: true }); };
  const shot = (n: string) => p.screenshot({ path: `${out}/kick-${n}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  let how = "kicked";
  try { await p.waitForTimeout(8000); await shot("1-aim"); await press(/set aim/i); await p.waitForTimeout(1200); await shot("2-power"); await press(/^kick$/i); for (let i = 3; i <= 7; i++) { await p.waitForTimeout(900); await shot(`${i}-after`); } } catch (e: any) { how = `did not get to kick: ${String(e.message).slice(0, 160)}`; await shot("stuck"); }
  console.log(`SUMMARY field goal: ${how}; ${errs.length ? "errors " + errs.slice(0, 3).join(" | ") : "no errors"}; screen says: ${(await p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 160)).catch(() => "nothing"))}`);
  await c.close();
}
// (STEPS=1, basketball: a game with a takeover's page, on the real clock, its frames made slow until the court lowers its quality.)
if (process.env["STEPS"] && !foot) {
  const { watchSteps, tellSteps } = await import("./steps");
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(watchSteps);
  const p = await c.newPage();
  await p.goto(`${home}takeover-look.html?arcade=1&id=pure.sht&pos=SG`, { timeout: 200000 });
  for (let i = 0; i < 240; i++) { if (await p.evaluate(() => { [...document.querySelectorAll("button")].find((x) => /^(tip ?off|ready|start|got it|continue)/i.test(x.innerText.trim()))?.click(); return ((window as any).__steps ?? 0) > 30; }).catch(() => false)) break; await p.waitForTimeout(500); }
  await p.evaluate(() => Object.assign((window as any).__steps2, { on: true }));
  await p.waitForTimeout(3000);
  await p.evaluate(() => Object.assign((window as any).__steps2, { slow: 55 }));
  await p.waitForTimeout(45000);
  tellSteps("court", await p.evaluate(() => (window as any).__steps2.frames));
  await p.screenshot({ path: `${out}/after-steps.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  await c.close();
}
for (const [page, query] of STUTTER || process.env["STEPS"] || process.env["OTHER"] || process.env["KICK"] ? [] : WHAT.filter((w) => !only || w[1].includes(only))) {
  const name = query.replace(/^(pos=\w+&take=|id=)/, "").replace(/[&=].*$/, "");
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(hook);
  if (foot) await c.addInitScript(clock);
  if (process.env["LOOK"]) await c.addInitScript(() => { (window as any).__LOOK = 1; });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => errs.push("PAGE DIED"));
  try {
    await p.goto(`${home}${page}.html?arcade=1&${query}`, { timeout: 200000 });
    const began = Date.now();
    let shots = 0, bursts = 0, bad = 0, big = 0, read = 0, steps = 0, blank = 0;
    // (Up to `n` pictures of 1/30 s. It stops at once on a new moment: basketball's is the takeover's own count of them, football's is its marks coming up.)
    const run = (n: number, stop: boolean) => p.evaluate(async ([foot, n, stop]: any) => {
      const w = window as any;
      // (A receiver's moment is his take: event, as the film page logs it; the others' is their marks coming up.)
      const up = () => (foot && location.search.includes("pos=QB") ? (w.__log ?? []).filter((x: any) => /^snap/.test(x.e ?? "")).length : foot ? (location.pathname.includes("rec") ? (w.__log ?? []).filter((x: any) => /^take:/.test(x.e ?? "") && !x.e.endsWith(":no")).length : w.__stage?.marks?.showing ? 1 : 0) : (w.__moments ?? 0) + (w.__floor ?? 0));
      const ready = foot ? !!w.__stage : (w.__sim?.sigLeft ?? 0) > 0;
      if (ready) foot ? w.__vgo() : w.__virt || w.__go();
      else if (!foot) [...document.querySelectorAll("button")].find((x) => /^(tip ?off|ready|start|got it|continue)/i.test(x.innerText.trim()))?.click();
      let hit = false;
      for (let i = 0; i < n && !hit; i++) {
        const was = up();
        if (foot) { w.__on = true; w.__pic = (w.__pic ?? 0) + 1; w.__tick?.(); if (ready) w.__vtick(1000 / 30); }
        else if (w.__virt) w.__tick(1000 / 30);
        await new Promise((ok) => setTimeout(ok, ready ? 0 : 33));
        hit = stop && up() > was;
      }
      return { hit, steps: foot ? (w.__drawn ?? 0) : (w.__steps ?? 0) };
    }, [foot, n, stop]).catch(() => null);
    while (Date.now() - began < 420000 && bursts < 3) {
      const s = await run(15, true);
      if (s) steps = s.steps;
      if (!s?.hit) continue;
      bursts++;
      // (Eight pictures, a tenth of a second apart, from the moment itself.)
      await p.evaluate(() => { const w = window as any; w.__seenDots = { read: 0, bad: 0, big: 0 }; w.__count = true; });
      for (let k = 1; k <= 8; k++) {
        await run(k === 1 ? 2 : 3, false);
        const png = await p.screenshot({ path: `${out}/${name}-m${bursts}-${k}.png`, scale: "css", timeout: 60000 });
        // (A picture with the court missing is a small file: say what the court's canvas was just then.)
        const court = await p.evaluate(() => { const c = [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0]; return c ? `${c.width}x${c.height}` : "none"; });
        if (png.length < 90000) blank++;
        console.log(`SHOT ${name}-m${bursts}-${k}: court canvas ${court}, ${Math.round(png.length / 1024)} KB${png.length < 90000 ? " BLANK" : ""}`);
        shots++;
      }
      const d = await p.evaluate(() => { const w = window as any; w.__count = false; return w.__seenDots; });
      read += d.read; bad = Math.max(bad, d.bad); big = Math.max(big, d.big);
      await run(45, false);
      console.log(`SHOT ${name}: events so far ${await p.evaluate(() => ((window as any).__log ?? []).filter((x: any) => /^(take:|mark)/.test(x.e ?? x.k ?? "")).map((x: any) => x.e ?? x.k).join(" ").slice(-200)).catch(() => "?")}`);
    }
    if (!shots) await p.screenshot({ path: `${out}/${name}-none.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    console.log(`SUMMARY take ${sport} ${name}: ${shots ? `${bursts} moments caught, ${shots} pictures, ${blank} with the court blank, ${((Date.now() - began) / 1000).toFixed(0)} s` : `NO MOMENT CAUGHT (game steps ${steps})`}; ${read ? `bad or endless dots ${bad}, 8 times white or more ${big} (worst of ${read} reads)` : "dots NOT MEASURED"}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY take ${sport} ${name}: FAILED ${String(e.message).slice(0, 200)}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await p.screenshot({ path: `${out}/${name}-failed.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  }
  await c.close();
}
await b.close().catch(() => undefined); srv.kill(); process.exit(0);
