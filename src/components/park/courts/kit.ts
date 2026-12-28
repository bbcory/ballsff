/**
 * Park · courts — what every place is built from: paint that has its light worked in once (so a whole block of city is
 * one draw), the people who stand around a court, light in the air, the sky, and the last color pass. Fixed paint, not
 * app theme (docs/arcade-style.md). Feet: X across (0 = middle), Y up, Z along the floor (0 to 94).
 */
import * as THREE from "three";
import { Mass, roll, TAU } from "@/components/rebuild/nba/gameday/arcade-kit";

export {
  at,
  canvas,
  css,
  Mass,
  mixed,
  roll,
  speed,
  star,
  TAU,
  word,
  colorsOf,
  letters,
  type ArcadeKit,
  type Colors,
} from "@/components/rebuild/nba/gameday/arcade-kit";

export type Keep = <T extends { dispose(): void }>(o: T) => T;
export type Paint = (p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color) => void;
export const col = (c: string | number) => new THREE.Color(c);

/** A lamp for paint: where, what color, and how far it carries (feet to half strength, roughly). */
export interface Lamp {
  at: [number, number, number];
  c: THREE.Color;
  r: number;
}
/** A sun for paint: where it comes from, its color, and the color of everything it doesn't reach. */
export interface Sun {
  from: [number, number, number];
  c: THREE.Color;
}

/**
 * Light worked into paint. `shade` is what a surface gets from nowhere in particular, `haze` what far things go toward
 * (`thick` = how fast, measured from the middle of the floor).
 */
export class Baker {
  private d = new THREE.Vector3();
  private sunDir: THREE.Vector3 | null;
  constructor(
    private readonly o: {
      shade: THREE.Color;
      /** Light from above on anything that faces up (the sky, or a hall's lamps). */
      top?: THREE.Color;
      lamps?: Lamp[];
      sun?: Sun;
      haze: THREE.Color;
      thick: number;
      /** Nothing nearer than this hazes at all. */
      clear?: number;
      /** The middle that is measured from, across and along (a court: 0, 47). */
      mid?: [number, number];
    },
  ) {
    this.sunDir = o.sun ? new THREE.Vector3(...o.sun.from).normalize() : null;
  }

  /** `k` = how much of the light it takes (a matte wall 1, something dark and far less). */
  lit(base: THREE.Color, k = 1): Paint {
    const { o, d } = this;
    return (p, n, out) => {
      let r = o.shade.r;
      let g = o.shade.g;
      let b = o.shade.b;
      if (o.top) {
        const up = Math.max(0, n.y) * 0.75 + 0.25;
        r += o.top.r * up;
        g += o.top.g * up;
        b += o.top.b * up;
      }
      if (this.sunDir && o.sun) {
        const f = Math.max(0, n.dot(this.sunDir));
        r += o.sun.c.r * f;
        g += o.sun.c.g * f;
        b += o.sun.c.b * f;
      }
      for (const l of o.lamps ?? []) {
        d.set(l.at[0] - p.x, l.at[1] - p.y, l.at[2] - p.z);
        const q = d.lengthSq();
        const f = Math.max(0, (n.dot(d) / Math.sqrt(q || 1)) * 0.8 + 0.2) / (1 + q / (l.r * l.r));
        r += l.c.r * f;
        g += l.c.g * f;
        b += l.c.b * f;
      }
      out.setRGB(base.r * r * k, base.g * g * k, base.b * b * k);
      const far = Math.hypot(p.x - (o.mid?.[0] ?? 0), p.z - (o.mid?.[1] ?? 47)) - (o.clear ?? 60);
      if (far > 0) out.lerp(o.haze, 1 - Math.exp(-far * o.thick));
    };
  }
  /** The same, for one point (for quads, which take a color each end). */
  at(
    base: THREE.Color,
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    k = 1,
  ) {
    const out = new THREE.Color();
    this.lit(base, k)(_p.set(x, y, z), _n.set(nx, ny, nz), out);
    return out;
  }
  /** Something that glows, only hazed. */
  glow(c: THREE.Color, x: number, z: number, k = 1) {
    const out = c.clone().multiplyScalar(k);
    const far =
      Math.hypot(x - (this.o.mid?.[0] ?? 0), z - (this.o.mid?.[1] ?? 47)) - (this.o.clear ?? 60);
    return far > 0 ? out.lerp(this.o.haze, (1 - Math.exp(-far * this.o.thick)) * 0.7) : out;
  }
}
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();

