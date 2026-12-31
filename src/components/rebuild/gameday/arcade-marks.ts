/**
 * Arcade football, what lies on the grass and flies through the air: rings and routes (same places, sizes and meaning as the
 * plain ones in stage3d.ts, only drawn cleaner), sparks, dust and confetti. Each kind is one draw however many there are.
 */
import * as THREE from "three";

import { arcadeOn } from "@/lib/rebuild/arcade";
import { HALF, scatter } from "./arcade-paint";

/** What every arcade shader shares: the clock, how loud the place is, the haze, the flash of a big play. */
export type Shared = Record<string, { value: unknown }> & {
  uTime: { value: number };
  uHype: { value: number };
  uFlash: { value: THREE.Color };
};

const quad = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3),
  );
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
};
/** Numbers that change every frame, one row for each copy. */
class Rows {
  data: Float32Array;
  private attrs: THREE.InterleavedBuffer;
  constructor(
    g: THREE.InstancedBufferGeometry,
    readonly max: number,
    readonly wide: number,
    names: Record<string, readonly [number, number]>,
    live = true,
  ) {
    this.data = new Float32Array(max * wide);
    this.attrs = new THREE.InstancedInterleavedBuffer(this.data, wide, 1);
    if (live) this.attrs.setUsage(THREE.DynamicDrawUsage);
    for (const [name, [at, size]] of Object.entries(names))
      g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.attrs, size, at));
  }
  send() {
    this.attrs.needsUpdate = true;
  }
}
const still = (m: THREE.Object3D, order: number) => {
  m.frustumCulled = false;
  m.renderOrder = order;
  return m;
};
const _c = new THREE.Color();

// ---------------------------------------------------------------- rings

const RING_VERT = `attribute vec4 iAt; attribute vec4 iCol; attribute vec2 iKind; varying vec2 vP; varying vec4 vCol; varying vec3 vR;
void main() { float grow = iAt.w + 0.5; vP = position.xz * grow; vCol = iCol; vR = vec3( iAt.w, iKind );
  gl_Position = projectionMatrix * modelViewMatrix * vec4( iAt.x + vP.x, iAt.y, iAt.z + vP.y, 1.0 ); }`;
const RING_FRAG = `varying vec2 vP; varying vec4 vCol; varying vec3 vR; uniform float uTime;
void main() {
  float r = length( vP ), R = vR.x, px = fwidth( r );
  if ( vR.y > 1.5 ) { float s = 1.0 - smoothstep( 0.18, 1.0, r / R ); gl_FragColor = vec4( vCol.rgb, s * s * ( 3.0 - 2.0 * s ) * vCol.a ); return; }
  if ( vR.y > 0.5 ) {
    // A filled ring: clear in the middle, so the grass and his feet still show, gathering color toward its edge.
    float in1 = clamp( ( R - r ) / px + 0.5, 0.0, 1.0 );
    float t = r / R;
    gl_FragColor = vec4( vCol.rgb, in1 * vCol.a * mix( 0.45, 2.1, t * t * t ) );
    return;
  }
  // The line: never thinner than a finger can follow, a dark edge outside and in so it holds up on white paint too.
  float w = clamp( R * 0.15, 0.17, 0.36 );
  float mid = R - w * 0.5, d = abs( r - mid ) - w * 0.5;
  float core = clamp( 0.5 - d / px, 0.0, 1.0 ), rim = clamp( 0.5 - ( d - 0.085 ) / px, 0.0, 1.0 );
  vec3 c = mix( vec3( 0.0, 0.012, 0.05 ), vCol.rgb * ( 1.12 + 0.3 * smoothstep( 0.0, w, r - mid + w * 0.5 ) ), core );
  gl_FragColor = vec4( c, max( core, rim * 0.62 ) * vCol.a );
}`;
const WALL_VERT = `attribute vec4 iAt; attribute vec4 iCol; varying vec4 vCol; varying float vUp;
void main() { vCol = iCol; vUp = position.y; vec3 p = vec3( iAt.x + position.x * iAt.w, iAt.y + position.y * 0.55, iAt.z + position.z * iAt.w ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`;
const WALL_FRAG = `varying vec4 vCol; varying float vUp; void main() { float k = 1.0 - vUp; gl_FragColor = vec4( vCol.rgb * k * k * 0.26 * vCol.a, 1.0 ); }`;

