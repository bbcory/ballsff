import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/**
 * Push new plays and score changes to the open screen the moment they land in
 * our database. Polling stays in place as a fallback.
 */
export function useLiveGameRealtime(gameId: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!gameId || !enabled) return;
    const channel = supabase
      .channel(`live-game-${gameId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "game_plays", filter: `external_game_id=eq.${gameId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["live-game", gameId] });
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "nfl_games", filter: `external_id=eq.${gameId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["live-game", gameId] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [gameId, enabled, queryClient]);
}

/** Score changes anywhere in the week refresh the board. */
export function useLiveBoardRealtime(enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel("live-board")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "nfl_games" }, () => {
        void queryClient.invalidateQueries({ queryKey: ["live-games"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, queryClient]);
}