/**
 * A box with its corners taken off, cheap enough to use by the hundred: eight sides and two ends, written straight
 * into its arrays. (It used to be drawn as an outline and pushed out into a solid, which cost a field a tenth of a
 * second on a slow phone every time it opened. The same points and the same faces.) Points and the way they face only.
 */
export function chunk(w: number, h: number, d: number, bevel = 0.12): THREE.BufferGeometry {
  const b = Math.min(bevel, w / 2.01, h / 2.01, d / 2.01);
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  // Round the outline, the way a clock doesn't go, seen from the front (+z).
  const ring = [
    -x + b,
    -y,
    x - b,
    -y,
    x,
    -y + b,
    x,
    y - b,
    x - b,
    y,
    -x + b,
    y,
    -x,
    y - b,
    -x,
    -y + b,
  ];
  const pos = new Float32Array(252);
  const nor = new Float32Array(252);
  let o = 0;
  const put = (px: number, py: number, pz: number, nx: number, ny: number, nz: number) => {
    pos[o] = px;
    pos[o + 1] = py;
    pos[o + 2] = pz;
    nor[o] = nx;
    nor[o + 1] = ny;
    nor[o + 2] = nz;
    o += 3;
  };
  for (let i = 0; i < 8; i++) {
    const [ax, ay] = [ring[i * 2]!, ring[i * 2 + 1]!];
    const k = ((i + 1) % 8) * 2;
    const [bx, by] = [ring[k]!, ring[k + 1]!];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [(by - ay) / len, -(bx - ax) / len];
    put(ax, ay, -z, nx, ny, 0);
    put(bx, by, -z, nx, ny, 0);
    put(bx, by, z, nx, ny, 0);
    put(ax, ay, -z, nx, ny, 0);
    put(bx, by, z, nx, ny, 0);
    put(ax, ay, z, nx, ny, 0);
  }
  for (let i = 1; i < 7; i++) {
    const [ax, ay, bx, by] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[i * 2 + 2]!, ring[i * 2 + 3]!];
    put(ring[0]!, ring[1]!, z, 0, 0, 1);
    put(ax, ay, z, 0, 0, 1);
    put(bx, by, z, 0, 0, 1);
    put(ring[0]!, ring[1]!, -z, 0, 0, -1);
    put(bx, by, -z, 0, 0, -1);
    put(ax, ay, -z, 0, 0, -1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}

/** A flat picture standing in the world: corners a (bottom left), b (bottom right), then up `h`. `uv` = its part of the sheet. */
export class Sheet {
  private pos: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  put(
    a: [number, number, number],
    b: [number, number, number],
    h: number,
    uv: [number, number, number, number],
    c0: THREE.Color,
    c1: THREE.Color = c0,
    lean: [number, number, number] = [0, 0, 0],
  ) {
    const [u0, v0, u1, v1] = uv;
    const A = [a[0], a[1], a[2], u0, v0, c0] as const;
    const B = [b[0], b[1], b[2], u1, v0, c0] as const;
    const C = [b[0] + lean[0], b[1] + h + lean[1], b[2] + lean[2], u1, v1, c1] as const;
    const D = [a[0] + lean[0], a[1] + h + lean[1], a[2] + lean[2], u0, v1, c1] as const;
    for (const v of [A, B, C, A, C, D]) {
      this.pos.push(v[0], v[1], v[2]);
      this.uv.push(v[3], v[4]);
      this.col.push(v[5].r, v[5].g, v[5].b);
    }
    return this;
  }
  /** Lying down: a rectangle on the ground (x0..x1, z0..z1) at height y. */
  flat(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    y: number,
    uv: [number, number, number, number],
    c: THREE.Color,
  ) {
    return this.put([x0, y, z1], [x1, y, z1], 0, uv, c, c, [0, 0, z0 - z1]);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

export { People, type Person, type PeopleLight } from "./people";

/** Everyday clothes, so no two neighbors match. `team` = a color some of them wear. */
export function dress(
  rnd: () => number,
  team: THREE.Color,
  share: number,
  dim = 1,
  /** Bright things for a day in the sun. */
  beach = false,
): [THREE.Color, THREE.Color] {
  const SUN = [
    "#ffffff",
    "#ffd23a",
    "#ff7a5c",
    "#3fc7c0",
    "#5aa0ff",
    "#ff9ad0",
    "#9be06a",
    "#ffb347",
    "#f2ede0",
  ];
  const SHORTS = ["#2a6fb0", "#e8e2d0", "#3a3a4a", "#ff7a5c", "#2f8f7a", "#d9b25a", "#ffffff"];
  const TOPS = [
    "#e9e6f2",
    "#2f3350",
    "#b23a48",
    "#e0a03a",
    "#3f7f6a",
    "#5a4fa8",
    "#d9d2c2",
    "#27262e",
    "#c96a3a",
    "#4a7be0",
  ];
  const LEGS = ["#2a2c45", "#3c4466", "#1f1e2a", "#5a5f7a", "#3b3b3b", "#6a5a4a"];
  const top =
    rnd() < share
      ? team.clone().multiplyScalar(0.55 + rnd() * 0.3)
      : new THREE.Color((beach ? SUN : TOPS)[Math.floor(rnd() * (beach ? SUN : TOPS).length)]!);
  return [
    top.multiplyScalar(dim),
    new THREE.Color(
      (beach ? SHORTS : LEGS)[Math.floor(rnd() * (beach ? SHORTS : LEGS).length)]!,
    ).multiplyScalar(dim),
  ];
}

// ── light in the air ────────────────────────────────────────────────────────

/** Cones of lit haze from lamps down to the floor: one draw, no texture. `k` = how thick the air is. */
export function cones(
  list: {
    from: [number, number, number];
    to: [number, number, number];
    r0: number;
    r1: number;
    c: THREE.Color;
  }[],
  keep: Keep,
  t: { value: number },
  k = 0.22,
) {
  const cone = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0);
  const g = keep(new THREE.InstancedBufferGeometry());
  g.setIndex(cone.getIndex());
  g.setAttribute("position", cone.getAttribute("position"));
  const f = (pick: (l: (typeof list)[number]) => number[], n: number) =>
    new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(pick)), n);
  g.setAttribute(
    "aFrom",
    f((l) => l.from, 3),
  );
  g.setAttribute(
    "aTo",
    f((l) => l.to, 3),
  );
  g.setAttribute(
    "aR",
    f((l) => [l.r0, l.r1], 2),
  );
  g.setAttribute(
    "aC",
    f((l) => l.c.toArray(), 3),
  );
  g.instanceCount = list.length;
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { t, k: { value: k } },
      vertexShader: `attribute vec3 aFrom; attribute vec3 aTo; attribute vec2 aR; attribute vec3 aC; varying float vY; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        vec3 ax = normalize(aTo - aFrom);
        vec3 sx = normalize(cross(ax, vec3(0.0, 0.0, 1.0)));
        vec3 sz = cross(sx, ax);
        vY = position.y; vC = aC;
        vec3 ring = sx * position.x + sz * position.z;
        vW = (modelMatrix * vec4(mix(aFrom, aTo, vY) + ring * mix(aR.x, aR.y, vY), 1.0)).xyz;
        vN = ring; vV = cameraPosition - vW;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
      fragmentShader: `uniform float k; uniform float t; varying float vY; varying vec3 vC; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main() {
        float e = abs(dot(normalize(vN), normalize(vV)));
        float h = sin(vW.x * 0.31 + t * 0.4 + sin(vW.y * 0.23 - t * 0.3) * 1.7) * sin(vW.y * 0.27 - t * 0.25 + vW.z * 0.12);
        float a = e * e * (0.75 + 0.3 * h) * smoothstep(0.0, 0.04, vY) * mix(1.0, 0.1, smoothstep(0.1, 0.95, vY)) * (1.0 - smoothstep(0.9, 1.0, vY)) * k;
        gl_FragColor = vec4(vC * a, a);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  return o;
}

/**
 * Soft dots of light, one draw: lamps' halos (kind 0, steady), steam or dust (kind 1, rising from where it starts and
 * thinning out, `rise` feet), and specks that wink (kind 2). Each: x, y, z, size in feet, kind, color.
 */
export function dots(
  list: {
    at: [number, number, number];
    size: number;
    kind: 0 | 1 | 2;
    c: THREE.Color;
    rise?: number;
  }[],
  keep: Keep,
  t: { value: number },
  add = true,
) {
  const n = list.length;
  const pos = new Float32Array(n * 3);
  const info = new Float32Array(n * 4);
  const colr = new Float32Array(n * 3);
  const rnd = roll(41);
  list.forEach((d, i) => {
    pos.set(d.at, i * 3);
    info.set([d.size, d.kind, rnd(), d.rise ?? 0], i * 4);
    d.c.toArray(colr, i * 3);
  });
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aI", new THREE.BufferAttribute(info, 4));
  g.setAttribute("aC", new THREE.BufferAttribute(colr, 3));
  const m = keep(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { t, h: { value: 600 } },
      vertexShader: `attribute vec4 aI; attribute vec3 aC; uniform float t; uniform float h; varying float vA; varying vec3 vC; varying float vS;
      void main() {
        vec3 q = position; float size = aI.x; vA = 1.0; vS = 0.0; vC = aC;
        if (aI.y > 0.5 && aI.y < 1.5) {
          float u = fract(t * 0.11 * (0.7 + aI.z * 0.6) + aI.z * 7.0);
          q.y += u * aI.w;
          q.x += sin(u * 5.0 + aI.z * 40.0) * (0.6 + u * 2.2);
          q.z += cos(u * 4.0 + aI.z * 23.0) * (0.4 + u * 1.4);
          size *= 0.5 + u * 1.6;
          vA = smoothstep(0.0, 0.12, u) * (1.0 - u) * 0.55;
        } else if (aI.y > 1.5) {
          float w = floor(t * 3.0 + aI.z * 13.0);
          vA = 0.35 + 0.65 * step(0.6, fract(sin(w * 12.9898 + aI.z * 78.233) * 43758.5453));
          vS = 1.0;
        } else vS = 0.6;
        vec4 p = modelViewMatrix * vec4(q, 1.0);
        gl_PointSize = max(size * h * projectionMatrix[1][1] / -p.z, 1.5);
        gl_Position = projectionMatrix * p;
      }`,
      fragmentShader: `varying float vA; varying vec3 vC; varying float vS;
      void main() {
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float d = max(0.0, 1.0 - length(q));
        float s = (max(0.0, 1.0 - abs(q.x) * 9.0) + max(0.0, 1.0 - abs(q.y) * 9.0)) * d * vS;
        float a = (d * d * mix(1.0, d, vS) * 1.2 + s * 0.5) * vA;
        gl_FragColor = vec4(vC * a, a);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 5;
  const size = new THREE.Vector2();
  o.onBeforeRender = (r) =>
    void ((m.uniforms["h"] as THREE.IUniform).value = r.getDrawingBufferSize(size).y * 0.5);
  return o;
}

/** The sky: three colors from the ground up, a sun or moon with its glow, and (at night) a few stars. One draw. */
export function sky(
  o: {
    low: THREE.Color;
    mid: THREE.Color;
    high: THREE.Color;
    orb: [number, number, number];
    orbC: THREE.Color;
    orbSize: number;
    stars: number;
    /** Two fat clouds, lit from below by a low sun. Left out: none. */
    clouds?: boolean;
    /** How high the lowest color reaches before the middle one has taken over (0.16 unless given). */
    band?: number;
  },
  keep: Keep,
) {
  const g = keep(new THREE.SphereGeometry(900, 24, 12));
  const m = keep(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        band: { value: o.band ?? 0.16 },
        low: { value: o.low },
        mid: { value: o.mid },
        high: { value: o.high },
        orb: { value: new THREE.Vector3(...o.orb).normalize() },
        orbC: { value: o.orbC },
        orbSize: { value: o.orbSize },
        stars: { value: o.stars },
      },
      vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform float band; uniform vec3 low; uniform vec3 mid; uniform vec3 high; uniform vec3 orb; uniform vec3 orbC; uniform float orbSize; uniform float stars; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, band, y));
        c = mix(c, high, smoothstep(0.1, 0.7, y));
        float a = dot(d, orb);
        c += orbC * (smoothstep(1.0 - orbSize, 1.0 - orbSize * 0.82, a) + pow(max(a, 0.0), 24.0) * 0.35 + pow(max(a, 0.0), 4.0) * 0.12);
        ${o.clouds ? `vec2 at = vec2(atan(d.x, -d.z), d.y);
        for (int i = 0; i < 2; i++) {
          vec2 e = at - (i == 0 ? vec2(-0.42, 0.34) : vec2(0.36, 0.27));
          float b = min(min(length(e * vec2(1.0, 1.5)) - 0.055, length((e - vec2(0.07, -0.012)) * vec2(1.0, 1.5)) - 0.04), min(length((e + vec2(0.075, 0.014)) * vec2(1.0, 1.5)) - 0.036, length((e - vec2(0.0, -0.026)) * vec2(0.62, 2.6)) - 0.07));
          c = mix(c, mix(vec3(1.0, 0.76, 0.5), vec3(1.0, 0.96, 0.9), smoothstep(-0.03, 0.03, e.y)), smoothstep(0.004, -0.004, b) * 0.92);
        }` : ""}
        if (stars > 0.0) {
          vec2 q = floor(d.xz / max(y, 0.05) * 22.0);
          float h = fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453);
          c += vec3(0.8, 0.85, 1.0) * step(0.985, h) * stars * smoothstep(0.12, 0.5, y);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const s = new THREE.Mesh(g, m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  return s;
}

/**
 * The last pass (the same inputs as the arena's): strong clean color, whites roll off, and each place its own grade.
 * `cool` goes into the shade, `warm` into the light, the corners go toward `edge`.
 */
export const finish = (o: {
  cool: string;
  warm: string;
  edge: string;
  edgeK: number;
  sat: number;
  punch: number;
}) => `varying vec2 vUv; uniform sampler2D t; uniform sampler2D a; uniform sampler2D b; uniform sampler2D c; uniform float k; uniform float e; uniform float n;
void main() {
  vec3 v = texture2D(t, vUv).rgb;
  v += (texture2D(a, vUv).rgb * 0.4 + texture2D(b, vUv).rgb * 0.42 + texture2D(c, vUv).rgb * 0.5) * k;
  v *= e;
  float p = max(v.r, max(v.g, v.b));
  float q = p < 0.7 ? p : 1.0 - 0.09 / (p - 0.7 + 0.3);
  v *= q / max(p, 1e-4);
  v = mix(v, vec3(q), 0.16 * smoothstep(1.2, 4.0, p));
  v = mix(v * 12.92, 1.055 * pow(max(v, 0.0), vec3(0.41667)) - 0.055, step(0.0031308, v));
  float l = dot(v, vec3(0.299, 0.587, 0.114));
  v = mix(vec3(l), v, ${o.sat.toFixed(2)});
  v = mix(v, v * v * (3.0 - 2.0 * v), ${o.punch.toFixed(2)});
  v += vec3(${o.cool}) * (1.0 - smoothstep(0.0, 0.5, l)) + vec3(${o.warm}) * smoothstep(0.5, 1.0, l);
  float r = length((vUv - 0.5) * vec2(1.0, 0.92));
  v *= mix(vec3(1.0), vec3(${o.edge}), smoothstep(0.34, 0.8, r) * ${o.edgeK.toFixed(2)});
  v += (fract(sin(dot(gl_FragCoord.xy + n, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(v, 0.0, 1.0), 1.0);
}`;

/** A soft round patch, for the dark where things touch the ground. */
export function softDot(keep: Keep): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const c = cv.getContext("2d")!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,0.72)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return keep(new THREE.CanvasTexture(cv));
}

/** A vertex-painted mesh out of a Mass. */
export function solid(m: Mass, keep: Keep, o: { glow?: number; side?: THREE.Side } = {}) {
  const mat = keep(
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: false,
      side: o.side ?? THREE.DoubleSide,
    }),
  );
  if (o.glow) mat.color.setScalar(o.glow);
  const mesh = new THREE.Mesh(keep(m.build()), mat);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Lets one of three.js's own materials leave out whatever lies past three lines: nearer the near end than `x`, further
 * than `y` along the place, or higher than `z` but under `w` (`cut`, shared by every material that is given it). No
 * extra draws.
 */
export function leaveOut(m: THREE.Material, cut: { value: THREE.Vector4 }) {
  const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()];
  m.onBeforeCompile = (sh, r) => {
    before.call(m, sh, r);
    sh.uniforms["uLeave"] = cut;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLeave;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLeave = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLeave; uniform vec4 uLeave;")
      .replace(
        "void main() {",
        "void main() {\nif (vLeave.z < uLeave.x || vLeave.z > uLeave.y || (vLeave.y > uLeave.z && vLeave.y < uLeave.w)) discard;",
      );
  };
  m.customProgramCacheKey = () => `${key}-leave`;
  m.needsUpdate = true;
}
