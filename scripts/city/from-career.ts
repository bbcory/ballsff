/**
 * City · the career he came in from (components/park/town-screen.tsx says, on the window around this page): the town shows that one.
 * From Park's door, or by itself in a browser, there is none, and the career played last stands as before.
 */
import type { CityAsk, CitySpot } from "@/lib/park/town";

export function asked(): CityAsk | null {
  try {
    if (typeof window === "undefined" || window.name !== "bb-town" || window.parent === window) return null;
    return (window.parent as unknown as { BB_TOWN?: { ask?: CityAsk } }).BB_TOWN?.ask ?? null;
  } catch {
    return null;
  }
}
let been = false;
/** Where he stood when he left for what he started out here, said once, by the street it was on. Null: he comes in as anybody does. */
export function backTo(place: CitySpot["place"]): CitySpot | null {
  const b = asked()?.back;
  if (been || !b || b.place !== place) return null;
  been = true;
  return b;
}
/** The careers the street may talk about: the one he came from and no other; from Park's door, all of them, newest first. */
export const theirs = <T extends { sport: string; slot: number; updated: number }>(cards: T[]): T[] => {
  const from = asked();
  return from ? cards.filter((c) => c.sport === from.sport && c.slot === from.slot) : mine(cards);
};
/** Newest first, with the one he came from before all of them. */
export const mine = <T extends { sport: string; slot: number; updated: number }>(cards: T[]): T[] => {
  const from = asked();
  const his = (c: T) => (from && c.sport === from.sport && c.slot === from.slot ? 1 : 0);
  return [...cards].sort((a, b) => his(b) - his(a) || b.updated - a.updated);
};
