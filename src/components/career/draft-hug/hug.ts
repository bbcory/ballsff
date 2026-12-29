/**
 * Draft night: his name is called, and his parent holds him (the trailer's hug, promo/tools/17-hug.js, fitted to any two sizes).
 * This file only says where the two stand and what their bodies do at each moment; hug-night.tsx draws it.
 */
import * as THREE from "three";
import { Drive, lengthOf, type Athlete } from "@/components/rebuild/athlete/athlete";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import type { Face, Features } from "@/components/rebuild/athlete/mood";
import { clearArm, type Posed } from "@/components/rebuild/nba/gameday/post-contact";

/** Seconds: the name is read, the face changes; the parent has him; it fades to the stage. */
export const HEARS = 0.4;
export const HOLDS = 1.45;
export const ENDS = 5.2;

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
const WOW = { smile: 0.15, open: 0.38, wide: -0.1, brow: 0.9, inner: 0.6, eyes: 0.55, teeth: 0.6 };
const JOY = { smile: 1, open: 0.45, wide: 0.3, teeth: 1, brow: 0.3, inner: 0.95, eyes: -0.75, under: 1, fold: 1, frown: 0.35 };
const MELT = { smile: 0.15, press: 0.2, inner: 1, brow: 0.15, eyes: -0.65, under: 0.6, frown: 0.45, fold: 0.4 };
const PROUD = { smile: 0.8, wide: 0.15, brow: 0.1, inner: 1, eyes: -0.6, under: 1, fold: 1, press: 0.3 };

/** How far each has his eyes shut (0 to 1), and how far the arms have gone round. */
export function at(t: number) {
  const u = t - HOLDS + 0.3;
  return {
    hears: ease((t - HEARS) / 0.25),
    arms: ease(u / 0.55),
    shut: ease((u - 0.3) / 0.3),
    melt: ease((t - HOLDS) / 0.5),
    joy: ease((t - 2.9) / 0.9),
  };
}

const bone = (n: (typeof BONES)[number]) => BONES.indexOf(n);
const E = new THREE.Euler();
const Q = new THREE.Quaternion();
const turn = (p: Person, n: (typeof BONES)[number], x: number, y = 0, z = 0) => p.ath.bones[bone(n)]!.quaternion.multiply(Q.setFromEuler(E.set(x, y, z)));
const where = (p: Person, n: (typeof BONES)[number], out: THREE.Vector3) => p.ath.bones[bone(n)]!.getWorldPosition(out);

