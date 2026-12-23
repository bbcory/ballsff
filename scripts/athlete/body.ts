import * as THREE from "three";
const q = new URLSearchParams(location.search); const sport = q.get("s") ?? "nba";
const b = await (await fetch(`/@fs/tmp/ath/w/body_${sport}.json`)).json();
const bin = Uint8Array.from(atob(b.data), (c) => c.charCodeAt(0)); let o = 0; const cut = (n: number) => bin.slice(o, (o += n));
const p = new Int16Array(cut(b.v * 6).buffer); cut(b.v * 4); const t = new Uint16Array(cut(b.t * 6).buffer); const n = new Int8Array(cut(b.v * 3).buffer); cut(b.v * 8); const c = cut(b.v); const z = cut(b.v);
const COL = ["#8d5a3c", "#8d5a3c", "#8a1538", "#7a1230", "#f2f2f0", "#d9dbe0", "#ffffff", "#e8e8ea", "#c9a227", "#111111"].map((x) => new THREE.Color(x));
const g = new THREE.BufferGeometry(); const P = new Float32Array(b.v * 3), N = new Float32Array(b.v * 3), C = new Float32Array(b.v * 3);
for (let i = 0; i < b.v; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = p[i * 3 + k] / 30000; N[i * 3 + k] = n[i * 3 + k] / 127; C[i * 3 + k] = [COL[z[i]].r, COL[z[i]].g, COL[z[i]].b][k] * (c[i] / 200); }
g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(t, 1));
const views: [number, number, number, number][] = q.get("v") === "feet" ? [[0.9, 0.06, 0.5, 0.05], [0, 0.06, 0.5, 0.05], [2.2, 0.1, 0.5, 0.05], [1.57, 0.06, 0.5, 0.05]] : q.get("v") === "top" ? [[0, 0.1, 1.3, 0.75], [0.8, 0.15, 1.3, 0.75], [1.57, 0.1, 1.3, 0.75], [3.14, 0.1, 1.3, 0.75]] : [[0, 0.05, 2.9, 0.5], [0.8, 0.12, 2.9, 0.5], [1.57, 0.05, 2.9, 0.5], [3.14, 0.05, 2.9, 0.5]];
const [W, H] = [390, 800]; const cv = document.getElementById("c") as HTMLCanvasElement; const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }); r.setSize(W * views.length, H); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping;
const s = new THREE.Scene(); s.background = new THREE.Color("#6f7680"); s.add(new THREE.HemisphereLight(0xffffff, 0x445, 1.1)); const k = new THREE.DirectionalLight(0xffffff, 2.6); s.add(k);
s.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: q.get("ds") ? THREE.DoubleSide : THREE.FrontSide })));
const cam = new THREE.PerspectiveCamera(22, W / H, 0.01, 20);
views.forEach(([a, e, d, y], i) => { cam.position.set(Math.sin(a) * d * Math.cos(e), y + Math.sin(e) * d, Math.cos(a) * d * Math.cos(e)); cam.lookAt(0, y, 0.01); k.position.set(Math.sin(a - 0.7) * 3, 3, Math.cos(a - 0.7) * 3); r.setViewport(i * W, 0, W, H); r.setScissor(i * W, 0, W, H); r.render(s, cam); });
document.title = "done";
