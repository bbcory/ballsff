/**
 * City · how people stand. Each way is written down once, in heights of whoever stands (x to his left, y up, z the way he faces), and both bodies take it: the full ones (`takeStance`,
 * joints of the game's own body) and the small far ones (`farPose`), so nobody stands differently when one comes near. Weight on one leg, hips and shoulders tilted against each
 * other, arms that hang loose or have something to do. The numbers are pure (stances.test.ts); breathing, shifting and looking stay what they were (full.ts, notice.ts).
 */
import * as THREE from "three";
import { type Athlete, BI, type HandShape } from "@/components/rebuild/athlete/athlete";

type V3 = readonly [number, number, number];
/** An arm: where the wrist is, which way the elbow points, which way the palm looks and the fingers run. */
export interface Arm {
  at: V3;
  elbow: V3;
  palm: V3;
  along: V3;
  hand?: HandShape;
}
export interface Way {
  /** The leg that carries him: 1 his left, -1 his right, 0 both. */
  on: 1 | -1 | 0;
  /** The other foot: how far out, how far forward (back -), how far it is turned out (radians). */
  free: V3;
  /** How far the hips go over the leg he stands on, and how far they drop on the free side (radians). */
  sway?: number;
  /** Leaning back on something: how far his feet are before him. */
  ahead?: number;
  hip?: number;
  /** The trunk: bent forward +, to his left +, turned to his left +. The head: nod down +, to his left shoulder +, turned to his left +. */
  trunk?: V3;
  head?: V3;
  /** His left, his right. */
  arms: readonly [Arm, Arm];
  /** What is in a hand. */
  holds?: { hand: 0 | 1; what: "phone" | "cup" };
  /** Now and then, or in time: arms go from `arms` to these and back (`beat`); the head too. */
  then?: { arms?: readonly [Partial<Arm> | null, Partial<Arm> | null]; head?: V3; bob?: number };
  beat?: "sip" | "tell" | "scroll" | "laugh" | "clap" | "dance" | "nod" | "track" | "tap" | "wave";
}

/** Loose at the side: palm to the thigh, elbow a little back, fingers down. `s`: 1 left, -1 right. */
const loose = (s: 1 | -1, o: { out?: number; fore?: number; y?: number } = {}): Arm => ({ at: [s * (0.172 + (o.out ?? 0)), 0.505 + (o.y ?? 0), 0.028 + (o.fore ?? 0)], elbow: [s * 0.55, 0, -1], palm: [-s, 0, -0.25], along: [-s * 0.06, -1, 0.16] });
/** In the trouser pocket, the elbow out behind. */
const pocket = (s: 1 | -1): Arm => ({ at: [s * 0.146, 0.548, 0.012], elbow: [s * 1, 0, -0.75], palm: [-s, 0, -0.2], along: [-s * 0.42, -1, 0.02], hand: "fist" });
/** On the hip, the elbow well out. */
const onHip = (s: 1 | -1): Arm => ({ at: [s * 0.166, 0.585, -0.008], elbow: [s * 1, -0.05, -0.3], palm: [-s, -0.2, -0.2], along: [-s * 0.62, -0.35, 0.72] });

