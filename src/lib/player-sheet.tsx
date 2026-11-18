import { DropToAddHost } from "@/components/league/add-player-flow";
import { createContext, useContext, useState, type ReactNode } from "react";
import { PlayerCardSheet } from "@/components/league/player-card-sheet";
import { useActiveLeague } from "./active-league";

interface PlayerSheetContextValue {
  openPlayer: (playerId: string) => void;
}

const PlayerSheetContext = createContext<PlayerSheetContextValue>({ openPlayer: () => {} });

/** Call this anywhere: useOpenPlayer()(player.id) opens the player card. */
export function useOpenPlayer() {
  return useContext(PlayerSheetContext).openPlayer;
}

/**
 * Global player card. Any screen can pop up a player's live line, news,
 * game log, schedule and add/drop actions without navigating away.
 */
export function PlayerSheetProvider({ children, leagueId }: { children: ReactNode; leagueId?: string | null }) {
  const { activeLeagueId } = useActiveLeague();
  const [playerId, setPlayerId] = useState<string | null>(null);

  return (
    <PlayerSheetContext.Provider value={{ openPlayer: setPlayerId }}>
      {children}
      <DropToAddHost />
      <PlayerCardSheet
        leagueId={leagueId === undefined ? activeLeagueId : leagueId}
        playerId={playerId}
        open={playerId !== null}
        onOpenChange={(open) => {
          if (!open) setPlayerId(null);
        }}
      />
    </PlayerSheetContext.Provider>
  );
}
