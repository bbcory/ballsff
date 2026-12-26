/**
 * Street clothes for a Park page, in two lines there: `useParkClothes()` where the teams are picked (they come down while you choose), and in
 * the game `useGameClothes(foe)` (basketball) or `useDressed(who)` (any game, football too: who = player id to outfit). Who wears what is
 * decided once, as the game opens: late or missing clothes mean a uniform all game.
 */
import { useEffect, useState } from "react";
import { parkTeam } from "@/lib/park/game/teams";
import { SQUAD_NOW } from "./park-outfits";
import { TEAM_OUTFITS } from "./team-outfits";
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
/** Three on three in Park: your squad and the team they play. */
export const useGameClothes = (foe: string): void => useDressed(() => ({ ...SQUAD_NOW, ...Object.fromEntries(parkTeam(foe).players.map((p, i) => [p.id, TEAM_OUTFITS[parkTeam(foe).id]?.[i]])) }));
