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
import { BI, dirOf } from "./athlete";
import { downArm } from "./hero-mesh";

/** How much of it is drawn. 0 turns it off. */
export const SWAY = { value: 1 };

/** The joints that are watched, in the order of the corner's four numbers, and the way what is on them hangs (hair: straight down). */
const HANG = new THREE.Vector3(0, -1, 0);
type Joints = readonly (readonly [bone: number, down: THREE.Vector3 | null])[];
const LEGS: Joints = [[BI.hips, HANG], [BI.thighp, dirOf(BI.thighp, BI.shinp)], [BI.thighn, dirOf(BI.thighn, BI.shinn)], [BI.head, null]];
/** Somebody in long pants has nothing loose on his thighs: his two are the arms, for the sleeves. */
const ARMS: Joints = [[BI.hips, HANG], [BI.armp, dirOf(BI.armp, BI.forep)], [BI.armn, dirOf(BI.armn, BI.foren)], [BI.head, null]];
/** The farthest any corner goes (in heights), and the speed (heights a second) that takes it three quarters of the way there. */
const FAR = 0.107;
const FULL = 1.7;
/** The spring: how fast it follows (a second), and how soon it stops swinging (1 = never swings past). */
const QUICK = 15;
const CALM = 0.42;
/** Nobody goes or turns faster than this (heights, radians a second): more is a jump of the game's, not cloth. */
const MOST = 5;
const TURN = 13;

const smooth = (t: number) => ((t = Math.max(0, Math.min(1, t))), t * t * (3 - 2 * t));
/** Shirts that hang outside the shorts (park/clothes/wear.ts KINDS: hoodie, tee, tank, jacket, vest, long sleeves, polo, zipped, puffer) and how loose. */
const LOOSE: Record<number, number> = { 30: 0.3, 33: 0.56, 38: 0.56, 40: 0.3, 41: 0.45, 46: 0.45, 47: 0.45, 48: 0.34, 49: 0.19 };
/** Which of them have short, wide sleeves (and football's own shirt). */
const SLEEVED = new Set<number>([33, 47, K.fshirt]);
/** Tops with a hood or a high collar: long hair is tucked in under them, and stays there. */
const HOODED = new Set([30, 40, 48, 49]);
const [SHORTS, LONGS, CHAIN] = [34, 43, 35];

/**
 * How loose a corner is and what it hangs from: 0…1 for hips, right thigh, left thigh, head (`arms`: for somebody in long pants, whose two in the
 * middle are his upper arms). `kind` = what it is painted as, `r` = its place on the resting man (heights), `py` = how high it is on him (hair has no
 * resting place). Skin, face, hands, shoes, socks and whatever is not named here: nothing.
 */