export class Rings {
  group = new THREE.Group();
  private rows: Rows;
  private walls: Rows;
  private n = 0;
  private m = 0;
  private g = quad();
  private wg = new THREE.InstancedBufferGeometry();
  constructor(shared: Shared) {
    const at = { iAt: [0, 4], iCol: [4, 4], iKind: [8, 2] } as const;
    this.rows = new Rows(this.g, 96, 10, at);
    const flat = new THREE.ShaderMaterial({
      vertexShader: RING_VERT,
      fragmentShader: RING_FRAG,
      uniforms: shared,
      transparent: true,
      depthWrite: false,
    });
    this.group.add(still(new THREE.Mesh(this.g, flat), 3));
    // A low curtain of light standing on a bright ring: it is what makes the ring look lit and not painted.
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      pos.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a));
      if (i < 28) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    this.wg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    this.wg.setIndex(idx);
    this.walls = new Rows(this.wg, 24, 8, { iAt: [0, 4], iCol: [4, 4] });
    const up = new THREE.ShaderMaterial({
      vertexShader: WALL_VERT,
      fragmentShader: WALL_FRAG,
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.group.add(still(new THREE.Mesh(this.wg, up), 4));
  }
  begin() {
    this.n = this.m = 0;
  }
  /** (Lines are drawn firmer than asked: a covered man's red ring got lost on bright grass.) x, y in yards from the left sideline and the line of scrimmage. kind 2 = the soft dark under somebody's feet. */
  add(x: number, y: number, r: number, color: number, alpha: number, kind = 0) {
    if (this.n >= this.rows.max) return;
    _c.setHex(color, THREE.SRGBColorSpace);
    const row = [
      x - HALF,
      0.06 + this.n * 0.0008,
      -y,
      r,
      _c.r,
      _c.g,
      _c.b,
      kind ? Math.min(1, alpha) : Math.min(1, alpha * 1.5),
      kind,
      0,
    ];
    this.rows.data.set(row, this.n++ * this.rows.wide);
    if (!kind && alpha >= 0.9 && r > 1 && r < 3 && this.m < this.walls.max)
      this.walls.data.set(row.slice(0, 8), this.m++ * this.walls.wide);
  }
  end() {
    this.g.instanceCount = this.n;
    this.wg.instanceCount = this.m;
    this.rows.send();
    this.walls.send();
  }
}

/** The soft dark under everything that stands still on the ground: benches, people, tents, posts. Laid once. */
export class Contact {
  mesh: THREE.Mesh;
  private g = quad();
  private rows: Rows;
  constructor(shared: Shared) {
    this.rows = new Rows(this.g, 260, 10, { iAt: [0, 4], iCol: [4, 4], iKind: [8, 2] }, false);
    this.mesh = new THREE.Mesh(
      this.g,
      new THREE.ShaderMaterial({
        vertexShader: RING_VERT,
        fragmentShader: RING_FRAG,
        uniforms: shared,
        transparent: true,
        depthWrite: false,
      }),
    );
    still(this.mesh, 2);
  }
  set(spots: readonly (readonly [x: number, z: number, r: number, dark?: number])[]) {
    const n = Math.min(spots.length, this.rows.max);
    for (let i = 0; i < n; i++) {
      const [x, z, r, dark = 0.6] = spots[i]!;
      this.rows.data.set([x, 0.03 + i * 0.0001, z, r, 0.004, 0.008, 0.03, dark, 2, 0], i * 10);
    }
    this.g.instanceCount = n;
    this.rows.send();
  }
}

/** The other towers' shadows of the men: three soft fingers from his feet, beside the sharp one of the main light. One draw for all of them. */
const CAST_VERT = `attribute vec4 iAt; attribute vec2 iTo; varying vec2 vP; varying float vA;
void main() { vec2 u = normalize( iTo ), n = vec2( - u.y, u.x ); float l = length( iTo ), t = position.x * 0.5 + 0.5; vP = vec2( t, position.z ); vA = iAt.w;
  vec2 p = iAt.xz + u * ( t * l - 0.16 ) + n * position.z * mix( 0.42, 0.74, t ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p.x, iAt.y, p.y, 1.0 ); }`;
