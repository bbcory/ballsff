/**
 * Who walks the city: the player one made, in the clothes they wear in Park. The one Park plays with (its "who is you", basketball first, then
 * football), read from the career's saves on this phone; nobody made yet: the plain man. Clothes: the closet's. Reads only, keeps nothing.
 */
import { asked } from "./from-career";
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

/** The save spots that could hold the player who walks the City, first choice first. */
export function spotsOfYou(store = phone(), from = asked()): (readonly ["nba" | "nfl", number])[] {
  return [...(from ? [[from.sport, from.slot] as const] : []), ...(["nba", "nfl"] as const).flatMap((s) => spots(whoIsYou(store, s)).map((n) => [s, n] as const))];
}

export async function cityYou(load: Load = loadCareer, store = phone()): Promise<CityYou> {
  const from = asked();
  // (From a career, with no clothes of his own picked: his team's color, as his home screen shows him.)
  const mine = myOutfit();
  const wear: Outfit = from?.colors && !store?.getItem("bb-park-outfit") ? { ...mine, topA: from.colors.c, topB: from.colors.c2 } : mine;
  const look = spotsOfYou(store, from);
  for (const [sport, slot] of look) {
      const p = (await load(sport, slot).catch(() => null))?.player;
      if (!p) continue;
      const worn = p.look ? ({ skin: p.look.skin, hair: p.look.hair, hero: heroLook(p.look) } as LookPatch) : undefined;
      return { ht: p.body.ht, wt: p.body.wt, num: p.num, ...(worn ? { look: worn } : {}), wear };
    }
  return { ht: 78, wt: 212, num: "7", wear };
}
