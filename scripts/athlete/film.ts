// One player doing one thing, frame by frame, for clips of old beside new: film.html?c=jumper&to=new (saves 30 frames a
// second to BB Players/animations/source/shots/film/<to>/<c>/). Without `to` it just plays, over and over.
import * as THREE from "three";
import { Rig, type RigCtx } from "@/components/rebuild/nba/gameday/player3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { MOVES } from "@/lib/rebuild/nba/play/sim";
import { CT } from "@/lib/rebuild/nba/play/court";
const q = new URLSearchParams(location.search), what = q.get("c") ?? "jumper", to = q.get("to"), W = Number(q.get("w") ?? 560), H = Number(q.get("h") ?? 520);
await loadAthletes("nba");
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color("#30343b"); scene.fog = new THREE.Fog("#30343b", 45, 90);
scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.2)); const key = new THREE.DirectionalLight(0xffffff, 2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -9; key.shadow.camera.right = key.shadow.camera.top = 11; scene.add(key, key.target);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: "#b98d58", roughness: 0.6 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
const gr = new THREE.GridHelper(400, 133, 0x8f6c42, 0xa67c4c); gr.position.y = 0.01; scene.add(gr);
const RIM = new THREE.Vector3(0, 10, 5);
const near = ["layup", "dunk", "dunk2"].includes(what);
if (near) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 10, 40), new THREE.MeshStandardMaterial({ color: "#e0532a" })); ring.rotation.x = Math.PI / 2; ring.position.copy(RIM); ring.castShadow = true;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 0.1), new THREE.MeshStandardMaterial({ color: "#dfe7ee", transparent: true, opacity: 0.28 })); glass.position.set(0, 11.2, RIM.z - 1.3);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.42, 1.4, 14, 5, true), new THREE.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: 0.5 })); net.position.set(0, 9.3, RIM.z);
  scene.add(ring, glass, net);
}
const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 200);
const guard = ["guard", "slide"].includes(what);
const e: any = { i: 0, side: guard ? 1 : 0, team: 0, ri: 0, pl: { id: q.get("id") ?? (what === "dunk" ? "x3" : "x1"), n: "Marcus Holloway", j: "4", p: q.get("p") ?? "SF", ht: Number(q.get("ht") ?? 78), wt: Number(q.get("wt") ?? 215), a: {}, td: {} }, x: CT.rimX, y: near ? 25 : 60, vx: 0, vy: 0, dir: -Math.PI / 2, z: 0, act: "idle", shot: null, man: -1, tx: 0, ty: 0, slot: -1, stun: 0, mv: 0, mvx: 0, mvy: 0, cd: 0, rcd: 0, jump: 0, react: 0, hands: 0, burst: 0, mk: 0, cut: 0, late: 0, hot: false, caught: 999, from: -1, since: 999, st: {} };
const rig = new Rig(e, { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "MORR" }, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3 }), new THREE.CircleGeometry(1, 20), 4);
const ball = new THREE.Mesh(new THREE.SphereGeometry(CT.ballR, 24, 16), new THREE.MeshStandardMaterial({ color: "#d0632a", roughness: 0.75 })); ball.castShadow = true;
scene.add(rig.root, ball);
const starts = !["stand", "run", "guard", "slide", "catch"].includes(what);
const cx: RigCtx = { dt: 1 / 60, clock: 0, flip: false, has: starts, guard, ball: new THREE.Vector3(0, 4, guard ? 40 : 5), ballState: "held", incoming: -1, onBall: guard, rim: near ? RIM : new THREE.Vector3(0, 10, 32), threat: null };
ball.visible = starts || what === "catch";
let n = 0;
const go = (x: number, y: number, a = 30, face = true) => { const dx = x - e.vx, dy = y - e.vy, l = Math.hypot(dx, dy), k = l > a / 60 ? a / 60 / l : 1; e.vx += dx * k; e.vy += dy * k; if (face && Math.hypot(x, y) > 1) e.dir = Math.atan2(e.vy, e.vx); };
const move = (k: string, vx: number, vy: number) => { e.mk = MOVES.indexOf(k as never); e.mv = e.mk === 7 ? 22 : 15; e.mvx = vx; e.mvy = vy; e.vx = vx; e.vy = vy; };
const shoot = (kind: string, lift: number, ideal: number) => { e.act = "shoot"; e.shot = { kind, t: 0, rel: -1, lift, ideal, pw: 1, gw: 3, auto: false, st: "" }; };
const fly = { on: false, v: new THREE.Vector3(), from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, T: 1 };
let len = 240;
const plan: Record<string, () => void> = {
  stand: () => {},
  run: () => { const t = n / 60; if (t < 0.4) go(0, 0); else if (t < 1.5) go(0, -5); else if (t < 3.4) go(0, -18); else if (t < 4.3) go(17, 0, 45); else go(0, 0, 34); len = 330; },
  guard: () => {},
  slide: () => { const t = n / 60; go(t < 0.6 ? 0 : t < 1.9 ? 9 : t < 3.2 ? -9 : 0, 0, 40, false); },
  dribble: () => { const t = n / 60; if (t > 1 && t < 2.6) go(0, -10); else go(0, 0); len = 210; },
  cross: () => { if (n === 50) move("cross", 11, -5); else if (n === 105) move("between", -10, -5); else if (n === 165) move("behind", 10, -6); else if (e.mv <= 0) go(0, -4, 26, false); len = 235; },
  spin: () => { if (n === 60) move("spin", 9, -9); else if (e.mv <= 0) go(0, n < 60 ? -6 : -15, 30, n > 95); len = 170; },
  jumper: () => { if (n === 45) shoot("jumper", 14, 40); len = 170; },
  ft: () => { if (n === 45) shoot("ft", 20, 40); len = 170; },
  layup: () => { if (n < 40) go(0, -14, 60); if (n === 40) shoot("layup", 20, 36); len = 150; },
  dunk: () => { if (n < 40) go(0, -14, 60); if (n === 40) shoot("dunk", 20, 38); len = 160; },
  pass: () => { go(0, 0); if (n === 70) { cx.has = false; cx.ballState = "pass"; Object.assign(fly, { on: true, t: 0, T: 26 }); fly.from.copy(cx.ball); fly.to.set(0, 4.8, 28); rig.act("pass", fly.to.clone()); } if (n === 30) e.caught = 0; if (n < 70) e.caught = 4; len = 130; },
  catch: () => { if (n === 40) { cx.ballState = "pass"; Object.assign(fly, { on: true, t: 0, T: 34 }); fly.from.set(3, 5, 34); fly.to.set(0, 4.8, 57.6); } len = 170; },
};
plan["dunk2"] = plan["dunk"]!;
if (what === "catch") cx.ball.set(3, 5, 34);
const step = () => {
  plan[what]!();
  if (e.mv > 0) e.mv--;
  const s = e.shot;
  if (s) {
    s.t++;
    const u = (s.t - s.lift) / (s.ideal - s.lift);
    e.z = u <= 0 || u >= 2 ? 0 : (s.kind === "jumper" ? 1.9 : s.kind === "ft" ? 0 : s.kind === "dunk" ? 3.1 : 2.6) * (1 - (u - 1) ** 2);
    if (near) { const left = Math.max(0.4, e.y - RIM.z - (s.kind === "dunk" ? 1.9 : 2.6)); const T = Math.max(4, s.ideal - s.t) / 60; e.vy = s.rel < 0 ? -Math.min(16, left / T) : e.vy * 0.9; e.vx = 0; }
    if (s.t >= s.ideal && s.rel < 0) { s.rel = s.t; e.since = 0; cx.has = false; cx.ballState = "shot"; fly.on = false; const at = rig.ballPos; if (s.kind === "dunk") fly.v.set(0, -14, 0); else { const T = s.kind === "layup" ? 0.42 : 1.15, aim = cx.rim; fly.v.set((aim.x - at.x) / T, (aim.y - at.y) / T + 16 * T, (aim.z - at.z) / T); } cx.ball.copy(at); }
    else if (s.rel >= 0) e.since++;
    if (u > 2 || (s.kind === "ft" && s.t > s.rel + 26 && s.rel >= 0)) e.shot = null;
  } else { e.since++; if (e.act === "shoot") { e.act = "idle"; } }
  if (!cx.has && cx.ballState === "shot") { cx.ball.addScaledVector(fly.v, 1 / 60); fly.v.y -= 32 / 60; if (cx.ball.y < CT.ballR) { cx.ball.y = CT.ballR; fly.v.y *= -0.6; fly.v.x *= 0.8; fly.v.z *= 0.8; } }
  if (fly.on) { fly.t++; const k = Math.min(1, fly.t / fly.T); cx.ball.lerpVectors(fly.from, fly.to, k); cx.ball.y += Math.sin(Math.PI * k) * 0.7; if (what === "catch") { cx.incoming = k; if (k >= 1) { fly.on = false; cx.incoming = -1; cx.has = true; cx.ballState = "held"; e.caught = 0; } } else if (k >= 1) { fly.on = false; ball.visible = false; } }
  else if (e.caught < 900) e.caught++;
  if (near && !s && cx.ballState === "shot") e.vy *= 0.9;
  e.x += e.vx / 60; e.y += e.vy / 60; cx.clock += 1 / 60; rig.update(e, cx); if (cx.has) cx.ball.copy(rig.ballPos); ball.position.copy(cx.ball); n++;
};
const ang = Number(q.get("a") ?? ({ guard: 0.55, slide: 0.35, stand: 0.6, jumper: 0.75, ft: 0.75, pass: 0.9, catch: 0.7, cross: 0.4, spin: 0.4 } as Record<string, number>)[what] ?? 1.15), D = Number(q.get("d") ?? (near ? 31 : what === "jumper" ? 25 : 20));
const look = new THREE.Vector3(0, 3.2, e.y);
const shot = () => { const x = e.x - CT.rimX; look.lerp(new THREE.Vector3(near ? 0 : x, (near ? 5.6 : what === "jumper" ? 4.3 : 3.2) + e.z * 0.3, near ? Math.max(9, e.y) : e.y), 0.18); cam.position.set(look.x + Math.sin(ang) * D, look.y + 1.6, look.z - Math.cos(ang) * D * (near ? -0.25 : 1)); cam.lookAt(look); key.position.set(x + 5, 15, e.y - 5); key.target.position.set(x, 0, e.y); r.render(scene, cam); };
const save = n;
n = 0; const pl = plan[what]; plan[what] = () => {}; for (let i = 0; i < 50; i++) { step(); shot(); } plan[what] = pl!; n = save; if (what === "pass") { e.caught = 4; }
if (to) {
  for (let f = 0; n < len; f++) { step(); step(); shot(); const b = await new Promise<Blob>((ok) => r.domElement.toBlob((x) => ok(x!), "image/png")); await fetch(`/shot?name=film/${to}/${what}/${String(f).padStart(4, "0")}`, { method: "POST", body: b }); }
  document.title = "done";
} else { let last = 0; const loop = (t: number) => { if (n >= len) return location.reload(); if (t - last > 15) { last = t; step(); shot(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
