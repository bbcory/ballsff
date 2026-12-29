/**
 * Rebuild NBA · Gameday — the arcade floor and hoop (arcade-scene.ts): big clean planks, a painted lane, fat lines, the
 * team's badge, and a sheen that is a soft glow and never a mirror. The hoop is chunky and rounded with a lit edge.
 * Same floor in feet as court3d.ts; nothing here decides anything.
 */
import * as THREE from "three";
import { six } from "./arcade-six";
import { glassOnly } from "../../glass";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ROOM, type Room, type Style } from "./arcade-light";
import { CORNER_Y, CT } from "@/lib/rebuild/nba/play/court";
import {
  at,
  badge,
  canvas,
  css,
  INK,
  Mass,
  mixed,
  NIGHT,
  roll,
  speed,
  TAU,
  word,
  type ArcadeKit,
  type Colors,
} from "./arcade-kit";

const FX0 = -10;
const FX1 = 60;
const FY0 = -11;
const PX = 24;
/** The lit boards stand here: this far from the middle across, and this far past the baselines. */
export const BOARD_X = 30.6;
export const BOARD_Z = 10.6;

type Keep = <T extends { dispose(): void }>(o: T) => T;

/** Inside the arc, then outside it. */
const WOODS: [string[], string[]][] = [
  [
    ["#f6bd6c", "#f0b360", "#fac87c", "#f3b866"],
    ["#dd9450", "#d48945", "#e49f5b", "#d98f4a"],
  ],
  [
    ["#f3cd92", "#ecc285", "#f8d8a2", "#efc78b"],
    ["#d6a267", "#cc975c", "#dfae74", "#d19c61"],
  ],
  [
    ["#efaf61", "#e7a455", "#f4ba70", "#eaa95a"],
    ["#9a5a36", "#8f502e", "#a5643f", "#945531"],
  ],
  [
    ["#e39b4d", "#da9042", "#eaa75b", "#de9547"],
    ["#f3cb8c", "#ecc080", "#f8d59a", "#efc585"],
  ],
];

