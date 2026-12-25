/**
 * Arcade football, what hangs in the air: the towers' beams, the halo and star round every bank of lamps, low mist over the
 * far grass, smoke in the corner tunnels, and rain or snow. All of it moves by itself in the shader; five draws at the most.
 */
import * as THREE from "three";

import type { Shared } from "./arcade-marks";
import { scatter } from "./arcade-paint";

type Three = readonly [number, number, number];

const BEAM_VERT = `attribute vec4 iTip, iDir, iCol; varying float vDown, vRound; varying vec3 vN, vV; varying vec3 vCol;
void main() { vec3 d = normalize( iDir.xyz ), s = normalize( cross( d, abs( d.y ) > 0.95 ? vec3( 1.0, 0.0, 0.0 ) : vec3( 0.0, 1.0, 0.0 ) ) ), u = cross( s, d ); float k = position.y;
  vec3 side = s * position.x + u * position.z; vec4 v = modelViewMatrix * vec4( iTip.xyz + d * iTip.w * k + side * ( 3.4 + iDir.w * k ), 1.0 );
  vDown = k; vRound = atan( position.z, position.x ) + iTip.x; vN = normalMatrix * side; vV = - v.xyz; vCol = iCol.rgb * iCol.a; gl_Position = projectionMatrix * v; }`;
// Brightest at the lamps, still there at the grass, broken into shafts by the mist it goes through.
const BEAM_FRAG = `varying float vDown, vRound; varying vec3 vN, vV, vCol; uniform float uTime;
void main() { float e = abs( dot( vN, vV ) ) / max( 1e-4, length( vN ) * length( vV ) ); float k = clamp( 1.0 - vDown, 0.0, 1.0 );
  float shafts = 0.62 + 0.38 * sin( vRound * 5.0 + uTime * 0.13 ) * sin( vRound * 9.0 - uTime * 0.09 + 1.0 ), drift = 0.8 + 0.2 * sin( vDown * 13.0 - uTime * 0.35 + vRound * 2.0 );
  gl_FragColor = vec4( vCol * ( k * k * 0.7 + 0.5 * k + 0.3 ) * smoothstep( 1.0, 0.8, vDown ) * smoothstep( 0.05, 0.95, e ) * shafts * drift * smoothstep( 12.0, 70.0, vV.z ), 1.0 ); }`;
const HALO_VERT =
  "attribute vec3 iAt; varying vec2 vP; uniform float uSize; void main() { vP = position.xy; vec4 v = modelViewMatrix * vec4( iAt, 1.0 ); v.xyz *= 0.97; v.xy += position.xy * vec2( 46.0, 34.0 ) * uSize; gl_Position = projectionMatrix * v; }";
const HALO_FRAG = `varying vec2 vP; uniform float uHalo; uniform vec3 uLampCol;
void main() { float r = length( vP ), k = max( 0.0, 1.0 - r ); float ray = exp( - abs( vP.y ) * 34.0 ) * ( 1.0 - abs( vP.x ) ) + 0.55 * ( exp( - abs( vP.y - vP.x * 0.62 ) * 30.0 ) + exp( - abs( vP.y + vP.x * 0.62 ) * 30.0 ) ) * k;
  gl_FragColor = vec4( uLampCol * vec3( 1.0, 0.9, 0.76 ) * ( k * k * k * 0.95 + 0.16 * k + max( 0.0, ray ) * k * 0.5 ) * uHalo, 1.0 ); }`;
const MIST_VERT = `attribute vec4 iAt; attribute vec4 iKind; varying vec2 vP; varying float vA; varying vec4 vK; uniform float uTime;
void main() { vP = position.xy; vK = iKind; vec3 p = iAt.xyz; p.x += sin( uTime * 0.05 + iKind.w * 9.0 ) * 6.0 * iKind.x; vec4 v = modelViewMatrix * vec4( p, 1.0 );
  // Never between you and the play: it only begins well past it.
  vA = smoothstep( iKind.x > 0.5 ? 34.0 : 14.0, iKind.x > 0.5 ? 72.0 : 26.0, - v.z ); v.xy += position.xy * vec2( iAt.w, iKind.y ); gl_Position = projectionMatrix * v; }`;