export const WAYS = {
  /** Weight on one leg, both arms loose. */
  easy: { on: 1, free: [0.05, 0.05, 0.4], arms: [loose(1), loose(-1, { fore: 0.02 })], trunk: [0, 0, -0.06] },
  /** Hands in his pockets, shoulders a little up. */
  pockets: { on: -1, free: [0.045, 0.03, 0.42], arms: [pocket(1), pocket(-1)], trunk: [-0.04, 0, 0.05], head: [0.03, 0, 0] },
  /** Arms folded. */
  folded: {
    on: 1, free: [0.06, 0.045, 0.45], sway: 0.02, trunk: [-0.05, 0, 0],
    arms: [
      { at: [-0.012, 0.662, 0.152], elbow: [0.75, -0.75, 0.15], palm: [0.1, 0.1, -1], along: [-1, 0.12, -0.05], hand: "fist" },
      { at: [0.014, 0.632, 0.172], elbow: [-0.75, -0.75, 0.15], palm: [0, 0.3, -1], along: [1, 0.2, -0.12], hand: "fist" },
    ],
  },
  /** One hand on the hip, the other loose. */
  hip: { on: -1, free: [0.07, 0.06, 0.5], sway: 0.036, hip: 0.13, arms: [loose(1, { fore: 0.03 }), onHip(-1)], trunk: [0, 0.02, 0.1], head: [0, -0.06, 0] },
  /** Both on the hips. */
  akimbo: { on: 0, free: [0.05, 0.02, 0.3], arms: [onHip(1), onHip(-1)], trunk: [-0.05, 0, 0] },
  /** Looks at the phone in one hand, the other in the pocket. */
  phone: {
    on: 1, free: [0.045, 0.05, 0.38], trunk: [0.05, 0, 0], head: [0.38, 0.03, -0.12], holds: { hand: 1, what: "phone" }, beat: "scroll",
    arms: [pocket(1), { at: [-0.06, 0.628, 0.215], elbow: [-0.7, -1, -0.1], palm: [0.25, 0.7, -0.7], along: [0.3, 0.62, 0.72] }],
    then: { head: [0.2, 0, 0.3] },
  },
  /** A paper cup before the chest, a sip now and then. */
  cup: {
    on: -1, free: [0.05, 0.035, 0.4], trunk: [-0.02, 0, -0.05], holds: { hand: 0, what: "cup" }, beat: "sip",
    arms: [{ at: [0.082, 0.645, 0.175], elbow: [0.7, -1, -0.1], palm: [-1, 0.05, -0.1], along: [-0.25, 0.1, 1], hand: "easy" }, pocket(-1)],
    then: { arms: [{ at: [0.05, 0.815, 0.15], along: [-0.35, 0.35, 0.9] }, null], head: [-0.12, 0, 0] },
  },
  /** Tells it with both hands. */
  tells: {
    on: 1, free: [0.055, 0.06, 0.35], trunk: [0.06, 0, 0], beat: "tell",
    arms: [
      { at: [0.15, 0.63, 0.17], elbow: [0.6, -1, -0.3], palm: [-0.45, 0.85, 0.1], along: [0.1, 0.15, 1], hand: "open" },
      { at: [-0.14, 0.61, 0.16], elbow: [-0.6, -1, -0.3], palm: [0.5, 0.8, 0.1], along: [-0.1, 0.1, 1], hand: "open" },
    ],
    then: { arms: [{ at: [0.215, 0.735, 0.165], palm: [-0.3, 0.3, 0.9], along: [0.3, 0.9, 0.3] }, { at: [-0.1, 0.665, 0.215] }], head: [0.06, 0.05, 0] },
  },
  /** Listens, chin in hand, the other arm under the elbow. */
  chin: {
    on: -1, free: [0.055, 0.045, 0.42], trunk: [-0.02, 0, 0], head: [0.04, 0.06, 0], beat: "nod",
    arms: [
      { at: [-0.04, 0.625, 0.15], elbow: [0.7, -0.8, 0.1], palm: [0, 0.2, -1], along: [-1, 0.05, 0] },
      { at: [-0.035, 0.79, 0.125], elbow: [-0.25, -1, 0.35], palm: [0.3, 0.1, -1], along: [0.35, 0.9, -0.1], hand: "fist" },
    ],
    then: { head: [0.18, 0.06, 0] },
  },
  /** Laughs: bent over, a hand on his belly. */
  laughs: {
    on: 1, free: [0.06, 0.04, 0.4], trunk: [0.2, 0, 0], head: [-0.05, 0, 0], beat: "laugh",
    arms: [{ at: [0.035, 0.6, 0.165], elbow: [0.9, -0.5, 0], palm: [0, 0, -1], along: [-1, -0.1, 0] }, loose(-1, { fore: 0.05, out: 0.02 })],
    then: { head: [-0.24, 0.05, 0], bob: 0.01 },
  },
  /** Waves at somebody: one hand up beside the head, side to side, then down to talk and up again. */
  waves: {
    on: -1, free: [0.05, 0.05, 0.38], trunk: [-0.02, 0, 0.04], head: [-0.04, 0, 0], beat: "wave",
    arms: [{ at: [0.25, 0.89, 0.07], elbow: [1, -0.5, 0], palm: [0, 0, 1], along: [0.35, 0.95, 0], hand: "open" }, loose(-1)],
    then: { arms: [{ at: [0.17, 0.9, 0.07], along: [-0.4, 0.9, 0] }, null] },
  },
  /** Holds the phone out so that the other one sees it. */
  shows: {
    on: -1, free: [0.05, 0.05, 0.35], trunk: [0.03, 0, 0.12], head: [0.22, 0, 0.3], holds: { hand: 0, what: "phone" }, beat: "tap",
    arms: [{ at: [0.13, 0.665, 0.2], elbow: [0.6, -1, -0.1], palm: [-0.3, 0.7, -0.7], along: [-0.15, 0.7, 0.7] }, { at: [0.02, 0.655, 0.185], elbow: [-0.9, -0.7, 0], palm: [0, -0.5, 0.85], along: [0.85, 0.3, 0.4], hand: "point" }],
    then: { head: [0.05, 0, 0.75] },
  },
  /** Leans over to look, hands behind his back. */
  peeks: { on: 1, free: [0.05, -0.02, 0.35], trunk: [0.2, 0, -0.1], head: [0.2, 0, -0.2], arms: [{ at: [0.05, 0.55, -0.12], elbow: [1, 0, -0.2], palm: [0, 0, -1], along: [-0.9, -0.3, 0] }, { at: [-0.05, 0.545, -0.125], elbow: [-1, 0, -0.2], palm: [0, 0, -1], along: [0.9, -0.3, 0] }] },
  /** His back against a wall or a pole, ankles crossed before him, hands in his pockets. */
  leans: {
    on: -1, free: [-0.085, 0.09, 0.1], ahead: 0.1, sway: 0.012, hip: 0.05, trunk: [-0.17, 0, 0], head: [0.16, 0, 0.25],
    arms: [pocket(1), pocket(-1)],
  },
  /** Both forearms on a rail before him. */
  rail: {
    on: 1, free: [0.05, -0.06, 0.3], trunk: [0.3, 0, 0], head: [-0.24, 0, 0],
    arms: [{ at: [0.06, 0.64, 0.27], elbow: [1, -0.4, -0.2], palm: [0, -1, 0], along: [-0.75, -0.3, 0.6] }, { at: [-0.06, 0.645, 0.27], elbow: [-1, -0.4, -0.2], palm: [0, -1, 0], along: [0.75, -0.3, 0.6] }],
  },
  /** Waits for the tram: looks down the track, a hand over the eyes for a moment. */
  waits: {
    on: -1, free: [0.06, 0.07, 0.4], trunk: [0.03, 0, 0.12], head: [0, 0, 0.75], beat: "track",
    arms: [pocket(1), loose(-1)],
    then: { arms: [null, { at: [-0.09, 0.905, 0.12], elbow: [-1, -0.2, 0.2], palm: [0, -1, -0.15], along: [0.8, 0.1, 0.25] }], head: [-0.05, 0, 0.95] },
  },
  /** Hand games: palms against the other's, in time. */
  claps: {
    on: 0, free: [0.02, 0.02, 0.2], beat: "clap",
    arms: [{ at: [0.03, 0.68, 0.17], elbow: [0.8, -1, 0], palm: [-1, 0, 0], along: [-0.05, 0.75, 0.6], hand: "open" }, { at: [-0.03, 0.68, 0.17], elbow: [-0.8, -1, 0], palm: [1, 0, 0], along: [0.05, 0.75, 0.6], hand: "open" }],
    then: { arms: [{ at: [0.09, 0.735, 0.27], palm: [0, 0, 1], along: [0.05, 1, 0.12] }, { at: [-0.09, 0.735, 0.27], palm: [0, 0, 1], along: [-0.05, 1, 0.12] }], bob: 0.008 },
  },
  /** Dances where he stands. */
  dances: {
    on: 1, free: [0.07, 0.03, 0.35], sway: 0.02, trunk: [0.04, 0, 0], beat: "dance",
    arms: [{ at: [0.19, 0.7, 0.13], elbow: [1, -0.7, -0.2], palm: [-0.3, -0.4, 0.8], along: [-0.2, 0.8, 0.5] }, { at: [-0.2, 0.6, 0.12], elbow: [-1, -0.6, -0.3], palm: [0.3, -0.6, 0.5], along: [0.1, 0.3, 1] }],
    then: { arms: [{ at: [0.2, 0.6, 0.12] }, { at: [-0.19, 0.71, 0.13] }], bob: 0.018 },
  },
} satisfies Record<string, Way>;
export type WayName = keyof typeof WAYS;
/** An arm that only hangs: it is the one that may talk along (notice.ts). */
export const idleArm = (w: Way): 0 | 1 | null => ([1, 0] as const).find((s) => w.arms[s].at[1] < 0.53 && !w.arms[s].hand && !w.then?.arms?.[s]) ?? null;
/** The old standing poses, each as the ways it may be now. Which one is by where they stand: neighbours differ, and it is the same at every visit. */
const INSTEAD: Record<string, readonly WayName[]> = { pocket: ["pockets", "easy", "phone", "cup", "tells", "hip", "akimbo"], fold: ["folded", "chin", "laughs", "hip", "folded", "tells"], film: ["phone", "cup", "shows"], rail: ["rail"] };
export const wayFor = (pose: string, x: number, z: number): WayName | undefined => {
  const of = INSTEAD[pose];
  return of?.[Math.abs(Math.round(x * 7.3 + z * 3.1)) % of.length];
};

