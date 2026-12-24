import * as THREE from "three";
import { Rig, type RigCtx } from "@/components/rebuild/nba/gameday/player3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { MOVES } from "@/lib/rebuild/nba/play/sim";
import { CT } from "@/lib/rebuild/nba/play/court";
const q = new URLSearchParams(location.search);
// (start16, stop16, cut14, turn16, walk4, retreat5: how he gets going, pulls up, cuts across, turns round, backs up)
// rows of what: run18, walk4, slide9, back8, drib12, set, dset, hset, jumper, dunk, layup, catch
const rowsOf = (q.get("c") ?? "run18,walk4").split(",");
const cols = Number(q.get("n") ?? 10), W = Number(q.get("w") ?? 156), HH = Number(q.get("h") ?? 250), gap = Number(q.get("g") ?? 3);
const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
r.setSize(cols * W, rowsOf.length * HH); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
await loadAthletes("nba");
const man = q.get("new") ? { skin: "#8d5a3c", hair: { style: "short", color: "#15100d" }, face: { style: "stubble", color: "#15100d" }, shoe: "#f4f4f2" } : undefined;
if (q.get("new")) await Promise.all([loadHero(1), loadHero(2)]);
rowsOf.forEach((spec, row) => {
  const [what, angS] = spec.split("@"); const m = /^([a-z]+)([\d.]*)$/.exec(what)!; const kind = m[1]!, sp = Number(m[2] || 0); const ang = Number(angS ?? q.get("a") ?? 1.2);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#8b8f96");
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.2)); const k = new THREE.DirectionalLight(0xffffff, 2.4); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.camera.left = k.shadow.camera.bottom = -8; k.shadow.camera.right = k.shadow.camera.top = 8; scene.add(k, k.target);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: "#b98d58" })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl); const gr = new THREE.GridHelper(400, 100, 0x886644, 0x997755); gr.position.y = 0.01; scene.add(gr);
  const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 200);
  const guard = kind === "slide" || kind === "dset" || kind === "back"; const has = ["drib", "hset", "jumper", "dunk", "layup", "ft"].includes(kind) || kind.startsWith("m");
  const dir = kind === "slide" ? [1, 0] : kind === "back" || kind === "retreat" ? [0, 1] : [0, -1];
  const shoot = ["jumper", "dunk", "layup", "ft"].includes(kind); const v0 = shoot && kind !== "jumper" && kind !== "ft" ? 14 : sp;
  const e: any = { i: 0, side: guard ? 1 : 0, team: 0, ri: 0, pl: { id: q.get("id") ?? "x1", n: "Marcus Holloway", j: "4", p: "SF", ht: 78, wt: 215, look: man, a: {}, td: {} }, x: CT.rimX, y: shoot && v0 ? 26 : 60, vx: dir[0] * v0, vy: dir[1] * v0, dir: -Math.PI / 2, z: 0, act: "idle", shot: null, man: -1, tx: 0, ty: 0, slot: -1, stun: 0, mv: 0, mvx: 0, mvy: 0, cd: 0, rcd: 0, jump: 0, react: 0, hands: 0, burst: 0, mk: 0, cut: 0, late: 0, hot: false, caught: 999, from: -1, since: 999, st: {} };
  const rig = new Rig(e, { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "MORR" }, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3 }), new THREE.CircleGeometry(1, 20), 4);
  scene.add(rig.root); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 14), new THREE.MeshStandardMaterial({ color: "#d0632a" })); ball.visible = has; ball.castShadow = true; scene.add(ball);
  const cx: RigCtx = { dt: 1 / 60, clock: 0, flip: false, has, guard, ball: new THREE.Vector3(0, 4, guard ? 40 : 5), ballState: "held", incoming: -1, onBall: guard, rim: new THREE.Vector3(0, 10, 5), threat: null };
  // Speeds that change: 24 ft/s² or so, like the game's own.
  let T = -1; const to = (x: number, y: number) => { const dx = x - e.vx, dy = y - e.vy, l = Math.hypot(dx, dy), m = 34 / 60; const k = l > m ? m / l : 1; e.vx += dx * k; e.vy += dy * k; if (Math.hypot(x, y) > 1 && kind !== "retreat") e.dir = Math.atan2(e.vy, e.vx); };
  if (kind === "start") e.vx = e.vy = 0;
  const plan = () => { if (T < 0) return; T += 1 / 60; if (kind === "start") to(0, -sp); if (kind === "stop") to(0, 0); if (kind === "cut") to(sp, 0); if (kind === "turn") to(0, sp); };
  const step = () => { plan(); if (kind.startsWith("m") && T >= 0) { if (e.mv > 0) e.mv--; else { e.vx *= 0.9; e.vy = Math.max(-9, e.vy - 0.5); } } const s = e.shot; if (s) { s.t++; const u = (s.t - s.lift) / (s.ideal - s.lift); e.z = u <= 0 || u >= 2 ? 0 : (s.kind === "jumper" ? 1.9 : s.kind === "ft" ? 0 : 3.4) * (1 - (u - 1) ** 2); if (s.t >= s.ideal && s.rel < 0) { s.rel = s.t; e.since = 0; cx.has = false; cx.ballState = "shot"; } if (s.rel >= 0) { cx.ball.y += 0.3; cx.ball.z -= 0.4; e.since++; } if (u > 2) { e.shot = null; } if (s.kind !== "jumper" && s.kind !== "ft" && e.y < 7) e.vy = 0; }
    e.x += e.vx / 60; e.y += e.vy / 60; cx.clock += 1 / 60; rig.update(e, cx); if (cx.has) cx.ball.copy(rig.ballPos); ball.position.copy(cx.ball); };
  for (let i = 0; i < (shoot ? 30 : 70); i++) step();
  if (shoot) { e.act = "shoot"; e.shot = { kind, t: 0, rel: -1, lift: kind === "ft" ? 20 : kind === "jumper" ? 12 : 8 + Number(q.get("run") ?? 12), ideal: kind === "jumper" ? 38 : kind === "ft" ? 38 : 24 + Number(q.get("run") ?? 12), pw: 1, gw: 3, auto: false, st: q.get("st") ?? "" }; }
  if (kind.startsWith("m")) { e.mk = MOVES.indexOf(kind.slice(1) as never); e.mv = e.mk === 7 ? 22 : 15; const go = { hesi: [0, 0], back: [0, 12], burst: [0, -16], inout: [2, -14], spin: [9, -9] }[kind.slice(1)] ?? [12 * Number(q.get("lr") ?? 1), -6]; [e.mvx, e.mvy] = go; e.vx = go[0]; e.vy = go[1]; setTimeout(() => {}, 0); }
  T = 0;
  for (let c = 0; c < cols; c++) {
    for (let i = 0; i < (shoot ? Number(q.get("sg") ?? 6) : gap); i++) step();
    const x = e.x - CT.rimX, z = e.y; const D = Number(q.get("d") ?? 17), hy = Number(q.get("y") ?? 3.4) + e.z * 0.7;
    cam.position.set(x + Math.sin(ang) * D, hy + 1.2, z - Math.cos(ang) * D); cam.lookAt(x, hy, z); k.position.set(x + 4, 14, z - 6); k.target.position.set(x, 0, z);
    r.setViewport(c * W, (rowsOf.length - 1 - row) * HH, W, HH); r.setScissor(c * W, (rowsOf.length - 1 - row) * HH, W, HH); r.render(scene, cam);
  }
});
if (q.get("name")) await new Promise<void>((ok) => cv.toBlob((b) => void fetch(`/shot?name=${q.get("name")}`, { method: "POST", body: b }).then(() => ok())));
document.title = "done";
