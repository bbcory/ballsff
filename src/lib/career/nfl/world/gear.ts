/**
 * Career · Football world — Part 6: football gear on the player model, as slots with options
 * (CONTRACT.md `GearSlot`). The main chat's creator screen shows these; saved outfits are `GearPick`
 * (slot key → option id, or #rrggbb for a color slot). Drawing them is gear-draw (a new file of ours,
 * hooked into the engine's player model through one small hook asked for in REQUESTS.md).
 *
 * Most gear is open from the start. A few pieces open with the career (`locked` says how). Brands are
 * made up; nothing is sold.
 */
import type { GearSlot } from "../../contract";

const opts = (list: [string, string, string?][]) => list.map(([id, name, locked]) => ({ id, name, ...(locked ? { locked } : {}) }));

export const FOOTBALL_GEAR: GearSlot[] = [
  // Head
  { k: "helmet", name: "Helmet shell", group: "Head", kind: "pick", options: opts([["classic", "Classic"], ["speed", "Speed shell"], ["flex", "Flex shell"], ["vintage", "Old school", "Win a rivalry game"]]) },
  { k: "helmetFinish", name: "Helmet finish", group: "Head", kind: "pick", options: opts([["gloss", "Gloss"], ["matte", "Matte"], ["chrome", "Chrome", "Win a conference title"], ["gold", "Gold", "Win a major award"]]) },
  { k: "mask", name: "Face mask", group: "Head", kind: "pick", options: opts([["2bar", "Two-bar"], ["3bar", "Three-bar"], ["robot", "Robot"], ["cage", "Full cage"], ["open", "Open cage"], ["lineman", "Lineman cage"], ["skill", "Skill cage"]]) },
  { k: "maskColor", name: "Face mask color", group: "Head", kind: "color" },
  { k: "visor", name: "Visor", group: "Head", kind: "pick", options: opts([["none", "None"], ["clear", "Clear"], ["smoke", "Smoke"], ["mirror", "Mirrored"], ["gold", "Gold mirror", "Make a Pro Bowl"]]) },
  { k: "mouth", name: "Mouthpiece", group: "Head", kind: "pick", options: opts([["none", "None"], ["in", "In"], ["hang", "Hanging off the mask"]]) },
  { k: "mouthColor", name: "Mouthpiece color", group: "Head", kind: "color" },
  { k: "eyeBlack", name: "Eye black", group: "Head", kind: "pick", options: opts([["none", "None"], ["strip", "Strips"], ["paint", "Grease"], ["wide", "Wide bands"]]) },
  { k: "neck", name: "Neck roll", group: "Head", kind: "pick", options: opts([["none", "None"], ["roll", "Neck roll"], ["collar", "Cowboy collar"]]) },
  // Torso
  { k: "fit", name: "Jersey fit", group: "Jersey", kind: "pick", options: opts([["standard", "Standard"], ["tucked", "Tucked"], ["rolled", "Rolled"], ["cropped", "Cropped"]]) },
  { k: "sleeveCut", name: "Jersey sleeves", group: "Jersey", kind: "pick", options: opts([["standard", "Standard"], ["tight", "Tight"]]) },
  { k: "backPlate", name: "Back plate", group: "Jersey", kind: "pick", options: opts([["none", "None"], ["low", "Low back plate"], ["high", "High back plate"]]) },
  { k: "towel", name: "Towel", group: "Jersey", kind: "pick", options: opts([["none", "None"], ["front", "Front of the waist"], ["left", "Left hip"], ["right", "Right hip"], ["back", "Back of the waist"]]) },
  { k: "towelColor", name: "Towel color", group: "Jersey", kind: "color" },
  { k: "warmer", name: "Hand warmer", group: "Jersey", kind: "pick", options: opts([["none", "None"], ["warmer", "Hand warmer"]]) },
  // Arms
  { k: "sleeveL", name: "Left arm sleeve", group: "Arms", kind: "pick", options: opts([["none", "None"], ["full", "Full"], ["half", "Half"], ["shooter", "Elbow to wrist"]]) },
  { k: "sleeveR", name: "Right arm sleeve", group: "Arms", kind: "pick", options: opts([["none", "None"], ["full", "Full"], ["half", "Half"], ["shooter", "Elbow to wrist"]]) },
  { k: "sleeveColor", name: "Sleeve color", group: "Arms", kind: "color" },
  { k: "elbowL", name: "Left elbow pad", group: "Arms", kind: "pick", options: opts([["none", "None"], ["pad", "Pad"], ["sleeve", "Padded sleeve"]]) },
  { k: "elbowR", name: "Right elbow pad", group: "Arms", kind: "pick", options: opts([["none", "None"], ["pad", "Pad"], ["sleeve", "Padded sleeve"]]) },
  { k: "bicepL", name: "Left bicep band", group: "Arms", kind: "pick", options: opts([["none", "None"], ["band", "Band"], ["double", "Two bands"]]) },
  { k: "bicepR", name: "Right bicep band", group: "Arms", kind: "pick", options: opts([["none", "None"], ["band", "Band"], ["double", "Two bands"]]) },
  { k: "wristL", name: "Left wristband", group: "Arms", kind: "pick", options: opts([["none", "None"], ["thin", "Thin"], ["thick", "Thick"], ["coach", "Play-call wristband"]]) },
  { k: "wristR", name: "Right wristband", group: "Arms", kind: "pick", options: opts([["none", "None"], ["thin", "Thin"], ["thick", "Thick"], ["coach", "Play-call wristband"]]) },
  { k: "bandColor", name: "Band color", group: "Arms", kind: "color" },
  // Hands
  { k: "gloves", name: "Gloves", group: "Hands", kind: "pick", options: opts([["none", "None"], ["receiver", "Receiver gloves"], ["lineman", "Padded gloves"], ["qb", "One quarterback glove"], ["ridgeline", "Ridgeline Athletic gloves", "Do a sponsor shoot"], ["gold", "Gold gloves", "Win a major award"]]) },
  { k: "gloveColor", name: "Glove color", group: "Hands", kind: "color" },
  { k: "tapeHands", name: "Hand tape", group: "Hands", kind: "pick", options: opts([["none", "None"], ["fingers", "Taped fingers"], ["wrists", "Taped wrists"], ["both", "Both"]]) },
  // Legs
  { k: "pants", name: "Pants length", group: "Legs", kind: "pick", options: opts([["above", "Above the knee"], ["knee", "At the knee"], ["over", "Over the knee"]]) },
  { k: "legSleeveL", name: "Left leg sleeve", group: "Legs", kind: "pick", options: opts([["none", "None"], ["calf", "Calf"], ["full", "Full leg"]]) },
  { k: "legSleeveR", name: "Right leg sleeve", group: "Legs", kind: "pick", options: opts([["none", "None"], ["calf", "Calf"], ["full", "Full leg"]]) },
  { k: "legColor", name: "Leg sleeve color", group: "Legs", kind: "color" },
  { k: "socks", name: "Sock height", group: "Legs", kind: "pick", options: opts([["low", "Low"], ["mid", "Mid-calf"], ["high", "High"], ["knee", "To the knee"]]) },
  { k: "sockColor", name: "Sock color", group: "Legs", kind: "color" },
  // Feet
  { k: "cleats", name: "Cleats", group: "Feet", kind: "pick", options: opts([["low", "Low cut"], ["mid", "Mid cut"], ["high", "High cut"], ["vantor", "Vantor speed cleats", "Do a sponsor shoot"], ["gold", "Gold cleats", "Win a title"]]) },
  { k: "cleatColor", name: "Cleat color", group: "Feet", kind: "color" },
  { k: "spats", name: "Tape and spats", group: "Feet", kind: "pick", options: opts([["none", "None"], ["tape", "Taped ankles"], ["spats", "Spats"], ["both", "Spats over tape"]]) },
  { k: "spatColor", name: "Spat color", group: "Feet", kind: "color" },
];

