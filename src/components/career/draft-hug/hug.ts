/**
 * Draft night: his name is called, and his parent holds him (the trailer's hug, promo/tools/17-hug.js, fitted to any two sizes).
 * This file only says where the two stand and what their bodies do at each moment; hug-night.tsx draws it.
 */
import * as THREE from "three";
import { Drive, lengthOf, type Athlete } from "@/components/rebuild/athlete/athlete";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import type { Face, Features } from "@/components/rebuild/athlete/mood";
import { clearArm, type Posed } from "@/components/rebuild/nba/gameday/post-contact";

/** Seconds: the name is read and his face changes; it cuts to the hug, which holds still; it fades to the stage. */
export const HEARS = 0.3;
export const HOLDS = 1.05;
export const ENDS = 4.8;

export interface Person {
  /** Moved and turned by the hug; the man himself stands in it at nought. */
  at: THREE.Object3D;
  ath: Athlete;
  face: Face | null;
  H: number;
}

const ease = (x: number) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};
const mix = (a: Partial<Features>, b: Partial<Features>, k: number) =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((f) => [f, (a[f as keyof Features] ?? 0) * (1 - k) + (b[f as keyof Features] ?? 0) * k])) as Partial<Features>;
const WAIT = { smile: -0.1, press: 0.5, brow: 0.25, inner: 0.55, eyes: 0.25 };
/** He hears it: eyes wide, mouth coming open, still growing when it cuts. */
const WOW = { smile: 0.15, open: 0.55, wide: -0.1, brow: 1, inner: 0.6, eyes: 1, teeth: 0.6 };
const JOY = { smile: 0.35, inner: 0.95, brow: 0.2, eyes: -0.7, under: 0.3 };
const MELT = { smile: 0.1, press: 0.1, inner: 1, brow: 0.15, eyes: -0.65, under: 0.3, frown: 0.15 };
const PROUD = { smile: 0.3, brow: 0.1, inner: 1, eyes: -0.6, under: 0.3 };

/** What the faces and the little squeeze do at `t`. The arms do not move: they are round from the cut on. */
export function at(t: number) {
  return {
    hears: ease((t - HEARS) / 0.55),
    joy: ease((t - 2.8) / 0.9),
    squeeze: Math.sin(Math.PI * ease((t - 2.3) / 1.2)),
  };
}

const bone = (n: (typeof BONES)[number]) => BONES.indexOf(n);
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const turn = (p: Person, n: (typeof BONES)[number], x: number, y = 0, z = 0) => p.ath.bones[bone(n)]!.quaternion.multiply(Q.setFromEuler(E.set(x, y, z)));
const where = (p: Person, n: (typeof BONES)[number], out: THREE.Vector3) => p.ath.bones[bone(n)]!.getWorldPosition(out);

const smooth = THREE.MathUtils.smoothstep;
/**
 * The side of the trunk under the arm follows the upper arm a little. An arm raised to hold somebody drags it out into a round flap, so
 * here it stays with the chest. On its own copy of the shape: everybody else's is untouched.
 */
function sides(p: Person) {
  const chest = bone("chest");
  const arms = [bone("armp"), bone("armn")];
  p.at.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.geometry.attributes["aR"] || mesh.userData["sides"]) return;
    mesh.userData["sides"] = true;
    const g = (mesh.geometry = mesh.geometry.clone());
    const rest = g.attributes["aR"]!;
    const to = g.attributes["skinIndex"]!;
    const much = g.attributes["skinWeight"]!;
    for (let v = 0; v < rest.count; v++) {
      const y = rest.getY(v);
      // All of it on the side itself, none out on the arm or up at the shoulder.
      const keep = (1 - smooth(Math.abs(rest.getX(v)), 0.165, 0.2)) * (1 - smooth(y, 0.73, 0.81)) * smooth(y, 0.55, 0.62);
      if (keep <= 0) continue;
      const slots = [0, 1, 2, 3];
      const home = slots.find((k) => to.getComponent(v, k) === chest) ?? slots.find((k) => much.getComponent(v, k) === 0);
      if (home === undefined) continue;
      let moved = 0;
      for (const k of slots) {
        if (!arms.includes(to.getComponent(v, k))) continue;
        const w = much.getComponent(v, k);
        moved += w * keep;
        much.setComponent(v, k, w * (1 - keep));
      }
      if (!moved) continue;
      to.setComponent(v, home, chest);
      much.setComponent(v, home, much.getComponent(v, home) + moved);
    }
  });
}

