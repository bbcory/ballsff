/**
 * City · the full people notice him: who stands near looks at him, eyes first and then the head, for a while, and goes back to what they
 * were doing; who is saying something nods and moves a free hand; who only stands shifts from one leg to the other. Called by full.ts
 * after everything else that is done to a body in a picture. The street says where he is (`him`) and who is talking (`says`).
 * Feet, radians (+ to their left), seconds.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import { hello } from "./gait";
import { shapeAt } from "./talk-mouth";

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Him: where he stands, and how fast he goes (feet a second). */
/** (`board`: on his skateboard, faster than anybody runs.) */
export const he = { x: 0, y: 0, z: 0, vx: 0, vz: 0, at: 0, on: false, board: false };
/** Friends walking with him (friends-town.ts), where they are drawn: whoever walks goes round them as round him. */
export const pals: { x: number; z: number; r: number; vx: number; vz: number }[] = [];
const talks = new Set<string>();
/** Where he stands (his feet), once a picture. */
export const him = (x: number, y: number, z: number) => {
  const now = performance.now() / 1000;
  const dt = now - he.at;
  // (Put somewhere else he didn't walk there.)
  const far = Math.hypot(x - he.x, z - he.z);
  const k = he.on && dt > 0.001 && dt < 0.3 && far < (he.board ? Math.max(4, 40 * dt) : 4) ? 1 : 0;
  if (dt > 0.001 || !he.on) [he.vx, he.vz, he.at] = [k * (he.vx + ((x - he.x) / dt - he.vx) * 0.35) || 0, k * (he.vz + ((z - he.z) / dt - he.vz) * 0.35) || 0, now];
  Object.assign(he, { x, y, z, on: true });
};
/** He is somewhere else: nobody looks for him. */
export const gone = () => void (he.on = false);
/** Somebody begins or ends saying something. */
export const says = (id: string, on: boolean) => void (on ? talks.add(id) : talks.delete(id));

/** Where each of those who are talking has their head. */
const mouths = new Map<string, { x: number; z: number }>();
/** Whoever is talking right by (x, z). */
export function speaker(x: number, z: number): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null;
  let far = 14;
  for (const [id, m] of mouths) {
    const d = Math.hypot(m.x - x, m.z - z);
    if (talks.has(id) && d < far) [best, far] = [m, d];
  }
  return best;
}

/** From how far he is noticed, how far round a head goes for him, and up or down. */
export const SEES = { far: 17, close: 9, round: 1.2, up: 0.42, behind: 1.9 };

/**
 * When somebody looks: a moment after he comes near, for a few seconds, then not for a while; longer when he stands right there, all the
 * time while they talk to him. Pure (the times come from who they are).
 */
