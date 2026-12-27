/**
 * DRIP SHOP, the first collection: twelve pieces that go together (navy, pool aqua, foam, coral, sand) with the shop's drop on them (art.ts "drip",
 * in no closet list: it is the shop's). Data only: the room sells them, `dripOn` puts one on what somebody already wears.
 */
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import type { Outfit } from "./wear";

export const DRIP_COLORS = { navy: "#17324d", aqua: "#2bb3b1", foam: "#eef6f3", coral: "#ff7a59", sand: "#d8c39a" } as const;
const { navy, aqua, foam, coral, sand } = DRIP_COLORS;

export type DripSlot = "top" | "low" | "hat";
export interface DripPiece {
  /** For good: what somebody owns is kept under it. */
  id: string;
  name: string;
  slot: DripSlot;
  wear: Partial<Outfit>;
}
const top = (id: string, name: string, wear: Partial<Outfit>): DripPiece => ({ id, name, slot: "top", wear: { topP: "plain", number: false, ...wear } });
const low = (id: string, name: string, wear: Partial<Outfit>): DripPiece => ({ id, name, slot: "low", wear });
const hat = (id: string, name: string, wear: Partial<Outfit>): DripPiece => ({ id, name, slot: "hat", wear });

export const DRIP_ONE: readonly DripPiece[] = [
  top("drip1-first", "First Drop tee", { top: "tee", topA: foam, topB: navy, front: "drip", printC: aqua }),
  top("drip1-night", "Night Swim tee", { top: "tee", topA: navy, topB: foam, front: "drip", back: "drip", printC: aqua }),
  top("drip1-pool", "Pool Day hoodie", { top: "hoodie", topA: aqua, topB: foam, back: "drip", printC: foam }),
  top("drip1-tide", "Tide Line long sleeve", { top: "ltee", topA: navy, topB: aqua, topX: "split", front: "drip", printC: foam }),
  top("drip1-splash", "Splash tank", { top: "tank", topA: coral, topB: navy, front: "drip", printC: foam }),
  top("drip1-harbor", "Harbor varsity jacket", { top: "jacket", topA: navy, topB: foam, front: "drip", back: "drip", printC: aqua }),
  low("drip1-lane", "Lane joggers", { low: "joggers", lowA: navy, lowB: aqua, lowX: "twin" }),
  low("drip1-dock", "Dock cargos", { low: "cargo", lowA: sand, lowB: navy }),
  low("drip1-lap", "Lap shorts", { low: "shorts", lowA: aqua, lowB: foam, lowX: "band" }),
  hat("drip1-cap", "Drop cap", { hat: "cap", hatA: navy, hatB: aqua, hatF: "drip", printC: aqua }),
  hat("drip1-back", "Backwash cap", { hat: "capback", hatA: coral, hatB: navy, hatF: "drip", printC: foam }),
  hat("drip1-beanie", "Deep End beanie", { hat: "beanie", hatA: navy, hatB: foam, hatF: "drip", printC: aqua }),
];

/** What a piece takes off before it goes on. */
const SLOT: Record<DripSlot, readonly (keyof Outfit)[]> = {
  top: ["top", "topA", "topB", "topP", "topX", "front", "back", "number", "numX"],
  low: ["low", "lowA", "lowB", "lowX"],
  hat: ["hat", "hatA", "hatB", "hatX", "hatF"],
};
/** What he wears with this piece on. (One color for every drawing on him: where his shirt has one, the shirt's stays.) */
export function dripOn(o: Outfit, p: DripPiece): Outfit {
  const out: Record<string, unknown> = { ...o };
  for (const k of SLOT[p.slot]) delete out[k];
  Object.assign(out, p.wear);
  if (p.slot === "hat" && (o.front || o.back) && o.printC) out["printC"] = o.printC;
  return out as unknown as Outfit;
}

/** Who stands at the counter: Dot. Silver hair cut short at the chin, round coral glasses, in the shop's own things. Made up. */
export const DRIP_KEEPER: { id: string; name: string; ht: number; wt: number; look: LookPatch; wear: Outfit } = {
  id: "drip-dot",
  name: "Dot",
  ht: 68,
  wt: 150,
  look: {
    skin: "#8d5a3c",
    hero: {
      head: "f", face: { age: 0.45, smile: 0.6, eyes: 0.2, fold: 0.3 }, frame: "soft",
      hair: { style: "long", color: "#d9d6d0" }, beard: { style: "none", color: "#241812" }, brow: { style: 5, color: "#77726c" }, eye: "#4a2a16", marks: { freckles: 0.4, blush: 0.4 },
    },
  },
  wear: {
    top: "vest", topA: navy, topB: aqua, topP: "plain", front: "drip", printC: aqua, low: "joggers", lowA: navy, lowB: aqua, lowX: "twin",
    hat: "none", hatA: navy, hatB: aqua, shoe: foam, shoeB: coral, sole: foam, shoes: "runner", glasses: "round", glassC: coral,
  },
};
