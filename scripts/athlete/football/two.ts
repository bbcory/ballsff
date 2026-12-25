// Football chat 2's moves by themselves on the arcade man, straight from what the scripts made (kept outside the repo):
// two.html?arcade=1&file=routes&c=rlHop,brSink@2.4&n=12 (rows = moves, columns = time; @ = camera round him, 0 = from in front)
// &man=slight|big|line (his body), &flip=1 turned over, &f=0.2-0.7 only that part, &d= distance, &y= height looked at,
// &at=11,14 those frames, &save=name. two.html?arcade=1&fat=1 measures how thick each part of the two bodies is.
import * as THREE from "three";
import { Rig, teamMats } from "@/components/rebuild/gameday/stage3d";
import { clothBump } from "@/components/rebuild/gameday/body3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { loadHero } from "@/components/rebuild/athlete/hero";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
interface One { q: number[]; h: number[]; path: number[]; ball?: number[]; hold?: number[] }
interface Clip { n: number; loop?: boolean; men: One[] }
const work: Record<string, Clip> = Object.assign({}, ...(await Promise.all((q.get("file") ?? "routes").split(",").map(async (f) => (await fetch(`/@fs/${location.search.includes("src=1") ? q.get("dir") : "C:/Users/User/Desktop/BB Players/animations/source/football2/work"}/${f}.json?${Date.now()}`)).json()))));
await loadAthletes("nfl");
await Promise.all([loadHero(1, true), loadHero(2, true)]);
const MEN: Record<string, { role: string; ht: number; wt: number; j: string }> = { slight: { role: "WR1", ht: 70, wt: 176, j: "11" }, big: { role: "TE1", ht: 78, wt: 268, j: "87" }, line: { role: "OL1", ht: 77, wt: 330, j: "72" }, corner: { role: "CB1", ht: 71, wt: 188, j: "24" }, backer: { role: "LB1", ht: 74, wt: 238, j: "54" } };
const want = q.get("c") ?? "*", names = want.includes("*") ? Object.keys(work).filter((k) => k.startsWith(want.replace("*", ""))) : want.split(",");
const only = q.get("at")?.split(",").map(Number), cols = only?.length ?? num("n", 12), W = num("w", 150), H = num("h", 180);
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(W * cols, H * names.length); r.setScissorTest(true); r.shadowMap.enabled = true;
const kits = [teamMats({ jersey: "#1d3f8f", trim: "#f2c230", pants: "#e9eaee", helmet: "#f2c230", stripe: "#1d3f8f", mark: "HOM" }), teamMats({ jersey: "#eef0f2", trim: "#7a1230", pants: "#8a1538", helmet: "#7a1230", stripe: "#ffffff", mark: "AWY" })];
const clear = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001 }), vis = new THREE.MeshStandardMaterial({ color: "#111", transparent: true, opacity: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: "#15171c", side: THREE.BackSide }), bump = clothBump();
const S = new THREE.Scene(); S.background = new THREE.Color("#a9c4dc"); S.add(new THREE.HemisphereLight(0xffffff, 0x446644, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = sun.shadow.camera.bottom = -3; sun.shadow.camera.right = sun.shadow.camera.top = 3; S.add(sun, sun.target);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ color: "#4c9a45" })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; S.add(fl); const gr = new THREE.GridHelper(300, 300, 0xffffff, 0x88cc80); gr.position.y = 0.005; S.add(gr);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.144, 14, 10), new THREE.MeshStandardMaterial({ color: "#8a4a22" })); ball.castShadow = true; ball.scale.set(1, 1, 1.7); S.add(ball);
const men = new Map<string, any>();
const man = (who: string, i: number) => {
  const key = who + i; let rig = men.get(key);
  if (!rig) { const b = MEN[who]!; rig = new Rig({ id: key, role: b.role, side: i ? "d" : "o", x: 26, y: 0, vx: 0, vy: 0, dir: 0, pose: "run", p: { n: "Marcus Holloway", j: b.j, ht: b.ht, wt: b.wt } } as any, kits[i % 2]!, clear, vis, dark, bump); S.add(rig.root); men.set(key, rig); }
  return rig;
};
const SWAP = BONES.map((n, i) => (i < 5 ? i : BONES.indexOf((n.slice(0, -1) + (n.endsWith("p") ? "n" : "p")) as any)));
const cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 300), Yv = new THREE.Vector3(0, 1, 0), [f0, f1] = (q.get("f") ?? "0-1").split("-").map(Number);
const put = (c: Clip, f: number, a: number, who: string, flip: boolean) => {
  for (const m of men.values()) m.root.visible = false;
  ball.visible = false; let cx = 0, cz = 0;
  c.men.forEach((o, i) => {
    const rig = man(who, i), A = rig.ath, T = A.H, m = flip ? -1 : 1;
    rig.root.visible = true; rig.root.rotation.y = 0; rig.root.position.set(0, 0, 0);
    const s = rig.root.scale.x, p = [o.path[f * 3]! * m, o.path[f * 3 + 1]!, o.path[f * 3 + 2]! * m];
    A.root.position.set((p[0]! * T) / s, 0, (p[1]! * T) / s); A.root.rotation.y = p[2]!;
    for (let b = 0; b < 25; b++) { A.bones[b].quaternion.fromArray(o.q, (f * 25 + (flip ? SWAP[b]! : b)) * 4); if (flip) { A.bones[b].quaternion.y *= -1; A.bones[b].quaternion.z *= -1; } A.bones[b].quaternion.normalize(); }
    A.bones[0].position.set(o.h[f * 3]! * T * m, o.h[f * 3 + 1]! * T, o.h[f * 3 + 2]! * T);
    if (i === 0) { const w = A.bones[0].getWorldPosition(new THREE.Vector3()); cx = w.x; cz = w.z; }
    // Whose ball it is: 1 = in his hands (right, left, both), 2 = tucked in the right arm, and the way in between.
    if (o.ball && o.ball[f * 3 + 1]! > -5) { ball.visible = true; ball.position.fromArray(o.ball, f * 3).multiplyScalar(T); ball.position.x *= m; ball.position.applyAxisAngle(Yv, p[2]!).add(new THREE.Vector3(p[0]! * T, 0, p[1]! * T)); const g = flip ? 9 : 13, w = A.bones[g].getWorldPosition(new THREE.Vector3()).sub(A.bones[g + 2].getWorldPosition(new THREE.Vector3())).normalize(); ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), w); }
  });
  const D = num("d", 9.5), y = num("y", 1.0);
  sun.position.set(cx + 2.5, 7, cz + 4); sun.target.position.set(cx, 0, cz);
  cam.position.set(cx + Math.sin(a) * D, y + num("up", 1.5), cz + Math.cos(a) * D); cam.lookAt(cx, y, cz);
};
if (q.get("fat")) {
  const lo = num("lo", 0.02);
  // How far the skin is from the line of each bone (heights): half of it, nine tenths of it, the most.
  const kid: Record<string, string> = { hips: "spine", spine: "chest", chest: "neck", neck: "head" };
  const out: Record<string, unknown> = {};
  for (const who of ["slight", "big", "line"]) {
    const A = man(who, 0).ath, T = A.H; const at = (i: number) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(A.bones[i].matrixWorld));
    A.bones.forEach((b: any) => b.quaternion.identity()); A.root.updateMatrixWorld(true);
    const d: Record<string, number[][]> = {}; const v = new THREE.Vector3();
    A.root.traverse((o: any) => { if (!o.isSkinnedMesh) return; const P = o.geometry.attributes.position, I = o.geometry.attributes.skinIndex, G = o.geometry.attributes.skinWeight; o.skeleton.update(); for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (G.getComponent(i, k) > w) [w, b] = [G.getComponent(i, k), I.getComponent(i, k)]; if (b > 24) continue; o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const p = at(b); (d[BONES[b]!] ??= []).push([(v.x - p.x) / T, (v.y - p.y) / T, (v.z - p.z) / T]); } });
    out[who] = Object.fromEntries(Object.entries(d).map(([k, l]) => [k, [0, 1, 2].map((x) => { const s = l.map((e) => e[x]!).sort((a, b) => a - b); return [s[Math.floor(s.length * lo)]!, s[Math.floor(s.length * (1 - lo))]!].map((y) => +y.toFixed(3)); })]));
  }
  void kid; (window as any).out = out;
} else {
  const who = (q.get("man") ?? "slight").split(",");
  names.forEach((nm, row) => { const [id, a] = nm.split("@"), c = work[id!]; if (!c) return; for (let i = 0; i < cols; i++) { put(c, only ? Math.min(c.n - 1, only[i]!) : Math.round((f0! + (f1! - f0!) * (i / (c.loop ? cols : cols - 1))) * (c.n - 1)), Number(a ?? q.get("a") ?? 0.9), who[row % who.length]!, !!q.get("flip")); const v = (names.length - 1 - row) * H; r.setViewport(i * W, v, W, H); r.setScissor(i * W, v, W, H); r.render(S, cam); } });
  if (q.get("save")) await fetch(`/shot?name=${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((x) => ok(x!))) });
}
document.title = "done"; document.body.append("sheet ready");
