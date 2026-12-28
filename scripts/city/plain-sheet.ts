// The plain ones' faces: /plain-sheet.html?n=8 — a row close (head and shoulders), a row whole, at the size they have at a walk.
import * as THREE from "three";
import { CityFigures } from "./figures";
import { FIGURES } from "./people";
import { sunPass } from "./sun";

const n = Number(new URLSearchParams(location.search).get("n") ?? 16);
const who = Array.from({ length: n }, (_, i) => FIGURES[i % FIGURES.length]!);
const [W, H, LOW] = [240, 280, 300];
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
const PER = 8, rows = Math.ceil(n / PER);
r.setSize(PER * W, rows * (H + LOW));
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
const c3 = (r_: number, g: number, b_: number) => new THREE.Color(r_, g, b_);
// (The light of stand-sheet.ts, the other sheet of these figures.)
const light = { key: new THREE.Vector4(0.4, 0.7, 0.6, 0), keyC: c3(1.7, 1.4, 1.1), reach: 1, shade: c3(0.44, 0.48, 0.62), rim: c3(0.5, 0.35, 0.2), haze: c3(1, 1, 1), thick: 0, fade: [1, 2] as [number, number], mid: [0, 0, 1e6] as [number, number, number] };
const kept: { dispose(): void }[] = [];
const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 200);
who.forEach((look, i) => {
  const s = new THREE.Scene();
  s.background = new THREE.Color("#bfe0de");
  const c = new CityFigures([{ look, x: 0, z: 0, turn: 0.28, pose: "pocket" }], light as never, (o) => (kept.push(o), o), false, true);
  s.add(c.group);
  const box = new THREE.Box3().setFromBufferAttribute((c.group.children[0] as THREE.Mesh).geometry.getAttribute("position") as THREE.BufferAttribute);
  const top = box.max.y, tall = top - box.min.y;
  const shoot = (x: number, y: number, w: number, h: number, mid: number, view: number) => {
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    const d = view / 2 / Math.tan((10 * Math.PI) / 180);
    cam.position.set(0, mid + d * 0.04, d);
    cam.lookAt(0, mid, 0);
    r.setViewport(x, y, w, h);
    r.setScissor(x, y, w, h);
    sunPass(r, s, cam, true); // (Without it their paint has no sun maps to read and nothing is drawn.)
    r.render(s, cam);
    r.render(s, cam); // (Twice: the near head is listed by the first and drawn by the second.)
  };
  const [col, y0] = [i % PER, (rows - 1 - Math.floor(i / PER)) * (H + LOW)];
  shoot(col * W, y0 + LOW, W, H, 5.45 * look.size, 2.5 * look.size);
  // (At a walk somebody 40 ft off stands about a fifth of a phone's picture, 90 of 400 high.)
  shoot(col * W + (W - 110) / 2, y0 + (LOW - 100) / 2, 110, 100, box.min.y + tall / 2, tall * 1.1);
});
document.title = "done";