const CAST_FRAG = `varying vec2 vP; varying float vA; void main() { float w = 1.0 - smoothstep( mix( 0.35, 0.0, vP.x ), 1.0, abs( vP.y ) ), l = smoothstep( 0.0, 0.08, vP.x ) * ( 1.0 - vP.x ); gl_FragColor = vec4( 0.004, 0.012, 0.045, w * l * ( 2.0 - l ) * vA ); }`;
const CASTS = [
  [-1.9, -1.45, 0.42],
  [2.3, 0.75, 0.34],
  [-1.7, 1.25, 0.28],
] as const;
export class Casts {
  mesh: THREE.Mesh;
  private g = quad();
  private rows: Rows;
  constructor() {
    this.rows = new Rows(this.g, 26 * CASTS.length, 6, { iAt: [0, 4], iTo: [4, 2] });
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ vertexShader: CAST_VERT, fragmentShader: CAST_FRAG, transparent: true, depthWrite: false }));
    still(this.mesh, 2);
    this.g.instanceCount = 0;
  }
  /** Everybody on the field, where he stands. */
  set(bodies: THREE.Object3D) {
    let n = 0;
    for (const o of bodies.children) {
      if (!o.visible || (o as THREE.Mesh).isMesh) continue;
      for (const [x, z, a] of CASTS) {
        if (n >= this.rows.max) break;
        this.rows.data.set([o.position.x, 0.034 + n * 0.0001, o.position.z, a, x, z], n++ * 6);
      }
    }
    this.g.instanceCount = n;
    this.rows.send();
  }
}

// ---------------------------------------------------------------- routes and lines

const LINE_VERT = `attribute vec4 iAB; attribute vec4 iCol; attribute vec3 iWay; varying vec2 vP; varying vec4 vCol; varying vec3 vWay; varying float vAcross;
void main() {
  vec2 a = iAB.xy, b = iAB.zw; float len = max( length( b - a ), 1e-4 ); vec2 u = ( b - a ) / len, n = vec2( - u.y, u.x );
  float half_ = iWay.y > 1.5 ? iWay.x : iWay.x * 0.5 + 0.34; float cap = iWay.y > 1.5 ? 0.0 : half_;
  vec2 p = mix( a - u * cap, b + u * cap, position.x * 0.5 + 0.5 ) + n * position.z * half_;
  vP = vec2( dot( p - a, u ), position.z * half_ ); vCol = iCol; vWay = vec3( iWay.xy, len ); vAcross = p.x;
  gl_Position = projectionMatrix * viewMatrix * vec4( p.x, iWay.z, p.y, 1.0 ); }`;
const LINE_FRAG = `varying vec2 vP; varying vec4 vCol; varying vec3 vWay; varying float vAcross; uniform float uTime;
void main() {
  if ( vWay.y > 1.5 ) {
    // The two lines that matter (scrimmage, line to gain): a hard bright bar, a dark edge, a soft wash of its color, and a glint that runs along it.
    float d = abs( vP.y ), px = fwidth( vP.y );
    float core = clamp( 0.5 - ( d - 0.2 ) / px, 0.0, 1.0 ) * min( 1.0, 0.4 / px ), edge = clamp( 0.5 - ( d - 0.29 ) / px, 0.0, 1.0 );
    float glint = smoothstep( 0.965, 1.0, sin( vAcross * 0.12 - uTime * 2.2 ) );
    float wash = 1.0 - d / vWay.x; wash *= wash * 0.34;
    vec3 c = mix( vCol.rgb, vec3( 0.0, 0.012, 0.05 ), edge * ( 1.0 - core ) ); c = mix( c, vCol.rgb * 1.25 + glint * 0.9, core );
    gl_FragColor = vec4( c, max( core, max( edge * 0.55, wash ) ) * vCol.a );
    return;
  }
  float w = vWay.x * 0.5, d;
  if ( vWay.y > 0.5 ) {
    // An arrowhead, solid, pointing along the line.
    float t = vP.x / vWay.z; float half_ = w * ( 1.0 - t ); d = max( ( abs( vP.y ) - half_ ) * 0.82, - vP.x );
  } else d = length( vec2( vP.x - clamp( vP.x, 0.0, vWay.z ), vP.y ) ) - w;
  float px = fwidth( vP.y ) + fwidth( vP.x ) * 0.3;
  float core = clamp( 0.5 - d / px, 0.0, 1.0 );
  bool under = vCol.a < 0.0; float rim = clamp( 0.5 - ( d - 0.13 ) / px, 0.0, 1.0 );
  gl_FragColor = under ? vec4( 0.0, 0.012, 0.05, rim * 0.78 * - vCol.a ) : vec4( vCol.rgb * 1.08, core * vCol.a );
}`;

