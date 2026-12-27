/**
 * What the first men of the Cage's one on one are remembered by, as they are born: hair, beard and build (their clothes are in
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
  // Jet: a pilot's white visor, and dreads tied up over a white band with loose ends.
  rattlers0: born(["updreads", BLACK], ["none", BLACK], "wiry"),
  // Hammer: a bleached mohawk and arms like legs.
  rattlers2: born(["mohawk", "#e3d3a2"], ["none", BLACK], "top", { guns: 1, delts: 0.8 }),
  // Owl: his round glasses and headphones (one-outfits.ts).
  watch0: born(["buzz", BLACK], ["none", BLACK], "lean"),
  // Beacon: the biggest afro on the biggest man there is. (Not red: with his team's yellow that is a clown.)
  light2: born(["bigafro", BLACK], ["none", BLACK], "thick"),
  // Net: long dreads out of a coral headband, on the palest top there is.
  deep2: born(["longdreads", BLACK], ["goatee", BLACK], "lean"),
};
