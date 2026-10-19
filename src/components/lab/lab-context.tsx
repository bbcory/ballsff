import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getLabIntel, getLabLeague, getLabPool, listLabLeagues, type LabLeagueSummary } from "@/lib/lab.functions";
import { DEFAULT_LAB_SCORING, DEFAULT_SLOTS, SCORING_PRESETS, myTeam, rosteredIds, type LabLeague, type LabPlayer, type LabPool, type LabScoring } from "@/lib/lab";

const KEY_STORE = "bb-lab-league";
const PRESET_STORE = "bb-lab-preset";

interface LabCtx {
  leagues: LabLeagueSummary[];
  leaguesLoading: boolean;
  leagueKey: string | null;
  setLeagueKey: (k: string | null) => void;
  league: LabLeague | null;
  leagueLoading: boolean;
  pool: LabPool | null;
  poolLoading: boolean;
  poolError: string | null;
  byId: Map<string, LabPlayer>;
  /** My roster as pool players (empty with no team). */
  roster: LabPlayer[];
  slots: string[];
  scoring: LabScoring;
  preset: string;
  setPreset: (k: string) => void;
  rostered: Set<string>;
  free: LabPlayer[];
  refetch: () => void;
}

const Ctx = createContext<LabCtx | null>(null);

export function useLab() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLab must be used inside LabProvider");
  return v;
}

export function LabProvider({ children }: { children: ReactNode }) {
  const listFn = useServerFn(listLabLeagues);
  const leagueFn = useServerFn(getLabLeague);
  const poolFn = useServerFn(getLabPool);
  const [leagueKey, setKey] = useState<string | null>(null);
  const [preset, setPresetState] = useState("ppr");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setKey(localStorage.getItem(KEY_STORE));
    setPresetState(localStorage.getItem(PRESET_STORE) ?? "ppr");
    setHydrated(true);
  }, []);

  const leaguesQ = useQuery({ queryKey: ["lab", "leagues"], queryFn: () => listFn(), staleTime: 60_000, enabled: hydrated });
  const leagues = leaguesQ.data ?? [];

  // Fall back to the first league when the saved one is gone.
  useEffect(() => {
    if (!leaguesQ.data) return;
    if (leagueKey && leaguesQ.data.some((l) => l.key === leagueKey)) return;
    const first = leaguesQ.data[0]?.key ?? null;
    setKey(first);
  }, [leaguesQ.data, leagueKey]);

  const leagueQ = useQuery({
    queryKey: ["lab", "league", leagueKey],
    queryFn: () => leagueFn({ data: { key: leagueKey! } }),
    enabled: hydrated && Boolean(leagueKey),
    staleTime: 5 * 60_000,
  });
  const league = leagueKey ? leagueQ.data ?? null : null;

  const presetScoring = SCORING_PRESETS.find((p) => p.key === preset)?.scoring ?? SCORING_PRESETS[0]!.scoring;
  const scoring: LabScoring = league?.scoring ?? { ...DEFAULT_LAB_SCORING, ...presetScoring };
  const poolQ = useQuery({
    queryKey: ["lab", "pool", scoring],
    queryFn: () => poolFn({ data: { scoring } }),
    enabled: hydrated && (!leagueKey || !leagueQ.isLoading),
    staleTime: 10 * 60_000,
  });
  const pool = poolQ.data ?? null;

  const value = useMemo<LabCtx>(() => {
    const byId = new Map((pool?.players ?? []).map((p) => [p.id, p]));
    const team = myTeam(league);
    const roster = (team?.playerIds ?? []).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
    const rostered = rosteredIds(league);
    const free = league && league.provider !== "manual" ? (pool?.players ?? []).filter((p) => !rostered.has(p.id)) : (pool?.players ?? []).filter((p) => !rostered.has(p.id));
    return {
      leagues,
      leaguesLoading: !hydrated || leaguesQ.isLoading,
      leagueKey,
      setLeagueKey: (k) => {
        setKey(k);
        if (k) localStorage.setItem(KEY_STORE, k);
        else localStorage.removeItem(KEY_STORE);
      },
      league,
      leagueLoading: Boolean(leagueKey) && leagueQ.isLoading,
      pool,
      poolLoading: !hydrated || poolQ.isLoading,
      poolError: poolQ.error instanceof Error ? poolQ.error.message : null,
      byId,
      roster,
      slots: league?.slots ?? DEFAULT_SLOTS,
      scoring,
      preset,
      setPreset: (k) => {
        setPresetState(k);
        localStorage.setItem(PRESET_STORE, k);
      },
      rostered,
      free,
      refetch: () => {
        void leaguesQ.refetch();
        void leagueQ.refetch();
      },
    };
  }, [leagues, hydrated, leaguesQ, leagueKey, league, leagueQ, pool, poolQ, scoring, preset]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Usage/schedule facts for the extra boards, cached like the pool. */
export function useLabIntel() {
  const { scoring } = useLab();
  const fn = useServerFn(getLabIntel);
  return useQuery({ queryKey: ["lab", "intel", scoring], queryFn: () => fn({ data: { scoring } }), staleTime: 10 * 60_000 });
}
