/**
 * Body regions for the injury guide. In a file of its own, with no imports, because the body-map
 * route checks its address against REGIONS at launch; the full injury guide (injury-library.ts) is
 * big and must only load with the screens that show it.
 */
export type BodyRegion =
  | "head" | "neck" | "shoulder" | "upper_arm" | "elbow" | "forearm_wrist" | "hand"
  | "chest" | "abdomen" | "upper_back" | "lower_back" | "hip_groin" | "glute"
  | "quad" | "hamstring" | "knee" | "shin" | "calf" | "achilles" | "ankle" | "foot";

export const REGION_LABEL: Record<BodyRegion, string> = {
  head: "Head", neck: "Neck", shoulder: "Shoulder", upper_arm: "Upper arm", elbow: "Elbow",
  forearm_wrist: "Forearm & wrist", hand: "Hand & fingers", chest: "Chest & ribs",
  abdomen: "Core & abdomen", upper_back: "Upper back", lower_back: "Lower back",
  hip_groin: "Hip & groin", glute: "Glutes", quad: "Quad", hamstring: "Hamstring",
  knee: "Knee", shin: "Shin & lower leg", calf: "Calf", achilles: "Achilles", ankle: "Ankle", foot: "Foot & toes",
};

export const REGIONS = Object.keys(REGION_LABEL) as BodyRegion[];
