// CATCH.md, slice A: the balls that have to be perfect, each from the game's camera and from the side, in real speed.
// four.html?arcade=1&only=shoulder,high&film=1 : pictures 30 a second into shots/four/<ball>-<cam>/ (four.py makes the film), and one sheet a ball: shots/four/<ball>.png
// The contacts are written by hand here, in the rules' own type (play/contact.ts), until the rules fill them. window.lot: the numbers of the meters.
import * as THREE from "three";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { airShot } from "@/components/rebuild/gameday/air-shot";
import { makeRng } from "@/lib/games/rng";
import { ballIn, feetAt, LEAP, leap, newAir, newMan, stepAir, throwBall } from "@/lib/rebuild/play/air";
import { AHEAD, BRING, type Contact } from "@/lib/rebuild/play/contact";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim } from "@/lib/rebuild/play/sim";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
// (The clock the rules are being given: CATCH.md, "The feel".)
if (LEAP.jump.len > 0.7) Object.assign(LEAP.jump, { off: 0.03, peak: 0.26, len: 0.56 });
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [844, 390], g = 1 / 60, st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, eye = st.look ?? st.composer, draw = eye.render.bind(eye), HALF = 53.3 / 2, T0 = 2.2;
/** `run` = his thumb, `at` = where on him the ball is as he has it (ahead, to his right, up from his soles: shares of his height), `press` = that long before it, `fly` = how long the ball is on its way. */
interface Ball { run: [number, number]; at: [number, number, number]; press: number | null; fly: number; way: Contact["way"]; after: Contact["after"] }
const BALLS: Record<string, Ball> = {
  shoulder: { run: [0.12, 1], at: [0.3, 0.16, 0.7], press: null, fly: 1.7, way: "away", after: "run" },
  high: { run: [0, 0.7], at: [0.1, 0.05, 1.16], press: 0.27, fly: 1.6, way: "away", after: "feet" },
};
const post = (c: HTMLCanvasElement, name: string) => new Promise<void>((ok) => c.toBlob(async (b) => (await fetch(`/shot?name=${name}`, { method: "POST", body: b! }), ok()), "image/png"));
const said: Any[] = [], use = Object.keys(BALLS).filter((k) => !q.get("only") || q.get("only")!.split(",").includes(k)); let clock = 0;
for (const name of use) {
  const B = BALLS[name]!, sheet = Object.assign(document.createElement("canvas"), { width: 6 * W * 0.4, height: 4 * H * 0.4 }), x2 = sheet.getContext("2d")!;
  for (const [ci, cam] of (["game", "side"] as const).entries()) {
    const sim = new PlaySim({ off: L(0), def: L(3), play: PASS_PLAYS[0]!, look: "man", los: 30, rng: makeRng(5) } as Any) as Any; sim.snap(); for (let i = 0; i < 3; i++) sim.step(); sim.events.splice(0);
    const e = sim.ents.find((x: Any) => x.role === "WR1"), others = sim.ents.filter((x: Any) => x !== e); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, g);
    const r = st.rigs.get(e.id), mk = () => newMan({ id: e.id, side: "o", tall: r.tall, x: 22, y: 8, spd: 88, acc: 88, agi: 85, spring: 90, hands: 90, hold: 80 });
    // Where he will be as he has it: he runs it once by himself.
    const ghost = newAir([mk()]), G = ghost.men[0]!; G.stick = [...B.run] as [number, number]; let pressed = false;
    while (ghost.t < T0 - 1e-6) { if (B.press !== null && !pressed && ghost.t >= T0 - B.press - g / 2) (pressed = leap(ghost, G, "jump")); stepAir(ghost, g); }
    const [s, k] = [Math.sin(G.dir), Math.cos(G.dir)], T = G.tall, spot = { x: G.x + (s * B.at[0] + k * B.at[1]) * T, y: G.y + (k * B.at[0] - s * B.at[1]) * T, z: G.up + B.at[2] * T };
    const w = newAir([mk()]) as Any, m = w.men[0] as Any; m.stick = [...B.run]; sim.free = w; sim.ball.held = null; st.airMen.clear();
    let left = [0, 0], c: Contact | null = null, hop = false, n = 0, sn = 0; const was: (THREE.Vector3 | null)[] = BONES.map(() => null), v = new THREE.Vector3(); let snap = 0, where = "", palm = [9, 9], shown = new Set<string>(), bw: THREE.Vector3 | null = null, bs = 0;
    st.bring = (id: string, dx: number, dy: number) => { if (id === e.id) { const d = Math.hypot(dx, dy), f = d > BRING ? BRING / d : 1; left = [dx * f, dy * f]; } };
    for (let i = 0; i < (T0 + 1.6) * 60; i++) {
      if (!w.ball && w.t >= T0 - B.fly - g / 2) throwBall(w, { x: 26, y: -8, z: 2.8 }, spot, T0 - w.t);
      if (B.press !== null && !hop && w.t >= T0 - B.press - g / 2) hop = leap(w, m, "jump");
      // The contact, as the rules will settle it: from the press, or AHEAD of the ball.
      if (!c && w.ball && !w.held && (hop || (B.press === null && w.t >= T0 - AHEAD))) c = { n: 1, who: e.id, at: w.t, t: T0, ball: { ...spot, vx: w.ball.vx, vy: w.ball.vy, vz: w.ball.vz - w.ball.pull * (T0 - w.t) }, body: { x: G.x, y: G.y, up: G.up, dir: G.dir, speed: Math.hypot(G.vx, G.vy) }, stance: hop ? "jump" : "run", press: hop ? w.t : null, way: B.way, height: B.at[2] > 1.02 ? "high" : B.at[2] > 0.72 ? "head" : "chest", side: "middle", at3: { ahead: B.at[0], right: B.at[1], high: B.at[2] }, hands: "both", ends: "caught", gap: 0, clean: true, foe: null, by: null, after: B.after, lands: hop ? m.leap.at + m.leap.len : null };
      m.contact = c && !w.held ? c : null; m.spent = 0.05; stepAir(w, g);
      if (c && !w.held && (left[0] || left[1])) { const f = Math.min(1, g / Math.max(g, T0 - w.t + g)); m.x += left[0]! * f; m.y += left[1]! * f; left = [left[0]! * (1 - f), left[1]! * (1 - f)]; }
      if (c && !w.held && w.t >= T0 - 1e-6) { w.held = e.id; m.spent = 0; Object.assign(w.ball, { x: spot.x, y: spot.y, z: spot.z }); }
      const ev = w.events.splice(0) as string[]; sim.ball.held = w.held; clock += g; st.events(sim, ev.map((x) => "air:" + x));
      for (const o of others) Object.assign(o, { x: 50, y: -60, vx: 0, vy: 0 });
      Object.assign(e, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m.dir, pose: "run" });
      const film = w.t >= T0 - N("before", 1.1) && w.t <= T0 + N("after", 1.3), take = film && i % 2 === 0, cell = Math.floor((w.t - (T0 - 0.45)) / 0.1); eye.render = take ? draw : () => undefined;
      if (cam === "game") st.aim(airShot({ me: m, free: w, mode: "alone", room: { left: 0, right: 53.3, far: 80 } } as Any), g, i === 0);
      else st.aim({ fx: m.x, fy: m.y, back: N("back", 7.5), height: 1.9, ahead: 0, flip: false, lift: 0, speed: 99, orbit: N("orbit", Math.PI / 2), lookUp: 1.9 }, g, true);
      st.frame(sim, kit, { clock, shake: 0, toGo: 0, side: "o", me: e.id, plain: true }, g); if (r.doing) shown.add(r.doing);
      if (take) { if (q.get("film")) await post(st.renderer.domElement, `four/${name}-${cam}/${String(n).padStart(3, "0")}`); n++; }
      if (take && cell >= 0 && sn < 12 && cell >= sn) { const X = (sn % 6) * W * 0.4, Y = (ci * 2 + Math.floor(sn / 6)) * H * 0.4; x2.drawImage(st.renderer.domElement, X, Y, W * 0.4, H * 0.4); x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(`${cam} ${(w.t - T0).toFixed(2)} ${r.doing || "-"}`, X + 4, Y + 13); sn++; }
      // THE METERS. How far the fastest joint gets in one picture beyond where he himself went (heights), the ball too; and both palms from the ball's skin at the contact.
      BONES.forEach((b, bi) => { r.ath.bones[bi].getWorldPosition(v).sub(r.root.position).divideScalar(T); const o = was[bi]; if (o && film) { const d = v.distanceTo(o); if (d > snap) (snap = d), (where = `${b} ${(w.t - T0).toFixed(2)} ${r.doing}`); } was[bi] = v.clone(); });
      if (w.ball && film) { const p = st.ball.position.clone(); if (bw) bs = Math.max(bs, p.distanceTo(bw) - 0.45); bw = p; }
      if (Math.abs(w.t - T0) < g / 2) palm = [0, 1].map((h) => { r.ath.palm(h, v); return +(v.distanceTo(st.ball.position) - 0.12 * 1.2).toFixed(3); });
    }
    said.push({ ball: name, cam, shown: [...shown], "palms at the contact, yards": palm, "fastest joint in one picture": +snap.toFixed(3), where, "ball jumps, yards over its speed": +Math.max(0, bs).toFixed(2), pictures: n });
  }
  await post(sheet, `four/${name}`);
}
(window as Any).lot = said; document.title = "done"; void ballIn; void feetAt;
