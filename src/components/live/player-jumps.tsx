import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FlaskConical, HeartPulse, Trophy } from "lucide-react";

import type { SportKey } from "@/lib/sports-config";
import { findFantasyPlayer } from "@/lib/status-board.functions";
import { LEVEL_LABEL, statusLevel } from "@/lib/status-board";
import { useActiveLeague } from "@/lib/active-league";
import { PlayerSheetProvider, useOpenPlayer } from "@/lib/player-sheet";

/** Tappable tags on the Scores player page: injury → Status, fantasy → player card. */
export function PlayerJumps({ sport, espnId, status }: { sport: SportKey; espnId: string; status: string }) {
  // Open the card in a league of this sport (the active one if it matches).
  const { activeLeague, leagues } = useActiveLeague();
  const leagueId = activeLeague?.sport === sport ? activeLeague.id : leagues.find((l) => (l.sport ?? "nfl") === sport)?.id ?? null;
  return (
    <PlayerSheetProvider leagueId={leagueId}>
      <Tags sport={sport} espnId={espnId} status={status} />
    </PlayerSheetProvider>
  );
}

function Tags({ sport, espnId, status }: { sport: SportKey; espnId: string; status: string }) {
  const level = statusLevel(status);
  const { activeLeague, leagues } = useActiveLeague();
  const league = activeLeague?.sport === sport ? activeLeague : leagues.find((l) => (l.sport ?? "nfl") === sport) ?? null;
  const openPlayer = useOpenPlayer();
  const labSport = sport === "nba" || sport === "mlb" || sport === "nhl" ? sport : null;
  const fantasy = useQuery({
    queryKey: ["fantasy-link", sport, espnId],
    queryFn: () => findFantasyPlayer({ data: { sport, espnId } }),
    enabled: ["nfl", "nba", "mlb", "nhl"].includes(sport) && league?.sport === sport,
    staleTime: 3_600_000,
  });
  const fantasyId = fantasy.data?.playerId ?? null;
  if (!level && !status && !fantasyId && !labSport) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {(level || status) && (
        <Link
          to="/status"
          search={{ sport, group: "status", player: espnId }}
          className={`flex items-center gap-1 rounded border px-1.5 text-[10px] font-bold uppercase leading-5 ${
            level === "out" || !level ? "border-destructive/40 bg-destructive/15 text-destructive" : "border-warning/40 bg-warning/15 text-warning"
          }`}
        >
          <HeartPulse className="h-3 w-3" />
          {level ? LEVEL_LABEL[level] : status} ›
        </Link>
      )}
      {fantasyId && (
        <button
          type="button"
          // The player card works in every fantasy sport now (player-detail-daily.server.ts).
          onClick={() => openPlayer(fantasyId)}
          className="flex items-center gap-1 rounded border border-primary/40 bg-primary/10 px-1.5 text-[10px] font-bold uppercase leading-5 text-primary"
        >
          <Trophy className="h-3 w-3" />
          Fantasy ›
        </button>
      )}
      {labSport && (
        <Link
          to="/lab/sport/$sport"
          params={{ sport: labSport }}
          search={{ tab: "rankings", player: espnId }}
          className="flex items-center gap-1 rounded border border-lab/40 bg-lab/10 px-1.5 text-[10px] font-bold uppercase leading-5 text-lab"
        >
          <FlaskConical className="h-3 w-3" />
          Lab ›
        </Link>
      )}
    </div>
  );
}
