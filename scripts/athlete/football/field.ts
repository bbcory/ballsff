// The field and stadium from the game's own cameras (play-field.tsx: camWide and camFor), words on top as in the game.
// football/field.html?arcade=1&w=844&h=390&d=2&tag=x&shots=pre,pocket  Pictures go to source/shots/field-<shot>-<wide|tall>-<tag>.png
import { drawOverlay3d } from "@/components/rebuild/gameday/overlay3d";
import { kickUnit } from "@/components/rebuild/gameday/kick-unit";
import { Fx } from "@/components/rebuild/gameday/draw";
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { offenseThumb } from "@/lib/rebuild/play/thumbs";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
// @ts-expect-error made by vite.lab.config.ts out of play-field.tsx
import { camFor } from "virtual:football-cam";
const q = new URLSearchParams(location.search);
const [W, H, D] = [Number(q.get("w") ?? 844), Number(q.get("h") ?? 390), Number(q.get("d") ?? 2)];
const tall = H > W;
const tag = q.get("tag") ?? "x";
(globalThis as any).__KEEP = true;
// (&rnd=1: the same chance every time, so that two runs can be laid on each other point by point.)
if (q.has("rnd")) { const r = makeRng(77); Math.random = () => r.next(); }
(globalThis as any).__HOUR = q.get("hour") ?? undefined;
(globalThis as any).__LOOK = Number(q.get("tier") ?? 0);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
await Promise.all(["700 20px Barlow", "700 20px 'Barlow Condensed'", "400 20px Bangers"].map((f) => document.fonts.load(f).catch(() => 0)));
const save = (newSave as any)(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
await stageReady();
const cv = document.getElementById("g") as HTMLCanvasElement;
const ov = document.getElementById("o") as HTMLCanvasElement;
const out = document.getElementById("c") as HTMLCanvasElement;
for (const c of [ov, out]) ((c.width = W * D), (c.height = H * D));
out.style.width = `${W}px`;
const st = new Stage(cv) as any;
st.resize(W, H, D);
const KITS: Record<string, any> = {
  blue: { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] },
  green: { oc: "#0b5c3b", oc2: "#ffffff", dc: "#e2661a", ez: "#e2661a", ezName: "Denver", own: { c: "#0b5c3b", name: "New York" }, mid: { c: "#0b5c3b", ab: "NY" }, abs: ["NY", "DEN"] },
  black: { oc: "#15171c", oc2: "#c9ced6", dc: "#0f7f8c", ez: "#15171c", ezName: "Las Vegas", own: { c: "#0f7f8c", name: "Miami" }, mid: { c: "#15171c", ab: "LV" }, abs: ["LV", "MIA"], swap: false },
  sea: { oc: "#1c2b4a", oc2: "#69be28", dc: "#c8102e", ez: "#c8102e", ezName: "Kansas", own: { c: "#1c2b4a", name: "Seattle" }, mid: { c: "#1c2b4a", ab: "SEA" }, abs: ["SEA", "KAN"] },
  red: { oc: "#c8102e", oc2: "#ffb612", dc: "#1d3f8f", ez: "#1d3f8f", ezName: "Buffalo", own: { c: "#c8102e", name: "Kansas" }, mid: { c: "#c8102e", ab: "KAN" }, abs: ["KAN", "BUF"] },
  // (The side with the ball is the visitor here: the house belongs to the other one.)
  road: { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#7a1230", ab: "WAS" }, abs: ["LA", "WAS"] },
  bare: { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" },
};
const kit = KITS[q.get("kit") ?? "blue"];
const make = (run: boolean, p: number, seed: number, los: number, more = {}) => new PlaySim({ off: L(6), def: L(20), play: (run ? RUN_PLAYS : PASS_PLAYS)[p]!, look: "zone", los, rng: makeRng(seed), ...more } as any) as any;
const land = (s: any) => (s.ball.air ? Math.max(0, Math.min(1, (s.ball.air.t / s.ball.air.dur - 0.35) / 0.55)) : 0);
/** The game's cameras, copied from play-field.tsx (they aren't exported). */
const cam = (s: any, onD: boolean): any => {
  const b = s.ball, me = onD && s.userDef ? s.byId.get(s.userDef) : undefined, pre = s.phase === "pre" || s.phase === "motion";
  let w: any;
  if (!tall) {
    if (pre) w = { fx: 26.65, fy: onD ? 9.5 : -5, back: 13.5, height: onD ? 11 : 8.6, ahead: onD ? 17 : 13, lift: onD ? 34 : 0, speed: 2.6 };
    else if (s.result?.td) w = { fx: b.x, fy: b.y, back: 10.5, height: 2.4, ahead: 0, lift: 20, speed: 4, lookUp: 2.4, orbit: Math.PI + 0.5 };
    else if (!onD) {
      if (s.phase === "live") w = { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9, lift: 0, speed: 4 };
      else if (s.phase === "air") w = { fx: b.x + (b.air.x1 - b.x) * 0.5, fy: b.y + (b.air.y1 - b.y) * 0.5 - 3, back: 12.5 - 3.5 * land(s), height: 8.6 - 2.8 * land(s), ahead: 9 - 2 * land(s), pan: 0.55 + 0.3 * land(s), lift: 0, speed: 6 };
      else if (s.phase === "run") w = { fx: b.x, fy: b.y, back: 10, height: 6.4, ahead: 7, pan: 0.55, lift: 0, speed: 6 };
      else w = { fx: b.x, fy: b.y, back: 9.5, height: 4.8, ahead: 1, pan: 0.8, lift: 0, speed: 3 };
    } else if (s.phase === "live") w = { fx: ((me?.x ?? b.x) + b.x) / 2, fy: Math.max((me?.y ?? 0) + 1, b.y + 6), back: 13.5, height: 9.4, ahead: 9, lift: 0, speed: 4 };
    else w = { fx: b.x, fy: b.y + 4, back: 13, height: 9, ahead: 8, lift: 0, speed: 6 };
  } else {
    if (pre) w = { fx: 26.65, fy: onD ? 3 : -2, back: 18, height: 27, ahead: 30, lift: 260 * 0.36 - 30, speed: 5 };
    else if (s.phase === "live") w = onD ? { fx: ((me?.x ?? b.x) + b.x) / 2, fy: Math.max((me?.y ?? 0) + 1, b.y + 5), back: 17, height: 26, ahead: 30, lift: 44, speed: 4 } : { fx: s.qb.x, fy: s.qb.y + 1, back: 17, height: 27, ahead: 30, lift: 44, speed: 4 };
    else if (s.phase === "air") w = { fx: b.x + (b.air.x1 - b.x) * 0.5, fy: b.y + (b.air.y1 - b.y) * 0.5 - 3, back: 16, height: 21, ahead: 24, lift: 0, speed: 6 };
    else if (s.phase === "run") w = { fx: b.x, fy: b.y + 1, back: 13, height: 14, ahead: 17, lift: 0, speed: 6 };
    else w = { fx: b.x, fy: b.y, back: 12.5, height: 9, ahead: 1.5, lift: -20, speed: 3 };
  }
  return { ...w, flip: onD };
};
const find = (los: number, ok: (s: any) => boolean, run = true, more = {}) => {
  for (let k = 0; k < 500; k++) {
    const s = make(run, k % (run ? 12 : 8), k, los, more);
    s.snap();
    for (let i = 0; i < 1400 && !s.result; i++) (s.phase === "run" && !run ? cpuCarry(s) : botStep(s), s.step());
    if (s.result && ok(s)) return make(run, k % (run ? 12 : 8), k, los, more);
  }
  return make(run, 0, 1, los, more);
};
/** A down of arcade football with somebody at the buttons (play/thumbs.ts) in which such an event comes; and how that one is played again. */
const pressed = (ok: (e: string) => boolean) => {
  for (let k = 0; k < 600; k++) {
    const one = () => { const s = make(k % 3 !== 2, k % (k % 3 !== 2 ? 12 : 8), k, 35 + ((k * 7) % 30), { arcade: { o: 0, d: 0 } }); s.thumb = makeRng(k + 9); return s; }, s = one();
    s.snap();
    for (let i = 0; i < 1400 && !s.result; i++) (offenseThumb(s, 0.95, s.thumb), s.step());
    if (s.events.some(ok)) return one();
  }
  throw new Error("no such down");
};
interface Shot { sim: () => any; until?: (s: any) => boolean; extra?: number; onD?: boolean; cam?: any; snap?: boolean; toGo?: number; /** The camera as play-field.tsx has it now. */ game?: boolean }
const shots: Record<string, Shot> = {
  pre: { sim: () => make(false, 0, 7, 40) },
  pocket: { sim: () => make(false, 2, 7, 40), until: (s) => s.t > 1.5 },
  air: { sim: () => make(false, 2, 7, 35), until: (s) => s.phase === "air" && s.ball.air.t / s.ball.air.dur > 0.6 },
  open: { sim: () => find(40, (s) => s.result.yards > 14), until: (s) => s.phase === "run" && s.ball.y > 8 },
  goal: { sim: () => find(88, (s) => s.result.td), until: (s) => s.phase === "run" && s.ball.y > 4, toGo: 0 },
  redzone: { sim: () => make(false, 0, 7, 86) },
  own: { sim: () => make(false, 0, 7, 6) },
  td: { sim: () => find(93, (s) => s.result.td), until: (s) => !!s.result, extra: 50, toGo: 0 },
  // What the place answers with, from the game's own camera: right at the touchdown, a sack, a man run over, a knockout; and a moment after.
  ...Object.fromEntries([0, 8, 30, 75].flatMap((n) => [
    [`atd${n}`, { sim: () => find(93, (s) => s.result.td), until: (s: any) => !!s.result, extra: n, toGo: 0, game: true }],
    [`asack${n}`, { sim: () => find(45, (s) => s.result.kind === "sack", false), until: (s: any) => !!s.result, extra: n, game: true }],
    [`atruck${n}`, { sim: () => pressed((e) => e.startsWith("ko:koTruck")), until: () => heard.startsWith("ko:koTruck"), extra: n, game: true }],
    [`ako${n}`, { sim: () => pressed((e) => e.startsWith("ko:") && !e.startsWith("ko:koTruck")), until: () => heard.startsWith("ko:") && !heard.startsWith("ko:koTruck"), extra: n, game: true }],
  ])),
  tdlate: { sim: () => find(93, (s) => s.result.td), until: (s) => !!s.result, extra: 100, toGo: 0, cam: { height: 6, back: 16, lookUp: 6, orbit: 0.5, ahead: 0 } },
  tackle: { sim: () => find(45, (s) => s.result.yards > 3 && !s.result.td), until: (s) => !!s.result, extra: 12 },
  def: { sim: () => make(false, 0, 7, 40), until: (s) => s.t > 1.2, onD: true },
  side: { sim: () => find(40, (s) => s.result.yards > 14), until: (s) => s.phase === "run" && s.ball.y > 6, cam: { back: 11, height: 4.2, ahead: 0, orbit: 0.9, lift: 0, pan: 0.8 } },
  kick: { sim: () => ({ ...kickUnit("fg", 72).sim, events: [], ents: kickUnit("fg", 72).sim.ents }), cam: { fx: 20, fy: -10, back: 11, height: 8, ahead: 40, lift: tall ? 170 : 0, orbit: 0 }, toGo: 0 },
  punt: { sim: () => ({ ...kickUnit("punt", 30).sim, events: [] }), cam: { fx: 20, fy: -6, back: 17, height: 6.5, ahead: 6, lift: 0, orbit: 0.6 }, toGo: 0 },
  intro: { sim: () => make(false, 0, 7, 30), cam: { fx: 26.65, fy: -5, back: 19.6, height: 14.6, ahead: 13, lift: 0, orbit: 0.22 } },
  bowl: { sim: () => make(false, 0, 7, 50), cam: { fx: 26.65, fy: -20, back: 44, height: 17, ahead: 40, lift: 0, orbit: 0.35, lookUp: 6 } },
};
let clock = 0;
/** The last of the big moments the game has told of. */
let heard = "";
const small: ImageBitmap[] = [];
const g = out.getContext("2d")!, oc = ov.getContext("2d")!;
const shoot = async (name: string) => {
  const o = shots[name]!, sim = o.sim(), fx = new Fx(), onD = !!o.onD;
  const eye = st.look, draw = eye.render.bind(eye);
  eye.render = () => undefined;
  const over = { clock, shake: 0, toGo: o.toGo ?? 10, side: onD ? "d" : "o", fx } as any;
  const step = (snap = false) => {
    clock += 1 / 60;
    over.clock = clock;
    const ev = sim.events.splice(0);
    for (const e of ev) if (e === "truck" || e.startsWith("ko:")) heard = e;
    for (const e of ev) fx.on(e, sim, kit);
    st.events(sim, ev);
    fx.step(1 / 60, sim);
    st.aim({ ...(o.game ? camFor(sim, onD, 0, H, !tall) : cam(sim, onD)), ...o.cam }, 1 / 60, snap);
    st.frame(sim, kit, over, 1 / 60);
  };
  heard = "";
  for (let i = 0; i < 40; i++) step(i === 0);
  if (o.until && !o.until(sim)) {
    sim.snap();
    for (let i = 0; i < 1500 && !o.until(sim); i++) (sim.thumb ? offenseThumb(sim, 0.95, sim.thumb) : sim.phase === "run" && sim.o.play.kind === "pass" ? cpuCarry(sim) : botStep(sim), sim.step(), step());
    for (let i = 0; i < (o.extra ?? 0); i++) (sim.thumb && offenseThumb(sim, 0.95, sim.thumb), sim.step(), step());
  }
  eye.render = draw;
  step();
  oc.setTransform(D, 0, 0, D, 0, 0);
  drawOverlay3d(oc, st, W, H, sim, kit, over);
  g.drawImage(cv, 0, 0, W * D, H * D);
  g.drawImage(ov, 0, 0);
  small.push(await createImageBitmap(out, { resizeWidth: W, resizeHeight: H, resizeQuality: "high" }));
  const b = await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!)));
  await fetch(`/shot?name=field-${name}-${tall ? "tall" : "wide"}-${tag}`, { method: "POST", body: b });
  return { name, ...st.look.cost };
};
/** Milliseconds one picture takes here (only good for putting one look beside another). */
const time = (name = "pre", n = 40) => {
  const gl = st.renderer.getContext(), px = new Uint8Array(4), sim = shots[name]!.sim(), ms: number[] = [];
  for (let i = 0; i < n + 10; i++) {
    clock += 1 / 60;
    st.aim(cam(sim, false), 1 / 60, true);
    const t = performance.now();
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o" }, 1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (i >= 10) ms.push(performance.now() - t);
  }
  return ms.sort((a, b) => a - b)[Math.floor(n / 2)];
};
const want = (q.get("shots") ?? "pre,pocket,open,goal,td").split(",").filter(Boolean);
const costs = [];
for (const n of want) costs.push(await shoot(n));
// All of them on one sheet.
const cols = tall ? 5 : 2, sheet = document.createElement("canvas");
sheet.width = cols * W;
sheet.height = Math.ceil(small.length / cols) * H;
small.forEach((b, i) => sheet.getContext("2d")!.drawImage(b, (i % cols) * W, Math.floor(i / cols) * H));
await fetch(`/shot?name=field-sheet-${tall ? "tall" : "wide"}-${tag}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((x) => ok(x!))) });
/**
 * Runs to the end from the game's own camera: how much of the man with the ball other men cover, worst moment first.
 * bench.runs(n, onD) -> [{ run, frame, cover, phase }]; then bench.still(run, frame, name, onD) draws that moment.
 */
const playOut = (k: number, onD: boolean, each: (s: any, f: number) => boolean | void, draws = false) => {
  const los = [20, 35, 45, 60, 75, 30][k % 6]!, sim = make(k % 4 !== 3, k % (k % 4 === 3 ? 8 : 12), k * 7 + 3, los);
  const eye = st.look, draw = eye.render.bind(eye);
  eye.render = () => undefined;
  let f = 0, over: any;
  const step = (snap = false) => {
    clock += 1 / 60;
    st.events(sim, sim.events.splice(0));
    const want = camFor(sim, onD, 0, H, !tall);
    st.aim(want, 1 / 60, snap);
    over = { clock, shake: 0, toGo: 10, side: onD ? "d" : "o" };
    st.frame(sim, kit, over, 1 / 60);
  };
  for (let i = 0; i < 20; i++) step(i === 0);
  sim.snap();
  for (let i = 0, end = 0; i < 1500 && end < 75; i++) {
    sim.phase === "run" && sim.o.play.kind === "pass" ? cpuCarry(sim) : botStep(sim);
    sim.step();
    if (sim.result) end++;
    step();
    if (each(sim, f++)) break;
  }
  eye.render = draw;
  if (draws) step();
  return over;
};
const covered = (s: any) => {
  const c = s.byId.get(s.ball.held);
  if (!c || !(s.phase === "run" || s.phase === "done" || s.phase === "ret") || s.result?.td) return -1;
  const eye = st.camera.position, V = eye.constructor, me = st.rigs.get(c.id).root.position;
  const lie = c.pose === "down";
  let hid = 0;
  const pts = [0.5, 1.2, 1.9, 2.6].flatMap((h) => [-0.5, 0, 0.5].map((x) => new V(me.x + x, lie ? Math.min(h, 0.9) : h, me.z)));
  for (const p of pts) {
    const d = p.clone().sub(eye), L = d.length();
    d.normalize();
    for (const e of s.ents) {
      if (e === c) continue;
      const r = st.rigs.get(e.id).root.position, tallNow = e.pose === "down" ? 0.8 : 2.9, big = /^(OL|DL)/.test(e.role) ? 0.95 : 0.7;
      // Closest the line of sight comes to him, on the ground, and how high it is there.
      const t = ((r.x - eye.x) * d.x + (r.z - eye.z) * d.z) / (d.x * d.x + d.z * d.z), y = eye.y + d.y * t;
      if (t > 0.5 && t < L - 0.9 && Math.hypot(eye.x + d.x * t - r.x, eye.z + d.z * t - r.z) < big && y < tallNow && y > 0) { hid++; break; }
    }
  }
  return hid / pts.length;
};
const runs = (n = 12, onD = false) => Array.from({ length: n }, (_, k) => {
  let best = { run: k, frame: -1, cover: -1, phase: "", y: 0 }, sum = 0, m = 0, bad = 0;
  playOut(k, onD, (s, f) => { const c = covered(s); if (c < 0 || (s.phase === "run" && s.ball.y < 1.5)) return; sum += c; m++; if (c > 0.5) bad++; if (c > best.cover) best = { run: k, frame: f, cover: +c.toFixed(2), phase: s.phase, y: +s.ball.y.toFixed(1) }; });
  return { ...best, play: k % 4 === 3 ? "pass" : "run", mean: +(sum / Math.max(1, m)).toFixed(2), badFrames: bad };
});
const still = async (k: number, frame: number, name: string, onD = false) => {
  let sim: any;
  const over = playOut(k, onD, (s, f) => ((sim = s), f >= frame), true);
  oc.setTransform(D, 0, 0, D, 0, 0);
  drawOverlay3d(oc, st, W, H, sim, kit, over);
  g.drawImage(cv, 0, 0, W * D, H * D);
  g.drawImage(ov, 0, 0);
  await fetch(`/shot?name=${name}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
};
(window as any).bench = { st, runs, still, shoot, time, costs, shots };
/** All the men on the field: triangles, and how many of them are hair out of a helmet (kind 20 in arcade.ts). */
const menCount = () => {
  let [men, all, hair] = [0, 0, 0];
  st.rigGroup.traverse((o: any) => {
    const k = o.isSkinnedMesh && o.visible && o.geometry.getAttribute("aK"), ix = o.geometry?.index;
    if (!k || !ix) return;
    men++;
    all += ix.count / 3;
    for (let i = 0; i < ix.count; i += 3) if (k.array[ix.array[i] * 4 + 3] === 20) hair++;
  });
  return `${men} men, ${all} of them, ${hair} hair;`;
};
(window as any).TRIS = `${menCount()} ${JSON.stringify(costs)}`;
document.title = "done";
