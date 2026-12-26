/**
 * Street clothes for the Park page, in two lines there: `useParkClothes()` where the teams are picked (they come down while you choose), and
 * `useGameClothes(foe)` in the game. Who wears what is decided once, as the game opens: late or missing clothes mean a uniform all game.
 */
import { useEffect, useState } from "react";
import { parkTeam } from "@/lib/park/game/teams";
import { SQUAD_NOW } from "./park-outfits";
import { TEAM_OUTFITS } from "./team-outfits";
import { dressGame, loadStreet } from "./wear";

export function useParkClothes(): void {
  useEffect(() => void Promise.all([loadStreet(1), loadStreet(2)]).catch(() => undefined), []);
}
/** Call it above anything that draws the court. */
export function useGameClothes(foe: string): void {
  const [worn] = useState(() => {
    const theirs = parkTeam(foe).players.map((p, i) => [p.id, TEAM_OUTFITS[parkTeam(foe).id]?.[i]] as const);
    const d = dressGame({ ...SQUAD_NOW, ...Object.fromEntries(theirs) });
    d.on();
    return d;
  });
  useEffect(() => {
    worn.on();
    return () => worn.off();
  }, [worn]);
}