/** Once, before the first moment. */
export function ready(p: Person) {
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

/** The parent's hand on the back of his head: which arm, from where on it (his head's own: back is -z), how far off its middle. */
export const HAND = { s: 1, out: [0, 0.45, -1] as [number, number, number], r: 0.085, up: 0.045 };

/** A hand onto him: reached toward a place on him, then laid on it, palm in. `round`: the middle of what it lies on. */
function lay(p: Person, s: 0 | 1, round: THREE.Vector3, out: THREE.Vector3, r: number, k: number) {
  p.ath.stretch(s, C.copy(round).addScaledVector(out, r), k);
  p.ath.hug(s, round, r, k);
}

/** The parent is well below him: their head is under his, not in front of it. */
const low = (him: Person, them: Person) => him.H - them.H > 0.35;
/** How far each stands to the side, so the heads pass (times the size of the pair). */
const apart = (him: Person, them: Person) => (low(him, them) ? 0.3 : 0.5);

/**
 * Both of them, `t` seconds in. They face each other along x, a little to each other's side so the heads pass.
 * The taller one comes down to the other: it is what a seven-footer does with his mother.
 */
export function pose(him: Person, them: Person, t: number, dt = 1 / 30) {
  const m = at(t);
  const size = (him.H + them.H) / 2 / 6.4;
  const tall = (him.H - them.H) / size;
  const bend = Math.max(-0.45, Math.min(1.15, tall * 0.8));
  // (His arms go round below the shoulders, so the parent's can reach up to his head.)
  // (A lot taller: he sinks a little too, as with bent knees. The shot is from the waist up.)
  const sink = Math.max(0, tall - 0.15) * 0.55 * size;
  const near = ease((t - HOLDS + 0.45) / 0.55);
  const aside = apart(him, them) * size;
  const rock = 0.03 * Math.sin((t - HOLDS) * 3.2) * m.arms;

  him.face?.wears({ ...(t < HOLDS ? mix(WAIT, WOW, m.hears) : mix(mix(WOW, MELT, m.melt), JOY, m.joy)), shut: m.shut, tears: m.melt });
  them.face?.wears({ ...PROUD, shut: m.shut });

  // While he hears it he is alone in the picture.
  them.at.visible = t >= HOLDS - 0.45;
  let gap = (3.6 - (3.6 - 1.05) * near) * size;
  for (let go = 0; go < 6; go++) {
    him.at.position.set(gap / 2, -sink * near, aside);
    him.at.rotation.set(0, -Math.PI / 2 + rock, 0);
    them.at.position.set(-gap / 2, -Math.max(0, -tall - 0.15) * 0.55 * size * near, -aside);
    them.at.rotation.set(0, Math.PI / 2 + rock, 0);
    stand(him, 0.3 + t * 0.05, t);
    stand(them, 0.5 + t * 0.04, t);
    him.face?.frame(go ? 0 : dt);
    them.face?.frame(go ? 0 : dt);
    const k = m.arms;
    const down = Math.max(0, bend);
    const up = Math.max(0, -bend);
    turn(him, "spine", (0.1 + down * 0.55) * k);
    turn(him, "chest", (0.08 + down * 0.45) * k);
    turn(him, "neck", 0.1 * k, 0.1 * k, 0.12 * k);
    turn(him, "head", (0.06 - down * 0.45) * k, 0.45 * k, 0.16 * k);
    turn(them, "spine", (0.05 + up * 0.55) * k);
    turn(them, "chest", up * 0.4 * k);
    turn(them, "neck", -0.05 * k, 0, 0.1 * k);
    turn(them, "head", -0.05 * k, 0.2 * k, 0.16 * k);
    him.at.updateMatrixWorld(true);
    them.at.updateMatrixWorld(true);
    // Neither goes into the other: where the trunks or heads meet, they stand that much further off.
    const over = inside(him, them);
    if (over <= 0.04 || go === 5) break;
    gap += over * 1.1;
  }
  if (m.arms < 0.02) return;

  const k = m.arms;
  // The parent's hand on the back of his head, the other on his back. Theirs first: his arms go round outside them.
  // Where the back of his head is goes with how he has turned it.
  him.ath.bones[bone("head")]!.getWorldQuaternion(Q);
  where(him, "head", A).addScaledVector(DIR.set(0, 1, 0).applyQuaternion(Q), HAND.up * him.H);
  DIR.set(...HAND.out).normalize().applyQuaternion(Q);
  lay(them, HAND.s as 0 | 1, A, DIR, HAND.r * him.H, k);
  where(him, "chest", A).lerp(where(him, "spine", B), 0.6);
  lay(them, (1 - HAND.s) as 0 | 1, A, DIR.set(1, 0, -0.5).normalize(), 0.092 * him.H, k);
  for (const [s, high, side] of [[0, 0.15, 0.5], [1, -0.15, -0.5]] as const) {
    where(them, "spine", A).lerp(where(them, "chest", B), high);
    lay(him, s, A, DIR.set(-1, 0, side).normalize(), 0.092 * them.H, k);
  }
  const posed = (p: Person): Posed => ({ bones: p.ath.bones, H: p.H });
  for (let go = 0; go < 5; go++) {
    for (const s of [0, 1] as const) clearArm(posed(them), s, posed(him));
    for (const s of [0, 1] as const) clearArm(posed(him), s, posed(them));
  }
}

/** Where to look from, for a screen this shape: close on him while he hears it, then the two of them over the parent's shoulder. */
export function view(him: Person, them: Person, t: number, aspect: number, cam: THREE.PerspectiveCamera) {
  const size = (him.H + them.H) / 2 / 6.4;
  cam.aspect = aspect;
  const tanW = (fov: number) => Math.tan((fov * Math.PI) / 360) * Math.min(aspect, 1.2);
  if (t < HOLDS - 0.45) {
    cam.fov = 30;
    where(him, "head", A);
    const d = ((1.55 - 0.28 * ease(t / 1)) * size) / tanW(30);
    // (He faces -x.)
    cam.position.set(A.x - d, A.y - 0.1 * size, A.z + d * 0.22);
    cam.lookAt(A.x, A.y - 0.25 * size, A.z);
  } else {
    cam.fov = 33;
    where(him, "head", A);
    where(them, "head", B);
    const mid = C.copy(A).add(B).multiplyScalar(0.5);
    const u = t - HOLDS;
    const d = ((1.3 - 0.07 * Math.max(0, u)) * size) / tanW(33);
    // A shorter parent: from the side, his face over their shoulder. One his size: over the parent's shoulder, the two heads side by side.
    if (low(him, them)) DIR.set(-0.08 + 0.04 * u, 0.14, 1).normalize();
    else DIR.set(-0.62 + 0.03 * u, 0.15, 0.8).normalize();
    cam.position.copy(mid).addScaledVector(DIR, d);
    cam.lookAt(mid.x, mid.y - 0.38 * size, mid.z);
  }
  cam.updateProjectionMatrix();
}
