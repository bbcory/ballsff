/**
 * Park · fields — the Sand: football on a field raked into a beach late in the afternoon. The sea runs down the left
 * with the sun over it, low enough for long shadows and well clear of where the ball flies; huts on legs, sunshades and
 * palms down the right; a net on driftwood posts at each sideline; a beach bar and a lifeguard's chair past the far
 * end, and hills across the bay.
 *
 * Built from the field's length and width in yards, as the Lot and the Roof are. In feet: sidelines x = ±wid·1.5,
 * goal lines z = 0 and z = -len·3, end lines 30 feet past each. Scenery only: it is told what happened.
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
import { palm, type FieldPieces, type FieldPlace, type FieldSize } from "./field-scene";

const HAZE = col("#cfe6f4");
const EZ = 30;
/** How far past the lines the painted sand goes; beyond it the same sand carries on. */
const APRON = 40;
/** The sun as a direction: over the sea on the left, a little up the field. */
const SUN: [number, number, number] = [-0.8, 0.5, -0.33];
/** A shadow is this many times as long as the thing is high, across and along. */
const LONG: [number, number] = [1.55, 0.64];
const SANDC = "#ecd9a8";

/**
 * Where the Sand's playable pieces are, in the game's own yards (x across from the middle, z from the near goal line,
 * negative up the field; sizes in yards): the net at both sidelines, and two things to go up and over, an upturned
 * boat in the near half and a driftwood log in the far half, by the net on opposite sides.
 */
export function sandPieces(size: FieldSize) {
  const half = size.wid / 2;
  return {
    fence: { x: half + 0.5, from: 10, to: -size.len - 10, high: 4 },
    over: [
      { kind: "boat", x: -(half - 2.4), z: -size.len * 0.3, wide: 2, long: 4.6, high: 0.9 },
      { kind: "log", x: half - 2.2, z: -size.len * 0.7, wide: 1.2, long: 4.4, high: 0.8 },
    ],
  };
}

