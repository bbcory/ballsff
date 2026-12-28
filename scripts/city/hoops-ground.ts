/**
 * City · the basketball part of town — its ground: the first corner's (corner-ground.ts), with what is painted on it given by the place. One painting of what it is made of (128 by 256 feet, the street down
 * its middle), one of its light (the day's shadows in the fourth channel, the night's pools of lamp light in the other
 * three), and the fine grain worked out on the graphics chip so it stays sharp under the player's feet. One draw.
 */
import * as THREE from "three";
import { wetted, WET } from "./rain";
import { roll, type Keep, type Lamp } from "@/components/park/courts/kit";
import { Atlas, type V3 } from "./corner-kit";
import { ASPHALT } from "./corner-road";
import { litter } from "./street-bits";

/** What the painting covers. */
export const AREA = { x0: -72, z0: -246, w: 160, d: 284 } as const;
type C2 = CanvasRenderingContext2D;

export interface Slab {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
/** What throws a shadow on the ground: a box (from `y0` up to `h`), a pole, a round crown on top of something, a fence. */
export type Caster =
  | { box: Slab; h: number; y0?: number; a?: number }
  | { pole: [number, number]; h: number; r: number }
  | { crown: [number, number]; h: number; r: number }
  | { line: [number, number, number, number]; h: number; a: number };

const feet = (c: C2, n = 1024) => c.setTransform(n / AREA.w, 0, 0, n / AREA.d, -AREA.x0 * (n / AREA.w), -AREA.z0 * (n / AREA.d));
/** Light and shadow are soft: half as fine as the paint is enough, and a quarter of the memory. */
const SOFT = 512;

function hull(pts: [number, number][]): [number, number][] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: [number, number][]) => {
    const out: [number, number][] = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half([...p].reverse())];
}

type Kind = (v: number, s: Slab) => void;
/** A place's own painting of its road, courts and sand. `c`: its color; `kind`: what stuff it is (255 road, 170 pavement, 85 smooth paint or sand, 0 wood). */
export interface Paints {
  /** On the road, under the pavements. */
  road(c: C2, r: () => number, kind: Kind): void;
  /** On top of everything: courts, sand, chalk. */
  top(c: C2, r: () => number, kind: Kind): void;
}
export interface GroundPlan {
  walks: Slab[];
  /** Where palms stand in the pavement. */
  pits: [number, number][];
  casters: Caster[];
  lamps: Lamp[];
  /** Light out of windows and doors, lying on the pavement: where, how far across and along, color. */
  spills: { at: [number, number]; rx: number; rz: number; c: THREE.Color }[];
  sun: THREE.Vector3;
  paint: Paints;
  /** How far away the flat ground ends (z). */
  end: number;
}