/** A plain starting outfit: what the creator opens with. */
export const DEFAULT_GEAR: Record<string, string> = {
  helmet: "speed",
  helmetFinish: "gloss",
  mask: "3bar",
  maskColor: "#111111",
  visor: "none",
  mouth: "in",
  mouthColor: "#ffffff",
  eyeBlack: "strip",
  neck: "none",
  fit: "standard",
  sleeveCut: "tight",
  backPlate: "none",
  towel: "none",
  towelColor: "#ffffff",
  warmer: "none",
  sleeveL: "none",
  sleeveR: "none",
  sleeveColor: "#111111",
  elbowL: "none",
  elbowR: "none",
  bicepL: "none",
  bicepR: "none",
  wristL: "none",
  wristR: "none",
  bandColor: "#ffffff",
  gloves: "receiver",
  gloveColor: "#111111",
  tapeHands: "none",
  pants: "knee",
  legSleeveL: "none",
  legSleeveR: "none",
  legColor: "#111111",
  socks: "mid",
  sockColor: "#ffffff",
  cleats: "mid",
  cleatColor: "#111111",
  spats: "none",
  spatColor: "#ffffff",
};

/** Which locked options this career has opened, from its facts. */
export function openedGear(facts: { k: string; v?: number | string }[]): Set<string> {
  const has = (k: string, v?: string) => facts.some((f) => f.k === k && (v == null || f.v === v));
  const out = new Set<string>();
  if (has("game.rival")) out.add("helmet:vintage");
  if (has("title", "conf") || has("title", "national") || has("title", "pro")) out.add("helmetFinish:chrome");
  if (has("award") || has("mvp")) {
    out.add("helmetFinish:gold");
    out.add("gloves:gold");
  }
  if (has("allstar")) out.add("visor:gold");
  if (has("sponsor")) {
    out.add("gloves:ridgeline");
    out.add("cleats:vantor");
  }
  if (has("title")) out.add("cleats:gold");
  return out;
}
