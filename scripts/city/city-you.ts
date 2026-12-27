/**
 * Who walks the city: the player one made, in the clothes they wear in Park. The one Park plays with (its "who is you", basketball first, then
 * football), read from the career's saves on this phone; nobody made yet: the plain man. Clothes: the closet's. Reads only, keeps nothing.
 */
import { myOutfit } from "@/components/park/clothes/mine";
import type { Outfit } from "@/components/park/clothes/wear";
import type { CareerPlayer } from "@/lib/career/contract";
import { heroLook } from "@/lib/career/hero-look";
import { loadCareer } from "@/lib/career/store";
import { phone, whoIsYou } from "@/lib/park/kept";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";

export interface CityYou {
  ht: number;
  wt: number;
  num: string;
  look?: LookPatch;
  wear: Outfit;
}
type Load = (sport: "nba" | "nfl", slot: number) => Promise<{ player: CareerPlayer } | null>;

/** Which save spots to look in: the one Park was told, all three when it was never told, none when the answer was the plain man. */
const spots = (said: number | null | undefined): number[] => (said === null ? [] : said === undefined ? [0, 1, 2] : [said]);

export async function cityYou(load: Load = loadCareer, store = phone()): Promise<CityYou> {
  const wear = myOutfit();
  for (const sport of ["nba", "nfl"] as const)
    for (const slot of spots(whoIsYou(store, sport))) {
      const p = (await load(sport, slot).catch(() => null))?.player;
      if (!p) continue;
      const look = p.look ? ({ skin: p.look.skin, hair: p.look.hair, hero: heroLook(p.look) } as LookPatch) : undefined;
      return { ht: p.body.ht, wt: p.body.wt, num: p.num, ...(look ? { look } : {}), wear };
    }
  return { ht: 78, wt: 212, num: "7", wear };
}
