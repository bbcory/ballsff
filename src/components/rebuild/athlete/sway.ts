/**
 * Cloth and hair that come along a moment later ("velocity skinning", Rohmer and others 2021, arXiv 2104.04934): the hems of shorts and shirts, long
 * hair and chains are drawn a little behind where the body has got to, swing past once when it stops, and settle. No physics: four joints (hips, both
 * thighs, head) are watched from picture to picture, how fast they go and turn is smoothed with a spring, and the paint's own corners are moved by it
 * on the graphics chip. No more draws and no more triangles. Looks only: nothing reads it back, and the shadow stays the body's own.
 *
 * The switch: `SWAY.value` (0 = off, at once). Nothing at all is added to a man made while it is 0, with the arcade look off, or on the light build.
 */
import * as THREE from "three";
import { K } from "./arcade";
import { BI } from "./athlete";

/** How much of it is drawn. 0 turns it off. */
export const SWAY = { value: 1 };

/** The joints that are watched, in the order of the corner's four numbers. */
const ON = [BI.hips, BI.thighp, BI.thighn, BI.head] as const;
/** The farthest any corner goes (in heights), and the speed (heights a second) that takes it three quarters of the way there. */
const FAR = 0.08;
const FULL = 1.7;
/** The spring: how fast it follows (a second), and how soon it stops swinging (1 = never swings past). */
const QUICK = 15;
const CALM = 0.42;
/** Nobody goes or turns faster than this (heights, radians a second): more is a jump of the game's, not cloth. */
const MOST = 5;
const TURN = 13;

const smooth = (t: number) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
/** Shirts that hang outside the shorts (park/clothes/wear.ts KINDS: hoodie, tee, tank, jacket, vest, long sleeves, polo, zipped, puffer) and how loose. */
const LOOSE: Record<number, number> = { 30: 0.4, 33: 0.75, 38: 0.75, 40: 0.4, 41: 0.6, 46: 0.6, 47: 0.6, 48: 0.45, 49: 0.25 };
/** Tops with a hood or a high collar: long hair is tucked in under them, and stays there. */
const HOODED = new Set([30, 40, 48, 49]);
const [SHORTS, LONGS, CHAIN] = [34, 43, 35];

/**
 * How loose a corner is and what it hangs from: 0…1 for hips, right thigh, left thigh, head. `kind` = what it is painted as, `r` = its place on the
 * resting man (heights), `p` = its place on him (hair has no resting place). Skin, face, hands, shoes, socks and whatever is not named here: nothing.
 */
export function looseness(kind: number, rx: number, ry: number, py: number, out: [number, number, number, number]): void {
  out[0] = out[1] = out[2] = out[3] = 0;
  if (kind === K.shorts || kind === SHORTS || kind === LONGS) {
    // Tied at the waist, free at the hem.
    const t = smooth((0.53 - ry) / (kind === LONGS ? 0.25 : 0.15)), left = smooth((0.02 - rx) / 0.04);
    out[1] = 0.8 * t * (1 - left);
    out[2] = 0.8 * t * left;
  } else if (kind === K.kit) {
    // Tucked in: it only gives a little, over the belly and the small of his back.
    if (Math.abs(rx) < 0.13) out[0] = 0.2 * smooth((ry - 0.61) / 0.05) * smooth((0.74 - ry) / 0.1);
  } else if (LOOSE[kind]) {
    if (Math.abs(rx) < 0.14) out[0] = LOOSE[kind]! * smooth((0.68 - ry) / 0.15);
  } else if (kind === CHAIN) out[0] = 0.5 * smooth((0.8 - ry) / 0.1);
  else if (kind === K.hair) out[3] = smooth((0.925 - py) / 0.11);
}

