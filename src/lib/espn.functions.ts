import { createServerFn } from "@tanstack/react-start";
import { fetchEspnBoxscore, fetchEspnLeague } from "./espn.server";
import { requireSiteAdmin } from "./session.server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Signed-in only: each call reaches ESPN directly. */
export const getEspnLeague = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async () => {
  return fetchEspnLeague();
});

export const getEspnBoxscore = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { week: number; homeTeamId: number }) => ({ week: Math.max(1, Math.min(25, Math.floor(Number(data.week) || 1))), homeTeamId: Math.floor(Number(data.homeTeamId) || 0) }))
  .handler(async ({ data }) => fetchEspnBoxscore(data.week, data.homeTeamId));

/** Owner-only: mirror the ESPN league's rosters into the featured league. */
export const previewEspnRosterSync = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const { assertFeaturedLeague, previewEspnRosters } = await import("./espn-roster-sync.server");
    await assertFeaturedLeague(data.leagueId);
    return previewEspnRosters(data.leagueId);
  });

export const applyEspnRosterSync = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data }) => {
    const userId = await requireSiteAdmin();
    const { assertFeaturedLeague, applyEspnRosters } = await import("./espn-roster-sync.server");
    await assertFeaturedLeague(data.leagueId);
    return applyEspnRosters(data.leagueId, userId);
  });

/** Owner-only: copy ESPN's scoring rules into the featured league so both score the same. */
export const syncEspnScoringRules = createServerFn({ method: "POST" })
  .handler(async () => {
    await requireSiteAdmin();
    const { featuredLeagueId } = await import("./espn-roster-sync.server");
    const { syncEspnScoring } = await import("./espn-scoring.server");
    return syncEspnScoring(await featuredLeagueId());
  });

/** Owner-only: copy ESPN's scoring, then re-score every season week that doesn't match ESPN. */
export const rescoreSeasonWithEspn = createServerFn({ method: "POST" })
  .handler(async () => {
    await requireSiteAdmin();
    const { featuredLeagueId } = await import("./espn-roster-sync.server");
    const { rescoreSeasonAgainstEspn } = await import("./espn-rescore.server");
    return rescoreSeasonAgainstEspn(await featuredLeagueId());
  });

/** Owner-only: the automatic ESPN sweep (every 10 min) — status, on/off, run now. */
export const getEspnSweepStatus = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { espnSweepStatus } = await import("./espn-sweep.server");
  return espnSweepStatus();
});

export const setEspnSweepOn = createServerFn({ method: "POST" })
  .inputValidator((d: { enabled: boolean }) => ({ enabled: Boolean(d.enabled) }))
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const { setEspnSweep } = await import("./espn-sweep.server");
    return setEspnSweep(data.enabled);
  });

export const runEspnSweepNow = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const { runJob } = await import("./job-guard.server");
  const { sweepEspn } = await import("./espn-sweep.server");
  const out = await runJob("espn-sweep", 110_000, () => sweepEspn());
  return out.skipped ? { skipped: "already running" as const } : out.result;
});
