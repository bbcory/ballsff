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
      const far = Math.hypot(p.x, p.z - 47) - (o.clear ?? 60);
      if (far > 0) out.lerp(o.haze, 1 - Math.exp(-far * o.thick));
    };
  }
  /** The same, for one point (for quads, which take a color each end). */
  at(base: THREE.Color, x: number, y: number, z: number, nx: number, ny: number, nz: number, k = 1) {
    const out = new THREE.Color();
    this.lit(base, k)(_p.set(x, y, z), _n.set(nx, ny, nz), out);
    return out;
  }
  /** Something that glows, only hazed. */
  glow(c: THREE.Color, x: number, z: number, k = 1) {
    const out = c.clone().multiplyScalar(k);
    const far = Math.hypot(x, z - 47) - (this.o.clear ?? 60);
    return far > 0 ? out.lerp(this.o.haze, (1 - Math.exp(-far * this.o.thick)) * 0.7) : out;
  }
}
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();

/** A box with its corners taken off, cheap enough to use by the hundred. */
export function chunk(w: number, h: number, d: number, bevel = 0.12): THREE.BufferGeometry {
  const b = Math.min(bevel, w / 2.01, h / 2.01, d / 2.01);
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + b, -y);
  s.lineTo(x - b, -y);
  s.lineTo(x, -y + b);
  s.lineTo(x, y - b);
  s.lineTo(x - b, y);
  s.lineTo(-x + b, y);
  s.lineTo(-x, y - b);
  s.lineTo(-x, -y + b);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -d / 2);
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
  flat(x0: number, z0: number, x1: number, z1: number, y: number, uv: [number, number, number, number], c: THREE.Color) {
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

// ── people ──────────────────────────────────────────────────────────────────

export interface Person {
  x: number;
  y: number;
  z: number;
  turn: number;
  shirt: THREE.Color;
  legs: THREE.Color;
  /** How lively he is, 0 to 1. */
  k: number;
  /** 0 on his feet, 1 sitting, 2 hands up on the fence. */
  pose: 0 | 1 | 2;
  size: number;
}
export interface PeopleLight {
  /** w = 1: a place the light comes from (it thins with distance, `reach` feet). w = 0: a direction (the sun). */
  key: THREE.Vector4;
  keyC: THREE.Color;
  reach: number;
  shade: THREE.Color;
  rim: THREE.Color;
  haze: THREE.Color;
  thick: number;
}
const SKINS = ["#f0b98d", "#d99b6c", "#b57a4c", "#8f5a36", "#6b4027", "#f5c9a4"];
const HAIRS = ["#1d1730", "#3a2130", "#5b2f22", "#14112a", "#c98a3a", "#8a4a26"];

/**
 * Whoever came to watch: chunky figures in three casts (hood up, cap, bare head), drawn in three goes however many
 * there are, and moved on the graphics chip. They sway, and when it gets loud they are on their toes with their arms up.
 */
export class People {
  readonly group = new THREE.Group();
  readonly u = { t: { value: 0 }, loud: { value: 0 }, hush: { value: 0 } };
  private list: THREE.InstancedMesh[] = [];

  constructor(all: Person[], light: PeopleLight, keep: Keep, seed = 7, fine = true) {
    const rnd = roll(seed);
    const mat = keep(this.mat(light));
    const hands: Person[][] = [[], [], []];
    for (const p of all) hands[Math.min(2, Math.floor(rnd() * 3))]!.push(p);
    hands.forEach((h, cast) => {
      if (!h.length) return;
      // Shuffled: a phone that must draw fewer loses a few from everywhere.
      for (let j = h.length - 1; j > 0; j--) {
        const q = Math.floor(rnd() * (j + 1));
        [h[j], h[q]] = [h[q]!, h[j]!];
      }
      const g = keep(this.figure(cast, fine));
      const n = h.length;
      const im = new THREE.InstancedMesh(g, mat, n);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      const shirt = new Float32Array(n * 3);
      const legs = new Float32Array(n * 3);
      const skin = new Float32Array(n * 3);
      const hair = new Float32Array(n * 3);
      const mood = new Float32Array(n * 4);
      const c = new THREE.Color();
      h.forEach((f, i) => {
        const wide = f.size * (0.94 + rnd() * 0.16);
        im.setMatrixAt(i, m4.compose(new THREE.Vector3(f.x, f.y, f.z), q.setFromAxisAngle(up, f.turn), new THREE.Vector3(wide, f.size, wide)));
        f.shirt.toArray(shirt, i * 3);
        f.legs.toArray(legs, i * 3);
        c.set(SKINS[Math.floor(rnd() * SKINS.length)]!).toArray(skin, i * 3);
        c.set(HAIRS[Math.floor(rnd() * HAIRS.length)]!).toArray(hair, i * 3);
        mood.set([f.k, rnd(), f.pose, rnd()], i * 4);
      });
      g.setAttribute("aShirt", new THREE.InstancedBufferAttribute(shirt, 3));
      g.setAttribute("aLegs", new THREE.InstancedBufferAttribute(legs, 3));
      g.setAttribute("aSkin", new THREE.InstancedBufferAttribute(skin, 3));
      g.setAttribute("aHair", new THREE.InstancedBufferAttribute(hair, 3));
      g.setAttribute("aMood", new THREE.InstancedBufferAttribute(mood, 4));
      im.frustumCulled = false;
      keep(im);
      this.list.push(im);
      this.group.add(im);
    });
  }

  /** Parts: 0 top, 1 skin, 2 hair, 3 legs, 4 shoes, 5 eyes. `aArm` = which arm a corner belongs to. */
  private figure(cast: number, fine: boolean): THREE.BufferGeometry {
    const pos: number[] = [];
    const nor: number[] = [];
    const part: number[] = [];
    const arm: number[] = [];
    const put = (g0: THREE.BufferGeometry, p: number, side = 0) => {
      const g = g0.index ? g0.toNonIndexed() : g0;
      pos.push(...(g.getAttribute("position").array as unknown as number[]));
      nor.push(...(g.getAttribute("normal").array as unknown as number[]));
      for (let i = 0; i < g.getAttribute("position").count; i++) {
        part.push(p);
        arm.push(side);
      }
      if (g !== g0) g.dispose();
      g0.dispose();
    };
    const V = (x: number, y: number) => new THREE.Vector2(x, y);
    const seg = fine ? 8 : 6;
    // Legs and big shoes.
    for (const s of [-1, 1]) {
      put(new THREE.CapsuleGeometry(0.27, 2.3, 1, fine ? 6 : 5).translate(s * 0.34, 1.55, 0), 3);
      put(new THREE.BoxGeometry(0.56, 0.36, 1.05).translate(s * 0.34, 0.18, 0.2), 4);
    }
    // The top: a hoodie or a jacket, wide at the shoulder.
    put(
      new THREE.LatheGeometry(fine ? [V(0.56, 0), V(0.66, 0.5), V(0.8, 1.45), V(0.66, 1.9), V(0.3, 2.1)] : [V(0.58, 0), V(0.8, 1.4), V(0.3, 2.1)], seg)
        .scale(1.12, 1, 0.78)
        .translate(0, 2.75, 0),
      0,
    );
    const ball = (r: number) => new THREE.SphereGeometry(r, seg, fine ? 6 : 4);
    put(ball(0.56).scale(0.95, 1.06, 0.95).translate(0, 5.3, 0.05), 1);
    if (cast === 0) {
      // Hood up.
      put(ball(0.7).scale(1, 1.08, 1.02).translate(0, 5.32, -0.14), 0);
    } else if (cast === 1) {
      put(new THREE.SphereGeometry(0.61, seg, fine ? 3 : 2, 0, TAU, 0, Math.PI * 0.5).translate(0, 5.42, 0.02), 2);
      put(new THREE.BoxGeometry(0.8, 0.1, 0.55).translate(0, 5.5, 0.72), 2);
    } else {
      put(new THREE.SphereGeometry(0.62, seg, fine ? 3 : 2, 0, TAU, 0, Math.PI * 0.55).scale(1, 1.1, 1).rotateX(-0.3).translate(0, 5.36, 0), 2);
    }
    if (fine && cast !== 0) for (const s of [-1, 1]) put(new THREE.CircleGeometry(0.085, 5).scale(1, 1.4, 1).translate(s * 0.2, 5.3, 0.6), 5);
    for (const s of [-1, 1]) {
      const pose = (g: THREE.BufferGeometry) => g.rotateZ(s * 0.12).translate(s * 0.86, 4.55, 0);
      put(pose(new THREE.CapsuleGeometry(0.24, 0.6, 1, fine ? 6 : 5).translate(0, -0.4, 0)), 0, s);
      put(pose(new THREE.CapsuleGeometry(0.2, 0.7, 1, fine ? 6 : 5).translate(0, -1.2, 0)), 0, s);
      put(pose(ball(0.24).translate(0, -1.85, 0)), 1, s);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
    g.setAttribute("aArm", new THREE.Float32BufferAttribute(arm, 1));
    return g;
  }

  private mat(l: PeopleLight) {
    return new THREE.ShaderMaterial({
      uniforms: {
        ...this.u,
        key: { value: l.key },
        keyC: { value: l.keyC },
        reach: { value: l.reach },
        shade: { value: l.shade },
        rim: { value: l.rim },
        haze: { value: l.haze },
        thick: { value: l.thick },
      },
      vertexShader: `
      uniform float t; uniform float loud; uniform float hush; uniform vec4 key; uniform float reach;
      attribute float aPart; attribute float aArm; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aShirt; attribute vec3 aLegs; attribute vec4 aMood;
      varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK;
      void main() {
        vec3 p = position; vec3 n = normal;
        float ph = aMood.y * 6.2832;
        float sit = step(0.5, aMood.z) * step(aMood.z, 1.5);
        float grip = step(1.5, aMood.z);
        float up = clamp(aMood.x * loud * 1.35, 0.0, 1.0) * (1.0 - hush);
        float beat = abs(sin(t * (2.4 + loud * 3.6) + ph));
        if (sit > 0.5) {
          // Thighs forward, shins down, and the whole of him a seat lower.
          float d = 2.75 - p.y;
          if (d > 0.0) {
            if (d <= 1.4) { p = vec3(p.x, 2.75 + p.z, d); n = vec3(n.x, n.z, -n.y); }
            else p = vec3(p.x, 2.75 - (d - 1.4), p.z + 1.4);
          }
          p.y -= 1.35;
        }
        if (aArm != 0.0) {
          // Hands on the fence, or by his side; up over his head when it is good.
          float rest = grip * (2.2 + 0.25 * sin(ph * 3.0)) + sit * 0.5;
          float a = mix(rest, 2.75 + 0.3 * sin(t * 8.0 + ph), up * (aMood.w > 0.7 && aArm < 0.0 ? 0.3 : 1.0));
          vec3 pv = vec3(aArm * 0.86, 4.55 - sit * 1.35, 0.0);
          float cs = cos(-a), sn = sin(-a);
          p -= pv;
          p.yz = vec2(p.y * cs - p.z * sn, p.y * sn + p.z * cs);
          n.yz = vec2(n.y * cs - n.z * sn, n.y * sn + n.z * cs);
          p += pv;
        }
        // Weight from foot to foot; bouncing when it is good; up off the seat for a big one.
        float sway = sin(t * 1.3 + ph) * 0.035 * (1.0 - hush * 0.7) + sin(t * 5.0 + ph) * 0.05 * up;
        p.x += max(p.y - 0.4, 0.0) * sway;
        p.y += beat * (0.05 * aMood.x + up * (0.55 - sit * 0.25)) * step(0.4, position.y) + sit * up * 0.5;
        vec4 w = instanceMatrix * vec4(p, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(instanceMatrix) * n);
        vec3 to = key.xyz - w.xyz * key.w;
        vL = normalize(to);
        vK = key.w > 0.5 ? 1.0 / (1.0 + dot(to, to) / (reach * reach)) : 1.0;
        vC = aPart < 0.5 ? aShirt : aPart < 1.5 ? aSkin : aPart < 2.5 ? aHair : aPart < 3.5 ? aLegs : aPart < 4.5 ? vec3(0.82, 0.82, 0.86) : vec3(0.03, 0.02, 0.07);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
      fragmentShader: `
      uniform vec3 keyC; uniform vec3 shade; uniform vec3 rim; uniform vec3 haze; uniform float thick; uniform float loud;
      varying vec3 vC; varying vec3 vN; varying vec3 vL; varying vec3 vW; varying float vK;
      void main() {
        float near = distance(cameraPosition, vW);
        // Whoever stands right in front of the lens is not there.
        if (near < 13.0) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        // Cloth: two soft steps, nothing shines.
        float k = smoothstep(-0.05, 0.4, dot(n, vL));
        vec3 c = vC * (shade + keyC * k * vK);
        float edge = pow(1.0 - abs(dot(n, v)), 2.6) * smoothstep(-0.2, 0.6, n.y);
        c += rim * edge * (0.5 + loud * 0.4);
        float far = max(length(vW.xz - vec2(0.0, 47.0)) - 60.0, 0.0);
        c = mix(c, haze, 1.0 - exp(-far * thick));
        c *= 0.35 + 0.65 * smoothstep(13.0, 40.0, near);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
  }

  thin(part: number) {
    for (const m of this.list) m.count = Math.floor(m.instanceMatrix.count * part);
  }
  get count() {
    return this.list.reduce((t, m) => t + m.count, 0);
  }
}

/** Everyday clothes, so no two neighbors match. `team` = a color some of them wear. */
export function dress(rnd: () => number, team: THREE.Color, share: number, dim = 1): [THREE.Color, THREE.Color] {
  const TOPS = ["#e9e6f2", "#2f3350", "#b23a48", "#e0a03a", "#3f7f6a", "#5a4fa8", "#d9d2c2", "#27262e", "#c96a3a", "#4a7be0"];
  const LEGS = ["#2a2c45", "#3c4466", "#1f1e2a", "#5a5f7a", "#3b3b3b", "#6a5a4a"];
  const top = rnd() < share ? team.clone().multiplyScalar(0.8 + rnd() * 0.4) : new THREE.Color(TOPS[Math.floor(rnd() * TOPS.length)]!);
  return [top.multiplyScalar(dim), new THREE.Color(LEGS[Math.floor(rnd() * LEGS.length)]!).multiplyScalar(dim)];
}

// ── light in the air ────────────────────────────────────────────────────────

/** Cones of lit haze from lamps down to the floor: one draw, no texture. `k` = how thick the air is. */
export function cones(list: { from: [number, number, number]; to: [number, number, number]; r0: number; r1: number; c: THREE.Color }[], keep: Keep, t: { value: number }, k = 0.22) {
  const cone = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0);
  const g = keep(new THREE.InstancedBufferGeometry());
  g.setIndex(cone.getIndex());
  g.setAttribute("position", cone.getAttribute("position"));
  const f = (pick: (l: (typeof list)[number]) => number[], n: number) => new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(pick)), n);
  g.setAttribute("aFrom", f((l) => l.from, 3));
  g.setAttribute("aTo", f((l) => l.to, 3));
  g.setAttribute("aR", f((l) => [l.r0, l.r1], 2));
  g.setAttribute("aC", f((l) => l.c.toArray(), 3));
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
        vW = mix(aFrom, aTo, vY) + ring * mix(aR.x, aR.y, vY);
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
export function dots(list: { at: [number, number, number]; size: number; kind: 0 | 1 | 2; c: THREE.Color; rise?: number }[], keep: Keep, t: { value: number }, add = true) {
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
  o.onBeforeRender = (r) => void ((m.uniforms["h"] as THREE.IUniform).value = r.getDrawingBufferSize(size).y * 0.5);
  return o;
}

/** The sky: three colors from the ground up, a sun or moon with its glow, and (at night) a few stars. One draw. */
export function sky(o: { low: THREE.Color; mid: THREE.Color; high: THREE.Color; orb: [number, number, number]; orbC: THREE.Color; orbSize: number; stars: number }, keep: Keep) {
  const g = keep(new THREE.SphereGeometry(900, 24, 12));
  const m = keep(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        low: { value: o.low },
        mid: { value: o.mid },
        high: { value: o.high },
        orb: { value: new THREE.Vector3(...o.orb).normalize() },
        orbC: { value: o.orbC },
        orbSize: { value: o.orbSize },
        stars: { value: o.stars },
      },
      vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform vec3 low; uniform vec3 mid; uniform vec3 high; uniform vec3 orb; uniform vec3 orbC; uniform float orbSize; uniform float stars; varying vec3 vD;
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.16, y));
        c = mix(c, high, smoothstep(0.1, 0.7, y));
        float a = dot(d, orb);
        c += orbC * (smoothstep(1.0 - orbSize, 1.0 - orbSize * 0.82, a) + pow(max(a, 0.0), 24.0) * 0.35 + pow(max(a, 0.0), 4.0) * 0.12);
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
export const finish = (o: { cool: string; warm: string; edge: string; edgeK: number; sat: number; punch: number }) => `varying vec2 vUv; uniform sampler2D t; uniform sampler2D a; uniform sampler2D b; uniform sampler2D c; uniform float k; uniform float e; uniform float n;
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
  const mat = keep(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: o.side ?? THREE.DoubleSide }));
  if (o.glow) mat.color.setScalar(o.glow);
  const mesh = new THREE.Mesh(keep(m.build()), mat);
  mesh.frustumCulled = false;
  return mesh;
}
