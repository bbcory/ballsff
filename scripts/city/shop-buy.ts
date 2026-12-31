/**
 * City · buying with BB Coins in the two shops (src/lib/city/coins.ts). Trying on stays free and changes nothing that is kept. Bought, a thing is
 * his for good on this phone, and he wears it from now on, in the City and in Park: put on over what he had, never over what he only tried on.
 */
import { keepOutfit, myOutfit } from "@/components/park/clothes/mine";
import type { Outfit } from "@/components/park/clothes/wear";
import { buy, purse, type Bought, type Owned } from "@/lib/city/coins";
import { phone } from "@/lib/park/kept";
import { cityYou } from "./city-you";

export const isOwned = (id: string): boolean => purse().owned.some((o) => o.id === id);

/** What the button says when he can't: "120 coins. You have 70." */
export const short = (price: number): string => `${price} coins. You have ${purse().coins}.`;

/** He puts on a thing that is his, and keeps it on. `apply` puts it on an outfit. */
export async function wearKept(apply: (o: Outfit) => Outfit): Promise<void> {
  // (Nothing picked yet: what the City dresses him in, so a career's colors stay on him.)
  const had = phone()?.getItem("bb-park-outfit") ? myOutfit() : (await cityYou()).wear;
  keepOutfit(apply(had));
}

export async function buyAndWear(thing: Owned, price: number, apply: (o: Outfit) => Outfit): Promise<Bought> {
  const got = buy(thing, price);
  if (got === "bought" || got === "owned") await wearKept(apply);
  return got;
}
