import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { invalidateRosterMove } from "@/lib/engine-queries";

/**
 * When a trade goes through while you're looking (the other team accepted, the commissioner
 * approved, or review ran out), refresh rosters, lineups and the player pool right then, so
 * My Team and every roster show the new players without a manual refresh.
 */
export function useRosterRefreshOnTrade(leagueId: string | null | undefined, trades: { id: string; status: string }[] | undefined) {
  const qc = useQueryClient();
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!trades || !leagueId) return;
    const done = trades.filter((t) => t.status === "executed").map((t) => t.id);
    if (seen.current === null) { seen.current = new Set(done); return; } // first load: nothing new
    const fresh = done.filter((id) => !seen.current!.has(id));
    for (const id of fresh) seen.current.add(id);
    if (fresh.length) void invalidateRosterMove(qc, leagueId);
  }, [trades, leagueId, qc]);
}
