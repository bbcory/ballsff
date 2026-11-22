import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getLabIntel, getLabLeague, getLabPool, listLabLeagues, type LabLeagueSummary } from "@/lib/lab.functions";
import { DEFAULT_LAB_SCORING, DEFAULT_SLOTS, SCORING_PRESETS, myTeam, rosteredIds, type LabLeague, type LabPlayer, type LabPool, type LabScoring } from "@/lib/lab";

const KEY_STORE = "bb-lab-league";
const PRESET_STORE = "bb-lab-preset";
const TEAM_STORE = "bb-lab-myteam";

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
  /** True while the usage/schedule boards failed and nothing is cached. */
  intelError: string | null;
  /** The picked league couldn't be loaded (advice falls back to general). */
  leagueError: string | null;
  byId: Map<string, LabPlayer>;
  /** My roster as pool players — empty unless "Use my team" is on. */
  roster: LabPlayer[];
  /** My roster regardless of the toggle. */
  teamRoster: LabPlayer[];
  useMyTeam: boolean;
  setUseMyTeam: (v: boolean) => void;
  slots: string[];
  scoring: LabScoring;
  preset: string;
  setPreset: (k: string) => void;
  rostered: Set<string>;
  free: LabPlayer[];
  refetch: () => void;
}

const Ctx = createContext<LabCtx | null>(null);