const MIST_FRAG = `varying vec2 vP; varying float vA; varying vec4 vK; uniform float uTime, uMist; uniform vec3 uMistCol, uSmoke;
float w( vec2 p ) { return sin( p.x * 2.1 + sin( p.y * 1.7 + uTime * 0.21 ) * 1.3 + uTime * 0.12 ) * sin( p.y * 2.6 - uTime * 0.16 + sin( p.x * 1.3 ) ); }
void main() { float s = smoothstep( 1.0, 0.1, length( vP ) ); float n = 0.6 + 0.4 * w( vP * vec2( 3.0, 1.4 ) + vK.w * 17.0 ); gl_FragColor = vec4( mix( uSmoke, uMistCol, step( 0.5, vK.x ) ), s * s * n * vK.z * vA * ( vK.x > 0.5 ? uMist : 1.0 ) ); }`;
// Rain and snow live in a box that travels with the camera and wraps round on itself, so there are only ever a few hundred.
const FALL_VERT = `attribute vec4 iAt; varying vec2 vP; varying float vA; uniform float uTime, uSnow;
void main() { vec3 box = vec3( 46.0, 24.0, 46.0 ); float speed = mix( 34.0, 3.4, uSnow ) * ( 0.8 + 0.4 * iAt.w ); vec3 p = iAt.xyz * box; p.y -= uTime * speed; p.x += uTime * mix( 3.0, 1.2, uSnow ) + uSnow * sin( uTime * 0.9 + iAt.w * 40.0 ) * 0.9;
  vec3 mid = cameraPosition + vec3( - viewMatrix[ 0 ][ 2 ], 0.0, - viewMatrix[ 2 ][ 2 ] ) * 24.0; p = mod( p - mid, box ) - box * 0.5 + mid; vP = position.xy;
  vec4 v = viewMatrix * vec4( p, 1.0 ); vA = smoothstep( 3.0, 9.0, - v.z ) * smoothstep( 46.0, 26.0, - v.z ); v.xy += position.xy * mix( vec2( 0.016, 0.62 ), vec2( 0.075 + 0.05 * iAt.w ), uSnow ); gl_Position = projectionMatrix * v; }`;
const FALL_FRAG =
  "varying vec2 vP; varying float vA; uniform float uSnow; uniform vec3 uLampCol; void main() { float a = uSnow > 0.5 ? smoothstep( 1.0, 0.45, length( vP ) ) * 0.85 : ( 1.0 - abs( vP.x ) ) * ( 1.0 - vP.y * vP.y ) * 0.3; gl_FragColor = vec4( mix( vec3( 0.62, 0.74, 0.95 ), vec3( 0.95, 0.97, 1.0 ), uSnow ) * ( 0.5 + 0.5 * uLampCol ), a * vA ); }";

const plate = () => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
};
export interface AirLook {
  beam: number;
  halo: number;
  mist: number;
  mistCol: THREE.Color;
  smoke: THREE.Color;
  lamp: THREE.Color;
  /** What color the beams are. */
  tint: THREE.Color;
  fall: "rain" | "snow" | null;
}

