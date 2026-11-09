import { useEffect, useState } from "react";
import { useActiveLeague } from "@/lib/active-league";
import { GAME_SPORTS, isGameSport, type GameSport } from "@/lib/games/sports";

const KEY = "bb-games-sport";

/** The sport Games opens on: the last one you picked, else your active league's sport, else NBA. */
export function useGamesSport(): [GameSport, (s: GameSport) => void] {
  const league = useActiveLeague().activeLeague?.sport;
  const [sport, setSport] = useState<GameSport>(isGameSport(league) ? league : "nba");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (isGameSport(saved)) setSport(saved);
      else if (isGameSport(league)) setSport(league);
    } catch {
      /* ignore */
    }
  }, [league]);
  const pick = (s: GameSport) => {
    setSport(s);
    try {
      localStorage.setItem(KEY, s);
    } catch {
      /* ignore */
    }
  };
  return [sport, pick];
}

export { GAME_SPORTS };
