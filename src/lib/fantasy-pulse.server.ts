/**
 * App-wide live fantasy pulse (docs/fantasy-speed-plan.md). While games are on,
 * any signed-in person with the app open (any screen) sends a light ping every
 * few seconds. The first ping in each window pulls live stats and then
 * rebuilds the shared fantasy copies that show players whose stats changed;
 * a slower sweep keeps clocks and live projections moving. Everything is
 * shared by every league and viewer and decided by one claim per window, so
 * cost scales with game windows, not people.
 *
 * Football: game state + box scores every 6 s, sweep every 30 s.
 * Daily sports (basketball, hockey, baseball, college): live box scores every
 * 8 s per sport with games on, sweep every 20 s.
 */
import { claimRefresh } from "./shared-refresh.server";
import { runInBackground } from "./background.server";

/** One shared pull per this many ms (the box-score puller's own floor is 5 s). */
export const PULSE_MS = 6_000;
const DAILY_PULSE_MS = 8_000;
const NFL_SWEEP_MS = 30_000;
const DAILY_SWEEP_MS = 20_000;
/** How long one instance trusts its "games on or about to start?" answers. */
const WINDOW_MEMO_MS = 30_000;
/** Background time for one pulse, pulls included (the worker allows about 30 s after the reply). */
const PULSE_BUDGET_MS = 25_000;
const REBUILD_BUDGET_MS = 15_000;
const leftOf = (started: number) => Math.max(0, PULSE_BUDGET_MS - (Date.now() - started));

let nflMemo: { key: string; at: number; active: boolean } | null = null;
let dailyMemo: { at: number; sports: string[] } | null = null;

async function nflWindow(season: number, week: number): Promise<boolean> {
  const key = `${season}:${week}`;
  const now = Date.now();
  if (nflMemo && nflMemo.key === key && now - nflMemo.at < WINDOW_MEMO_MS) return nflMemo.active;
  const { nflWindowActive } = await import("./job-idle.server");
  const active = await nflWindowActive(season, week).catch(() => false);
  nflMemo = { key, at: now, active };
  return active;
}

/** Daily sports with a game in progress (or starting within 30 minutes). */
async function dailySportsLive(): Promise<string[]> {
  const now = Date.now();
  if (dailyMemo && now - dailyMemo.at < WINDOW_MEMO_MS) return dailyMemo.sports;
  let sports: string[] = [];
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { easternDayKey } = await import("./sports-config");
    const today = easternDayKey();
    const yesterday = easternDayKey(new Date(), -1);
    const { data } = await (supabaseAdmin as any)
      .from("hoops_game_times")
      .select("sport, state, starts_at")
      .in("game_date", [yesterday, today])
      .neq("state", "post")
      .limit(2_000);
    const soon = now + 30 * 60_000;
    sports = [...new Set(((data ?? []) as { sport: string; state: string; starts_at: string | null }[])
      .filter((g) => g.state === "in" || (g.starts_at && Date.parse(g.starts_at) <= soon))
      .map((g) => g.sport))];
  } catch {
    sports = [];
  }
  dailyMemo = { at: now, sports };
  return sports;
}

/** Football: game state, live box scores, then the copies they touched. */
async function pullWeek(season: number, week: number) {
  const started = Date.now();
  const { syncGames } = await import("./nfl-live.server");
  await syncGames(season, week, 15_000).catch(() => null);
  const { syncLiveFantasyStats } = await import("./fantasy-live.server");
  const res = (await syncLiveFantasyStats(season, week).catch(() => null)) as { changed?: string[] } | null;
  const { refreshCopies } = await import("./fantasy-prebuild.server");
  if (res?.changed?.length) await refreshCopies({ group: "nfl", changedPlayers: res.changed, budgetMs: Math.min(REBUILD_BUDGET_MS, leftOf(started)) }).catch(() => null);
  if (leftOf(started) > 3_000 && (await claimRefresh(`fantasy-sweep:nfl:${season}:${week}`, NFL_SWEEP_MS))) {
    await refreshCopies({ group: "nfl", budgetMs: Math.min(REBUILD_BUDGET_MS, leftOf(started)) }).catch(() => null);
  }
}

/** Daily sports: live box scores for each sport with games on, then a sweep of their copies. */
async function pullDaily(sports: string[]) {
  const started = Date.now();
  const [{ syncDailyLive }, { isDailySport }] = await Promise.all([import("./hoops.server"), import("./fantasy-sports")]);
  await Promise.all(sports.filter(isDailySport).map((s) => syncDailyLive(s).catch(() => null)));
  const { easternDayKey } = await import("./sports-config");
  if (leftOf(started) > 3_000 && (await claimRefresh(`fantasy-sweep:daily:${easternDayKey()}`, DAILY_SWEEP_MS))) {
    const { refreshCopies } = await import("./fantasy-prebuild.server");
    await refreshCopies({ group: "daily", budgetMs: Math.min(REBUILD_BUDGET_MS, leftOf(started)) }).catch(() => null);
  }
}

function later(work: () => Promise<unknown>) {
  if (!runInBackground(work)) void work().catch(() => null);
}

/**
 * Start a shared pull if one is due, after the reply. Returns whether any games
 * are on (or about to be), so the app knows how often to ping.
 */
export async function pulseFantasyLive(): Promise<{ active: boolean }> {
  const { currentWeek } = await import("./lineup.server");
  const [{ season, week }, daily] = await Promise.all([currentWeek(), dailySportsLive()]);
  const nfl = await nflWindow(season, week);
  if (nfl && (await claimRefresh(`fantasy-live:nfl:${season}:${week}`, PULSE_MS))) later(() => pullWeek(season, week));
  if (daily.length) {
    const { easternDayKey } = await import("./sports-config");
    if (await claimRefresh(`fantasy-live:daily:${easternDayKey()}`, DAILY_PULSE_MS)) later(() => pullDaily(daily));
  }
  return { active: nfl || daily.length > 0 };
}

/** Same football pull, started from a fantasy screen being opened: never waited on. */
export function kickFantasyLive(season: number, week: number) {
  void claimRefresh(`fantasy-live:nfl:${season}:${week}`, PULSE_MS)
    .then((claimed) => {
      if (claimed) later(() => pullWeek(season, week));
    })
    .catch(() => null);
}

/** After the once-a-minute live job's own points pull: rebuild the copies it touched. */
export function afterScheduledPull(changed: string[] | undefined) {
  if (!changed?.length) return;
  later(async () => {
    const { refreshCopies } = await import("./fantasy-prebuild.server");
    await refreshCopies({ group: "nfl", changedPlayers: changed, budgetMs: REBUILD_BUDGET_MS }).catch(() => null);
  });
}
