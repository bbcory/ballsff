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

import { bodyShapes, capGeometry, HEAD_Y, isShared, paintPlayer, standing, type Paint, type Stand } from "./body3d";
import type { Kit } from "./draw";
import { beamMaterial, bevel, pbr, rounded } from "./look3d";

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

/** What people in the stands are wearing: mostly the home team, some visitors, the rest coats and hoodies. */
function crowdColors(kit: Kit): string[] {
  const home = kit.mid?.c ?? kit.own?.c ?? kit.oc;
  const away = home === kit.ez ? kit.oc : kit.ez;
  return [home, home, home, home, "#1b1e26", "#2a2f3a", "#d9dce3", away, "#3a3f4a", home, "#141821", "#7d8594", "#5a4a3a", "#23304a"];
}
const mixHex = (hex: string, k: number, to = 14) => {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (c: number) => Math.round(c * (1 - k) + to * k);
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

/** The far rows, painted: small, dim and soft, so they read as a full house and not a pattern. */
function paintCrowd(kit: Kit, bias: number): HTMLCanvasElement {
  const [cv, c] = canvasOf(2048, 1024);
  c.fillStyle = "#0b0d13";
  c.fillRect(0, 0, 2048, 1024);
  const cols = crowdColors(kit);
  const skin = ["#7a5038", "#a9785a", "#c0957a", "#55361f"];
  const rows = 34;
  const rh = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    for (let i = 0; i < 170; i++) {
      // Aisles, and a few empty seats.
      if (i % 34 < 1) continue;
      const h = hash(i + r * 3 + bias, r * 17 + 5);
      if (h < 0.06) continue;
      // Nobody sits on a grid.
      const x = i * 12.05 + (r % 2) * 6 + (hash(i, r + 7 + bias) - 0.5) * 5;
      const up = (hash(i + 3, r * 5 + bias) - 0.5) * 6;
      const dim = 0.3 + hash(i * 3, r + bias) * 0.35;
      const w = 5 + hash(i, r * 7) * 1.6;
      c.fillStyle = mixHex(cols[Math.floor(hash(i * 5 + 1 + bias, r * 3 + 9) * cols.length)] as string, dim);
      c.beginPath();
      c.roundRect(x - w, y + rh * 0.42 + up, w * 2, rh * 0.75, 4);
      c.fill();
      if (h > 0.86) {
        // Arms up.
        c.fillRect(x - w, y + rh * 0.08 + up, 2.4, rh * 0.5);
        c.fillRect(x + w - 2.4, y + rh * 0.02 + up, 2.4, rh * 0.55);
      }
      c.fillStyle = mixHex(skin[Math.floor(hash(i + 11, r + bias) * skin.length)] as string, dim * 0.8);
      c.beginPath();
      c.arc(x, y + rh * 0.3 + up, 3.7, 0, Math.PI * 2);
      c.fill();
      if (h > 0.55 && h < 0.8) {
        c.fillStyle = mixHex(h > 0.68 ? (cols[0] as string) : "#20242c", dim);
        c.beginPath();
        c.arc(x, y + rh * 0.27 + up, 3.9, Math.PI, 0);
        c.fill();
      }
    }
  }
  // Darker toward the back of the deck, so the bowl has depth.
  const g = c.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, "rgba(4,6,12,0.72)");
  g.addColorStop(0.7, "rgba(4,6,12,0.18)");
  g.addColorStop(1, "rgba(4,6,12,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 2048, 1024);
  return cv;
}

