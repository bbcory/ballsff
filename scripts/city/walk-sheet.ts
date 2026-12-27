// Do the walkers walk? One stride in nine moments, each where he has got to by then, over a floor with a line every foot: a foot on the ground stays on its line.
import * as THREE from "three";
import { CityFigures, strideOf } from "./figures";
import { FIGURES } from "./people";

const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
const [W, H] = [1500, 430];
r.setSize(W, H * 4);
r.setScissorTest(true);
r.toneMapping = THREE.ACESFilmicToneMapping;
const c3 = (a: number, b: number, c: number) => new THREE.Color(a, b, c);
const light = { key: new THREE.Vector4(0.4, 0.7, 0.6, 0), keyC: c3(1.7, 1.4, 1.1), reach: 1, shade: c3(0.44, 0.48, 0.62), rim: c3(0.5, 0.35, 0.2), haze: c3(1, 1, 1), thick: 0, fade: [1, 2] as [number, number], mid: [0, 0, 900] as [number, number, number] };
const s = new THREE.Scene();
s.background = new THREE.Color("#bfe0de");
const floor = new THREE.GridHelper(60, 60, 0x8a6a50, 0xc9a98a);
s.add(floor);
const cam = new THREE.OrthographicCamera(-13, 13, 6.9, -0.55, 0.1, 100);
cam.position.set(30, 0.7, 0);
cam.lookAt(0, 0, 0);
const show = (row: number, id: string, pose: "walk" | "carry", how = 1) => {
  const look = FIGURES.find((f) => f.id === id)!;
  const f = new CityFigures(Array.from({ length: 9 }, () => ({ look, x: 0, y: 0, z: 0, turn: 0, pose })), light, (o) => o, false, true);
  s.add(f.group);
  // The first one stands. The others: the same walk, an eighth of a stride later each, pulled apart by two and a half feet more so that one can see them.
  for (let i = 0; i < 9; i++) f.walker(i, 0, 11.5 - i * 2.75, 0, i ? (i - 1) / 8 : -1, how);
  const y = H * (3 - row);
  r.setViewport(0, y, W, H);
  r.setScissor(0, y, W, H);
  r.render(s, cam);
  s.remove(f.group);
};
show(0, "student", "walk");
show(1, "big-man", "carry");
// The real thing: he goes on, one picture over the other; the feet that stand must fall on each other.
const over = (row: number, id: string) => {
  const look = FIGURES.find((f) => f.id === id)!;
  const L = strideOf(look);
  const f = new CityFigures(Array.from({ length: 13 }, () => ({ look, x: 0, y: 0, z: 0, turn: 0, pose: "walk" as const })), light, (o) => o, false, true);
  s.add(f.group);
  for (let i = 0; i < 13; i++) f.walker(i, -i * 0.001, -7 + (i / 12) * L * 1.5 * 2, 0, (i / 12) * 1.5 * 2);
  const y = H * (3 - row);
  r.setViewport(0, y, W, H);
  r.setScissor(0, y, W, H);
  r.render(s, cam);
  s.remove(f.group);
};
over(2, "twin-b");
over(3, "runner");
(window as unknown as { SHEETS: string }).SHEETS = r.domElement.toDataURL("image/jpeg", 0.9);