function paintHalf(kit: ArcadeKit, k: Colors, st: Style): HTMLCanvasElement {
  const [cv, c] = canvas((FX1 - FX0) * PX, (CT.half - FY0) * PX);
  const px = (x: number) => (x - FX0) * PX;
  const py = (y: number) => (y - FY0) * PX;
  const box = (x0: number, y0: number, x1: number, y1: number) =>
    c.fillRect(px(x0), py(y0), (x1 - x0) * PX, (y1 - y0) * PX);
  const rnd = roll(11);
  const white = "#fffaf0";

  // The apron: the team's color, faster toward the corners.
  c.fillStyle = css(mixed(k.main, k.deep, 0.6));
  c.fillRect(0, 0, cv.width, cv.height);
  speed(c, 0, 0, cv.width, (0 - FY0) * PX, css(mixed(k.main, k.deep, 0.82)), 3.4 * PX, 0.5);

  // Planks: wide, long, a few clean tones, one soft light edge each.
  const planks = (x0: number, x1: number, tones: string[]) => {
    const bw = 25 / 28;
    for (let x = x0, i = 0; x < x1 - 0.01; x += bw, i++) {
      let y = -rnd() * 11;
      let was = -1;
      while (y < CT.half) {
        const len = 8 + rnd() * 6;
        let t = Math.floor(rnd() * tones.length);
        if (t === was) t = (t + 1) % tones.length;
        was = t;
        const a = Math.max(0, y);
        const b = Math.min(CT.half, y + len);
        if (b > a) {
          c.fillStyle = tones[t]!;
          c.fillRect(px(x), py(a), bw * PX + 1, (b - a) * PX + 1);
          // Grain: a few long streaks of darker and paler wood down each board.
          for (let g = 0; g < 6; g++) {
            const [gx, gy, gl] = [x + 0.06 + rnd() * (bw - 0.12), a + rnd() * (b - a) * 0.6, 1 + rnd() * (b - a)];
            c.fillStyle = g % 3 ? `rgba(120,55,12,${0.07 + rnd() * 0.12})` : "rgba(255,226,170,0.11)";
            c.fillRect(px(gx), py(gy), (0.02 + rnd() * 0.06) * PX, Math.min(gl, b - gy) * PX);
          }
          c.fillStyle = "rgba(255,236,190,0.2)";
          c.fillRect(px(x) + 2, py(a), 2.5, (b - a) * PX);
          c.fillStyle = "rgba(104,40,8,0.34)";
          c.fillRect(px(x), py(b) - 2, bw * PX, 2);
        }
        y += len;
      }
      c.fillStyle = "rgba(104,40,8,0.3)";
      c.fillRect(px(x) - 0.5, py(0), 1.6, CT.half * PX);
    }
  };
  const inside = () => {
    const a0 = Math.atan2(CORNER_Y - CT.rimY, CT.corner);
    c.moveTo(px(CT.rimX + CT.corner), py(0));
    c.lineTo(px(CT.rimX + CT.corner), py(CORNER_Y));
    c.arc(px(CT.rimX), py(CT.rimY), CT.arc * PX, a0, Math.PI - a0);
    c.lineTo(px(CT.rimX - CT.corner), py(0));
  };
  c.save();
  const [inner, outer] = WOODS[st.wood]!;
  planks(0, CT.w, outer);
  c.beginPath();
  inside();
  c.closePath();
  c.clip();
  planks(0, CT.w, inner);
  c.restore();

  // The lane: deep team color with chevrons running at the rim, framed in the trim.
  const L0 = CT.rimX - CT.laneHalf;
  const L1 = CT.rimX + CT.laneHalf;
  const lane = c.createLinearGradient(0, py(0), 0, py(CT.ftY));
  lane.addColorStop(0, css(mixed(k.lane, NIGHT, 0.25)));
  lane.addColorStop(1, css(mixed(k.lane, k.main, 0.12)));
  c.fillStyle = lane;
  box(L0, 0, L1, CT.ftY);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.fillStyle = css(mixed(k.lane, k.main, 0.12));
  c.fill();
  c.save();
  c.beginPath();
  c.rect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.clip();
  if (st.lane === 0) {
    c.lineWidth = 1.15 * PX;
    c.lineJoin = "miter";
    for (let i = 0; i < 3; i++) {
      const y = 9.6 + i * 3.2;
      c.strokeStyle = `rgba(255,255,255,${0.15 - i * 0.03})`;
      c.beginPath();
      c.moveTo(px(L0 + 1.6), py(y + 3.4));
      c.lineTo(px(CT.rimX), py(y));
      c.lineTo(px(L1 - 1.6), py(y + 3.4));
      c.stroke();
    }
  } else if (st.lane === 1)
    speed(c, px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX, "rgba(255,255,255,0.09)", 4.6 * PX, 0.5);
  else if (st.lane === 2) {
    c.fillStyle = "rgba(255,255,255,0.1)";
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      c.beginPath();
      c.moveTo(px(CT.rimX), py(CT.rimY));
      c.lineTo(px(CT.rimX + Math.cos(a) * 30), py(CT.rimY + Math.sin(a) * 30));
      c.lineTo(px(CT.rimX + Math.cos(a + 0.17) * 30), py(CT.rimY + Math.sin(a + 0.17) * 30));
      c.fill();
    }
  } else {
    c.fillStyle = "rgba(255,255,255,0.13)";
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 13; j++) {
        c.beginPath();
        c.arc(
          px(L0 + 0.8 + j * 1.2 + (i % 2) * 0.6),
          py(9.4 + i * 0.95),
          (0.06 + i * 0.03) * PX,
          0,
          TAU,
        );
        c.fill();
      }
  }
  c.restore();
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.rimY), CT.restricted * PX, 0, Math.PI);
  c.lineTo(px(CT.rimX - CT.restricted), py(CT.boardY));
  c.lineTo(px(CT.rimX + CT.restricted), py(CT.boardY));
  c.closePath();
  c.fillStyle = "rgba(18,15,51,0.34)";
  c.fill();
  c.strokeStyle = css(k.trim);
  c.globalAlpha = 0.9;
  c.lineWidth = 0.28 * PX;
  c.strokeRect(px(L0 + 0.62), py(-1), (L1 - L0 - 1.24) * PX, (CT.ftY + 0.38) * PX);
  c.globalAlpha = 1;

  // Lines, twice as wide as real ones.
  c.strokeStyle = white;
  c.lineWidth = 0.32 * PX;
  c.lineCap = "butt";
  c.strokeRect(px(0), py(0), CT.w * PX, CT.len * PX);
  c.strokeRect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.stroke();
  c.save();
  c.setLineDash([1.18 * PX, 1.18 * PX]);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, Math.PI, TAU);
  c.stroke();
  c.restore();
  c.beginPath();
  inside();
  c.lineWidth = 0.4 * PX;
  c.stroke();
  c.lineWidth = 0.32 * PX;
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.rimY), CT.restricted * PX, 0, Math.PI);
  c.stroke();
  c.fillStyle = white;
  box(0, CT.half - 0.16, CT.w, CT.half);
  for (const y of [7, 8, 11, 14, 17])
    for (const s of [-1, 1])
      box(
        CT.rimX + s * (CT.laneHalf + 0.45) - 0.45,
        y - 0.16,
        CT.rimX + s * (CT.laneHalf + 0.45) + 0.45,
        y + 0.16,
      );

  // Round the floor: a white line, then one in the trim.
  c.strokeStyle = css(k.trim);
  c.lineWidth = 0.4 * PX;
  c.strokeRect(px(-0.82), py(-0.82), (CT.w + 1.64) * PX, (CT.len + 1.64) * PX);

  // Big words on the apron. The basket's foot stands in the middle of the baseline, so they sit either side of it.
  const ink = css(k.letter);
  word(c, kit.city.toUpperCase(), px(CT.rimX - 14.6), py(-3.9), 3.5 * PX, ink, {
    max: 21 * PX,
    out: INK,
    outW: 0.2,
  });
  word(c, kit.name.toUpperCase(), px(CT.rimX + 14.6), py(-3.9), 3.5 * PX, ink, {
    max: 21 * PX,
    out: INK,
    outW: 0.2,
  });
  for (const [x, turn, t] of [
    [-3.25, -Math.PI / 2, kit.name],
    [CT.w + 3.25, Math.PI / 2, kit.city],
  ] as const) {
    c.save();
    c.translate(px(x), py(27));
    c.rotate(turn);
    word(c, t.toUpperCase(), 0, 0, 3 * PX, ink, { max: 26 * PX, out: INK, outW: 0.2 });
    c.restore();
  }
  return cv;
}