/**
 * Once, before the first moment. `asMade`: his underarm stays as the body moves it. Over a long sleeve the change above drew a sharp-edged
 * lighter patch on the arm (found filming trailer 3).
 */
export function ready(p: Person, asMade = false) {
  if (!asMade) sides(p);
  p.ath.stop();
  p.ath.play("tl_easy" as never, lengthOf("tl_easy" as never, true), { hold: true, in: 0.01 });
}

function stand(p: Person, u: number, t: number) {
  const { ath } = p;
  ath.seek(u % 1);
  ath.shape[0] = ath.shape[1] = "easy";
  ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: t, seed: 0.3, hoops: true, stand: "i_tall" } as never);
  const drive = new Drive();
  drive.look = 0;
  ath.finish(drive, 1 / 60, true);
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const DIR = new THREE.Vector3();

/** Trunk and head, in heights: how thick each is, for how near the two may stand. */
const TRUNK: readonly [(typeof BONES)[number], number][] = [["hips", 0.062], ["chest", 0.07], ["neck", 0.04], ["head", 0.052]];
/** How far (feet) one's trunk or head is inside the other's: nought or less when they only touch. */
export function inside(a: Person, b: Person) {
  let worst = -9;
  for (const [x, r] of TRUNK)
    for (const [y, s] of TRUNK) {
      const d = where(a, x, A).distanceTo(where(b, y, B));
      worst = Math.max(worst, r * a.H + s * b.H - d);
    }
  return worst;
}

/**
 * Every number of the one pose, each tried on the screen. Turns are radians of a bone; `side`, `high` and places on a body are in
 * that body's height; `yaw` is how far round from the side toward behind the parent the pair is seen.
 * `tall` is for two of a size, `low` for a parent well below him.
 */
export const TUNE = {
  tall: {
    yaw: 0.65, inward: 0.21, headBack: 1, side: 0.1, gap: 0.22, bend: 0.1, sink: 0,
    him: { spine: [0.1, 0, 0], chest: [0.08, 0, 0], neck: [0, 0.15, 0], head: [-0.15, 0.35, 0] },
    them: { spine: [0.06, 0, 0], chest: [0, 0, 0], neck: [-0.05, -0.35, 0], head: [-0.05, -0.75, -0.1] },
    /** The parent's hands: behind his neck (from where on his head, in his head's own turn) and low on his back. */
    headArm: 1, head: [1, -0.6, -0.4], headR: 0.06, headUp: -0.04, backHigh: -0.3,
    /** His hands behind the parent: how far up their back (0 the small of it, 1 the shoulders) and how far round each side. */
    near: [0.45, 0.8], far: [0.8, -1.2], nearR: 0.14, fingers: [-0.1, 1, -0.5],
    dist: 1.6, drop: 0.14, lift: 0.12, shift: 0,
  },
  low: {
    yaw: 0.45, inward: 0.14, headBack: 1, side: 0.1, gap: 0.25, bend: 0.2, sink: 0.15,
    him: { spine: [0.1, 0, 0], chest: [0.08, 0, 0], neck: [0, 0.15, 0], head: [-0.15, 0.35, 0] },
    them: { spine: [0.06, 0, 0], chest: [0, 0, 0], neck: [-0.05, -0.35, 0], head: [-0.05, -0.75, -0.1] },
    headArm: 1, head: [1, -0.6, -0.4], headR: 0.06, headUp: -0.04, backHigh: -0.3,
    near: [-0.2, 0.5], far: [0.6, -0.5], nearR: 0.092, fingers: [-0.1, 1, -0.5],
    dist: 1.75, drop: 0.2, lift: 0.12, shift: 0.02,
  },
  /** A player more than `over` feet taller than the parent: they stand on a step (their feet are out of the picture), `to` feet under him. */
  step: { over: 0.7, to: 0.3 },
};

