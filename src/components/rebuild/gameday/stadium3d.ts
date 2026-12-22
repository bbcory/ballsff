/**
 * Jump In — the stadium around the 3D field (see stage3d.ts): a full bowl with two decks of crowd,
 * glowing ribbon boards, big screens behind both end zones, roof lights with beams, a night sky,
 * and the people on the sidelines (benches, coaches, officials, the chain crew).
 *
 * Positions are absolute yards: X across (0 = middle of the field), Y up, Z = −(yards from your own
 * goal line). Nothing here is part of the play; it is scenery, built once and repainted when the
 * teams change. Colors are fixed paint (a canvas can't use the app's theme tokens).
 */
import * as THREE from "three";

import { FIELD_W } from "@/lib/rebuild/play/design";

import type { Kit } from "./draw";

const HALF = FIELD_W / 2;
const hash = (a: number, b: number) => (Math.imul(a * 7919 + b * 104729 + 13, 2654435761) >>> 0) / 4294967296;
const lum = (hex: string) => {
  const n = parseInt(hex.replace("#", ""), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};

function canvasOf(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  return [cv, cv.getContext("2d") as CanvasRenderingContext2D];
}
function texOf(cv: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Rows of fans: bodies in both teams' colors, heads, the odd empty seat, aisles. */
function paintCrowd(kit: Kit, bias: number): HTMLCanvasElement {
  const [cv, c] = canvasOf(1024, 512);
  c.fillStyle = "#12141a";
  c.fillRect(0, 0, 1024, 512);
  const home = kit.mid?.c ?? kit.own?.c ?? kit.oc;
  const cols = [home, home, home, kit.ez, kit.oc, "#e6e8ee", "#2b2f37", "#8b93a1", "#c9a26b", "#1d2026", "#f4f5f7"];
  const skin = ["#8d5a3b", "#c68e6a", "#e0ac86", "#6b4226"];
  const rows = 26;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    // The step each row sits on.
    c.fillStyle = "rgba(255,255,255,0.035)";
    c.fillRect(0, y + rh - 2.5, 1024, 2.5);
    for (let i = 0; i < 128; i++) {
      // Aisles.
      if (i % 32 === 0) continue;
      const h = hash(i + r * 3 + bias, r * 17 + 5);
      if (h < 0.05) continue;
      const x = i * 8 + (r % 2) * 4;
      c.fillStyle = cols[Math.floor(hash(i * 5 + 1 + bias, r * 3 + 9) * cols.length)] as string;
      c.fillRect(x - 3.2, y + rh * 0.42, 6.4, rh * 0.58);
      c.fillStyle = skin[Math.floor(hash(i + 11, r + bias) * skin.length)] as string;
      c.beginPath();
      c.arc(x, y + rh * 0.3, 2.7, 0, Math.PI * 2);
      c.fill();
      // Hats and raised arms here and there.
      if (h > 0.82) {
        c.fillStyle = cols[Math.floor(h * 97) % cols.length] as string;
        c.fillRect(x - 2.8, y + rh * 0.14, 5.6, 2.4);
      }
    }
  }
  // Darker toward the back of the deck, so the bowl has depth.
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "rgba(0,0,0,0.42)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 1024, 512);
  return cv;
}

/** A glowing ribbon board: the home team, BB Sports, the visitors, round and round. */
function paintRibbon(kit: Kit): HTMLCanvasElement {
  const [cv, c] = canvasOf(2048, 64);
  const home = kit.mid?.c ?? kit.own?.c ?? kit.oc;
  const names = [(kit.own?.name ?? "HOME").toUpperCase(), "BB SPORTS", kit.ezName.toUpperCase() || "VISITORS", "JUMP IN"];
  const fills = [kit.own?.c ?? kit.oc, "#0c0f16", kit.ez, "#0c0f16"];
  const seg = 2048 / 8;
  for (let i = 0; i < 8; i++) {
    const bg = fills[i % 4] as string;
    c.fillStyle = bg;
    c.fillRect(i * seg, 0, seg, 64);
    c.fillStyle = bg === "#0c0f16" ? (i % 4 === 1 ? "#ffd21f" : home) : lum(bg) > 0.6 ? "#10141a" : "#ffffff";
    c.font = "900 40px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const text = names[i % 4] as string;
    const tw = c.measureText(text).width;
    c.save();
    c.translate(i * seg + seg / 2, 34);
    if (tw > seg * 0.88) c.scale((seg * 0.88) / tw, 1);
    c.fillText(text, 0, 0);
    c.restore();
  }
  // LED dots.
  c.fillStyle = "rgba(0,0,0,0.22)";
  for (let x = 0; x < 2048; x += 4) c.fillRect(x, 0, 1, 64);
  for (let y = 0; y < 64; y += 4) c.fillRect(0, y, 2048, 1);
  return cv;
}

/** The big screen behind an end zone. */
function paintBoard(kit: Kit): HTMLCanvasElement {
  const [cv, c] = canvasOf(1024, 384);
  c.fillStyle = "#06080d";
  c.fillRect(0, 0, 1024, 384);
  const a = kit.own?.c ?? kit.oc;
  const b = kit.ez;
  const g = c.createLinearGradient(0, 0, 1024, 0);
  g.addColorStop(0, a);
  g.addColorStop(0.42, "#0a0d14");
  g.addColorStop(0.58, "#0a0d14");
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(14, 14, 996, 356);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = lum(a) > 0.6 ? "#10141a" : "#ffffff";
  c.font = "900 92px system-ui, sans-serif";
  const fit = (text: string, x: number, y: number, max: number) => {
    const tw = c.measureText(text).width;
    c.save();
    c.translate(x, y);
    if (tw > max) c.scale(max / tw, 1);
    c.fillText(text, 0, 0);
    c.restore();
  };
  fit((kit.own?.name ?? "").toUpperCase(), 210, 200, 330);
  c.fillStyle = lum(b) > 0.6 ? "#10141a" : "#ffffff";
  fit(kit.ezName.toUpperCase(), 814, 200, 330);
  c.fillStyle = "#ffd21f";
  c.font = "900 70px system-ui, sans-serif";
  c.fillText("BB SPORTS", 512, 150);
  c.fillStyle = "#ffffff";
  c.font = "800 44px system-ui, sans-serif";
  c.fillText("JUMP IN", 512, 232);
  c.fillStyle = "rgba(0,0,0,0.2)";
  for (let x = 0; x < 1024; x += 4) c.fillRect(x, 0, 1, 384);
  for (let y = 0; y < 384; y += 4) c.fillRect(0, y, 1024, 1);
  return cv;
}

function paintSky(): HTMLCanvasElement {
  const [cv, c] = canvasOf(512, 512);
  const g = c.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, "#03050c");
  g.addColorStop(0.5, "#0a1226");
  g.addColorStop(0.72, "#1c2a4d");
  g.addColorStop(0.82, "#3a3a5e");
  g.addColorStop(1, "#141826");
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    const x = hash(i, 3) * 512;
    const y = hash(i, 9) * 300;
    c.fillStyle = `rgba(255,255,255,${0.25 + hash(i, 21) * 0.6})`;
    c.fillRect(x, y, hash(i, 5) > 0.9 ? 2 : 1, 1);
  }
  return cv;
}

