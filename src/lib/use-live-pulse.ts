import { useEffect } from "react";

import { pingScoreGame } from "./sports-scores.functions";
import type { SportKey } from "./sports-config";

/**
 * While a live game page is open and visible, send a light heartbeat about
 * once a second. The server pulls the game (shared by every viewer) and new
 * plays and scores arrive through realtime, so this returns nothing heavy.
 */
export function useLivePulse(sport: SportKey, gameId: string, competition: string, live: boolean) {
  useEffect(() => {
    if (!live) return;
    let busy = false;
    const id = window.setInterval(() => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      pingScoreGame({ data: { sport, gameId, competition } })
        .catch(() => null)
        .finally(() => {
          busy = false;
        });
    }, 1_000);
    return () => window.clearInterval(id);
  }, [sport, gameId, competition, live]);
}