/** The beach from above: sand with ripples and footprints, the field raked and limed into it, shade in its see-through. */
function paint(
  size: FieldSize,
  kit: Kit | null,
  lite: boolean,
  shades: number[][],
): HTMLCanvasElement {
  const [L, W] = [size.len * 3, size.wid * 3];
  const H = W / 2;
  const [X0, Z1] = [-H - APRON, -L - EZ - APRON];
  const long = L + 2 * EZ + 2 * APRON;
  const PX = Math.max(2, Math.min(lite ? 3 : 6, Math.floor((lite ? 1024 : 2048) / long)));
  const [cv, c] = canvas((W + 2 * APRON) * PX, long * PX);
  const px = (x: number) => (x - X0) * PX;
  const pz = (z: number) => (z - Z1) * PX;
  const box = (x0: number, z0: number, x1: number, z1: number) =>
    c.fillRect(
      px(Math.min(x0, x1)),
      pz(Math.min(z0, z1)),
      Math.abs(x1 - x0) * PX,
      Math.abs(z1 - z0) * PX,
    );
  const rnd = roll(57);
  c.fillStyle = SANDC;
  c.fillRect(0, 0, cv.width, cv.height);
  // Loose sand round the field: soft humps and hollows, and feet going everywhere. (Kept off the very edge, which
  // carries on as plain sand past the paint.)
  const inX = () => X0 + 6 + rnd() * (W + 2 * APRON - 12);
  const inZ = () => Z1 + 6 + rnd() * (long - 12);
  for (let i = 0; i < 90; i++) {
    const [x, z, r] = [inX(), inZ(), (3 + rnd() * 7) * PX];
    const gr = c.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r);
    gr.addColorStop(0, rnd() < 0.5 ? "rgba(255,246,214,0.22)" : "rgba(150,116,70,0.16)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = gr;
    c.fillRect(px(x) - r, pz(z) - r, r * 2, r * 2);
  }
  c.fillStyle = "rgba(128,96,58,0.3)";
  for (let i = 0; i < (lite ? 500 : 1700); i++) {
    const [x, z] = [inX(), inZ()];
    if (Math.abs(x) < H && z < EZ && z > -L - EZ) continue;
    c.beginPath();
    c.ellipse(px(x), pz(z), 0.32 * PX, 0.62 * PX, rnd() * TAU, 0, TAU);
    c.fill();
  }
  // The field: raked flat and a shade darker and firmer, in bands five yards wide with the rake's lines down them.
  for (let y = -10; y < size.len + 10; y += 5) {
    c.fillStyle = (y / 5) % 2 ? "#b08a50" : "#be9a5e";
    box(-H - 2, -y * 3, H + 2, -(y + 5) * 3);
  }
  // (Watered before the game so it holds: darker and damp between the goal lines, with the hose's passes still showing.)
  for (let i = 0; i < 26; i++) {
    const [x, z] = [-H + rnd() * W, -rnd() * L];
    const r = (9 + rnd() * 14) * PX;
    const gr = c.createRadialGradient(px(x), pz(z), 0, px(x), pz(z), r);
    gr.addColorStop(0, rnd() < 0.6 ? "rgba(96,70,40,0.2)" : "rgba(226,200,150,0.14)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = gr;
    c.fillRect(px(x) - r, pz(z) - r, r * 2, r * 2);
  }
  c.strokeStyle = "rgba(140,108,66,0.16)";
  c.lineWidth = Math.max(1, 0.1 * PX);
  c.beginPath();
  for (let x = -H - 2; x <= H + 2; x += 1.1) {
    c.moveTo(px(x), pz(EZ));
    c.lineTo(px(x), pz(-L - EZ));
  }
  c.stroke();
  const zone = (z0: number, ink: string, name: string, far: boolean) => {
    c.save();
    c.globalAlpha = 0.74;
    c.fillStyle = ink;
    box(-H, z0, H, z0 + EZ);
    c.globalAlpha = 0.95;
    c.translate(px(0), pz(z0 + EZ / 2));
    if (!far) c.rotate(Math.PI);
    word(c, name.toUpperCase(), 0, 0, 15 * PX, "#fffaf0", {
      max: (W - 16) * PX,
      out: "#3a2a2a",
      outW: 0.12,
    });
    c.restore();
  };
  zone(-L - EZ, kit?.ez ?? "#c2463a", kit?.ezName ?? "Visitors", true);
  zone(0, kit?.own?.c ?? kit?.oc ?? "#2a6ab0", kit?.own?.name ?? "Home", false);
  // Lines in lime: white, a little broken where feet have been.
  c.strokeStyle = "#fffaf0";
  c.fillStyle = "#fffaf0";
  c.lineWidth = 1.2 * PX;
  c.strokeRect(px(-H), pz(-L - EZ), W * PX, (L + 2 * EZ) * PX);
  for (let y = 0; y <= size.len; y += 5) {
    const z = -y * 3;
    c.globalAlpha = y % 10 === 0 || y === size.len ? 0.96 : 0.78;
    c.lineWidth = (y === 0 || y === size.len ? 1.4 : y % 10 === 0 ? 0.9 : 0.55) * PX;
    c.beginPath();
    c.moveTo(px(-H), pz(z));
    c.lineTo(px(H), pz(z));
    c.stroke();
  }
  c.globalAlpha = 0.9;
  for (let y = 1; y < size.len; y++)
    if (y % 5)
      for (const x of [-H + 1, -H * 0.3, H * 0.3 - 2, H - 3])
        box(x, -y * 3 - 0.28, x + 2, -y * 3 + 0.28);
  for (let y = 10; y < size.len; y += 10) {
    const n = String(Math.min(y, size.len - y));
    for (const s of [-1, 1]) {
      c.save();
      c.translate(px(s * H * 0.66), pz(-y * 3));
      word(c, n, 0, 0, 9 * PX, "#fffaf0", { lean: 0 });
      c.restore();
    }
  }
  star(c, px(0), pz(-L / 2), 7 * PX, "rgba(255,250,240,0.6)");
  c.globalAlpha = 1;
  c.fillStyle = "rgba(128,96,58,0.22)";
  for (let i = 0; i < (lite ? 200 : 700); i++) {
    c.beginPath();
    c.ellipse(
      px(-H + rnd() * W),
      pz(EZ - rnd() * (L + 2 * EZ)),
      0.3 * PX,
      0.58 * PX,
      rnd() * TAU,
      0,
      TAU,
    );
    c.fill();
  }
  // Shade: what stands by the field, laid out across the sand away from the sun (cut from the see-through).
  c.globalCompositeOperation = "destination-out";
  c.filter = `blur(${0.8 * PX}px)`;
  c.fillStyle = "rgba(0,0,0,0.7)";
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
  const where = sandPieces(size);
  const [fenceOn, overOn] = [pieces.fence !== false, !!pieces.cars];
  const FENCE = where.fence.x * 3;
  const FH = where.fence.high * 3;
  /** Where the wet sand begins on the left, and the water's edge. */
  const [WET, SEA] = [-(H + 46), -(H + 62)];
  const [SHADES, HUTS] = [H + 24, H + 58];
  const bk = new Baker({
    shade: col("#7a8fb4"),
    top: col("#46586c"),
    sun: { from: SUN, c: col("#fff0d0").multiplyScalar(0.95) },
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
  const rnd = roll(33);
  const white = col("#f6f4ee");
  const coral = col("#ff6b4a");
  const wood = col("#b08a5c");
  const paints = ["#ff6b4a", "#2fb7b4", "#ffc23a", "#f6f4ee", "#5aa0ff", "#ff9ad0"];
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ── the ground ──
  const shades: number[][] = [];
  const palms: [number, number, number, number][] = [];
  for (let z = EZ - 4, i = 0; z > -L - EZ; z -= 46, i++)
    palms.push([H + 40 + (i % 2) * 6, z, 24 + (i % 3) * 2, i % 2 ? 0.3 : -0.4]);
  palms.push([-(H + 30), -L * 0.22, 25, 0.5], [-(H + 34), -L * 0.78, 27, -0.4]);
  // (Behind the far end, where the game camera looks: four of them against the sky.)
  palms.push(
    [-H * 0.28, -L - EZ - 26, 30, 0.4],
    [H * 0.12, -L - EZ - 34, 26, -0.3],
    [-H * 1.25, -L - EZ - 18, 28, -0.5],
    [H * 1.35, -L - EZ - 30, 31, 0.4],
  );
  // (And three close to the sea-side net, whose shade lies well out on the field.)
  palms.push(
    [-(H + 21), -L * 0.5, 29, 0.3],
    [-(H + 24), -L * 0.04, 26, -0.3],
    [-(H + 22), -L * 0.97, 28, 0.4],
  );
  // (What there is to go over throws its shade too.)
  if (pieces.cars)
    for (const p of sandPieces(size).over)
      shades.push([
        (p.x - p.wide / 2) * 3,
        (p.z - p.long / 2) * 3,
        (p.x + p.wide / 2) * 3,
        (p.z + p.long / 2) * 3,
        p.high * 2.2,
      ]);
  // (A palm's shade: its crown, thrown down beside it. Only those on the sea side reach the field.)
  for (const [x, z, h] of palms) if (x < 0) shades.push([x - 7, z - 6, x + 7, z + 6, h * 0.92]);
  const u = {
    uFire: { value: 0 },
    uDip: { value: 0 },
    uT: t,
    uSea: { value: new THREE.Vector2(WET, SEA) },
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
        "#include <common>\nvarying vec3 vFl; uniform vec2 uSea; uniform float uFire; uniform float uDip; uniform float uT;",
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 paint = diffuseColor.rgb;
          // Toward the water the sand is wet: darker, and the sky lies in it.
          float wet = smoothstep(uSea.x + 10.0, uSea.x - 6.0, vFl.x);
          paint = mix(paint, paint * vec3(0.62, 0.6, 0.56) + vec3(0.05, 0.1, 0.13), wet);
          float sun = getShadowMask() * smoothstep(0.3, 0.9, diffuseColor.a);
          float ember = uFire * (0.75 + 0.25 * sin(uT * 5.0));
          vec3 shade = vec3(0.36, 0.42, 0.62);
          vec3 warm = mix(vec3(0.92, 0.78, 0.56), vec3(1.2, 0.42, 0.2), ember * 0.7) * (1.0 - uDip * 0.3);
          outgoingLight = paint * (shade + warm * sun);
          float out2 = max(length(vFl.xz - vec2(0.0, -${(L / 2).toFixed(1)})) - 420.0, 0.0);
          outgoingLight = mix(outgoingLight, vec3(${HAZE.r.toFixed(3)}, ${HAZE.g.toFixed(3)}, ${HAZE.b.toFixed(3)}), 1.0 - exp(-out2 * 0.0011));
          diffuseColor.a = 1.0;
        }
        #include <opaque_fragment>`,
      );
  };
  gm.customProgramCacheKey = () => "park-sand-ground";
  const [x0, x1, z0, z1] = [-H - APRON, H + APRON, EZ + APRON, -L - EZ - APRON];
  const geo = keep(new THREE.BufferGeometry());
  const corner = (x: number, z: number) => [x, 0, z, (x - x0) / (x1 - x0), (z0 - z) / (z0 - z1)];
  const quad = [
    corner(SEA - 6, 900),
    corner(1600, 900),
    corner(1600, z1 - 2400),
    corner(SEA - 6, z1 - 2400),
  ];
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 0, 2, 3].flatMap((i) => quad[i]!.slice(0, 3)),
      3,
    ),
  );
  geo.setAttribute(
    "uv",
    new THREE.Float32BufferAttribute(
      [0, 1, 2, 0, 2, 3].flatMap((i) => quad[i]!.slice(3)),
      2,
    ),
  );
  geo.setAttribute(
    "normal",
    new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3),
  );
  const ground = new THREE.Mesh(geo, gm);
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  g.add(ground);

  // ── the sea: shallow and green at the edge, blue further out, foam coming in, the sun broken up on it ──
  const seaU = { uT: t, uEdge: { value: SEA }, uFlash: { value: 0 } };
  const seaM = keep(
    new THREE.ShaderMaterial({
      uniforms: seaU,
      fog: false,
      vertexShader:
        "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec3 vP; uniform float uT; uniform float uEdge; uniform float uFlash;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          float d = uEdge - vP.x;
          vec3 c = mix(vec3(0.36, 0.82, 0.8), vec3(0.1, 0.42, 0.78), smoothstep(0.0, 420.0, d));
          // Foam: the edge itself, and two lines behind it that come in and fade.
          float lap = sin(vP.z * 0.045 + uT * 0.5) * 3.0 + sin(vP.z * 0.13) * 1.5;
          float foam = smoothstep(5.0, 0.0, d + lap);
          for (int i = 0; i < 2; i++) {
            float ph = fract(uT * 0.11 + float(i) * 0.5);
            float at2 = 46.0 * (1.0 - ph) + lap;
            foam += smoothstep(2.2, 0.0, abs(d - at2)) * (1.0 - ph) * ph * 3.0 * (0.5 + 0.5 * h(floor(vP.xz * 0.6)));
          }
          // The swell: long bands lying along the shore and coming in, so the water is seen to move from across the field.
          float swell = sin(d * 0.07 + uT * 1.1 + sin(vP.z * 0.02 + uT * 0.07) * 1.6);
          float near2 = smoothstep(900.0, 30.0, d) * smoothstep(0.0, 30.0, d);
          c += vec3(0.1, 0.13, 0.11) * smoothstep(0.5, 1.0, swell) * near2;
          c -= vec3(0.05, 0.05, 0.03) * smoothstep(-0.3, -1.0, swell) * near2;
          // The sun on the water, in winking specks, thickest out toward it.
          vec2 cell = floor(vP.xz * vec2(0.18, 0.5));
          float wink = step(0.93, h(cell)) * (0.5 + 0.5 * sin(uT * (2.0 + 5.0 * h(cell + 3.1)) + 40.0 * h(cell)));
          c += vec3(1.0, 0.94, 0.78) * wink * smoothstep(20.0, 300.0, d) * (0.5 + uFlash);
          c = mix(c, vec3(1.0), clamp(foam, 0.0, 1.0) * 0.9);
          c = mix(c, vec3(0.81, 0.9, 0.96), 1.0 - exp(-max(d - 500.0, 0.0) * 0.0006));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  const sea = new THREE.Mesh(
    keep(
      new THREE.PlaneGeometry(6000, 6400)
        .rotateX(-Math.PI / 2)
        .translate(SEA - 3000 + 6, -0.05, -L / 2 - 800),
    ),
    seaM,
  );
  sea.frustumCulled = false;
  g.add(sea);

  // ── what stands on the beach ──
  // The net at each sideline on driftwood posts (the net itself is one sheet further down), or a rope with it left out.
  for (const s of [-1, 1])
    if (fenceOn) {
      for (let z = EZ; z >= -L - EZ; z -= 12)
        box(hard, 0.5, FH + 0.6, 0.5, wood, s * FENCE, (FH + 0.6) / 2, z, { r: 0.18 });
      box(hard, 0.22, 0.22, L + 2 * EZ, white, s * FENCE, FH, -L / 2, { r: 0.08 });
    } else {
      for (let z = EZ; z >= -L - EZ; z -= 12)
        box(hard, 0.45, 3.4, 0.45, wood, s * FENCE, 1.7, z, { r: 0.15 });
      box(hard, 0.2, 0.2, L + 2 * EZ, white, s * FENCE, 3.2, -L / 2, { r: 0.08 });
    }
  // A pennant on every post, in two strong colors turn about.
  const flag = new THREE.BufferGeometry();
  flag.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0, 0, -1.7, 0, 0, -0.85, -3], 3),
  );
  flag.setAttribute("normal", new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
  const FLAGS = [col("#ff3b2e"), col("#1f4fd8")];
  for (const s of [-1, 1])
    for (let z = EZ, i = 0; z >= -L - EZ; z -= 12, i++) {
      const top = (fenceOn ? FH + 0.6 : 3.4) + 3.2;
      box(hard, 0.16, 3.4, 0.16, white, s * FENCE, top - 1.7, z);
      hard.add(
        flag,
        FLAGS[(i + (s > 0 ? 1 : 0)) % 2]!.clone().multiplyScalar(1.05),
        at(s * FENCE, top, z, 0, (rnd() - 0.5) * 0.5),
      );
    }
  for (const [x, z, h, l] of palms) palm(hard, bk, rnd, x, z, h, l);
  // Down the right: sunshades with a lounger each, then huts on legs, each its own color, with a step and a door.
  /** Somewhere to sit: the spot, which way, and whether it is the ground. */
  const seats: [number, number, number, number, boolean][] = [];
  for (let z = EZ - 10, i = 0; z > -L - EZ + 6; z -= 21, i++) {
    const ux = SHADES + (i % 2) * 7;
    box(hard, 0.3, 8, 0.3, white, ux, 4, z, { r: 0.05 });
    const c2 = col(paints[(i + 1) % 6]!);
    hard.add(
      new THREE.ConeGeometry(5.6, 2, 10, 1, true),
      (p, n, out) =>
        bk.lit(Math.floor(((Math.atan2(p.x - ux, p.z - z) + Math.PI) / TAU) * 10) % 2 ? c2 : white)(
          p,
          n,
          out,
        ),
      at(ux, 8.5, z),
    );
    box(hard, 6.4, 0.5, 2.4, col("#d9b888"), ux - 1, 0.9, z + 3.4, { r: 0.2 });
    seats.push(
      [ux - 1, 1.15, z + 3.4, -Math.PI / 2, false],
      [ux + 3, 0.06, z - 2.5, -Math.PI / 2, true],
    );
    box(hard, 7, 0.1, 3.4, col(paints[(i + 3) % 6]!), ux - 6, 0.06, z - 9, { r: 0.03 });
    seats.push([ux - 6, 0.12, z - 9, -Math.PI / 2, true]);
  }
  for (let z = EZ, i = 0; z > -L - EZ - 20; z -= 38, i++) {
    const c = col(paints[i % 6]!);
    for (const [dx, dz] of [
      [-5, -5],
      [5, -5],
      [-5, 5],
      [5, 5],
    ] as const)
      box(hard, 0.7, 5, 0.7, wood, HUTS + dx, 2.5, z + dz);
    box(hard, 14, 10, 14, c, HUTS, 10, z, { r: 0.4 });
    hard.add(
      new THREE.ConeGeometry(11.4, 6, 4).rotateY(Math.PI / 4),
      bk.lit(i % 2 ? white : mixed(c, white, 0.5)),
      at(HUTS, 18, z),
    );
    box(hard, 0.3, 6, 4.4, col("#3d5a6c"), HUTS - 7.1, 9, z);
    box(lamp, 0.2, 2.6, 2.4, col("#ffe2a8").multiplyScalar(0.5), HUTS - 7.15, 10.2, z - 4.4, {
      glow: true,
    });
    box(hard, 4, 0.5, 8, wood, HUTS - 9, 5, z, { r: 0.1 });
    seats.push(
      [HUTS - 10.4, 5.25, z - 2, -Math.PI / 2, false],
      [HUTS - 10.4, 5.25, z + 2.2, -Math.PI / 2, false],
    );
  }
  // On the sea side: a few sunshades, and boards stood up in the sand.
  for (let z = EZ - 22, i = 0; z > -L - EZ + 6; z -= 34, i++) {
    const ux = -(H + 22 + (i % 2) * 6);
    box(hard, 0.3, 8, 0.3, white, ux, 4, z, { r: 0.05 });
    const c2 = col(paints[(i + 4) % 6]!);
    hard.add(
      new THREE.ConeGeometry(5.6, 2, 10, 1, true),
      (p, n, out) =>
        bk.lit(Math.floor(((Math.atan2(p.x - ux, p.z - z) + Math.PI) / TAU) * 10) % 2 ? c2 : white)(
          p,
          n,
          out,
        ),
      at(ux, 8.5, z),
    );
    seats.push([ux + 2.5, 0.06, z + 2, Math.PI / 2, true]);
    const bx = -(H + 16);
    hard.add(
      new THREE.SphereGeometry(1, 8, 6).scale(1.1, 4.2, 0.22),
      bk.lit(col(paints[(i + 1) % 6]!)),
      at(bx, 3.9, z - 15, 0, 0.5, 0.12),
    );
    hard.add(
      new THREE.SphereGeometry(1, 8, 6).scale(1.0, 3.8, 0.22),
      bk.lit(col(paints[(i + 2) % 6]!)),
      at(bx - 1.4, 3.5, z - 17.2, 0, 0.9, -0.1),
    );
  }
  // Dunes behind the huts.
  for (let i = 0; i < 12; i++)
    hard.add(
      new THREE.SphereGeometry(1, 10, 6).scale(70 + rnd() * 60, 16 + rnd() * 16, 90 + rnd() * 60),
      bk.lit(mixed(col(SANDC), col("#d9c088"), rnd() * 0.6)),
      at(HUTS + 110 + rnd() * 240, -4, EZ + 130 - i * 62),
    );
  // Past the far end: a beach bar under a thatch roof with bulbs along it (right), a lifeguard's chair (left).
  const BAR = { x: H * 0.62, z: -L - EZ - 30 };
  for (const dx of [-15, 15])
    for (const dz of [-5, 5])
      box(hard, 0.7, 11, 0.7, wood, BAR.x + dx, 5.5, BAR.z + dz, { r: 0.2 });
  box(hard, 30, 3.6, 2, col("#2fb7b4"), BAR.x, 1.8, BAR.z + 5, { r: 0.3 });
  box(hard, 31, 0.4, 3, wood, BAR.x, 3.8, BAR.z + 5, { r: 0.1 });
  hard.add(
    new THREE.ConeGeometry(24, 7, 4).rotateY(Math.PI / 4).scale(1, 1, 0.5),
    bk.lit(col("#c9a25a")),
    at(BAR.x, 14.5, BAR.z),
  );
  const bulbs: Parameters<typeof dots>[0] = [];
  for (let x = -15; x <= 15; x += 2.5)
    bulbs.push({
      at: [BAR.x + x, 10.6, BAR.z + 6.2],
      size: 1.6,
      kind: 0,
      c: col(Math.round(x / 2.5) % 3 ? "#ffe2a8" : "#ff8a5c").multiplyScalar(0.9),
    });
  const LG = { x: -H * 0.7, z: -L - EZ - 30 };
  for (const [dx, dz] of [
    [-4, -4],
    [4, -4],
    [-4, 4],
    [4, 4],
  ] as const)
    box(hard, 0.8, 14, 0.8, white, LG.x + dx, 7, LG.z + dz);
  box(hard, 11, 1, 11, white, LG.x, 14.4, LG.z, { r: 0.2 });
  box(hard, 11, 7, 8, coral, LG.x, 18.6, LG.z - 1.5, { r: 0.4 });
  box(hard, 0.25, 9, 0.25, white, LG.x + 5, 26, LG.z - 5);
  hard.quad(
    V(LG.x + 5.2, 30.4, LG.z - 5),
    V(LG.x + 9.4, 29.6, LG.z - 5),
    V(LG.x + 5.2, 28, LG.z - 5),
    V(LG.x + 5.2, 28, LG.z - 5),
    coral,
  );
  seats.push([LG.x, 14.9, LG.z + 4.6, 0, false]);
  // A pier out into the water, sails on the bay, hills across it.
  box(hard, 300, 2.4, 14, wood, SEA - 150, 2.2, -L - EZ - 70);
  for (let d = 10; d < 300; d += 30)
    for (const dz of [-6, 6])
      box(hard, 1.6, 12, 1.6, col("#7a5a3a"), SEA - d, -3, -L - EZ - 70 + dz);
  for (const [x, z, s] of [
    [-420, -L * 0.3, 1],
    [-700, -L - 260, 1.4],
    [-380, -L - 620, 1.2],
    [-1000, 80, 1.6],
    [-200, -L - 1100, 1.5],
  ] as const) {
    hard.add(
      new THREE.SphereGeometry(1, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(4, 4 * s, 22 * s),
      bk.lit(white),
      at(x, 3 * s, z),
    );
    const p = (dz: number, y: number) => V(x, y * s, z + dz * s);
    hard.quad(p(-1, 6), p(-22, 7), p(-1, 62), p(-1, 62), bk.at(white, x, 30, z, 1, 0.3, 0));
    hard.quad(p(2, 6), p(19, 7), p(2, 48), p(2, 48), bk.at(coral, x, 30, z, 1, 0.3, 0));
  }
  for (let i = -5; i <= 5; i++)
    hard.add(
      new THREE.SphereGeometry(1, 10, 6).scale(
        520 + ((i * 31 + 99) % 200),
        110 + ((i * 17 + 50) % 90),
        200,
      ),
      bk.lit(col("#5fae6a")),
      at(i * 480 + ((i * 53) % 120), -12, -L - 3300),
    );
  // The two things to go up and over: an upturned boat in the near half, a driftwood log in the far half.
  if (overOn)
    for (const p of where.over) {
      const [cx, cz, w, d, h] = [p.x * 3, p.z * 3, p.wide * 3, p.long * 3, p.high * 3];
      if (p.kind === "boat") {
        // (Keel up: a hull drawn in to a point at both ends, a pale rail where it meets the sand, the keel along the top.)
        const hull = new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2);
        const hp = hull.getAttribute("position");
        for (let i = 0; i < hp.count; i++) hp.setX(i, hp.getX(i) * (1 - 0.62 * hp.getZ(i) ** 2));
        hull.computeVertexNormals();
        hard.add(hull.scale(w / 2, h, d / 2), bk.lit(col("#1f86a8")), at(cx, 0.3, cz));
        const rail = new THREE.CylinderGeometry(1, 1, 0.5, 14);
        const rp = rail.getAttribute("position");
        for (let i = 0; i < rp.count; i++) rp.setX(i, rp.getX(i) * (1 - 0.62 * rp.getZ(i) ** 2));
        hard.add(rail.scale(w / 2 + 0.12, 1, d / 2 + 0.12), white, at(cx, 0.25, cz));
        box(hard, 0.5, 0.5, d * 0.5, white, cx, h + 0.3, cz, { r: 0.12 });
      } else {
        hard.add(
          new THREE.CylinderGeometry(h / 2, h * 0.58, d, 9).rotateX(Math.PI / 2),
          bk.lit(col("#a8845c")),
          at(cx, h / 2, cz),
        );
        hard.add(
          new THREE.CylinderGeometry(h * 0.2, h * 0.26, w, 6).rotateZ(Math.PI / 2),
          bk.lit(col("#8a6a48")),
          at(cx + w * 0.3, h * 0.75, cz - d * 0.2, 0, 0.5),
        );
      }
    }
  g.add(solid(hard, keep));
  const glow = solid(lamp, keep);
  const glowM = glow.material as THREE.MeshBasicMaterial;
  glowM.color.setScalar(1.4);
  g.add(glow);
  const lights = dots(bulbs, keep, t);
  g.add(lights);

  const shake = fenceOn
    ? linkFence(g, keep, t, {
        x: FENCE,
        za: EZ,
        zb: -L - EZ,
        high: FH,
        lite,
        ink: "#fffaf0",
        tone: (s, z) => bk.at(col("#d8d0c2"), s * FENCE, 6, z, -s, 0.3, 0, 1.2),
      })
    : null;

  // ── the board: on the bar's roof at the far end, and its twin on posts at the near end ──
  for (const dx of [2, 32])
    box(hard, 0.5, 15, 0.5, wood, -H * 0.56 - 34 + dx, 7.5, EZ + 27, { r: 0.1 });
  const board = new Board(
    {
      title: "THE SAND",
      band: [col("#ff6b4a"), col("#e0453a")],
      letter: col("#fffaf0"),
      dark: "#20304a",
      home: "#ffc23a",
      away: "#f6f4ee",
      star: col("#2fb7b4"),
    },
    [
      { a: [BAR.x - 17, 16.5, BAR.z + 4], b: [BAR.x + 17, 16.5, BAR.z + 4], h: 10.6 },
      { a: [-H * 0.56, 13, EZ + 27.6], b: [-H * 0.56 - 34, 13, EZ + 27.6], h: 10.6 },
    ],
    keep,
    1,
  );
  g.add(board.mesh);

  // ── people: at the nets, under the sunshades, on the huts' steps, on towels, behind both end lines ──
  const near = Math.max(13, Math.round(size.len / 3.5));
  const all: Person[] = [];
  const add = (
    x: number,
    y: number,
    z: number,
    turn: number,
    pose: 0 | 1 | 2,
    farOne: boolean,
    ground = false,
  ) => {
    const [shirt, legs] = dress(rnd, coral, 0.12, 1, true);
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
      ground,
    });
  };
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
          fenceOn && rnd() < 0.6 ? 2 : 0,
          i % near !== 0,
        );
      z -= 0.8 + rnd() * 2.6;
    }
    // A few more behind them: sitting in the sand on the sea side, standing about on the other.
    for (let zz = EZ; zz > -L - EZ; zz -= 5)
      if (rnd() < 0.3)
        add(
          s * (FENCE + 6 + rnd() * 5),
          s < 0 ? 0.06 : 0,
          zz,
          -s * (Math.PI / 2),
          s < 0 ? 1 : 0,
          true,
          s < 0,
        );
  }
  for (const [x, y, z, turn, onGround] of seats)
    if (rnd() < 0.8) add(x, y, z, turn, 1, rnd() < 0.9, onGround);
  // Three deep behind the far end line, between the chair and the bar; two thin rows behind the near one.
  for (const [zl, out, turn, deep, share] of [
    [-L - EZ, -1, 0, 3, 0.9],
    [EZ, 1, Math.PI, 2, 0.42],
  ] as const)
    for (let r = 0; r < deep; r++)
      for (let x = -H * 1.1; x <= H * 1.1; x += 2.5)
        if (rnd() < (r ? share * 0.55 : share))
          add(
            x + (rnd() - 0.5) * 0.6,
            0,
            zl + out * (5 + r * 3.4),
            turn,
            0,
            r > 0 || Math.round(x / 2.5) % 7 !== 0,
          );
  const people = new People(
    lite ? all.filter((_, i) => i % 2 === 0) : all,
    {
      key: new THREE.Vector4(SUN[0], SUN[1], SUN[2], 0),
      keyC: col("#fff0d8").multiplyScalar(0.95),
      reach: 1,
      shade: col("#6a7fa8").multiplyScalar(1.05),
      rim: col("#d8ecff").multiplyScalar(0.18),
      haze: HAZE,
      thick: 0.004,
      fade: [3.5, 10],
      mid: [0, 0, 130],
    },
    keep,
    9,
    lite,
    true,
  );
  g.add(people.group);
  g.add(
    sky(
      {
        low: col("#e4f2fa"),
        mid: col("#7cc6f6"),
        high: col("#2580e0"),
        orb: SUN,
        orbC: col("#fff4d0").multiplyScalar(1.3),
        orbSize: 0.0012,
        stars: 0,
        band: 0.07,
      },
      keep,
    ),
  );

  // ── what it is told, and its three answers: a touchdown, a big hit, a squad on fire ──
  let [td, hit, fire, heat, was] = [0, 0, 0, 0, 0];
  let kitKey = "";
  let rattle = 0;
  return {
    people,
    ownGround: true,
    dust: 0xe8d6a6,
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
        : "THE SAND";
    },
    event(ev, where2) {
      // A touchdown: the whole bay glitters, the bar's and the huts' lights flash, the board shouts. A big hit: the
      // net rings, the light jolts, everybody starts. On fire: the sun on the sand goes to embers while it is hot.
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
      glowM.color.setScalar(1.4 * (1 + flash * 1.6));
      seaU.uFlash.value = td > 0 ? 1.5 : 0;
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