/** As `Atlas.solid`, a band at a time: color, and the second sheet in the fourth channel. */
export async function sheetOf(a: Atlas, keep: Keep, aniso: number, rest: () => Promise<void> | void): Promise<THREE.DataTexture> {
  const [w, h, band] = [a.w, a.h, 128];
  const out = new Uint8Array(w * h * 4);
  const [c, g] = [a.cv.getContext("2d")!, a.gv.getContext("2d")!];
  for (let y = 0; y < h; y += band) {
    await rest();
    const [p, q] = [c.getImageData(0, y, w, band).data, g.getImageData(0, y, w, band).data];
    for (let i = 0; i < q.length; i += 4) p[i + 3] = q[i]!;
    out.set(p, y * w * 4);
  }
  const t = keep(new THREE.DataTexture(out, w, h, THREE.RGBAFormat, THREE.UnsignedByteType));
  Object.assign(t, { flipY: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso, needsUpdate: true });
  return t;
}
async function painting(p: GroundPlan, rest: () => Promise<void> | void): Promise<Atlas> {
  await rest();
  const a = new Atlas(1024, 1024);
  a.slot(1024, 1024, (c, g) => {
    const r = roll(7);
    c.save();
    g.save();
    feet(c);
    feet(g);
    const kind: Kind = (v, s) => {
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
    };
    const all: Slab = { x0: AREA.x0, x1: AREA.x0 + AREA.w, z0: AREA.z0, z1: AREA.z0 + AREA.d };
    c.fillStyle = ASPHALT;
    c.fillRect(all.x0, all.z0, AREA.w, AREA.d);
    kind(255, all);
    // Old tar: patches, cracks poured shut, bands where wheels ran.
    for (let i = 0; i < 16; i++) {
      c.fillStyle = `rgba(${r() < 0.5 ? "20,20,24" : "90,88,86"},${0.16 + r() * 0.14})`;
      c.fillRect(-12 + r() * 17, -230 + r() * 250, 3 + r() * 6, 4 + r() * 14);
    }
    c.strokeStyle = "rgba(18,18,20,0.7)";
    c.lineWidth = 0.2;
    for (let k = 0; k < 8; k++) {
      let [x, z] = [-10 + r() * 20, -200 + r() * 220];
      c.beginPath();
      c.moveTo(x, z);
      for (let i = 0; i < 7; i++) c.lineTo((x += r() * 3 - 1.5), (z += 2 + r() * 4));
      c.stroke();
    }
    p.paint.road(c, r, kind);
    for (const s of p.walks) {
      c.fillStyle = "#b9ad9c";
      c.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0);
      kind(170, s);
      c.strokeStyle = "#d6cfc2";
      c.lineWidth = 0.9;
      c.strokeRect(s.x0 + 0.45, s.z0 + 0.45, s.x1 - s.x0 - 0.9, s.z1 - s.z0 - 0.9);
      for (let i = 0; i < 40; i++) {
        c.fillStyle = `rgba(40,36,34,${0.12 + r() * 0.16})`;
        c.fillRect(s.x0 + 1 + r() * (s.x1 - s.x0 - 2), s.z0 + 1 + r() * (s.z1 - s.z0 - 2), 0.3 + r() * 0.3, 0.4 + r() * 0.5);
      }
    }
    litter(c, roll(19), p.walks);
    for (const [x, z] of p.pits) {
      c.fillStyle = "#5a4636";
      c.fillRect(x - 1.6, z - 1.6, 3.2, 3.2);
      c.strokeStyle = "#8a8378";
      c.lineWidth = 0.3;
      c.strokeRect(x - 1.6, z - 1.6, 3.2, 3.2);
    }
    p.paint.top(c, r, kind);
    c.restore();
    g.restore();
  });
  await rest();
  return a;
}

/** A court painted into the ground: outside, lane, lines. */
export function courtOn(c: C2, k: Slab, field: string, lane: string, r: () => number, line = "#f4f0e4") {
  c.fillStyle = field;
  c.fillRect(k.x0, k.z0, k.x1 - k.x0, k.z1 - k.z0);
  const mx = (k.x0 + k.x1) / 2;
  c.fillStyle = lane;
  c.fillRect(mx - 6, k.z0 + 2, 12, 17);
  c.fillRect(mx - 6, k.z1 - 19, 12, 17);
  c.strokeStyle = line;
  c.lineWidth = 0.36;
  c.strokeRect(k.x0 + 2, k.z0 + 2, k.x1 - k.x0 - 4, k.z1 - k.z0 - 4);
  for (const z of [k.z0 + 2, k.z1 - 19]) c.strokeRect(mx - 6, z, 12, 17);
  c.beginPath();
  c.moveTo(k.x0 + 2, (k.z0 + k.z1) / 2);
  c.lineTo(k.x1 - 2, (k.z0 + k.z1) / 2);
  c.stroke();
  const arc = (z: number, rad: number, a0: number, a1: number) => (c.beginPath(), c.ellipse(mx, z, rad, rad, 0, a0, a1), c.stroke());
  arc((k.z0 + k.z1) / 2, 6, 0, 7);
  arc(k.z0 + 6, 21, 0, Math.PI);
  arc(k.z1 - 6, 21, Math.PI, Math.PI * 2);
  c.fillStyle = "rgba(255,255,255,0.07)";
  for (let i = 0; i < 40; i++) {
    c.beginPath();
    c.ellipse(mx + (r() - 0.5) * 34, k.z0 + 6 + r() * (k.z1 - k.z0 - 12), 2 + r() * 5, 2 + r() * 5, 0, 0, 7);
    c.fill();
  }
}

