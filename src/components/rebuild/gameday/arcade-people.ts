/**
 * Arcade football, everybody who isn't playing: the full house (cut-outs from one picture, thousands in one draw, each on his
 * own beat) and the people on the sidelines (chunky little bodies, one shape bent into poses by the shader, also one draw).
 */
import * as THREE from "three";

import { FAN_KINDS, paintFans, punch, scatter, type Teams } from "./arcade-paint";
import type { Shared } from "./arcade-marks";

/** Bytes, not floats: a color for each of thousands of people is still small. */
const paint = (list: readonly THREE.Color[]) => {
  const a = new Uint8Array(list.length * 4);
  list.forEach((c, i) => {
    const s = c.clone().convertLinearToSRGB();
    a.set(
      [s.r, s.g, s.b, 1].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)),
      i * 4,
    );
  });
  return new THREE.InstancedBufferAttribute(a, 4, true);
};
const SKIN = ["#8d5a3b", "#c68e6a", "#e6b48e", "#5f3a22", "#a9714a", "#f0c6a2"].map(
  (h) => new THREE.Color(h),
);
const HAZE =
  "uniform vec3 uHaze; vec3 haze( vec3 c, float d ) { return mix( c, uHaze, 0.62 * ( 1.0 - exp( - max( d - 30.0, 0.0 ) / 130.0 ) ) ); }";
export { HAZE };

// ---------------------------------------------------------------- the crowd

export interface Seat {
  x: number;
  y: number;
  z: number;
  /** How far round the bowl, 0 to 1 (the wave runs along it). */
  t: number;
  /** How lit the row is (dark under the upper deck and at the back). */
  lit: number;
  /** Which block of seats, and whether it is a block of visiting fans, the end-zone crowd, or anybody. */
  block: number;
  who: "home" | "away" | "wild";
  /** Upper deck: the first to go when a phone struggles. */
  up: boolean;
}

