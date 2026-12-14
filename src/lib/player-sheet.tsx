import { DropToAddHost } from "@/components/league/add-player-flow";
import { createContext, lazy, Suspense, useContext, useEffect, useState, type ReactNode } from "react";
import { useActiveLeague } from "./active-league";
import { speedOn } from "./speed-switches";

/**
 * The player card is big (game log, charts, injury guide, QB splits), so its code is not part of
 * the league shell. It is fetched in the background right after the screen is up, which keeps the
 * first tap on a player instant; a tap that beats the download just opens when it lands.
 */
const loadPlayerCard = () => import("@/components/league/player-card-sheet");
const PlayerCardSheet = lazy(() => loadPlayerCard().then((m) => ({ default: m.PlayerCardSheet })));

function usePlayerCardWarm() {
  useEffect(() => {
    const warm = () => void loadPlayerCard().catch(() => null);
    // Switch off: fetch at once, the same moment it used to load. Switch on: wait for a quiet beat.
    if (!speedOn("lateStartup")) { warm(); return; }
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    if (w.requestIdleCallback) { const id = w.requestIdleCallback(warm, { timeout: 4000 }); return () => w.cancelIdleCallback?.(id); }
    const t = window.setTimeout(warm, 1500);
    return () => window.clearTimeout(t);
  }, []);
}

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
  const [opened, setOpened] = useState(false);
  if (playerId !== null && !opened) setOpened(true);
  const openPlayer = (id: string) => { if (!route?.(id)) setPlayerId(id); };
  usePlayerCardWarm();

  return (
    <PlayerSheetContext.Provider value={{ openPlayer, openCard: setPlayerId }}>
      {children}
      <DropToAddHost />
      {opened && (
        <Suspense fallback={null}>
          <PlayerCardSheet
            leagueId={leagueId === undefined ? activeLeagueId : leagueId}
            playerId={playerId}
            open={playerId !== null}
            onOpenChange={(open) => {
              if (!open) setPlayerId(null);
            }}
          />
        </Suspense>
      )}
    </PlayerSheetContext.Provider>
  );
}
