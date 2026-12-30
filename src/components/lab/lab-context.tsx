import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTapTiming } from "@/lib/perf-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getLabIntel, getLabIntelExtra, getLabLeague, getLabPool, listLabLeagues, type LabLeagueSummary } from "@/lib/lab.functions";
import { isPackedCore, unpackExtra, unpackIntel } from "@/lib/lab-intel-pack";
import type { LabIntel } from "@/lib/lab-boards";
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

  // The usage/schedule facts are asked for beside the pool, in their two halves, the moment the scoring is known
  // (Dec 30, 2026). They used to wait for the pool to arrive and then 1.2 s more, so every first Lab screen that
  // needs them sat through two downloads one after the other.
  const qc = useQueryClient();
  const facts = useIntelQueries(scoring);
  const scoringKey = JSON.stringify(scoring);
  const scoringKnown = hydrated && (!leagueKey || !leagueQ.isLoading);
  useEffect(() => {
    if (!scoringKnown) return;
    const s = JSON.parse(scoringKey) as LabScoring;
    void qc.prefetchQuery(facts.core(s));
    void qc.prefetchQuery(facts.extra(s));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoringKnown, scoringKey, qc]);

  const intelQ = useQuery({ ...facts.core(scoring), enabled: false });
  // Site Admin → Health → Speed: how long opening the Lab takes on real phones, from the tap to a fresh
  // player list ("lab-pool") and to fresh usage facts ("lab-facts").
  useTapTiming("lab-pool", poolQ.dataUpdatedAt, null);
  useTapTiming("lab-facts", intelQ.dataUpdatedAt, null);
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

/**
 * The Lab's facts come as two packed answers (lib/lab-intel-pack.ts): everything but the week-by-week extra stats,
 * and those. Each is unpacked as it arrives, so what is kept (and saved on the phone) is the plain shape the boards read.
 */
function useIntelQueries(_scoring: LabScoring) {
  const coreFn = useServerFn(getLabIntel);
  const extraFn = useServerFn(getLabIntelExtra);
  return useMemo(() => ({
    core: (scoring: LabScoring) => ({
      queryKey: ["lab", "intel", scoring] as const,
      queryFn: async (): Promise<LabIntel> => {
        const got = await coreFn({ data: { scoring } });
        // (A server still on the build before this one sends the whole thing, unpacked.)
        return isPackedCore(got) ? unpackIntel(got) : (got as unknown as LabIntel);
      },
      staleTime: 10 * 60_000,
    }),
    extra: (scoring: LabScoring) => ({
      queryKey: ["lab", "intel-extra", scoring] as const,
      queryFn: async (): Promise<NonNullable<LabIntel["extra"]> | null> => {
        const got = await extraFn({ data: { scoring } });
        return got ? unpackExtra(got) : null;
      },
      staleTime: 10 * 60_000,
    }),
  }), [coreFn, extraFn]);
}

/**
 * Usage/schedule facts for the extra boards, cached like the pool. `data` is the two halves put together, and it is
 * only there once both are in (or the second has failed, when the boards go on without the extra stats): a board
 * never draws with half the facts and then moves when the rest lands. The object is the same one between renders
 * until either half changes, which the boards' own caches rely on.
 */
export function useLabIntel() {
  const { scoring } = useLab();
  const facts = useIntelQueries(scoring);
  const core = useQuery(facts.core(scoring));
  const extra = useQuery(facts.extra(scoring));
  const settled = extra.isSuccess || extra.isError;
  const data = useMemo(() => {
    if (!core.data) return undefined;
    // (A copy saved on the phone by an older build already has its extra stats inside.)
    if (core.data.extra || !extra.data) return core.data.extra || settled ? core.data : undefined;
    return { ...core.data, extra: extra.data };
  }, [core.data, extra.data, settled]);
  return { ...core, data, isLoading: core.isLoading || (!data && extra.isLoading), isPending: !data };
}
