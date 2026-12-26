/**
 * Street clothes for a Park page, in two lines there: `useParkClothes()` where the teams are picked (they come down while you choose), and in
 * the game `useGameClothes(foe)` (basketball) or `useDressed(who)` (any game, football too: who = player id to outfit). Who wears what is
 * decided once, as the game opens: late or missing clothes mean a uniform all game.
 */
import { useEffect, useState } from "react";
import { gameOutfits, myOutfit } from "./mine";
import { dressGame, loadStreet, type Outfit } from "./wear";

export function useParkClothes(): void {
  useEffect(() => void Promise.all([loadStreet(1), loadStreet(2)]).catch(() => undefined), []);
}
/** One game's clothes, by player id. Call it above anything that draws the court or the field; whoever isn't in it is in uniform. */
export function useDressed(who: () => Record<string, Outfit | undefined>): void {
  const [worn] = useState(() => {
    const d = dressGame(who());
    d.on();
    return d;
  });
  useEffect(() => {
    worn.on();
    return () => worn.off();
  }, [worn]);
}
/** Three on three in Park: you in what you picked in the closet, your side in your color, and the team you play. `you`: your player's id. */
export const useGameClothes = (foe: string, you?: string): void => useDressed(() => gameOutfits(foe, myOutfit(), you));
