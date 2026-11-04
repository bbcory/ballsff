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
  "draft-clock": 10 * 60_000,
  "league-weekly": 30 * 60_000,
  "process-waivers": 60 * 60_000,
};

export function findIssues(opts: {
  now: number;
  jobs: JobRow[];
  staleLiveGames: number;
  liveGames: number;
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

  if (opts.liveGames > 0 && opts.staleLiveGames > 0) {
    issues.push({
      key: "live-stale",
      title: "Live scores are stale",
      body: `${opts.staleLiveGames} of ${opts.liveGames} live games haven't updated in over 5 minutes.`,
    });
  }
  return issues;
}

/** Issues not already sent within `repeatMs`. */
export function dueIssues(issues: Issue[], lastSent: Record<string, string>, now: number, repeatMs = 60 * 60_000) {
  return issues.filter((i) => !lastSent[i.key] || now - Date.parse(lastSent[i.key]!) >= repeatMs);
}
