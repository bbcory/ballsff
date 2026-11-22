/**
 * App-wide live fantasy pulse. While NFL games are on, any signed-in person
 * with the app open (any screen, not just a fantasy one) sends a light ping
 * every few seconds. The first ping in each window pulls game state and live
 * box scores for the week, shared by every league and every viewer; the rest
 * are dropped by the shared claim. So stored fantasy points stay seconds old
 * whenever anyone is on the app, and fantasy screens answer from storage at
 * once instead of waiting on ESPN.
 *
 * Cost scales with game windows, not people: one pull per PULSE_MS for the
 * whole app, whatever the number of pings.
 */
import { claimRefresh } from "./shared-refresh.server";
import { runInBackground } from "./background.server";

/** One shared pull per this many ms (the box-score puller's own floor is 5 s). */
export const PULSE_MS = 6_000;
/** How long one instance trusts its "games on or about to start?" answer. */
const WINDOW_MEMO_MS = 30_000;

let windowMemo: { key: string; at: number; active: boolean } | null = null;

async function gameWindow(season: number, week: number): Promise<boolean> {
  const key = `${season}:${week}`;
  const now = Date.now();
  if (windowMemo && windowMemo.key === key && now - windowMemo.at < WINDOW_MEMO_MS) return windowMemo.active;
  const { nflWindowActive } = await import("./job-idle.server");
  const active = await nflWindowActive(season, week).catch(() => false);
  windowMemo = { key, at: now, active };
  return active;
}

/** Pull game state, then live fantasy stats, for the current NFL week. */
async function pullWeek(season: number, week: number) {
  const { syncGames } = await import("./nfl-live.server");
  await syncGames(season, week, 15_000).catch(() => null);
  const { syncLiveFantasyStats } = await import("./fantasy-live.server");
  await syncLiveFantasyStats(season, week).catch(() => null);
}

/**
 * Start a shared pull if one is due, after the reply when the worker allows.
 * Returns whether NFL games are on (or about to be), so the app knows how often to ping.
 */
export async function pulseFantasyLive(): Promise<{ active: boolean }> {
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  if (!(await gameWindow(season, week))) return { active: false };
  if (await claimRefresh(`fantasy-live:nfl:${season}:${week}`, PULSE_MS)) {
    if (!runInBackground(() => pullWeek(season, week))) void pullWeek(season, week);
  }
  return { active: true };
}

/** Same pull, started from a fantasy screen being opened: never waited on. */
export function kickFantasyLive(season: number, week: number) {
  void claimRefresh(`fantasy-live:nfl:${season}:${week}`, PULSE_MS)
    .then((claimed) => {
      if (claimed && !runInBackground(() => pullWeek(season, week))) void pullWeek(season, week);
    })
    .catch(() => null);
}
