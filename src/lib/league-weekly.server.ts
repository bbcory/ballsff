/**
 * Per-league weekly work (team strength, knockout cuts, power rankings, trade
 * retros, superlatives). The Tuesday rollover only queues one row per league;
 * a scheduled job then works through the queue a few leagues at a time, so a
 * growing number of leagues never pushes later ones past a single request's
 * limits. Every league's outcome is recorded, and failed leagues are retried.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_ATTEMPTS = 3;

/** league_weekly_jobs is newer than the generated types, so it goes through an untyped client. */
async function jobs() {
  return ((await db()) as unknown as SupabaseClient).from("league_weekly_jobs");
}

async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

/**
 * Queues this NFL week's per-league work for every NFL league. Safe to call twice.
 * Daily-sport leagues turn over on their own matchup weeks (queueDailySportWeeks).
 */
export async function queueLeagueWeekly(season: number, week: number, mode: "rollover" | "touchup") {
  const conn = await db();
  const { data: leagues } = await conn.from("leagues").select("id, sport, league_format");
  // Playoff Leagues run their own bracket (playoff-league.server advancePlayoffLeagues), never the regular weekly work.
  const rows = (leagues ?? [])
    .filter((l) => (!l.sport || l.sport === "nfl") && l.league_format !== "playoff")
    .map((l) => ({ league_id: l.id as string, season, week, mode }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await (await jobs())
      .upsert(rows.slice(i, i + 500), { onConflict: "league_id,season,week,mode", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return rows.length;
}

/**
 * Daily-sport leagues (NBA, NHL, MLB, college): queue each league's weekly work at
 * 12:00 AM ET the day after its matchup week ends. Cheap enough to run every few
 * minutes: the queue's key (league, season, week, mode) makes repeats no-ops.
 */
export async function queueDailySportWeeks(now = new Date()) {
  const { isDailySport } = await import("./fantasy-sports");
  const { easternDayKey } = await import("./sports-config");
  const { dailyRolloverWeek } = await import("./weekly-rollover");
  const conn = await db();
  const { data: leagues } = await conn.from("leagues").select("id, sport");
  const ids = (leagues ?? []).filter((l) => isDailySport(l.sport)).map((l) => l.id as string);
  if (!ids.length) return { queued: 0 };
  const today = easternDayKey(now);
  const rows: { league_id: string; season: number; week: number; mode: string }[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data: states } = await conn.from("hoops_leagues").select("league_id, season, season_start, weeks").in("league_id", ids.slice(i, i + 300));
    for (const s of states ?? []) {
      const week = dailyRolloverWeek(s.season_start, today, s.weeks);
      if (week) rows.push({ league_id: s.league_id, season: s.season, week, mode: "rollover" });
    }
  }
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await (await jobs())
      .upsert(rows.slice(i, i + 500), { onConflict: "league_id,season,week,mode", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  return { queued: rows.length };
}

const FINALIZE_KEY = "nfl_week_finalized";

/**
 * From Friday 6 AM ET, queue last week's finalize step for every NFL league
 * (once per week). Stat corrections after that point no longer change results.
 */
export async function maybeQueueFinalize(now = new Date()) {
  const { isFinalizeWindow } = await import("./stat-corrections");
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(now);
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find((p) => p.type === "weekday")?.value ?? "");
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  if (!isFinalizeWindow(weekday, hour)) return { queued: 0 };

  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  const target = week - 1;
  if (target < 1) return { queued: 0 };

  const conn = await db();
  const { data: marker } = await conn.from("site_settings").select("value").eq("key", FINALIZE_KEY).maybeSingle();
  const m = (marker?.value ?? {}) as { season?: number; week?: number };
  if (m.season === season && (m.week ?? 0) >= target) return { queued: 0 };

  const { data: leagues } = await conn.from("leagues").select("id, sport, league_format");
  // Playoff Leagues run their own bracket (playoff-league.server advancePlayoffLeagues), never the regular weekly work.
  const rows = (leagues ?? [])
    .filter((l) => (!l.sport || l.sport === "nfl") && l.league_format !== "playoff")
    .map((l) => ({ league_id: l.id as string, season, week: target, mode: "finalize" }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await (await jobs())
      .upsert(rows.slice(i, i + 500), { onConflict: "league_id,season,week,mode", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  await conn
    .from("site_settings")
    .upsert({ key: FINALIZE_KEY, value: { season, week: target } as never, updated_at: new Date().toISOString() });
  return { queued: rows.length };
}

/** Runs one league's weekly steps in the same order the old all-leagues loop used. */
async function runLeagueWeekly(leagueId: string, week: number, mode: string) {
  if (mode === "finalize") {
    try {
      await (await import("./lineup.server")).finalizeWeekScores(leagueId, week);
      return [];
    } catch (e) {
      return [`finalize: ${e instanceof Error ? e.message.slice(0, 160) : "failed"}`];
    }
  }
  const conn = await db();
  const { data: league } = await conn
    .from("leagues")
    .select("id, sport, league_format, is_test_league")
    .eq("id", leagueId)
    .maybeSingle();
  if (!league) return [];
  const isNfl = !league.sport || league.sport === "nfl";
  const errors: string[] = [];
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message.slice(0, 160) : "failed"}`);
    }
  };

  if (isNfl) {
    await step("team strength", async () => {
      const ts = await import("./team-strength.server");
      const s = await ts.computeLeagueStrength(leagueId);
      await ts.snapshotAndPrior(leagueId, s);
    });
  }
  if (isNfl && league.league_format === "knockout") {
    await step("knockout chop", async () => {
      const ko = await import("./knockout.server");
      for (let w = 1; w < week; w++) await ko.runKnockoutChop(leagueId, w);
    });
  }
  if (!league.is_test_league && league.league_format !== "knockout") {
    await step("power rankings", async () => {
      try {
        await (await import("./power-rankings-ai.server")).publishPowerRankings(leagueId);
      } catch (e) {
        const m = e instanceof Error ? e.message : "failed";
        if (!/No games played|no teams|not started/i.test(m)) throw e;
      }
    });
  }
  if (isNfl) {
    await step("trade retros", async () => {
      await (await import("./trade-history.server")).writeTradeRetros(leagueId);
    });
    await step("superlatives", async () => {
      await (await import("./superlatives.server")).recordSuperlatives(leagueId);
    });
  } else {
    await step("superlatives", async () => {
      await (await import("./superlatives.server")).recordSuperlatives(leagueId);
    });
  }
  if (isNfl && league.league_format !== "knockout") {
    // Seed the bracket once the regular season ends and advance it every week, so
    // nobody has to open Playoffs for it to move.
    await step("playoffs", async () => {
      await (await import("./playoffs.server")).maintainPlayoffs(leagueId);
    });
  }
  if (isNfl && mode === "rollover") {
    await step("rivalry week", async () => {
      const [{ loadRivalryData }, rs, n] = await Promise.all([import("./rivalry-data.server"), import("./rivalry-series"), import("./notify.server")]);
      const d = await loadRivalryData(leagueId);
      if (!d.upcoming) return;
      const pick = rs.rivalryOfWeek(rs.buildSeries(d.games), d.upcoming.pairs, d.upcoming.season);
      if (!pick || pick.heat.score < 45) return;
      await n.notifyRivalryWeek({ leagueId, week: d.upcoming.week, homeId: pick.pair.homeId, awayId: pick.pair.awayId, score: pick.heat.score, reason: pick.heat.reasons[0] ?? null }).catch(() => null);
    });
  }
  if (isNfl && mode === "rollover") {
    await step("dynasty report", async () => {
      await (await import("./dynasty-outlook.server")).sendDynastyReports(leagueId, week);
    });
  }
  if (!isNfl && mode === "rollover" && league.league_format === "dynasty") {
    await step("dynasty report", async () => {
      await (await import("./hoops-dynasty.server")).sendDailyDynastyReports(leagueId, week);
    });
  }
  await step("season finale", async () => {
    await (await import("./season-finale.server")).finalizeSeasonIfDone(leagueId);
  });
  return errors;
}

/** Works through queued leagues until the time budget runs out. */
export async function processLeagueWeeklyQueue(budgetMs = 45_000) {
  const started = Date.now();
  let done = 0;
  let failed = 0;

  while (Date.now() - started < budgetMs) {
    const { data: batch } = await (await jobs())
      .select("league_id, season, week, mode, attempts, status")
      .in("status", ["queued", "failed"])
      .lt("attempts", MAX_ATTEMPTS)
      .order("season")
      .order("week")
      .limit(5);
    if (!batch?.length) break;

    for (const job of batch) {
      if (Date.now() - started >= budgetMs) break;
      const key = { league_id: job.league_id, season: job.season, week: job.week, mode: job.mode };
      const { data: claimed } = await (await jobs())
        .update({ status: "running", attempts: job.attempts + 1, started_at: new Date().toISOString() })
        .match(key)
        .eq("status", job.status)
        .select("league_id");
      if (!claimed?.length) continue;

      const errors = await runLeagueWeekly(job.league_id, job.week, job.mode).catch((e) => [
        e instanceof Error ? e.message.slice(0, 160) : "failed",
      ]);
      await (await jobs())
        .update({
          status: errors.length ? "failed" : "done",
          errors,
          finished_at: new Date().toISOString(),
        })
        .match(key);
      if (errors.length) {
        failed++;
        console.error("[league-weekly]", job.league_id, errors);
      } else done++;
    }
  }

  // A run that crashed mid-league leaves "running" behind; let it retry after 15 minutes.
  await (await jobs())
    .update({ status: "failed", errors: ["timed out"] })
    .eq("status", "running")
    .lt("started_at", new Date(Date.now() - 15 * 60_000).toISOString());

  return { done, failed };
}
