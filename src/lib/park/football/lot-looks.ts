/**
 * What the forty men of the eight football teams are known by, as they are born: hair, beard and build (their clothes are in
 * components/park/clothes/football-outfits.ts). One thing a man, big enough to tell him from behind at 20 to 30 yards, on a dark blue ground.
 * And the four quarterbacks of TWO ON TWO one can choose from, and the mate who is the other receiver. Looks only: height, weight, number and
 * ratings are the team's. Everybody here is made up.
 */
import type { HeroLook } from "@/components/rebuild/athlete/hero-look";

const [BLACK, WHITE, GRAY, FAIR] = ["#15110f", "#dcd8ce", "#8f8a83", "#d99a2b"] as const;
const born = (hair: [string, string], beard: [string, string], frame: string, flesh: Record<string, number> = {}): HeroLook => ({ hair: { style: hair[0], color: hair[1] }, beard: { style: beard[0], color: beard[1] }, frame, flesh });
const NONE: [string, string] = ["none", BLACK];

export const LOT_LOOKS: Readonly<Record<string, HeroLook>> = {
  // Homework: he takes it with him: a big cream school bag.
  night0: born(["sidepart", "#4a2f1d"], NONE, "slight"),
  // Coach: the big man in shorts, white socks up to his knees, cream cap.
  night1: born(["short", GRAY], ["mustache", GRAY], "belly", { belly: 1 }),
  // Recess: red curls over a cream headband.
  night2: born(["bigcurl", "#a83a1c"], NONE, "natural"),
  // Chalk: white hair, white hands.
  night3: born(["afro", WHITE], ["full", WHITE], "lean"),
  // Detention: a mustard wool hat, stripes, a black beard down to his chest.
  night4: born(["buzz", BLACK], ["huge", BLACK], "strong"),
  // Clipboard: the foreman: white cap, light trousers.
  moving0: born(["short", BLACK], ["mustache", BLACK], "strong"),
  // Piano: the biggest man there is, and a shining bald head on top.
  moving1: born(["bald", BLACK], ["full", BLACK], "wide"),
  // Dolly: hair piled up flat, like boxes.
  moving2: born(["hightop", BLACK], NONE, "legs", { thighs: 1 }),
  // Top Floor: the tallest, an afro on top of that, long white arms.
  moving3: born(["bigafro", BLACK], ["goatee", BLACK], "vshape"),
  // Bubble Wrap: his jacket is made of it.
  moving4: born(["buzz", BLACK], ["circle", BLACK], "thick"),
  // Thermostat: the red one on top.
  cold0: born(["short", BLACK], NONE, "natural"),
  // Freezer Door: bald, white beard, arms as white as frost.
  cold1: born(["bald", BLACK], ["huge", WHITE], "barrel"),
  // Frostbite: white twists standing up.
  cold2: born(["twists", "#e6ecef"], NONE, "cut"),
  // Black Ice: long black dreads, all in black below.
  cold3: born(["longdreads", BLACK], ["goatee", BLACK], "lean"),
  // Popsicle: thin as a stick, and pink on top.
  cold4: born(["hightop", "#ff7a9c"], NONE, "slight"),
  // Hazards: amber hat, amber shoes, amber on both wrists.
  double0: born(["short", BLACK], ["stubble", BLACK], "natural"),
  // Handbrake: as wide as a car, white shorts.
  double1: born(["cornrows", BLACK], ["huge", BLACK], "wide"),
  // Spare: the tire is round his middle; white wool hat.
  double2: born(["short", GRAY], ["full", GRAY], "belly", { belly: 1 }),
  // Meter: long silver braids.
  double3: born(["longbraids", "#c3c8d0"], ["circle", BLACK], "lean"),
  // Passenger: a tourist: straw hat, bag, knees.
  double4: born(["wavy", "#b48a55"], NONE, "soft"),
  // Transfer: big white headphones.
  bus0: born(["buzz", BLACK], NONE, "lean"),
  // Back Seat: a hood on his back, a black wool hat: he was asleep.
  bus1: born(["buzz", BLACK], ["full", BLACK], "thick"),
  // Express: the smallest, bald, a red band, red shoes.
  bus2: born(["bald", BLACK], NONE, "legs"),
  // Overtime: long black hair that flies behind him, over long white legs.
  bus3: born(["long", BLACK], NONE, "wiry"),
  // Exact Change: his bag is always on. White cap.
  bus4: born(["short", BLACK], ["goatee", BLACK], "lean"),
  // Signal: red on top, amber hands, green in the middle.
  cross0: born(["short", BLACK], NONE, "natural"),
  // Curb: low, wide and gray, with a white edge.
  cross1: born(["buzz", GRAY], ["huge", GRAY], "wide"),
  // Jaywalk: fair dreads tied up, going everywhere.
  cross2: born(["updreads", FAIR], NONE, "wiry"),
  // Zebra: the only one in stripes, white legs with a black one, and a mane.
  cross3: born(["frohawk", BLACK], NONE, "cut"),
  // Left Turn: his left arm is orange and says so.
  cross4: born(["straight", "#4a2f1d"], ["stubble", "#4a2f1d"], "natural"),
  // Matches: a red head on wood-colored legs.
  fuse0: born(["crew", "#e0341c"], NONE, "wiry"),
  // Boom Box: headphones like loudspeakers, yellow.
  fuse1: born(["short", BLACK], ["huge", BLACK], "barrel"),
  // Sparks: yellow twists in all directions.
  fuse2: born(["twists", "#f5c832"], NONE, "cut"),
  // Countdown: white cap backwards, two white sleeves.
  fuse3: born(["buzz", BLACK], ["full", BLACK], "strong"),
  // Dud: bald, and yellow trousers one can't miss.
  fuse4: born(["bald", BLACK], ["mustache", BLACK], "thick"),
  // Master Key: a gold cap.
  keys0: born(["waves", BLACK], ["goatee", BLACK], "vshape"),
  // Padlock: steel: gray wool hat, gray beard, a body like a block.
  keys1: born(["buzz", GRAY], ["huge", GRAY], "barrel"),
  // Night Shift: mint from head to foot, he glows.
  keys2: born(["waves", BLACK], ["stubble", BLACK], "legs"),
  // Gatepost: tall, with a white post on top.
  keys3: born(["hightop", WHITE], NONE, "wiry"),
  // Deadbolt: long copper dreads on a black jacket.
  keys4: born(["longdreads", "#b5602a"], ["full", BLACK], "cut"),
};

