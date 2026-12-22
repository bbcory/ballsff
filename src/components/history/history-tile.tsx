/**
 * League home tile for History (History 2.0, Dec 21, 2026): the latest champion when History has already
 * been opened on this device (read from the query cache, never fetched here: the history build is too
 * big to load for a tile), otherwise a plain way in.
 */
import { useQueryClient } from "@tanstack/react-query";

import { HomeTile } from "@/components/league/home/home-tile";
import { loreQuery, type Lore } from "@/lib/league-lore.functions";

export function HistoryTile({ leagueId }: { leagueId: string | null }) {
  const qc = useQueryClient();
  if (!leagueId) return null;
  const lore = qc.getQueryData<Lore>(loreQuery(leagueId).queryKey);
  const last = lore?.seasons.find((s) => s.trophies.champion);
  const champ = last?.trophies.champion ? lore?.teams.find((t) => t.id === last.trophies.champion)?.name : null;
  return (
    <HomeTile
      to="/history"
      label="History"
      value={champ ? <span className="line-clamp-1 text-base">{champ}</span> : String(lore?.seasons.length ?? "Archive")}
      sub={champ ? `${last!.season} champion · brackets & records` : lore ? `season${lore.seasons.length === 1 ? "" : "s"} · brackets & records` : "Champions, brackets & records"}
    />
  );
}