const HEAD = /* glsl */ `
attribute vec4 aSway; uniform vec3 uSway[ 16 ]; uniform float uSwayK; uniform float uSwayH;
`;
/** After the bones have moved the corner (`skinned`: where it is in the scene). */
const MOVE = /* glsl */ `
#include <skinning_vertex>
#ifdef USE_SKINNING
{
  float loose = ( aSway.x + aSway.y + aSway.z + aSway.w ) * uSwayK;
  if ( loose > 0.004 ) {
    vec3 at = skinned.xyz, v = vec3( 0.0 ), down = vec3( 0.0 ), away = vec3( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      vec3 arm = at - uSway[ i * 4 ], d = uSway[ i * 4 + 3 ];
      v += aSway[ i ] * ( uSway[ i * 4 + 1 ] + cross( uSway[ i * 4 + 2 ], arm ) );
      down += aSway[ i ] * d;
      away += aSway[ i ] * ( arm - d * dot( arm, d ) );
    }
    v *= uSwayK / loose;
    float fast = length( v );
    if ( fast > 0.0001 ) {
      // (Standing about moves nothing; the faster he goes the less more is.)
      float x = fast * fast / ( fast + 0.12 );
      vec3 d = v * ( ${FAR} * uSwayH * tanh( x / ${FULL} ) * loose / fast );
      // Not into him: what is in front lies on him, what is behind stands off. (Round the leg or the neck it hangs about, not by the way the corner
      // faces: a hem has an inside too, and the two would part.)
      away /= max( 0.0001, length( away ) );
      d -= away * min( dot( d, away ), 0.0 ) * 0.97;
      // And no longer than it is sewn, nor pushed up far.
      down = normalize( down );
      float hangs = dot( d, down );
      d -= down * hangs * ( hangs > 0.0 ? 0.8 : 0.45 );
      // (A leg of his shorts has an inside a finger's breadth from its outside: the farther it goes the more it is kept from showing through.)
      d += away * dot( normalize( mat3( modelMatrix ) * objectNormal ), away ) * length( d ) * 0.07 * ( 1.0 - step( 0.004, aSway.w ) );
      transformed += ( bindMatrixInverse * vec4( d, 0.0 ) ).xyz;
    }
  }
}
#endif
`;

const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _w = new THREE.Vector3();
const _l = new THREE.Vector3();

/** One joint: where it was, and how what hangs from it lags (against the way it goes, in heights and radians a second). */
class Joint {
  readonly at = new THREE.Vector3();
  readonly go = new THREE.Vector3();
  readonly turn = new THREE.Vector3();
  /** The way what is on it hangs: down his leg or his back, and hair straight down. */
  readonly down = new THREE.Vector3(0, -1, 0);
  private readonly q = new THREE.Quaternion();
  private readonly dGo = new THREE.Vector3();
  private readonly dTurn = new THREE.Vector3();
  constructor(private readonly bone: THREE.Object3D, private readonly own: boolean) {}
  look(): void {
    this.bone.updateWorldMatrix(true, false);
    this.bone.matrixWorld.decompose(_p, _q, _s);
    if (this.own) this.down.set(0, -1, 0).applyQuaternion(_q);
  }
  /** Put down here: it hangs still. */
  rest(): void {
    this.look();
    this.at.copy(_p);
    this.q.copy(_q);
    for (const v of [this.go, this.turn, this.dGo, this.dTurn]) v.set(0, 0, 0);
  }
  /** Whether it got here by moving (and not by being put here), in `dt`. */
  walked(dt: number, H: number): boolean {
    this.look();
    return _p.distanceTo(this.at) < (0.12 + 9 * dt) * H && this.q.angleTo(_q) < 0.7 + 18 * dt;
  }
  step(dt: number, H: number): void {
    this.look();
    _l.copy(_p).sub(this.at).divideScalar(-dt * H).clampLength(0, MOST);
    this.at.copy(_p);
    // (The way round from the last picture to this one, the short way.)
    this.q.invert().premultiply(_q);
    const s = Math.hypot(this.q.x, this.q.y, this.q.z), a = 2 * Math.atan2(s, Math.abs(this.q.w));
    _w.set(this.q.x, this.q.y, this.q.z).multiplyScalar(s > 1e-7 ? ((this.q.w < 0 ? 1 : -1) * a) / (s * dt) : 0).clampLength(0, TURN);
    this.q.copy(_q);
    follow(this.go, this.dGo, _l, dt);
    follow(this.turn, this.dTurn, _w, dt);
  }
}
/** A swinging spring on its way to `to`, worked out exactly: the same at 30, 60 and 120 pictures a second. */
function follow(x: THREE.Vector3, dx: THREE.Vector3, to: THREE.Vector3, dt: number): void {
  const w = QUICK * Math.sqrt(1 - CALM * CALM), e = Math.exp(-QUICK * CALM * dt), c = Math.cos(w * dt), s = Math.sin(w * dt);
  for (const k of ["x", "y", "z"] as const) {
    const a = x[k] - to[k], b = (dx[k] + QUICK * CALM * a) / w;
    x[k] = to[k] + e * (a * c + b * s);
    dx[k] = e * ((b * w - QUICK * CALM * a) * c - (a * w + QUICK * CALM * b) * s);
  }
}

