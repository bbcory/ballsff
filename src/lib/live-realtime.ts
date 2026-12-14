import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { SportKey } from "@/lib/sports-config";
import { notePush, notePushConnected, signalWaitMs } from "@/lib/fantasy-push";
import { noteLiveLag } from "@/lib/speed-marks";
import { speedOn } from "@/lib/speed-switches";

/**
 * Push new plays straight into the open screen the moment they land in our
 * database, instead of waiting for the next refresh. Polling stays as a
 * fallback.
 */
export function useGameFeedRealtime(
  sport: SportKey,
  gameId: string | undefined,
  enabled: boolean,
  competition = "",
) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!gameId || !enabled) return;
    const key = ["score-game", sport, competition, gameId];
    const applyPlay = (row: Record<string, unknown>) => {
      if (row["sport"] !== sport) return;
      if (sport === "soccer" && (row["competition"] ?? "") !== competition) return;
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
          downDistance: (row["down_distance"] as string | null) ?? "",
          yardLine: (row["yard_line"] as string | null) ?? "",
          startPct: (row["start_pct"] as number | null) ?? null,
          endPct: (row["end_pct"] as number | null) ?? null,
          coordX: (row["coord_x"] as number | null) ?? null,
          coordY: (row["coord_y"] as number | null) ?? null,
          shootingPlay: Boolean(row["shooting_play"]),
          shotMade: (row["shot_made"] as boolean | null) ?? null,
          shotDistance: (row["shot_distance"] as number | null) ?? null,
          scoreValue: (row["score_value"] as number | null) ?? null,
          assistName: (row["assist_name"] as string | null) ?? "",

        };
        const rest = prev.plays.filter((p) => p.sequence !== sequence);
        return { ...prev, plays: [play, ...rest].sort((a, b) => b.sequence - a.sequence) };
      });
    };
    const channel = supabase
      .channel(`score-game-${sport}-${competition}-${gameId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "game_plays", filter: `external_game_id=eq.${gameId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          applyPlay(row);
          // Readout only: how far behind the play's own clock time it reached this screen.
          if (row["sport"] === sport) noteLiveLag("play", row["wallclock"] as string | null, payload.commit_timestamp);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "game_plays", filter: `external_game_id=eq.${gameId}` },
        (payload) => applyPlay(payload.new as Record<string, unknown>),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sport_games", filter: `external_id=eq.${gameId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          if (row["sport"] !== sport) return;
          // "all" is the cross-competition soccer day: every league's rows count.
          if (sport === "soccer" && competition !== "all" && (row["competition"] ?? "") !== competition) return;
          queryClient.setQueryData(key, (prev: { game: Record<string, unknown> } | undefined) =>
            prev?.game ? { ...prev, game: mergeGame(prev.game, row) } : prev,
          );
        },
      )
      .subscribe((status) => {
        // Plays that landed between the first read and this channel opening would
        // otherwise wait for the 15 s fallback poll. One incremental read closes the gap.
        if (status === "SUBSCRIBED") void queryClient.invalidateQueries({ queryKey: key });
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sport, competition, gameId, enabled, queryClient]);
}

/** Copy the live fields of a database row onto the game the screen is showing. */
function mergeGame(game: Record<string, unknown>, row: Record<string, unknown>) {
  const home = game["home"] as Record<string, unknown> | undefined;
  const away = game["away"] as Record<string, unknown> | undefined;
  return {
    ...game,
    status: (row["status"] as string) ?? game["status"],
    statusDetail: (row["status_detail"] as string) ?? "",
    period: (row["period"] as number) ?? 0,
    periodLabel: (row["period_label"] as string) ?? "",
    clock: (row["clock"] as string) ?? "",
    situation: (row["situation"] as string) ?? "",
    possession: (row["possession"] as string) ?? "",
    isRedZone: Boolean(row["is_red_zone"]),
    updatedAt: (row["updated_at"] as string) ?? game["updatedAt"],
    home: { ...home, score: (row["home_score"] as number) ?? 0 },
    away: { ...away, score: (row["away_score"] as number) ?? 0 },
    // Soccer goals and cards ride along with the score.
    ...(Array.isArray(row["events"]) ? { events: row["events"] } : {}),
  };
}

/**
 * Score changes anywhere in the slate update the board in place.
 * `keyDate` is the date in the cache key ("" when the server picked the day);
 * `resolvedDay` is the day actually shown, used to match incoming rows.
 */
export function useScoreboardRealtime(
  sport: SportKey,
  keyDate: string,
  enabled: boolean,
  competition = "",
  resolvedDay = keyDate,
) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const key = ["scoreboard", sport, competition, keyDate];
    const channel = supabase
      .channel(`scoreboard-${sport}-${competition}-${keyDate}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "sport_games", filter: `sport=eq.${sport}` },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          // "all" is the cross-competition soccer day: every league's rows count.
          if (sport === "soccer" && competition !== "all" && (row["competition"] ?? "") !== competition) return;
          if (resolvedDay && (row["game_date"] as string) !== resolvedDay) return;
          const id = row["external_id"] as string;
          let seen = false;
          queryClient.setQueryData(key, (prev: { games?: Array<Record<string, unknown>> } | undefined) => {
            if (!prev?.games) return prev;
            const games = prev.games.map((g) => {
              if (g["externalId"] !== id) return g;
              seen = true;
              return mergeGame(g, row);
            });
            return seen ? { ...prev, games, live: games.some((g) => g["status"] === "in") } : prev;
          });
          // A game we have not seen yet on the day we're showing means the slate itself changed.
          if (!seen && resolvedDay) void queryClient.invalidateQueries({ queryKey: key });
          else if (seen) noteLiveLag("score", null, payload.commit_timestamp);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [sport, competition, keyDate, resolvedDay, enabled, queryClient]);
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

/**
 * Fantasy screens: when the server finishes new shared copies for this league
 * (fantasy-copy.server.ts → fantasy_live_signals), the open fantasy screens
 * re-read them at once instead of waiting for the next re-check. Bursts are
 * folded into one refresh. Polling stays as the fallback.
 */
export function useFantasyLiveSignal(leagueId: string | null | undefined) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!leagueId) return;
    let timer: number | undefined;
    // The signal that started the current wait (readout only: signal → numbers on screen).
    let first: { at: string | null; landed: string | null } | null = null;
    const refresh = (payload?: { new?: unknown; commit_timestamp?: string }) => {
      // Proof the push is working: the fallback re-check slows down while these keep arriving (fantasy-push.ts).
      notePush();
      if (timer !== undefined) return;
      first = { at: ((payload?.new as { at?: string } | undefined)?.at) ?? null, landed: payload?.commit_timestamp ?? null };
      timer = window.setTimeout(() => {
        timer = undefined;
        const started = first;
        first = null;
        if (document.visibilityState !== "visible") return;
        void Promise.all((["teamweek", "my-matchup", "scoreboard"] as const).map((k) => queryClient.invalidateQueries({ queryKey: ["engine", k, leagueId] })))
          .then(() => { if (started) noteLiveLag("fantasy", started.at, started.landed); }, () => undefined);
      }, signalWaitMs(speedOn("fastLive")));
    };
    const channel = supabase
      .channel(`fantasy-live-${leagueId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "fantasy_live_signals", filter: `league_id=eq.${leagueId}` }, refresh)
      .subscribe((status) => notePushConnected(status === "SUBSCRIBED"));
    return () => {
      notePushConnected(false);
      if (timer !== undefined) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [leagueId, queryClient]);
}
