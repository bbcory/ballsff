// Game starts, three versions taking turns (A live, B the new one, C the new one with the player portions off): from opening the game's address
// until a call button can be pressed (nothing over it), and the longest stop meanwhile. Six each, one uncounted before them.
//   PW=<playwright> bun gamestarts.ts <builtA> <pubA> <builtB> <pubB> <builtC> <pubC> <out>     (built: folders career/ and play/)
import { mkdirSync, existsSync, statSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const [aB, aP, bB, bP, cB, cP, out] = process.argv.slice(2);
mkdirSync(out!, { recursive: true });
const serve = (dirs: string[]) => Bun.serve({ port: 0, hostname: "127.0.0.1", idleTimeout: 120, async fetch(req) { const p = decodeURIComponent(new URL(req.url).pathname); for (const d of dirs) if (existsSync(d + p) && statSync(d + p).isFile()) return new Response(Bun.file(d + p)); return new Response("", { status: 404 }); } });
const V = { A: [serve([`${aB}/career`, aP!]), serve([`${aB}/play`, aP!])], B: [serve([`${bB}/career`, bP!]), serve([`${bB}/play`, bP!])], C: [serve([`${cB}/career`, cP!]), serve([`${cB}/play`, cP!])] } as const;
const KINDS = [["football franchise", 1, "arcade-play.html?arcade=1&go=franchise"], ["football career", 0, "career.html?arcade=1&go=game&sport=nfl"], ["basketball franchise", 0, "career.html?arcade=1&go=cpu&sport=nba"], ["basketball career", 0, "career.html?arcade=1&go=game&sport=nba"]] as const;
async function start(v: keyof typeof V, kind: (typeof KINDS)[number], n: number) {
  const b = await webkit.launch({ headless: true });
  try {
    const c = await b.newContext({ viewport: { width: 874, height: 402 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, serviceWorkers: "block" });
    await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
    await c.addInitScript({ content: `try { localStorage.setItem("bb-arcade","1"); localStorage.setItem("bb-career-toured","1"); localStorage.setItem("bb-career-intro","012345"); localStorage.removeItem("bb-field-look-2"); } catch (e) {} window.STILL = 0; (function () { var last = performance.now(); function t() { var n = performance.now(); if (n - last > window.STILL) window.STILL = n - last; last = n; requestAnimationFrame(t); } requestAnimationFrame(t); })();` });
    const p = await c.newPage(), errs: string[] = [];
    p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 140)));
    const t0 = Date.now();
    await p.goto(`http://127.0.0.1:${V[v][kind[1]]!.port}/${kind[2]}`, { timeout: 200000 });
    let ready = 0, what = "";
    while (!ready && Date.now() - t0 < 150000) {
      what = await p.evaluate(`(function () { var W = /^(deuce|ready|again|kick ?off|tip ?off|got it|next|snap|hike|man|two-man|blitz|cover|zone|inside|outside|quick|deep|screen|slant|mesh|verts|four verts|run|sim|skip|pause|leave|shoot|pass)\\b/i; for (var e of document.querySelectorAll("button")) { if (!e.offsetParent || e.disabled) continue; var t = (e.getAttribute("aria-label") || e.innerText || "").replace(/\\s+/g, " ").trim(); if (!W.test(t)) continue; var r = e.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (at && (at === e || e.contains(at)) && document.querySelector("canvas")) return t.slice(0, 30); } return ""; })()`).catch(() => "") as string;
      if (what) ready = Date.now() - t0; else await p.waitForTimeout(100);
    }
    const still = Math.round((await p.evaluate("window.STILL")) as number);
    if (n === 1) await p.screenshot({ path: `${out}/${kind[0].replace(/ /g, "-")}-${v}.png`, scale: "css", timeout: 60000 }).catch(() => undefined);
    console.log(`SUMMARY start ${kind[0]} ${v} ${n}: usable ${ready || "NEVER"} ms ("${what}"), longest stop ${still} ms${errs.length ? " ERR " + errs[0] : ""}`);
    return ready;
  } catch (e: any) { console.log(`SUMMARY start ${kind[0]} ${v} ${n} FAILED: ${String(e.message).slice(0, 200)}`); return 0; } finally { await b.close().catch(() => undefined); }
}
for (const kind of KINDS) {
  const got: Record<string, number[]> = { A: [], B: [], C: [] };
  for (let n = 0; n <= 6; n++) for (const v of ["A", "B", "C"] as const) {
    let ms = await start(v, kind, n);
    if (!ms) ms = await start(v, kind, n);
    if (n && ms) got[v]!.push(ms);
  }
  const med = (v: number[]) => { const o = [...v].sort((x, y) => x - y); return o.length ? (o[(o.length - 1) >> 1]! + o[o.length >> 1]!) / 2 : 0; };
  const a = med(got["A"]!), b = med(got["B"]!), c = med(got["C"]!);
  console.log(`SUMMARY start ${kind[0]} MEDIANS: A live ${a.toFixed(0)}, B new ${b.toFixed(0)}, C portions off ${c.toFixed(0)} ms; B behind C ${(b - c).toFixed(0)} (limit 300), B behind A ${(b - a).toFixed(0)} (limit 500); starts counted ${got["A"]!.length}/${got["B"]!.length}/${got["C"]!.length}`);
}
process.exit(0);