export function looseness(kind: number, rx: number, ry: number, py: number, out: [number, number, number, number], arms = false, rz = 0): void {
  out[0] = out[1] = out[2] = out[3] = 0;
  // (His trunk, and not what hangs beside it.)
  const trunk = smooth((0.165 - Math.abs(rx)) / 0.03);
  if (arms && SLEEVED.has(kind) && Math.abs(rx) > 0.125 && ry > 0.66) {
    // A sleeve: sewn on at the shoulder, wide round his arm at its end. Its outer side only: pulled at under the arm it would open on his ribs.
    const over = (Math.abs(rx) - 0.11455) * 0.747 + (ry - 0.81148) * 0.664;
    out[rx > 0 ? 1 : 2] = 0.26 * smooth((downArm(rx, ry, rz) - 0.05) / 0.06) * smooth(over / 0.03);
  } else if (kind === K.shorts || kind === SHORTS || kind === LONGS) {
    // Tied at the waist, free at the hem.
    const t = smooth((0.53 - ry) / (kind === LONGS ? 0.25 : 0.15)), left = smooth((0.02 - rx) / 0.04);
    out[1] = 0.8 * t * (1 - left);
    out[2] = 0.8 * t * left;
  } else if (kind === K.kit) {
    // Tucked in: it only gives a little, over the belly and the small of his back.
    out[0] = 0.15 * trunk * smooth((ry - 0.61) / 0.05) * smooth((0.74 - ry) / 0.1);
  } else if (kind === K.fshirt) {
    // (In his pants all round, and tight over his pads: only what bags over the belt.)
    out[0] = 0.24 * trunk * smooth((ry - 0.57) / 0.03) * smooth((0.665 - ry) / 0.05);
  } else if (LOOSE[kind]) {
    out[0] = LOOSE[kind]! * trunk * smooth((0.68 - ry) / 0.15);
  } else if (kind === CHAIN) out[0] = 0.37 * smooth((0.8 - ry) / 0.1);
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
      // (Shorts stand off so far and hardly farther: both legs of them out at once, as he comes round, would be a skirt.)
      float off = dot( d, away ) - 0.034 * uSwayH;
      if ( off > 0.0 && aSway.y + aSway.z > 0.004 ) d -= away * off * 0.65;
      // And no longer than it is sewn, nor pushed up far.
      down = normalize( down );
      float hangs = dot( d, down );
      d -= down * hangs * ( hangs > 0.0 ? 0.8 : aSway.w > 0.0 ? 0.45 : 0.62 );
      // (Cloth has him, or its own inside, a finger's breadth under it: the farther it goes the more it is kept off that, or it would show through.)
      d += away * dot( normalize( mat3( modelMatrix ) * objectNormal ), away ) * length( d ) * ( 0.07 + 0.2 * step( 0.004, aSway.x ) ) * ( 1.0 - step( 0.004, aSway.w ) );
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
  /** How large he is drawn (football's men stand in something that is stretched). */
  size = 1;
  private readonly q = new THREE.Quaternion();
  private readonly dGo = new THREE.Vector3();
  private readonly dTurn = new THREE.Vector3();
  constructor(private readonly bone: THREE.Object3D, private readonly hangs: THREE.Vector3 | null) {}
  look(): void {
    this.bone.updateWorldMatrix(true, false);
    this.bone.matrixWorld.decompose(_p, _q, _s);
    if (this.hangs) this.down.copy(this.hangs).applyQuaternion(_q);
    this.size = _s.y;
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
  /** How tall he is where he stands (the scene's own lengths), for the paint too. */
  readonly tall: { value: number };
  constructor(bones: readonly THREE.Object3D[], private readonly own: number, arms = false) {
    this.tall = { value: own };
    this.joints = (arms ? ARMS : LEGS).map(([i, down]) => new Joint(bones[i]!, down));
  }
  /** Once a picture, when his pose is done. `cut`: the picture before had nothing to do with this one. */
  step(dt: number, cut = false): void {
    if (!SWAY.value) return void (this.fresh = true);
    // (No time has gone by: it hangs as it hung.)
    if (dt < 1e-4 && !cut && !this.fresh) return;
    const first = this.joints[0]!;
    first.look();
    const H = (this.tall.value = this.own * first.size || this.own);
    if (cut || this.fresh || !this.joints.every((j) => j.walked(dt, H))) for (const j of this.joints) j.rest();
    else for (const j of this.joints) j.step(dt, H);
    this.fresh = false;
    this.joints.forEach((j, i) => {
      this.out[i * 4]!.copy(j.at);
      this.out[i * 4 + 1]!.copy(j.go);
      this.out[i * 4 + 2]!.copy(j.turn).divideScalar(H);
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
  const has = new Set<number>();
  for (let i = 0; i < p.count; i++) has.add(Math.round(k.getW(i) * 255));
  const hooded = [...HOODED].some((n) => has.has(n)), arms = ![K.shorts, SHORTS, LONGS].some((n) => has.has(n));
  for (let i = 0; i < p.count; i++) {
    looseness(Math.round(k.getW(i) * 255), r.getX(i), r.getY(i), p.getY(i), w, arms, r.getZ(i));
    if (hooded) w[3] = 0;
    for (let n = 0; n < 4; n++) a[i * 4 + n] = Math.round(w[n]! * 255);
  }
  g.setAttribute("aSway", new THREE.BufferAttribute(a, 4, true));
  const m = material as THREE.MeshStandardMaterial, H = skeleton.boneInverses[0]!.elements[0]!, man = new Sway(skeleton.bones, H, arms);
  const [was, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey()];
  m.onBeforeCompile = (sh, gl) => {
    was(sh, gl);
    Object.assign(sh.uniforms, { uSway: { value: man.out }, uSwayK: SWAY, uSwayH: man.tall });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>${HEAD}`).replace("#include <skinning_vertex>", MOVE);
  };
  m.customProgramCacheKey = () => `${key}+sway-3`;
  return man;
}