function glowTex(): THREE.CanvasTexture {
  const [cv, c] = canvasOf(128, 128);
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.22, "rgba(255,250,230,0.6)");
  g.addColorStop(1, "rgba(255,250,230,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return texOf(cv);
}

/** A point on the rounded rectangle the bowl is wrapped around, and the way out from it. t runs 0…1 round the stadium. */
function ringAt(t: number, a: number, b: number, r: number): [number, number, number, number] {
  const sx = a - r;
  const sz = b - r;
  const arc = (Math.PI / 2) * r;
  const per = 4 * (sx + sz) + 4 * arc;
  let d = (((t % 1) + 1) % 1) * per;
  // Start at the middle of the right-hand side and go round.
  const legs: [number, (u: number) => [number, number, number, number]][] = [
    [sz, (u) => [a, -u, 1, 0]],
    [arc, (u) => [sx + Math.cos(u / r) * r, -sz - Math.sin(u / r) * r, Math.cos(u / r), -Math.sin(u / r)]],
    [2 * sx, (u) => [sx - u, -b, 0, -1]],
    [arc, (u) => [-sx - Math.sin(u / r) * r, -sz - Math.cos(u / r) * r, -Math.sin(u / r), -Math.cos(u / r)]],
    [2 * sz, (u) => [-a, -sz + u, -1, 0]],
    [arc, (u) => [-sx - Math.cos(u / r) * r, sz + Math.sin(u / r) * r, -Math.cos(u / r), Math.sin(u / r)]],
    [2 * sx, (u) => [-sx + u, b, 0, 1]],
    [arc, (u) => [sx + Math.sin(u / r) * r, sz + Math.cos(u / r) * r, Math.sin(u / r), Math.cos(u / r)]],
    [sz, (u) => [a, sz - u, 1, 0]],
  ];
  for (const [len, f] of legs) {
    if (d <= len) return f(d);
    d -= len;
  }
  return [a, 0, 1, 0];
}

