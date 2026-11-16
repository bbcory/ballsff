/**
 * Cards 3.0 finish names and looks. Each live finish (lib/packs.ts) maps to the
 * 3.0 look that replaces it; the GPU program for those looks is card-gl's
 * drawFoilLab (glass, nebula and molten keep their own art programs).
 */
import type { LabFinish } from "./card-gl";
import type { Finish } from "./packs";

export type Finish3 = LabFinish | "glass" | "nebula" | "molten";

/** A live finish → the 3.0 look shown for it (a Moment shows as Gold). */
export const FROM_LIVE3: Record<Finish, Finish3> = { base: "base", holo: "chrome", refractor: "prism", ice: "etch", glass: "glass", nebula: "nebula", goldfoil: "gold", molten: "molten", super: "apex", moment: "gold", black: "black" };
export const NAME3: Record<Finish3, string> = { base: "Base", chrome: "Chrome", prism: "Prism", etch: "Etch", glass: "Stained Glass", nebula: "Nebula", gold: "Gold", molten: "Molten", apex: "Apex", black: "Black 1/1" };
/** Looks drawn by their own art programs rather than the 3.0 foil. */
export const ART3 = new Set<Finish3>(["glass", "nebula", "molten"]);
/** The card stock the finish is printed on: what shows on its edge. */
export const STOCK3: Record<Finish, "white" | "black" | "gold"> = { base: "white", holo: "white", refractor: "white", ice: "black", glass: "black", nebula: "black", molten: "black", goldfoil: "gold", super: "gold", moment: "gold", black: "gold" };
