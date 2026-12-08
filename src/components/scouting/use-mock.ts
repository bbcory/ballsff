/**
 * The league rookie mock, run 200 times on the phone (lib/rookie-mock-sim). One hook so My
 * Picks, the player page and the Mock Draft screen all read the same runs. The seed comes from
 * the league and the class's current order, so the numbers hold still until the board moves.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { useActiveLeague } from "@/lib/active-league";
import { hubLeagueQuery, rookieFitQuery } from "@/lib/dynasty-queries";
import { seedOf, simulate, type SimPlayer, type SimSummary } from "@/lib/rookie-mock-sim";
import type { RookieFitRow } from "@/lib/rookie-fit.server";
import type { HubOrderPick } from "@/lib/scouting-hub.server";

export interface LeagueSims {
  leagueId: string;
  year: number | null;
  order: HubOrderPick[];
  players: SimPlayer[];
  lean: Record<string, Record<string, number>>;
  rows: RookieFitRow[];
  byId: Map<string, RookieFitRow>;
  sum: SimSummary;
  seed: number;
}

export function useLeagueSims(): { sims: LeagueSims | null; loading: boolean } {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  // Only a football dynasty league has a rookie draft to mock; never ask for any other league.
  const on = Boolean(activeLeagueId) && Boolean(activeLeague?.isDynasty) && (activeLeague?.sport ?? "nfl") === "nfl";
  const league = useQuery({ ...hubLeagueQuery(activeLeagueId), enabled: on });
  const fit = useQuery({ ...rookieFitQuery(activeLeagueId), enabled: on });
  const sims = useMemo((): LeagueSims | null => {
    const order = league.data?.order ?? [];
    const rows = fit.data?.rows ?? [];
    if (!activeLeagueId || !order.length || !rows.length) return null;
    const players = rows.map((r) => ({ id: r.id, pos: r.pos, score: r.league })).sort((a, b) => b.score - a.score);
    const seed = seedOf(`${activeLeagueId}:${players.slice(0, 12).map((p) => p.id).join(",")}:${order.length}`);
    const lean = league.data!.lean;
    return { leagueId: activeLeagueId, year: fit.data?.year ?? null, order, players, lean, rows, byId: new Map(rows.map((r) => [r.id, r] as const)), sum: simulate(order, players, lean, seed, 200), seed };
  }, [activeLeagueId, league.data, fit.data]);
  return { sims, loading: on && (league.isLoading || fit.isLoading) };
}
