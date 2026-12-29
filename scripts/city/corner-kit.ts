/**
 * City · the first street corner — what it is built with, on top of the Park places' kit. Everything is made once and
 * carries two lights, day and night; one number (`n`, 0 day to 1 night) slides between them, so the hour can move
 * without anything being worked out again. Feet: x across the street, y up, z along it (the sea is toward -z).
 * Scripts only: nothing in the app reads this.
 */
import * as THREE from "three";
import { SUN_HEAD, SUNU } from "./sun";
import { STAGGER } from "./town-day";
import { GHOST, GHOST_HEAD, ghostBody, THING_BODY, THING_HEAD, THINGS, wholeBody } from "./ghost";
import { Baker, Mass, type Keep, type Lamp, type Paint } from "@/components/park/courts/kit";
import { type Glass, glassOf, paintingAt, ROOM_BODY, ROOM_HEAD } from "./rooms";

export type V3 = [number, number, number];
/** A part of a sheet of pictures: left, bottom, right, top. */
export type UV = [number, number, number, number];
export interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

/** The two lights of the corner, and what stands in the sun's way. */
export class Hours {
  readonly sun: THREE.Vector3;
  private day: Baker;
  private shade: Baker;
  private night: Baker;
  /** Whatever throws a shadow by day. */
  blocks: Box[] = [];
  constructor(o: {
    sun: V3;
    sunC: THREE.Color;
    dayShade: THREE.Color;
    dayTop: THREE.Color;
    dayHaze: THREE.Color;
    moon: V3;
    moonC: THREE.Color;
    nightShade: THREE.Color;
    nightTop: THREE.Color;
    nightHaze: THREE.Color;
    lamps: Lamp[];
    thick: number;
    clear: number;
  }) {
    this.sun = new THREE.Vector3(...o.sun).normalize();
    const far = { thick: o.thick, clear: o.clear, mid: [0, 0] as [number, number] };
    this.day = new Baker({ shade: o.dayShade, top: o.dayTop, sun: { from: o.sun, c: o.sunC }, haze: o.dayHaze, ...far });
    this.shade = new Baker({ shade: o.dayShade, top: o.dayTop, haze: o.dayHaze, ...far });
    this.night = new Baker({ shade: o.nightShade, top: o.nightTop, sun: { from: o.moon, c: o.moonC }, lamps: o.lamps.map((l) => ({ ...l, r: l.r * 0.4 })), haze: o.nightHaze, ...far });
  }

  /** Whether something stands between this point and the sun. */
  dark(p: THREE.Vector3, n: THREE.Vector3): boolean {
    const s = this.sun;
    // (Plain numbers and nothing made: asked for every point of a street against every block, it was 800 MB of little lists a crossing.)
    const ox = p.x + n.x * 0.25 + s.x * 0.1, oy = p.y + n.y * 0.25 + s.y * 0.1, oz = p.z + n.z * 0.25 + s.z * 0.1;
    const sx = s.x, sy = s.y, sz = s.z, flatX = Math.abs(sx) < 1e-6, flatY = Math.abs(sy) < 1e-6, flatZ = Math.abs(sz) < 1e-6;
    for (const b of this.blocks) {
      let lo = 0, hi = 1e9, t0 = 0, t1 = 0;
      if (flatX) {
        if (ox < b.x0 || ox > b.x1) continue;
      } else {
        t0 = (b.x0 - ox) / sx, t1 = (b.x1 - ox) / sx;
        lo = Math.max(lo, Math.min(t0, t1)), hi = Math.min(hi, Math.max(t0, t1));
      }
      if (flatY) {
        if (oy < b.y0 || oy > b.y1) continue;
      } else {
        t0 = (b.y0 - oy) / sy, t1 = (b.y1 - oy) / sy;
        lo = Math.max(lo, Math.min(t0, t1)), hi = Math.min(hi, Math.max(t0, t1));
      }
      if (flatZ) {
        if (oz < b.z0 || oz > b.z1) continue;
      } else {
        t0 = (b.z0 - oz) / sz, t1 = (b.z1 - oz) / sz;
        lo = Math.max(lo, Math.min(t0, t1)), hi = Math.min(hi, Math.max(t0, t1));
      }
      if (lo <= hi) return true;
    }
    return false;
  }

  /** Paint for the day and for the night. `k` = how much of the light it takes. */
  paints(base: THREE.Color, k = 1): [Paint, Paint] {
    const [lit, dim, night] = [this.day.lit(base, k), this.shade.lit(base, k), this.night.lit(base, k)];
    return [(p, n, out) => (this.dark(p, n) ? dim : lit)(p, n, out), night];
  }
}

