/**
 * City · THE SHOE WALL's room, drawn (a trial). What does not move is one mesh with its light painted into it; the wall is a second one
 * that hangs where the shape of the phone wants it, with one picture for all twelve boxes. No lamps to pay for. Feet, as shoe-wall.ts.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SIGN } from "./corner-paint";
import { BOX, COLS, PAIRS, ROWS, type Stand, WALL_Z, boxAt } from "./shoe-wall";

type Keep = <T extends { dispose(): void }>(o: T) => T;
const C = (hex: string) => new THREE.Color(hex);
const [WOOD, DARK, CREAM, NAVY, CORAL, TEAL, SUN] = ["#b5814c", "#7d5530", "#efe2c8", "#27324f", "#e8735a", "#1f8f95", "#f0b84a"];

/** Shapes with their color and light in their corners, joined into one. */
export function maker(night: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const dark = night ? [0.34, 0.36, 0.52] : [1, 1, 1];
  const add = (g: THREE.BufferGeometry, color: string, m?: THREE.Matrix4, lit = false) => {
    const geo = g.index ? g.toNonIndexed() : g;
    if (m) geo.applyMatrix4(m);
    geo.computeVertexNormals();
    const [n, at, c] = [geo.getAttribute("normal"), geo.getAttribute("position"), C(color)];
    const cols = new Float32Array(at.count * 3);
    for (let i = 0; i < n.count; i++) {
      let k = lit ? 1 : 0.64 + 0.3 * Math.max(0, n.getY(i)) + 0.16 * Math.max(0, n.getZ(i)) + 0.05 * n.getX(i) - 0.2 * Math.max(0, -n.getY(i));
      // (The boxes are what lights the room by night: the nearer the wall, the warmer.)
      const near = night && !lit ? Math.max(0, 1 - Math.abs(at.getZ(i) - WALL_Z) / 11) * 0.42 : 0;
      k = Math.min(1.1, k);
      cols.set([0, 1, 2].map((j) => [c.r, c.g, c.b][j]! * k * (lit ? 1 : dark[j]! + near * [1, 0.72, 0.4][j]!)), i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    geo.deleteAttribute("uv");
    parts.push(geo);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, lit = false) =>
    add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)), c, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), lit);
  const mesh = (keep: Keep) => {
    const m = new THREE.Mesh(keep(mergeGeometries(parts, false)!), keep(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
    for (const p of parts) p.dispose();
    return m;
  };
  return { add, box, mesh };
}

/** The bench he sits on, as he sits: its middle is where his seat is. */
export const BENCH = { long: 4.6, deep: 1.35, top: 1.7 };

export function shoeRoom(night: boolean, s: Stand, keep: Keep): THREE.Group {
  const { add, box, mesh } = maker(night);
  const W = 15;
  // The floor in boards, a rug under the bench, the back wall with a dark foot, a rail for the ladder over the boxes.
  box(-W, W, -0.5, 0, WALL_Z - 1, 9, "#d8bd92");
  for (let i = 0; i < 20; i++) box(-W + i * 1.5, -W + i * 1.5 + 0.05, 0, 0.012, WALL_Z, 9, "#b99a6c");
  // (Fresh Cuts' way: warm above, teal panels below, a cream rail between.)
  box(-W, W, 0, 24, WALL_Z - 1.4, WALL_Z - 1, "#e8a87c");
  box(-W, W, 0, 3.1, WALL_Z - 1, WALL_Z - 0.92, TEAL);
  box(-W, W, 3.1, 3.32, WALL_Z - 1, WALL_Z - 0.82, CREAM);
  for (let x = -W; x < W; x += 2.4) box(x, x + 0.1, 0.9, 2.85, WALL_Z - 0.92, WALL_Z - 0.88, "#14707a");
  box(-W, W, 0, 1, WALL_Z - 0.92, WALL_Z - 0.82, DARK);
  // A window on the street's town, over the bench side.
  {
    const [x0, x1, y0, y1, z] = [s.youX - 3.1, s.youX + 1.5, 4.5, 8.7, WALL_Z - 1];
    box(x0 - 0.25, x1 + 0.25, y0 - 0.25, y1 + 0.25, z, z + 0.06, CREAM);
    box(x0, x1, y0, y1, z + 0.06, z + 0.08, night ? "#1a2348" : "#8fd0f0", true);
    box(x0, x1, y0, y0 + 1.6, z + 0.06, z + 0.09, night ? "#2b2f5c" : "#cfe9f2", true);
    [2.0, 1.3, 2.5, 1.6, 2.2].forEach((h, i) => {
      const x = x0 + i * ((x1 - x0) / 5);
      box(x + 0.03, x + (x1 - x0) / 5 - 0.03, y0, y0 + h, z + 0.09, z + 0.11, (night ? ["#3a2c48", "#2a2e50"] : ["#e8735a", "#f3d9a8"])[i % 2]!, true);
      for (let y = y0 + 0.35; y < y0 + h - 0.35; y += 0.6) box(x + 0.28, x + 0.62, y, y + 0.3, z + 0.11, z + 0.12, night ? ((i + Math.round(y)) % 3 ? "#ffd27a" : "#14162c") : "#3d6c86", true);
    });
    box((x0 + x1) / 2 - 0.08, (x0 + x1) / 2 + 0.08, y0, y1, z + 0.12, z + 0.16, CREAM);
    box(x0, x1, (y0 + y1) / 2 - 0.07, (y0 + y1) / 2 + 0.07, z + 0.12, z + 0.16, CREAM);
    box(x0 - 0.4, x1 + 0.4, y0 - 0.45, y0 - 0.22, z, z + 0.55, WOOD);
  }
  // Two lamps on cords.
  for (const x of [s.youX + 2.9, s.keeperX - 0.4]) {
    box(x - 0.03, x + 0.03, 8.4, 18, -5.03, -4.97, "#1b1e26");
    add(new THREE.CylinderGeometry(0.24, 0.8, 0.55, 20), NAVY, new THREE.Matrix4().makeTranslation(x, 8.2, -5));
    add(new THREE.SphereGeometry(0.28, 14, 10), "#ffe7b0", new THREE.Matrix4().makeTranslation(x, 7.92, -5), true);
  }
  const rug = (r: number, c: string, y: number) => add(new THREE.CylinderGeometry(r, r, 0.03, 40), c, new THREE.Matrix4().compose(new THREE.Vector3(s.youX - 0.2, y, -0.4), new THREE.Quaternion(), new THREE.Vector3(1, 1, 0.8)));
  rug(3.5, CORAL, 0.02);
  rug(3.2, CREAM, 0.035);
  rug(2.95, CORAL, 0.05);
  // Tissue paper by the bench, a stack of lids, a shoe horn on its string.
  for (const [x, z, t, w] of [[2.5, 0.5, 0.4, 0.5], [2.9, 0.1, 1.3, 0.4], [-2.6, 1.0, 0.9, 0.45]] as const) add(new THREE.IcosahedronGeometry(w, 0), "#fbf7ee", new THREE.Matrix4().compose(new THREE.Vector3(s.youX + x, 0.13, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.3, t, 0.2)), new THREE.Vector3(1, 0.36, 0.8)));
  [CORAL, NAVY, SUN, CREAM, TEAL].forEach((c, i) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(s.youX - 3.0, 0.14 + i * 0.25, -2.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3 + (i % 3) * 0.14, 0)), new THREE.Vector3(1, 1, 1));
    add(new THREE.BoxGeometry(1.35, 0.22, 0.9), c, m);
  });
  return new THREE.Group().add(mesh(keep));
}
/** The bench, turned with him: `x`, `z` its middle. */
export function shoeBench(night: boolean, keep: Keep): THREE.Mesh {
  const { box, mesh } = maker(night);
  const { long, deep, top } = BENCH;
  box(-long / 2, long / 2, top - 0.42, top - 0.12, -deep / 2, deep / 2, DARK);
  box(-long / 2 + 0.05, long / 2 - 0.05, top - 0.12, top, -deep / 2 + 0.05, deep / 2 - 0.05, "#d2604a");
  for (const x of [-long / 2 + 0.3, long / 2 - 0.3]) for (const z of [-deep / 2 + 0.2, deep / 2 - 0.2]) box(x - 0.1, x + 0.1, 0, top - 0.42, z - 0.1, z + 0.1, WOOD);
  return mesh(keep);
}