export class Crowd {
  mesh: THREE.Mesh;
  private g = new THREE.InstancedBufferGeometry();
  private wave = { value: -1 };
  private far: number;
  constructor(
    private seats: Seat[],
    shared: Shared,
  ) {
    // Lower deck first, so half of them can be left out by drawing fewer.
    const r = scatter(3);
    seats.forEach((s) => ((s as Seat & { k: number }).k = (s.up ? 1 : 0) + r() * 0.999));
    seats.sort((a, b) => (a as Seat & { k: number }).k - (b as Seat & { k: number }).k);
    this.far = seats.filter((s) => !s.up).length;
    const n = seats.length;
    this.g.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3),
    );
    this.g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(n * 3);
    const own = new Float32Array(n * 4);
    seats.forEach((s, i) => {
      at.set([s.x, s.y, s.z], i * 3);
      own.set([Math.floor(r() * FAN_KINDS), s.t, r(), s.lit], i * 4);
    });
    this.g.setAttribute("iAt", new THREE.InstancedBufferAttribute(at, 3));
    this.g.setAttribute("iOwn", new THREE.InstancedBufferAttribute(own, 4));
    this.g.setAttribute("iSkin", paint(seats.map(() => SKIN[Math.floor(r() * SKIN.length)]!)));
    this.g.instanceCount = n;
    const map = new THREE.CanvasTexture(paintFans());
    map.anisotropy = 2;
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...shared,
        uMap: { value: map },
        uWave: this.wave,
        uLight: { value: new THREE.Color(0.34, 0.4, 0.72) },
      },
      vertexShader: `attribute vec3 iAt; attribute vec4 iOwn, iShirt, iExtra, iSkin; uniform float uTime, uHype, uWave;
        varying vec2 vUv; varying vec3 vA, vB, vC; varying float vLit, vFar;
        void main() {
          float r = iOwn.z, d = abs( fract( iOwn.y - uWave + 0.5 ) - 0.5 );
          float wave = uWave < 0.0 ? 0.0 : smoothstep( 0.05, 0.015, d );
          float mad = step( r * 0.62 + 0.05, uHype );
          float idle = step( 0.93, fract( r * 7.31 + uTime * 0.05 * ( 0.7 + r ) ) );
          float up = max( mad, max( step( 0.5, wave ), idle ) );
          float beat = uTime * ( 7.0 + r * 3.0 ) + r * 40.0;
          float hop = max( mad * abs( sin( beat ) ) * 0.62, max( wave * 0.4, idle * abs( sin( beat * 0.8 ) ) * 0.22 ) ) + sin( uTime * ( 1.2 + r ) + r * 50.0 ) * 0.035;
          vec4 w = modelMatrix * vec4( iAt, 1.0 ); vec3 side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) );
          float size = 0.92 + 0.2 * fract( r * 31.0 ), lean = position.y * sin( uTime * 1.4 + r * 70.0 ) * 0.08 * ( 1.0 + mad );
          w.xyz += side * ( position.x * 1.95 * size + lean ); w.y += position.y * 2.92 * size + hop;
          vec4 v = viewMatrix * w; vFar = - v.z; gl_Position = projectionMatrix * v;
          vUv = vec2( ( iOwn.x + position.x + 0.5 ) / ${FAN_KINDS}.0, ( ( 1.0 - up ) + position.y ) * 0.5 );
          vA = pow( iShirt.rgb, vec3( 2.2 ) ); vB = pow( iSkin.rgb, vec3( 2.2 ) ); vC = pow( iExtra.rgb, vec3( 2.2 ) );
          // A little darker toward the lap, so each row stands off the one behind it.
          vLit = iOwn.w * mix( 0.5, 1.12, position.y );
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform vec3 uLight; uniform float uHype; uniform vec3 uFlash; varying vec2 vUv; varying vec3 vA, vB, vC; varying float vLit, vFar;
        ${HAZE}
        void main() {
          vec4 t = texture2D( uMap, vUv ); float a = clamp( ( t.a - 0.45 ) / max( fwidth( t.a ), 0.001 ) + 0.5, 0.0, 1.0 ); if ( a < 0.3 ) discard;
          vec3 c = vA * t.r + vB * t.g + vC * t.b + vec3( 0.03, 0.036, 0.15 ) * max( 0.0, 1.0 - t.r - t.g - t.b );
          c *= uLight * vLit * ( 1.0 + uHype * 0.55 ) + uFlash * 0.22;
          gl_FragColor = vec4( haze( c, vFar ), a );
        }`,
      alphaToCoverage: true,
    });
    this.mesh = new THREE.Mesh(this.g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  /** Blocks of color: whole sections in the home colors, a corner of visitors, and a loud home end behind each goal. */
  dress(t: Teams) {
    const r = scatter(77);
    const white = new THREE.Color("#dfe4f2");
    const night = new THREE.Color("#3a4376");
    const deep = t.home.clone().multiplyScalar(0.5);
    const shirts: THREE.Color[] = [];
    const extras: THREE.Color[] = [];
    for (const s of this.seats) {
      const u = r();
      const kind = s.who === "wild" ? 0 : s.block % 4;
      const main = s.who === "away" ? t.away : [t.home, t.home, t.home2, deep][kind]!;
      const second = s.who === "away" ? white : [t.home2, white, t.home, t.home][kind]!;
      const c = u < 0.72 ? main : u < 0.86 ? second : u < 0.94 ? white : night;
      shirts.push(c.clone().multiplyScalar(0.8 + r() * 0.35));
      extras.push(
        (r() < 0.55
          ? c === t.home2
            ? t.home
            : s.who === "away"
              ? white
              : t.home2
          : white
        ).clone(),
      );
    }
    this.g.setAttribute("iShirt", paint(shirts));
    this.g.setAttribute("iExtra", paint(extras));
  }
  /** Where the wave is (0 to 1 round the bowl), or below zero for none. */
  tick(wave: number) {
    this.wave.value = wave;
  }
  /** Every seat, or a phone that is struggling: the lower deck and half of the upper. */
  fill(all: boolean) {
    this.g.instanceCount = all
      ? this.seats.length
      : Math.round(this.far + (this.seats.length - this.far) * 0.5);
  }
  dispose() {
    (
      (this.mesh.material as THREE.ShaderMaterial).uniforms["uMap"]!.value as THREE.Texture
    ).dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.g.dispose();
  }
}

// ---------------------------------------------------------------- the sidelines

/** What a bit of the body is made of; the shader looks the color up for each person. */
const PART = {
  skin: 0,
  shirt: 1,
  pants: 2,
  shoe: 3,
  cap: 4,
  shell: 5,
  hair: 6,
  cage: 7,
  trim: 8,
  sock: 9,
  eye: 10,
} as const;
type Part = keyof typeof PART;

