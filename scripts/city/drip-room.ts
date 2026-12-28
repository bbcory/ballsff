/**
 * City · DRIP SHOP's room, drawn (a trial). Everything that does not move is ONE mesh with its light painted into its corners (no lamps
 * to pay for), plus one small picture for the sign: two draws. The room is looked into from the door's side, so it has no front wall.
 * Feet; the doorway's middle is (0, 0, 0) of the group.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SIGN, TEXT } from "./corner-paint";
import { COUNTER, RACKS, ROOM, TABLE } from "./drip-shop";
import { dripMan } from "./drip-man";
import { soft } from "./room-soft";

type Keep = <T extends { dispose(): void }>(o: T) => T;
const C = (hex: string) => new THREE.Color(hex);

export function dripRoom(night: boolean, keep: Keep): THREE.Group {
  const parts: THREE.BufferGeometry[] = [];
  const near = (x: number, y: number, z: number, ax: number, ay: number, az: number, r: number) => Math.max(0, 1 - Math.hypot(x - ax, y - ay, z - az) / r) ** 1.3;
  const shade = (x: number, y: number, z: number, dim: number[]) => {
    const d = [ROOM.wide / 2 - Math.abs(x), z + ROOM.deep, y].sort((a, b) => a - b);
    const corner = 1 - 0.3 * Math.max(0, 1 - Math.max(0, d[1]!) / 2.8);
    const spot = near(x, y, z, -9.6, 7.4, -7, 6.5) + near(x, y, z, 9.6, 7.4, -7, 6.5), lamp = [-6, 0, 6].reduce((s, lx) => s + near(x, y, z, lx, 10, -9, 10), 0);
    const grain = 1 + 0.03 * Math.sin(x * 5.1 + z * 3.7) * Math.sin(y * 4.3 + x * 2.9 - z * 4.6);
    return [0, 1, 2].map((j) => Math.min(1.3, dim[j]! * (night ? 0.86 : 0.88) + spot * [0.75, 0.6, 0.4][j]! + lamp * (night ? [0.42, 0.3, 0.16] : [0.2, 0.16, 0.1])[j]!) * corner * grain);
  };
  /** A shape with its color, lit by where each face looks: tops bright, the side toward the door a little less, the far sides in shade. */
  const add = (g: THREE.BufferGeometry, color: THREE.Color, m?: THREE.Matrix4, flat = false) => {
    const geo = g.index ? g.toNonIndexed() : g;
    if (m) geo.applyMatrix4(m);
    geo.computeVertexNormals();
    const [n, cols] = [geo.getAttribute("normal"), new Float32Array(geo.getAttribute("position").count * 3)];
    for (let i = 0; i < n.count; i++) {
      const k = flat ? 1 : 0.62 + 0.3 * Math.max(0, n.getY(i)) + 0.14 * Math.max(0, n.getZ(i)) + 0.06 * n.getX(i) - 0.2 * Math.max(0, -n.getY(i));
      const dim = night && !flat ? [0.8, 0.66, 0.6] : [1, 1, 1];
      const p = geo.getAttribute("position"), l = flat ? [1, 1, 1] : shade(p.getX(i), p.getY(i), p.getZ(i), dim);
      cols.set([color.r * k * l[0]!, color.g * k * l[1]!, color.b * k * l[2]!], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    geo.deleteAttribute("uv");
    parts.push(geo);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, flat = false) =>
    // (Cut small where it is big, so the light can fall across it.)
    add(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), ...([x1 - x0, y1 - y0, z1 - z0].map((v) => (flat ? 1 : Math.min(30, Math.max(1, Math.ceil(Math.abs(v) / 0.8))))) as [number, number, number])), C(c), new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), flat);
  const { wide, deep, tall } = ROOM;
  const [W, D] = [wide / 2, -deep];
  const [CREAM, TEAL, NAVY, CORAL, WOOD, SUNC] = ["#f6efe0", "#1f8f95", "#27324f", "#e8735a", "#c79a62", "#f0b84a"];

  // ── the room itself: a pale board floor with a teal runner from the door to the counter, cream walls with a teal foot
  box(-W, W, -0.6, 0, D, 1.2, "#c99e66");
  // (Round the room, where the picture looks past it: the dark of a cut-away, not nothing.)
  box(-90, 90, -1.2, -0.6, D - 30, 60, "#141c2e", true);
  box(-90, 90, -1.2, 60, D - 31, D - 30, "#141c2e", true);
  for (let i = 0; i < 11; i++) box(-W + i * 2 + 0.03, -W + i * 2 + 0.09, 0, 0.012, D, 0, night ? "#6e4a30" : "#a97f4b", true);
  box(-1.9, 1.9, 0, 0.03, -12.6, -0.4, TEAL);
  box(-1.6, 1.6, 0.03, 0.045, -12.3, -0.7, "#2aa3a9");
  box(-2.6, 2.6, 0, 0.05, -0.2, 1.2, NAVY);
  box(-W, W, 0, tall, D - 0.5, D, "#f2c9a0");
  box(-W - 0.5, -W, 0, tall, D, 0.4, "#e8a87c");
  box(W, W + 0.5, 0, tall, D, 0.4, "#e8a87c");
  box(-W, W, 0, 2.4, D, D + 0.12, TEAL);
  box(-W, -W + 0.12, 0, 2.4, D, 0.4, TEAL);
  box(W - 0.12, W, 0, 2.4, D, 0.4, TEAL);
  box(-W, W, 2.4, 2.6, D, D + 0.16, CREAM);
  box(-W, -W + 0.16, 2.4, 2.6, D, 0.4, CREAM);
  box(W - 0.16, W, 2.4, 2.6, D, 0.4, CREAM);
  // A window in each side wall behind the rails, the town outside: sky, roofs, their windows.
  for (const s of [-1, 1]) {
    const at = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => box(s > 0 ? W - x1 : -W + x0, s > 0 ? W - x0 : -W + x1, y0, y1, z0, z1, c, true);
    const [z0, z1] = [-15.8, -11.6];
    at(0, 0.14, 3.7, 9.9, z0 - 0.3, z1 + 0.3, CREAM);
    at(0.14, 0.18, 4, 9.6, z0, z1, night ? "#1a2348" : "#8fd0f0");
    at(0.14, 0.19, 4, 6.2, z0, z1, night ? "#2b2f5c" : "#cfe9f2");
    [3.1, 2.2, 3.8, 2.6].forEach((h, i) => {
      const z = z0 + i * 1.05;
      at(0.18, 0.22, 4, 4 + h, z + 0.04, z + 1.01, (night ? ["#3a2c48", "#2a2e50"] : ["#e8735a", "#f3d9a8"])[i % 2]!);
      for (let y = 4.4; y < 3.6 + h; y += 0.8) at(0.22, 0.24, y, y + 0.4, z + 0.3, z + 0.72, night ? (i + Math.round(y)) % 3 ? "#ffd27a" : "#14162c" : "#3d6c86");
    });
    at(0.14, 0.26, 4, 9.6, (z0 + z1) / 2 - 0.07, (z0 + z1) / 2 + 0.07, CREAM);
    at(0.14, 0.26, 7.3, 7.44, z0, z1, CREAM);
    at(0, 0.55, 3.55, 3.75, z0 - 0.4, z1 + 0.4, WOOD);
  }
  // (A coral line round the room at the height of a hand, and a shelf of folded things high on the back wall.)
  box(-W, 3.0, 10.9, 11.05, D, D + 0.1, CORAL, true);
  box(-10.4, -5.6, 11.6, 11.8, D, D + 1.3, WOOD);
  [["#1f8f95", -10], ["#f0b84a", -8.9], ["#e8735a", -7.8], ["#27324f", -6.7]].forEach(([c, x], i) => {
    for (let k = 0; k < 3 - (i % 2); k++) box(x as number, (x as number) + 0.85, 11.8 + k * 0.27, 12.04 + k * 0.27, D + 0.15, D + 1.15, k % 2 ? CREAM : (c as string));
  });

  // ── the water drop on the back wall, as tall as he is, with the light that lies on it, and three small ones under it
  {
    const pts = ([[0, 0], [1.1, 0.25], [1.95, 1.0], [2.3, 2.1], [2.1, 3.2], [1.5, 4.3], [0.85, 5.4], [0.32, 6.3], [0, 6.9]] as const).map(([r, y]) => new THREE.Vector2(r, y));
    const at = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
    add(new THREE.LatheGeometry(pts, 20), C("#2a9be6"), at(-1.2, 4.4, D + 0.1, 0.95, 0.95, 0.22));
    add(new THREE.IcosahedronGeometry(1, 1), C("#eaf8ff"), at(-2.0, 7.0, D + 0.56, 0.32, 0.8, 0.05), true);
    add(new THREE.IcosahedronGeometry(1, 1), C("#eaf8ff"), at(-0.4, 5.4, D + 0.56, 0.16, 0.16, 0.04), true);
    [[1.7, 3.6, 0.3], [2.5, 2.6, 0.22], [1.9, 1.9, 0.16]].forEach(([x, y, r]) => add(new THREE.IcosahedronGeometry(r!, 1), C("#2a9be6"), at(x!, y!, D + 0.08, 0.7, 1.4, 0.3)));
  }

  // ── the mirror: a tall glass in a gold frame, leaning light across it
  {
    const [x0, x1, y0, y1, z] = [-9.6, -6.4, 0.5, 8.6, D + 0.12];
    box(x0 - 0.22, x1 + 0.22, y0 - 0.22, y1 + 0.22, D, z, SUNC);
    box(x0, x1, y0, y1, z, z + 0.04, "#bfe3ee", true);
    const stripe = (dx: number, w: number, c: string) => {
      const g = new THREE.BufferGeometry();
      const [a, b] = [x0 + dx, x0 + dx + w];
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([a, y0, z + 0.06, b, y0, z + 0.06, b + 1.4, y1, z + 0.06, a, y0, z + 0.06, b + 1.4, y1, z + 0.06, a + 1.4, y1, z + 0.06]), 3));
      add(g, C(c), undefined, true);
    };
    stripe(0.25, 0.5, "#e6f6fb");
    stripe(1.05, 0.2, "#d9f0f7");
    // (What it shows of the room: the floor's color at its foot, the far rail's colors as a few soft bars.)
    box(x0, x1, y0, y0 + 1.5, z + 0.05, z + 0.055, "#d9cdb6", true);
  }

  // ── the counter, with its till, a little stand of chains and a bell; the back room's curtain behind it
  {
    const { x0, x1, z0, z1, tall: h } = COUNTER;
    box(x0, x1, 0, h - 0.18, z0, z1, TEAL);
    box(x0 + 0.3, x1 - 0.3, 0.5, h - 0.7, z1, z1 + 0.05, "#2aa3a9");
    box(x0 - 0.15, x1 + 0.15, h - 0.18, h, z0 - 0.15, z1 + 0.2, WOOD);
    box(x1 - 2.1, x1 - 0.7, h, h + 0.75, z0 + 0.4, z1 - 0.5, NAVY);
    box(x1 - 2.0, x1 - 0.8, h + 0.75, h + 1.25, z0 + 0.35, z0 + 0.5, "#9fd8e0", true);
    box(x0 + 0.5, x0 + 0.62, h, h + 1.3, z0 + 1.0, z0 + 1.12, "#3a3f47");
    box(x0 + 0.2, x0 + 0.92, h + 1.2, h + 1.3, z0 + 1.0, z0 + 1.12, "#3a3f47");
    [0.3, 0.56, 0.82].forEach((dx) => box(x0 + dx - 0.03, x0 + dx + 0.03, h + 0.55, h + 1.2, z0 + 1.13, z0 + 1.17, SUNC, true));
    add(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), C(SUNC), new THREE.Matrix4().makeTranslation(x0 + 2.2, h, z1 - 0.6));
    // (The doorway to the back, a curtain in it.)
    box(x0 + 1.2, x1 - 1.2, 0, 7.9, D, D + 0.14, NAVY);
    for (let i = 0; i < 6; i++) box(x0 + 1.35 + i * 0.6, x0 + 1.7 + i * 0.6, 0.2, 7.7, D + 0.14, D + 0.2 + (i % 2) * 0.05, i % 2 ? "#e8735a" : "#ee8a72");
  }

  // ── the tops along the left wall and the legs along the right: a rail on two posts, what is for sale on hangers
  const rail = (x: number, into: number, rack: (typeof RACKS)[number], legs: boolean) => {
    const [za, zb, y] = [-3.4, -10.6, 6.3];
    for (const z of [za, zb]) box(x - 0.08, x + 0.08, 0, y, z - 0.08, z + 0.08, "#3a3f47");
    box(x - 0.06, x + 0.06, y - 0.06, y + 0.06, zb, za, "#3a3f47");
    box(x - 0.9, x + 0.9, 0, 0.12, zb - 0.3, za + 0.3, WOOD);
    // Nine things on it, the three pieces three times, turned a little so each is seen from the door.
    for (let i = 0; i < 9; i++) {
      const p = rack.pieces[i % rack.pieces.length]!;
      const z = za - 0.5 - i * 0.78;
      const c = C(p.shown).multiplyScalar(1 - 0.07 * Math.floor(i / 3));
      const turn = new THREE.Matrix4().makeRotationY(into * 0.95);
      const put = (w: number, h: number, dx: number, y0: number, t = 0.12) => add(new THREE.BoxGeometry(w, h, t), c, new THREE.Matrix4().makeTranslation(x + into * 0.15, y0, z).multiply(turn).multiply(new THREE.Matrix4().makeTranslation(dx, 0, 0)));
      box(x - 0.03, x + 0.03, y - 0.5, y, z - 0.03, z + 0.03, "#8d939c");
      if (legs) {
        put(1.25, 0.3, 0, y - 0.6);
        put(0.56, 3.3, -0.34, y - 2.4);
        put(0.56, 3.3, 0.34, y - 2.4);
      } else {
        put(1.5, 2.3, 0, y - 1.75);
        put(0.5, 1.9 - (i % 3 === 2 ? 0 : 0.2), -0.98, y - 1.6);
        put(0.5, 1.9 - (i % 3 === 2 ? 0 : 0.2), 0.98, y - 1.6);
        if (i % 3 === 0) put(0.9, 0.5, 0, y - 0.45, 0.2);
      }
    }
  };
  rail(-10.2, 1, RACKS[0]!, false);
  rail(10.2, -1, RACKS[1]!, true);

  // ── the shoe table in the middle: three pairs on small blocks
  {
    const { x0, x1, z0, z1, tall: h } = TABLE;
    box(x0, x1, h - 0.2, h, z0, z1, WOOD);
    for (const [x, z] of [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x0 + 0.2, z1 - 0.2], [x1 - 0.2, z1 - 0.2]] as const) box(x - 0.1, x + 0.1, 0, h - 0.2, z - 0.1, z + 0.1, "#3a3f47");
    RACKS[2]!.pieces.forEach((p, i) => {
      const cx = x0 + 0.8 + i * 1.6;
      box(cx - 0.6, cx + 0.6, h, h + 0.35 + (i === 1 ? 0.25 : 0), z0 + 0.5, z1 - 0.5, CREAM);
      const top = h + 0.35 + (i === 1 ? 0.25 : 0);
      for (const dx of [-0.27, 0.27]) {
        box(cx + dx - 0.19, cx + dx + 0.19, top, top + 0.1, z0 + 0.6, z1 - 0.65, i === 2 ? "#2a211a" : "#f4f4f0");
        box(cx + dx - 0.18, cx + dx + 0.18, top + 0.1, top + 0.36, z0 + 0.62, z1 - 0.7, p.shown);
        box(cx + dx - 0.17, cx + dx + 0.17, top + 0.36, top + (i === 0 ? 0.5 : 0.85), z0 + 0.62, z0 + 1.25, p.shown);
      }
    });
  }

  // ── a plant in the corner, a stool by the mirror, three lamps on cords
  box(-10.2, -9.0, 0, 1.3, -16.4, -15.2, CORAL);
  [[0, 2.6, 0, 1], [0.5, 2.2, 0.3, 0.8], [-0.5, 2.3, -0.2, 0.8], [0.1, 3.5, -0.3, 0.7]].forEach(([dx, y, dz, r]) => add(new THREE.IcosahedronGeometry(r!, 1), C("#3f8f4d"), new THREE.Matrix4().makeTranslation(-9.6 + dx!, y!, -15.8 + dz!)));
  add(new THREE.CylinderGeometry(0.75, 0.75, 0.25, 14), C(SUNC), new THREE.Matrix4().makeTranslation(-5.0, 1.55, -16.4));
  add(new THREE.CylinderGeometry(0.12, 0.3, 1.45, 8), C("#3a3f47"), new THREE.Matrix4().makeTranslation(-5.0, 0.72, -16.4));
  for (const x of [-6, 0, 6]) {
    box(x - 0.02, x + 0.02, 11.4, tall, -9.02, -8.98, "#3a3f47");
    add(new THREE.ConeGeometry(0.95, 0.9, 14, 1, true), C(x ? TEAL : CORAL), new THREE.Matrix4().makeTranslation(x, 11.2, -9));
    add(new THREE.SphereGeometry(0.34, 10, 8), C(night ? "#fff0c4" : "#fff7e0"), new THREE.Matrix4().makeTranslation(x, 10.85, -9), true);
  }

  const group = new THREE.Group();
  const room = new THREE.Mesh(keep(mergeGeometries(parts, false)!), keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  for (const p of parts) p.dispose();
  group.add(room);
  // Shadows under what stands on the floor; the floor shines under the lamps, the spots lie on the wall behind the racks.
  const flat = (x0: number, x1: number, z0: number, z1: number, a: number, y = 0.07, c = "#000000") =>
    ({ at: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] as [number, number, number][], c, a });
  group.add(soft([
    flat(TABLE.x0 - 0.9, TABLE.x1 + 0.9, TABLE.z0 - 0.8, TABLE.z1 + 0.9, 0.55), flat(COUNTER.x0 - 0.9, COUNTER.x1 + 0.9, COUNTER.z0 - 0.8, COUNTER.z1 + 1.1, 0.55),
    flat(-W, -W + 2.6, -11.8, -2.2, 0.5), flat(W - 2.6, W, -11.8, -2.2, 0.5), flat(-10.9, -8.3, -17, -14.4, 0.55), flat(-6.2, -3.8, -17.4, -15, 0.5), flat(-10.1, -5.9, -18, -16.6, 0.35),
  ], false, keep));
  const wallSpot = (s: number) => ({ at: [[s * (W - 0.14), 1.6, -11.6], [s * (W - 0.14), 1.6, -2.4], [s * (W - 0.14), 10.4, -2.4], [s * (W - 0.14), 10.4, -11.6]] as [number, number, number][], c: "#ffd9a0", a: night ? 0.3 : 0.18 });
  group.add(soft([
    wallSpot(-1), wallSpot(1),
    ...[-6, 0, 6].map((x) => flat(x - 3, x + 3, -13, -4.4, night ? 0.22 : 0.14, 0.08, "#fff0d0")),
    flat(-2.2, -0.6, -17.5, -0.5, 0.08, 0.085, "#ffffff"), flat(3.6, 4.6, -12.5, -1, 0.08, 0.085, "#ffffff"), flat(-6.4, -5.4, -14, -2, 0.07, 0.085, "#ffffff"),
  ], true, keep));
  // (Behind the counter.)
  void dripMan(night).then((m) => group.add(m)).catch(() => {});

  // ── the sign over the counter, and the small cards on the rails: one picture
  {
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [512, 256];
    const c = cv.getContext("2d")!;
    c.fillStyle = NAVY;
    c.fillRect(0, 0, 512, 160);
    c.fillStyle = "#f6efe0";
    c.font = SIGN(96);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("DRIP SHOP", 256, 76);
    c.fillStyle = "#2a9be6";
    c.fillRect(40, 134, 432, 8);
    // (Three cards: TOPS, LEGS, SHOES.)
    RACKS.forEach((r, i) => {
      c.fillStyle = "#f6efe0";
      c.fillRect(i * 170 + 4, 168, 162, 84);
      c.fillStyle = NAVY;
      c.font = TEXT(46);
      c.fillText(r.name.toUpperCase(), i * 170 + 85, 212);
    });
    const tex = keep(new THREE.CanvasTexture(cv));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const pos: number[] = [];
    const uv: number[] = [];
    const quad = (p: [number, number, number][], u0: number, v0: number, u1: number, v1: number) => {
      const [a, b, cc, d] = p as [[number, number, number], [number, number, number], [number, number, number], [number, number, number]];
      pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
      uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };
    const z = D + 0.16;
    quad([[3.2, 8.3, z + 0.02], [9.2, 8.3, z + 0.02], [9.2, 10.18, z + 0.02], [3.2, 10.18, z + 0.02]], 0, 1 - 160 / 256, 1, 1);
    const card = (i: number, p: [number, number, number][]) => quad(p, (i * 170 + 4) / 512, 1 - 252 / 256, (i * 170 + 166) / 512, 1 - 168 / 256);
    card(0, [[-10.95, 7.0, -5.4], [-10.95, 7.0, -8.6], [-10.95, 8.6, -8.6], [-10.95, 8.6, -5.4]]);
    card(1, [[10.95, 7.0, -8.6], [10.95, 7.0, -5.4], [10.95, 8.6, -5.4], [10.95, 8.6, -8.6]]);
    card(2, [[-1.0, 0.75, TABLE.z1 + 0.02], [1.0, 0.75, TABLE.z1 + 0.02], [1.0, 1.75, TABLE.z1 + 0.02], [-1.0, 1.75, TABLE.z1 + 0.02]]);
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
    group.add(new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }))));
  }
  return group;
}
