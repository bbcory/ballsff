/**
 * The closet's "Yours": everything he has earned, in one list, so nothing is lost behind a shop door: what he bought with BB Coins in Banner Bay
 * (lib/city/coins.ts) and the pieces won from the Park's teams (lib/park/team-pieces.ts). A tap puts it on.
 */
import { DRIP_ONE, dripOn } from "@/components/park/clothes/drip-one";
import type { Outfit } from "@/components/park/clothes/wear";
import { purse } from "@/lib/city/coins";
import { TEAM_PIECES } from "@/lib/park/team-pieces";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { newPair } from "../../../../scripts/city/sole";
import { PIECE_PUT } from "./closet-items";

export interface Yours {
  id: string;
  name: string;
  put: (o: Outfit) => Outfit;
  on: (o: Outfit) => boolean;
}

const has = (o: Outfit, set: object): boolean => Object.entries(set).every(([k, v]) => (o as unknown as Record<string, unknown>)[k] === v);

export function yours(bought = purse().owned, won = arcadeOn() ? TEAM_PIECES.filter((p) => p.have()) : []): Yours[] {
  return [
    ...bought.map((b) => {
      // (A piece of the shop's collection takes off what was in its place, as in the shop.)
      const drip = DRIP_ONE.find((p) => p.id === b.id);
      const set = drip?.wear ?? (b.set as Partial<Outfit>);
      return { id: b.id, name: b.name, put: (o: Outfit) => (drip ? dripOn(o, drip) : "sole" in set ? newPair(o, set) : { ...o, ...set }), on: (o: Outfit) => has({ ...o, sole: o.soleMade ?? o.sole }, set) };
    }),
    ...won.map((p) => {
      const set = PIECE_PUT[p.kind](p);
      return { id: `won:${p.team}`, name: p.name, put: (o: Outfit) => ({ ...o, ...set }), on: (o: Outfit) => has(o, set) };
    }),
  ];
}