/** One fan as a cut-out: jacket or jersey, face, hair or a cap, and what his arms are doing. */
function paintFan(shirt: string, k: number): HTMLCanvasElement {
  const [cv, c] = canvasOf(64, 96);
  const skin = ["#8d5a3b", "#c68e6a", "#d9a98a", "#5d3b25"][k % 4] as string;
  const lit = (hex: string, d: number) => mixHex(hex, d, 10);
  c.lineCap = "round";
  const arms = k % 5;
  // Sleeves first, behind the body.
  c.strokeStyle = lit(shirt, 0.34);
  c.lineWidth = 11;
  c.beginPath();
  if (arms === 0) (c.moveTo(18, 52), c.lineTo(9, 22), c.moveTo(46, 52), c.lineTo(56, 20));
  else if (arms === 1) (c.moveTo(46, 52), c.lineTo(57, 26));
  else (c.moveTo(18, 52), c.lineTo(15, 80), c.moveTo(46, 52), c.lineTo(49, 80));
  c.stroke();
  c.fillStyle = skin;
  for (const [x, y] of arms === 0 ? [[8, 15], [57, 13]] : arms === 1 ? [[58, 19]] : []) {
    c.beginPath();
    c.arc(x as number, y as number, 5, 0, Math.PI * 2);
    c.fill();
  }
  // Body, lit from above.
  const g = c.createLinearGradient(0, 40, 0, 96);
  g.addColorStop(0, lit(shirt, 0.1));
  g.addColorStop(1, lit(shirt, 0.62));
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(14, 40, 36, 60, 12);
  c.fill();
  // Neck, head, hair.
  c.fillStyle = lit(skin, 0.3);
  c.fillRect(27, 33, 10, 10);
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(32, 25, 9.5, 11.5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = k % 3 === 0 ? lit(shirt, 0.15) : (["#1c1512", "#3a2618", "#16130f"][k % 3] as string);
  c.beginPath();
  c.ellipse(32, 20, 10.5, 9, 0, Math.PI, 0);
  c.fill();
  if (k % 3 === 0) c.fillRect(20, 18.5, 24, 3.5);
  // A scarf in someone else's color now and then.
  if (k % 4 === 1) {
    c.fillStyle = "#e6e8ee";
    c.fillRect(20, 40, 24, 6);
  }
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

/** Eleven rows of empty seats and the steps between them. */
function rowTex(): THREE.CanvasTexture {
  const [cv, c] = canvasOf(64, 704);
  c.fillStyle = "#15181f";
  c.fillRect(0, 0, 64, 704);
  for (let r = 0; r < 11; r++) {
    const y = r * 64;
    const g = c.createLinearGradient(0, y + 8, 0, y + 46);
    g.addColorStop(0, "#6a7388");
    g.addColorStop(1, "#262b36");
    c.fillStyle = g;
    for (const x of [3, 35]) (c.beginPath(), c.roundRect(x, y + 8, 26, 38, 6), c.fill());
    c.fillStyle = "#07090d";
    c.fillRect(0, y + 50, 64, 6);
  }
  return texOf(cv, true);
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
  m.renderOrder = 4;
  return m;
}

export interface Stadium {
  group: THREE.Group;
  /** Repaint everything that carries team colors. */
  setKit(kit: Kit): void;
  /** Make now what these colors will need, while nobody is looking (the slow part of setKit). */
  readyFor?(kit: Kit): void;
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
  const concrete = pbr("concrete", { color: 0x2c313c, side: THREE.DoubleSide }, [90, 1], 0.8);
  const dark = pbr("concrete", { color: 0x12151d, roughness: 0.9, side: THREE.DoubleSide }, [70, 2], 0.6);
  const board = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });

  // Ground between the apron and the wall, the wall with its ribbon board, then the two decks.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 520), new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.06, -50);
  floor.renderOrder = 5;
  group.add(floor);
  ring.add(sweep(A, B, R, -6, 0.01, 0.2, 0.01, 1, pbr("concrete", { color: 0x474c58, side: THREE.DoubleSide }, [64, 1], 1)));
  ring.add(sweep(A, B, R, 0, 0, 0, 1.25, 10, ribbon));
  // The wall's top edge is a rolled steel rail, so it catches the lights all the way round.
  const steel = new THREE.MeshStandardMaterial({ color: 0x9aa3b2, roughness: 0.34, metalness: 0.75, side: THREE.DoubleSide, envMapIntensity: 1.3 });
  for (const [a, b, c, d] of [[-0.05, 1.25, -0.1, 1.32], [-0.1, 1.32, -0.05, 1.4], [-0.05, 1.4, 0.08, 1.42]] as const) ring.add(sweep(A, B, R, a, b, c, d, 1, steel));
  ring.add(sweep(A, B, R, 0.05, 1.38, 0.4, 2.3, 1, concrete));
  // Behind the cut-out fans: rows of dark seats, stepped. (It was the painted crowd again, which showed through as slashes.)
  const seats = new THREE.MeshBasicMaterial({ map: rowTex(), color: 0x4a4f5c, side: THREE.DoubleSide });
  ring.add(sweep(A, B, R, 0.4, 2.3, 21, 15.23, 150, seats));
  ring.add(sweep(A, B, R, 21, 15.23, 27, 19, 14, crowdLow));
  ring.add(sweep(A, B, R, 25.5, 19, 25.5, 22.2, 6, ribbon2));
  ring.add(sweep(A, B, R, 25.5, 22.2, 27.5, 22.4, 1, dark));
  ring.add(sweep(A, B, R, 27.5, 22.4, 56, 47, 12, crowdUp));
  ring.add(sweep(A, B, R, 56, 47, 56, 53, 1, dark));
  ring.add(sweep(A, B, R, 56, 53, 46, 55, 1, dark));
  // A strip of white light under the roof edge.
  const rim = new THREE.MeshBasicMaterial({ color: 0xfff6dc, side: THREE.DoubleSide, fog: false });
  rim.color.multiplyScalar(4.5);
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
    const frame = new THREE.Mesh(bevel(57, 22.5, 1.8, 0.5, 3), dark);
    frame.position.copy(m.position);
    frame.position.z += far ? -1.1 : 1.1;
    frame.rotation.copy(m.rotation);
    group.add(frame);
  }

  // Roof lights: banks at the four corners and along both sides, each with a glow and a faint beam to the grass.
  const glow = new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const beamMat = beamMaterial();
  // Each bank is a steel frame holding rows of lamps, and the lamps are the light.
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.2, emissive: 0xfff3d6, emissiveIntensity: 16, fog: false });
  const lampGeo = new THREE.SphereGeometry(0.62, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  lampGeo.scale(1, 0.35, 1);
  const lamps: THREE.Matrix4[] = [];
  const lamp = new THREE.Object3D();
  for (const sx of [-1, 1])
    for (const abs of [-4, 28, 72, 104]) {
      const x = sx * (A + 47);
      const bank = new THREE.Mesh(bevel(1.1, 5.4, 17.4, 0.3, 3), steel);
      bank.position.set(x, 55.5, -abs);
      group.add(bank);
      for (let r = 0; r < 3; r++)
        for (let k = 0; k < 10; k++) {
          lamp.position.set(x - sx * 0.6, 55.5 + (r - 1) * 1.65, -abs + (k - 4.5) * 1.65);
          lamp.rotation.set(0, 0, sx * 1.95);
          lamp.updateMatrix();
          lamps.push(lamp.matrix.clone());
        }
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

  const lit = new THREE.InstancedMesh(lampGeo, lampMat, lamps.length);
  lamps.forEach((m, i) => lit.setMatrixAt(i, m));
  lit.frustumCulled = false;
  group.add(lit);

  // The night sky.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 24, 16), new THREE.MeshBasicMaterial({ map: texOf(paintSky()), side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.position.set(0, -40, -50);
  sky.renderOrder = 6;
  group.add(sky);

  // Benches and the people on the sidelines.
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xaab1bd, roughness: 0.38, metalness: 0.7 });
  const tub = pbr("vinyl", { color: 0xf0701a, roughness: 0.9 }, 3, 0.5);
  for (const sx of [-1, 1]) {
    const bench = new THREE.Mesh(bevel(0.7, 0.55, 30, 0.09, 3), benchMat);
    bench.position.set(sx * (HALF + 6.6), 0.3, -50);
    group.add(bench);
    for (const abs of [33, 67]) {
      const cooler = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.45], [0.3, 0.45], [0.37, 0.41], [0.42, 0.33], [0.42, 0.24], [0.4, 0.2], [0.4, -0.38], [0.36, -0.45]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 20), tub);
      cooler.position.set(sx * (HALF + 5.4), 1.05, -abs);
      group.add(cooler);
      const table = new THREE.Mesh(bevel(1.2, 0.6, 2, 0.06, 2), benchMat);
      table.position.set(sx * (HALF + 5.4), 0.3, -abs);
      group.add(table);
    }
  }
  // The people on the sidelines wear the same bodies as the players, frozen in a stance and drawn by the dozen.
  const stances: Record<Stand, THREE.BufferGeometry> = { stand: rounded(standing(0.35, "stand")), hips: rounded(standing(0.35, "hips")), folded: rounded(standing(0.6, "folded")) };
  const cap = capGeometry();
  const crew = new THREE.Group();
  group.add(crew);
  const clearCrew = () => {
    for (const o of [...crew.children]) {
      const m = o as THREE.InstancedMesh;
      crew.remove(m);
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map?.dispose();
      mat.dispose();
      m.dispose();
    }
  };
  // The first rows of the lower deck are cut-outs of real-looking fans, a dozen kinds, each kind bouncing on its own beat.
  const fans: THREE.InstancedMesh[] = [];
  const FANS = 14;
  {
    const card = new THREE.PlaneGeometry(1.25, 1.88);
    card.translate(0, 0.72, 0);
    const spots: THREE.Matrix4[][] = Array.from({ length: FANS }, () => []);
    const o3 = new THREE.Object3D();
    for (let r = 0; r < 11; r++) {
      const n = 330 + r * 9;
      for (let i = 0; i < n; i++) {
        if (hash(i + r * 7, 71) < 0.05 || i % 33 === 0) continue;
        const [x, z, nx, nz] = ringAt((i + (r % 2) * 0.5) / n, A, B, R);
        const out = 0.75 + r * 1.92;
        o3.position.set(x + nx * out + (hash(i, r) - 0.5) * 0.3, 2.3 + r * 1.206 + (hash(i, r + 9) - 0.5) * 0.24, z + nz * out);
        o3.rotation.set(0, Math.atan2(-nx, -nz), 0);
        o3.scale.setScalar(0.92 + hash(i, r + 31) * 0.2);
        o3.updateMatrix();
        (spots[Math.floor(hash(i * 3 + 1, r * 11 + 2) * FANS)] as THREE.Matrix4[]).push(o3.matrix.clone());
      }
    }
    spots.forEach((list) => {
      const m = new THREE.InstancedMesh(card, new THREE.MeshBasicMaterial({ color: 0xffffff, alphaTest: 0.5, side: THREE.FrontSide }), list.length);
      list.forEach((x, i) => m.setMatrixAt(i, x));
      m.frustumCulled = false;
      fans.push(m);
      ring.add(m);
    });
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

    const cols = crowdColors(kit);
    fans.forEach((m, i) => {
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.map = texOf(paintFan(cols[i % cols.length] as string, i));
      mat.needsUpdate = true;
    });

    // Who's standing where. Left sideline is the team in colors, right is the team in white.
    clearCrew();
    const skins = ["#8d5a3b", "#c68e6a", "#e0ac86", "#6b4226"];
    const base: Paint = { jersey: "#ffffff", trim: "#ffffff", ink: "#ffffff", outline: "rgba(0,0,0,0)", pants: "#23262e", stripe: "#23262e", sock: "#15171c", skin: "#8d5a3b", glove: "#8d5a3b", shoe: "#101216" };
    const outfits = new Map<string, { paint: Paint; stance: Stand; top: "helmet" | "cap" | "bare"; hat: string; num: string; at: THREE.Matrix4[] }>();
    const o3 = new THREE.Object3D();
    const put = (key: string, x: number, abs: number, face: number, paint: Partial<Paint>, stance: Stand, top: "helmet" | "cap" | "bare", hat: string, num = "", size = 1.42) => {
      const skin = paint.skin ?? base.skin;
      const o = outfits.get(key) ?? { paint: { ...base, glove: skin, ...paint }, stance, top, hat, num, at: [] };
      outfits.set(key, o);
      o3.position.set(x, 0, -abs);
      o3.rotation.set(0, face, 0);
      o3.scale.set(size, size * (0.96 + hash(Math.round(abs * 10), 3) * 0.08), size);
      o3.updateMatrix();
      o.at.push(o3.matrix.clone());
    };
    const mine = kit.swap ? { jersey: "#f1f2f5", trim: kit.dc, pants: "#eceef2", hat: kit.dc } : { jersey: kit.oc, trim: kit.oc2, pants: lum(kit.oc2) > 0.75 ? "#e9eaee" : kit.oc2, hat: lum(kit.oc2) > 0.9 ? kit.oc : kit.oc2 };
    const theirs = kit.swap ? { jersey: kit.oc, trim: kit.oc2, pants: lum(kit.oc2) > 0.75 ? "#e9eaee" : kit.oc2, hat: lum(kit.oc2) > 0.9 ? kit.oc : kit.oc2 } : { jersey: "#f1f2f5", trim: kit.dc, pants: "#eceef2", hat: kit.dc };
    const kinds: Stand[] = ["stand", "hips", "folded", "hips"];
    for (const [sx, t] of [[-1, mine], [1, theirs]] as const) {
      const inward = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
      // Players along the bench area, two and three deep, some with helmets on, all looking at the field.
      for (let i = 0; i < 40; i++) {
        const row = i % 3;
        const k = i % 4;
        const abs = 31 + i * 0.96 + hash(i, sx + 5) * 0.8;
        put(`p${sx}${k}`, sx * (HALF + 4 + row * 1.5 + hash(i, 77) * 0.7), abs, inward + (hash(i, 19) - 0.5) * 1.1, { jersey: t.jersey, trim: t.trim, ink: lum(t.jersey) > 0.6 ? t.trim : "#ffffff", pants: t.pants, stripe: t.trim, sock: lum(t.jersey) > 0.6 ? t.trim : t.jersey, skin: skins[k] as string }, kinds[k] as Stand, k % 2 ? "bare" : "helmet", t.hat, String([58, 24, 91, 12][k]));
      }
      // Coaches in team pullovers and caps up near the line.
      for (let i = 0; i < 6; i++) put(`c${sx}${i % 2}`, sx * (HALF + 2.6 + hash(i, 3) * 0.7), 37 + i * 5.1 + hash(i, sx + 9) * 2, inward + (hash(i, 7) - 0.5) * 0.7, { jersey: i % 2 ? "#1a1e27" : lum(t.jersey) > 0.6 ? t.trim : t.jersey, trim: "#2a2f3a", pants: i % 2 ? "#a99878" : "#22262f", stripe: i % 2 ? "#a99878" : "#22262f", skin: skins[(i % 2) + 1] as string }, i % 2 ? "folded" : "hips", "cap", lum(t.jersey) > 0.6 ? t.trim : t.jersey);
      // Photographers at the end lines, and staff in yellow facing the stands.
      for (let i = 0; i < 7; i++) put("photo", sx * (4 + i * 2.5), i % 2 ? -13.8 : 113.8, i % 2 ? 0 : Math.PI, { jersey: "#3b4252", trim: "#2b303b", skin: skins[1] as string }, "folded", "cap", "#20242c", "", 1.05);
      for (let i = 0; i < 9; i++) put("staff", sx * (HALF + 8.7), 4 + i * 11.4, inward + Math.PI, { jersey: "#d8c21a", trim: "#1a1d24", skin: skins[2] as string }, "stand", "cap", "#1a1d24");
    }
    const shapes = bodyShapes();
    const many = (geo: THREE.BufferGeometry, mat: THREE.Material, at: THREE.Matrix4[], lift = 0) => {
      const m = new THREE.InstancedMesh(geo, mat, at.length);
      const up = new THREE.Matrix4().makeTranslation(0, lift, 0);
      at.forEach((x, i) => m.setMatrixAt(i, x.clone().multiply(up)));
      m.frustumCulled = false;
      crew.add(m);
    };
    for (const o of outfits.values()) {
      const map = paintPlayer(o.paint, o.num, "");
      many(stances[o.stance], pbr("cloth", { map, vertexColors: true, roughness: 1 }, 26, 0.7), o.at);
      many(shapes.faceLow, new THREE.MeshStandardMaterial({ map: map.clone(), vertexColors: true, roughness: 0.7 }), o.at, HEAD_Y);
      if (o.top === "helmet") many(shapes.shellLow, new THREE.MeshStandardMaterial({ color: o.hat, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide }), o.at, HEAD_Y);
      else many(cap, new THREE.MeshStandardMaterial({ color: o.top === "cap" ? o.hat : "#17120e", roughness: 0.9, side: THREE.DoubleSide }), o.at, HEAD_Y);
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
    ribbon.color.setScalar(2.5 * pulse);
    ribbon2.color.setScalar(2.2 * pulse);
    board.color.setScalar(partyUntil > 0 ? 2.3 + 0.5 * Math.sin(clock * 14) : 2);
    if (ribbonTex) ribbonTex.offset.x = clock * 0.012;
    if (ribbonTex2) ribbonTex2.offset.x = -clock * 0.02;
    // The crowd bounces a little all the time and a lot when something big happens.
    const amp = 0.0016 + hype * 0.009;
    if (crowdTexLow) crowdTexLow.offset.y = Math.sin(clock * (5 + hype * 6)) * amp;
    if (crowdTexUp) crowdTexUp.offset.y = Math.sin(clock * (4.3 + hype * 6) + 1.3) * amp;
    fans.forEach((m, i) => {
      // On their feet when something happens; shifting around the rest of the time.
      const beat = Math.sin(clock * (2.1 + (i % 5) * 0.35) + i * 1.7);
      m.position.y = hype > 0.05 ? Math.abs(Math.sin(clock * (6.5 + (i % 4) * 0.6) + i)) * 0.42 * Math.min(1, hype * 1.4) : beat * 0.025;
      (m.material as THREE.MeshBasicMaterial).color.setScalar(0.74 + hype * 0.3);
    });
    const k = 0.72 + hype * 0.3;
    crowdLow.color.setRGB(k * 0.98, k, k * 1.06);
    crowdUp.color.setRGB(k * 0.74, k * 0.76, k * 0.84);
  };

  const dispose = () => {
    clearCrew();
    for (const m of fans) (m.material as THREE.MeshBasicMaterial).map?.dispose();
    for (const g of [...Object.values(stances), cap]) g.dispose();
    for (const t of [crowdTexLow, crowdTexUp, ribbonTex, ribbonTex2, boardTex, partyTex]) t?.dispose();
    group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        if (!isShared(m.geometry)) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[];
        for (const x of Array.isArray(mat) ? mat : [mat]) x.dispose();
      }
    });
  };

  return { group, setKit, tick, celebrate, dispose };
}