/** So far apart their heads stand at least, in the two heights together: cheek to cheek, neither face in the other. */
const HEADS = 0.085;

/** The parent is well below him: their head is under his, not beside it. */
const low = (him: Person, them: Person) => under(him, them) > 0.35;
/** How far the parent is raised, and how far under him that leaves them. */
const rise = (him: Person, them: Person) => (him.H - them.H > TUNE.step.over ? him.H - them.H - TUNE.step.to : 0);
const under = (him: Person, them: Person) => him.H - them.H - rise(him, them);
const cut = (him: Person, them: Person) => (low(him, them) ? TUNE.low : TUNE.tall);
/** Which way his face points in the hug (round from +z), and how far off it the camera stands in the first close-up. */
const faceYaw = (n: typeof TUNE.tall) => n.yaw - Math.PI / 2 + n.him.neck[1]! + n.him.head[1]!;
const OFF = 0.28;

/** A hand onto him: reached toward a place on him, then laid on it, palm in. `round`: the middle of what it lies on. */
function lay(p: Person, s: 0 | 1, round: THREE.Vector3, out: THREE.Vector3, r: number) {
  p.ath.stretch(s, C.copy(round).addScaledVector(out, r), 1);
  p.ath.hug(s, round, r, 1);
}

/** The hand turned on its palm until the fingers point `to`, as near as the palm lets them: flat across a back, not hanging off it. */
function level(p: Person, s: 0 | 1, to: readonly number[]) {
  const hand = p.ath.bones[bone(s ? "handn" : "handp")]!;
  p.ath.palm(s, A, B);
  hand.getWorldPosition(C);
  const along = A.sub(C).addScaledVector(B, -0.024 * p.H).normalize();
  const want = DIR.set(to[0]!, to[1]!, to[2]!).addScaledVector(B, -(to[0]! * B.x + to[1]! * B.y + to[2]! * B.z)).normalize();
  const turned = new THREE.Quaternion().setFromUnitVectors(along, want);
  const parent = hand.parent!.getWorldQuaternion(new THREE.Quaternion());
  hand.quaternion.premultiply(parent.clone().invert().multiply(turned).multiply(parent));
  hand.updateWorldMatrix(false, true);
}

type Kept = { bones: [THREE.Vector3, THREE.Quaternion][]; at: THREE.Vector3 };
const keep = (p: Person): Kept => ({ bones: p.ath.bones.map((b) => [b.position.clone(), b.quaternion.clone()]), at: p.at.position.clone() });
function put(p: Person, k: Kept) {
  p.ath.bones.forEach((b, i) => (b.position.copy(k.bones[i]![0]), b.quaternion.copy(k.bones[i]![1])));
  p.at.position.copy(k.at);
}
const SIGN = [-1, 1] as const;
/** Square to the other, and `inward` further round toward them, since they stand a little past each other. */
const facing = (p: Person, side: 0 | 1, inward = 0) => p.at.rotation.set(0, (SIGN[side] * Math.PI) / 2 - inward, 0);

/** The one pose, worked out once: him standing alone, and the two holding each other. */
function work(him: Person, them: Person) {
  const n = cut(him, them);
  const size = (him.H + them.H) / 2;
  him.at.position.set(0, 0, 0);
  facing(him, 0);
  stand(him, 0.3, 0);
  him.at.updateMatrixWorld(true);
  const alone = keep(him);

  // A parent well below him may not get a hand to his neck: then he comes down further, a little at a time.
  let best: (ReturnType<typeof held> & { more: number }) | null = null;
  for (let more = 0; more <= (low(him, them) ? 0.31 : 0); more += 0.15) {
    const h = held(him, them, n, more);
    if (!best || h.miss < best.miss - 0.04) best = { ...h, more };
    if (h.miss < 0.09 * them.H) break;
  }
  return { alone, him: best!.him, them: best!.them };
}

