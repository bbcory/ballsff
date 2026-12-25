// Moves by themselves, straight from what the scripts made, on the game's own player:
// clips.html?c=juke1,tackle2&n=12&save=name (rows = moves, columns = time). Two-man moves show both men.
// &a= camera round him (0 = from in front), &d= distance, &y= height looked at, &f=0.2-0.7 only that part,
// &on=1 the camera stays put and he travels, &role=OL1 another body, &to=dir saves every frame for a clip.
import * as THREE from "three";
import { Rig, teamMats } from "@/components/rebuild/gameday/stage3d";
import { clothBump, TALL } from "@/components/rebuild/gameday/body3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
interface One { q: number[]; h: number[]; ball?: number[]; path?: number[]; role?: string }
interface Clip { n: number; loop?: boolean; men: One[] }
const work: Record<string, Clip> = Object.assign({}, ...(await Promise.all((q.get("file") ?? "clips").split(",").map(async (f) => (await fetch(`/@fs/C:/Users/User/Desktop/BB Players/animations/source/football/work/${f}.json?${Date.now()}`)).json()))));
const want = q.get("c") ?? "*", names = want.includes("*") ? Object.keys(work).filter((k) => k.startsWith(want.replace("*", ""))) : want.split(",");
const to = q.get("to"), cols = to ? num("n", 5) : num("n", 12), W = num("w", 150), H = num("h", 170);
await loadAthletes("nfl");
// (The players session's modelled men, where that code is in.)
for (const m of Object.values(import.meta.glob("@/components/rebuild/athlete/hero.ts"))) if (q.get("new")) await Promise.all([((await m()) as any).loadHero(1, true), ((await m()) as any).loadHero(2, true)]);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
const rows = to ? Math.ceil(names.length / cols) : names.length;
r.setSize(W * cols, H * rows); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const kit = [teamMats({ jersey: "#1d3f8f", trim: "#f2c230", pants: "#e9eaee", helmet: "#f2c230", stripe: "#1d3f8f", mark: "HOM" }), teamMats({ jersey: "#eef0f2", trim: "#7a1230", pants: "#8a1538", helmet: "#7a1230", stripe: "#ffffff", mark: "AWY" })];
const clear = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001 }), vis = new THREE.MeshStandardMaterial({ color: "#111", transparent: true, opacity: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: "#15171c", side: THREE.BackSide }), bump = clothBump();
const S = new THREE.Scene(); S.background = new THREE.Color("#9fb4c8"); S.add(new THREE.HemisphereLight(0xffffff, 0x335533, 1.3));
const k = new THREE.DirectionalLight(0xffffff, 2.6); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.camera.left = k.shadow.camera.bottom = -5; k.shadow.camera.right = k.shadow.camera.top = 5; S.add(k, k.target);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: "#3f7a3a" })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl); const gr = new THREE.GridHelper(300, 200, 0xffffff, 0x77aa77); gr.position.y = 0.005; S.add(gr);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.144, 14, 10), new THREE.MeshStandardMaterial({ color: "#6b3a1e" })); ball.castShadow = true; ball.scale.set(1, 1, 1.7); S.add(ball);
const cache = new Map<string, { rig: any; H: number }>();
const man = (role: string, i: number) => {
  const key = role + i; let m = cache.get(key);
  if (!m) {
    const big = /^(OL|DL)/.test(role);
    const e: any = { id: key, role, side: i ? "d" : "o", x: 26, y: 0, vx: 0, vy: 0, dir: 0, pose: "run", p: { n: "Marcus Holloway", j: i ? "54" : "28", ht: big ? 77 : 73, wt: big ? 310 : role.startsWith("LB") ? 240 : 208 } };
    const rig: any = new Rig(e, kit[i % 2]!, clear, vis, dark, bump); S.add(rig.root); m = { rig, H: rig.ath.H }; cache.set(key, m);
  }
  return m;
};
let nmNow = ""; const TK: Record<string, number[]> = { ctHigh: [17], ctOver: [17], ctBack: [18], ctJump: [21], ctClimb: [20], ctOneUp: [19], ctTraffic: [22], ctSnatch: [14], ctDive: [24], ctSlide: [23], ctOneRun: [15], ctAcross: [15] };
const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 300), up = new THREE.Vector3(0, 1, 0), [f0, f1] = (q.get("f") ?? "0-1").split("-").map(Number);
const put = (c: Clip, f: number, a: number) => {
  for (const m of cache.values()) m.rig.root.visible = false;
  ball.visible = false;
  let [cx, cz, U] = [0, 0, 1];
  c.men.forEach((o, i) => {
    const { rig, H: T } = man(q.get("role") ?? o.role ?? (i ? "LB1" : "RB"), i), A = rig.ath; U = T;
    rig.root.visible = true; rig.root.rotation.y = 0; rig.root.position.set(0, 0, 0);
    const p = o.path ? [o.path[f * 3]!, o.path[f * 3 + 1]!, o.path[f * 3 + 2]!] : [0, 0, 0];
    A.root.position.set((p[0]! * T) / rig.root.scale.x, 0, (p[1]! * T) / rig.root.scale.x); A.root.rotation.y = p[2]!;
    for (let b = 0; b < 25; b++) A.bones[b].quaternion.fromArray(o.q, (f * 25 + b) * 4).normalize();
    A.bones[0].position.set(o.h[f * 3]! * T, o.h[f * 3 + 1]! * T, o.h[f * 3 + 2]! * T);
    if (i === 0) { const w = A.bones[0].getWorldPosition(new THREE.Vector3()); cx = w.x; cz = w.z; }
    if (i === 0 && q.get("ball")) {
      // Tucked, the way the game has it: along the inside of his right forearm.
      A.root.updateMatrixWorld(true);
      const e = A.bones[13].getWorldPosition(new THREE.Vector3()), w = A.bones[15].getWorldPosition(new THREE.Vector3()), al = w.clone().sub(e).normalize(), inn = new THREE.Vector3(0.75, 0.7, 0).applyQuaternion(A.bones[2].getWorldQuaternion(new THREE.Quaternion()));
      inn.addScaledVector(al, -inn.dot(al)).normalize(); ball.visible = true; ball.position.copy(e.lerp(w, 0.72).addScaledVector(inn, 0.144 + 0.02 * T)); ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), al);
      if (q.get("ball") === "catch") {
        // In his hands from frame 11, then away.
        const f0 = 11, one = /One/.test(nmNow), P = (s: 0 | 1) => { const o2 = new THREE.Vector3(), n2 = new THREE.Vector3(); A.palm(s, o2, n2); return o2.addScaledVector(n2, 0.144); };
        const mid = one ? P(1) : P(0).add(P(1)).multiplyScalar(0.5), k2 = Math.max(0, Math.min(1, (f - (TK[nmNow]?.[0] ?? 16)) / 7));
        ball.position.lerpVectors(mid, ball.position.clone(), k2);
        if (f < f0) ball.position.add(new THREE.Vector3((f0 - f) * 0.05, (f0 - f) * 0.22, (f0 - f) * (/(Over|Shoulder|Back|Dive)/.test(nmNow) ? -0.3 : 0.45)));
      }
    }
    if (o.ball && o.ball[f * 3 + 1]! > 0) { ball.visible = true; ball.position.fromArray(o.ball, f * 3).multiplyScalar(T).applyAxisAngle(up, p[2]!).add(new THREE.Vector3(p[0]! * T, 0, p[1]! * T)); const w = A.bones[13].getWorldPosition(new THREE.Vector3()).sub(A.bones[15].getWorldPosition(new THREE.Vector3())).normalize(); ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), w); }
  });
  const D = num("d", 11), y = num("y", 1.25);
  if (q.get("on")) { cx = 0; cz = num("on", 0) * U; }
  k.position.set(cx + 3, 7, cz + 4); k.target.position.set(cx, 0, cz);
  cam.position.set(cx + Math.sin(a) * D, y + num("up", 1.2), cz + Math.cos(a) * D); cam.lookAt(cx, y, cz);
};
const cell = (i: number, row: number) => { const v = (rows - 1 - row) * H; r.setViewport(i * W, v, W, H); r.setScissor(i * W, v, W, H); r.render(S, cam); };
const angle = (nm: string) => Number(nm.split("@")[1] ?? q.get("a") ?? 1.2);
if (to) {
  const T = num("len", Math.max(...names.map((n) => work[n.split("@")[0]!]!.n)) + 12);
  for (let t = 0; t < T; t++) { names.forEach((nm, i) => { nmNow = nm.split("@")[0]!; const c = work[nmNow]!; put(c, c.loop ? t % c.n : Math.min(c.n - 1, t), angle(nm)); cell(i % cols, Math.floor(i / cols)); }); const b = await new Promise<Blob>((ok) => r.domElement.toBlob((x) => ok(x!), "image/png")); await fetch(`/shot?name=${to}/${String(t).padStart(4, "0")}`, { method: "POST", body: b }); }
} else {
  names.forEach((nm, row) => { nmNow = nm.split("@")[0]!; const c = work[nmNow]!; if (!c) return; for (let i = 0; i < cols; i++) { put(c, Math.round((f0! + (f1! - f0!) * (i / (c.loop ? cols : cols - 1))) * (c.n - 1)), angle(nm)); cell(i, row); } });
  if (q.get("save")) await fetch(`/shot?name=${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((x) => ok(x!))) });
}
void TALL; document.title = "done"; console.log(names.join(" "));