export class Air {
  group = new THREE.Group();
  private u = {
    uSize: { value: 1 },
    uHalo: { value: 1 },
    uMist: { value: 1 },
    uMistCol: { value: new THREE.Color() },
    uSmoke: { value: new THREE.Color() },
    uLampCol: { value: new THREE.Color(1, 1, 1) },
    uSnow: { value: 0 },
  };
  private beams: THREE.Mesh;
  private halos: THREE.Mesh;
  private mist: THREE.Mesh;
  private fall: THREE.Mesh;
  private rows = {
    tip: new Float32Array(12 * 4),
    dir: new Float32Array(12 * 4),
    col: new Float32Array(12 * 4),
  };
  private n = 0;
  private look: AirLook | null = null;
  private lvl = 0;
  constructor(
    shared: Shared,
    private rim: { y: number },
  ) {
    const add = (
      g: THREE.BufferGeometry,
      vertexShader: string,
      fragmentShader: string,
      order: number,
      o: THREE.ShaderMaterialParameters = {},
    ) => {
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms: { ...shared, ...this.u },
          transparent: true,
          depthWrite: false,
          ...o,
        }),
      );
      m.frustumCulled = false;
      m.renderOrder = order;
      this.group.add(m);
      return m;
    };
    const cone = new THREE.InstancedBufferGeometry();
    const [pos, idx]: [number[], number[]] = [[], []];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      pos.push(Math.cos(a), 0, Math.sin(a), Math.cos(a), 1, Math.sin(a));
      if (i < 16) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    cone.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    cone.setIndex(idx);
    for (const [k, a] of [
      ["iTip", this.rows.tip],
      ["iDir", this.rows.dir],
      ["iCol", this.rows.col],
    ] as const)
      cone.setAttribute(
        k,
        new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage),
      );
    // (One side of each cone is enough: it is light, and half the dots.)
    this.beams = add(cone, BEAM_VERT, BEAM_FRAG, 8, {
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
    });
    this.halos = add(plate(), HALO_VERT, HALO_FRAG, 8, { blending: THREE.AdditiveBlending });
    this.mist = add(plate(), MIST_VERT, MIST_FRAG, 7);
    const f = plate();
    const r = scatter(31);
    f.setAttribute(
      "iAt",
      new THREE.InstancedBufferAttribute(
        Float32Array.from({ length: 520 * 4 }, () => r()),
        4,
      ),
    );
    f.instanceCount = 520;
    this.fall = add(f, FALL_VERT, FALL_FRAG, 9);
  }
  /** Where the lamps are, and where smoke comes out of the corners. */
  place(lamps: readonly Three[], tunnels: readonly Three[]) {
    this.n = lamps.length;
    lamps.forEach(([x, y, z], i) => {
      const to = new THREE.Vector3(x * -0.12 - x, -y, -50 + (z + 50) * 0.3 - z);
      this.rows.tip.set([x, y, z, to.length() * 1.04], i * 4);
      to.normalize();
      this.rows.dir.set([to.x, to.y, to.z, 17], i * 4);
    });
    const h = this.halos.geometry as THREE.InstancedBufferGeometry;
    h.setAttribute(
      "iAt",
      new THREE.InstancedBufferAttribute(
        new Float32Array(lamps.flatMap(([x, y, z]) => [x, y + 1.5, z])),
        3,
      ),
    );
    h.instanceCount = lamps.length;
    const r = scatter(6);
    const [at, kind]: [number[], number[]] = [[], []];
    for (let i = 0; i < 12; i++) {
      at.push((r() - 0.5) * 50, 1 + r() * 1.8, 6 - (i / 11) * 112, 17 + r() * 10);
      kind.push(1, 2.4 + r() * 2.2, 0.42 + r() * 0.2, r());
    }
    for (const [x, y, z] of tunnels)
      for (let k = 0; k < 2; k++) {
        at.push(x * (1 - k * 0.05), y + 1.2 + k * 0.5, z + (z < -50 ? 1.5 : -1.5) * k, 4.2 - k);
        kind.push(0, 2.4 - k * 0.5, 0.34, r());
      }
    const m = this.mist.geometry as THREE.InstancedBufferGeometry;
    m.setAttribute("iAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    m.setAttribute("iKind", new THREE.InstancedBufferAttribute(new Float32Array(kind), 4));
    m.instanceCount = at.length / 4;
  }
  set(l: AirLook) {
    this.look = l;
    this.u.uHalo.value = l.halo;
    this.u.uMist.value = l.mist;
    this.u.uMistCol.value.copy(l.mistCol);
    this.u.uSmoke.value.copy(l.smoke);
    this.u.uLampCol.value.copy(l.lamp);
    this.u.uSnow.value = l.fall === "snow" ? 1 : 0;
    this.show();
  }
  /** Beams go first when a phone struggles, then the mist and half the rain. */
  level(n: number) {
    this.lvl = n;
    this.show();
  }
  private show() {
    this.beams.visible = this.lvl < 2 && (this.look?.beam ?? 0) > 0.05;
    this.mist.visible = this.lvl < 3;
    this.fall.visible = !!this.look?.fall && this.lvl < 3;
    (this.fall.geometry as THREE.InstancedBufferGeometry).instanceCount = this.lvl > 1 ? 260 : 520;
  }
  /** Searchlights on the rim: slow and faint between plays, fast and bright on a big one. */
  tick(clock: number, hype: number, home: THREE.Color) {
    const { tip, dir, col } = this.rows;
    const l = this.look;
    if (!this.beams.visible || !l) return;
    for (let i = 0; i < 4; i++) {
      const [sx, sz, at] = [i % 2 ? 1 : -1, i < 2 ? -1 : 1, (this.n + i) * 4];
      const a = clock * (0.35 + hype * 1.3) + i * 1.7;
      tip.set([sx * 60, this.rim.y + 4, -50 + sz * 62, 150], at);
      dir.set([Math.sin(a) * 0.55 - sx * 0.25, 1, Math.cos(a * 0.8) * 0.5 - sz * 0.15, 11], at);
      const c = i % 2 ? home : l.tint;
      col.set(
        [c.r * 0.75 + 0.25, c.g * 0.75 + 0.25, c.b * 0.75 + 0.25, (0.2 + hype * 0.35) * l.beam],
        at,
      );
    }
    for (let i = 0; i < this.n; i++)
      col.set(
        [l.tint.r, l.tint.g, l.tint.b, (0.5 + hype * 0.16) * l.beam * (this.n > 5 ? 0.75 : 1.2)],
        i * 4,
      );
    const g = this.beams.geometry as THREE.InstancedBufferGeometry;
    g.instanceCount = this.n + 4;
    for (const k of ["iTip", "iDir", "iCol"])
      (g.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
  }
}