/** The two holding each other, with him come down `more` than usual; `miss`: how far (feet) the parent's hand is from where it should lie. */
function held(him: Person, them: Person, n: typeof TUNE.tall, more: number) {
  const size = (him.H + them.H) / 2;
  let gap = n.gap * size;
  const bend = n.bend + more;
  const sink = under(him, them) > 0 ? Math.min(n.sink + more * 0.5, under(him, them) / him.H) * under(him, them) : 0;
  for (let go = 0; go < 8; go++) {
    him.at.position.set(gap / 2, -sink, n.side * size);
    them.at.position.set(-gap / 2, rise(him, them), -n.side * size);
    facing(him, 0, n.inward);
    facing(them, 1, n.inward);
    stand(him, 0.3, 0);
    stand(them, 0.5, 0);
    for (const [p, t, down] of [[him, n.him, bend], [them, n.them, 0]] as const) {
      turn(p, "spine", t.spine[0]! + down * 0.55, t.spine[1]!, t.spine[2]!);
      turn(p, "chest", t.chest[0]! + down * 0.45, t.chest[1]!, t.chest[2]!);
      turn(p, "neck", t.neck[0]!, t.neck[1]!, t.neck[2]!);
      turn(p, "head", t.head[0]! - down * 0.45, t.head[1]! + n.headBack * n.inward, t.head[2]!);
    }
    him.at.updateMatrixWorld(true);
    them.at.updateMatrixWorld(true);
    // Neither goes into the other: where the trunks or heads meet, they stand that much further off.
    const over = Math.max(inside(him, them), HEADS * (him.H + them.H) - where(him, "head", A).distanceTo(where(them, "head", B)));
    if (over <= 0.04 || go === 7) break;
    gap += over * 0.8;
  }

  // The parent's hands first: his arms go round outside them. The back of his head is where he has turned it.
  const arm = n.headArm as 0 | 1;
  him.ath.bones[bone("head")]!.getWorldQuaternion(Q);
  where(him, "head", A).addScaledVector(DIR.set(0, 1, 0).applyQuaternion(Q), n.headUp * him.H);
  DIR.set(n.head[0]!, n.head[1]!, n.head[2]!).normalize().applyQuaternion(Q);
  lay(them, arm, A, DIR, n.headR * him.H);
  const want = A.clone().addScaledVector(DIR, n.headR * him.H);
  where(him, "spine", A).lerp(where(him, "chest", B), n.backHigh);
  lay(them, (1 - arm) as 0 | 1, A, DIR.set(1, 0, arm ? -0.5 : 0.5).normalize(), 0.092 * him.H);
  // His: the one by the camera low round the parent's back, the other higher.
  for (const [s, [high, side]] of [[0, n.near], [1, n.far]] as const) {
    where(them, "spine", A).lerp(where(them, "chest", B), high!);
    lay(him, s, A, DIR.set(-1, 0, side!).normalize(), (s ? 0.092 : n.nearR) * them.H);
    // The one the camera sees: flat on the back, fingers up. Turned, then laid again, since turning it moved its palm.
    if (s === 0) {
      level(him, 0, n.fingers);
      where(them, "spine", A).lerp(where(them, "chest", B), high!);
      lay(him, 0, A, DIR.set(-1, 0, side!).normalize(), n.nearR * them.H);
      level(him, 0, n.fingers);
    }
  }
  const posed = (p: Person): Posed => ({ bones: p.ath.bones, H: p.H });
  for (let go = 0; go < 6; go++) {
    for (const s of [0, 1] as const) clearArm(posed(them), s, posed(him));
    for (const s of [0, 1] as const) clearArm(posed(him), s, posed(them));
  }
  level(him, 0, n.fingers);
  return { miss: them.ath.palm(arm, new THREE.Vector3()).distanceTo(want), him: keep(him), them: keep(them) };
}

