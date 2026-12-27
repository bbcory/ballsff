/**
 * What the 24 men of the Cage's one on one are remembered by, as they are born: hair, beard and build (their clothes are in
 * components/park/clothes/one-outfits.ts). One thing a man, big enough to be seen from the game's camera, where he is some 75 points tall and
 * mostly his upper half. Looks only: height, weight and ratings are the team's. Everybody here is made up.
 */
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";

const BLACK = "#15110f";
const WHITE = "#c4c0b8";
const born = (hair: [string, string], beard: [string, string], frame: string, flesh: Record<string, number> = {}): LookPatch => ({
  hero: { hair: { style: hair[0], color: hair[1] }, beard: { style: beard[0], color: beard[1] }, frame, flesh },
});
export const ONE_LOOKS: Readonly<Record<string, LookPatch>> = {
  // Pops: white hair and a white beard.
  sunday0: born(["miniafro", WHITE], ["full", WHITE], "slight"),
  // Deacon: a shining bald head over a huge black beard, and cream sleeves on both arms (one-outfits.ts).
  sunday1: born(["bald", BLACK], ["huge", BLACK], "strong"),
  // Big Earl: the belly.
  sunday2: born(["short", "#77726c"], ["mustache", "#77726c"], "belly", { belly: 1 }),
  // Jet: a pilot's white visor, and dreads tied up over a white band, white shorts.
  rattlers0: born(["updreads", BLACK], ["none", BLACK], "wiry"),
  // Hammer: a bleached mohawk and arms like legs.
  rattlers2: born(["mohawk", "#d99a2b"], ["none", BLACK], "top", { guns: 1, delts: 0.8 }),
  // Owl: his round glasses and headphones (one-outfits.ts).
  watch0: born(["buzz", BLACK], ["none", BLACK], "lean"),
  // Beacon: the biggest afro on the biggest man there is. (Not red: with his team's yellow that is a clown.)
  light2: born(["bigafro", BLACK], ["none", BLACK], "thick"),
  // Net: long dreads out of a coral headband, on the palest top there is.
  deep2: born(["longdreads", BLACK], ["goatee", BLACK], "lean"),
  // Slip: orchid hair, the color of his team's door.
  screen0: born(["afrofade", "#b845c8"], ["none", BLACK], "lean"),
  // Lantern: an orange glow on top of a dark man: hat, glasses, shoes.
  watch2: born(["short", BLACK], ["full", BLACK], "barrel"),
  // Lefty: one long teal sleeve, on the left, and a teal cap.
  deep0: born(["short", BLACK], ["stubble", BLACK], "natural"),
  // Ghost: long hair as white as one.
  hands0: born(["long", "#dcd8ce"], ["none", BLACK], "slight"),
  // Sarge: a red wool hat, dark glasses, a chest like a door.
  regulars1: born(["buzz", BLACK], ["mustache", BLACK], "strong"),
  // Knock: his bag stays on, and a fair side part.
  screen1: born(["sidepart", "#b48a55"], ["none", BLACK], "soft"),
  // Flick: a mint strip of hair.
  hands1: born(["frohawk", "#5fd193"], ["none", BLACK], "wiry"),
  // Magpie: likes what shines: silver chain, white cap, one white sleeve.
  hands2: born(["curly", BLACK], ["goatee", BLACK], "lean"),
  // Skip: the fisherman: thick jacket, dark sun hat, gray beard.
  light0: born(["short", "#77726c"], ["full", "#8f8a83"], "thick"),
  // Doc: gray hair combed back, round glasses, white gloves.
  regulars2: born(["slick", "#8f8a83"], ["none", BLACK], "natural"),
  // Chief: the jacket with the gold sleeves, a gold cap and dark glasses.
  regulars0: born(["waves", BLACK], ["goatee", BLACK], "vshape"),
  // Rain: a teal sun hat, bare arms, fair hair under it.
  deep1: born(["wavy", "#b48a55"], ["none", BLACK], "lean"),
  // Spring: big curls jumping out of a white band.
  rattlers1: born(["bigcurl", "#94693a"], ["none", BLACK], "cut"),
  // Hinge: a red beard down to his chest, and the hair to go with it.
  screen2: born(["swept", "#a83a1c"], ["huge", "#a83a1c"], "thick"),
  // Harbor: long copper braids over a sailor's stripes.
  light1: born(["longbraids", "#a4501f"], ["circle", BLACK], "natural"),
  // Latch: bleached short hair over a dark vest, bare arms, white wristbands.
  watch1: born(["buzz", "#e3d3a2"], ["none", BLACK], "cut"),
};
