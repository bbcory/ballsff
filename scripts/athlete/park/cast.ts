// The made-up people of the Park drawings and benches, and what they wear. Everybody here is invented.
import { TEAM_OUTFITS } from "@/components/park/clothes/team-outfits";
import type { Outfit } from "@/components/park/clothes/wear";
import { PARK_TEAMS } from "@/lib/park/game/teams";
export interface Actor { id: string; ht: number; wt: number; look: object; fit?: Partial<Outfit> | null; hat?: Outfit["hat"]; num?: string }
export const BASE: Outfit = { top: "hoodie", topA: "#f0b429", topB: "#1b1e26", topP: "block", low: "joggers", lowA: "#1b1e26", lowB: "#f0b429", hat: "none", hatA: "#1b1e26", hatB: "#f0b429", shoe: "#f4f4f2", shoeB: "#f0b429", sole: "#f4f4f2" };
const hero = (frame: string, hair: object, beard?: object, face: object = {}, head = "a") => ({ head, face, hair, ...(beard ? { beard } : {}), frame });
const NIGHT: Partial<Outfit> = { topA: "#14151b", topB: "#c22f2f", topP: "block", lowA: "#14151b", lowB: "#c22f2f", hat: "none", hatA: "#c22f2f", hatB: "#14151b", shoe: "#c22f2f", shoeB: "#14151b", sole: "#e8e8e6" };
const NEW: Record<string, Partial<Outfit>> = {
  jk: { top: "jacket", topA: "#7a1f2b", topB: "#f1ead8", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "none", number: true, shoes: "hightop" },
  lb: { top: "tee", topA: "#e9e4d6", topB: "#2f6b4f", low: "longs", lowA: "#2f6b4f", lowB: "#f0b429", hat: "wrap", hatA: "#6d4bb8", hatB: "#f0b429", shoes: "boots", shoe: "#b9813f", shoeB: "#4a3220", sole: "#2a2018", bag: "yes", bagC: "#1b1e26", number: false },
  hp: { top: "hoodie", topP: "plain", topA: "#8b92a3", topB: "#1b1e26", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "phones", hatA: "#c22f2f", hatB: "#f4f4f2", shoes: "boots", shoe: "#1b1e26", shoeB: "#c22f2f", sole: "#3a3f4b", bag: "yes", bagC: "#c22f2f" },
  n1: { top: "ltee", topP: "stripes", topA: "#c22f2f", topB: "#f4f4f2", low: "cargo", lowA: "#4b5b3a", lowB: "#6b7a52", hat: "cap", hatA: "#1b1e26", hatB: "#c22f2f", shoes: "court", shoe: "#f4f4f2", shoeB: "#c22f2f", sole: "#f4f4f2", number: true },
  n2: { top: "zipped", topP: "plain", topA: "#1b1e26", topB: "#f0b429", low: "track", lowA: "#1b1e26", lowB: "#f0b429", hat: "none", shoes: "slides", shoe: "#1b1e26", shoeB: "#f4f4f2", sole: "#1b1e26", chain: "gold", number: false },
  n3: { top: "puffer", topA: "#6d4bb8", topB: "#1b1e26", low: "jeans", lowA: "#2c4a78", lowB: "#c98a3a", hat: "beanie", hatA: "#1b1e26", hatB: "#6d4bb8", shoes: "court", shoe: "#1b1e26", shoeB: "#6d4bb8", sole: "#f4f4f2", number: true },
  n4: { top: "polo", topP: "plain", topA: "#2f8f5b", topB: "#f4f4f2", low: "shorts", lowA: "#e0d3b8", lowB: "#2f8f5b", hat: "none", shoes: "slides", shoe: "#2f8f5b", shoeB: "#f4f4f2", sole: "#f4f4f2", socks: "high", sockC: "#f4f4f2", number: true },
  vs: { top: "vest", number: true, topA: "#e8702a", topB: "#1b1e26", low: "shorts", lowA: "#1b1e26", lowB: "#e8702a", hat: "bucket", hatA: "#5f7a3a", hatB: "#e0d3b8", socks: "high", sockC: "#f4f4f2", sleeve: "left", sleeveC: "#1b1e26", shoeB: "#e8702a" },
  tk: { top: "tank", topA: "#1d4ed8", topB: "#f4f4f2", low: "shorts", lowA: "#1d4ed8", lowB: "#f4f4f2", hat: "bucket", hatA: "#1d4ed8", hatB: "#f4f4f2", socks: "high", sleeve: "both", sleeveC: "#f4f4f2", shoes: "hightop", number: true },
};
export const CAST: Record<string, Actor> = {
  you: { id: "park-you", ht: 77, wt: 200, look: { skin: "#7d4e34", hero: hero("natural", { style: "twists", color: "#15110f" }, { style: "goatee", color: "#15110f" }) }, fit: { hat: "capback" } },
  slim: { id: "park-slim", ht: 74, wt: 165, look: { skin: "#c78d63", hero: hero("slight", { style: "curly", color: "#2a1a10" }, undefined, {}, "c") }, fit: { topA: "#d9d4c7", topB: "#c2452d", topP: "stripes", lowA: "#5a6b52", lowB: "#d9d4c7", hat: "beanie", hatA: "#c2452d", hatB: "#a93822", shoe: "#c2452d", shoeB: "#f4f4f2" } },
  big: { id: "park-big", ht: 82, wt: 300, look: { skin: "#533121", hero: hero("wide", { style: "cornrows", color: "#120e0c" }, { style: "full", color: "#120e0c" }, {}, "n") }, fit: { topA: "#3f5fd6", topB: "#e9ecf4", topP: "slash", lowA: "#2a2e38", lowB: "#3f5fd6", hat: "cap", hatA: "#e9ecf4", hatB: "#3f5fd6", shoe: "#1d2230", shoeB: "#3f5fd6" } },
  tall: { id: "park-tall", ht: 81, wt: 215, look: { skin: "#e5bb9d", hero: hero("lean", { style: "messy", color: "#5b3a20" }, { style: "stubble", color: "#5b3a20" }, {}, "j") }, fit: { topA: "#6d4bb8", topB: "#241b3a", topP: "patches", lowA: "#d5d0c4", lowB: "#6d4bb8", shoe: "#f4f4f2", shoeB: "#6d4bb8" } },
  // The computer's team in the drawings.
  n1: { id: "park-n1", ht: 75, wt: 185, look: { skin: "#a87450", hero: hero("wiry", { style: "buzzfade", color: "#17110d" }, { style: "stubble", color: "#17110d" }, {}, "g") }, fit: NIGHT },
  n2: { id: "park-n2", ht: 83, wt: 270, look: { skin: "#46281b", hero: hero("strong", { style: "bald", color: "#120e0c" }, { style: "full", color: "#120e0c" }, {}, "f") }, fit: { ...NIGHT, hat: "beanie" } },
  n3: { id: "park-n3", ht: 79, wt: 210, look: { skin: "#d5a27c", hero: hero("cut", { style: "longdreads", color: "#20130c" }, undefined, {}, "i") }, fit: { ...NIGHT, topP: "slash" } },
};
// Things in the closet, on him.
const TOPS: Partial<Outfit>[] = [{}, { topA: "#1c1f27", topB: "#7a8296", topP: "plain" }, { topA: "#e9e5da", topB: "#2f6b4f", topP: "stripes" }, { topA: "#3f5fd6", topB: "#e9ecf4", topP: "slash" }, { topA: "#cf4b7a", topB: "#2a1533", topP: "patches" }, { topA: "#2f6b4f", topB: "#e9e5da", topP: "block" }];
TOPS.forEach((t, i) => (CAST[`t${i}`] = { ...CAST["you"]!, fit: { ...CAST["you"]!.fit, ...t } }));
// The summer outfit: T-shirt with his number, shorts, a chain, a wristband, and ink on his arms and legs.
const SUMMER: Partial<Outfit> = { top: "tee", topP: "plain", low: "shorts", number: true, chain: "gold", wrist: "right" };
for (const k of ["slim", "you", "big"]) { const a = CAST[k]!, l = a.look as { hero: object }; CAST[`${k}T`] = { ...a, look: { ...l, hero: { ...l.hero, ink: { armL: "s-animals-0", armR: "s-street-0", legL: "s-nature-4", neck: "x-rose" } } }, fit: { ...a.fit, ...SUMMER, ...(k === "you" ? { topA: "#e9e5da", topB: "#c2452d", lowA: "#1b1e26", lowB: "#c2452d", chain: "silver" } : {}) } }; }
// The real eight teams of the squad mode: sunday0, sunday1, sunday2, rattlers0, ...
for (const t of PARK_TEAMS) t.players.forEach((p, i) => (CAST[p.id] = { id: p.id, ht: p.ht, wt: p.wt!, look: undefined as never, num: p.j, fit: TEAM_OUTFITS[t.id]![i]! }));
// The small things: a headband and round glasses with runners, shades with high-tops, a visor under nothing at all.
CAST["slimX"] = { ...CAST["slimT"]!, fit: { ...CAST["slimT"]!.fit, hat: "none", band: "wide", bandC: "#c2452d", glasses: "round", glassC: "#2a1a10", shoes: "runner" } };
CAST["youX"] = { ...CAST["youT"]!, fit: { ...CAST["youT"]!.fit, hat: "capback", glasses: "shades", shoes: "hightop" } };
CAST["bigX"] = { ...CAST["big"]!, fit: { ...CAST["big"]!.fit, hat: "none", band: "tie", bandC: "#e9ecf4", glasses: "visor", shoes: "runner" } };
CAST["tallX"] = { ...CAST["tall"]!, fit: { ...CAST["tall"]!.fit, glasses: "square", glassC: "#6d4bb8", shoes: "hightop" } };
CAST["bigR"] = { ...CAST["bigT"]!, fit: { ...CAST["bigT"]!.fit, shoes: "runner" } };
CAST["bigH"] = { ...CAST["bigT"]!, fit: { ...CAST["bigT"]!.fit, shoes: "hightop" } };
// Tank top and jeans, with ink on the arms.
for (const k of ["slim", "you", "big"]) CAST[`${k}J`] = { ...CAST[`${k}T`]!, fit: { ...CAST[`${k}T`]!.fit, top: "tank", low: "jeans", lowA: "#34507c", lowB: "#d9a441", hat: k === "big" ? "none" : CAST[`${k}T`]!.fit!.hat!, band: k === "big" ? "wide" : "none", chain: k === "slim" ? "none" : "gold", topP: k === "slim" ? "stripes" : "plain", number: k !== "slim" } };
// (The newest things: K a jacket, V a vest with a bucket hat, W a tank top with sleeves and high socks, L long shorts, boots, a head wrap and a bag, P headphones.)
for (const k of ["slim", "you", "big"]) for (const [l, fit] of [["K", "jk"], ["V", "vs"], ["W", "tk"], ["L", "lb"], ["P", "hp"], ["1", "n1"], ["2", "n2"], ["3", "n3"], ["4", "n4"]] as const) CAST[k + l] = { ...CAST[`${k}T`]!, fit: { ...CAST[`${k}T`]!.fit, ...NEW[fit]! } };