/** The ground's light: lamp pools in color, and how deep in shadow each spot is by day in the fourth channel. */
function lighting(p: GroundPlan): Atlas {
  const a = new Atlas(SOFT, SOFT);
  a.slot(SOFT, SOFT, (c, g) => {
    c.save();
    g.save();
    feet(c, SOFT);
    feet(g, SOFT);
    c.fillStyle = "#000";
    c.fillRect(AREA.x0, AREA.z0, AREA.w, AREA.d);
    c.globalCompositeOperation = "lighter";
    const pool = (x: number, z: number, rx: number, rz: number, col: THREE.Color, k: number) => {
      c.save();
      c.translate(x, z);
      c.scale(rx, rz);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      const f = (v: number) => Math.round(Math.min(1, Math.pow(Math.max(0, v), 1 / 2.2)) * 255);
      const rgb = (m: number) => `rgb(${f(col.r * k * m)},${f(col.g * k * m)},${f(col.b * k * m)})`;
      gr.addColorStop(0, rgb(1));
      gr.addColorStop(0.35, rgb(0.55));
      gr.addColorStop(0.7, rgb(0.16));
      gr.addColorStop(1, "rgb(0,0,0)");
      c.fillStyle = gr;
      c.beginPath();
      c.arc(0, 0, 1, 0, 7);
      c.fill();
      c.restore();
    };
    // (Stored a third as bright as it is: the drawing gives it back, so a lamp can be brighter than white.)
    for (const l of p.lamps) {
      const h = Math.max(1, l.at[1]);
      const reach = Math.max(l.r, h) * 1.05;
      pool(l.at[0], l.at[2], reach, reach, l.c, 0.34 / (1 + (h * h) / (l.r * l.r)));
    }
    for (const s of p.spills) pool(s.at[0], s.at[1], s.rx, s.rz, s.c, 0.34);
    // Shadows: every caster laid along the ground away from the sun.
    const [dx, dz] = [-p.sun.x / p.sun.y, -p.sun.z / p.sun.y];
    g.fillStyle = "#000";
    g.fillRect(AREA.x0, AREA.z0, AREA.w, AREA.d);
    g.filter = "blur(1.25px)";
    const fill = (pts: [number, number][], alpha: number) => {
      const h2 = hull(pts);
      if (h2.length < 3) return;
      g.fillStyle = `rgba(255,255,255,${alpha})`;
      g.beginPath();
      h2.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)));
      g.fill();
    };
    for (const k of p.casters) {
      if ("box" in k) {
        const b = k.box;
        const pts: [number, number][] = [];
        for (const h of [k.y0 ?? 0, k.h]) for (const [x, z] of [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]] as const) pts.push([x + dx * h, z + dz * h]);
        fill(pts, k.a ?? 0.9);
      } else if ("pole" in k) {
        const [x, z] = k.pole;
        fill([[x - k.r, z], [x + k.r, z], [x + dx * k.h + k.r, z + dz * k.h], [x + dx * k.h - k.r, z + dz * k.h], [x, z - k.r], [x, z + k.r]], 0.8);
      } else if ("crown" in k) {
        const [x, z] = [k.crown[0] + dx * k.h, k.crown[1] + dz * k.h];
        // A palm's head: a star of leaves, not a ball.
        g.fillStyle = "rgba(255,255,255,0.72)";
        for (let i = 0; i < 9; i++) {
          const an = (i / 9) * Math.PI * 2 + 0.3;
          g.beginPath();
          g.ellipse(x + Math.cos(an) * k.r * 0.55, z + Math.sin(an) * k.r * 1.1, k.r * 0.6, k.r * 0.16 * 3, an + Math.PI / 2 + Math.atan2(dz, dx), 0, 7);
          g.fill();
        }
      } else {
        const [x0, z0, x1, z1] = k.line;
        fill([[x0, z0], [x1, z1], [x1 + dx * k.h, z1 + dz * k.h], [x0 + dx * k.h, z0 + dz * k.h]], k.a);
      }
    }
    g.filter = "none";
    c.restore();
    g.restore();
  });
  return a;
}

export interface GroundLight {
  n: { value: number };
  sunC: THREE.Color;
  dayAmb: THREE.Color;
  nightAmb: THREE.Color;
  moon: THREE.Vector3;
  moonC: THREE.Color;
  hazeDay: THREE.Color;
  hazeNight: THREE.Color;
  thick: number;
  clear: number;
}

