import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { espnLeagueQuery, espnPlayerCatalogQuery } from "@/lib/espn-queries";
import { PlayerQuickView } from "@/components/league/player-quick-view";

interface PlayerSheetContextValue {
  openPlayer: (playerId: number) => void;
}

const PlayerSheetContext = createContext<PlayerSheetContextValue>({ openPlayer: () => {} });

export function useOpenPlayer() {
  return useContext(PlayerSheetContext).openPlayer;
}

/**
 * Global player quick-view sheet. Wrap the league layout so any screen can
 * call useOpenPlayer()(playerId) and get the slide-up player card instead of
 * navigating to the players page.
 */
export function PlayerSheetProvider({ children }: { children: ReactNode }) {
  const [playerId, setPlayerId] = useState<number | null>(null);
  const league = useQuery(espnLeagueQuery);
  const week = league.data?.currentWeek ?? 1;
  const catalog = useQuery(espnPlayerCatalogQuery(week));

  const teamNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of league.data?.teams ?? []) map.set(t.id, t.name);
    return map;
  }, [league.data]);

  const player = useMemo(
    () => catalog.data?.players.find((p) => p.playerId === playerId) ?? null,
    [catalog.data, playerId],
  );

  return (
    <PlayerSheetContext.Provider value={{ openPlayer: setPlayerId }}>
      {children}
      <PlayerQuickView
        player={player}
        owner={player?.onTeamId ? teamNames.get(player.onTeamId) ?? null : null}
        open={playerId !== null && player !== null}
        onOpenChange={(open) => {
          if (!open) setPlayerId(null);
        }}
      />
    </PlayerSheetContext.Provider>
  );
}
