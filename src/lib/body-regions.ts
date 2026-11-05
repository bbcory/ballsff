/**
 * Maps a point on the anatomy model (meters, y up, feet at 0, face toward +z)
 * to one of the app's body regions. Pure so it can be tested and reused for taps.
 */
import type { BodyRegion } from "./injury-library";

export const BODY_REGIONS: BodyRegion[] = [
  "head", "neck", "shoulder", "upper_arm", "elbow", "forearm_wrist", "hand",
  "chest", "abdomen", "upper_back", "lower_back", "hip_groin", "glute",
  "quad", "hamstring", "knee", "shin", "calf", "achilles", "ankle", "foot",
];

export function regionAt(x: number, y: number, z: number): BodyRegion {
  const ax = Math.abs(x);
  const front = z > -0.015;
  if (y > 1.5) return "head";
  if (y > 1.43 && ax < 0.11) return "neck";
  // Arms hang beside the torso.
  if (y > 1.27 && ax > 0.12) return "shoulder";
  if (ax > 0.17 && y > 0.7 && y <= 1.27) {
    if (y > 1.1) return "upper_arm";
    if (y > 1.01) return "elbow";
    if (y > 0.86) return "forearm_wrist";
    return "hand";
  }
  if (y > 1.15) return front ? "chest" : "upper_back";
  if (y > 0.95) return front ? "abdomen" : "lower_back";
  if (y > 0.78) return front ? "hip_groin" : "glute";
  if (y > 0.47) {
    if (ax < 0.065 && y > 0.6) return "hip_groin"; // inner thigh adductors
    return front ? "quad" : "hamstring";
  }
  if (y > 0.38) return "knee";
  if (y > 0.12) {
    if (y < 0.22 && z < -0.035) return "achilles";
    return z < -0.025 ? "calf" : "shin";
  }
  if (y > 0.055 && z < 0.03) return z < -0.035 ? "achilles" : "ankle";
  return "foot";
}

/** Areas that come in a left and a right; the rest sit on the body's midline. */
export const PAIRED_REGIONS: ReadonlySet<BodyRegion> = new Set<BodyRegion>([
  "shoulder", "upper_arm", "elbow", "forearm_wrist", "hand",
  "hip_groin", "glute", "quad", "hamstring", "knee", "shin", "calf", "achilles", "ankle", "foot",
]);

/**
 * The model faces +z, so the player's own left side is +x (it shows on the
 * viewer's right in the front view). 0 = on the midline.
 */
export function sideAt(x: number): -1 | 0 | 1 {
  if (x > 0.012) return 1;
  if (x < -0.012) return -1;
  return 0;
}

/** "Left"/"Right" from the report → the model's side sign, or 0 when no side is named. */
export function sideSign(side: string | null | undefined): -1 | 0 | 1 {
  const s = (side ?? "").trim().toLowerCase();
  return s === "left" ? 1 : s === "right" ? -1 : 0;
}

const UPPER: BodyRegion[] = ["neck", "shoulder", "upper_arm", "elbow", "forearm_wrist", "hand", "chest", "abdomen", "upper_back", "lower_back"];
const LOWER: BodyRegion[] = ["hip_groin", "glute", "quad", "hamstring", "knee", "shin", "calf", "achilles", "ankle", "foot"];

/**
 * Hockey reports often say only "Upper Body" or "Lower Body". Those name half
 * the body, not a body part, so the whole half is shown rather than guessing one.
 */
export function vagueRegions(reason: string | null | undefined, detail?: string | null): { label: string; regions: BodyRegion[] } | null {
  const text = `${reason ?? ""} ${detail ?? ""}`;
  if (/\bupper[- ]body\b/i.test(text)) return { label: "Upper body", regions: UPPER };
  if (/\blower[- ]body\b/i.test(text)) return { label: "Lower body", regions: LOWER };
  return null;
}
