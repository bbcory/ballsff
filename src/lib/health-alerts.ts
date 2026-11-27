/**
 * Decides which problems deserve a push to the site admin: a scheduled job
 * that failed, a key job that stopped running, or live games whose data
 * stopped updating. Each issue repeats at most once per `repeatMs`.
 */

export interface JobRow {
  job: string;
  last_run_at: string | null;
  last_result: string | null;
}

export interface Issue {
  key: string;
  title: string;
  body: string;
}

/** Jobs that must run on a schedule, and how long a silence is too long. */
export const EXPECTED_JOBS: Record<string, number> = {
  "refresh-scores": 10 * 60_000,
  "refresh-events": 10 * 60_000,
  "draft-clock": 10 * 60_000,
  "league-weekly": 30 * 60_000,
  "process-waivers": 60 * 60_000,
  // Checked every 10 minutes all week; it only does work once per week.
  "nfl-week-rollover": 40 * 60_000,
};

export function findIssues(opts: {
  now: number;
  jobs: JobRow[];
  staleLiveGames: number;
  liveGames: number;
  /** A few of the stale games by name ("Duke vs Kansas"), so the alert says which. */
  staleNames?: string[] | undefined;
  /** NFL week switchover: weeks the last completed run is behind the app's week, and hours since this week's Tuesday 12 AM ET. */
  rollover?: { behindWeeks: number; hoursIntoWeek: number } | undefined;
  /** Live NASCAR/F1/golf/tennis/UFC feeds that kept answering with nothing usable. */
  staleEventFeeds?: Array<{ key: string; sport: string; name?: string }> | undefined;
}): Issue[] {
  const issues: Issue[] = [];
  const byJob = new Map(opts.jobs.map((j) => [j.job, j]));

  for (const j of opts.jobs) {
    if (!j.last_run_at || !j.last_result || j.last_result === "ok") continue;
    if (opts.now - Date.parse(j.last_run_at) > 30 * 60_000) continue;
    issues.push({
      key: `job-failed:${j.job}`,
      title: `Job failed: ${j.job}`,
      body: j.last_result.slice(0, 160),
    });
  }

  for (const [job, maxSilence] of Object.entries(EXPECTED_JOBS)) {
    const j = byJob.get(job);
    if (!j?.last_run_at) continue; // never ran here yet: nothing to compare against
    const silent = opts.now - Date.parse(j.last_run_at);
    if (silent > maxSilence) {
      issues.push({
        key: `job-silent:${job}`,
        title: `Job stopped: ${job}`,
        body: `Last ran ${Math.round(silent / 60_000)} minutes ago.`,
      });
    }
  }

  // The week flipped but the switchover hasn't finished: matchups, projections, values and Lab are still on last week.
  if (opts.rollover && opts.rollover.behindWeeks > 0 && opts.rollover.hoursIntoWeek >= 3) {
    issues.push({
      key: "rollover-late",
      title: "Weekly switchover hasn't run",
      body: `The fantasy week changed ${Math.floor(opts.rollover.hoursIntoWeek)} hours ago, but projections, values, rankings and league weekly updates haven't switched yet.`,
    });
  }

  if (opts.liveGames > 0 && opts.staleLiveGames > 0) {
    issues.push({
      key: "live-stale",
      title: "Live scores are stale",
      body: `${opts.staleLiveGames} of ${opts.liveGames} live games haven't updated in over 5 minutes${opts.staleNames?.length ? `: ${opts.staleNames.slice(0, 3).join(", ")}` : ""}.`,
    });
  }
  if (opts.staleEventFeeds?.length) {
    const sports = [...new Set(opts.staleEventFeeds.map((f) => f.sport.toUpperCase()))];
    issues.push({
      key: `event-feeds-stale:${sports.join(",")}`,
      title: "Event feed stopped updating",
      body: `${sports.join(", ")}: ${opts.staleEventFeeds.length} live feed${opts.staleEventFeeds.length === 1 ? "" : "s"} returned nothing new for over 3 minutes (${opts.staleEventFeeds.slice(0, 2).map((f) => f.name || f.key).join(", ")}); screens are showing the last good copy.`,
    });
  }
  return issues;
}

/**
 * Live-data problems must last this long before a push: the sweeps fix most stuck games
 * and feeds within a few minutes, and a push for something already fixed is just noise.
 */
export const SETTLE_MS = 12 * 60_000;
const SETTLING = (key: string) => key === "live-stale" || key.startsWith("event-feeds-stale");

/**
 * Issues not already sent within `repeatMs`. Live-data issues also need to have been seen
 * for SETTLE_MS (first sighting kept in `lastSent` under "seen:<key>").
 */
export function dueIssues(issues: Issue[], lastSent: Record<string, string>, now: number, repeatMs = 60 * 60_000) {
  return issues.filter((i) => {
    if (lastSent[i.key] && now - Date.parse(lastSent[i.key]!) < repeatMs) return false;
    if (!SETTLING(i.key)) return true;
    const seen = lastSent[`seen:${i.key}`];
    return Boolean(seen) && now - Date.parse(seen!) >= SETTLE_MS;
  });
}

/** First-sighting marks: kept while an issue lasts, dropped once it clears (so it must last again). */
export function seenMarks(issues: Issue[], lastSent: Record<string, string>, now: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(lastSent)) if (!k.startsWith("seen:")) out[k] = v;
  for (const i of issues) if (SETTLING(i.key)) out[`seen:${i.key}`] = lastSent[`seen:${i.key}`] ?? new Date(now).toISOString();
  return out;
}
