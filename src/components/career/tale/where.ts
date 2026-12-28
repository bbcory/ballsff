/**
 * Career story · which place a scene is in, read from its own narration (sets.tsx draws it). The words are the truth: a scene that says "kitchen" is in
 * a kitchen, whatever old backdrop it was written with. Nothing found: the old backdrop stands. Pure.
 */
export type Key = "hotel" | "corridor" | "kitchen" | "car" | "plane" | "booth" | "film" | "laundry" | "lobby" | "lous" | "barber" | "street" | "cage" | "porch" | "roof" | "garage" | "exam" | "dayfield";
export interface Where {
  key: Key;
  /** Evening or night by the words. */
  time: "day" | "evening";
  /** The side the light comes from. */
  light: "left" | "right";
}

/** The first that fits wins: the closer word before the wider one ("outside Fresh Cuts" is the street, "Lou's kitchen" a kitchen). */
const RULES: readonly (readonly [RegExp, Key])[] = [
  [/hotel (corridor|hallway)|(corridor|hallway),? (with )?\w+ doors/i, "corridor"],
  [/hotel room|team hotel|hotel bed/i, "hotel"],
  [/\bkitchen\b|\bfridge\b/i, "kitchen"],
  [/\bon the plane\b|^on a plane|\bplane\b.*\bseat|\bseat\b.*\bplane\b/i, "plane"],
  [/^a car\b(?! alarm)|\bcar, late\b|windshield|\bcar outside\b|parent's car|^in the car\b/i, "car"],
  [/\bbooth\b|\bdiner\b|charity dinner|sandwich place/i, "booth"],
  [/film room|position room, lights off|has \w+ on the screen/i, "film"],
  [/laundry/i, "laundry"],
  [/^a lobby|\bin the lobby\b|lobby with|trophies behind glass/i, "lobby"],
  [/curtain, a paper sheet|exam room/i, "exam"],
  [/half the roof|blue plastic|on the roof\b|(crandall|stroud)'s roof/i, "roof"],
  [/your garage|shop door is up|door of the shop is open/i, "garage"],
  [/your porch|on the porch|^the porch/i, "porch"],
  [/coral street|outside fresh cuts|outside his building|\bpainter\b|on the train|\bcurb\b/i, "street"],
  [/fresh cuts|\bbarber|chair two\b|^the shop\b/i, "barber"],
  [/\b(lou|gil)'?s\b|\b(lou|gil) (doesn't|wipes|hangs|is|has)\b|sandwich.*\bboard\b|\bboard\b.*sandwich|sandwich has been/i, "lous"],
  [/the cage\b|court by the fence|fence by the court|^the fence\b|one bent post|the lot stays|the lot's still here|^the lot has|fence at the lot|night on the lot/i, "cage"],
];
/** Outdoors by daylight: only for a scene written on the field (the night stadium was all there was). */
const BY_DAY = /\bspring\b|sprinklers|\bsummer\b|high school field|^warm-ups|bleachers|folding table/i;
const LATE = /\bnight\b|evening|\blate\b|midnight|\bdinner\b|ten at|nine\b.*light|\bdark\b|lights off/i;

export function whereIs(narration: string, place: string | undefined, title = ""): Where | null {
  const words = narration.trim();
  const hit = RULES.find(([re]) => re.test(words))?.[1] ?? (place === "field" && BY_DAY.test(words) ? "dayfield" : null);
  if (!hit) return null;
  const evening = hit === "hotel" || hit === "corridor" || (hit !== "dayfield" && LATE.test(`${words} ${title}`));
  return { key: hit, time: evening ? "evening" : "day", light: hit === "car" || hit === "plane" || hit === "lobby" ? "right" : "left" };
}
