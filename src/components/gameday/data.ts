/** Gameday's reads, and the team and level you play with. */
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import type { HomeView } from "@/lib/gameday/core.server";
import { gamedayBoard, gamedayHome } from "@/lib/gameday/gameday.functions";
import type { RankedSport } from "@/lib/gameday/ranked";

export const homeQuery = queryOptions({ queryKey: ["gameday", "home"], queryFn: () => gamedayHome(), staleTime: 15_000 });
export const boardQuery = (sport: RankedSport) => queryOptions({ queryKey: ["gameday", "board", sport], queryFn: () => gamedayBoard({ data: { sport } }), staleTime: 30_000 });

/** Null while loading or signed out. `setup` = the database tables aren't there yet. */
export function useHome(): { home: HomeView | null; setup: boolean; signedIn: boolean; loading: boolean; failed: boolean } {
  const { user, ready } = useAuth();
  const q = useQuery({ ...homeQuery, enabled: !!user });
  const d = q.data;
  return { home: d?.ready ? (d as HomeView) : null, setup: d?.ready === false, signedIn: !!user, loading: !ready || (!!user && q.isLoading), failed: q.isError };
}
