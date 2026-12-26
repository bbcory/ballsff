/**
 * Park · fields — the Roof: football on turf laid on top of a tower at dusk. The sun is low and off to the left, so
 * every man throws a long shadow across the field and nothing glares where the ball flies. A fence at each sideline
 * with people's fingers in it, people sitting along the walls and up the stairs of the plant deck, washing lines,
 * water tanks and aerials at the edges, and the city close round and below on every side.
 *
 * Built from the field's length and width in yards, as the Lot is. In feet: sidelines x = ±wid·1.5, goal lines z = 0
 * and z = -len·3, end lines 30 feet past each. Scenery only: it is told what happened and reads nothing.
 */
import * as THREE from "three";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { Board } from "../courts/board";
import {
  at,
  Baker,
  canvas,
  chunk,
  col,
  dots,
  dress,
  Mass,
  mixed,
  People,
  roll,
  sky,
  solid,
  star,
  TAU,
  word,
  type Keep,
  type Person,
} from "../courts/kit";
import { linkFence } from "./fence";
import type { FieldPieces, FieldPlace, FieldSize } from "./field-scene";

const HAZE = col("#8a4f78");
const EZ = 30;
/** The roof goes this far past the sidelines and the end lines; then the drop. */
const EDGE = 26;
/** Where the sun is, as a direction: low, to the left, a little up the field. (In the game's yards: `sun` below.) */
const SUN: [number, number, number] = [-0.9, 0.28, -0.32];
/** A shadow is this many times as long as the thing is high, and falls this way across and along. */
const LONG: [number, number] = [3.1, 1.1];

/**
 * Where the Roof's playable pieces are, in the game's own yards (x across from the middle of the field, z from the
 * near goal line, negative up the field; sizes in yards): the fence at both sidelines, and two things to go up and
 * over, a vent in the near half and a skylight's edge in the far half, by the fence on opposite sides.
 */
export function roofPieces(size: FieldSize) {
  const half = size.wid / 2;
  return {
    fence: { x: half + 0.5, from: 10, to: -size.len - 10, high: 4 },
    over: [
      { kind: "vent", x: -(half - 2.2), z: -size.len * 0.3, wide: 2, long: 3, high: 1.1 },
      { kind: "skylight", x: half - 2.4, z: -size.len * 0.7, wide: 2.4, long: 4, high: 0.7 },
    ],
  };
}

