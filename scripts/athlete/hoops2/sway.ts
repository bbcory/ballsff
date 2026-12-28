// Cloth and hair that lag (athlete/sway.ts), without and with, in one and the same game: two courts fed step by step from one sim.
//   sway.html?find=1&seed=3                      where in a game he runs, stops hard, dunks and lays it up (steps)
//   sway.html?at=1200,1500&who=3,4               stills: game's camera and close, before over after -> POST 5480/still-<step>.jpg
//   sway.html?film=1200&secs=3[&close=4]         a film, 30 pictures a second: before left, after right (&one=1: only after) -> 5480/f00001.jpg
//   sway.html?cost=1                             what it costs: ten men, rounds of off and on by turns, the graphics chip waited for
// &clothes=1 puts everybody in street clothes. &place=cage|gym|shore plays on that court. &hair=4:longdreads gives one of them long hair. &hz=60
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { SWAY } from "@/components/rebuild/athlete/sway";
import { street } from "@/components/rebuild/athlete/arcade";
import { FITS } from "@/components/park/clothes/fits";
import { gearOfOutfit, loadStreet, piecesOf, type Outfit } from "@/components/park/clothes/wear";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { setParkCourt } from "@/lib/park/court";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
(globalThis as Any).ARCADE_STILL = true;
const say = (s: string) => console.log(`says: ${s}`);
if (q.get("place")) setParkCourt(q.get("place") as Any, false, { name: "Pops", ab: "SUN", c: "#c9772b", c2: "#f4e3c1" });
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
if (q.has("clothes")) {
  // (Everybody in street clothes that hang: tee, tank, hoodie, vest, with shorts and a chain.)
  const tops = ["tee", "tank", "hoodie", "vest", "tee"] as const, of = (id: string): Outfit => { const k = [...id].reduce((t, c) => t + c.charCodeAt(0), 0); return { ...FITS[k % FITS.length]!.o, topX: undefined, top: tops[k % 5]!, low: "shorts", chain: "gold", number: false } as Outfit; };
  await Promise.all(([1, 2] as const).map((l) => (loadStreet as Any)(l)));
  street.of = (id) => gearOfOutfit(of(id)); void piecesOf;
}
const data = await (await fetch("/rebuild-data/nba.v1.json")).json(), POS = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const W = 844, H = 390, kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as Any;
const make = () => dressed(new HoopSim({ seed: num("seed", 3), off: [], teams: [ros(num("home", 12)), ros(num("away", 7))], mode: "game", quarter: 6, human: [false, false], arcade: { flow: true, plays: true, stunts: true } } as Any) as Any);
/** &hair=4:longdreads,0:dreads: somebody on the floor with other hair than his own. */
const dressed = (s: Any) => ((q.get("hair") ?? "").split(",").filter(Boolean).forEach((h) => { const [i, style] = h.split(":"), pl = s.ents[Number(i)].pl; pl.look = { ...pl.look, hair: { style, color: "#17120f" } }; }), s);
const send = async (name: string, cv: HTMLCanvasElement, k = 0.93) => void (await fetch(`http://127.0.0.1:5480/${name}.jpg`, { method: "POST", body: await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!), "image/jpeg", k)) }));
const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const eye = new THREE.PerspectiveCamera(28, 1, 0.3, 400);

function court(on: boolean, px = 2): { c: Any; cv: HTMLCanvasElement } {
  SWAY.value = on ? 1 : 0;
  const cv = document.createElement("canvas"), c = new Court3D(cv, kits[0], kits[1]) as Any;
  c.renderer.setPixelRatio(px);
  c.resize(W, H, px);
  return { c, cv };
}
/** One picture of a court, with the switch as that court was made. */
const frame = (o: { c: Any }, on: boolean, s: Any, dt: number, draw: boolean) => ((SWAY.value = on ? 1 : 0), o.c.frame(s, kits, dt, s.handler()?.i ?? 0, draw));
/** The same moment from near, from where the game's camera is. */
function near(o: { c: Any }, on: boolean, i: number, tall = 7.4) {
  SWAY.value = on ? 1 : 0;
  const c = o.c, p = c.rigs[i].root.position as THREE.Vector3, d = c.cam.position.clone().sub(p).setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), num("turn", 0.5)), y = p.y + 3;
  eye.aspect = W / H; eye.position.set(p.x + d.x * 20, y + 2.5, p.z + d.z * 20); eye.fov = tall * 2.6; eye.lookAt(p.x, y, p.z); eye.updateProjectionMatrix();
  c.renderer.setRenderTarget(null); c.renderer.render(c.scene, eye);
}

