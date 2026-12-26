/**
 * Street clothes for a Park page, in two lines there: `useParkClothes()` where the teams are picked (they come down while you choose), and in
 * the game `useGameClothes(foe)` (basketball) or `useDressed(who)` (any game, football too: who = player id to outfit). Who wears what is
 * decided once, as the game opens: late or missing clothes mean a uniform all game.
 */
import { useEffect, useRef } from "react";
import { gameOutfits, myOutfit } from "./mine";
import { roundUp } from "./wardrobes";
import { dressGame, loadStreet, type Outfit } from "./wear";

export function useParkClothes(): void {
  useEffect(() => void Promise.all([loadStreet(1), loadStreet(2)]).catch(() => undefined), []);
}
/**
 * One game's clothes, by player id. Call it above anything that draws the court or the field; whoever isn't in it is in uniform. Decided once,
 * and again only when `game` changes (a new game with other men in it), never in the middle of one.
 */
export function useDressed(who: () => Record<string, Outfit | undefined>, game: string | number = ""): void {
  const worn = useRef<{ game: string | number; d: ReturnType<typeof dressGame> } | null>(null);
  // (As the game is made, not after: the players are dressed as they are made.)
  if (worn.current?.game !== game) {
    worn.current?.d.off();
    worn.current = { game, d: dressGame(who(), roundUp) };
    worn.current.d.on();
  }
  useEffect(() => {
    worn.current?.d.on();
    return () => worn.current?.d.off();
  }, []);
}
/** Three on three in Park: you in what you picked in the closet, your side in your color, and the team you play. `you`: your player's id. */
export const useGameClothes = (foe: string, you?: string): void => useDressed(() => gameOutfits(foe, myOutfit(), you));
