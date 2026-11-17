import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { myLeaguesQuery } from "./engine-queries";
import { setScopeLeague, setScopeSport } from "./league-scope";
import { setActiveLeague } from "./engine.functions";
import { BrandSplash } from "@/components/brand-splash";
import { useAuth } from "./auth";
import { isDailySport, type FantasySport, type ScoringFormat } from "./fantasy-sports";

const STORAGE_KEY = "bb-active-league";

export interface LeagueSummary {
  id: string;
  name: string;
  isTest: boolean;
  status: string;
  season: number;
  role: string;
  inviteCode?: string;
  sport?: FantasySport;
  scoringFormat?: ScoringFormat;
  isDynasty?: boolean;
  isKnockout?: boolean;
  /** A Playoff League (playoff-league.ts). */
  isPlayoff?: boolean;
  myTeamId?: string | null;
  myTeamName?: string | null;
}

interface Ctx {
  leagues: LeagueSummary[];
  activeLeagueId: string | null;
  activeLeague: LeagueSummary | null;
  isCommish: boolean;
  loading: boolean;
  switchLeague: (id: string) => void;
}

const ActiveLeagueContext = createContext<Ctx>({
  leagues: [],
  activeLeagueId: null,
  activeLeague: null,
  isCommish: false,
  loading: true,
  switchLeague: () => {},
});

/**
 * Pick the league the league screens open on, from outside the provider
 * (the start screen). Same keys switchLeague writes.
 */
export function presetActiveLeague(id: string, sport: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
    window.localStorage.setItem(`${STORAGE_KEY}-${sport}`, id);
    window.localStorage.setItem("bb-active-sport", sport);
  } catch { /* storage unavailable */ }
}

export function useActiveLeague() {
  return useContext(ActiveLeagueContext);
}

/** Holds which league the user is looking at. Nothing is ever hardcoded. */
export function ActiveLeagueProvider({ children }: { children: ReactNode }) {
  // Mounted once at the root so every screen (Scores included) sees the same league.
  // Signed-out visitors have no leagues: don't ask.
  const { user, ready } = useAuth();
  const leaguesQuery = useQuery({ ...myLeaguesQuery, enabled: Boolean(user) });
  const queryClient = useQueryClient();
  const leagues = useMemo(() => leaguesQuery.data?.leagues ?? [], [leaguesQuery.data]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  useEffect(() => {
    if (!switching) return;
    const t = setTimeout(() => setSwitching(false), 900);
    return () => clearTimeout(t);
  }, [switching]);

  useEffect(() => {
    if (leagues.length === 0) return;
    const preferredSport = typeof window === "undefined" ? null : window.localStorage.getItem("bb-active-sport");
    const sportStored = preferredSport === "nfl" || isDailySport(preferredSport)
      ? window.localStorage.getItem(`${STORAGE_KEY}-${preferredSport}`)
      : null;
    const stored = sportStored ?? (typeof window === "undefined" ? null : window.localStorage.getItem(STORAGE_KEY));
    const fallback = leagues.find((l) => !l.isTest) ?? leagues[0];
    if (!fallback) return;
    const valid = stored && leagues.some((l) => l.id === stored) ? stored : fallback.id;
    setActiveId((current) => {
      const next = current ?? valid;
      // Keep the league sent to the server in step with what's on screen.
      try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* storage unavailable */ }
      return next;
    });
  }, [leagues]);

  const value = useMemo<Ctx>(() => {
    const active = leagues.find((l) => l.id === activeId) ?? null;
    setScopeLeague(activeId, leagues.map((l) => l.id));
    setScopeSport(active?.sport ?? null);
    return {
      leagues,
      activeLeagueId: activeId,
      activeLeague: active,
      isCommish: active?.role === "commissioner" || active?.role === "co_commissioner",
      loading: !ready || leaguesQuery.isLoading,
      switchLeague: (id: string) => {
        if (id !== activeId) {
          setSwitching(true);
          setScopeLeague(id);
          // Screens whose server lookup follows "the league you're in" without
          // naming it in the cache must be refetched for the new league.
          for (const key of [["awards"], ["awards-sync"], ["player-rankings"]]) {
            queryClient.removeQueries({ queryKey: key });
          }
        }
        setActiveId(id);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, id);
          const sport = leagues.find((l) => l.id === id)?.sport ?? "nfl";
          window.localStorage.setItem(`${STORAGE_KEY}-${sport}`, id);
          window.localStorage.setItem("bb-active-sport", sport);
        }
        const sport = leagues.find((l) => l.id === id)?.sport ?? "nfl";
        void setActiveLeague({ data: { leagueId: id, sport } });
      },
    };
  }, [leagues, activeId, leaguesQuery.isLoading, ready]);

  return (
    <ActiveLeagueContext.Provider value={value}>
      {children}
      {switching && (
        <div className="fixed inset-0 z-[100] animate-in fade-in duration-150">
          <BrandSplash />
        </div>
      )}
    </ActiveLeagueContext.Provider>
  );
}
