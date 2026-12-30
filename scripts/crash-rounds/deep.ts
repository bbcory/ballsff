// The three deep takeovers on their staged page (deep3/, Football catch's), five moments each, upright; before the glow, the
// dots that are no numbers or endless are counted.   PW=<playwright> bun deep.ts <app> <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [app, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const srv = Bun.spawn(["bun", "x", "vite", "--config", "scripts/athlete/park/park.config.ts", "--port", "5261", "--strictPort", "--host", "127.0.0.1"], { cwd: app, stdout: "inherit", stderr: "inherit" });
for (let n = 0; n < 120; n++) { if (await fetch("http://127.0.0.1:5261/park/deep3.html").then((r) => r.ok, () => false)) break; await Bun.sleep(1000); }
const b = await webkit.launch({ headless: true });
// (Every buffer of fractions that is resolved or left while `__count` is on is read back.)
const hook = () => {
  const G = WebGL2RenderingContext.prototype as any, w = window as any;
  w.__seen = { read: 0, bad: 0, big: 0, top: 0, size: "" };
  const look = (gl: any, fb: any, W: number, H: number) => {
    const was = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    if (gl.getFramebufferAttachmentParameter(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE) !== gl.NONE && gl.getFramebufferAttachmentParameter(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE) === gl.FLOAT && W * H > 100000) {
      const buf = new Float32Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, buf);
      if (!gl.getError()) {
        const S = w.__seen; S.read++; S.size = W + "x" + H;
        let bad = 0, big = 0;
        for (let i = 0; i < buf.length; i += 4) { let n = false, g = false; for (let k = 0; k < 3; k++) { const v = buf[i + k]!; if (!Number.isFinite(v)) n = true; else { if (v >= 8) g = true; if (v > S.top) S.top = v; } } if (n) bad++; else if (g) big++; }
        S.bad = Math.max(S.bad, bad); S.big = Math.max(S.big, big);
      }
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, was);
  };
  const blit = G.blitFramebuffer;
  G.blitFramebuffer = function (...a: any[]) { blit.apply(this, a); if (w.__count) look(this, this.getParameter(this.DRAW_FRAMEBUFFER_BINDING), Math.abs(a[6] - a[4]), Math.abs(a[7] - a[5])); };
};
for (const what of ["rocket"]) {
  const c = await b.newContext({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(hook);
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  p.on("crash", () => errs.push("PAGE DIED"));
  try {
    await p.goto(`http://127.0.0.1:5261/park/deep3.html?take=${what}`, { timeout: 200000 });
    await p.waitForFunction(() => document.title === "up", null, { timeout: 180000 });
    await p.waitForTimeout(2000);
    await p.evaluate(() => (window as any).go());
    // (The streak flies on in slow motion: pictures at about 0, 0.7, 1.4 and 2.1 s after it is up, the dots read from each as it goes.)
    await p.waitForFunction(() => document.title === "seen", null, { timeout: 120000, polling: 50 });
    const began = Date.now();
    for (let i = 0; i < 4; i++) {
      await p.waitForTimeout(Math.max(0, i * 700 - (Date.now() - began)));
      await p.evaluate(() => { const w = window as any; w.__seen = { read: 0, bad: 0, big: 0, top: 0, size: "" }; w.__count = true; });
      await p.waitForTimeout(150);
      const s = await p.evaluate(() => { const w = window as any; w.__count = false; return w.__seen; });
      const at = Date.now() - began;
      await p.screenshot({ path: `${out}/${what}-${i + 1}.png`, scale: "device", timeout: 60000 });
      console.log(`SUMMARY ${what} ${i + 1} at ${at} ms: ${s.read ? `buffers read ${s.read} (${s.size}), bad or endless dots ${s.bad}, 8 times white or more ${s.big}, brightest ${s.top.toFixed(1)}` : "NOT MEASURED"}${errs.length ? " ERR " + errs[0] : ""}`);
    }
  } catch (e: any) {
    console.log(`SUMMARY ${what}: FAILED ${String(e.message).slice(0, 200)}${errs.length ? " ERR " + errs.slice(0, 2).join(" | ") : ""}`);
    await p.screenshot({ path: `${out}/${what}-failed.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
  }
  await c.close();
}
await b.close().catch(() => undefined); srv.kill(); process.exit(0);