/** One of the four who can throw for you in TWO ON TWO. They all throw the same: only who one likes. */
export type PasserId = "calm" | "loud" | "old" | "young";
export interface PasserLook {
  id: PasserId;
  /** What everybody calls him. */
  n: string;
  j: string;
  skin: string;
  hero: HeroLook;
}
export const PASSERS: readonly PasserLook[] = [
  // Calm: a tan hat, a hood, nothing hurries him.
  { id: "calm", n: "Deuce", j: "2", skin: "#8d5a3c", hero: born(["waves", BLACK], ["beard", BLACK], "natural") },
  // Loud: the biggest hair at the Lot, orange sleeves, orange shorts.
  { id: "loud", n: "Siren", j: "9", skin: "#603a26", hero: born(["bigafro", BLACK], ["none", BLACK], "vshape") },
  // Old: long gray hair and a gray beard; he has thrown here since before the fence.
  { id: "old", n: "Unc", j: "44", skin: "#ce9770", hero: born(["long", "#b9b5ad"], ["huge", "#b9b5ad"], "soft") },
  // Young: thin, in shorts, his school bag still on.
  { id: "young", n: "Junior", j: "17", skin: "#bd8157", hero: born(["curly", "#4a2f1d"], NONE, "slight") },
];
/** Who throws when nobody has chosen. */
export const PASSER: PasserId = "calm";
export const passerOf = (id: string | null | undefined): PasserLook => PASSERS.find((p) => p.id === id) ?? PASSERS.find((p) => p.id === PASSER)!;
/** The other receiver, on the far side: a dark cap and shoes (white against a dark team), bare arms. His top is your color. */
export const MATE = { n: "Wheels", j: "11", skin: "#7d4e34", hero: born(["short", BLACK], ["none", BLACK], "cut") } as const;