/** One person about two yards tall, facing −Z: five and a half heads, thick arms and legs, big shoes. Arms are bent by the shader. */
function body(): THREE.InstancedBufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const own: number[] = [];
  /** joint: 0 = fixed, ±1 = upper arm, ±2 = forearm (minus = his left, on −X). */
  const add = (
    g0: THREE.BufferGeometry,
    part: Part,
    x: number,
    y: number,
    z: number,
    joint = 0,
    s: readonly [number, number, number] = [1, 1, 1],
  ) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.scale(...s);
    g.translate(x, y, z);
    pos.push(...(g.getAttribute("position").array as Float32Array));
    nor.push(...(g.getAttribute("normal").array as Float32Array));
    for (let i = 0; i < g.getAttribute("position").count; i++) own.push(PART[part], joint);
    g0.dispose();
    g.dispose();
  };
  const ball = (r: number, a = 7, b = 5) => new THREE.SphereGeometry(r, a, b);
  const tube = (r1: number, r2: number, h: number, n = 6) =>
    new THREE.CylinderGeometry(r1, r2, h, n, 1, true);
  // Legs and shoes.
  for (const s of [-1, 1]) {
    add(tube(0.17, 0.12, 0.5), "pants", s * 0.15, 0.72, 0);
    add(tube(0.125, 0.09, 0.4), "sock", s * 0.17, 0.3, 0);
    add(ball(0.13, 6, 4), "shoe", s * 0.18, 0.07, -0.06, 0, [0.85, 0.62, 1.5]);
  }
  add(ball(0.25, 7, 4), "pants", 0, 0.95, 0, 0, [1.05, 0.62, 0.78]);
  // Chest: narrow at the waist, wide at the shoulders.
  add(tube(0.36, 0.23, 0.5, 11), "shirt", 0, 1.19, 0, 0, [1, 1, 0.68]);
  add(ball(0.36, 11, 5), "shirt", 0, 1.42, 0, 0, [1.04, 0.42, 0.7]);
  add(new THREE.BoxGeometry(0.3, 0.09, 0.02), "trim", 0, 1.33, -0.245);
  add(new THREE.BoxGeometry(0.2, 0.26, 0.02), "trim", 0, 1.25, 0.24);
  // Arms, hanging straight down.
  for (const s of [-1, 1]) {
    add(ball(0.135, 6, 4), "shirt", s * 0.37, 1.42, 0, s, [1, 1.1, 1]);
    add(tube(0.115, 0.095, 0.26), "shirt", s * 0.37, 1.27, 0, s);
    add(ball(0.09, 5, 3), "skin", s * 0.37, 1.12, 0, s);
    add(tube(0.092, 0.07, 0.26), "skin", s * 0.37, 0.98, 0, s * 2);
    add(ball(0.095, 6, 4), "skin", s * 0.37, 0.82, 0, s * 2, [0.9, 1.1, 1]);
  }
  // Head.
  add(tube(0.1, 0.12, 0.14), "skin", 0, 1.55, 0);
  add(ball(0.2, 12, 8), "skin", 0, 1.77, 0, 0, [0.95, 1.08, 1]);
  for (const s of [-1, 1]) add(ball(0.034, 5, 3), "eye", s * 0.075, 1.78, -0.185, 0, [1, 1.5, 0.6]);
  add(ball(0.045, 4, 3), "skin", 0, 1.725, -0.2);
  // On top of it: his hair, a cap, or a helmet. The shader shows one of them.
  add(
    new THREE.SphereGeometry(0.213, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.47),
    "hair",
    0,
    1.79,
    0.012,
    0,
    [0.98, 1.12, 1.02],
  );
  add(
    new THREE.SphereGeometry(0.222, 12, 4, 0, Math.PI * 2, 0, Math.PI * 0.45),
    "cap",
    0,
    1.8,
    0.005,
    0,
    [0.98, 1.05, 1.02],
  );
  add(ball(0.17, 10, 4), "cap", 0, 1.83, -0.2, 0, [1, 0.12, 0.95]);
  const shell = new THREE.SphereGeometry(
    0.262,
    11,
    7,
    Math.PI * 0.32,
    Math.PI * 1.36,
    0,
    Math.PI * 0.8,
  );
  shell.rotateY(-Math.PI / 2);
  add(shell, "shell", 0, 1.8, 0.0, 0, [0.95, 1.04, 1.06]);
  for (const y of [1.68, 1.75])
    add(
      new THREE.TorusGeometry(0.235, 0.02, 3, 6, Math.PI * 0.8)
        .rotateX(Math.PI / 2)
        .rotateY(Math.PI * 1.1),
      "cage",
      0,
      y,
      -0.03,
      0,
      [0.95, 1, 1.2],
    );
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aOwn", new THREE.Float32BufferAttribute(own, 2));
  return g;
}

