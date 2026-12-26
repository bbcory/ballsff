/** Whole outfits to start from, one tap each: the first thing the closet shows. The 24 of fits.ts, and four in the newest shapes. */
import { FITS } from "./fits";
import { SQUAD_NOW } from "./park-outfits";
import type { Outfit } from "./wear";

const NEW: readonly { name: string; outfit: Outfit }[] = [
  { name: "Home blue", outfit: SQUAD_NOW["you"]! },
  { name: "Open", outfit: { top: "zipped", topA: "#1b1e26", topB: "#f0b429", topP: "plain", low: "track", lowA: "#1b1e26", lowB: "#f0b429", hat: "none", hatA: "#1b1e26", hatB: "#f0b429", shoe: "#1b1e26", shoeB: "#f4f4f2", sole: "#1b1e26", shoes: "slides", chain: "gold" } },
  { name: "Cold day", outfit: { top: "puffer", topA: "#6d4bb8", topB: "#1b1e26", topP: "plain", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "beanie", hatA: "#1b1e26", hatB: "#6d4bb8", shoe: "#1b1e26", shoeB: "#6d4bb8", sole: "#f4f4f2", shoes: "court", number: true } },
  { name: "Field day", outfit: { top: "ltee", topA: "#c22f2f", topB: "#f4f4f2", topP: "stripes", low: "cargo", lowA: "#4b5b3a", lowB: "#e0d3b8", hat: "cap", hatA: "#1b1e26", hatB: "#c22f2f", shoe: "#f4f4f2", shoeB: "#c22f2f", sole: "#f4f4f2", shoes: "court", number: true } },
];
export const READY_FITS: readonly { name: string; outfit: Outfit }[] = [...NEW, ...FITS.map((f) => ({ name: f.label, outfit: f.o }))];
