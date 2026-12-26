/** Outfits to photograph: looks.html?arcade=1&what=cloth:<name>. */
import { LEGS, NUMBERS, PRINTS, SHADES, SHOES, TILES } from "@/components/park/clothes/art";
import { FITS } from "@/components/park/clothes/fits";
import { FOOTBALL_OUTFITS } from "@/components/park/clothes/football-outfits";
import { TEAM_OUTFITS } from "@/components/park/clothes/team-outfits";
import type { Outfit } from "@/components/park/clothes/wear";
const base: Outfit = { top: "tee", topA: "#f4f4f2", topB: "#1b1e26", topP: "plain", low: "shorts", lowA: "#1b1e26", lowB: "#f4f4f2", hat: "none", hatA: "#1b1e26", hatB: "#f4f4f2", shoe: "#f4f4f2", shoeB: "#1b1e26", sole: "#f4f4f2" };
const of = (label: string, o: Partial<Outfit>) => ({ label, o: { ...base, ...o } as Outfit });
const TOPS = ["tee", "hoodie", "tank", "jacket", "vest"] as const, PAIRS = [["#1b1e26", "#f0b429", "#c22f2f"], ["#f4f4f2", "#1d4ed8", "#e8702a"], ["#7fc4e8", "#1f2a5c", "#f4f4f2"], ["#c22f2f", "#f4f4f2", "#1b1e26"], ["#2f8f5b", "#f0b429", "#f4f4f2"], ["#6d4bb8", "#e06a9c", "#f4f4f2"], ["#e0d3b8", "#6b4630", "#c22f2f"]] as const;
const pair = (i: number) => PAIRS[i % PAIRS.length]!;
export const LISTS: Record<string, { label: string; o: Outfit; back?: boolean }[]> = {
  // (Only what there was before December 26: these may never change.)
  old: Array.from({ length: 24 }, (_, i) => ({ ...of(`old ${i + 1}`, { top: TOPS[i % 5]!, topP: (["plain", "block", "stripes", "slash", "patches"] as const)[Math.floor(i / 2) % 5]!, topA: pair(i)[0], topB: pair(i)[1], low: (["shorts", "joggers", "jeans", "longs"] as const)[i % 4]!, lowA: pair(i + 3)[0], lowB: pair(i + 3)[1], hat: (["none", "cap", "capback", "beanie", "bucket", "wrap", "phones"] as const)[i % 7]!, hatA: pair(i + 1)[0], hatB: pair(i + 1)[1], shoes: (["plain", "runner", "hightop", "boots"] as const)[(i + 1) % 4]!, shoe: pair(i + 2)[0], shoeB: pair(i + 2)[1], number: i % 3 !== 0 }), back: i % 4 === 3 })),
  fits: FITS.map((f) => ({ label: f.label, o: f.o })),
  fitsback: FITS.filter((f) => f.o.back && f.o.back !== "none").map((f) => ({ label: f.label, o: f.o, back: true })),
  prints: PRINTS.map((p, i) => of(p.label, { top: TOPS[i % 3]!, topA: pair(i)[0], topB: pair(i)[1], printC: pair(i)[2] === pair(i)[0] ? pair(i)[1] : pair(i)[i % 2 ? 2 : 1], front: p.v, lowA: "#1b1e26", lowB: pair(i)[1] })),
  tiles: [...TILES, ...SHADES].map((p, i) => of(p.label, { top: TOPS[i % 5]!, topA: pair(i)[0], topB: pair(i)[1], printC: pair(i)[2], topX: p.v, lowA: "#1b1e26", lowB: "#8b92a3" })),
  legs: [...TILES, ...LEGS].map((p, i) => of(p.label, { topA: "#8b92a3", low: p.v === "rips" || p.v === "patch" ? "jeans" : (["joggers", "shorts", "longs"] as const)[i % 3]!, lowA: p.v === "rips" || p.v === "patch" ? "#3d63a8" : pair(i)[0], lowB: pair(i)[1], printC: pair(i)[2], lowX: p.v })),
  hats: [...PRINTS.slice(0, 12).map((p, i) => of(p.label, { hat: (["cap", "beanie", "bucket", "capback", "wrap"] as const)[i % 5]!, hatA: pair(i)[0], hatB: pair(i)[1], topB: pair(i)[1], printC: pair(i)[2], hatF: p.v })), ...TILES.slice(0, 12).map((p, i) => of(p.label, { hat: (["bucket", "cap", "beanie", "wrap"] as const)[i % 4]!, hatA: pair(i)[0], hatB: pair(i)[1], printC: pair(i)[2], hatX: p.v }))],
  numbers: NUMBERS.flatMap((n, i) => [of(n.label, { top: "tee", topA: pair(i)[0], topB: pair(i)[1], number: true, numX: n.v, printC: pair(i)[2] }), { ...of(n.label, { top: "jacket", topA: pair(i + 2)[0], topB: pair(i + 2)[1], number: true, numX: n.v, printC: pair(i + 2)[2] }), back: true }]),
  shoes: [...SHOES, ...TILES.slice(0, 14)].map((p, i) => of(p.label, { shoes: (["runner", "hightop", "boots"] as const)[i % 3]!, shoe: pair(i)[0], shoeB: pair(i)[1], sole: i % 2 ? "#f4f4f2" : "#1b1e26", shoeX: p.v, shoeC2: pair(i)[2] })),
  // The computer's teams, a line each.
  teams: Object.entries(TEAM_OUTFITS).flatMap(([t, l]) => l.map((o) => ({ label: t, o }))),
  football: Object.entries(FOOTBALL_OUTFITS).flatMap(([t, l]) => l.map((o) => ({ label: t, o }))),
  // On his head and his hands.
  heads: [
    of("Bandana", { hat: "bandana", hatA: "#c22f2f", hatB: "#f4f4f2", gloves: "both", gloveC: "#1b1e26" }), { ...of("Bandana", { hat: "bandana", hatA: "#c22f2f", hatB: "#f4f4f2", gloves: "both", gloveC: "#c22f2f" }), back: true },
    of("Bandana, paisley", { hat: "bandana", hatA: "#1f2a5c", hatB: "#f4f4f2", hatX: "paisley" }), { ...of("Bandana, paisley", { hat: "bandana", hatA: "#1f2a5c", hatB: "#f4f4f2", hatX: "paisley" }), back: true },
    of("Durag", { hat: "wrap", hatA: "#1b1e26", hatB: "#f0b429" }), { ...of("Durag", { hat: "wrap", hatA: "#1b1e26", hatB: "#f0b429" }), back: true }, of("Headphones", { hat: "phones", hatA: "#c22f2f" }), { ...of("Hood, skull", { top: "hoodie", back: "skull", topA: "#8b92a3", printC: "#f4f4f2" }), back: true },
  ],
  // The newest shapes with a pattern, a drawing, a number and a second look for the shoes on them.
  shapes: [
    of("Long, camo", { top: "ltee", topA: "#8a8f5c", topB: "#4b5b3a", printC: "#e0d3b8", topX: "camo", low: "cargo", lowA: "#3d63a8", lowB: "#f4f4f2", lowX: "plaid", shoes: "court", shoe: "#f4f4f2", shoeB: "#c22f2f", shoeX: "toe", shoeC2: "#1d4ed8" }),
    of("Polo, bear", { top: "polo", topA: "#7fc4e8", topB: "#f4f4f2", printC: "#6b4630", front: "bear", low: "track", lowA: "#1b1e26", lowB: "#f0b429", lowX: "bolts", shoes: "slides", shoe: "#1b1e26", shoeB: "#f4f4f2", shoeX: "dots", shoeC2: "#f0b429" }),
    of("Open, checks", { top: "zipped", topA: "#f4f4f2", topB: "#1b1e26", printC: "#c22f2f", topX: "checks", low: "track", lowA: "#c22f2f", lowB: "#f4f4f2", lowX: "fade", shoes: "court", shoeX: "half", shoeC2: "#c22f2f" }),
    of("Puffer, stars", { top: "puffer", topA: "#1f2a5c", topB: "#f0b429", printC: "#f4f4f2", topX: "stars", low: "cargo", lowA: "#e0d3b8", lowB: "#6b4630", lowX: "camo", shoes: "boots" }),
    of("Long, number", { top: "ltee", topA: "#6d4bb8", topB: "#f4f4f2", printC: "#e06a9c", number: true, numX: "half", low: "cargo", lowA: "#1b1e26", lowB: "#8b92a3" }),
    of("Puffer, number", { top: "puffer", topA: "#c22f2f", topB: "#f4f4f2", printC: "#1b1e26", number: true, numX: "fade", low: "track", lowA: "#1b1e26", lowB: "#c22f2f" }),
    { ...of("Polo, flames behind", { top: "polo", topA: "#1b1e26", topB: "#c22f2f", printC: "#e8702a", back: "flames", low: "track" }), back: true },
    { ...of("Open, skull behind", { top: "zipped", topA: "#8b92a3", topB: "#1b1e26", printC: "#f4f4f2", back: "skull", low: "cargo", lowA: "#4b5b3a" }), back: true },
  ],
  first: [
    of("Lightning, hoodie", { top: "hoodie", topA: "#1b1e26", topB: "#f0b429", front: "bolt", printC: "#f0b429", low: "joggers", lowB: "#f0b429" }),
    of("Flames, T-shirt", { topA: "#1b1e26", topB: "#f0b429", front: "flames", printC: "#e8702a", lowA: "#c22f2f" }),
    of("Bear, T-shirt", { topA: "#7fc4e8", topB: "#f4f4f2", front: "bear", printC: "#6b4630", lowA: "#1f2a5c" }),
    of("Big star, tank top", { top: "tank", topA: "#c22f2f", topB: "#f4f4f2", front: "star", printC: "#f0b429", lowA: "#f4f4f2", lowB: "#c22f2f" }),
    of("HOOPS, hoodie", { top: "hoodie", topA: "#2f8f5b", topB: "#1b1e26", front: "hoops", printC: "#f4f4f2", low: "joggers", lowA: "#8b92a3" }),
    of("Camo, hoodie and joggers", { top: "hoodie", topA: "#8a8f5c", topB: "#4b5b3a", topX: "camo", printC: "#e0d3b8", low: "joggers", lowA: "#1b1e26", lowB: "#4b5b3a" }),
    of("Plaid, T-shirt", { topA: "#c22f2f", topB: "#7a1c1c", topX: "plaid", printC: "#f4f4f2", low: "jeans", lowA: "#27406e", lowB: "#e0d3b8" }),
    of("Checks, shorts", { topA: "#f4f4f2", topB: "#1b1e26", lowA: "#f4f4f2", lowB: "#1b1e26", lowX: "checks", shoe: "#1b1e26" }),
    of("Splatter, jeans", { topA: "#1b1e26", low: "jeans", lowA: "#27406e", lowB: "#f4f4f2", lowX: "splatter", printC: "#e06a9c" }),
    of("Tie-dye, T-shirt", { topA: "#f4f4f2", topB: "#6d4bb8", topX: "dye", printC: "#e06a9c", lowA: "#f4f4f2", lowB: "#6d4bb8" }),
    of("Fade, hoodie", { top: "hoodie", topA: "#1d4ed8", topB: "#e06a9c", topX: "fade", low: "joggers", lowA: "#e06a9c", lowB: "#1d4ed8", lowX: "fade" }),
    { ...of("Flames on the back", { top: "hoodie", topA: "#1b1e26", topB: "#c22f2f", back: "flames", printC: "#e8702a", low: "joggers" }), back: true },
  ],
};