export class Attention {
  on = false;
  private left = 0;
  private near = false;
  constructor(private readonly own: number) {
    this.left = 0.3 + this.rnd(1) * 0.6;
  }
  private n = 0;
  private rnd(k: number) {
    return ((Math.imul(this.own * 31 + this.n * 7 + k, 2246822519) >>> 8) & 1023) / 1023;
  }
  step(dt: number, far: number, may: boolean, talking: boolean): boolean {
    if (talking && may) return (this.on = true);
    if (!may || far > SEES.far) {
      this.near = this.on = false;
      this.left = 0.25 + this.rnd(1) * 0.7;
      return false;
    }
    // (Come right up to: at once, whatever they were at.)
    if (far < SEES.close && !this.near) [this.near, this.left] = [true, Math.min(this.left, this.on ? 9 : 0.35)];
    if (far > SEES.close * 1.3) this.near = false;
    if ((this.left -= dt) <= 0) {
      this.n++;
      this.on = !this.on;
      this.left = this.on ? (far < SEES.close ? 3 : 1.6) + this.rnd(2) * 2.6 : 3 + this.rnd(3) * 5;
    }
    return this.on;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _x = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _w = new THREE.Vector3();
const _i = new THREE.Quaternion();
/** Turns a joint about an axis of the world. (three's own `rotateOnWorldAxis` takes the axis as its parent's: on somebody who sits bent forward, or
 *  just faces another way, a turned head tipped over and a nod went sideways.) */
export function turnIn(bone: THREE.Object3D, axis: THREE.Vector3, by: number) {
  bone.quaternion.premultiply(_i.setFromAxisAngle(_w.copy(axis).applyQuaternion(bone.parent!.getWorldQuaternion(_i).invert()), by));
}
const LEGS = [[BI.thighp, BI.footp], [BI.thighn, BI.footn]] as const;

export class Notice {
  private readonly att: Attention;
  private yaw = 0;
  private pitch = 0;
  private vy = 0;
  private vp = 0;
  private talk = 0;
  private said = 0;
  private lips = 0;
  private clock = 0;
  private side = 1;
  private lean = 0;
  private until = 3;
  private waved = -99;
  private readonly arm: THREE.Quaternion[];
  private readonly hips: THREE.Vector3;
  private readonly legs: THREE.Quaternion[];
  private readonly eyes0: number[];
  constructor(
    private readonly ath: Athlete,
    private readonly id: string,
    private readonly own: number,
    private readonly o: {
      /** How far their head is turned already, to somebody they are with. */
      look: number;
      /** The arm that has nothing to do: 0 left, 1 right, null none. */
      free: 0 | 1 | null;
      /** Nothing of theirs is fixed in the air: the trunk may turn and sway. */
      loose: boolean;
      /** They walk: their arms and hips are the walk's. */
      goes: boolean;
      eyes: readonly { value: THREE.Vector4 }[];
      /** Their mouth, if it can move (talk-mouth.ts). */
      mouth?: (open: number, wide: number) => void;
    },
  ) {
    this.att = new Attention(own);
    const a = o.free === 1 ? BI.armn : BI.armp;
    this.arm = [a, a + 1, a + 3].map((b) => ath.bones[b]!.quaternion.clone());
    this.hips = ath.bones[BI.hips]!.position.clone();
    this.legs = LEGS.flatMap(([t]) => [0, 1, 2].map((k) => ath.bones[t + k]!.quaternion.clone()));
    this.eyes0 = o.eyes.flatMap((e) => [e.value.x, e.value.y]);
  }

  step(dt: number) {
    const { ath, o } = this;
    this.clock += dt;
    if (!o.goes && o.loose) this.shifts(dt);
    const root = ath.root.matrixWorld.elements;
    const face = Math.atan2(root[8]!, root[10]!);
    const head = ath.bones[BI.head]!.getWorldPosition(_p);
    const [dx, dz] = [he.x - head.x, he.z - head.z];
    const far = Math.hypot(dx, dz);
    const round = near(Math.atan2(dx, dz) - face) - o.look;
    const speaks = talks.has(this.id);
    if (speaks) mouths.set(this.id, { x: head.x, z: head.z });
    const on = this.att.step(dt, far, he.on && Math.abs(round) < SEES.behind && far > 1.2, speaks);
    // (A head has weight: it sets off, goes, and arrives. A spring that doesn't swing over.)
    const [ty, tp] = on ? [clamp(round, -SEES.round, SEES.round), clamp(Math.atan2(he.y + 5.9 - head.y, Math.max(2, far)), -SEES.up, SEES.up)] : [0, 0];
    const w = on ? 7.5 : 4.5;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 90) {
      const h = Math.min(left, 1 / 90);
      this.vy += (w * w * (ty - this.yaw) - 2 * w * this.vy) * h;
      this.yaw += this.vy * h;
      this.vp += (w * w * (tp - this.pitch) - 2 * w * this.vp) * h;
      this.pitch += this.vp * h;
    }
    this.talk += clamp((speaks ? 1 : 0) - this.talk, -dt * 2.2, dt * 3);
    const k = smooth(this.talk);
    this.said = speaks ? this.said + dt : 0;
    if (o.mouth) {
      const m = speaks ? shapeAt(this.said, this.own) : { open: 0, wide: 1 };
      this.lips += (m.open - this.lips) * (1 - Math.exp(-30 * dt));
      o.mouth(this.lips, m.wide);
    }
    // Talking: small nods, never the same twice.
    const t = this.clock + this.own;
    const beat = Math.sin(t * 7.1) * 0.5 + Math.sin(t * 4.3 + 1.7) * 0.5;
    // (The third sort only nod, and so does anybody with no hand to spare.)
    const greet = this.own % 3 === 2 || o.free === null ? "nod" : this.own % 3 ? "five" : "wave";
    const since = this.clock - this.waved;
    const dip = greet === "nod" && since > 0 && since < 0.8 ? 0.24 * Math.sin((Math.PI * since) / 0.8) : 0;
    const nod = -this.pitch + k * (0.03 + 0.05 * beat) + dip;
    const turn = this.yaw + k * 0.06 * Math.sin(t * 2.6);
    if (Math.abs(turn) + Math.abs(nod) > 0.002) {
      const parts = o.loose ? ([[BI.chest, 0.14], [BI.neck, 0.34], [BI.head, 0.52]] as const) : ([[BI.neck, 0.4], [BI.head, 0.6]] as const);
      for (const [b, w2] of parts) {
        const bone = ath.bones[b]!;
        turnIn(bone, UP, turn * w2);
        bone.updateWorldMatrix(false, true);
        if (b === BI.chest) continue;
        const a = face + o.look + turn;
        turnIn(bone, _x.set(Math.cos(a), 0, -Math.sin(a)), nod * 0.5);
        bone.updateWorldMatrix(false, true);
      }
    }
    // The eyes are there first, and stay on him for what the head doesn't do.
    const rest = clamp(ty - this.yaw, -0.6, 0.6);
    const lift = clamp(tp - this.pitch, -0.4, 0.4);
    o.eyes.forEach((e, i) => {
      e.value.x = this.eyes0[i * 2]! * (on ? 0.3 : 1) + rest * 0.0062;
      e.value.y = this.eyes0[i * 2 + 1]! * (on ? 0.3 : 1) + lift * 0.0045;
    });
    // (Come right up to, they say hello, and not again for a while.)
    if (!o.goes && on && far < 7.5 && far > 3.5 && !speaks && this.clock - this.waved > 25) this.waved = this.clock + (this.own % 5) * 0.12;
    if (o.free !== null && !o.goes) {
      this.hand(k, beat, face);
      // (Should he stop right beside them, the hand comes down: it was in his face.)
      if (far < 4) this.waved = Math.min(this.waved, this.clock - 1.35);
      const u = (this.clock - this.waved) / 1.8;
      if (greet !== "nod" && u > 0 && u < 1 && k < 0.01) hello(this.ath, o.free, u, greet);
    }
  }

  /** A free hand that says it too: up in front of them, down again with the words. */
  private hand(k: number, beat: number, face: number) {
    const { ath, arm, o } = this;
    const a = o.free === 1 ? BI.armn : BI.armp;
    [a, a + 1, a + 3].forEach((b, i) => ath.bones[b]!.quaternion.copy(arm[i]!));
    if (k < 0.01) return;
    ath.bones[a]!.updateWorldMatrix(false, true);
    const across = _x.set(Math.cos(face), 0, -Math.sin(face));
    const say = k * (0.75 + 0.25 * Math.sin(this.clock * 1.3 + this.own));
    turnIn(ath.bones[a]!, across, -(0.38 + 0.1 * beat) * say);
    ath.bones[a]!.updateWorldMatrix(false, true);
    turnIn(ath.bones[a + 1]!, across, -(1.15 + 0.24 * beat) * say);
    ath.bones[a + 1]!.updateWorldMatrix(false, true);
  }

  private leaned = NaN;
  /** From one leg to the other every now and then, feet where they are. */
  private shifts(dt: number) {
    const { ath } = this;
    if (this.clock > this.until) {
      this.side = -this.side;
      this.until = this.clock + 5 + ((this.own * 13 + Math.round(this.clock)) % 7);
    }
    this.lean += (this.side - this.lean) * (1 - Math.exp(-2.6 * dt));
    const H = ath.H;
    const s = this.lean * 0.027 + Math.sin(this.clock * 0.8 + this.own) * 0.004;
    // (Worked out anew only when it would be seen: a three-hundredth of a foot. Between shifts that is one picture in a dozen.)
    if (Math.abs(s - this.leaned) < 0.0006) return;
    this.leaned = s;
    const hips = ath.bones[BI.hips]!;
    // (Their feet as they stand: worked out from where the hips were made to be.)
    hips.position.copy(this.hips);
    LEGS.forEach(([t], k) => [0, 1, 2].forEach((j) => ath.bones[t + j]!.quaternion.copy(this.legs[k * 3 + j]!)));
    ath.root.updateMatrixWorld(true);
    const feet = LEGS.map(([, f]) => [ath.bones[f]!.getWorldPosition(new THREE.Vector3()), ath.bones[f]!.getWorldQuaternion(new THREE.Quaternion())] as const);
    hips.position.x += s * H;
    hips.position.y -= Math.abs(s) * 0.12 * H;
    ath.root.updateMatrixWorld(true);
    const legs = ath as unknown as { bend(i: number, to: THREE.Vector3, foot: boolean, end: number): void };
    LEGS.forEach(([t, f], k) => {
      legs.bend(t, _p.copy(feet[k]![0]), true, 2);
      ath.root.updateMatrixWorld(true);
      ath.bones[f]!.quaternion.copy(ath.bones[f]!.parent!.getWorldQuaternion(_q).invert().multiply(feet[k]![1]));
    });
    ath.root.updateMatrixWorld(true);
  }
}
