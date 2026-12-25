// The same seven moments, for putting an old look beside a new one: look.html?tier=0
// (serve an older copy of the app with OLD=<path>, see vite.config.ts). window.shoot(name) draws one and gives back a picture.
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { heroReady, loadHero } from "@/components/rebuild/athlete/hero";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, PlaySim } from "@/lib/rebuild/play/sim";
const q = new URLSearchParams(location.search);
(globalThis as any).__KEEP = true;
if (q.get("tier")) (globalThis as any).__LOOK = Number(q.get("tier"));
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
const save = (newSave as any)(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const [W, H, D] = [Number(q.get("w") ?? 844), Number(q.get("h") ?? 390), Number(q.get("d") ?? 2)];
const cv = document.getElementById("g") as HTMLCanvasElement;
cv.style.width = `${W}px`;
const st = new Stage(cv) as any;
st.resize(W, H, D);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as any;
const make = (run: boolean, p: number, seed: number, los: number) => new PlaySim({ off: L(6), def: L(20), play: (run ? RUN_PLAYS : PASS_PLAYS)[p]!, look: "zone", los, rng: makeRng(seed) } as any) as any;
type Want = Record<string, unknown>;
const mid = 20;
interface Shot { sim: () => any; until: (s: any) => boolean; extra?: number; cam: (s: any) => Want }
const td = () => {
  for (let k = 0; k < 400; k++) {
    const s = make(true, k % 12, k, 93);
    s.snap();
    for (let i = 0; i < 1200 && !s.result; i++) (botStep(s), s.step());
    if (s.result?.td) return make(true, k % 12, k, 93);
  }
  return make(true, 0, 1, 93);
};
const long = () => {
  for (let k = 0; k < 400; k++) {
    const s = make(true, k % 12, k, 40);
    s.snap();
    for (let i = 0; i < 1200 && !s.result; i++) (botStep(s), s.step());
    if (s.result.yards > 14) return make(true, k % 12, k, 40);
  }
  return make(true, 0, 1, 40);
};
const cam = (o: Want) => ({ ahead: 0, flip: false, lift: 0, speed: 99, ...o });
const shots: Record<string, Shot> = {
  "1-line": { sim: () => make(false, 0, 7, 40), until: () => true, cam: () => cam({ fx: mid, fy: -5, back: 13.5, height: 8.6, ahead: 13 }) },
  "2-pocket": { sim: () => make(false, 2, 7, 40), until: (s) => s.t > 1.5, cam: (s) => cam({ fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9 }) },
  "3-run": { sim: long, until: (s) => s.phase === "run" && s.ball.y > 6, cam: (s) => cam({ fx: s.ball.x, fy: s.ball.y, back: 10, height: 6.4, ahead: 7, pan: 0.8 }) },
  "4-touchdown": { sim: td, until: (s) => !!s.result, extra: 40, cam: (s) => cam({ fx: s.ball.x, fy: s.ball.y, back: 10.5, height: 2.4, lookUp: 2.4, orbit: Math.PI + 0.5 }) },
  "5-replay": { sim: long, until: (s) => s.phase === "run" && s.ball.y > 3, cam: (s) => cam({ fx: s.ball.x, fy: s.ball.y, back: 11, height: 4.2, orbit: 0.8 }) },
  "6-close": { sim: long, until: (s) => s.phase === "run" && s.ball.y > 9, cam: (s) => cam({ fx: s.ball.x, fy: s.ball.y, back: 5.2, height: 2.3, lookUp: 1.9, orbit: 2.5 }) },
  "7-stadium": { sim: () => make(false, 0, 7, 20), until: () => true, cam: () => cam({ fx: mid, fy: -4, back: 13.5 * 1.45, height: 8.6 * 1.7, ahead: 26, orbit: 0.22 }) },
};
let clock = 0;
(window as any).shoot = async (name: string) => {
  const o = shots[name]!;
  const sim = o.sim();
  // Only the last frame is drawn; the ones before it just let the bodies move.
  const eye = st.look ?? st.composer;
  const draw = eye.render.bind(eye);
  eye.render = () => undefined;
  const step = (snap = false) => {
    clock += 1 / 60;
    st.events(sim, sim.events.splice(0));
    st.aim({ ...o.cam(sim) }, 1 / 60, snap);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true }, 1 / 60);
  };
  for (let i = 0; i < 30; i++) step(i === 0);
  if (!o.until(sim)) {
    sim.snap();
    for (let i = 0; i < 1500 && !o.until(sim); i++) (botStep(sim), sim.step(), step());
    for (let i = 0; i < (o.extra ?? 0); i++) (sim.step(), step());
  }
  // (A snap would clear the close-up blur these two shots are about.)
  const tight = /touchdown|close/.test(name);
  eye.render = draw;
  for (let i = 0; i < 2; i++) step(!tight);
  const info = st.look?.cost ?? { draws: 0, triangles: 0 };
  document.title = `${name} ${info.draws} ${info.triangles}`;
  return cv.toDataURL("image/png");
};
/** Milliseconds a picture takes to draw here (no graphics chip: only good for comparing one look with another). */
(window as any).time = (n = 12) => {
  const eye = st.look ?? st.composer, gl = st.renderer.getContext(), px = new Uint8Array(4);
  const sim = shots["1-line"]!.sim(), ms: number[] = [];
  for (let i = 0; i < n + 3; i++) {
    st.aim(shots["1-line"]!.cam(sim), 1 / 60, true);
    const t = performance.now();
    st.frame(sim, kit, { clock: (clock += 1 / 60), shake: 0, toGo: 10, side: "o", plain: true }, 1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (i > 2) ms.push(performance.now() - t);
  }
  return [eye.constructor.name, ms.sort((a, b) => a - b)[Math.floor(n / 2)]!.toFixed(0)];
};
(window as any).bench = { st, kit, shots, heroes: heroReady(2) };
document.title = "ready";
