/** What your squad wears in Park until people have closets. Both sides keep one main color on top, so you can tell them apart at a glance. */
import type { Outfit } from "./wear";

const DARK = "#1b1e26";
/** Until people have closets: what the three stand-ins of your squad have on, in your side's blue. */
export const SQUAD_NOW: Record<string, Outfit> = {
  you: { top: "tee", topA: "#1d4ed8", topB: "#f8fafc", topP: "plain", low: "shorts", lowA: DARK, lowB: "#1d4ed8", hat: "capback", hatA: DARK, hatB: "#1d4ed8", shoe: "#f8fafc", shoeB: "#1d4ed8", sole: "#f8fafc", number: true, chain: "gold", wrist: "right" },
  mate1: { top: "hoodie", topA: "#1d4ed8", topB: "#f8fafc", topP: "slash", low: "joggers", lowA: "#2b2f3a", lowB: "#f8fafc", hat: "beanie", hatA: "#f8fafc", hatB: "#1d4ed8", shoe: "#1d4ed8", shoeB: "#f8fafc", sole: "#f8fafc" },
  mate2: { top: "tee", topA: "#1d4ed8", topB: "#f8fafc", topP: "stripes", low: "joggers", lowA: DARK, lowB: "#1d4ed8", hat: "none", hatA: DARK, hatB: DARK, shoe: DARK, shoeB: "#1d4ed8", sole: "#f8fafc" },
};
