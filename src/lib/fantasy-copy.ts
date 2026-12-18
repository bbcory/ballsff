/**
 * Rules for shared fantasy screen copies (fantasy-copy.server.ts,
 * docs/fantasy-speed-plan.md). Pure, so they're tested on their own.
 *
 * A copy is a ready-made answer for one screen (a team's week, a home matchup,
 * a league board), shared by everyone who opens it. It is tied to its league's
 * data version: any lineup, roster, team or settings change makes it unusable
 * at once. Otherwise it is "fresh" for a short window that depends on whether
 * games are on, and after that still shown instantly while a new one builds.
 */

export type CopyKind = "teamweek" | "matchup" | "board";

/** Games being played: copies older than this get rebuilt (the background pulse rebuilds every ~6 s anyway). */
export const FRESH_LIVE_MS = 5_000;
/** Around kickoff, nothing live yet. */
export const FRESH_WINDOW_MS = 20_000;
/** No games on. */
export const FRESH_QUIET_MS = 60_000;
/** Older than this, a copy isn't shown even while a new one builds. */
export const STALE_MAX_MS = 24 * 60 * 60_000;

export function freshFor(data: unknown): number {
  const d = (data ?? {}) as { live?: unknown; gameWindow?: unknown };
  if (d.live === true) return FRESH_LIVE_MS;
  if (d.gameWindow === true) return FRESH_WINDOW_MS;
  return FRESH_QUIET_MS;
}

export interface StoredCopy {
  version: number;
  builtAt: number;
  data: unknown;
}

/**
 * hit: show it, nothing else to do · stale: show it now, build a new one after
 * the reply · miss: build now (no copy, the league changed since, or too old).
 */
export type CopyDecision = "hit" | "stale" | "miss";

/** A finished week's copy built after the week ended is served at once for this long, then refreshed behind the reply. */
export const FINAL_FRESH_MS = 6 * 60 * 60_000;

/**
 * `finalSince`: for a finished week, when it ended. Nothing in a finished week changes when the league does
 * (a waiver claim or lineup save elsewhere), so its copy never waits on a rebuild: shown at once, and
 * refreshed in the background when it's old or the league changed since (Dec 15, 2026: every league change
 * made each past week rebuild from scratch, which is why flipping weeks and teams felt stuck).
 */
export function decideCopy(copy: StoredCopy | null, version: number, now: number, finalSince?: number | null): CopyDecision {
  if (!copy || copy.data === null || copy.data === undefined) return "miss";
  if (finalSince != null && Number.isFinite(finalSince) && copy.builtAt >= finalSince) {
    // Dec 18, 2026: the league's version is ignored here. A waiver claim or lineup save this week
    // doesn't touch a finished week, and treating it as a change rebuilt every past week anyone had
    // open (hundreds of builds an hour). A commissioner edit to a past week drops its copies instead
    // (lineup.server dropWeekCopies).
    void version;
    return now - copy.builtAt < FINAL_FRESH_MS ? "hit" : "stale";
  }
  // A lineup, roster or settings change since this copy: never show it.
  if (copy.version !== version) return "miss";
  const age = now - copy.builtAt;
  if (!Number.isFinite(age) || age < 0) return "stale";
  if (age < freshFor(copy.data)) return "hit";
  if (age < STALE_MAX_MS) return "stale";
  return "miss";
}

/** One key per screen answer. A home matchup without a week is "this week" as the league sees it. */
export function copyKey(kind: CopyKind, leagueId: string, teamId: string | null | undefined, week: number | null | undefined): string {
  return `fc1:${kind}:${leagueId}:${teamId ?? "-"}:${week ?? "now"}`;
}

/** Every player id on a team-week answer (starters, bench, unassigned). */
export function teamWeekPlayerIds(data: unknown): string[] {
  const d = (data ?? {}) as { slots?: { player?: { id?: unknown } | null }[] | null; unassigned?: { id?: unknown }[] | null };
  const ids = new Set<string>();
  for (const s of d.slots ?? []) if (typeof s?.player?.id === "string") ids.add(s.player.id);
  for (const p of d.unassigned ?? []) if (typeof p?.id === "string") ids.add(p.id);
  return [...ids];
}

/** The answer as stored: without the per-request "still rebuilding" flag. */
export function storable<T>(data: T): T {
  if (!data || typeof data !== "object" || !("refreshing" in (data as object))) return data;
  const { refreshing: _r, ...rest } = data as T & { refreshing?: unknown };
  return rest as T;
}