/** For those nobody has said a way for (stance.ts had seven of the kind). */
export const OWN_WAYS: readonly WayName[] = ["easy", "pockets", "folded", "hip", "chin"];
/**
 * The same way of standing in another body. Old: bent a little, the head up out of it, feet close and flat, less in the hips. A child: all of it more, never quite straight. Heavy: feet
 * apart, the belly carried in front, arms round it.
 */
export function asBuilt(w: Way, age: number, wide: number): Way {
  const old = Math.max(0, Math.min(1, (age - 54) / 16)), young = age < 15 ? Math.min(1, (15 - age) / 5) : 0, big = Math.max(0, Math.min(1, (wide - 1.06) / 0.1));
  const [t, h, f] = [w.trunk ?? [0, 0, 0], w.head ?? [0, 0, 0], w.free], more = 1 - 0.45 * old + 0.4 * young, out = 0.012 * big;
  const arm = (a: Arm, s: 1 | -1): Arm => ({ ...a, at: [a.at[0] + (a.at[1] < 0.6 ? s * out * 1.4 : 0), a.at[1] - 0.012 * old - (a.at[2] > 0.18 ? 0.015 * big : 0), a.at[2] + (a.at[2] > 0.1 ? 0.03 * big : 0) + 0.018 * old] });
  const then = w.then?.arms ? { ...w.then, arms: w.then.arms.map((a, i) => (a?.at ? { ...a, at: arm({ ...w.arms[i]!, at: a.at }, i ? -1 : 1).at } : a)) as unknown as NonNullable<NonNullable<Way["then"]>["arms"]> } : w.then;
  return {
    ...w,
    sway: (w.sway ?? 0.028) * more,
    hip: (w.hip ?? 0.085) * more,
    free: [f[0] * (1 - 0.5 * old + 0.25 * young) + 0.018 * big, f[1] * (1 - 0.5 * old + 0.5 * young), f[2] * (1 - 0.3 * old + 0.3 * big)],
    trunk: [t[0] + 0.13 * old - 0.05 * big, t[1] + 0.03 * young, t[2]],
    head: [h[0] - 0.1 * old, h[1] + 0.05 * young, h[2]],
    arms: [arm(w.arms[0], 1), arm(w.arms[1], -1)],
    ...(then ? { then } : {}),
  };
}

