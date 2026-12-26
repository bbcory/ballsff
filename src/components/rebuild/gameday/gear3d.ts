/**
 * Jump In's player model — the hook for extra gear (Career mode: visors, sleeves, bands, towels, back plates…).
 *
 * The model itself draws a helmet, jersey, pants, gloves and shoes. Anything more is drawn by whoever owns the gear
 * (the Career football world chat) in its own files, through this one hook:
 *
 *   registerGearDresser((parts, ctx) => { parts.forearm[1].add(mySleeveMesh); return () => dispose(); });
 *
 * The dresser is called once for each player who has a `GearPick`, right after his body is built. `parts` are the
 * joints of his skeleton: add meshes to them and they move with him. Return a function to clean up (it runs when the
 * player is rebuilt or the field closes). Nothing calls a dresser unless a career game hands the field gear picks
 * (PlayField `career.gear`), so every other game is untouched.
 *
 * Sizes are the model's own units: he stands about 1.85 tall before his height is applied (HEAD_Y, HIP, THIGH, SHIN,
 * UPPER in body3d.ts are the measurements). Each joint's own space: +y up the bone toward the body, the limb
 * hanging down −y from it (an upper arm runs from the shoulder joint to y = −UPPER, a forearm from the elbow to about
 * y = −0.3, a shin from the knee to y = −SHIN). `hand` and `foot` sit at the wrist and the ankle.
 */
import type * as THREE from "three";

export interface GearParts {
  /** The whole player (already scaled to his height). */
  root: THREE.Object3D;
  pelvis: THREE.Object3D;
  /** Chest and back: a back plate, a towel at the waist (use `pelvis`), a neck roll. */
  torso: THREE.Object3D;
  /** The helmet's joint: visors, a mouthpiece, eye black. */
  head: THREE.Object3D;
  /** [left, right] for each of these. */
  upperArm: [THREE.Object3D, THREE.Object3D];
  forearm: [THREE.Object3D, THREE.Object3D];
  hand: [THREE.Object3D, THREE.Object3D];
  thigh: [THREE.Object3D, THREE.Object3D];
  shin: [THREE.Object3D, THREE.Object3D];
  foot: [THREE.Object3D, THREE.Object3D];
}

export interface GearCtx {
  /** Option id (or #rrggbb for a color slot) by gear slot key, straight from the career player's outfit. */
  pick: Record<string, string>;
  /** His team's colors as the model paints them, and his skin, all #rrggbb. */
  colors: { jersey: string; trim: string; pants: string; sock: string; shoe: string; glove: string; skin: string };
  /** A lineman's build (wider everything). */
  big: boolean;
}

export type GearDresser = (parts: GearParts, ctx: GearCtx) => void | (() => void);

let dresser: GearDresser | null = null;
/** Set (or clear, with null) the one function that draws extra gear. The last one registered wins. */
export const registerGearDresser = (fn: GearDresser | null) => void (dresser = fn);
export const gearDresser = () => dresser;

let coming: Promise<unknown> | null = null;
/** The gear's own files are on their way: the field waits for them before it makes a man (stage3d.ts stageReady), or he would stand there without. */
export const gearComing = (p: Promise<unknown>) => void (coming = p.catch(() => undefined));
export const gearHere = (): Promise<unknown> | null => coming;