export type Pose = "stand" | "hips" | "folded" | "clap" | "clipboard";
const POSES: Pose[] = ["stand", "hips", "folded", "clap", "clipboard"];
export interface Person {
  x: number;
  /** Yards from the goal line (scenery), or straight scene Z for someone who moves. */
  z: number;
  /** Turned about Y; 0 = looking downfield (−Z). */
  face: number;
  size: number;
  pose: Pose;
  top: "bare" | "cap" | "helmet";
  shirt: THREE.Color;
  pants: THREE.Color;
  hat: THREE.Color;
  trim: THREE.Color;
  skin: number;
  /** Black and white stripes down the shirt. */
  ref?: boolean;
  /** Which side's score gets him jumping: 1 = home, −1 = away, 0 = he's working. */
  side?: number;
}

const PERSON_VERT = `attribute vec2 aOwn; attribute vec4 iPlace, iKind, iShirt, iPants, iHat, iTrim, iSkin; attribute float iSize;
  uniform float uTime, uHype; varying vec3 vCol, vN, vV; varying vec2 vChest; varying float vRef;
  vec2 rot( vec2 v, float a ) { float s = sin( a ), c = cos( a ); return vec2( v.x * c - v.y * s, v.x * s + v.y * c ); }
  void main() {
    vec3 p = position, n = normal; float part = aOwn.x, j = aOwn.y, s = sign( j ), r = iKind.z;
    float cheer = iKind.w > 0.5 ? step( r * 0.7 + 0.08, uHype ) : 0.0; float beat = uTime * ( 6.0 + r * 3.0 ) + r * 30.0;
    // Which hat he has on: the others fold away to nothing.
    float top = iKind.y; float show = part < 3.5 || part > 7.5 ? 1.0 : part < 4.5 ? step( 0.5, top ) * step( top, 1.5 ) : part < 5.5 || part > 6.5 ? step( 1.5, top ) : step( top, 0.5 );
    if ( abs( j ) > 0.5 ) {
      // Shoulder out and forward, elbow in and forward, for each way of standing about.
      vec4 a = iKind.x < 0.5 ? vec4( 0.2, 0.0, 0.1, 0.35 ) : iKind.x < 1.5 ? vec4( 0.85, -0.1, -1.75, 0.0 ) : iKind.x < 2.5 ? vec4( 0.25, 0.55, -1.25, 1.25 ) : iKind.x < 3.5 ? vec4( 0.35, 0.75, -0.75 + 0.35 * sin( uTime * 9.0 + r * 20.0 ), 0.9 ) : vec4( 0.2, 0.25, -0.35, 1.5 );
      a = mix( a, vec4( 2.65 + 0.25 * sin( beat ), 0.1, 0.25, 0.1 ), cheer ); a.xy += 0.05 * sin( uTime * 1.3 + r * 40.0 );
      vec3 sh = vec3( s * 0.37, 1.42, 0.0 ), el = vec3( s * 0.37, 1.12, 0.0 );
      if ( abs( j ) > 1.5 ) { vec3 q = p - el; q.yz = rot( q.yz, - a.w ); n.yz = rot( n.yz, - a.w ); q.xy = rot( q.xy, s * a.z ); n.xy = rot( n.xy, s * a.z ); p = q + el; }
      vec3 q = p - sh; q.yz = rot( q.yz, - a.y ); n.yz = rot( n.yz, - a.y ); q.xy = rot( q.xy, s * a.x ); n.xy = rot( n.xy, s * a.x ); p = q + sh;
    }
    float bob = sin( uTime * ( 1.1 + r ) + r * 50.0 ); if ( p.y > 0.6 ) p.x += bob * 0.02 * ( p.y - 0.6 );
    if ( iShirt.a < 0.5 && part > 7.5 && part < 8.5 ) show = 0.0; p.y += cheer * abs( sin( beat ) ) * 0.28; 
    // Somebody right in front of the lens steps out of the shot, all of him at once.
    p *= show * step( 5.0, distance( cameraPosition.xz, ( modelMatrix * vec4( iPlace.xyz, 1.0 ) ).xz ) );
    vec3 shoe = vec3( 0.03, 0.035, 0.07 ), dark = vec3( 0.022, 0.015, 0.02 );
    vec3 c = part < 0.5 ? iSkin.rgb : part < 1.5 ? iShirt.rgb : part < 2.5 ? iPants.rgb : part < 3.5 ? pow( shoe, vec3( 0.45 ) ) : part < 5.5 ? iHat.rgb : part < 6.5 ? pow( dark, vec3( 0.45 ) ) : part < 7.5 ? vec3( 0.75 ) : part < 8.5 ? iTrim.rgb : part < 9.5 ? iTrim.rgb : vec3( 0.08 );
    vCol = pow( c, vec3( 2.2 ) ); vRef = iShirt.a < 0.5 && part > 0.5 && part < 1.5 ? 1.0 : 0.0; vChest = position.xy;
    p *= iSize; p.xz = rot( p.xz, - iPlace.w ); n.xz = rot( n.xz, - iPlace.w );
    vec4 w = modelMatrix * vec4( p + iPlace.xyz, 1.0 ); vN = n; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Two steps of light and a bright edge from behind: the rule for every solid thing in the place. */
export const TOON = `vec3 toon( vec3 c, vec3 n, vec3 v ) {
    float key = smoothstep( 0.02, 0.2, dot( n, vec3( - 0.353, 0.843, 0.408 ) ) ), rim = pow( 1.0 - max( 0.0, dot( n, v ) ), 3.0 );
    return c * mix( vec3( 0.34, 0.4, 0.74 ), vec3( 1.06, 1.0, 0.9 ), key ) + rim * vec3( 0.3, 0.42, 0.8 ) * ( 0.25 + 0.75 * max( 0.0, n.y ) ); }`;
const PERSON_FRAG = `varying vec3 vCol, vN, vV; varying vec2 vChest; varying float vRef; uniform vec3 uFlash; uniform float uDim; ${HAZE} ${TOON}
  void main() { vec3 c = vCol; if ( vRef > 0.5 ) c = mix( vec3( 0.86 ), vec3( 0.02, 0.02, 0.04 ), smoothstep( - 0.1, 0.1, sin( vChest.x * 38.0 + 1.57 ) ) );
    c = toon( c, normalize( vN ), normalize( vV ) ) * uDim + c * uFlash * 0.15; gl_FragColor = vec4( haze( c, length( vV ) ), 1.0 ); }`;

export class Folk {
  mesh: THREE.Mesh;
  private g: THREE.InstancedBufferGeometry;
  /** `dim`: scenery stays a step darker than the men on the field. */
  constructor(shared: Shared, dim: number) {
    this.g = body();
    this.mesh = new THREE.Mesh(
      this.g,
      new THREE.ShaderMaterial({
        vertexShader: PERSON_VERT,
        fragmentShader: PERSON_FRAG,
        uniforms: { ...shared, uDim: { value: dim } },
        side: THREE.DoubleSide,
      }),
    );
    this.mesh.frustumCulled = false;
  }
  set(people: readonly Person[]) {
    const n = people.length;
    const r = scatter(5);
    const place = new Float32Array(n * 4);
    const kind = new Float32Array(n * 4);
    const size = new Float32Array(n);
    people.forEach((p, i) => {
      place.set([p.x, 0, p.z, p.face], i * 4);
      kind.set(
        [
          POSES.indexOf(p.pose),
          p.top === "bare" ? 0 : p.top === "cap" ? 1 : 2,
          r(),
          p.side ? 1 : 0,
        ],
        i * 4,
      );
      size[i] = p.size;
    });
    const shirt = paint(people.map((p) => p.shirt));
    people.forEach((p, i) => p.ref && ((shirt.array as Uint8Array)[i * 4 + 3] = 0));
    this.g.setAttribute(
      "iPlace",
      new THREE.InstancedBufferAttribute(place, 4).setUsage(THREE.DynamicDrawUsage),
    );
    this.g.setAttribute("iKind", new THREE.InstancedBufferAttribute(kind, 4));
    this.g.setAttribute("iSize", new THREE.InstancedBufferAttribute(size, 1));
    this.g.setAttribute("iShirt", shirt);
    this.g.setAttribute("iPants", paint(people.map((p) => p.pants)));
    this.g.setAttribute("iHat", paint(people.map((p) => p.hat)));
    this.g.setAttribute("iTrim", paint(people.map((p) => p.trim)));
    this.g.setAttribute("iSkin", paint(people.map((p) => SKIN[p.skin % SKIN.length]!)));
    this.g.instanceCount = n;
  }
  /** Somebody who moves (the officials, the chain crew). */
  move(i: number, x: number, z: number, face: number) {
    const a = this.g.getAttribute("iPlace") as THREE.InstancedBufferAttribute;
    a.setXYZW(i, x, 0, z, face);
    a.needsUpdate = true;
  }
  dispose() {
    this.g.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** Who's standing where: both benches, coaches near the line, photographers behind the ends, staff along the wall. */
export function sidelines(
  t: Teams,
  half: number,
  swap: boolean,
  oc: string,
  oc2: string,
  dc: string,
): Person[] {
  const r = scatter(12);
  const [white, black, khaki, vest] = ["#eef1f8", "#20263e", "#b9a071", "#ffb21f"].map(
    (h) => new THREE.Color(h),
  ) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color];
  const colors = {
    shirt: punch(oc),
    trim: punch(oc2, 0.5, 0.97),
    pants: punch(oc2, 0.5, 0.97),
    hat: punch(oc2 === "#ffffff" ? oc : oc2, 0.45, 0.9),
  };
  const whites = { shirt: white, trim: punch(dc), pants: white, hat: punch(dc) };
  const out: Person[] = [];
  for (const [sx, kit] of [
    [-1, swap ? whites : colors],
    [1, swap ? colors : whites],
  ] as const) {
    const inward = sx < 0 ? -Math.PI / 2 : Math.PI / 2;
    // Players in loose knots, not a parade: some at the edge of the grass, some back by the bench, a few up on it.
    for (let i = 0; i < 34; i++) {
      const knot = Math.floor(i / 4);
      const abs = 27 + knot * 5.6 + (i % 4) * 1.25 + (r() - 0.5) * 1.4;
      const x = half + 3.5 + (knot % 2) * 1.5 + (i % 2) * 1.7 + r() * 0.8;
      out.push({
        x: sx * x,
        z: -abs,
        face: inward + (r() - 0.5) * 1.2,
        size: 1.42 + r() * 0.12,
        pose: POSES[Math.floor(r() * 4)]!,
        top: r() < 0.55 ? "helmet" : "bare",
        shirt: kit.shirt,
        pants: kit.pants,
        hat: kit.hat,
        trim: kit.trim,
        skin: Math.floor(r() * 6),
        side: 1,
      });
    }
    for (let i = 0; i < 7; i++)
      out.push({
        x: sx * (half + 2.5 + r() * 0.6),
        z: -(33 + i * 5.3 + r() * 2),
        face: inward + (r() - 0.5) * 0.8,
        size: 1.42,
        pose: i % 3 === 0 ? "clipboard" : i % 3 === 1 ? "hips" : "clap",
        top: "cap",
        shirt: i % 2 ? black : kit === whites ? kit.trim : kit.shirt,
        pants: i % 2 ? khaki : black,
        hat: kit === whites ? kit.trim : kit.hat,
        trim: white,
        skin: Math.floor(r() * 6),
        side: 1,
      });
    for (let i = 0; i < 5; i++)
      for (const far of [true, false])
        out.push({
          x: sx * (5 + i * 3.4 + r() * 3.2),
          z: far ? -114.2 - r() : 14.2 + r(),
          face: far ? Math.PI : 0,
          size: 1.36,
          pose: "folded",
          top: i % 2 ? "cap" : "bare",
          shirt: black,
          pants: khaki,
          hat: vest,
          trim: vest,
          skin: Math.floor(r() * 6),
        });
    for (let i = 0; i < 8; i++)
      out.push({
        x: sx * (half + 8.7),
        z: -(6 + i * 12.6),
        face: inward + Math.PI * (i % 2),
        size: 1.4,
        pose: i % 2 ? "hips" : "stand",
        top: "cap",
        shirt: vest,
        pants: black,
        hat: black,
        trim: white,
        skin: Math.floor(r() * 6),
      });
  }
  return out;
}