/** What a street that goes through the whole day hands its meshes (town-day.ts); the rooms and the other streets have one hour. */
export interface Now {
  lamps: { value: number };
  tint: { value: THREE.Vector3 };
}
const NOON = { value: new THREE.Vector3(1, 1, 1) };

/** Shapes with both lights worked in, glued into one draw. */
export class Twin {
  private a = new Mass();
  private b = new Mass();
  constructor(private h: Hours) {}
  /** `glow` = what it gives off at night (brighter than white glows), in place of what the night's light makes of it. */
  add(g: THREE.BufferGeometry, base: THREE.Color, at?: THREE.Matrix4, o: { k?: number; glow?: THREE.Color | Paint; dayGlow?: THREE.Color | Paint } = {}): this {
    const [day, night] = this.h.paints(base, o.k ?? 1);
    this.a.add(g.clone(), o.dayGlow ?? day, at);
    this.b.add(g, o.glow ?? night, at);
    return this;
  }
  /** `now`: the lamps come on one by one and the sun has a color (town-day.ts). Without it: all of it goes with `n`. */
  mesh(keep: Keep, n: { value: number }, now: Now = { lamps: n, tint: NOON }, thin = false): THREE.Mesh {
    const [ga, gb] = [this.a.build(), this.b.build()];
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", ga.getAttribute("position"));
    g.setAttribute("aDay", ga.getAttribute("color"));
    g.setAttribute("aNight", gb.getAttribute("color"));
    const m = keep(
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { n, lamps: now.lamps, tint: now.tint, ...SUNU, ...(thin ? { uGhost: GHOST, uThings: THINGS } : {}) },
        // (`thin`: what stands about, a pole or a rail, thins away between him and the camera, ghost.ts.)
        vertexShader: `${STAGGER} attribute vec3 aDay; attribute vec3 aNight; uniform float n; uniform float lamps; uniform vec3 tint; varying vec3 vC; varying vec3 vSw; ${thin ? "varying vec3 vQ; " + THING_HEAD : ""}
        // (Brighter than white after dark: a lamp. It comes on by itself; the rest goes with the hour.)
        void main() { vC = mix(aDay * tint, aNight, max(aNight.r, max(aNight.g, aNight.b)) > 1.02 ? on1(lamps, aNight) : n); vSw = (modelMatrix * vec4(position, 1.0)).xyz; ${thin ? "vQ = (modelViewMatrix * vec4(position, 1.0)).xyz; " + THING_BODY : ""} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vC; varying vec3 vSw; ${SUN_HEAD} ${thin ? "varying vec3 vQ; " + GHOST_HEAD : ""} void main() { ${thin ? ghostBody("vQ") : ""} gl_FragColor = vec4(sunLit(vC, vSw), 1.0); }`,
      }),
    );
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }
}

const WHITE = new THREE.Color(1, 1, 1);
const NONE = new THREE.Color(0, 0, 0);
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Flat pictures standing in the world, lit for both hours, one draw. A picture's see-through channel says how much of
 * it shines at night (windows, signs); `glow` is the color of that shine for one piece.
 */
const DIRT = new THREE.Color(0.55, 0.5, 0.45);
export class Faces {
  private pos: number[] = [];
  private uv: number[] = [];
  private day: number[] = [];
  private night: number[] = [];
  private glow: number[] = [];
  private sway: number[] = [];
  constructor(private h: Hours) {}

