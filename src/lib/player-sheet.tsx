import { DropToAddHost } from "@/components/league/add-player-flow";
import { createContext, useContext, useState, type ReactNode } from "react";
import { PlayerCardSheet } from "@/components/league/player-card-sheet";
import { useActiveLeague } from "./active-league";

interface PlayerSheetContextValue {
  openPlayer: (playerId: string) => void;
  /** Always the pop-up card, even where openPlayer goes to a page (the Lab). */
  openCard: (playerId: string) => void;
}

const PlayerSheetContext = createContext<PlayerSheetContextValue>({ openPlayer: () => {}, openCard: () => {} });

/** Call this anywhere: useOpenPlayer()(player.id) opens the player card (or, in the Lab, his Lab page). */
export function useOpenPlayer() {
  return useContext(PlayerSheetContext).openPlayer;
}

/** The pop-up player card (news, add/drop) regardless of where openPlayer goes. */
export function useOpenPlayerCard() {
  return useContext(PlayerSheetContext).openCard;
}

/**
 * Global player card. Any screen can pop up a player's live line, news,
 * game log, schedule and add/drop actions without navigating away.
 */
export function PlayerSheetProvider({ children, leagueId, route }: { children: ReactNode; leagueId?: string | null; /** Return true when you handled the tap yourself (e.g. navigated); false falls back to the card. */ route?: (playerId: string) => boolean }) {
  const { activeLeagueId } = useActiveLeague();
  const [playerId, setPlayerId] = useState<string | null>(null);
  const openPlayer = (id: string) => { if (!route?.(id)) setPlayerId(id); };

  return (
    <PlayerSheetContext.Provider value={{ openPlayer, openCard: setPlayerId }}>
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