/** How far `then` has it at a moment (0 to 1). `own`: who they are, so no two do it together; those who play a hand game share the clock and leave it out. */
export function beatAt(kind: NonNullable<Way["beat"]>, t: number, own: number): number {
  const smooth = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
  const every = (secs: number, long: number, ease = 0.5) => { const p = (((t + own * 1.37) % secs) + secs) % secs; return smooth(p / ease) * (1 - smooth((p - long + ease) / ease)); };
  switch (kind) {
    case "sip": return every(9 + (own % 5), 2.2, 0.7);
    case "scroll": return every(8 + (own % 6), 1.8, 0.5);
    case "track": return every(11 + (own % 5), 3, 0.6);
    case "tap": return every(5 + (own % 3), 1.4, 0.4);
    case "wave": return (0.5 + 0.5 * Math.sin(t * 8 + own)) * every(5 + (own % 3), 4, 0.5);
    case "nod": return every(3.4 + (own % 3), 0.7, 0.3);
    // (He tells for a few seconds, never in one rhythm, and lets them say something too.)
    case "tell": return (0.5 + 0.32 * Math.sin(t * 3.1 + own) + 0.18 * Math.sin(t * 5.3 + own * 2)) * (0.25 + 0.75 * every(8 + (own % 4), 6, 0.8));
    case "laugh": return every(6 + (own % 4), 3, 0.4) * (0.6 + 0.4 * Math.abs(Math.sin(t * 8)));
    case "clap": { const p = ((t * 1.9) % 1 + 1) % 1; return p < 0.5 ? smooth(p * 5) * (1 - smooth(p * 5 - 1.5)) : 0; }
    case "dance": return 0.5 + 0.5 * Math.sin(t * Math.PI * 1.9 + own * 0);
  }
}

