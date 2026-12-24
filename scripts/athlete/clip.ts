// Single moves, straight from the recording, on the game's body: clip.html?c=jumper,new:jumper@0.6&n=12
// `new:` = one still being made (BB Players/animations/source/work/clips.json, outside the repo). `@` turns the camera.
// &f=0.2-0.5 only that part, &d= distance, &y= height looked at, &save=name keeps the picture.
import * as THREE from "three";
import { bodyOf, hostOf, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { BONES, CLIPS, FILES, JOINTS, PARENT } from "@/components/rebuild/athlete/athlete-data";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const names = (q.get("c") ?? "stand").split(","), cols = num("n", 12), W = num("w", 156), H = num("h", 260);
interface Clip { n: number; q: ArrayLike<number>; h: ArrayLike<number>; ball?: number[]; loop?: boolean }
await loadAthletes("nba");
const raw = new Int16Array(await (await fetch(`/rebuild-data/athlete/moves-${FILES.moves}.bin`)).arrayBuffer());
const work = names.some((n) => n.startsWith("new:")) ? await (await fetch(`/@fs/C:/Users/User/Desktop/BB Players/animations/source/work/clips.json?${Date.now()}`)).json() : {};
const NB = BONES.length;
const get = (id: string): Clip => {
  if (id.startsWith("new:")) return work[id.slice(4)];
  const c = CLIPS[id as keyof typeof CLIPS], S = NB * 4 + 4, Q = new Float32Array(c.n * NB * 4), h = new Float32Array(c.n * 3);
  for (let i = 0; i < c.n; i++) { for (let k = 0; k < NB * 4; k++) Q[i * NB * 4 + k] = raw[c.o + i * S + k]! / 32767; for (let k = 0; k < 3; k++) h[i * 3 + k] = raw[c.o + i * S + NB * 4 + k]! / 1e4; }
  return { n: c.n, q: Q, h, loop: c.loop };
};
const b = bodyOf("nba"), COL = ["#8d5a3c", "#8d5a3c", "#8a1538", "#7a1230", "#f2f2f0", "#d9dbe0", "#ffffff", "#222222"].map((x) => new THREE.Color(x));
const g = new THREE.BufferGeometry(), P = new Float32Array(b.v * 3), N = new Float32Array(b.v * 3), C = new Float32Array(b.v * 3);
for (let i = 0; i < b.v; i++) { const c = COL[b.z[i]!] ?? COL[0]!; [c.r, c.g, c.b].forEach((v, k) => { P[i * 3 + k] = b.p[i * 3 + k]! / 30000; N[i * 3 + k] = b.n[i * 3 + k]! / 127; C[i * 3 + k] = (v * b.c[i]!) / 200; }); }
g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(b.ix, 1));
g.setAttribute("skinIndex", new THREE.BufferAttribute(b.bi.map(hostOf), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(b.bw, 4, true));
const root = new THREE.Group(), bones: THREE.Bone[] = [];
JOINTS.forEach((J, i) => { const B = new THREE.Bone(), pa = PARENT[i]!, Q = pa < 0 ? [0, 0, 0] : JOINTS[pa]!; B.position.set(J[0] - Q[0]!, J[1] - Q[1]!, J[2] - Q[2]!); (pa < 0 ? root : bones[pa]!).add(B); bones.push(B); });
const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 })); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones));
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true }); r.setSize(W * cols, H * names.length); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const s = new THREE.Scene(); s.background = new THREE.Color("#8b8f96"); s.add(new THREE.HemisphereLight(0xffffff, 0x444455, 1.2)); const k = new THREE.DirectionalLight(0xffffff, 2.6); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.camera.left = k.shadow.camera.bottom = -1.5; k.shadow.camera.right = k.shadow.camera.top = 1.5; s.add(k, k.target, root);
const fl = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: "#a98b62" })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl); const gr = new THREE.GridHelper(20, 100, 0x886644, 0x997755); gr.position.y = 0.001; s.add(gr);
const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0605, 24, 16), new THREE.MeshStandardMaterial({ color: "#d0632a", roughness: 0.8 })); ball.castShadow = true; s.add(ball);
const cam = new THREE.PerspectiveCamera(24, W / H, 0.01, 40), [f0, f1] = (q.get("f") ?? "0-1").split("-").map(Number);
names.forEach((nm, row) => {
  const [id, ang] = nm.split("@"), c = get(id!), a = Number(ang ?? q.get("a") ?? 1.57);
  for (let i = 0; i < cols; i++) {
    const f = Math.round((f0! + (f1! - f0!) * (i / (c.loop ? cols : cols - 1))) * (c.n - 1)), o = f * NB * 4;
    bones.forEach((B, x) => B.quaternion.set(c.q[o + x * 4]!, c.q[o + x * 4 + 1]!, c.q[o + x * 4 + 2]!, c.q[o + x * 4 + 3]!).normalize());
    bones[0]!.position.set(c.h[f * 3]!, c.h[f * 3 + 1]!, c.h[f * 3 + 2]!);
    ball.visible = !!c.ball && c.ball[f * 3 + 1]! > 0; if (c.ball) ball.position.fromArray(c.ball, f * 3);
    const [x, z] = [bones[0]!.position.x, bones[0]!.position.z], D = num("d", 3.6), y = num("y", 0.62);
    k.position.set(x + 1.5, 3, z + 2); k.target.position.set(x, 0, z); cam.position.set(x + Math.sin(a) * D, y + 0.2, z + Math.cos(a) * D); cam.lookAt(x, y, z);
    const v = (names.length - 1 - row) * H; r.setViewport(i * W, v, W, H); r.setScissor(i * W, v, W, H); r.render(s, cam);
  }
});
if (q.get("save")) await fetch(`/shot?name=${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((x) => ok(x!))) });
document.title = "done";