export class Sway {
  private readonly joints: Joint[];
  /** For the paint: of each joint its place, how it lags, how it lags in turning, which way it hangs (scene, feet or whatever the scene is in). */
  readonly out: THREE.Vector3[] = Array.from({ length: 16 }, () => new THREE.Vector3());
  private fresh = true;
  constructor(bones: readonly THREE.Object3D[], readonly H: number) {
    this.joints = ON.map((i) => new Joint(bones[i]!, i !== BI.head));
  }
  /** Once a picture, when his pose is done. `cut`: the picture before had nothing to do with this one. */
  step(dt: number, cut = false): void {
    if (!SWAY.value) return void (this.fresh = true);
    // (No time has gone by: it hangs as it hung.)
    if (dt < 1e-4 && !cut && !this.fresh) return;
    if (cut || this.fresh || !this.joints.every((j) => j.walked(dt, this.H))) for (const j of this.joints) j.rest();
    else for (const j of this.joints) j.step(dt, this.H);
    this.fresh = false;
    this.joints.forEach((j, i) => {
      this.out[i * 4]!.copy(j.at);
      this.out[i * 4 + 1]!.copy(j.go);
      this.out[i * 4 + 2]!.copy(j.turn).divideScalar(this.H);
      this.out[i * 4 + 3]!.copy(j.down);
    });
  }
}

/** Puts it on the man under `root` (made by arcade.ts, not drawn yet). Null: he has nothing that hangs, or it is switched off. */
export function sway(root: THREE.Object3D): Sway | null {
  if (!SWAY.value) return null;
  let mesh: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh && ((o as THREE.Mesh).material as THREE.Material).userData["paint"]) mesh = o as THREE.SkinnedMesh;
  });
  if (!mesh) return null;
  const { geometry: g, material, skeleton } = mesh as THREE.SkinnedMesh;
  const [k, r, p] = [g.getAttribute("aK"), g.getAttribute("aR"), g.getAttribute("position")];
  if (!k || !r) return null;
  const a = new Uint8Array(p.count * 4), w: [number, number, number, number] = [0, 0, 0, 0];
  let hooded = false;
  for (let i = 0; i < p.count && !hooded; i++) hooded = HOODED.has(Math.round(k.getW(i) * 255));
  for (let i = 0; i < p.count; i++) {
    looseness(Math.round(k.getW(i) * 255), r.getX(i), r.getY(i), p.getY(i), w);
    if (hooded) w[3] = 0;
    for (let n = 0; n < 4; n++) a[i * 4 + n] = Math.round(w[n]! * 255);
  }
  g.setAttribute("aSway", new THREE.BufferAttribute(a, 4, true));
  const m = material as THREE.MeshStandardMaterial, H = skeleton.boneInverses[0]!.elements[0]!, man = new Sway(skeleton.bones, H);
  const [was, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey()];
  m.onBeforeCompile = (sh, gl) => {
    was(sh, gl);
    Object.assign(sh.uniforms, { uSway: { value: man.out }, uSwayK: SWAY, uSwayH: { value: H } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>${HEAD}`).replace("#include <skinning_vertex>", MOVE);
  };
  m.customProgramCacheKey = () => `${key}+sway-1`;
  return man;
}