const worked = new WeakMap<Person, { them: Person; key: string; kept: ReturnType<typeof work> }>();
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Both of them, `t` seconds in. Before the cut he is alone, turned to the camera; from it on they hold one pose and only breathe.
 * His face points one way in every shot, so his skin has one light in all of them.
 */
export function pose(him: Person, them: Person, t: number, dt = 1 / 30) {
  const m = at(t);
  const n = cut(him, them);
  const key = JSON.stringify([n, TUNE.step]);
  let w = worked.get(him);
  if (!w || w.them !== them || w.key !== key) worked.set(him, (w = { them, key, kept: work(him, them) }));
  const hugging = t >= HOLDS;
  them.at.visible = hugging;
  const breath = Math.sin(t * 2.4);

  if (!hugging) {
    put(him, w.kept.alone);
    // His face points where it will in the hug, so the lamps find the same skin in both; the camera comes round to him (view).
    him.at.rotation.set(0, faceYaw(n), 0);
  } else {
    put(him, w.kept.him);
    put(them, w.kept.them);
    facing(him, 0, n.inward);
    facing(them, 1, n.inward);
    const close = 0.012 * m.squeeze * (him.H + them.H) / 2;
    him.at.position.x -= close;
    them.at.position.x += close;
    turn(him, "chest", 0.008 * breath);
    turn(them, "chest", -0.008 * breath);
    for (const p of [him, them]) {
      p.at.position.applyAxisAngle(UP, n.yaw);
      p.at.rotation.y += n.yaw;
    }
  }
  him.face?.wears({ ...(!hugging ? mix(WAIT, WOW, m.hears) : mix(MELT, JOY, m.joy)), shut: hugging ? 1 : 0, tears: hugging ? 1 : 0 });
  them.face?.wears({ ...PROUD, shut: 1 });
  him.face?.frame(hugging && t - dt < HOLDS ? 5 : dt);
  them.face?.frame(hugging && t - dt < HOLDS ? 5 : dt);
  him.at.updateMatrixWorld(true);
  them.at.updateMatrixWorld(true);
}

/** Where to look from, for a screen this shape: close on him while he hears it, then the two of them, cheek to cheek. */
export function view(him: Person, them: Person, t: number, aspect: number, cam: THREE.PerspectiveCamera) {
  const size = (him.H + them.H) / 2 / 6.4;
  const n = cut(him, them);
  cam.aspect = aspect;
  cam.fov = 30;
  // (A phone lying down is short: from farther back, or the taller head went out at the top.)
  const tanW = Math.tan((30 * Math.PI) / 360) * (aspect > 1.5 ? 0.95 : Math.min(aspect, 1.2));
  if (t < HOLDS) {
    where(him, "head", A);
    const d = ((1.65 - 0.3 * ease(t / HOLDS)) * size) / tanW;
    const from = faceYaw(n) - OFF;
    cam.position.set(A.x + Math.sin(from) * d, A.y - 0.05 * size, A.z + Math.cos(from) * d);
    cam.lookAt(A.x, A.y - 0.05 * size, A.z);
  } else {
    where(him, "head", A);
    where(them, "head", B);
    const mid = C.copy(A).add(B).multiplyScalar(0.5);
    // (A little to one side of the two, where the parent's hand is.)
    mid.x += n.shift * size;
    const d = ((n.dist - 0.02 * (t - HOLDS)) * size) / tanW;
    DIR.set(0, n.lift, 1).normalize();
    cam.position.copy(mid).addScaledVector(DIR, d);
    cam.lookAt(mid.x, mid.y - n.drop * size, mid.z);
  }
  cam.updateProjectionMatrix();
}