/** Everything the floor's own drawing needs to know each frame. */
export interface FloorLight {
  /** Where the play is. */
  uPlay: { value: THREE.Vector2 };
  /** Where the four roaming lights land, and how strong they are (x, z, radius, strength). */
  uSpot: { value: THREE.Vector4[] };
  uSpotC: { value: THREE.Color[] };
  /** The boards' light on the apron. */
  uSpill: { value: THREE.Color };
  uLoud: { value: number };
}
export interface Shine {
  tRefl: { value: THREE.Texture | null };
  uRes: { value: THREE.Vector2 };
  uReflK: { value: number };
}

/** The floor's own light: flat paint, a warm lit side and a cool shade, a soft pool on the play. */
function floorPaint(m: THREE.MeshLambertMaterial, light: FloorLight & Room, shine: Shine) {
  /** Round 6 (arcade-six.ts). Off: every number as it was. */
  const S = six();
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, light, shine);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFl;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFl = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFl;
        uniform vec2 uPlay; uniform vec4 uSpot[4]; uniform vec3 uSpotC[4]; uniform vec3 uSpill; uniform float uLoud;
        uniform sampler2D tRefl; uniform vec2 uRes; uniform float uReflK;
        ${ROOM}`,
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 paint = diffuseColor.rgb;
          float sun = getShadowMask();
// One strong pool, wide enough for the play and no wider: the rest of the floor waits in the dark.
          float far = length((vFl.xz - uPlay) * vec2(1.0, 0.86));
          float pool = 1.0 - smoothstep(6.0, 47.0, far);
          pool = pool * (0.55 + 0.45 * pool);
          bool wood = abs(vFl.x) < 25.0 && abs(vFl.z - 47.0) < 47.0;
          float end = 47.0 - abs(vFl.z - 47.0);
          bool lane = (abs(vFl.x) < 8.0 && end < 19.0 && end > 0.0) || length(vec2(vFl.x, end - 19.0)) < 6.0;
          vec3 lit = mix(vec3(0.17, 0.13, 0.36), wood ? vec3(1.2, 1.06, 0.86) : vec3(0.62, 0.52, 0.6), pool);
          vec3 shade = vec3(0.3, 0.2, 0.5);
          ${S ? `// Round 6: brightest where the ball is, and from there it falls off through the home color into blue.
          pool = 1.0 - smoothstep(9.0, 44.0, far); pool = pool * (0.4 + 0.6 * pool);
          lit = mix(vec3(0.13, 0.11, 0.34), wood ? vec3(1.5, 1.3, 0.96) : vec3(0.66, 0.55, 0.62), pool) + uSpill * 0.3 * smoothstep(0.0, 0.12, pool) * smoothstep(0.5, 0.12, pool);` : ""}
          outgoingLight = paint * mix(shade * (0.2 + 0.6 * pool), lit, sun) * mix(vec3(0.62, 0.5, 1.15), vec3(1.0), uCourt) * uCourt;
          for (int i = 0; i < 4; i++) {
            float d = length(vFl.xz - uSpot[i].xy) / uSpot[i].z;
            outgoingLight += (paint * 0.85 + 0.1) * uSpotC[i] * uSpot[i].w * (1.0 - smoothstep(0.35, 1.0, d));
          }
          // The boards light the apron in front of them, and it is dark right where they stand.
          float edge = max(min(${BOARD_X.toFixed(1)} - abs(vFl.x), ${(CT.half + BOARD_Z).toFixed(1)} - abs(vFl.z - 47.0)), 0.0);
          vec3 spill = uSpill * (0.12 + paint * 1.5) * exp(-edge * 0.34) * (0.75 + uLoud * 0.5);
          float touch = 1.0 - 0.6 * exp(-edge * 2.6);
          vec2 q = abs(vec2(vFl.x, abs(vFl.z - 47.0) - 54.0)) - vec2(2.6, 3.0);
          touch *= 1.0 - 0.72 * exp(-max(length(max(q, 0.0)), 0.0) * 1.25);
          outgoingLight = (outgoingLight + spill) * touch;
          // Lacquer. Every plank lies a hair differently, so the light breaks from one to the next; paint is flatter.
          float px = (vFl.x + 25.0) / 0.892857;
          float col = floor(px);
          float h1 = fract(sin(col * 12.9898) * 43758.5453);
          float id = fract(sin(dot(vec2(col, floor(vFl.z / 9.0 + h1 * 9.0)), vec2(41.3, 78.233))) * 43758.5453);
          float close = 1.0 - smoothstep(0.35, 1.2, fwidth(px));
          vec2 tilt = wood && !lane ? vec2((id - 0.5) * 0.05 + (fract(px) - 0.5) * 0.05 * close, (h1 - id) * 0.03) : vec2(0.0);
          float gloss = lane ? 0.4 : wood ? 1.0 : 0.35;
          vec3 v = normalize(cameraPosition - vFl);
          vec3 r = reflect(-v, normalize(vec3(tilt.x, 1.0, tilt.y)));
          r.y = max(r.y, 0.04);
          float fr = 0.05 + 0.95 * pow(1.0 - saturate(v.y), 4.0);
          // The rig, stretched toward whoever is looking.
          vec2 up = vFl.xz + r.xz / r.y * 54.0;
          float bank = pow(0.5 + 0.5 * cos(up.x * 0.2618), 5.0) * (0.55 + 0.45 * cos(up.y * 0.11));
          vec3 sheen = vec3(1.0, 0.92, 0.8) * bank * 2.2 * uCourt * (0.3 + 0.7 * pool);
          // The boards and the big screen at the end he is looking at, lying in the varnish.
          float zr = r.z < 0.0 ? -26.8 : 120.8;
          float run = (zr - vFl.z) / (abs(r.z) < 0.02 ? 0.02 : r.z);
          vec2 hit = vec2(vFl.x + r.x * run, r.y * run);
          sheen += uSpill * 1.3 * exp(-pow((hit.y - 14.2) / 4.2, 2.0));
          sheen += uScreen * 1.5 * smoothstep(17.0, 6.0, abs(hit.y - 42.0)) * smoothstep(30.0, 14.0, abs(hit.x));
          outgoingLight += sheen * fr * gloss * (0.4 + 0.6 * sun) * touch;
          if (uReflK > 0.0) {
            vec2 suv = gl_FragCoord.xy / uRes;
            suv.y = 1.0 - suv.y;
            vec3 rf = ${S ? "textureLod(tRefl, suv + tilt * 0.03, 0.0).rgb" : "textureLod(tRefl, suv, 1.5).rgb * 0.55 + textureLod(tRefl, suv, 3.0).rgb * 0.45"};
            outgoingLight = mix(outgoingLight, ${S ? "outgoingLight * 0.4 + min(rf, vec3(1.2)) * 1.3, uReflK * (0.85 + fr * 0.6)" : "outgoingLight * 0.55 + min(rf, vec3(1.2)) * 0.8, uReflK * (0.5 + fr * 0.6)"} * gloss * smoothstep(${S ? "0.1, 0.34" : "0.02, 0.3"}, max(rf.r, max(rf.g, rf.b))));
          }
        }
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `nba-arcade-floor${S ? "-6" : ""}`;
}

export function layFloor(
  scene: THREE.Object3D,
  kit: ArcadeKit,
  k: Colors,
  st: Style,
  light: FloorLight & Room,
  shine: Shine,
  keep: Keep,
  aniso: number,
) {
  const tex = (cv: HTMLCanvasElement) => {
    const t = keep(glassOnly(new THREE.CanvasTexture(cv)));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  };
  const geo = keep(new THREE.PlaneGeometry(FX1 - FX0, CT.half - FY0));
  const mat = keep(new THREE.MeshLambertMaterial({ map: tex(paintHalf(kit, k, st)), fog: false }));
  floorPaint(mat, light, shine);
  for (const far of [false, true]) {
    const o = new THREE.Mesh(geo, mat);
    o.rotation.set(-Math.PI / 2, 0, far ? Math.PI : 0);
    o.position.set(0, 0, far ? CT.len - (FY0 + CT.half) / 2 : (FY0 + CT.half) / 2);
    o.receiveShadow = true;
    scene.add(o);
  }
  // The badge at center court, bigger than the circle it sits in.
  const [cv, c] = canvas(1024, 1024);
  c.translate(512, 512);
  badge(c, 500, kit, k);
  const bm = keep(
    new THREE.MeshLambertMaterial({
      map: tex(cv),
      transparent: true,
      depthWrite: false,
      fog: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  floorPaint(bm, light, shine);
  const b = new THREE.Mesh(keep(new THREE.PlaneGeometry(18, 18)), bm);
  b.rotation.x = -Math.PI / 2;
  b.position.set(0, 0.012, CT.half);
  b.receiveShadow = true;
  b.renderOrder = -1;
  scene.add(b);
  return b;
}

// ── the hoop ────────────────────────────────────────────────────────────────

export interface ArcadeHoop {
  group: THREE.Group;
  rim: THREE.Group;
}

export class ArcadeHoops {
  readonly list: ArcadeHoop[] = [];
  private nets: { t: THREE.IUniform; w: THREE.IUniform }[] = [];
  private edges: THREE.MeshBasicMaterial[] = [];
  private edgeC: THREE.Color;
  private hit = new THREE.Color(1, 1, 1);

  constructor(
    kit: ArcadeKit,
    private readonly k: Colors,
    private readonly bright: () => number,
    clock: THREE.CanvasTexture | null,
    keep: Keep,
  ) {
    this.edgeC = mixed(k.glow, new THREE.Color("#ffffff"), 0.72);
    const hard = new Mass();
    const pad = k.main;
    const dark = new THREE.Color("#26235c");
    const white = new THREE.Color("#cfd4ea");
    const box = (
      w: number,
      h: number,
      d: number,
      r: number,
      c: THREE.Color,
      x: number,
      y: number,
      z: number,
      rx = 0,
    ) => hard.add(new RoundedBoxGeometry(w, h, d, 3, r), c, at(x, y, z, rx));
    // The foot, the padded stand with its stripes, the post, the arm.
    // 0 stitched vinyl, 1 brushed metal, 2 rubber.
    hard.kind = 2;
    box(5.2, 0.7, 6, 0.3, dark, 0, 0.4, -7);
    hard.kind = 0;
    box(4.2, 4.6, 4.6, 0.75, pad, 0, 2.7, -6.9);
    box(4.34, 0.34, 4.74, 0.16, k.trim, 0, 4.1, -6.9);
    box(4.34, 0.34, 4.74, 0.16, k.trim, 0, 1.25, -6.9);
    hard.kind = 1;
    box(1.7, 5, 1.7, 0.5, white, 0, 7, -6.9);
    box(0.7, 0.7, 5, 0.3, white, 0, 8.8, -3.7, -0.66);
    box(1.5, 1.2, 0.5, 0.22, white, 0, 11.1, CT.boardY - 0.5);
    hard.kind = 0;
    box(1.84, 0.4, 1.84, 0.18, pad, 0, 7.6, -6.9);
    box(1.84, 0.4, 1.84, 0.18, pad, 0, 6.6, -6.9);
    box(1.15, 1.15, 7.6, 0.4, pad, 0, 10.4, -3.2, -0.3);
    // Behind the glass, and the padding under it.
    box(6.7, 0.62, 0.62, 0.28, pad, 0, 8.9, CT.boardY);
    for (const s of [-1, 1]) box(0.62, 1.1, 0.62, 0.28, pad, s * 3.05, 9.25, CT.boardY);
    // The clock's case.
    hard.kind = 2;
    box(3.1, 1.9, 0.9, 0.4, dark, 0, 13.85, CT.boardY - 0.25);
    const hardG = keep(hard.build());
    const hardM = keep(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.4,
        metalness: 0,
        envMapIntensity: 1,
      }),
    );
    hardM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute float aKind; varying float vKind; varying vec3 vOb; varying vec3 vOn;",
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvKind = aKind; vOb = position; vOn = normal;",
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying float vKind; varying vec3 vOb; varying vec3 vOn;
          /** Padding in stitched channels; a tooth on rubber; fine lines up brushed metal. */
          float relief() {
            float along = abs(vOn.x) > 0.6 ? vOb.z + 6.9 : vOb.x;
            if (vKind < 0.5) return pow(abs(sin(along * 2.3 + 1.5708)), 0.3) * 0.055;
            if (vKind < 1.5) return sin(along * 42.0) * 0.0016;
            return sin(vOb.x * 9.0) * sin(vOb.z * 9.0) * 0.012;
          }`,
        )
        .replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nfloat rel = relief();\nif (vKind < 0.5) diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(0.018, 0.045, rel);",
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor = vKind < 0.5 ? 0.36 : vKind < 1.5 ? 0.3 + 0.1 * sin(vOb.y * 3.0) : 0.85;",
        )
        .replace(
          "#include <metalnessmap_fragment>",
          "float metalnessFactor = vKind > 0.5 && vKind < 1.5 ? 0.85 : 0.0;",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `{
            vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
            vec3 r1 = cross(py, normal), r2 = cross(normal, px);
            float det = dot(px, r1) * faceDirection;
            vec3 g = sign(det) * (dFdx(rel) * r1 + dFdy(rel) * r2);
            normal = normalize(abs(det) * normal - g);
          }`,
        );
    };

    const [cv, c] = canvas(512, 320);
    // What is painted on the glass: the heavy square.
    c.strokeStyle = "#ffffff";
    c.lineJoin = "round";
    c.lineWidth = 20;
    c.strokeRect(166, 158, 180, 126);
    c.strokeStyle = css(k.main);
    c.lineWidth = 7;
    c.strokeRect(166, 158, 180, 126);
    const glassT = keep(glassOnly(new THREE.CanvasTexture(cv)));
    glassT.colorSpace = THREE.SRGBColorSpace;
    glassT.anisotropy = 4;
    // Thick glass: bright where it is cut, more mirror the flatter you look at it, and a highlight that slides as you move.
    const glassM = keep(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { map: { value: glassT }, glow: { value: k.glow } },
        vertexShader: `varying vec2 vUv; varying vec3 vV; varying vec3 vN;
        void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vV = cameraPosition - w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 glow; varying vec2 vUv; varying vec3 vV; varying vec3 vN;
        void main() {
          vec3 v = normalize(vV);
          float f = pow(1.0 - abs(dot(v, normalize(vN))), 2.5);
          vec2 e = min(vUv, 1.0 - vUv) * vec2(6.1, 3.6);
          float cut = exp(-min(e.x, e.y) * 5.0);
          float s = vUv.x + vUv.y * 0.42 - 0.62 - v.x * 1.5 + v.y * 0.35;
          float slide = smoothstep(0.13, 0.1, abs(s)) * 0.3 + smoothstep(0.03, 0.015, abs(s - 0.21)) * 0.24;
          slide *= 0.45 + 0.55 * vUv.y;
          vec4 p = texture2D(map, vUv);
          vec3 c = vec3(0.5, 0.78, 1.0) * (0.10 + f * 0.6) + mix(glow, vec3(0.75, 0.95, 1.0), 0.6) * cut * 0.9 + vec3(0.92, 0.96, 1.0) * slide;
          float a = clamp(0.13 + f * 0.4 + cut * 0.5 + slide * 0.8, 0.0, 0.9);
          gl_FragColor = vec4(mix(c / max(a, 0.05), p.rgb * 1.05, p.a), max(a, p.a));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      }),
    );
    const glassG = keep(new THREE.PlaneGeometry(6.1, 3.6));

    const edge = new Mass();
    const one = new THREE.Color(1, 1, 1);
    for (const [w, h, x, y] of [
      [6.6, 0.3, 0, 12.62],
      [6.6, 0.3, 0, 9.22],
      [0.3, 3.6, -3.16, 10.9],
      [0.3, 3.6, 3.16, 10.9],
    ] as const)
      edge.add(new RoundedBoxGeometry(w, h, 0.36, 2, 0.14), one, at(x, y, CT.boardY));
    const edgeG = keep(edge.build());

    const [pc, p] = canvas(256, 256);
    p.translate(128, 128);
    p.fillStyle = css(k.main);
    p.fillRect(-128, -128, 256, 256);
    badge(p, 122, kit, k);
    const padT = keep(glassOnly(new THREE.CanvasTexture(pc)));
    padT.colorSpace = THREE.SRGBColorSpace;
    const padM = keep(new THREE.MeshLambertMaterial({ map: padT }));
    const padG = keep(new THREE.CircleGeometry(1.18, 28));

    const ringG = keep(new THREE.TorusGeometry(CT.rimR + 0.05, 0.1, 10, 36).rotateX(Math.PI / 2));
    const neckG = keep(new RoundedBoxGeometry(0.62, 0.3, 0.75, 2, 0.12));
    const ringM = keep(
      new THREE.MeshStandardMaterial({
        color: 0xff6a1c,
        emissive: 0xff3c00,
        emissiveIntensity: 0.32,
        roughness: 0.27,
        metalness: 0.55,
        envMapIntensity: 2,
      }),
    );
    const netG = keep(new THREE.CylinderGeometry(1, 1, 1, 24, 10, true));
    const netT = keep(new THREE.CanvasTexture(this.cords()));
    netT.colorSpace = THREE.SRGBColorSpace;
    netT.wrapS = THREE.RepeatWrapping;
    netT.anisotropy = 4;
    const clockG = keep(new THREE.PlaneGeometry(2.5, 1.35));
    const clockM = clock ? keep(new THREE.MeshBasicMaterial({ map: clock })) : null;
    if (clockM) this.clocks.push(clockM);

    for (const far of [false, true]) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(hardG, hardM);
      body.castShadow = true;
      body.receiveShadow = true;
      const em = keep(new THREE.MeshBasicMaterial({ color: 0xffffff }));
      this.edges.push(em);
      const glass = new THREE.Mesh(glassG, glassM);
      glass.position.set(0, 10.92, CT.boardY);
      glass.renderOrder = 1;
      const logo = new THREE.Mesh(padG, padM);
      logo.position.set(0, 2.68, -4.58);
      const rim = new THREE.Group();
      rim.position.set(0, CT.rimH, CT.rimY);
      const ring = new THREE.Mesh(ringG, ringM);
      ring.castShadow = true;
      const t = { value: 9 };
      const w = { value: 0 };
      this.nets.push({ t, w });
      const net = new THREE.Mesh(netG, keep(this.netMat(netT, t, w)));
      net.frustumCulled = false;
      net.renderOrder = 2;
      rim.add(ring, net);
      const neck = new THREE.Mesh(neckG, ringM);
      neck.position.set(0, CT.rimH - 0.08, CT.boardY + 0.32);
      g.add(body, new THREE.Mesh(edgeG, em), glass, logo, rim, neck);
      if (clockM) {
        const f = new THREE.Mesh(clockG, clockM);
        f.position.set(0, 13.85, CT.boardY + 0.22);
        g.add(f);
      }
      if (far) {
        g.rotation.y = Math.PI;
        g.position.z = CT.len;
      }
      // (Round 6: every shoe and shin lies clear in the lacquer; the basket, ten feet up, lay there in orange stains in front of them.)
      for (const o of six() ? [] : [body, ring, neck]) o.layers.enable(1);
      this.list.push({ group: g, rim });
    }
  }
  private clocks: THREE.MeshBasicMaterial[] = [];

  /** Twelve fat cords crossing into diamonds. */
  private cords(): HTMLCanvasElement {
    const [cv, c] = canvas(512, 256);
    c.lineCap = "round";
    const draw = (ink: string, w: number) => {
      c.strokeStyle = ink;
      c.lineWidth = w;
      c.beginPath();
      const S = 512 / 8;
      for (let i = -3; i < 11; i++) {
        c.moveTo(i * S, -4);
        c.lineTo(i * S + S * 2, 252);
        c.moveTo(i * S, -4);
        c.lineTo(i * S - S * 2, 252);
      }
      c.moveTo(0, 6);
      c.lineTo(512, 6);
      c.stroke();
    };
    draw("#ffffff", 15);
    return cv;
  }

  private netMat(map: THREE.Texture, t: THREE.IUniform, w: THREE.IUniform) {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { map: { value: map }, t, w, night: { value: NIGHT } },
      vertexShader: `uniform float t; uniform float w; varying vec2 vUv;
      void main() {
        vUv = uv;
        // 0 at the iron, 1 at the bottom.
        float d = 0.5 - position.y;
        float r = mix(${(CT.rimR + 0.02).toFixed(2)}, 0.44, pow(d, 0.7));
        // The ball goes down through it, then the bottom snaps up and settles.
        float ball = t * 5.5;
        r += 0.24 * exp(-pow((d - ball) * 3.4, 2.0)) * step(t, 0.5);
        float snap = exp(-t * 4.2) * sin(max(0.0, t - 0.1) * 20.0) * step(0.1, t);
        float len = 1.72 * (1.0 - snap * 0.42);
        r += snap * 0.2 * d;
        vec3 p = vec3(position.x * r, 0.0, position.z * r);
        p.y = -0.06 - d * len;
        p.x += (sin(w * 1.7) * 0.03 + snap * 0.16) * d * d;
        p.z += cos(w * 1.3) * 0.03 * d * d;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 night; varying vec2 vUv;
      void main() {
        if (texture2D(map, vUv).a < 0.42) discard;
        gl_FragColor = vec4(gl_FrontFacing ? vec3(0.98) : mix(night, vec3(0.75, 0.78, 1.0), 0.55), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
  }

  /** `t` = seconds since a make at the basket being attacked. */
  tick(clock: number, end: number, t: number) {
    const b = this.bright();
    this.nets.forEach((n, i) => {
      n.t.value = i === end ? t : 9;
      n.w.value = clock + i;
    });
    const f = Math.max(0, 1 - t / 0.9);
    this.edges.forEach((m, i) => {
      m.color.copy(this.edgeC);
      if (i === end) m.color.lerp(this.hit.copy(this.k.glow), f * 0.8);
      m.color.multiplyScalar(b > 1 ? 1.25 + (i === end ? f * 2.6 : 0) : 1);
    });
    for (const m of this.clocks) m.color.setScalar(b > 1 ? 1.6 : 1);
  }
}
