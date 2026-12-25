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
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
const q = new URLSearchParams(location.search);
const [W, H, D] = [Number(q.get("w") ?? 844), Number(q.get("h") ?? 390), Number(q.get("d") ?? 2)];
const tall = H > W;
const tag = q.get("tag") ?? "x";
(globalThis as any).__KEEP = true;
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
interface Shot { sim: () => any; until?: (s: any) => boolean; extra?: number; onD?: boolean; cam?: any; snap?: boolean; toGo?: number }
const shots: Record<string, Shot> = {
  pre: { sim: () => make(false, 0, 7, 40) },
  pocket: { sim: () => make(false, 2, 7, 40), until: (s) => s.t > 1.5 },
  air: { sim: () => make(false, 2, 7, 35), until: (s) => s.phase === "air" && s.ball.air.t / s.ball.air.dur > 0.6 },
  open: { sim: () => find(40, (s) => s.result.yards > 14), until: (s) => s.phase === "run" && s.ball.y > 8 },
  goal: { sim: () => find(88, (s) => s.result.td), until: (s) => s.phase === "run" && s.ball.y > 4, toGo: 0 },
  redzone: { sim: () => make(false, 0, 7, 86) },
  own: { sim: () => make(false, 0, 7, 6) },
  td: { sim: () => find(93, (s) => s.result.td), until: (s) => !!s.result, extra: 50, toGo: 0 },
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
    for (const e of ev) fx.on(e, sim, kit);
    st.events(sim, ev);
    fx.step(1 / 60, sim);
    st.aim({ ...cam(sim, onD), ...o.cam }, 1 / 60, snap);
    st.frame(sim, kit, over, 1 / 60);
  };
  for (let i = 0; i < 40; i++) step(i === 0);
  if (o.until && !o.until(sim)) {
    sim.snap();
    for (let i = 0; i < 1500 && !o.until(sim); i++) (sim.phase === "run" && sim.o.play.kind === "pass" ? cpuCarry(sim) : botStep(sim), sim.step(), step());
    for (let i = 0; i < (o.extra ?? 0); i++) (sim.step(), step());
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
(window as any).bench = { st, shoot, time, costs, shots };
document.title = "done";