/** Same calls as the plain ribbons in stage3d.ts, so the routes are drawn from the same lines of code. */
export class ArcadeRibbons {
  mesh: THREE.Mesh;
  /** For dashes that march the way the play is going. */
  clock = 0;
  /** Routes are up this frame (not only the two lines): the numbers under them step back. */
  busy = false;
  private g = quad();
  private rows: Rows;
  private n = 0;
  constructor(shared: Shared) {
    this.rows = new Rows(this.g, 700, 11, { iAB: [0, 4], iCol: [4, 4], iWay: [8, 3] });
    this.mesh = new THREE.Mesh(
      this.g,
      new THREE.ShaderMaterial({
        vertexShader: LINE_VERT,
        fragmentShader: LINE_FRAG,
        uniforms: shared,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    still(this.mesh, 2);
  }
  begin() {
    this.n = 0;
    this.busy = false;
  }
  private put(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    w: number,
    color: number,
    alpha: number,
    kind: number,
  ) {
    if (this.n >= this.rows.max) return;
    _c.setHex(color, THREE.SRGBColorSpace);
    this.rows.data.set(
      [x0 - HALF, -y0, x1 - HALF, -y1, _c.r, _c.g, _c.b, alpha, w, kind, 0.045 + this.n * 0.00001],
      this.n++ * 11,
    );
  }
  seg(x0: number, y0: number, x1: number, y1: number, w: number, color: number, alpha = 1) {
    this.path(
      [
        [x0, y0],
        [x1, y1],
      ],
      w,
      color,
      alpha,
    );
  }
  path(pts: [number, number][], w: number, color: number, alpha = 1, dash = 0) {
    // (Solid lines are solid: two see-through pieces would show a darker spot at every bend.)
    const a = !dash && alpha > 0.7 ? 1 : alpha;
    if (a === 1) this.busy = true;
    const pieces: [number, number, number, number][] = [];
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1] as [number, number];
      const [x1, y1] = pts[i] as [number, number];
      if (!dash) {
        pieces.push([x0, y0, x1, y1]);
        continue;
      }
      const len = Math.hypot(x1 - x0, y1 - y0) || 1;
      const at = (d: number) => [x0 + ((x1 - x0) * d) / len, y0 + ((y1 - y0) * d) / len] as const;
      for (let d = ((this.clock * 1.6) % (dash * 2)) - dash * 2; d < len; d += dash * 2) {
        const [p, q] = [Math.max(0, d), Math.min(len, d + dash * 0.9)];
        if (q > p) pieces.push([...at(p), ...at(q)]);
      }
    }
    // The dark edge of the whole line first, then the line, so a bend has no seams.
    for (const p of pieces) this.put(...p, w, color, -a, 0);
    for (const p of pieces) this.put(...p, w, color, a, 0);
  }
  arrow(x0: number, y0: number, x1: number, y1: number, size: number, color: number, alpha = 1) {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    const a = alpha > 0.7 ? 1 : alpha;
    for (const s of [-a, a])
      this.put(
        x1 - ux * size * 0.15,
        y1 - uy * size * 0.15,
        x1 + ux * size * 1.05,
        y1 + uy * size * 1.05,
        size * 1.55,
        color,
        s,
        1,
      );
  }
  /** The line of scrimmage or the line to gain, sideline to sideline. */
  across(y: number, color: number) {
    this.put(0, y, HALF * 2, y, 1.15, color, 1, 2);
  }
  end() {
    this.g.instanceCount = this.n;
    this.rows.send();
  }
  dispose() {
    this.g.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

// ---------------------------------------------------------------- sparks

/** Same calls as the plain sparks: small hard-edged glints instead of smears of light. */
export class ArcadeSparks {
  points: THREE.Points;
  private N = 900;
  private pos = new Float32Array(this.N * 3).fill(-9999);
  private look = new Float32Array(this.N * 4);
  private vel = new Float32Array(this.N * 3);
  private life = new Float32Array(this.N);
  private max = new Float32Array(this.N).fill(1);
  private grav = new Float32Array(this.N);
  private next = 0;
  private r = scatter(41);
  private g = new THREE.BufferGeometry();
  constructor(
    shared: Shared,
    private high: { value: number },
  ) {
    this.g.setAttribute(
      "position",
      new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.g.setAttribute(
      "aLook",
      new THREE.BufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage),
    );
    this.points = new THREE.Points(
      this.g,
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uHigh: high },
        vertexShader: `attribute vec4 aLook; varying vec3 vCol; varying float vSpin; uniform float uHigh;
          void main() { vCol = aLook.rgb; vSpin = fract( position.x * 3.7 + aLook.a * 9.0 ) * 1.5; vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_PointSize = clamp( aLook.a * uHigh / max( 0.5, - p.z ), 0.0, 90.0 ); }`,
        fragmentShader: `varying vec3 vCol; varying float vSpin;
          void main() { vec2 p = gl_PointCoord * 2.0 - 1.0; float s = sin( vSpin ), c = cos( vSpin ); p = abs( mat2( c, - s, s, c ) * p );
            float d = pow( p.x, 0.62 ) + pow( p.y, 0.62 ); float k = smoothstep( 1.0, 0.82, d ), glow = max( 0.0, 1.0 - length( p ) ); gl_FragColor = vec4( vCol * ( k * 2.2 + glow * glow * 0.5 ), 1.0 ); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    still(this.points, 5);
  }
  emit(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: number,
    life: number,
    grav: number,
  ) {
    const i = this.next;
    this.next = (this.next + 1) % this.N;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    _c.setHex(color, THREE.SRGBColorSpace);
    this.look.set([_c.r, _c.g, _c.b, 0.22 + this.r() * 0.3], i * 4);
    this.life[i] = this.max[i] = life;
    this.grav[i] = grav;
  }
  burst(
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
    color: number,
    life: number,
    grav: number,
  ) {
    for (let k = 0; k < count; k++) {
      const a = this.r() * Math.PI * 2;
      const u = this.r() * 2 - 1;
      const q = Math.sqrt(1 - u * u);
      const sp = speed * (0.45 + this.r() * 0.75);
      this.emit(
        x,
        y,
        z,
        Math.cos(a) * q * sp,
        u * sp,
        Math.sin(a) * q * sp,
        color,
        life * (0.6 + this.r() * 0.6),
        grav,
      );
    }
  }
  step(dt: number) {
    const drag = 1 - Math.min(0.9, dt * 1.6);
    for (let i = 0; i < this.N; i++) {
      const l = this.life[i] as number;
      if (l <= 0) continue;
      const nl = (this.life[i] = l - dt);
      const o = i * 3;
      if (nl <= 0) {
        this.pos[o + 1] = -9999;
        this.look[i * 4 + 3] = 0;
        continue;
      }
      this.vel[o + 1] = this.vel[o + 1]! - this.grav[i]! * dt;
      for (let k = 0; k < 3; k++) {
        this.vel[o + k] = this.vel[o + k]! * drag;
        this.pos[o + k] = this.pos[o + k]! + this.vel[o + k]! * dt;
      }
      // They shrink away; they don't fade.
      if (nl < this.max[i]! * 0.5)
        this.look[i * 4 + 3] = this.look[i * 4 + 3]! * (1 - Math.min(0.5, dt * 5));
    }
    (this.g.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.g.getAttribute("aLook") as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------------------------------------------------------------- confetti, dust and clods

const CONFETTI_VERT = `attribute vec4 iAt; attribute vec4 iVel; attribute vec3 iCol; varying vec3 vCol; uniform float uTime; uniform float uClear;
void main() {
  float t = uTime - iAt.w, s = iVel.w; float on = step( 0.0, t ) * smoothstep( 7.5, 6.6, t );
  vec3 p = iAt.xyz + iVel.xyz * ( 1.0 - exp( - 1.9 * t ) ) / 1.9; p.y -= 2.9 * max( 0.0, t - 0.25 ) * ( 0.75 + 0.5 * fract( s * 7.0 ) );
  p.x += sin( t * 2.4 + s * 40.0 ) * 0.5; p.z += cos( t * 1.9 + s * 60.0 ) * 0.5;
  float down = step( p.y, 0.05 ); p.y = max( p.y, 0.05 + s * 0.02 );
  float a = ( t * ( 5.0 + 4.0 * fract( s * 13.0 ) ) + s * 30.0 ) * ( 1.0 - down ), b = s * 6.28 + t * 1.7 * ( 1.0 - down );
  vec3 q = vec3( position.x * 0.17, 0.0, position.z * 0.11 );
  q = vec3( q.x, q.z * sin( a ), q.z * cos( a ) ); q = vec3( q.x * cos( b ) + q.z * sin( b ), q.y, - q.x * sin( b ) + q.z * cos( b ) );
  vCol = iCol * mix( 0.62, 1.35, abs( cos( a ) ) );
  // (Right in front of the lens a scrap would hide the man it is thrown for.)
  on *= smoothstep( 2.0, 6.0, distance( p, cameraPosition ) );
  // (Men who celebrate together: most of what is between them and the lens is not there, what comes down behind them is.)
  on *= mix( 1.0, smoothstep( uClear - 0.4, uClear + 0.6, distance( p, cameraPosition ) ), step( fract( s * 17.0 ), 0.85 ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p + q * on * ( 1.0 + 0.6 * fract( s * 5.0 ) ), 1.0 ); }`;
const PUFF_VERT = `attribute vec4 iAt; attribute vec4 iVel; attribute vec4 iCol; attribute vec3 iLife; varying vec2 vP; varying vec4 vCol; varying float vKind; uniform float uTime;
void main() {
  float t = uTime - iAt.w, k = clamp( t / iLife.x, 0.0, 1.0 ); float on = step( 0.0, t ) * step( t, iLife.x );
  vec3 p = iAt.xyz + iVel.xyz * ( iLife.z > 0.5 ? t : ( 1.0 - exp( - 4.0 * t ) ) / 4.0 ); if ( iLife.z > 0.5 ) p.y = abs( p.y - 9.0 * t * t );
  float size = iLife.y * ( iLife.z > 0.5 ? 1.0 - k * k : ( 0.35 + 0.65 * smoothstep( 0.0, 0.3, k ) ) * ( 1.0 - smoothstep( 0.45, 1.0, k ) ) ) * on;
  float a = iVel.w * 6.28 + ( iLife.z > 0.5 ? t * 9.0 : t * 0.8 ); vP = position.xz; vCol = vec4( iCol.rgb, iCol.a ); vKind = iLife.z;
  vec2 c = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * position.xz * size; vec4 v = viewMatrix * vec4( p, 1.0 ); v.xy += c; gl_Position = projectionMatrix * v; }`;
const PUFF_FRAG = `varying vec2 vP; varying vec4 vCol; varying float vKind;
void main() {
  if ( vKind > 0.5 ) { if ( abs( vP.x ) + abs( vP.y ) * 1.4 > 0.9 ) discard; gl_FragColor = vec4( vCol.rgb * ( vP.y > 0.0 ? 1.15 : 0.7 ), 1.0 ); return; }
  // A cartoon puff: three round lumps, one light side, one hard step to the shade.
  float d = min( length( vP - vec2( 0.0, 0.16 ) ) - 0.62, min( length( vP - vec2( - 0.44, - 0.2 ) ) - 0.44, length( vP - vec2( 0.42, - 0.24 ) ) - 0.47 ) );
  float px = fwidth( d ); float a = clamp( 0.5 - d / px, 0.0, 1.0 ); if ( a < 0.01 ) discard;
  gl_FragColor = vec4( mix( vCol.rgb, vCol.rgb * vec3( 0.55, 0.72, 0.8 ), smoothstep( - 0.02, 0.02, - 0.12 - vP.y + vP.x * 0.35 ) ), a * vCol.a ); }`;

/**
 * The arcade's dust: a soft ball of it that comes up small, grows as it rises and is gone, with no edge anywhere (the cartoon puff above hung there as three
 * flat circles with a line through them, seen from near by). The light on it stays above, however it turns. Clods are the ones above.
 */
const SOFT_VERT = `attribute vec4 iAt; attribute vec4 iVel; attribute vec4 iCol; attribute vec3 iLife; varying vec2 vP; varying vec2 vUp; varying vec4 vCol; varying float vKind; varying float vSeed; uniform float uTime;
void main() {
  float clod = step( 0.5, iLife.z ), long1 = iLife.x * mix( 1.45, 1.0, clod );
  float t = uTime - iAt.w, k = clamp( t / long1, 0.0, 1.0 ); float on = step( 0.0, t ) * step( t, long1 );
  vec3 p = iAt.xyz + iVel.xyz * ( clod > 0.5 ? t : ( 1.0 - exp( - 4.0 * t ) ) / 4.0 ); if ( clod > 0.5 ) p.y = abs( p.y - 9.0 * t * t ); else p.y += iLife.y * ( 0.3 + 0.9 * k );
  float size = iLife.y * ( clod > 0.5 ? 1.0 - k * k : 0.55 + 1.0 * sqrt( k ) ) * on;
  float a = iVel.w * 6.28 + ( clod > 0.5 ? t * 9.0 : t * 0.5 ); vP = position.xz; vKind = clod; vSeed = iVel.w * 40.0;
  vec4 v = viewMatrix * vec4( p, 1.0 );
  // (Thick at once, thinner all the way; and one right before the lens is not there.)
  vCol = vec4( iCol.rgb, iCol.a * ( clod > 0.5 ? 1.0 : smoothstep( 0.0, 0.1, k ) * ( 1.0 - k ) * smoothstep( 1.0, 3.0, - v.z ) ) );
  vUp = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * position.xz; v.xy += vUp * size; gl_Position = projectionMatrix * v; }`;
const SOFT_FRAG = `varying vec2 vP; varying vec2 vUp; varying vec4 vCol; varying float vKind; varying float vSeed;
float lump( vec2 at, float r ) { vec2 d = ( vP - at ) / r; return exp( - dot( d, d ) * 2.2 ); }
void main() {
  if ( vKind > 0.5 ) { if ( abs( vP.x ) + abs( vP.y ) * 1.4 > 0.9 ) discard; gl_FragColor = vec4( vCol.rgb * ( vP.y > 0.0 ? 1.15 : 0.7 ), 1.0 ); return; }
  float f = lump( vec2( 0.02, 0.2 ), 0.5 ) + 0.85 * lump( vec2( - 0.36, - 0.16 ), 0.42 ) + 0.85 * lump( vec2( 0.36, - 0.2 ), 0.44 );
  f += 0.1 * sin( vP.x * 6.0 + vSeed ) * sin( vP.y * 5.0 + vSeed * 1.7 );
  float a = smoothstep( 0.1, 0.85, f ) * smoothstep( 1.0, 0.62, length( vP ) ) * vCol.a; if ( a < 0.01 ) discard;
  gl_FragColor = vec4( vCol.rgb * mix( vec3( 0.74, 0.78, 0.86 ), vec3( 1.06 ), smoothstep( - 0.6, 0.55, vUp.y ) ), a ); }`;

export class Party {
  group = new THREE.Group();
  private cg = quad();
  private pg = quad();
  private paper: Rows;
  private puffs: Rows;
  private nc = 0;
  private np = 0;
  private r = scatter(9);
  /** Nothing in the air: nothing drawn. */
  private until = [-1, -1];
  private meshes: THREE.Mesh[];
  constructor(shared: Shared) {
    this.paper = new Rows(this.cg, 520, 11, { iAt: [0, 4], iVel: [4, 4], iCol: [8, 3] });
    this.puffs = new Rows(this.pg, 160, 15, {
      iAt: [0, 4],
      iVel: [4, 4],
      iCol: [8, 4],
      iLife: [12, 3],
    });
    this.paper.data.fill(-999);
    this.puffs.data.fill(-999);
    const c = new THREE.Mesh(
      this.cg,
      new THREE.ShaderMaterial({
        vertexShader: CONFETTI_VERT,
        fragmentShader: "varying vec3 vCol; void main() { gl_FragColor = vec4( vCol, 1.0 ); }",
        uniforms: shared,
        side: THREE.DoubleSide,
      }),
    );
    const p = new THREE.Mesh(
      this.pg,
      new THREE.ShaderMaterial({
        vertexShader: arcadeOn() ? SOFT_VERT : PUFF_VERT,
        fragmentShader: arcadeOn() ? SOFT_FRAG : PUFF_FRAG,
        uniforms: shared,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    this.meshes = [still(c, 0) as THREE.Mesh, still(p, 4) as THREE.Mesh];
    this.group.add(...this.meshes);
  }
  /** `count` bits of paper thrown from x, y, z (scene yards) toward vx, vy, vz, `wide` apart, over `over` seconds. */
  confetti(
    now: number,
    count: number,
    at: readonly [number, number, number],
    vel: readonly [number, number, number],
    wide: number,
    colors: readonly THREE.Color[],
    over = 0.25,
    spread = 5,
  ) {
    const r = this.r;
    for (let i = 0; i < count; i++) {
      const c = colors[Math.floor(r() * colors.length)]!;
      const j = () => (r() - 0.5) * 2;
      this.paper.data.set(
        [
          at[0] + j() * wide,
          at[1] + j() * wide * 0.25,
          at[2] + j() * wide,
          now + r() * over,
          vel[0] + j() * spread,
          vel[1] + j() * spread * 0.8,
          vel[2] + j() * spread,
          r(),
          c.r,
          c.g,
          c.b,
        ],
        this.nc * 11,
      );
      this.nc = (this.nc + 1) % this.paper.max;
    }
    this.until[0] = now + over + 7.6;
    this.paper.send();
  }
  /** Dust off the grass, and clods of it when `clods` is more than zero. */
  dust(
    now: number,
    x: number,
    z: number,
    count: number,
    size: number,
    clods = 0,
    way: readonly [number, number] = [0, 0],
    tint = 0xf3e3b4,
    high = 0,
  ) {
    const r = this.r;
    for (let i = 0; i < count + clods; i++) {
      const clod = i >= count;
      const a = r() * Math.PI * 2;
      const sp = (clod ? 2.2 : 3) * size * (0.5 + r());
      _c.setHex(clod ? (r() > 0.4 ? 0x3fbf52 : 0x8a5a2c) : tint, THREE.SRGBColorSpace);
      this.puffs.data.set(
        [
          x + Math.cos(a) * 0.3,
          clod ? 0.1 : high || 0.3,
          z + Math.sin(a) * 0.3,
          now + r() * 0.05,
          Math.cos(a) * sp + way[0],
          clod ? 3.5 + r() * 4 : 0.6 + r() * 1.1,
          Math.sin(a) * sp + way[1],
          r(),
          _c.r,
          _c.g,
          _c.b,
          high ? 0.3 : 0.82,
          clod ? 0.6 + r() * 0.25 : 0.4 + r() * 0.25,
          clod ? 0.09 + r() * 0.09 : size * (0.26 + r() * 0.24),
          clod ? 1 : 0,
        ],
        this.np * 15,
      );
      this.np = (this.np + 1) % this.puffs.max;
    }
    this.until[1] = now + 1;
    this.puffs.send();
  }
  tick(now: number) {
    this.meshes.forEach((m, i) => (m.visible = now < this.until[i]!));
  }
}