/** Lab context, or null outside the Lab (shared widgets used in league screens). */
export function useLabMaybe() {
  return useContext(Ctx);
}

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
  const [useMyTeam, setUseMyTeamState] = useState(false);

  useEffect(() => {
    setKey(localStorage.getItem(KEY_STORE));
    setPresetState(localStorage.getItem(PRESET_STORE) ?? "ppr");
    setUseMyTeamState(localStorage.getItem(TEAM_STORE) === "1");
    setHydrated(true);
  }, []);

  const leaguesQ = useQuery({ queryKey: ["lab", "leagues"], queryFn: () => listFn(), staleTime: 60_000, enabled: hydrated });
  const leagues = useMemo(() => leaguesQ.data ?? [], [leaguesQ.data]);

  // Advice-first: no league unless the user picked one. Clear a saved one that's gone.
  useEffect(() => {
    if (!leaguesQ.data || !leagueKey) return;
    if (!leaguesQ.data.some((l) => l.key === leagueKey)) setKey(null);
  }, [leaguesQ.data, leagueKey]);

  const leagueQ = useQuery({
    queryKey: ["lab", "league", leagueKey],
    queryFn: () => leagueFn({ data: { key: leagueKey! } }),
    enabled: hydrated && Boolean(leagueKey),
    staleTime: 5 * 60_000,
  });
  const league = leagueKey ? leagueQ.data ?? null : null;

  const presetScoring = SCORING_PRESETS.find((p) => p.key === preset)?.scoring ?? SCORING_PRESETS[0]!.scoring;
  const leagueScoring = league?.scoring;
  const scoring: LabScoring = useMemo(() => leagueScoring ?? { ...DEFAULT_LAB_SCORING, ...presetScoring }, [leagueScoring, presetScoring]);
  const playoffWeeks = league?.playoffWeeks ?? null;
  const poolQ = useQuery({
    queryKey: ["lab", "pool", "projection-parity-v2", leagueKey, scoring, playoffWeeks],
    queryFn: () => poolFn({ data: { scoring, leagueKey, playoffWeeks } }),
    enabled: hydrated && (!leagueKey || !leagueQ.isLoading),
    staleTime: 30_000,
    // Every minute while games are on (projections and injuries move), every 5 otherwise.
    // An older saved copy was shown (a new one is building): ask again in 8 s until it's in.
    refetchInterval: (q) => (q.state.data?.refreshing ? 8_000 : gamesLive(q.state.data?.players) ? 60_000 : 5 * 60_000),
  });
  const pool = poolQ.data ?? null;

  // Once the pool is in, warm the usage/schedule boards in the background so
  // opening any Lab tool afterwards is instant.
  const qc = useQueryClient();
  const intelFn = useServerFn(getLabIntel);
  const poolReady = Boolean(poolQ.data) && !poolQ.isPlaceholderData;
  const scoringKey = JSON.stringify(scoring);
  useEffect(() => {
    if (!poolReady) return;
    const t = setTimeout(() => {
      const s = JSON.parse(scoringKey) as LabScoring;
      void qc.prefetchQuery({ queryKey: ["lab", "intel", s], queryFn: () => intelFn({ data: { scoring: s } }), staleTime: 10 * 60_000 });
    }, 1200);
    return () => clearTimeout(t);
  }, [poolReady, scoringKey, qc, intelFn]);

  const intelQ = useQuery({ queryKey: ["lab", "intel", scoring], queryFn: () => intelFn({ data: { scoring } }), staleTime: 10 * 60_000, enabled: false });
  const byId = useMemo(() => new Map((pool?.players ?? []).map((p) => [p.id, p])), [pool]);
  const leaguesRefetch = leaguesQ.refetch, leagueRefetch = leagueQ.refetch, poolRefetch = poolQ.refetch;
  const leaguesLoading = leaguesQ.isLoading, leagueIsLoading = leagueQ.isLoading, poolIsLoading = poolQ.isLoading;
  const poolErr = poolQ.error instanceof Error ? poolQ.error.message : poolQ.error ? "Couldn't load the Lab." : null;
  const intelErr = intelQ.error instanceof Error && !intelQ.data ? intelQ.error.message : null;
  const leagueErr = leagueKey && leagueQ.error && !leagueQ.data ? (leagueQ.error instanceof Error ? leagueQ.error.message : "Couldn't load that league.") : null;

  const value = useMemo<LabCtx>(() => {
    const team = myTeam(league);
    const teamRoster = (team?.playerIds ?? []).map((id) => byId.get(id)).filter(Boolean) as LabPlayer[];
    const personal = Boolean(league) && useMyTeam;
    const roster = personal ? teamRoster : [];
    const rostered = rosteredIds(league);
    const free = personal ? (pool?.players ?? []).filter((p) => !rostered.has(p.id)) : (pool?.players ?? []);
    return {
      leagues,
      leaguesLoading: !hydrated || leaguesLoading,
      leagueKey,
      setLeagueKey: (k) => {
        setKey(k);
        if (k) localStorage.setItem(KEY_STORE, k);
        else localStorage.removeItem(KEY_STORE);
      },
      league,
      leagueLoading: Boolean(leagueKey) && leagueIsLoading,
      pool,
      poolLoading: !hydrated || poolIsLoading,
      poolError: poolErr,
      intelError: intelErr,
      leagueError: leagueErr,
      byId,
      roster,
      teamRoster,
      useMyTeam: personal,
      setUseMyTeam: (v) => {
        setUseMyTeamState(v);
        localStorage.setItem(TEAM_STORE, v ? "1" : "0");
      },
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
        void leaguesRefetch();
        if (leagueKey) void leagueRefetch();
        void poolRefetch();
      },
    };
  }, [leagues, hydrated, leaguesLoading, leagueKey, league, leagueIsLoading, pool, poolIsLoading, poolErr, intelErr, leagueErr, byId, scoring, preset, useMyTeam, leaguesRefetch, leagueRefetch, poolRefetch]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Any game kicked off in the last 4 hours (or about to): the Lab refreshes faster then. */
function gamesLive(players: LabPlayer[] | undefined, now = Date.now()) {
  if (!players?.length) return false;
  const seen = new Set<string>();
  for (const p of players) {
    if (!p.kickoff || seen.has(p.kickoff)) continue;
    seen.add(p.kickoff);
    const t = Date.parse(p.kickoff);
    if (Number.isFinite(t) && now >= t - 15 * 60_000 && now <= t + 4 * 3600_000) return true;
  }
  return false;
}

/** Usage/schedule facts for the extra boards, cached like the pool. */
export function useLabIntel() {
  const { scoring } = useLab();
  const fn = useServerFn(getLabIntel);
  return useQuery({ queryKey: ["lab", "intel", scoring], queryFn: () => fn({ data: { scoring } }), staleTime: 10 * 60_000 });
}
