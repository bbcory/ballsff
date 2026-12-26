/** Whole outfits to start from, one tap each: the first thing the closet shows. 24 at the most (six rows of four). */
import type { Outfit } from "./wear";

export const READY_FITS: readonly { name: string; outfit: Outfit }[] = [
  { name: "Home blue", outfit: { top: "tee", topA: "#1d4ed8", topB: "#f8fafc", topP: "plain", low: "shorts", lowA: "#1b1e26", lowB: "#1d4ed8", hat: "capback", hatA: "#1b1e26", hatB: "#1d4ed8", shoe: "#f8fafc", shoeB: "#1d4ed8", sole: "#f8fafc", number: true, chain: "gold", wrist: "right" } },
  { name: "Varsity", outfit: { top: "jacket", topA: "#7a1f2b", topB: "#f1ead8", topP: "plain", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "none", hatA: "#7a1f2b", hatB: "#f1ead8", shoe: "#f4f4f2", shoeB: "#c22f2f", sole: "#f4f4f2", number: true, shoes: "hightop" } },
  { name: "Bucket", outfit: { top: "vest", topA: "#e8702a", topB: "#1b1e26", topP: "plain", low: "shorts", lowA: "#1b1e26", lowB: "#e8702a", hat: "bucket", hatA: "#4b5b3a", hatB: "#e0d3b8", shoe: "#f4f4f2", shoeB: "#e8702a", sole: "#f4f4f2", number: true, socks: "high", sleeve: "left", sleeveC: "#1b1e26" } },
  { name: "Grey day", outfit: { top: "hoodie", topA: "#8b92a3", topB: "#1b1e26", topP: "plain", low: "joggers", lowA: "#8b92a3", lowB: "#1b1e26", hat: "phones", hatA: "#1b1e26", hatB: "#f4f4f2", shoe: "#f4f4f2", shoeB: "#8b92a3", sole: "#f4f4f2", shoes: "runner" } },
  { name: "Summer", outfit: { top: "tank", topA: "#f4f4f2", topB: "#7fc4e8", topP: "stripes", low: "longs", lowA: "#7fc4e8", lowB: "#f4f4f2", hat: "none", hatA: "#f4f4f2", hatB: "#7fc4e8", shoe: "#f4f4f2", shoeB: "#7fc4e8", sole: "#f4f4f2", band: "wide", bandC: "#f4f4f2", glasses: "shades", socks: "low" } },
  { name: "Work boots", outfit: { top: "tee", topA: "#e0d3b8", topB: "#4b5b3a", topP: "plain", low: "jeans", lowA: "#2b2f3a", lowB: "#8b92a3", hat: "beanie", hatA: "#4b5b3a", hatB: "#4b5b3a", shoe: "#b9813f", shoeB: "#6b4630", sole: "#2a2018", shoes: "boots" } },
  { name: "All black", outfit: { top: "hoodie", topA: "#1b1e26", topB: "#c22f2f", topP: "plain", low: "joggers", lowA: "#1b1e26", lowB: "#c22f2f", hat: "cap", hatA: "#1b1e26", hatB: "#c22f2f", shoe: "#1b1e26", shoeB: "#c22f2f", sole: "#f4f4f2", shoes: "hightop", chain: "silver" } },
  { name: "Purple", outfit: { top: "tee", topA: "#6d4bb8", topB: "#f0b429", topP: "slash", low: "longs", lowA: "#1b1e26", lowB: "#6d4bb8", hat: "wrap", hatA: "#6d4bb8", hatB: "#f0b429", shoe: "#1b1e26", shoeB: "#f0b429", sole: "#f4f4f2", bag: "yes", bagC: "#1b1e26" } },
];