if (q.has("find")) {
  const s = make(); let seen = 0; const was: number[] = [], out: string[] = [];
  while (s.n < num("to", 6000) && s.phase !== "final") {
    s.step();
    for (; seen < s.events.length; seen++) { const e = s.events[seen]; if (e.k === "gather" && (e.kind === "dunk" || e.kind === "layup")) out.push(`${s.n} ${e.kind} ${e.e}`); }
    if (s.phase === "live") s.ents.forEach((e: Any, i: number) => { const v = Math.hypot(e.vx, e.vy); was[i] ??= v; if (s.n % 12 === 0) { if (was[i]! > 15 && v < 5) out.push(`${s.n} stop ${i} ${was[i]!.toFixed(0)}>${v.toFixed(0)}`); if (v > 14 && s.n % 60 === 0) out.push(`${s.n} run ${i} ${v.toFixed(0)}`); was[i] = v; } });
  }
  const h = court(true); const t = make(); frame(h, true, t, 1 / 60, false);
  say(`hair: ${h.c.rigs.map((r: Any, i: number) => { const a = r.sway && (h.c.scene, r.root.getObjectByProperty("isSkinnedMesh", true)); void a; let n = 0; r.root.traverse((m: Any) => { const w = m.geometry?.getAttribute?.("aSway"); if (w) for (let k = 0; k < w.count; k++) n += w.getW(k) > 0.4 ? 1 : 0; }); return `${i}:${t.ents[i].pl.n}:${n}`; }).join(" ")}`);
  for (let i = 0; i < out.length; i += 40) say(out.slice(i, i + 40).join(" | "));
} else if (q.has("cost")) {
  const o = court(true, 2), s = make(), gl = o.c.renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4), all: number[][] = [[], []], cpu: number[][] = [[], []];
  for (let k = 0; k < 400; k++) { s.step(); o.c.events(s, []); frame(o, true, s, 1 / 60, k > 380); }
  await new Promise((ok) => setTimeout(ok, 4000));
  // (The switch as a number leaves the paint in: the real "before" is a court made without it.)
  const b = court(false, 2); for (let k = 0; k < 30; k++) frame(b, false, s, 1 / 60, k > 10);
  const g2 = b.c.renderer.getContext() as WebGL2RenderingContext;
  for (let r = 0; r < num("rounds", 9); r++) for (const on of r % 2 ? [1, 0] : [0, 1]) {
    const x = on ? o : b, G = on ? gl : g2, ms: number[] = [], c: number[] = [];
    for (let k = 0; k < 60; k++) { s.step(); const t = performance.now(); frame(x, !!on, s, 1 / 60, true); c.push(performance.now() - t); G.readPixels(0, 0, 1, 1, G.RGBA, G.UNSIGNED_BYTE, px); ms.push(performance.now() - t); if (k % 20 === 0) await new Promise((ok) => setTimeout(ok)); }
    const mid = (a: number[]) => a.sort((p, n) => p - n)[a.length >> 1]!; all[on]!.push(mid(ms)); cpu[on]!.push(mid(c));
  }
  const mid = (a: number[]) => [...a].sort((p, n) => p - n)[a.length >> 1]!.toFixed(2);
  // The part of it that is worked out here and not on the graphics chip.
  const t = performance.now(); for (let k = 0; k < 2000; k++) for (const r of o.c.rigs) r.sway.step(1 / 60); const own = (performance.now() - t) / 2000;
  say(`whole picture: before ${mid(all[0]!)} ms, after ${mid(all[1]!)} ms; on the processor ${mid(cpu[0]!)} / ${mid(cpu[1]!)}; the springs of ten men ${own.toFixed(3)} ms; rounds before ${all[0]!.map((n) => n.toFixed(2)).join(" ")} after ${all[1]!.map((n) => n.toFixed(2)).join(" ")}; draws ${b.c.renderer.info.render.calls} / ${o.c.renderer.info.render.calls}, programs ${b.c.renderer.info.programs.length} / ${o.c.renderer.info.programs.length}`);
} else {
  const both = [court(false), court(true)], s = make(), hz = num("hz", 60), at = (q.get("at") ?? "").split(",").filter(Boolean).map(Number), who = (q.get("who") ?? "").split(",").map(Number);
  const film = num("film", -1), secs = num("secs", 3), close = q.has("close") ? num("close", 0) : -1, one = q.has("one"), end = film >= 0 ? film + secs * 60 : Math.max(...at) + 1;
  const first = (film >= 0 ? film : Math.min(...at)) - 240, k = 60 / hz; let seen = 0, n = 0;
  const sheet = canvas(1, 1);
  for (const [i, o] of both.entries()) frame(o, !!i, s, 1 / hz, false);
  await new Promise((ok) => setTimeout(ok, 1500));
  while (s.n < end) {
    s.step(); const fresh = s.events.slice(seen); seen = s.events.length;
    for (const [i, o] of both.entries()) { SWAY.value = i; o.c.events(s, fresh); }
    if (s.n < first || s.n % k) continue;
    const still = at.indexOf(s.n), shows = film >= 0 && s.n >= film && s.n % 2 === 0;
    for (const [i, o] of both.entries()) frame(o, !!i, s, 1 / hz, still >= 0 || shows);
    if (still >= 0) {
      const w = who[still] ?? s.handler()?.i ?? 0, out = canvas(W * 2, H * 4), x = out.getContext("2d")!; x.font = "26px sans-serif"; x.fillStyle = "#fff";
      // (The game's own picture cut out round him, at the phone's own points, and him from near.)
      for (const [i, o] of both.entries()) {
        frame(o, !!i, s, 0, true); x.drawImage(o.cv, 0, 0, o.cv.width, o.cv.height, i * W, 0, W, H);
        const v = o.c.rigs[w].root.position.clone().setY(3.4).project(o.c.cam), S = o.cv.width / W, cx = ((v.x + 1) / 2) * W, cy = ((1 - v.y) / 2) * H, cw = 260, ch = (cw * H) / W;
        x.drawImage(o.cv, (cx - cw / 2) * S, (cy - ch / 2) * S, cw * S, ch * S, i * W, H, W, H);
        near(o, !!i, w); x.drawImage(o.cv, o.cv.width / 4, 0, o.cv.width / 2, o.cv.height, i * W, H * 2, W, H * 2);
        x.fillText(i ? "after" : "before", i * W + 12, 30);
      }
      await send(`still-${s.n}-${w}`, out);
    }
    if (shows) {
      const N = one ? 1 : 2, out = canvas(one ? W * 2 : W * 2, one ? H * 2 : close >= 0 ? 780 : H), x = out.getContext("2d")!; x.font = "22px sans-serif"; x.fillStyle = "#fff";
      for (const [i, o] of both.entries()) {
        if (one && !i) continue;
        if (close >= 0) { near(o, !!i, close); x.drawImage(o.cv, o.cv.width / 4, 0, o.cv.width / 2, o.cv.height, i * W, 0, 844, 780); }
        else x.drawImage(o.cv, 0, 0, o.cv.width, o.cv.height, one ? 0 : i * W, 0, (W * 2) / N, one ? H * 2 : H);
        if (!one) x.fillText(i ? "after" : "before", i * W + 12, 28);
      }
      if (!q.has("sheet")) await send(`f${String(n++).padStart(5, "0")}`, out);
      else if ((s.n - film) % num("sheet", 6) === 0) {
        // (One picture of many: every so many steps, before over after, eight across.)
        const c = n % 8, r = Math.floor(n / 8), w = 240, h = 300; sheet.width ||= 1; if (!n) (sheet.width = w * 8), (sheet.height = h * 2 * Math.ceil(((secs * 60) / num("sheet", 6) + 1) / 8));
        for (const i of [0, 1]) sheet.getContext("2d")!.drawImage(out, i * W + 422 - 300, 15, 600, 750, c * w, (r * 2 + i) * h, w, h);
        n++;
      }
    }
  }
  if (q.has("sheet")) await send(`sheet-${film}`, sheet);
}
document.title = "done";