/** One band of the bowl swept all the way round: from (out0, y0) to (out1, y1) measured from the ring. */
function sweep(a: number, b: number, r: number, out0: number, y0: number, out1: number, y1: number, uRepeat: number, mat: THREE.Material): THREE.Mesh {
  const N = 96;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const [x, z, nx, nz] = ringAt(i / N, a, b, r);
    pos.push(x + nx * out0, y0, z + nz * out0, x + nx * out1, y1, z + nz * out1);
    // Wound so that words read the right way round from inside the bowl.
    uv.push((1 - i / N) * uRepeat, 0, (1 - i / N) * uRepeat, 1);
    if (i < N) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  return m;
}

export interface Stadium {
  group: THREE.Group;
  /** Repaint everything that carries team colors. */
  setKit(kit: Kit): void;
  /** Per-frame life: the ribbons scroll, the crowd sways, and it all brightens on a big play. */
  tick(clock: number, hype: number): void;
  /** Put a word up on the big screens and ribbon boards for a few seconds (TOUCHDOWN, SACK…). */
  celebrate(text: string, color: string): void;
  dispose(): void;
}

export function buildStadium(): Stadium {
  const group = new THREE.Group();
  // The ring everything wraps around sits just outside the apron; the field's middle is 50 yards up from the goal line.
  const A = HALF + 10;
  const B = 60 + 11;
  const R = 20;
  const ring = new THREE.Group();
  ring.position.z = -50;
  group.add(ring);

  const crowdLow = new THREE.MeshBasicMaterial({ color: 0xc4c9d6, side: THREE.DoubleSide });
  const crowdUp = new THREE.MeshBasicMaterial({ color: 0x9aa0b0, side: THREE.DoubleSide });
  const ribbon = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });
  const ribbon2 = new THREE.MeshBasicMaterial({ color: 0xdddddd, side: THREE.DoubleSide, fog: false });
  const concrete = new THREE.MeshLambertMaterial({ color: 0x20242d, side: THREE.DoubleSide });
  const dark = new THREE.MeshLambertMaterial({ color: 0x0d0f15, side: THREE.DoubleSide });
  const board = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });

  // Ground between the apron and the wall, the wall with its ribbon board, then the two decks.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 520), new THREE.MeshLambertMaterial({ color: 0x0b0d12 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.06, -50);
  group.add(floor);
  ring.add(sweep(A, B, R, -6, 0.01, 0.2, 0.01, 1, new THREE.MeshLambertMaterial({ color: 0x3a3f4a, side: THREE.DoubleSide })));
  ring.add(sweep(A, B, R, 0, 0, 0, 1.25, 10, ribbon));
  ring.add(sweep(A, B, R, 0, 1.25, 0.4, 2.3, 1, concrete));
  ring.add(sweep(A, B, R, 0.4, 2.3, 27, 19, 14, crowdLow));
  ring.add(sweep(A, B, R, 25.5, 19, 25.5, 22.2, 6, ribbon2));
  ring.add(sweep(A, B, R, 25.5, 22.2, 27.5, 22.4, 1, dark));
  ring.add(sweep(A, B, R, 27.5, 22.4, 56, 47, 12, crowdUp));
  ring.add(sweep(A, B, R, 56, 47, 56, 53, 1, dark));
  ring.add(sweep(A, B, R, 56, 53, 46, 55, 1, dark));
  // A strip of white light under the roof edge.
  const rim = new THREE.MeshBasicMaterial({ color: 0xfff6dc, side: THREE.DoubleSide, fog: false });
  rim.color.multiplyScalar(9);
  ring.add(sweep(A, B, R, 46, 54.6, 46, 53.6, 1, rim));

  // Big screens behind both end zones, on top of the lower deck.
  const boards: THREE.Mesh[] = [];
  for (const far of [true, false]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(54, 20), board);
    m.position.set(0, 36, far ? -(110 + 11 + 33) : 10 + 11 + 33);
    m.rotation.y = far ? 0 : Math.PI;
    m.rotation.x = far ? 0.12 : -0.12;
    group.add(m);
    boards.push(m);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(57, 22.5, 1.2), dark);
    frame.position.copy(m.position);
    frame.position.z += far ? -0.8 : 0.8;
    frame.rotation.copy(m.rotation);
    group.add(frame);
  }

  // Roof lights: banks at the four corners and along both sides, each with a glow and a faint beam to the grass.
  const glow = new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.028, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const bankMat = new THREE.MeshBasicMaterial({ color: 0xfffbe8, fog: false });
  bankMat.color.multiplyScalar(12);
  for (const sx of [-1, 1])
    for (const abs of [-4, 28, 72, 104]) {
      const x = sx * (A + 47);
      const bank = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3.2, 16), bankMat);
      bank.position.set(x, 55.5, -abs);
      group.add(bank);
      const s = new THREE.Sprite(glow);
      s.position.set(x - sx * 1.5, 55.5, -abs);
      s.scale.set(50, 50, 1);
      group.add(s);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(30, 78, 20, 1, true), beamMat);
      // The cone's tip sits at the lights and it opens toward the middle of the field.
      const tx = sx * 6;
      const dir = new THREE.Vector3(tx - x, -55.5, 0).normalize();
      cone.position.set(x + dir.x * 39, 55.5 + dir.y * 39, -abs);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
      group.add(cone);
    }

  // The night sky.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 16), new THREE.MeshBasicMaterial({ map: texOf(paintSky()), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.position.set(0, -40, -50);
  group.add(sky);

  // Benches and the people on the sidelines.
  const benchMat = new THREE.MeshLambertMaterial({ color: 0xbfc5cf });
  for (const sx of [-1, 1]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 30), benchMat);
    bench.position.set(sx * (HALF + 6.6), 0.3, -50);
    group.add(bench);
    for (const abs of [33, 67]) {
      const cooler = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 10), new THREE.MeshLambertMaterial({ color: 0xf07a1a }));
      cooler.position.set(sx * (HALF + 5.4), 1.05, -abs);
      group.add(cooler);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 2), benchMat);
      table.position.set(sx * (HALF + 5.4), 0.3, -abs);
      group.add(table);
    }
  }
  const PEOPLE = 150;
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.34, 0.95, 3, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), PEOPLE);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }), PEOPLE);
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 1.0, 0.34), new THREE.MeshLambertMaterial({ color: 0xffffff }), PEOPLE);
  for (const m of [bodies, heads, legs]) {
    m.frustumCulled = false;
    group.add(m);
  }

  let crowdTexLow: THREE.Texture | null = null;
  let crowdTexUp: THREE.Texture | null = null;
  let ribbonTex: THREE.Texture | null = null;
  let ribbonTex2: THREE.Texture | null = null;
  let boardTex: THREE.Texture | null = null;

  const setKit = (kit: Kit) => {
    for (const t of [crowdTexLow, crowdTexUp, ribbonTex, ribbonTex2, boardTex]) t?.dispose();
    crowdTexLow = texOf(paintCrowd(kit, 0), true);
    crowdTexUp = texOf(paintCrowd(kit, 40), true);
    crowdLow.map = crowdTexLow;
    crowdUp.map = crowdTexUp;
    ribbonTex = texOf(paintRibbon(kit), true);
    ribbonTex2 = texOf(paintRibbon(kit), true);
    ribbon.map = ribbonTex;
    ribbon2.map = ribbonTex2;
    boardTex = texOf(paintBoard(kit));
    board.map = boardTex;
    for (const m of [crowdLow, crowdUp, ribbon, ribbon2, board]) m.needsUpdate = true;

    // Who's standing where. Left sideline is the team in colors, right is the team in white.
    const mine = kit.swap ? "#f4f5f7" : kit.oc;
    const mineHat = kit.swap ? kit.dc : kit.oc2;
    const theirs = kit.swap ? kit.oc : "#f4f5f7";
    const theirsHat = kit.swap ? kit.oc2 : kit.dc;
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    const skin = ["#8d5a3b", "#c68e6a", "#e0ac86", "#6b4226"];
    let n = 0;
    const put = (x: number, abs: number, shirt: string, head: string, pants: string, tall = 1) => {
      if (n >= PEOPLE) return;
      m4.makeScale(1, tall, 1).setPosition(x, 1.0 + 0.82 * tall, -abs);
      bodies.setMatrixAt(n, m4);
      bodies.setColorAt(n, col.set(shirt));
      m4.makeScale(1, 1, 1).setPosition(x, 1.0 + 1.72 * tall, -abs);
      heads.setMatrixAt(n, m4);
      heads.setColorAt(n, col.set(head));
      m4.makeScale(1, 1, 1).setPosition(x, 0.5, -abs);
      legs.setMatrixAt(n, m4);
      legs.setColorAt(n, col.set(pants));
      n++;
    };
    for (const [sx, shirt, hat] of [
      [-1, mine, mineHat],
      [1, theirs, theirsHat],
    ] as const) {
      // Players standing along the bench area, two deep, a few with helmets on.
      for (let i = 0; i < 44; i++) {
        const row = i % 2;
        const abs = 30 + (i >> 1) * 1.85 + hash(i, sx + 5) * 0.9;
        const helmet = hash(i, 31 + sx) > 0.45;
        put(sx * (HALF + 3.4 + row * 1.7 + hash(i, 77) * 0.5), abs, shirt, helmet ? hat : (skin[i % 4] as string), lum(shirt) > 0.6 ? hat : "#e9eaee", 1.05);
      }
      // Coaches up at the sideline in dark pullovers and headsets.
      for (let i = 0; i < 7; i++) put(sx * (HALF + 1.5 + hash(i, 3) * 0.8), 36 + i * 4.6 + hash(i, sx + 9) * 2, i % 3 === 0 ? "#f4f5f7" : "#161a22", skin[(i + 1) % 4] as string, "#2a2e38");
      // Photographers and camera crews kneeling along the end lines and corners.
      for (let i = 0; i < 9; i++) put(sx * (4 + i * 2.1), i % 2 ? -13.5 : 113.5, "#3b4252", skin[i % 4] as string, "#1a1d24", 0.7);
      // Security and staff in yellow jackets facing the stands.
      for (let i = 0; i < 12; i++) put(sx * (HALF + 8.6), 2 + i * 8.6, "#e3c400", skin[(i + 2) % 4] as string, "#1a1d24", 0.95);
    }
    bodies.count = heads.count = legs.count = n;
    for (const m of [bodies, heads, legs]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };

  let partyTex: THREE.Texture | null = null;
  let partyUntil = -1;
  let now = 0;
  const celebrate = (text: string, color: string) => {
    const [cv, c] = canvasOf(1024, 384);
    c.fillStyle = color;
    c.fillRect(0, 0, 1024, 384);
    const g = c.createRadialGradient(512, 192, 40, 512, 192, 620);
    g.addColorStop(0, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 384);
    c.font = "900 170px system-ui, sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const tw = c.measureText(text).width;
    c.save();
    c.translate(512, 200);
    if (tw > 940) c.scale(940 / tw, 1);
    c.lineWidth = 14;
    c.strokeStyle = "rgba(0,0,0,0.55)";
    c.strokeText(text, 0, 0);
    c.fillStyle = lum(color) > 0.7 ? "#10141a" : "#ffffff";
    c.fillText(text, 0, 0);
    c.restore();
    partyTex?.dispose();
    partyTex = texOf(cv);
    board.map = partyTex;
    board.needsUpdate = true;
    partyUntil = now + 4.5;
  };

  const tick = (clock: number, hype: number) => {
    now = clock;
    if (partyUntil > 0 && clock > partyUntil) {
      partyUntil = -1;
      board.map = boardTex;
      board.needsUpdate = true;
    }
    // The boards pulse while the place is going off.
    const pulse = 1 + hype * (0.5 + 0.5 * Math.sin(clock * 18));
    // (Values over 1 are what the glow pass picks up: the boards are lights, not paint.)
    ribbon.color.setScalar(3.4 * pulse);
    ribbon2.color.setScalar(3 * pulse);
    board.color.setScalar(partyUntil > 0 ? 5 + 1.5 * Math.sin(clock * 14) : 3.2);
    if (ribbonTex) ribbonTex.offset.x = clock * 0.012;
    if (ribbonTex2) ribbonTex2.offset.x = -clock * 0.02;
    // The crowd bounces a little all the time and a lot when something big happens.
    const amp = 0.0016 + hype * 0.009;
    if (crowdTexLow) crowdTexLow.offset.y = Math.sin(clock * (5 + hype * 6)) * amp;
    if (crowdTexUp) crowdTexUp.offset.y = Math.sin(clock * (4.3 + hype * 6) + 1.3) * amp;
    const k = 0.78 + hype * 0.32;
    crowdLow.color.setRGB(k * 0.98, k, k * 1.06);
    crowdUp.color.setRGB(k * 0.74, k * 0.76, k * 0.84);
  };

  const dispose = () => {
    for (const t of [crowdTexLow, crowdTexUp, ribbonTex, ribbonTex2, boardTex, partyTex]) t?.dispose();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[];
        for (const x of Array.isArray(mat) ? mat : [mat]) x.dispose();
      }
    });
  };

  return { group, setKit, tick, celebrate, dispose };
}