// ── the full body ──────────────────────────────────────────────────────────
const [UP, FWD, LEFT] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)];
const [_a, _b, _c, _d, _e, _f] = Array.from({ length: 6 }, () => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
const [_q, _r, _s] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const [_m, _n] = [new THREE.Matrix4(), new THREE.Matrix4()];
/** Turns a joint by `w` (a turn of the world). */
const turn = (o: THREE.Object3D, w: THREE.Quaternion) => {
  o.parent!.getWorldQuaternion(_s);
  o.quaternion.premultiply(_r.copy(_s).invert().multiply(w).multiply(_s));
  o.updateWorldMatrix(false, true);
};
const ARMS = [[BI.armp, BI.forep, BI.twistp, BI.handp], [BI.armn, BI.foren, BI.twistn, BI.handn]] as const;
const FINGERS = [BI.fingp, BI.fingn] as const;
/** Upper arm, forearm and hand just so; the wrist's turn is shared with the forearm. */
export function setArm(ath: Athlete, s: 0 | 1, a: Arm): void {
  const [u, l, tw, h] = ARMS[s].map((i) => ath.bones[i]!) as [THREE.Bone, THREE.Bone, THREE.Bone, THREE.Bone];
  const world = (v: V3, o: THREE.Vector3) => o.set(...(v as [number, number, number])).applyQuaternion(_q.setFromRotationMatrix(_m.extractRotation(ath.root.matrixWorld)));
  const [S, E, W] = [u.getWorldPosition(_a), l.getWorldPosition(_b), h.getWorldPosition(_c)], [L1, L2] = [S.distanceTo(E), E.distanceTo(W)];
  const to = ath.root.localToWorld(_d.set(...(a.at as [number, number, number])).multiplyScalar(ath.H)).sub(S), far = Math.min(to.length(), (L1 + L2) * 0.985), dir = to.normalize();
  const x = (far * far + L1 * L1 - L2 * L2) / (2 * far), high = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const pole = world(a.elbow, _e);
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const elbow = _f.copy(dir).multiplyScalar(x).addScaledVector(pole, high), wrist = dir.clone().multiplyScalar(far);
  turn(u, new THREE.Quaternion().setFromUnitVectors(E.clone().sub(S).normalize(), elbow.clone().normalize()));
  l.getWorldPosition(_b), h.getWorldPosition(_c);
  turn(l, new THREE.Quaternion().setFromUnitVectors(_c.sub(_b).normalize(), wrist.clone().sub(elbow).normalize()));
  // The palm: most of its turn is the forearm's own, about itself.
  const fore = wrist.sub(elbow).normalize(), want = world(a.palm, new THREE.Vector3()), is = new THREE.Vector3(), at = new THREE.Vector3();
  ath.palm(s, at, is);
  const [p, q] = [is.addScaledVector(fore, -is.dot(fore)).normalize(), want.clone().addScaledVector(fore, -want.dot(fore)).normalize()];
  const angle = Math.atan2(p.clone().cross(q).dot(fore), p.dot(q));
  turn(tw, new THREE.Quaternion().setFromAxisAngle(fore, angle * 0.62));
  // And the hand itself, all the way.
  const basis = (y: THREE.Vector3, z: THREE.Vector3, o: THREE.Matrix4) => { const zz = z.clone().addScaledVector(y, -z.dot(y)).normalize(); return o.makeBasis(y.clone().cross(zz), y, zz); };
  ath.palm(s, at, is);
  const now = ath.bones[FINGERS[s]]!.getWorldPosition(new THREE.Vector3()).sub(h.getWorldPosition(_c)).normalize();
  const rot = basis(world(a.along, new THREE.Vector3()).normalize(), want.normalize(), _m).multiply(basis(now, is.clone().normalize(), _n).invert());
  turn(h, new THREE.Quaternion().setFromRotationMatrix(rot));
}
export const blend = (a: Arm, b: Partial<Arm> | null | undefined, k: number): Arm => {
  if (!b || k <= 0) return a;
  const mix = (x: V3, y: V3 | undefined): V3 => (y ? [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k] : x);
  return { ...a, at: mix(a.at, b.at), elbow: mix(a.elbow, b.elbow), palm: mix(a.palm, b.palm), along: mix(a.along, b.along) };
};
const LEGS = [[BI.thighp, BI.footp], [BI.thighn, BI.footn]] as const;
/** Puts somebody who stands (the game's own pose, already in his bones) into this way of standing. Once; `flip`: the same way round the other side. */
export function takeStance(ath: Athlete, w: Way): void {
  const bones = ath.bones, H = ath.H, root = ath.root;
  root.updateMatrixWorld(true);
  const about = (axis: THREE.Vector3, by: number) => new THREE.Quaternion().setFromAxisAngle(axis.clone().applyQuaternion(root.getWorldQuaternion(_q)), by);
  // Feet first: where each is to be. The one he stands on under him, the other out, ahead, turned.
  const feet = LEGS.map(([, f], s) => {
    const at = root.worldToLocal(bones[f]!.getWorldPosition(new THREE.Vector3())), out = s ? -1 : 1, free = w.on !== 0 && (s ? w.on === 1 : w.on === -1), way = bones[f]!.getWorldQuaternion(new THREE.Quaternion());
    const [dx, dz, yaw] = free ? w.free : ([w.on ? -0.012 : w.free[0] * 0.5, 0, w.on ? 0.12 : w.free[2] * 0.6] as V3);
    // (Feet as the game has them stand ready to run: closer together for somebody who waits.)
    at.x = out * (Math.min(Math.abs(at.x), 0.062 * H) + dx * H);
    at.z = at.z * 0.3 + (dz + (w.ahead ?? 0)) * H;
    return { at: root.localToWorld(at), way: way.premultiply(about(UP, out * yaw)), yaw: out * yaw };
  });
  const hips = bones[BI.hips]!, tilt = (w.hip ?? 0.085) * w.on;
  hips.position.x += (w.sway ?? 0.028) * w.on * H;
  // (Standing easy the legs are nearly straight.)
  root.updateMatrixWorld(true);
  turn(hips, about(FWD, tilt));
  LEGS.forEach(([t], s) => turn(bones[t]!, about(UP, feet[s]!.yaw * 0.8)));
  const long = (bones[BI.shinp]!.position.length() + bones[BI.footp]!.position.length()) * 0.994;
  let up = 0.05 * H;
  LEGS.forEach(([t], s) => {
    if (w.on !== 0 && (s ? w.on === 1 : w.on === -1)) return;
    const [h, f] = [bones[t]!.getWorldPosition(_a), feet[s]!.at];
    up = Math.min(up, Math.sqrt(Math.max(0, long ** 2 - (h.x - f.x) ** 2 - (h.z - f.z) ** 2)) - (h.y - f.y));
  });
  hips.position.y += up - 0.004 * H;
  root.updateMatrixWorld(true);
  const legs = ath as unknown as { bend(i: number, to: THREE.Vector3, foot: boolean, end: number): void; fingers(k: number): void };
  LEGS.forEach(([t, f], s) => {
    legs.bend(t, feet[s]!.at, true, 2);
    root.updateMatrixWorld(true);
    bones[f]!.quaternion.copy(bones[f]!.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(feet[s]!.way));
  });
  root.updateMatrixWorld(true);
  // The trunk straightens over the tilted hips, and past it: the shoulders lie the other way.
  const [bow, lie, round] = w.trunk ?? [0, 0, 0];
  for (const [b, k, r] of [[BI.spine, 0.62, 0.4], [BI.chest, 0.78, 0.6]] as const) turn(bones[b]!, about(FWD, -tilt * k - lie * r)), turn(bones[b]!, about(LEFT, bow * r)), turn(bones[b]!, about(UP, round * r));
  const [nod, ear, to] = w.head ?? [0, 0, 0];
  for (const [b, r] of [[BI.neck, 0.4], [BI.head, 0.6]] as const) turn(bones[b]!, about(UP, to * r)), turn(bones[b]!, about(FWD, -ear * r + tilt * 0.2)), turn(bones[b]!, new THREE.Quaternion().setFromAxisAngle(LEFT.clone().applyQuaternion(root.getWorldQuaternion(_q)).applyAxisAngle(UP, to), nod * r));
  w.arms.forEach((a, s) => {
    ath.shape[s as 0 | 1] = a.hand ?? "easy";
    setArm(ath, s as 0 | 1, a);
  });
  if (ath.hasFingers) legs.fingers(1);
  root.updateMatrixWorld(true);
}

/** How much a small one stirs where he stands, and how quickly (the shader in figures.ts). Children never quite still, old people hardly; who tells or dances, most. */
export const stirOf = (way: WayName | undefined, age: number, sits = false): [much: number, quick: number] => {
  if (sits) return [0.12, 0.8];
  if (way === "dances") return [1.5, 3.4];
  if (way === "claps") return [0.9, 3];
  if (way === "tells" || way === "laughs" || way === "waves") return [1, 1.7];
  return age < 13 ? [0.9, 1.9] : age > 60 ? [0.3, 0.6] : [0.5, 0.9];
};
/** Somebody who dances: hips from side to side and down on the beat, feet where they are, the shoulders against them. `base`: how he stood before it. */
export class Groove {
  private readonly hips: THREE.Vector3;
  private readonly was: [THREE.Object3D, THREE.Quaternion][];
  private readonly feet: { at: THREE.Vector3; way: THREE.Quaternion }[];
  constructor(private readonly ath: Athlete, private readonly own: number) {
    const b = ath.bones;
    ath.root.updateMatrixWorld(true);
    this.hips = b[BI.hips]!.position.clone();
    this.was = LEGS.flatMap(([t]) => [0, 1, 2].map((k): [THREE.Object3D, THREE.Quaternion] => [b[t + k]!, b[t + k]!.quaternion.clone()]));
    const inv = ath.root.matrixWorld.clone().invert(), over = ath.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.feet = LEGS.map(([, f]) => ({ at: b[f]!.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv), way: over.clone().multiply(b[f]!.getWorldQuaternion(new THREE.Quaternion())) }));
  }
  step(t: number): void {
    const { ath } = this, b = ath.bones, H = ath.H, w = t * Math.PI * 1.9 + (this.own % 2) * Math.PI, side = Math.sin(w), down = Math.abs(Math.sin(w));
    b[BI.hips]!.position.copy(this.hips);
    b[BI.hips]!.position.x += side * 0.05 * H;
    b[BI.hips]!.position.y -= (0.014 + 0.036 * (1 - down)) * H;
    for (const [o, q] of this.was) o.quaternion.copy(q);
    ath.root.updateMatrixWorld(true);
    const legs = ath as unknown as { bend(i: number, to: THREE.Vector3, foot: boolean, end: number): void }, over = ath.root.getWorldQuaternion(new THREE.Quaternion());
    LEGS.forEach(([l, f], k) => {
      legs.bend(l, ath.root.localToWorld(this.feet[k]!.at.clone()), true, 2);
      ath.root.updateMatrixWorld(true);
      b[f]!.quaternion.copy(b[f]!.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(over.clone().multiply(this.feet[k]!.way)));
    });
    const fwd = FWD.clone().applyQuaternion(over);
    turn(b[BI.spine]!, new THREE.Quaternion().setFromAxisAngle(fwd, side * 0.12));
    turn(b[BI.chest]!, new THREE.Quaternion().setFromAxisAngle(UP, side * 0.2));
    turn(b[BI.neck]!, new THREE.Quaternion().setFromAxisAngle(fwd, -side * 0.12));
    ath.root.updateMatrixWorld(true);
  }
}

