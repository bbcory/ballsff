/**
 * Tuesday NFL fantasy switchover. "rollover" runs once per week right after
 * the app's week clock flips (12:00 AM ET Tuesday, held until Monday night is
 * final); "touchup" re-runs values ~6 AM ET for stat corrections. Waivers are
 * deliberately untouched — they keep their own schedule.
 */
export const ROLLOVER_KEY = "nfl_week_rollover";

export interface RolloverMarker {
  season: number;
  week: number;
  rolledAt: string | null;
  touchupWeek: number | null;
  touchupAt: string | null;
  errors: string[];
  steps: { step: string; ms: number; ok: boolean }[];
}

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function readRolloverMarker(): Promise<RolloverMarker | null> {
  const { data } = await (await db()).from("site_settings").select("value").eq("key", ROLLOVER_KEY).maybeSingle();
  return (data?.value as unknown as RolloverMarker) ?? null;
}

async function writeMarker(m: RolloverMarker) {
  await (await db()).from("site_settings").upsert({ key: ROLLOVER_KEY, value: m as never, updated_at: new Date().toISOString() });
}

function etHour(now = new Date()) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(now)) % 24;
}

export async function runNflRollover(mode: "rollover" | "touchup") {
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  const marker = await readRolloverMarker();
  if (mode === "rollover" && marker && marker.season === season && marker.week >= week) return { skipped: "already switched", season, week };
  if (mode === "touchup") {
    if (etHour() < 6) return { skipped: "before 6 AM ET", season, week };
    if (marker?.touchupWeek === week && marker.season === season) return { skipped: "touch-up already ran", season, week };
    if (!marker || marker.week !== week) return { skipped: "week not switched yet", season, week };
  }
  const last = Math.max(1, week - 1);
  const steps: RolloverMarker["steps"] = [];
  const errors: string[] = [];
  const step = async (name: string, fn: () => Promise<unknown>) => {
    const t = Date.now();
    try { await fn(); steps.push({ step: name, ms: Date.now() - t, ok: true }); }
    catch (e) { steps.push({ step: name, ms: Date.now() - t, ok: false }); errors.push(`${name}: ${e instanceof Error ? e.message.slice(0, 160) : "failed"}`); }
  };

  await step("ESPN final scores", async () => {
    const lab = await import("./admin-trade-lab.server");
    await (await import("./espn-import.server")).syncEspnFinalScores(await lab.bigBallsLeagueId());
  });
  await step("Final stats & usage", async () => {
    const s = await import("./sleeper.server");
    await s.syncWeekStats(season, last);
    await (await import("./usage.server")).buildUsageWeek(season, last);
  });
  await step("Advanced stats", async () => {
    await (await import("./nfl-advanced.server")).importNflAdvanced(season);
    await (await import("./pbp-context.server")).importPbpContext(season).catch((err) => console.error("[rollover] pbp context", err));
    const players = await (await import("./lab-usage-extra.server")).buildUsageExtra(season);
    if (Object.keys(players).length >= 100) await (await db()).from("lab_usage_extra").upsert({ season, players: players as never, fetched_at: new Date().toISOString() });
  });
  await step("Projections", async () => {
    await (await import("./projection-learning.server")).learnFromWeeks(season, last).catch(() => null);
    await (await import("./sleeper.server")).syncWeekProjections(season, week).catch(() => null);
    const proj = await import("./projection.server");
    if (week > 2) await proj.checkFactors(season, last).catch(() => null);
    await proj.rebuildProjections(season, week);
  });
  await step("Values, ranks & grades", async () => {
    const pv = await import("./player-value.server");
    pv.clearPlayerValueCache();
    await pv.refreshMarketValues().catch(() => null);
    // Keep published trade alerts on the current values.
    {
      const tn = await import("./trade-news.server");
      const { data } = await (await import("@/integrations/supabase/client.server")).supabaseAdmin.from("trade_news").select("league_id");
      for (const id of new Set((data ?? []).map((r) => r.league_id as string))) await tn.regradeTradeNews(id).catch(() => null);
    }
    await (await import("./weekly-rankings.server")).buildWeeklyRankings(season, week);
    const lab = await import("./admin-trade-lab.server");
    const mg = await import("./matchup-grade.server");
    const scoring = await mg.scoringFor(await lab.bigBallsLeagueId()).catch(() => undefined);
    await mg.forceGradeRebuild(season, scoring, week);
  });
  await step("Rank boards", async () => {
    await (await import("./rank-assist.server")).snapshotRankAssist();
    await (await import("./auto-rank.server")).runEnabledAutoRanks();
  });
  // Breakout/buy/sell calls are computed from Lab intel; rebuild every public preset so they reflect MNF finals.
  if (mode === "rollover") await step("Prediction model refresh", async () => {
    const { SCORING_PRESETS } = await import("./lab");
    const { refreshPublicLab } = await import("./public-lab.server");
    for (const p of SCORING_PRESETS) await refreshPublicLab(p.key);
  });
  if (mode === "rollover") await step("Breakout calls", async () => { await (await import("./breakout.server")).recordBreakoutCalls(); });
  // Touch-up re-writes after stat corrections; weeks the commissioner posted by hand are left alone.
  await step("Team strength snapshots", async () => {
    const db = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: lgs } = await db.from("leagues").select("id, sport");
    const ts = await import("./team-strength.server");
    for (const l of (lgs ?? []).filter((x) => !x.sport || x.sport === "nfl")) {
      const s = await ts.computeLeagueStrength(l.id).catch(() => null);
      if (s) await ts.snapshotAndPrior(l.id, s).catch(() => null);
    }
  });
  // Knockout leagues: once last week is final, the lowest team falls and its roster hits waivers.
  await step("Knockout chops", async () => { await (await import("./knockout.server")).runAllKnockoutChops(); });
  await step("Power rankings", async () => { await (await import("./power-rankings-ai.server")).publishAllFootballRankings(); });
  await step("Trade retros", async () => {
    const db = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: lgs } = await db.from("leagues").select("id, sport");
    const th = await import("./trade-history.server");
    for (const l of (lgs ?? []).filter((x) => !x.sport || x.sport === "nfl")) await th.writeTradeRetros(l.id).catch(() => null);
  });
  await step("Superlatives", async () => {
    const db = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const { data: lgs } = await db.from("leagues").select("id, sport");
    const sp = await import("./superlatives.server");
    for (const l of (lgs ?? []).filter((x) => !x.sport || x.sport === "nfl")) await sp.recordSuperlatives(l.id).catch(() => null);
  });
  (await import("./player-value.server")).clearPlayerValueCache();

  const now = new Date().toISOString();
  const next: RolloverMarker = mode === "rollover"
    ? { season, week, rolledAt: now, touchupWeek: null, touchupAt: null, errors, steps }
    : { ...(marker as RolloverMarker), touchupWeek: week, touchupAt: now, errors: [...(marker?.errors ?? []), ...errors.map((e) => `6 AM · ${e}`)], steps };
  await writeMarker(next);
  return { season, week, mode, errors, steps };
}
