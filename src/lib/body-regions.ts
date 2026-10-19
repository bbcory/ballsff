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