/** The roof from above: grey membrane and pavers, the turf laid on it, and (in its see-through) what is in shade. */
function paint(
  size: FieldSize,
  kit: Kit | null,
  lite: boolean,
  shades: number[][],
): HTMLCanvasElement {
  const [L, W] = [size.len * 3, size.wid * 3];
  const H = W / 2;
  const [X0, Z1] = [-H - EDGE, -L - EZ - EDGE];
  const long = L + 2 * EZ + 2 * EDGE;
  const PX = Math.max(2, Math.min(lite ? 3 : 6, Math.floor((lite ? 1024 : 2048) / long)));
  const [cv, c] = canvas((W + 2 * EDGE) * PX, long * PX);
  const px = (x: number) => (x - X0) * PX;
  const pz = (z: number) => (z - Z1) * PX;
  const box = (x0: number, z0: number, x1: number, z1: number) =>
    c.fillRect(
      px(Math.min(x0, x1)),
      pz(Math.min(z0, z1)),
      Math.abs(x1 - x0) * PX,
      Math.abs(z1 - z0) * PX,
    );
  const rnd = roll(43);
  // The roof: pale grey, in pavers, with a few darker patches and rust runs from the plant.
  c.fillStyle = "#8f8b93";
  c.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < 14; i++) {
    c.fillStyle = rnd() < 0.5 ? "rgba(255,250,240,0.06)" : "rgba(20,16,40,0.1)";
    const [x, z] = [X0 + rnd() * (W + 2 * EDGE), Z1 + rnd() * long];
    box(x, z, x + 20 + rnd() * 60, z + 20 + rnd() * 70);
  }
  c.strokeStyle = "rgba(30,26,50,0.22)";
  c.lineWidth = Math.max(1, 0.12 * PX);
  c.beginPath();
  for (let x = X0; x < H + EDGE; x += 4) {
    c.moveTo(px(x), 0);
    c.lineTo(px(x), cv.height);
  }
  for (let z = Z1; z < EZ + EDGE; z += 4) {
    c.moveTo(0, pz(z));
    c.lineTo(cv.width, pz(z));
  }
  c.stroke();
  // The turf: a green carpet a yard wider than the field all round, in bands five yards wide, with a dark hem.
  c.fillStyle = "#1f3a2a";
  box(-H - 4, EZ + 4, H + 4, -L - EZ - 4);
  for (let y = -10; y < size.len + 10; y += 5) {
    c.fillStyle = (y / 5) % 2 ? "#3c8a48" : "#44964e";
    box(-H - 3, -y * 3, H + 3, -(y + 5) * 3);
  }
  // (Turf has a nap: fine flecks.)
  for (let i = 0; i < (lite ? 2500 : 9000); i++) {
    c.fillStyle = rnd() < 0.5 ? "rgba(255,255,220,0.05)" : "rgba(0,30,10,0.07)";
    c.fillRect(
      px(-H - 3 + rnd() * (W + 6)),
      pz(EZ + 3 - rnd() * (L + 2 * EZ + 6)),
      PX * 0.6,
      PX * 1.4,
    );
  }
  const zone = (z0: number, ink: string, name: string, far: boolean) => {
    c.save();
    c.globalAlpha = 0.86;
    c.fillStyle = ink;
    box(-H, z0, H, z0 + EZ);
    c.globalAlpha = 0.95;
    c.translate(px(0), pz(z0 + EZ / 2));
    if (!far) c.rotate(Math.PI);
    word(c, name.toUpperCase(), 0, 0, 15 * PX, "#fbf6e8", {
      max: (W - 16) * PX,
      out: "#1a1626",
      outW: 0.14,
    });
    c.restore();
  };
  zone(-L - EZ, kit?.ez ?? "#8a2a3a", kit?.ezName ?? "Visitors", true);
  zone(0, kit?.own?.c ?? kit?.oc ?? "#2a4a8a", kit?.own?.name ?? "Home", false);
  c.strokeStyle = "#fbf6e8";
  c.fillStyle = "#fbf6e8";
  c.lineWidth = 1.1 * PX;
  c.strokeRect(px(-H), pz(-L - EZ), W * PX, (L + 2 * EZ) * PX);
  for (let y = 0; y <= size.len; y += 5) {
    const z = -y * 3;
    c.globalAlpha = y % 10 === 0 || y === size.len ? 0.96 : 0.75;
    c.lineWidth = (y === 0 || y === size.len ? 1.3 : y % 10 === 0 ? 0.8 : 0.5) * PX;
    c.beginPath();
    c.moveTo(px(-H), pz(z));
    c.lineTo(px(H), pz(z));
    c.stroke();
  }
  c.globalAlpha = 0.88;
  for (let y = 1; y < size.len; y++)
    if (y % 5)
      for (const x of [-H + 1, -H * 0.3, H * 0.3 - 2, H - 3])
        box(x, -y * 3 - 0.25, x + 2, -y * 3 + 0.25);
  for (let y = 10; y < size.len; y += 10) {
    const n = String(Math.min(y, size.len - y));
    for (const s of [-1, 1]) {
      c.save();
      c.translate(px(s * H * 0.66), pz(-y * 3));
      word(c, n, 0, 0, 9 * PX, "#fbf6e8", { lean: 0 });
      c.restore();
    }
  }
  star(c, px(0), pz(-L / 2), 7 * PX, "rgba(251,246,232,0.55)");
  c.globalAlpha = 1;
  // What stands at the edges throws its shade across the roof: cut out of the see-through, soft at the edge.
  c.globalCompositeOperation = "destination-out";
  c.filter = `blur(${0.9 * PX}px)`;
  c.fillStyle = "rgba(0,0,0,0.78)";
  for (const [x0, z0, x1, z1, h] of shades) {
    const [dx, dz] = [LONG[0] * h!, LONG[1] * h!];
    c.beginPath();
    c.moveTo(px(x0!), pz(z0!));
    c.lineTo(px(x1!), pz(z0!));
    c.lineTo(px(x1! + dx), pz(z0! + dz));
    c.lineTo(px(x1! + dx), pz(z1! + dz));
    c.lineTo(px(x0! + dx), pz(z1! + dz));
    c.lineTo(px(x0!), pz(z1!));
    c.closePath();
    c.fill();
  }
  c.filter = "none";
  c.globalCompositeOperation = "source-over";
  return cv;
}