/** On top of how the head stands (each picture, after breathing): as far as `k` toward where `then` has it. */
export function turnHead(ath: Athlete, w: Way, k: number): void {
  const [a, b] = [w.head ?? [0, 0, 0], w.then!.head!], face = ath.root.getWorldQuaternion(new THREE.Quaternion());
  ath.bones[BI.neck]!.updateWorldMatrix(true, true);
  for (const [i, r] of [[BI.neck, 0.4], [BI.head, 0.6]] as const) {
    turn(ath.bones[i]!, new THREE.Quaternion().setFromAxisAngle(UP, (b[2] - a[2]) * k * r));
    turn(ath.bones[i]!, new THREE.Quaternion().setFromAxisAngle(LEFT.clone().applyQuaternion(face).applyAxisAngle(UP, a[2] + (b[2] - a[2]) * k), (b[0] - a[0]) * k * r));
  }
}

// ── the small ones ─────────────────────────────────────────────────────────
/** The courts' own figure is this high where the full one is 1 (its shoulders at 4.72, a full one's at 0.815). */
const S = 5.79;
export interface FarPose { drop: number; knee: [number, number, number]; foot: [number, number, number]; lean: number; right: { elbow: [number, number, number]; hand: [number, number, number]; raise: number }; left: { elbow: [number, number, number]; hand: [number, number, number]; raise: number }; phone?: boolean }
/** The same way of standing for a small figure: its arms (x away from the body on either side), how it leans. */
export function farPose(w: Way): FarPose {
  const arm = (a: Arm, s: 1 | -1) => {
    const sh = new THREE.Vector3(0.9, 4.72, 0), hand = new THREE.Vector3(a.at[0] * s * S * 1.06, a.at[1] * S, a.at[2] * S * 0.98), [L1, L2] = [1.1, 1.02];
    const d = hand.clone().sub(sh), far = Math.min(d.length(), (L1 + L2) * 0.985);
    d.normalize();
    const x = (far * far + L1 * L1 - L2 * L2) / (2 * far), pole = new THREE.Vector3(a.elbow[0] * s, a.elbow[1], a.elbow[2]);
    pole.addScaledVector(d, -pole.dot(d)).normalize();
    const e = sh.clone().addScaledVector(d, x).addScaledVector(pole, Math.sqrt(Math.max(0, L1 * L1 - x * x))), h = sh.clone().addScaledVector(d, far);
    return { elbow: e.toArray() as [number, number, number], hand: h.toArray() as [number, number, number], raise: 1 };
  };
  return { drop: 0, knee: [0.42, 1.62, 0.05], foot: [0.44 + w.free[0] * 1.6, 0.2, 0.02], lean: (w.trunk?.[0] ?? 0) * 0.9, right: arm(w.arms[1], -1), left: arm(w.arms[0], 1), ...(w.holds?.what === "phone" ? { phone: true } : {}) };
}