/** The ground itself: the road as one sheet, every pavement half a foot up with its kerb. */
export async function ground(p: GroundPlan, l: GroundLight, keep: Keep, aniso: number, rest: () => Promise<void> | void): Promise<THREE.Mesh> {
  const pos: number[] = [];
  const side: number[] = [];
  const quad = (a: V3, b: V3, c: V3, d: V3, k: number) => {
    for (const v of [a, b, c, a, c, d]) {
      pos.push(...v);
      side.push(k);
    }
  };
  const flat = (s: Slab, y: number) => quad([s.x0, y, s.z1], [s.x1, y, s.z1], [s.x1, y, s.z0], [s.x0, y, s.z0], 1);
  flat({ x0: -700, x1: 700, z0: p.end, z1: 80 }, 0);
  for (const s of p.walks) {
    flat(s, 0.5);
    quad([s.x0, 0, s.z1], [s.x1, 0, s.z1], [s.x1, 0.5, s.z1], [s.x0, 0.5, s.z1], 0.82);
    quad([s.x0, 0, s.z0], [s.x1, 0, s.z0], [s.x1, 0.5, s.z0], [s.x0, 0.5, s.z0], 0.6);
    quad([s.x1, 0, s.z0], [s.x1, 0, s.z1], [s.x1, 0.5, s.z1], [s.x1, 0.5, s.z0], 0.9);
    quad([s.x0, 0, s.z0], [s.x0, 0, s.z1], [s.x0, 0.5, s.z1], [s.x0, 0.5, s.z0], 0.6);
  }
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSide", new THREE.Float32BufferAttribute(side, 1));
  // (The two heaviest pieces of a street, so each is done in steps.)
  const paint = await sheetOf(await painting(p, rest), keep, aniso, rest);
  const light = await sheetOf(lighting(p), keep, 1, rest);
  // (Light and the stuff it lies on are numbers, not colors.)
  light.colorSpace = THREE.NoColorSpace;
  light.wrapS = light.wrapT = paint.wrapS = paint.wrapT = THREE.ClampToEdgeWrapping;
  const m = keep(
    new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        n: l.n,
        ...WET,
        paint: { value: paint },
        light: { value: light },
        sun: { value: p.sun },
        sunC: { value: l.sunC },
        dayAmb: { value: l.dayAmb },
        nightAmb: { value: l.nightAmb },
        moon: { value: l.moon },
        moonC: { value: l.moonC },
        hazeDay: { value: l.hazeDay },
        hazeNight: { value: l.hazeNight },
        thick: { value: l.thick },
        clear: { value: l.clear },
        area: { value: new THREE.Vector4(AREA.x0, AREA.z0, AREA.w, AREA.d) },
      },
      vertexShader: `attribute float aSide; varying vec3 vW; varying float vSide;
      void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; vSide = aSide; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: wetted(`uniform sampler2D paint; uniform sampler2D light; uniform float n; uniform vec3 sun; uniform vec3 sunC; uniform vec3 dayAmb; uniform vec3 nightAmb; uniform vec3 moon; uniform vec3 moonC;
      uniform vec3 hazeDay; uniform vec3 hazeNight; uniform float thick; uniform float clear; uniform vec4 area;
      varying vec3 vW; varying float vSide;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        vec2 uv = (vW.xz - area.xy) / area.zw;
        vec4 pt = texture2D(paint, uv);
        vec4 lt = texture2D(light, uv);
        float d = distance(cameraPosition, vW);
        float fine = 1.0 - smoothstep(22.0, 120.0, d);
        float road = smoothstep(0.8, 0.98, pt.a);
        float wood = 1.0 - smoothstep(0.02, 0.2, pt.a);
        float stone = smoothstep(0.5, 0.64, pt.a) * (1.0 - road);
        vec3 c = pt.rgb;
        // The grain of it: stones in the tar, sand in the concrete.
        float g1 = vn(vW.xz * 7.0), g2 = vn(vW.xz * 29.0);
        c *= 1.0 + ((g1 - 0.5) * 0.2 + (g2 - 0.5) * 0.34) * fine * (road + stone * 0.45);
        c += step(0.88, g2) * 0.07 * road * fine;
        // Cracks in the road, and where it has sunk a little.
        float cr = abs(vn(vW.xz * 0.36 + 3.7) + (vn(vW.xz * 2.3) - 0.5) * 0.16 + (vn(vW.xz * 9.0) - 0.5) * 0.05 - 0.5);
        float crack = (1.0 - smoothstep(0.0, 0.004 + fwidth(cr) * 1.1, cr)) * smoothstep(0.42, 0.7, vn(vW.xz * 0.06 + 9.0));
        c *= 1.0 - crack * 0.42 * road * fine;
        c *= 1.0 - (vn(vW.xz * 0.09) - 0.5) * 0.16 * road;
        // Paving: three-foot slabs, each a hair lighter or darker, a dark joint between.
        vec2 q = vW.xz / 3.0;
        vec2 f = abs(fract(q) - 0.5);
        float jw = fwidth(q.x) + fwidth(q.y);
        float joint = smoothstep(0.485 - jw, 0.5 - jw * 0.25, max(f.x, f.y)) * (1.0 - smoothstep(0.02, 0.3, jw));
        c *= mix(1.0, (0.92 + h2(floor(q)) * 0.16) * (1.0 - joint * 0.42), stone);
        // Boards: six inches wide, laid across.
        float b = vW.z / 0.5;
        float gap = smoothstep(0.42, 0.5, abs(fract(b) - 0.5)) * (1.0 - smoothstep(0.05, 0.5, fwidth(b)));
        c *= mix(1.0, (0.86 + h2(vec2(floor(b), 3.0)) * 0.28) * (1.0 - gap * 0.55) * (0.94 + 0.12 * vn(vec2(vW.x * 0.6, floor(b) * 7.0))), wood);
        // By day: the sun, less the shadows on it, and the glare of a low sun on the road. By night: the pools of the lamps.
        float sh = lt.a;
        vec3 V = normalize(cameraPosition - vW);
        float glare = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), sun), 0.0), 9.0);
        vec3 day = c * (dayAmb + sunC * sun.y * (1.0 - sh * 0.93)) + sunC * glare * (0.16 * road + 0.07 * (1.0 - road)) * (1.0 - sh) * (0.55 + g2 * 0.9);
        float damp = road * smoothstep(0.5, 0.7, vn(vW.xz * 0.11 + 4.0));
        day = day * (1.0 - damp * 0.16) + sunC * glare * damp * 0.22 * (1.0 - sh);
        vec3 pools = lt.rgb * lt.rgb * 1.9;
        float sheenN = pow(max(dot(reflect(-V, vec3(0.0, 1.0, 0.0)), moon), 0.0), 20.0);
        // The road was hosed at dusk: where it is still wet the lamps and the shop windows lie in it, drawn out toward you.
        vec2 away = normalize(vW.xz - cameraPosition.xz) / area.zw;
        vec3 l1 = texture2D(light, uv + away * 5.0).rgb, l2 = texture2D(light, uv + away * 11.0).rgb, l3 = texture2D(light, uv + away * 19.0).rgb;
        vec3 smear = l1 * l1 * 0.9 + l2 * l2 * 0.7 + l3 * l3 * 0.5;
        float wet = road * (0.25 + 0.75 * smoothstep(0.42, 0.66, vn(vW.xz * 0.11 + 4.0))) * (0.7 + 0.5 * g1);
        float graze = pow(1.0 - V.y, 3.0);
        vec3 night = c * (nightAmb + pools + moonC * moon.y) * (1.0 - wet * 0.3) + pools * 0.035 * (0.4 + g2) + moonC * sheenN * 0.2 * road + smear * wet * (0.05 + 0.5 * graze);
        // (What is painted on the road keeps some of its color after dark, more under a lamp.)
        night *= 1.0 + road * smoothstep(0.09, 0.15, max(pt.r, max(pt.g, pt.b))) * (0.45 + 0.35 * clamp(pools.r, 0.0, 1.0));
        vec3 col = mix(day, night, n) * vSide;
        float far = max(length(vW.xz) - clear, 0.0);
        col = mix(col, mix(hazeDay, hazeNight, n), 1.0 - exp(-far * thick));
        gl_FragColor = vec4(col, 1.0);
      }`),
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2;
  return mesh;
}

