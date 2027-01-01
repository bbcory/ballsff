// City planner's two recipes: buying the drip shop's tee, and the barrier at Coral. Served by scripts/city/hoops-serve.ts on 5396.   PW=<playwright> bun citycheck.ts <out>
import { mkdirSync } from "node:fs";
const { webkit } = await import(process.env["PW"]!);
const out = process.argv[2]!; mkdirSync(out, { recursive: true });
const A = "http://127.0.0.1:5396/town.html?hour=day&walk=1&fit=1";
async function open(tag: string, url: string, before?: (p: any) => Promise<void>) {
  const b = await webkit.launch({ headless: true });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await c.route("**/*", (r: any) => { const u = new URL(r.request().url()); return u.hostname === "127.0.0.1" || u.protocol === "data:" || u.protocol === "blob:" ? r.continue() : r.abort(); });
  await c.addInitScript(() => { if (!localStorage.getItem("bb.city.coins")) localStorage.setItem("bb.city.coins", JSON.stringify({ coins: 200, day: 0, did: [], won: false, met: [], owned: [] })); });
  const p = await c.newPage(), errs: string[] = [];
  p.on("pageerror", (e: any) => errs.push(e.message.slice(0, 160)));
  if (before) await before(p);
  await p.goto(url, { timeout: 300000 });
  await p.waitForFunction(() => document.title === "done", null, { timeout: 300000 });
  const shot = (n: string) => p.screenshot({ path: `${out}/${tag}-${n}.png`, scale: "css", timeout: 90000 }).catch(() => undefined);
  const hold = async (key: string, ms: number) => { await p.keyboard.down(key); await p.waitForTimeout(ms); await p.keyboard.up(key); };
  return { b, p, errs, shot, hold };
}
const put = (p: any, who: string, o: object) => p.evaluate(([who, o]: any) => Object.assign((window as any)[who], o), [who, o]);
const where = (p: any) => p.evaluate(() => { const w = (window as any).WALK; return { x: +w.x.toFixed(1), z: +w.z.toFixed(1) }; });
try {
  const { b, p, errs, shot, hold } = await open("tee", A);
  await p.waitForTimeout(8000);
  let inside = false;
  await put(p, "WALK", { x: -21.2, z: -39.35 });
  for (const k of ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"]) { await hold(k, 900); await p.waitForTimeout(3000); const w = await where(p); if (Math.abs(w.x) < 11 && w.z < 1.3 && w.z > -18) { inside = true; break; } await put(p, "WALK", { x: -21.2, z: -39.35 }); await p.waitForTimeout(500); }
  await shot("1-shop");
  if (inside) { await p.waitForTimeout(4000); await put(p, "WALK", { x: -7.6, z: -7 }); await p.waitForTimeout(6000); }
  const tee = p.locator("button:visible").filter({ hasText: /First Drop tee/i }).first();
  const tapped = await tee.click({ timeout: 20000 }).then(() => true, () => false);
  const buy = p.locator("button:visible").filter({ hasText: /Buy for 120/i }).first();
  const offered = await buy.waitFor({ timeout: 30000 }).then(() => true, () => false);
  await shot("2-offered");
  if (offered) await buy.click({ timeout: 10000 }).catch(() => undefined);
  await p.waitForTimeout(4000); await shot("3-bought");
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("bb.city.coins") || "{}"));
  console.log(`SUMMARY tee: inside shop ${inside}; tee tapped ${tapped}; Buy for 120 shown ${offered}; coins after ${kept.coins}; owned ${JSON.stringify(kept.owned).slice(0, 80)}; ${errs.length ? "ERR " + errs[0] : "no errors"}`);
  await b.close();
} catch (e: any) { console.log(`SUMMARY tee FAILED: ${String(e.message).slice(0, 200)}`); }
try {
  const { b, p, errs, shot } = await open("barrier", A + "&place=street");
  await put(p, "WALK_HOOPS", { x: 0, z: 22, yaw: Math.PI, eye: Math.PI, heading: Math.PI });
  const st = () => p.evaluate(() => ({ at: (window as any).TOWN?.town?.at, z: +(window as any).WALK_HOOPS?.z?.toFixed(1), words: /one moment/i.test(document.body.innerText) }));
  let words = false, stop = 0, lifted = false;
  await p.keyboard.down("ArrowDown");
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(500); const s = await st(); words ||= s.words; stop = s.z; }
  await shot("1-stopped");
  // (The key stays down: the pole lifts when Coral stands and he walks on.)
  for (let i = 0; i < 180 && !lifted; i++) { await p.waitForTimeout(1000); const s = await st(); words ||= s.words; lifted = s.at !== "hoops" || s.z > stop + 3; }
  await shot("2-after"); await p.keyboard.up("ArrowDown");
  console.log(`SUMMARY barrier: held him at z ${stop}; lifted and walked on ${lifted} (now on ${(await st()).at}); "one moment" seen ${words}; ${errs.length ? "ERR " + errs[0] : "no errors"}`);
  await b.close();
} catch (e: any) { console.log(`SUMMARY barrier FAILED: ${String(e.message).slice(0, 200)}`); }
process.exit(0);
