// Football players in the bench: rows of run6, walk2, back3, side3, set (as ?role=), carry7, throw, catch, block, down, truck...
import * as THREE from "three";
import { Rig, teamMats } from "@/components/rebuild/gameday/stage3d";
import { clothBump } from "@/components/rebuild/gameday/body3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
const q = new URLSearchParams(location.search);
const rowsOf = (q.get("c") ?? "run7,carry7").split(","); const cols = Number(q.get("n") ?? 10), W = Number(q.get("w") ?? 156), HH = Number(q.get("h") ?? 230), gap = Number(q.get("g") ?? 3);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(cols * W, rowsOf.length * HH); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
await loadAthletes("nfl");
rowsOf.forEach((spec, row) => {
  const [what, angS] = spec.split("@"); const m = /^([a-zA-Z]+)([\d.]*)(?::(\w+))?$/.exec(what!)!; const kind = m[1]!, sp = Number(m[2] || 0), role = m[3] ?? (kind === "throw" || kind === "pocket" ? "QB" : "WR1"); const ang = Number(angS ?? 1.2);
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#9fb4c8"); scene.add(new THREE.HemisphereLight(0xffffff, 0x335533, 1.3)); const k = new THREE.DirectionalLight(0xffffff, 2.6); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.camera.left = k.shadow.camera.bottom = -4; k.shadow.camera.right = k.shadow.camera.top = 4; scene.add(k, k.target);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: "#3f7a3a" })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl); const gr = new THREE.GridHelper(300, 300, 0xffffff, 0x77aa77); gr.position.y = 0.005; scene.add(gr);
  const cam = new THREE.PerspectiveCamera(24, W / HH, 0.1, 200); const side = role.startsWith("DL") || role.startsWith("LB") || role.startsWith("CB") ? "d" : "o";
  const dirv = kind === "back" ? [0, -1] : kind === "side" ? [1, 0] : [0, 1];
  const e: any = { id: role + kind, role, side, x: 26, y: 5, vx: dirv[0]! * sp, vy: dirv[1]! * sp, dir: 0, free: false, pose: kind === "set" ? "set" : kind === "throw" ? "throw" : kind === "block" ? "block" : kind === "catch" ? "catch" : "run", p: { n: "Marcus Holloway", j: "4", ht: role.startsWith("OL") || role.startsWith("DL") ? 77 : 73, wt: Number(q.get("wt") ?? (role.startsWith("OL") || role.startsWith("DL") ? 310 : 205)) } };
  const mats = teamMats({ jersey: "#8a1538", trim: "#f2b632", pants: "#e9eaee", helmet: "#8a1538", stripe: "#f2b632", mark: "MOR" });
  const rig = new Rig(e, mats, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001 }), new THREE.MeshStandardMaterial({ color: "#111", transparent: true, opacity: 0.7 }), new THREE.MeshStandardMaterial({ color: "#15171c", side: THREE.BackSide }), clothBump()); scene.add(rig.root);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.144, 14, 10), new THREE.MeshStandardMaterial({ color: "#6b3a1e" })); ball.scale.set(1, 1, 1.7); const has = ["carry", "pocket", "catch", "throw", "juke", "truck", "spin", "stiff"].includes(kind); ball.visible = has; scene.add(ball);
  const sim: any = { phase: kind === "set" ? "pre" : kind === "throw" || kind === "pocket" ? "live" : "run", result: null, o: { los: 25 } };
  let clock = 0; const step = () => { e.x += e.vx / 60; e.y += e.vy / 60; clock += 1 / 60; rig.update(e, sim, 1 / 60, clock, has, kind === "cele", false); ball.position.copy(rig.grab ? rig.hands.clone().lerp(rig.hand, rig.gather) : rig.hand); ball.quaternion.copy(rig.ballTurn); };
  for (let i = 0; i < 70; i++) step();
  if (kind === "down") e.pose = "down"; if (["throw", "juke", "truck", "dive", "spin", "stiff", "tackle", "swat", "hurdle"].includes(kind)) rig.start(kind, kind === "throw" ? 0.52 : 0.7, 1, q.get("v") ?? "");
  if (kind === "catch") rig.grab = { kind: (q.get("v") ?? "jump") as never, t: -0.33 };
  for (let c = 0; c < cols; c++) { for (let i = 0; i < gap; i++) { if (kind === "down") { e.vy *= 0.93; } if (rig.grab && rig.grab.t < 0) rig.grab.t += 1 / 60; step(); }
    const p = rig.root.position; const D = Number(q.get("d") ?? 10.5), hy = Number(q.get("y") ?? 1.35); cam.position.set(p.x + Math.sin(ang) * D, hy + 0.6, p.z - Math.cos(ang) * D); cam.lookAt(p.x, hy, p.z); k.position.set(p.x + 2, 6, p.z - 3); k.target.position.copy(p);
    r.setViewport(c * W, (rowsOf.length - 1 - row) * HH, W, HH); r.setScissor(c * W, (rowsOf.length - 1 - row) * HH, W, HH); r.render(scene, cam); }
});
document.title = "done";
