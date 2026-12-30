// Takeovers on the career's own game screen in Safari's engine, upright: does the picture show, are there dots that are no numbers or far too bright,
// does the screen go white.   PW=<playwright> bun take.ts <app> <out> <football|basketball>
import { mkdirSync } from "node:fs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const { webkit } = await import(process.env["PW"]!);
const [app, out, sport] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const foot = sport === "football";
const srv = Bun.spawn(["bun", "x", "vite", "--config", foot ? "scripts/film/vite.mac.config.ts" : "scripts/gameday/arcade-play.config.ts", "--port", "5277", "--strictPort", "--host", "127.0.0.1"], { cwd: app, stdout: "inherit", stderr: "inherit" });
const home = `http://127.0.0.1:5277/`;
for (let n = 0; n < 120; n++) { if (await fetch(home + (foot ? "def.html" : "takeover-look.html")).then((r) => r.ok, () => false)) break; await Bun.sleep(1000); }
const WHAT: [string, string][] = foot
  ? [["def", "pos=LB&take=hot.blitz&g=1"], ["def", "pos=LB&take=hot.thump&g=1"], ["def", "pos=CB&take=hot.zone&g=1"], ["def", "pos=EDGE&take=hot.pow&g=1"], ["rec", "pos=WR&take=hot.route&g=11&k=2"], ["rec", "pos=WR&take=hot.yac&g=11&k=2"]]
  : [["takeover-look", "id=sig.downhill&pos=SG"], ["takeover-look", "id=pure.fin&pos=PF"], ["takeover-look", "id=pure.sht&pos=SG"], ["takeover-look", "id=hot.ply&pos=PG"], ["takeover-look", "id=hot.def&pos=C"], ["takeover-look", "id=pure.reb&pos=C"]];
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
const b = await webkit.launch({ headless: true });
for (const [page, query] of WHAT) {
  const name = query.replace(/^(pos=\w+&take=|id=)/, "").replace(/[&=].*$/, "");
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(hook);
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => errs.push("PAGE DIED"));
  try {
    await p.goto(`${home}${page}.html?arcade=1&${query}`, { timeout: 200000 });
    const began = Date.now();
    let shots = 0, last = 0, moments = 0, bad = 0, big = 0, read = 0, steps = 0;
    while (Date.now() - began < 240000 && shots < 5) {
      const s = await p.evaluate((foot: boolean) => {
        const w = window as any;
        if (foot) { w.__on = true; w.__pic = 0; w.__tick?.(); }
        else [...document.querySelectorAll("button")].find((x) => /^(tip ?off|kick ?off|ready|start|got it|continue)/i.test(x.innerText.trim()))?.click();
        return { steps: w.__steps ?? 0, mark: !!w.__stage?.marks?.showing, lit: (w.__sim?.sigLeft ?? 0) > 0, moments: w.__moments ?? 0 };
      }, foot).catch(() => null);
      if (s) steps = s.steps;
      // (Football: while its mark shows. Basketball: while the takeover is lit, and at once on each of its moments.)
      const now = Date.now(), want = s && (foot ? s.mark && now - last > 900 : s.lit && (s.moments > moments || now - last > 4000));
      if (s && want) {
        moments = s.moments;
        await p.evaluate(() => { const w = window as any; w.__seenDots = { read: 0, bad: 0, big: 0 }; w.__count = true; });
        await p.waitForTimeout(120);
        const d = await p.evaluate(() => { const w = window as any; w.__count = false; return w.__seenDots; });
        await p.screenshot({ path: `${out}/${name}-${++shots}.png`, scale: "css", timeout: 60000 });
        read += d.read; bad = Math.max(bad, d.bad); big = Math.max(big, d.big); last = Date.now();
      }
      await p.waitForTimeout(150);
    }
    if (!shots) await p.screenshot({ path: `${out}/${name}-none.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    console.log(`SUMMARY take ${sport} ${name}: ${shots ? `picture seen, ${shots} shots after ${((Date.now() - began) / 1000).toFixed(0)} s` : `PICTURE NEVER SEEN (game steps ${steps})`}; ${read ? `bad or endless dots ${bad}, 8 times white or more ${big} (worst of ${read} reads)` : "dots NOT MEASURED"}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : " no errors"}`);
  } catch (e: any) {
    console.log(`SUMMARY take ${sport} ${name}: FAILED ${String(e.message).slice(0, 200)}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await p.screenshot({ path: `${out}/${name}-failed.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  }
  await c.close();
}
await b.close().catch(() => undefined); srv.kill(); process.exit(0);