  /** Four corners: bottom left, bottom right, top right, top left, as you face it. `cell` = how finely it is lit (feet). */
  quad(p0: V3, p1: V3, p2: V3, p3: V3, uv: UV, o: { tint?: THREE.Color; glow?: THREE.Color; cell?: number; k?: number; sway?: [number, number]; flat?: THREE.Color; flatNight?: THREE.Color } = {}): this {
    const cell = o.cell ?? 4;
    const [wide, tall] = [Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]), Math.hypot(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2])];
    const [nx, ny] = [Math.max(1, Math.ceil(wide / cell)), Math.max(1, Math.ceil(tall / cell))];
    _n.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).cross(_p.set(p3[0] - p0[0], p3[1] - p0[1], p3[2] - p0[2])).normalize();
    const n = _n.clone();
    const foot = p0[1] <= 1 && tall >= 4 && Math.abs(n.y) < 0.3 && !o.glow;
    const [day, night] = this.h.paints(o.tint ?? WHITE, o.k ?? 1);
    const g = o.glow ?? NONE;
    const [s0, s1] = o.sway ?? [0, 0];
    const corner = (i: number, j: number) => {
      const [u, v] = [i / nx, j / ny];
      const at = (k: 0 | 1 | 2) => (p0[k] * (1 - u) + p1[k] * u) * (1 - v) + (p3[k] * (1 - u) + p2[k] * u) * v;
      _p.set(at(0), at(1), at(2));
      this.pos.push(_p.x, _p.y, _p.z);
      this.uv.push(uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v);
      if (o.flat) this.day.push(o.flat.r, o.flat.g, o.flat.b);
      else {
        day(_p, n, _c);
        // (Dirt rises a few feet up whatever stands on the ground: no more triangles, only the bottom row of its light.)
        if (j === 0 && foot) _c.multiply(DIRT);
        this.day.push(_c.r, _c.g, _c.b);
      }
      if (o.flatNight) this.night.push(o.flatNight.r, o.flatNight.g, o.flatNight.b);
      else {
        night(_p, n, _c);
        this.night.push(_c.r, _c.g, _c.b);
      }
      this.glow.push(g.r, g.g, g.b);
      this.sway.push(s0 + (s1 - s0) * u);
    };
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        corner(i, j);
        corner(i + 1, j);
        corner(i + 1, j + 1);
        corner(i, j);
        corner(i + 1, j + 1);
        corner(i, j + 1);
      }
    return this;
  }
  /** A wall from `a` to `b` (its left and right foot as you face it), `tall` high. */
  wall(a: V3, b: V3, tall: number, uv: UV, o: Parameters<Faces["quad"]>[5] = {}): this {
    return this.quad(a, b, [b[0], b[1] + tall, b[2]], [a[0], a[1] + tall, a[2]], uv, o);
  }
  get triangles() {
    return this.pos.length / 9;
  }
  /** `solid`: nothing see-through, the fourth channel shines. `cut`: holes cut out. `blend`: see-through (a fence). */
  mesh(map: THREE.Texture, mode: "solid" | "cut" | "blend", keep: Keep, u: { n: { value: number }; t: { value: number } }, now: Now = { lamps: u.n, tint: NOON }, /** `true`: also dot by dot (ghost.ts). `"whole"`: only as part of a thing, what is written on a board goes with the board. */ thin: boolean | "whole" = false): THREE.Mesh {
    const g = keep(new THREE.BufferGeometry());
    const put = (name: string, a: number[], k: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
    put("position", this.pos, 3);
    put("uv", this.uv, 2);
    put("aDay", this.day, 3);
    put("aNight", this.night, 3);
    put("aGlow", this.glow, 3);
    put("aSway", this.sway, 1);
    const glass = mode === "solid" ? (map.userData["glass"] as Glass | undefined) : undefined;
    const m = keep(
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        transparent: mode === "blend",
        depthWrite: mode !== "blend",
        uniforms: { n: u.n, t: u.t, map: { value: map }, ...(glass ? { rMask: { value: glass.mask }, rRect: { value: glass.rects } } : {}), lamps: now.lamps, tint: now.tint, ...SUNU, ...(thin ? { uThings: THINGS } : {}), ...(thin === true ? { uGhost: GHOST } : {}) },
        vertexShader: `${STAGGER} uniform float lamps; uniform vec3 tint; attribute vec3 aDay; attribute vec3 aNight; attribute vec3 aGlow; attribute float aSway; uniform float n; uniform float t;
        varying vec2 vUv; varying vec3 vL; varying vec3 vG; varying vec3 vSw; ${thin === true ? "varying vec3 vQ;" : ""} ${thin ? THING_HEAD : ""}
        void main() {
          vUv = uv; vL = mix(aDay * tint, aNight, n); vG = aGlow * on1(lamps, aGlow);
          vec3 p = position;
          vSw = (modelMatrix * vec4(position, 1.0)).xyz;
          // (What the wind moves: more of it the further out along the piece.)
          // (It comes in gusts that run up the street: calm, then everything leans the same way, one after the other.)
          float gust = smoothstep(0.1, 1.0, 0.5 + 0.32 * sin(t * 0.43 + position.z * 0.03) + 0.18 * sin(t * 1.07 + position.z * 0.05 + 1.3)), blow = aSway * (0.65 + 1.15 * gust);
          p.x += (sin(t * 1.9 + p.z * 0.31 + p.y * 0.7) + 0.9 * gust) * blow;
          p.y += cos(t * 2.3 + p.x * 0.27 + p.z * 0.4) * blow * 0.45;
          p.z += sin(t * 1.3 + p.x * 0.5) * blow * 0.5;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          ${thin === true ? "vQ = (modelViewMatrix * vec4(p, 1.0)).xyz;" : ""} ${thin ? THING_BODY : ""}
        }`,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vL; varying vec3 vG; varying vec3 vSw; ${SUN_HEAD} ${thin === true ? "varying vec3 vQ; " + GHOST_HEAD : thin ? "varying float vGo;" : ""} ${glass ? ROOM_HEAD : ""}
        void main() {
          ${thin === true ? ghostBody("vQ") : thin ? wholeBody("vGo") : ""}
          vec4 c = texture2D(map, vUv);
          ${glass ? ROOM_BODY : ""}
          ${mode === "cut" ? "if (c.a < 0.45) discard; gl_FragColor = vec4(sunLit(c.rgb * vL, vSw) + c.rgb * vG, 1.0);" : mode === "blend" ? "gl_FragColor = vec4(c.rgb * vL, c.a);" : "gl_FragColor = vec4(sunLit(c.rgb * vL, vSw) + c.rgb * c.a * vG, 1.0);"}
          ${glass ? "gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.62, 0.76, 0.95) * clamp(dot(vL, vec3(0.4)), 0.0, 1.0), rSky);" : ""}
        }`,
      }),
    );
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    if (mode === "blend") mesh.renderOrder = 3;
    // (See-through, but a wire fence holds a body: solids.ts.)
    if (mode === "blend") mesh.userData['stands'] = true;
    return mesh;
  }
}

/** One sheet that many small pictures are painted on. `g` is a second sheet: white where a picture shines at night. */
export class Atlas {
  readonly cv: HTMLCanvasElement;
  readonly gv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private g: CanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private row = 0;
  /** Where on the sheet there is window glass (rooms.ts). */
  private readonly panes: [number, number, number, number, number][] = [];
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    const make = () => {
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      return cv;
    };
    [this.cv, this.gv] = [make(), make()];
    this.c = this.cv.getContext("2d")!;
    this.g = this.gv.getContext("2d")!;
    this.g.fillStyle = "#000";
    this.g.fillRect(0, 0, w, h);
  }
  /** Room for a picture `w` by `h` dots; `draw` paints it (and what shines) with its own corner at 0, 0. */
  slot(w: number, h: number, draw: (c: CanvasRenderingContext2D, g: CanvasRenderingContext2D, w: number, h: number) => void): UV {
    const pad = 2;
    if (this.x > 0 && this.x + w > this.w) {
      this.x = 0;
      this.y += this.row + pad;
      this.row = 0;
    }
    if (this.y + h > this.h) throw new Error(`the sheet is full at ${w}x${h}`);
    const [x, y] = [this.x, this.y];
    for (const c of [this.c, this.g]) {
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.rect(0, 0, w, h);
      c.clip();
    }
    paintingAt({ panes: this.panes, x, y });
    draw(this.c, this.g, w, h);
    paintingAt(null);
    this.c.restore();
    this.g.restore();
    this.x += w + pad;
    this.row = Math.max(this.row, h);
    const e = 0.6;
    return [(x + e) / this.w, (y + h - e) / this.h, (x + w - e) / this.w, (y + e) / this.h];
  }
  /** How much of the sheet is used, top to bottom (0 to 1). */
  get used() {
    return (this.y + this.row) / this.h;
  }
  /** The sheet as the graphics chip takes it: color, and the shine in the fourth channel. */
  solid(keep: Keep, aniso: number): THREE.Texture {
    const a = this.c.getImageData(0, 0, this.w, this.h);
    // (Four numbers at a time: one by one it was half a second of a slow phone.)
    const [to, from] = [new Uint32Array(a.data.buffer), new Uint32Array(this.g.getImageData(0, 0, this.w, this.h).data.buffer)];
    for (let i = 0; i < to.length; i++) to[i] = (to[i]! & 0xffffff) | (from[i]! << 24);
    const t = keep(new THREE.DataTexture(new Uint8Array(a.data.buffer), this.w, this.h, THREE.RGBAFormat, THREE.UnsignedByteType));
    // (A sheet with windows on it carries where they are, by day or night: rooms.ts.)
    const glass = glassOf(this.panes, this.w, this.h);
    if (glass) t.userData["glass"] = { mask: keep(glass.mask), rects: glass.rects };
    return dress(t, aniso);
  }
  /** The sheet with its holes (what was never painted is not there). */
  cut(keep: Keep, aniso: number): THREE.Texture {
    return dress(keep(new THREE.CanvasTexture(this.cv)), aniso);
  }
}
function dress<T extends THREE.Texture>(t: T, aniso: number): T {
  t.flipY = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}