export function make(
  g: THREE.Group,
  keep: Keep,
  t: { value: number },
  size: FieldSize,
  lite: boolean,
  pieces: FieldPieces = {},
): FieldPlace {
  const [L, W] = [size.len * 3, size.wid * 3];
  const H = W / 2;
  const where = roofPieces(size);
  const [fenceOn, overOn] = [pieces.fence !== false, !!pieces.cars];
  const FENCE = where.fence.x * 3;
  const FH = where.fence.high * 3;
  const [XE, ZN, ZF] = [H + EDGE, EZ + EDGE, -L - EZ - EDGE];
  /** Half the width of the open middle of the far end. */
  const GAP = H * 0.52;
  /** The plant deck: a step up along the left edge of the far half, with stairs at its near end. */
  const DECK = { x0: -XE, x1: -(H + 13), z0: -L * 0.5, z1: ZF, h: 8 };
  const bk = new Baker({
    shade: col("#3a2f5c"),
    top: col("#3a3058"),
    sun: { from: SUN, c: col("#ffa458").multiplyScalar(1.15) },
    haze: HAZE,
    thick: 0.0011,
    clear: 420,
    mid: [0, -L / 2],
  });
  const box = (
    m: Mass,
    w: number,
    h: number,
    d: number,
    c: THREE.Color,
    x: number,
    y: number,
    z: number,
    o: { r?: number; glow?: boolean } = {},
  ) =>
    void m.add(
      o.glow ? new THREE.BoxGeometry(w, h, d) : chunk(w, h, d, o.r ?? 0.2),
      o.glow ? c : bk.lit(c),
      at(x, y, z),
    );
  const hard = new Mass();
  const lamp = new Mass();
  const rnd = roll(29);
  const steel = col("#6a6f88");
  const wall = col("#b4a9a6");
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ── the ground: the paint, the low sun and its shade, the men's own long shadows ──
  const shades: number[][] = [
    [-XE, ZN, -XE + 1.5, ZF, 3.5],
    [DECK.x0, DECK.z0, DECK.x1, DECK.z1, DECK.h],
    [-XE, ZF, XE, ZF + 1.5, 3.5],
  ];
  const u = {
    uFire: { value: 0 },
    uDip: { value: 0 },
    uT: t,
    uSize: { value: new THREE.Vector3(H, L, FENCE) },
  };
  const tex = keep(new THREE.CanvasTexture(paint(size, null, lite, shades)));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = lite ? 2 : 8;
  const gm = keep(new THREE.MeshLambertMaterial({ map: tex, fog: false }));
  gm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFl;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFl = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vFl; uniform vec3 uSize; uniform float uFire; uniform float uDip; uniform float uT;",
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 paint = diffuseColor.rgb;
          float sun = getShadowMask() * smoothstep(0.3, 0.9, diffuseColor.a);
          float ember = uFire * (0.75 + 0.25 * sin(uT * 5.0));
          vec3 shade = vec3(0.4, 0.36, 0.66);
          vec3 warm = mix(vec3(1.02, 0.76, 0.5), vec3(1.3, 0.42, 0.2), ember * 0.7) * (1.0 - uDip * 0.3);
          outgoingLight = paint * (shade + warm * sun);
          // The bulbs strung over both sides, on the people's strip and a little way onto the turf.
          float side = exp(-abs(abs(vFl.x) - (uSize.z + 7.0)) * 0.1);
          outgoingLight += paint * vec3(1.0, 0.72, 0.42) * side * 0.3;
          // On fire: the whole ground goes to embers and breathes, whatever is painted on it (a warm light on green
          // or on wet tar hardly showed).
          outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.7, 0.6, 0.26) + vec3(0.3, 0.085, 0.02), ember * 0.8);
          diffuseColor.a = 1.0;
        }
        #include <opaque_fragment>`,
      );
  };
  gm.customProgramCacheKey = () => "park-roof-ground";
  const geo = keep(
    new THREE.PlaneGeometry(2 * XE, ZN - ZF).rotateX(-Math.PI / 2).translate(0, 0, (ZN + ZF) / 2),
  );
  const ground = new THREE.Mesh(geo, gm);
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  g.add(ground);

  // ── the roof's edges ──
  // The tower we stand on, going down out of sight, and the wall round its top.
  box(hard, 2 * XE + 3, 700, ZN - ZF + 3, col("#6a6078"), 0, -350.5, (ZN + ZF) / 2, { r: 1 });
  for (const s of [-1, 1]) box(hard, 1.5, 3.5, ZN - ZF, wall, s * (XE - 0.75), 1.75, (ZN + ZF) / 2);
  box(hard, 2 * XE, 3.5, 1.5, wall, 0, 1.75, ZN - 0.75);
  // The far end is open in the middle: only a low edge there, and then the drop and the city.
  for (const s of [-1, 1])
    box(hard, XE - GAP, 3.5, 1.5, wall, s * (GAP + (XE - GAP) / 2), 1.75, ZF + 0.75);
  box(hard, 2 * GAP, 1.1, 1.5, wall, 0, 0.55, ZF + 0.75);
  // The fence at the sideline (posts and rails; the link is one sheet further down), or a low rail with it left out.
  for (const s of [-1, 1])
    if (fenceOn) {
      for (let z = EZ; z >= -L - EZ; z -= 12) box(hard, 0.4, FH, 0.4, steel, s * FENCE, FH / 2, z);
      for (const y of [FH, 0.5])
        box(hard, 0.3, 0.3, L + 2 * EZ, steel, s * FENCE, y, -L / 2, { r: 0.08 });
    } else {
      for (let z = EZ; z >= -L - EZ; z -= 12) box(hard, 0.35, 3.4, 0.35, steel, s * FENCE, 1.7, z);
      box(hard, 0.25, 0.25, L + 2 * EZ, col("#e0a03a"), s * FENCE, 3.3, -L / 2, { r: 0.06 });
    }
  // The plant deck on the left: a step up, a rail along its back, stairs at its near end, plant boxes on it.
  const dw = DECK.x1 - DECK.x0;
  box(
    hard,
    dw,
    DECK.h,
    DECK.z0 - DECK.z1,
    col("#9a8f92"),
    (DECK.x0 + DECK.x1) / 2,
    DECK.h / 2,
    (DECK.z0 + DECK.z1) / 2,
    { r: 0.3 },
  );
  const STEPS = 8;
  for (let i = 0; i < STEPS; i++)
    box(
      hard,
      dw * 0.55,
      (DECK.h * (i + 1)) / STEPS,
      1.6,
      col("#7c7480"),
      DECK.x1 - dw * 0.3,
      (DECK.h * (i + 1)) / STEPS / 2,
      DECK.z0 + (STEPS - i) * 1.6 - 0.8,
      { r: 0.1 },
    );
  for (const z of [DECK.z0 - 30, DECK.z0 - 62]) {
    if (z < DECK.z1 + 14) continue;
    box(hard, 7, 5, 9, col("#7d8494"), DECK.x0 + 5.5, DECK.h + 2.5, z, { r: 0.4 });
    box(hard, 5, 0.8, 5, steel, DECK.x0 + 5.5, DECK.h + 5.4, z, { r: 0.3 });
  }
  // A water tank on legs at the deck's far end, and one on the next roof to the right.
  const tank = (x: number, y: number, z: number, k = 1) => {
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      box(hard, 0.7 * k, 11 * k, 0.7 * k, steel, x + dx * 4.4 * k, y + 5.5 * k, z + dz * 4.4 * k);
    hard.add(
      new THREE.CylinderGeometry(7 * k, 7 * k, 12 * k, 12),
      bk.lit(col("#8a5a40")),
      at(x, y + 17 * k, z),
    );
    hard.add(
      new THREE.ConeGeometry(8 * k, 4.5 * k, 12),
      bk.lit(col("#5a3a44")),
      at(x, y + 25 * k, z),
    );
    for (const yy of [13, 18, 22])
      hard.add(
        new THREE.TorusGeometry(7.1 * k, 0.16 * k, 3, 10).rotateX(Math.PI / 2),
        bk.lit(col("#3a3040")),
        at(x, y + yy * k, z),
      );
  };
  tank(DECK.x0 + 9, DECK.h, DECK.z1 + 11);
  // The stair head on the right by the near corner: a hut with its door open and lit.
  const hut = { x: XE - 7, z: ZN - 9 };
  box(hard, 12, 10, 12, col("#a89a98"), hut.x, 5, hut.z, { r: 0.3 });
  box(hard, 13, 0.7, 13, col("#5a5266"), hut.x, 10.3, hut.z, { r: 0.2 });
  box(lamp, 0.3, 7, 3.6, col("#ffd9a0"), hut.x - 6.1, 3.6, hut.z, { glow: true });
  // Aerials: a mast with cross pieces at three corners, and a dish.
  const tips: [number, number, number][] = [];
  const mast = (x: number, y: number, z: number, h: number) => {
    box(hard, 0.35, h, 0.35, steel, x, y + h / 2, z, { r: 0.05 });
    for (let k = 0; k < 4; k++)
      box(hard, 3.2 - k * 0.5, 0.14, 0.14, steel, x, y + h - 1 - k * 1.5, z, { r: 0.03 });
    tips.push([x, y + h + 0.3, z]);
  };
  mast(XE - 1.2, 3.5, ZF + 2, 26);
  mast(-XE + 3, DECK.h, DECK.z0 - 4, 20);
  mast(hut.x + 3, 10.6, hut.z + 3, 15);
  hard.add(
    new THREE.SphereGeometry(2.6, 10, 6, 0, TAU, 0, 1.1).rotateX(-1.9).rotateY(-0.9),
    bk.lit(col("#cfc8c8")),
    at(hut.x - 3, 12.6, hut.z + 3),
  );
  // Washing lines along the right edge behind the people: posts, two lines, and what hangs on them.
  const cloth = [
    "#f2ece0",
    "#e0503a",
    "#3f8fb0",
    "#f2c23a",
    "#f2ece0",
    "#7a5fb0",
    "#3fae8a",
    "#e8a0b0",
  ];
  const lx = H + 20;
  for (let z = EZ - 6; z > -L - EZ + 10; z -= 30) {
    box(hard, 0.3, 9.5, 0.3, steel, lx, 4.75, z, { r: 0.05 });
    if (z - 30 <= -L - EZ + 10) break;
    for (const [y, dx] of [
      [9.2, 0],
      [7.9, 1.2],
    ] as const) {
      box(hard, 0.07, 0.07, 30, col("#e8e2d8"), lx + dx, y, z - 15, { r: 0.02 });
      for (let k = 2; k < 28;) {
        const w = 1.6 + rnd() * 2.6;
        const h = 1.6 + rnd() * 2.4;
        if (rnd() < 0.75) {
          const c = bk.at(
            col(cloth[Math.floor(rnd() * cloth.length)]!),
            lx + dx,
            y - h / 2,
            z - k,
            -1,
            0.2,
            0,
            1,
          );
          hard.quad(
            V(lx + dx, y, z - k),
            V(lx + dx, y, z - k - w),
            V(lx + dx + 0.3, y - h, z - k - w),
            V(lx + dx + 0.3, y - h, z - k),
            c,
            c.clone().multiplyScalar(0.86),
          );
        }
        k += w + 0.5 + rnd() * 1.4;
      }
    }
  }
  // Bulbs on wires over both sides, between poles.
  const bulbs: Parameters<typeof dots>[0] = [];
  for (const s of [-1, 1]) {
    for (let z = EZ; z >= -L - EZ - 1; z -= 30)
      box(hard, 0.3, 15, 0.3, steel, s * (H + 10), 7.5, z, { r: 0.05 });
    for (let z = EZ; z > -L - EZ; z -= 3.75)
      bulbs.push({
        at: [s * (H + 10), 14.6 - Math.sin((((EZ - z) % 30) / 30) * Math.PI) * 2.6, z],
        size: 1.5,
        kind: 0,
        c: col(Math.round(z / 3.75) % 4 ? "#ffd9a0" : "#ff8a5c").multiplyScalar(0.8),
      });
  }
  for (const [x, y, z] of tips) bulbs.push({ at: [x, y, z], size: 3, kind: 2, c: col("#ff4030") });
  // The two things to go up and over: a vent in the near half, a skylight's edge in the far half.
  if (overOn)
    for (const p of where.over) {
      const [cx, cz, w, d, h] = [p.x * 3, p.z * 3, p.wide * 3, p.long * 3, p.high * 3];
      if (p.kind === "vent") {
        box(hard, w, h, d, col("#aab0bc"), cx, h / 2, cz, { r: 0.35 });
        for (let k = -2; k <= 2; k++)
          box(hard, w + 0.2, 0.22, 0.5, col("#5d6474"), cx, h * 0.55, cz + k * 1.4, { r: 0.05 });
        box(hard, w * 0.7, 0.5, d * 0.7, col("#7d8494"), cx, h + 0.25, cz, { r: 0.2 });
      } else {
        box(hard, w, h, d, col("#b8aea8"), cx, h / 2, cz, { r: 0.3 });
        box(lamp, w - 1, 0.12, d - 1, col("#ffd9a0").multiplyScalar(0.55), cx, h + 0.06, cz, {
          glow: true,
        });
        for (let k = -1; k <= 1; k++)
          box(hard, w - 0.6, 0.2, 0.25, steel, cx, h + 0.14, cz + (k * d) / 4, { r: 0.04 });
      }
    }

  // ── the city: roofs close by and below, towers further out, their feet lost in the haze ──
  const tower = (
    x: number,
    z: number,
    w: number,
    d: number,
    top: number,
    i: number,
    lit = 0.42,
  ) => {
    const far = Math.hypot(x, z + L / 2);
    const c = mixed(
      col(["#5a4a78", "#6a5080", "#4a4a76", "#70506e"][i % 4]!),
      HAZE,
      Math.min(0.62, far / 2400),
    );
    hard.add(new THREE.BoxGeometry(w, 800, d), bk.lit(c, 0.95), at(x, top - 400, z));
    if (far < 420) {
      // (A roof you look down on: a hut, a tank or a plant box on it.)
      box(
        hard,
        w * 0.25,
        8,
        d * 0.2,
        mixed(c, col("#ffffff"), 0.1),
        x - w * 0.2,
        top + 4,
        z + d * 0.15,
        { r: 0.4 },
      );
      if (i % 3 === 0) tank(x + w * 0.22, top, z - d * 0.2, 0.9);
    } else if (i % 4 === 0) {
      box(hard, 1.6, 34, 1.6, steel, x, top + 17, z);
      if (tips.length < 9)
        bulbs.push({ at: [x, top + 35, z], size: 9, kind: 2, c: col("#ff4030") });
    }
    // Windows on the two faces that look at the roof.
    const [fx, fz] = [-Math.sign(x || 1), -Math.sign(z + L / 2 || 1)];
    for (const [nx, nz, span] of [
      [fx, 0, d],
      [0, fz, w],
    ] as const) {
      const cols = Math.max(2, Math.floor(span / 16));
      for (let f = 0; f < (lite ? 5 : 9); f++)
        for (let k = 0; k < cols; k++)
          if (rnd() < lit) {
            // (Written straight in as four corners: there are thousands of these, and a shape made and unpicked for
            // each one was a quarter of what this roof cost to open.)
            const c = col(rnd() < 0.78 ? "#ffc878" : "#a8d4ff").multiplyScalar(
              0.5 * (1 - Math.min(0.5, far / 3000)),
            );
            const cx = x + nx * (w / 2 + 0.5) + (nz ? ((k + 0.5) / cols - 0.5) * span : 0);
            const cy = top - 12 - f * 19;
            const cz = z + nz * (d / 2 + 0.5) + (nx ? ((k + 0.5) / cols - 0.5) * span : 0);
            const hw = (span / cols - 5) / 2;
            const [tx, tz] = [nz * hw, -nx * hw];
            lamp.quad(
              V(cx - tx, cy - 3, cz - tz),
              V(cx + tx, cy - 3, cz + tz),
              V(cx + tx, cy + 3, cz + tz),
              V(cx - tx, cy + 3, cz - tz),
              c,
            );
          }
    }
  };
  // Next door, across a narrow street: roofs a few floors below ours all the way round.
  let n = 0;
  for (const s of [-1, 1]) {
    for (let z = ZN + 40; z > ZF - 60;) {
      const d = 70 + rnd() * 70;
      tower(s * (XE + 62 + rnd() * 30), z - d / 2, 90 + rnd() * 40, d, -24 - rnd() * 110, n++);
      z -= d + 14;
    }
  }
  for (let x = -XE - 40; x < XE + 40;) {
    const w = 70 + rnd() * 70;
    if (Math.abs(x + w / 2) > GAP + 50 + w / 2)
      tower(x + w / 2, ZF - 70 - rnd() * 30, w, 80 + rnd() * 30, -30 - rnd() * 100, n++);
    tower(x + w / 2, ZN + 80 + rnd() * 30, w, 80, -40 - rnd() * 90, n++, 0.25);
    x += w + 14;
  }
  // Straight out from the open far end: a street far below running away from us, lamps down both kerbs, a cross
  // street or two, and the buildings that line it with their windows lit, lower near us and mixed further out.
  const STREET = -230;
  lamp.add(
    new THREE.PlaneGeometry(64, 4400),
    col("#ffb070").multiplyScalar(0.11),
    at(0, STREET - 1, ZF - 2300, -Math.PI / 2),
  );
  for (const d of [1500, 2700])
    lamp.add(
      new THREE.PlaneGeometry(2400, 50),
      col("#ffb070").multiplyScalar(0.09),
      at(0, STREET - 1, ZF - d, -Math.PI / 2),
    );
  for (let d = 200; d < 4400; d += lite ? 150 : 75)
    for (const s of [-1, 1])
      bulbs.push({
        at: [s * 30, STREET + 8, ZF - d],
        size: 13,
        kind: 0,
        c: col(d % 300 < 75 ? "#ff6a5a" : "#ffd9a0").multiplyScalar(0.8),
      });
  for (const d of [1500, 2700])
    for (let x = -1100; x <= 1100; x += lite ? 220 : 110)
      if (Math.abs(x) > 40)
        bulbs.push({
          at: [x, STREET + 8, ZF - d - 22],
          size: 13,
          kind: 0,
          c: col("#ffd9a0").multiplyScalar(0.7),
        });
  for (const s of [-1, 1])
    for (let d = 60; d < 3600;) {
      const dep = 110 + rnd() * 120;
      if (!((d < 1500 && d + dep > 1470) || (d < 2700 && d + dep > 2670))) {
        const w = 110 + rnd() * 80;
        tower(
          s * (GAP + 48 + w / 2),
          ZF - d - dep / 2,
          w,
          dep,
          d < 500 ? -40 - rnd() * 110 : -170 + rnd() * 190,
          n++,
          0.5,
        );
      }
      d += dep + 10;
    }
  // Further out: towers, some of them taller than we are (none between the roof and the low sun).
  for (let i = 0; i < (lite ? 34 : 60); i++) {
    const a = (i / (lite ? 34 : 60)) * TAU + rnd() * 0.1;
    const far = 420 + rnd() * 1300;
    const [x, z] = [Math.sin(a) * far, -L / 2 - Math.cos(a) * far * 1.2];
    const sunward = x < -200 && Math.abs(z + L / 2 + 0.36 * -x) < -x * 0.5;
    // (Most of the city is below us: the skyline lies under the eye, and a few tall ones stand up at the sides.)
    const tall = i % 6 === 0 && Math.abs(x) > 330;
    const top = sunward ? -120 - rnd() * 160 : tall ? 120 + rnd() * 380 : -190 + rnd() * 210;
    // (Nothing stands in the street.)
    if (z < ZF && Math.abs(x) < GAP + 130) continue;
    tower(x, z, 70 + rnd() * 80, 70 + rnd() * 80, top, n++, 0.36);
  }
  g.add(solid(hard, keep));
  const glow = solid(lamp, keep);
  const glowM = glow.material as THREE.MeshBasicMaterial;
  glowM.color.setScalar(1.7);
  g.add(glow);
  const lights = dots(bulbs, keep, t);
  const lightsM = lights.material as THREE.ShaderMaterial;
  g.add(lights);

  const shake = fenceOn
    ? linkFence(g, keep, t, {
        x: FENCE,
        za: EZ,
        zb: -L - EZ,
        high: FH,
        lite,
        ink: "#e6dccf",
        tone: (s, z) => bk.at(col("#a89aa8"), s * FENCE, 6, z, -s, 0.3, 0, 1.4),
      })
    : null;

  // ── the board: on a frame on the far wall, right of the middle, and its twin at the near end ──
  for (const [x, z] of [
    [H * 0.56, ZF + 1.5],
    [-H * 0.56 - 34, ZN - 1.5],
  ] as const)
    for (const dx of [2, 32]) box(hard, 0.5, 14, 0.5, steel, x + dx, 7, z, { r: 0.05 });
  const board = new Board(
    {
      title: "THE ROOF",
      band: [col("#ff8a4a"), col("#c2503a")],
      letter: col("#231a2e"),
      dark: "#1d1728",
      home: "#ffb52e",
      away: "#f2f0e6",
      star: col("#ffd9a0"),
    },
    [
      { a: [H * 0.56, 13, ZF + 2.2], b: [H * 0.56 + 34, 13, ZF + 2.2], h: 10.6 },
      { a: [-H * 0.56, 13, ZN - 2.2], b: [-H * 0.56 - 34, 13, ZN - 2.2], h: 10.6 },
    ],
    keep,
    1.1,
  );
  g.add(board.mesh);

  // ── people: at the fence, along the walls, on the deck's edge and up its stairs, behind both end lines ──
  const near = Math.max(13, Math.round(size.len / 3.5));
  const all: Person[] = [];
  const add = (x: number, y: number, z: number, turn: number, pose: 0 | 1 | 2, farOne: boolean) => {
    const [shirt, legs] = dress(rnd, col("#ff8a4a"), 0.12, 1);
    all.push({
      x,
      y,
      z,
      turn: turn + (rnd() - 0.5) * 0.5,
      shirt,
      legs,
      k: 0.45 + rnd() * 0.55,
      pose,
      size: 0.88 + rnd() * 0.24,
      far: farOne,
    });
  };
  const onDeck = (s: number, z: number) => s < 0 && z < DECK.z0 + STEPS * 1.6 + 1 && z > DECK.z1;
  for (const s of [-1, 1]) {
    let z = EZ + 4;
    let i = 0;
    while (z > -L - EZ - 4) {
      const k2 = 2 + Math.floor(rnd() * 3);
      for (let k = 0; k < k2 && z > -L - EZ - 4; k++, z -= 2.1, i++)
        add(
          s * (FENCE + 1.7 + rnd() * 0.5),
          0,
          z,
          -s * (Math.PI / 2),
          fenceOn && rnd() < 0.7 ? 2 : 0,
          i % near !== 0,
        );
      z -= 0.8 + rnd() * 2.2;
    }
    // Sitting along the side wall, feet in (where the deck isn't).
    for (let zz = ZN - 16; zz > ZF + 4; zz -= 3.2)
      if (!onDeck(s, zz) && rnd() < 0.38) add(s * (XE - 1.6), 3.5, zz, -s * (Math.PI / 2), 1, true);
  }
  // The deck: sitting along its edge with their legs over, a few standing behind, and people up the stairs.
  for (let z = DECK.z0 - 2; z > DECK.z1 + 3; z -= 2.6) {
    if (rnd() < 0.8) add(DECK.x1 - 0.9, DECK.h, z, Math.PI / 2, 1, rnd() < 0.8);
    if (rnd() < 0.3) add(DECK.x1 - 5 - rnd() * 3, DECK.h, z, Math.PI / 2, 0, true);
  }
  for (let i = 1; i < STEPS; i += 2)
    add(
      DECK.x1 - dw * 0.3 + (rnd() - 0.5) * 2,
      (DECK.h * (i + 1)) / STEPS,
      DECK.z0 + (STEPS - i) * 1.6 - 0.8,
      Math.PI / 2,
      0,
      i !== 3,
    );
  // Behind the end lines: two rows standing, and a row sitting on the wall behind them.
  for (const [zl, out, turn, share] of [
    [-L - EZ, -1, 0, 0.9],
    [EZ, 1, Math.PI, 0.45],
  ] as const) {
    // (At the far end they stand in two groups at the corners, three deep, and the middle is left free.)
    const open = out < 0;
    for (let r = 0; r < (open ? 3 : 2); r++)
      for (let x = -XE + 8; x <= XE - 8; x += 2.5)
        if (
          !(open && Math.abs(x) < GAP + 2) &&
          rnd() < (open ? 0.92 - r * 0.2 : r ? share * 0.4 : share * 0.9)
        )
          add(
            x + (rnd() - 0.5) * 0.6,
            0,
            zl + out * (5 + r * 3.4),
            turn,
            0,
            r > 0 || Math.round(x / 2.5) % 7 !== 0,
          );
    for (let x = -XE + 6; x < XE - 14; x += 3)
      if (!(open && Math.abs(x) < GAP + 2) && rnd() < share * 0.6)
        add(x, 3.5, zl + out * (EDGE - 1.6), turn, 1, true);
  }
  const people = new People(
    lite ? all.filter((_, i) => i % 2 === 0) : all,
    {
      key: new THREE.Vector4(SUN[0], SUN[1], SUN[2], 0),
      keyC: col("#ffb070").multiplyScalar(1.35),
      reach: 34,
      shade: col("#4a3c70"),
      rim: col("#ff9a4a").multiplyScalar(0.4),
      haze: HAZE,
      thick: 0.004,
      fade: [3.5, 10],
      mid: [0, 0, 80],
    },
    keep,
    9,
    lite,
  );
  g.add(people.group);
  g.add(
    sky(
      {
        low: col("#ffa24e"),
        mid: col("#e0567e"),
        high: col("#2a2460"),
        orb: SUN,
        orbC: col("#ffb878").multiplyScalar(0.9),
        band: 0.045,
        orbSize: 0.004,
        stars: lite ? 0 : 0.3,
      },
      keep,
    ),
  );

  // ── what it is told, and its three answers: a touchdown, a big hit, a squad on fire ──
  let [td, hit, fire, heat, was] = [0, 0, 0, 0, 0];
  let kitKey = "";
  let rattle = 0;
  const EMBER = new THREE.Color(2.4, 0.9, 0.35);
  return {
    people,
    ownGround: true,
    dust: 0xbfd8a8,
    /** Where the sun stands for the men's shadows, in the game's yards. */
    sun: [SUN[0] * 78, SUN[1] * 78, SUN[2] * 78],
    setKit(kit) {
      const key = `${kit.ez}|${kit.ezName}|${kit.own?.c}|${kit.own?.name}|${kit.oc}`;
      if (key === kitKey) return;
      kitKey = key;
      tex.image = paint(size, kit, lite, shades);
      tex.needsUpdate = true;
    },
    celebrate(text, color) {
      board.shout(text, color !== "#e33d3d");
    },
    score(home, away, down, toGo) {
      board.setScore(home, away);
      board.title = down
        ? `${["1ST", "2ND", "3RD", "4TH"][down - 1] ?? down} & ${toGo > 0 ? toGo : "GOAL"}`
        : "THE ROOF";
    },
    event(ev, where2) {
      // A touchdown: every bulb on the wires and every window round about flashes. A big hit: the bulbs jolt, the
      // fence rings and everybody starts. On fire: the low sun on the roof goes to embers while it is hot.
      if (ev === "td") td = 3.2;
      else if (ev === "sack" || ev === "truck" || ev.startsWith("ko:")) {
        hit = 1;
        if (where2 && shake) shake.uHit.value.set(Math.sign(where2[0] || 1) * FENCE, where2[1]);
        rattle = where2 ? 0.35 + 0.65 * Math.min(1, Math.abs(where2[0]) / H) : 0.5;
      } else if (ev.startsWith("fire:")) fire = 10;
    },
    tick(clock, hype) {
      const dt = Math.min(0.1, Math.max(0, clock - was));
      was = clock;
      td = Math.max(0, td - dt);
      hit = Math.max(0, hit - dt * 1.4);
      fire = Math.max(0, fire - dt);
      heat += (Math.min(1, fire) - heat) * Math.min(1, dt * 2.5);
      const flash = td > 0 ? 0.5 + 0.5 * Math.sin(clock * 16) : 0;
      const jolt = hit * hit * (0.5 + 0.5 * Math.sin(clock * 31));
      glowM.color.setScalar(1.7 * (1 - jolt * 0.4) * (1 + flash * 0.9)).lerp(EMBER, heat * 0.75);
      lightsM.opacity = 1;
      lights.scale.setScalar(1);
      u.uDip.value = jolt;
      u.uFire.value = heat;
      rattle = Math.max(0, rattle - dt * 0.8);
      if (shake) shake.uShake.value = rattle * rattle;
      board.tick(dt);
      people.tick(clock, Math.min(1, hype + (td > 0 ? 0.9 : 0) + hit * 0.95), 0);
    },
    noAir() {
      lights.visible = false;
    },
    thin(part) {
      people.thin(part);
    },
  };
}