export interface Wall {
  group: THREE.Group;
  /** What a finger is tried against, one for each box. */
  hits: THREE.Mesh[];
  /** This box is the one he has on (null: none, all alike). `k`: how far the change has got, 0 to 1. */
  light(on: number | null, k: number): void;
}
/** `art`: the twelve pairs in one picture, box by box as they hang. */
export function shoeWall(night: boolean, s: Stand, art: HTMLCanvasElement, keep: Keep): Wall {
  const group = new THREE.Group();
  const { box, mesh } = maker(night);
  const [w, h] = [COLS * BOX.stepX, ROWS * BOX.stepY];
  const [x0, x1, y0, y1, z] = [s.wallX - w / 2 - 0.08, s.wallX + w / 2 + 0.08, s.wallY - 0.06, s.wallY + h + 0.06, WALL_Z];
  box(x0, x1, y0, y1, z - 1, z - BOX.deep, DARK);
  for (let c = 0; c <= COLS; c++) { const x = s.wallX + (c - COLS / 2) * BOX.stepX; box(x - 0.12, x + 0.12, y0, y1, z - BOX.deep, z, WOOD); }
  for (let r = 0; r <= ROWS; r++) { const y = s.wallY + r * BOX.stepY; box(x0, x1, y - 0.2, y + 0.2, z - BOX.deep, z + 0.04, WOOD); }
  group.add(mesh(keep));

  const [pos, uv, col] = [[] as number[], [] as number[], new Float32Array(PAIRS.length * 18)];
  const hits: THREE.Mesh[] = [];
  const [plate, none] = [keep(new THREE.PlaneGeometry(BOX.stepX, BOX.stepY)), keep(new THREE.MeshBasicMaterial({ visible: false }))];
  PAIRS.forEach((_, i) => {
    const [x, y] = boxAt(i, s);
    const [a, b, c, d, pz] = [x - BOX.wide / 2, x + BOX.wide / 2, y - BOX.tall / 2, y + BOX.tall / 2, z - 0.12];
    pos.push(a, c, pz, b, c, pz, b, d, pz, a, c, pz, b, d, pz, a, d, pz);
    const [u, v] = [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / ROWS];
    const [U, V] = [u + 1 / COLS, v + 1 / ROWS];
    uv.push(u, v, U, v, U, V, u, v, U, V, u, V);
    const hit = new THREE.Mesh(plate, none);
    hit.position.set(x, y, z);
    hit.userData["box"] = i;
    hits.push(hit);
    group.add(hit);
  });
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const cols = new THREE.BufferAttribute(col, 3);
  g.setAttribute("color", cols);
  const map = keep(new THREE.CanvasTexture(art));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  group.add(new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map, vertexColors: true, toneMapped: false }))));
  // The bright edge round the pair he has on.
  const edge = maker(false);
  const [ew, eh, t] = [BOX.wide / 2 + 0.05, BOX.tall / 2 + 0.05, 0.1];
  edge.box(-ew - t, ew + t, eh, eh + t, 0, 0.05, SUN, true);
  edge.box(-ew - t, ew + t, -eh - t, -eh, 0, 0.05, SUN, true);
  edge.box(-ew - t, -ew, -eh, eh, 0, 0.05, SUN, true);
  edge.box(ew, ew + t, -eh, eh, 0, 0.05, SUN, true);
  const ring = edge.mesh(keep);
  group.add(ring);
  const now = new Float32Array(PAIRS.length).fill(0.9);
  const light = (on: number | null, k: number) => {
    PAIRS.forEach((_, i) => {
      const want = on === null ? 0.92 : on === i ? 1 : 0.66;
      const v = now[i]! + (want - now[i]!) * k;
      if (k >= 1) now[i] = want;
      for (let j = 0; j < 18; j++) col[i * 18 + j] = v;
    });
    cols.needsUpdate = true;
    ring.visible = on !== null;
    if (on !== null) { const [x, y] = boxAt(on, s); ring.position.set(x, y, z + 0.06); }
  };
  light(null, 1);
  return { group, hits, light };
}

/** The sign: on the wall over the boxes, or beside them where they reach the top of the picture. */
export function shoeSign(at: [number, number, number], wide: number, keep: Keep): THREE.Mesh {
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [768, 144];
  const c = cv.getContext("2d")!;
  c.fillStyle = NAVY;
  c.fillRect(0, 0, 768, 144);
  c.fillStyle = CORAL;
  c.fillRect(24, 122, 720, 8);
  c.fillStyle = CREAM;
  c.font = SIGN(104);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("THE SHOE WALL", 384, 66);
  const map = keep(new THREE.CanvasTexture(cv));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(wide, (wide * 144) / 768)), keep(new THREE.MeshBasicMaterial({ map, toneMapped: false })));
  m.position.set(...at);
  return m;
}
