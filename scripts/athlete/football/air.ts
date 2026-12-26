// Free football's catch in the air, in the game's own stage and by its own rules (play/air.ts, gameday/air-men.ts): air.html?arcade=1&save=air/a[&only=0,3]
// A row a throw: a ball comes to one man, the button is pressed when the row says, ten pictures from behind and below, as the player sees it.
// window.lot says what the rules made of it, how far his nearer palm was from the ball's skin as it snapped in, and the hardest jerk of a hand.
import * as THREE from "three";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { AirMan } from "@/components/rebuild/gameday/air-men";
import { makeRng } from "@/lib/games/rng";
import { leap, type LeapKind, newAir, newMan, stepAir, throwBall } from "@/lib/rebuild/play/air";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim } from "@/lib/rebuild/play/sim";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [420, 520], g = 1 / 60, st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, eye = st.look ?? st.composer, draw = eye.render.bind(eye), HALF = 53.3 / 2;
/** `run` = how he runs before it (to his right, up the field: a thumb), `at` = where the ball is when it is there (to his right, how high, ahead: yards, from where he will be), `early` = he presses that long before. */
interface Throw { run: [number, number]; at: [number, number, number]; early: number; kind?: LeapKind; spring?: number }
const THROWS: Record<string, Throw> = {
  "standing, over his head": { run: [0, 0], at: [0, 3.0, 0.2], early: 0.35 }, "standing, in front, on the way up": { run: [0, 0], at: [0.1, 2.6, 0.65], early: 0.2 },
  "over his right shoulder, on the way down": { run: [0, 0], at: [0.55, 2.7, 0], early: 0.5 }, "one hand, behind him": { run: [0, 0.6], at: [0.4, 2.8, -0.35], early: 0.36 },
  "on the run, over his head": { run: [0, 1], at: [0, 3.0, 0.1], early: 0.35 }, "on the run, wide left, one hand": { run: [0, 1], at: [-0.8, 2.6, 0], early: 0.33 },
  "running to his left": { run: [-1, 0.1], at: [-0.1, 2.9, 0.1], early: 0.35 }, "little spring": { run: [0, 1], at: [0, 2.7, 0.1], early: 0.35, spring: 55 },
  "far too soon": { run: [0, 0], at: [0, 2.9, 0.1], early: 0.8 }, "low, laid out": { run: [0, 1], at: [0, 0.75, 1.1], early: 0.22, kind: "dive" },
};
const names = Object.keys(THROWS).filter((_, i) => !q.get("only") || q.get("only")!.split(",").includes(String(i))), cols = 10, z = N("z", 0.45);
const sheet = Object.assign(document.createElement("canvas"), { width: cols * W * z, height: names.length * H * z }), x2 = sheet.getContext("2d")!, said: Any[] = [];
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.144, 16, 12), new THREE.MeshStandardMaterial({ color: "#7a4322" })); ball.scale.set(1, 1, 1.7); ball.castShadow = true; st.scene.add(ball);
let clock = 0;
for (const [row, nm] of names.entries()) {
  const t = THROWS[nm]!, sim = new PlaySim({ off: L(0), def: L(3), play: PASS_PLAYS[0]!, look: "man", los: 30, rng: makeRng(5) } as Any) as Any; sim.snap(); for (let i = 0; i < 3; i++) sim.step(); sim.events.splice(0);
  const e = sim.ents.find((x: Any) => x.role === "WR1"), others = sim.ents.filter((x: Any) => x !== e);
  st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, g); const r = st.rigs.get(e.id);
  const m = newMan({ id: e.id, side: "o", tall: r.tall, x: t.run[0] < 0 ? 40 : 24, y: 12, spd: 88, acc: 88, agi: 88, spring: t.spring ?? 92, hands: 92, hold: 80 }), w = newAir([m]), man = new AirMan(e.id, row);
  // Where he will be when the ball is there, found by letting him run it once.
  const T0 = 1.6, FLY = 1.05, ghost = newAir([{ ...m, stick: [...t.run] as [number, number], leap: null }]);
  while (ghost.t < T0) { if (Math.abs(ghost.t - (T0 - t.early)) < g / 2) leap(ghost, ghost.men[0]!, t.kind ?? "jump"); stepAir(ghost); }
  const to = { x: ghost.men[0]!.x + t.at[0], y: ghost.men[0]!.y + t.at[2], z: t.at[1] }; m.stick = [...t.run] as [number, number];
  let n = 0, snap = -1, palm = 9, worst = 0; const past: THREE.Vector3[][] = [[], []], words: string[] = [], shown = new Set<string>(), v = new THREE.Vector3(), start = T0 - Math.max(0.42, t.early + 0.05);
  for (let i = 0; i < 175; i++) {
    if (Math.abs(w.t - (T0 - FLY)) < g / 2) throwBall(w, { x: to.x + 1.5, y: to.y - (t.run[1] > 0.5 ? 17 : -17), z: 2 }, to, FLY);
    if (Math.abs(w.t - (T0 - t.early)) < g / 2) leap(w, m, t.kind ?? "jump");
    stepAir(w); const ev = w.events.splice(0); words.push(...ev); clock += g;
    for (const o of others) Object.assign(o, { x: 50, y: -60, vx: 0, vy: 0 });
    Object.assign(e, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m.dir, pose: Math.hypot(m.vx, m.vy) > 0.8 || m.leap ? "run" : "set" });
    man.step(r, m, w, ev); if (r.doing) shown.add(r.doing);
    const want = w.t >= start + n * N("every", 0.1) - 1e-6 && n < cols; eye.render = want ? draw : () => undefined;
    st.aim({ fx: m.x + N("side", 0.6), fy: m.y, back: N("back", 5), height: N("up", 1.5), ahead: 2, flip: false, lift: 0, speed: 99, orbit: 0, lookUp: N("look", 1.9) }, g, true);
    const b = man.ball() ?? (w.ball ? [w.ball.x - HALF, w.ball.z, -w.ball.y] : [0, -9, 0]); ball.position.set(b[0]!, b[1]!, b[2]!); if (w.ball && !w.held) ball.lookAt(b[0]! + w.ball.vx, b[1]! + w.ball.vz, b[2]! - w.ball.vy);
    if (w.held && !man.ball()) ball.position.copy(r.joints().chest as Any instanceof Array ? v.fromArray(r.joints().chest).add(new THREE.Vector3(0.1, -0.25, -0.3)) : v);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, g); st.ball.visible = false;
    if (want) { x2.drawImage(st.renderer.domElement, n * W * z, row * H * z, W * z, H * z); x2.fillStyle = "#fff"; x2.font = "11px sans-serif"; x2.fillText(n ? `${(w.t - (T0 - t.early)).toFixed(2)} ${r.doing}` : nm, n * W * z + 3, row * H * z + 12); n++; }
    // (Sixty a second, his own heights: the same measure as the bar's.)
    for (const s of [0, 1] as const) { r.ath.palm(s, v); if (!s && ev.some((x) => /:(snap|pick)/.test(x))) snap = w.t; if (snap > 0 && w.t > snap + 0.07 && w.t < snap + 0.09) palm = Math.min(palm, v.distanceTo(ball.position) - 0.144); const h = past[s]!; h.push(v.clone().sub(r.root.position).divideScalar(r.tall)); if (h.length > 3) h.shift(); if (h.length === 3 && w.t > start) worst = Math.max(worst, h[2]!.clone().sub(h[1]!).sub(h[1]!.clone().sub(h[0]!)).length() * 3600); }
  }
  said.push({ throw: nm, words, shown: [...shown], "after the press": snap < 0 ? null : +(snap - (T0 - t.early)).toFixed(2), "palm from its skin 0.08 s later, heights": snap < 0 ? null : +(palm / r.tall).toFixed(3), "hardest jerk of a hand": Math.round(worst) });
}
await fetch(`/shot?name=${q.get("save") ?? "air/a"}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!))) });
(window as Any).lot = said; document.title = "done"; void BI;
