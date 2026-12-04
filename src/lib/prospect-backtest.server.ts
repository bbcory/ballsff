/**
 * Loads past college charting for the on-field back-test (prospect-backtest.ts) and runs it.
 * Site admin only; nothing here is shown to members.
 *
 * Seasons 2018–2022 (the last college seasons of the 2019–2023 draft classes), one week per
 * step. Weeks are NOT written to pff_weekly: each step folds the week into a small running
 * season per player (the grade's own columns only, weighted by that report's snaps) kept in
 * lab_cache `prospect-pastchart:v1:<season>`. If the charting plan doesn't include a past
 * season the first request fails; that is written down and the job stops asking.
 */
import { GRADE_CHARTING_KEYS } from "./prospect-grade";
import { VOLUME_KEYS } from "./prospects";
import type { ChartPlayer } from "./prospect-backtest";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}
export const PAST_SEASONS = [2022, 2021, 2020, 2019, 2018];
const LAST_WEEK = 16;
const key = (season: number) => `prospect-pastchart:v1:${season}`;
const RESULT_KEY = "prospect-backtest:v1";
/** Which column each grade column is weighted by. */
const WEIGHT: Record<string, string[]> = {
  rec_: ["rec_routes", "rec_targets"], rush_: ["rush_attempts"], pass_: ["pass_dropbacks", "pass_attempts"],
  prsh_: ["prsh_snap_counts_pass_rush"], rdef_: ["rdef_snap_counts_run"], cov_: ["cov_snap_counts_coverage"], pblk_: ["pblk_snap_counts_pass_block"], rblk_: ["rblk_snap_counts_run_block"],
};
type Running = { n: string; p: string; t: string; top: Record<string, number>; bot: Record<string, number> };
type SeasonState = { weeks: number[]; empty: number; done: boolean; blocked?: string; players: Record<string, Running> };

async function load(conn: any, season: number): Promise<SeasonState> {
  const { data } = await conn.from("lab_cache").select("payload").eq("key", key(season)).maybeSingle();
  const s = (data?.payload ?? null) as SeasonState | null;
  return s && Array.isArray(s.weeks) ? s : { weeks: [], empty: 0, done: false, players: {} };
}
const save = (conn: any, season: number, s: SeasonState) => conn.from("lab_cache").upsert({ key: key(season), payload: s, built_at: new Date().toISOString() }, { onConflict: "key" });

export async function pastChartingStatus() {
  const conn = await db();
  const seasons = await Promise.all(PAST_SEASONS.map(async (season) => { const s = await load(conn, season); return { season, weeks: s.weeks.length, done: s.done, blocked: s.blocked ?? null, players: Object.keys(s.players).length }; }));
  const { data } = await conn.from("lab_cache").select("payload, built_at").eq("key", RESULT_KEY).maybeSingle();
  return { seasons, result: (data?.payload ?? null) as { lines: string[] } | null, resultAt: (data?.built_at ?? null) as string | null };
}

/** Read the next unread weeks. Returns a plain message for the admin button. */
export async function pastChartingStep(maxWeeks = 2): Promise<{ message: string; allDone: boolean }> {
  const conn = await db();
  const { fetchCollegeWeek } = await import("./pff.server");
  const keep = new Set([...GRADE_CHARTING_KEYS, ...VOLUME_KEYS]);
  const said: string[] = [];
  let left = maxWeeks;
  for (const season of PAST_SEASONS) {
    if (left <= 0) break;
    const s = await load(conn, season);
    if (s.blocked) return { message: `Past charting isn't available: ${s.blocked}`, allDone: false };
    if (s.done) continue;
    while (left > 0 && !s.done) {
      const week = (s.weeks.length ? Math.max(...s.weeks) : 0) + 1;
      if (week > LAST_WEEK) { s.done = true; break; }
      let rows: Awaited<ReturnType<typeof fetchCollegeWeek>>;
      try { rows = await fetchCollegeWeek(season, week, keep); }
      catch (e) {
        const m = (e instanceof Error ? e.message : String(e)).slice(0, 200);
        // Refused on the very first request for the newest past season: the plan doesn't cover it.
        if (s.weeks.length === 0 && season === PAST_SEASONS[0]) { s.blocked = m; await save(conn, season, s); return { message: `Past charting isn't available on this plan: ${m}`, allDone: false }; }
        return { message: `${said.join(" ")} Stopped at ${season} week ${week}: ${m}`.trim(), allDone: false };
      }
      for (const r of rows) {
        const cur = (s.players[String(r.pffId)] ??= { n: r.name, p: r.position, t: r.team, top: {}, bot: {} });
        for (const k of GRADE_CHARTING_KEYS) {
          const v = r.stats[k];
          if (typeof v !== "number") continue;
          const prefix = Object.keys(WEIGHT).find((p) => k.startsWith(p));
          const vol = prefix ? WEIGHT[prefix]!.map((w) => r.stats[w]).find((x) => typeof x === "number") ?? 1 : 1;
          if (!(vol > 0)) continue;
          cur.top[k] = Math.round(((cur.top[k] ?? 0) + v * vol) * 100) / 100;
          cur.bot[k] = (cur.bot[k] ?? 0) + vol;
        }
      }
      s.weeks.push(week);
      s.empty = rows.length ? 0 : s.empty + 1;
      // Two empty weeks in a row after real ones: the season is over.
      if (s.empty >= 2 && s.weeks.length > 4) s.done = true;
      said.push(`${season} week ${week}: ${rows.length} players.`);
      left--;
    }
    await save(conn, season, s);
  }
  const st = await pastChartingStatus();
  const allDone = st.seasons.every((x) => x.done);
  const weeksLeft = st.seasons.reduce((a, x) => a + (x.done ? 0 : LAST_WEEK - x.weeks), 0);
  return { message: `${said.join(" ") || "Nothing left to read."} ${allDone ? "All five seasons are loaded. Run the test." : `About ${weeksLeft} weeks left.`}`, allDone };
}

/** Run the test on whatever seasons are fully loaded and save the result. */
export async function runBacktest(): Promise<{ message: string }> {
  const conn = await db();
  const chart = new Map<number, ChartPlayer[]>();
  for (const season of PAST_SEASONS) {
    const s = await load(conn, season);
    if (!s.done) continue;
    chart.set(season, Object.entries(s.players).map(([id, p]) => {
      const stats: Record<string, number> = {};
      // A grade from a handful of snaps says nothing: need real volume behind it.
      for (const [k, top] of Object.entries(p.top)) { const bot = p.bot[k] ?? 0; if (bot >= 100) stats[k] = top / bot; }
      return { pffId: Number(id), name: p.n, position: p.p, team: p.t, stats };
    }).filter((p) => Object.keys(p.stats).length));
  }
  if (chart.size === 0) return { message: "No past season is fully loaded yet. Keep loading weeks first." };
  const { pastPlayers } = await import("./prospects.server");
  const { backtestOnField } = await import("./prospect-backtest");
  const r = backtestOnField(await pastPlayers(), chart);
  const lines = [`Seasons tested: ${[...chart.keys()].sort().join(", ")}.`, ...r.lines];
  await conn.from("lab_cache").upsert({ key: RESULT_KEY, payload: { lines, rows: r.rows, all: r.all, best: r.best, current: r.current, outlookOnly: r.outlookOnly }, built_at: new Date().toISOString() }, { onConflict: "key" });
  return { message: lines.join(" ") };
}
