import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { SportKey } from "@/lib/sports-config";

/**
 * Push new plays straight into the open screen the moment they land in our
 * database, instead of waiting for the next refresh. Polling stays as a
 * fallback.
 */
export function useGameFeedRealtime(sport: SportKey, gameId: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!gameId || !enabled) return;
    const key = ["score-game", sport, gameId];
    const applyPlay = (row: Record<string, unknown>) => {
      queryClient.setQueryData(key, (prev: { game: unknown; plays: Array<{ sequence: number }> } | undefined) => {
        if (!prev) return prev;
        const sequence = Number(row["sequence"]);
        const play = {
          sequence,
          period: (row["period"] as number) ?? 0,
          periodLabel: (row["period_label"] as string) ?? "",
          clock: (row["clock"] as string) ?? "",
          team: (row["team"] as string) ?? "",
          playType: (row["play_type"] as string) ?? "",
          text: (row["text"] as string) ?? "",
          isScoring: Boolean(row["is_scoring"]),
          isTurnover: Boolean(row["is_turnover"]),
          homeScore: (row["home_score"] as number) ?? 0,
          awayScore: (row["away_score"] as number) ?? 0,
          athleteId: (row["athlete_id"] as string | null) ?? "",
          athleteName: (row["athlete_name"] as string | null) ?? "",
          athleteRole: (row["athlete_role"] as string | null) ?? "",
        };
        const rest = prev.plays.filter((p) => p.sequence !== sequence);
        return { ...prev, plays: [play, ...rest].sort((a, b) => b.sequence - a.sequence) };
      });
    };
    const channel = supabase
      .channel(`score-game-${sport}-${gameId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "game_plays", filter: `external_game_id=eq.${gameId}` },
        (payload) => applyPlay(payload.new as Record<string, unknown>),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "game_plays", filter: `external_game_id=eq.${gameId}` },
        (payload) => applyPlay(payload.new as Record<string, unknown>),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sport_games", filter: `external_id=eq.${gameId}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: key });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sport, gameId, enabled, queryClient]);
}

/** Score changes anywhere in the slate refresh the board. */
export function useScoreboardRealtime(sport: SportKey, date: string, enabled: boolean) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel(`scoreboard-${sport}-${date}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sport_games", filter: `sport=eq.${sport}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["scoreboard", sport, date] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sport, date, enabled, queryClient]);
}

/** Legacy fantasy live board (nfl_games) — still used by the fantasy side. */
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
