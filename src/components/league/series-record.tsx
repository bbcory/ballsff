import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Swords } from "lucide-react";

import { rivalriesQuery } from "@/lib/war-room.functions";
import { buildSeries, fromSide } from "@/lib/rivalry-series";

/** Head-to-head series line for one matchup. Hidden until the pair has met. */
export function SeriesRecord({ leagueId, homeId, awayId }: { leagueId: string | null; homeId: string; awayId: string | null }) {
  const q = useQuery(rivalriesQuery(leagueId));
  if (!q.data || !awayId) return null;
  const pair = buildSeries(q.data.games.filter((g) => (g.homeId === homeId && g.awayId === awayId) || (g.homeId === awayId && g.awayId === homeId)))[0];
  if (!pair) return null;
  const name = (id: string) => q.data!.teams.find((t) => t.id === id)?.name ?? "Team";
  const h = fromSide(pair, homeId);
  const lead = h.wins === h.losses ? "Series tied" : `${name(h.wins > h.losses ? homeId : awayId)} leads`;
  return (
    <Link to="/rivalries" className="panel mt-4 flex items-center gap-3 p-3">
      <Swords className="h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold">{lead} {Math.max(h.wins, h.losses)}-{Math.min(h.wins, h.losses)}{h.ties ? `-${h.ties}` : ""}</p>
        <p className="truncate text-[11px] text-muted-foreground">
          {pair.streak.teamId ? `${name(pair.streak.teamId)} has won ${pair.streak.count} straight` : "Last meeting was a tie"} · {pair.games.length} {pair.games.length === 1 ? "meeting" : "meetings"}
        </p>
      </div>
      <span className="text-[11px] font-semibold text-primary">All rivalries</span>
    </Link>
  );
}
