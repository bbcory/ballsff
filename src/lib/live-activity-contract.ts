// Live Activities are hidden app-wide until the iPhone app ships push-to-start support.
// Flip to true to restore the matchup banner button and the settings section.
export const LIVE_ACTIVITIES_ENABLED = false;

export const LIVE_ACTIVITY_SPORTS = ["nfl", "ncaaf", "nba", "ncaam", "ncaaw", "mlb", "nhl", "soccer", "fantasy"] as const;

export type LiveActivitySport = (typeof LIVE_ACTIVITY_SPORTS)[number];
export type LiveActivityStatus = "pregame" | "live" | "final" | "delayed" | "unavailable";

export interface LiveActivityState {
  activityId: string;
  sport: LiveActivitySport;
  targetId: string;
  updatedAt: string;
  status: LiveActivityStatus;
  homeName: string;
  homeCode: string;
  homeColor: string;
  homeScore: number;
  awayName: string;
  awayCode: string;
  awayColor: string;
  awayScore: number;
  period: string;
  clock: string;
  detail: string;
  homeProjected?: number;
  awayProjected?: number;
  homeWinPct?: number;
  deepLink: string;
  staleAt: number;
  dismissAt?: number;
}

export function isLiveActivitySport(value: unknown): value is LiveActivitySport {
  return typeof value === "string" && (LIVE_ACTIVITY_SPORTS as readonly string[]).includes(value);
}

export function requestNativeLiveActivity(input: {
  followId: string;
  sport: LiveActivitySport;
  targetId: string;
  deepLink: string;
}) {
  if (typeof window === "undefined") return false;
  window.dispatchEvent(new CustomEvent("bb-live-activity-start", { detail: input }));
  const bridge = (window as Window & {
    Median?: { liveActivities?: { start?: (payload: typeof input) => unknown } };
  }).Median?.liveActivities?.start;
  if (!bridge) return false;
  void Promise.resolve(bridge(input)).catch(() => undefined);
  return true;
}

export function stopNativeLiveActivity(followId: string) {
  if (typeof window === "undefined") return false;
  window.dispatchEvent(new CustomEvent("bb-live-activity-stop", { detail: { followId } }));
  const bridge = (window as Window & {
    Median?: { liveActivities?: { stop?: (payload: { followId: string }) => unknown } };
  }).Median?.liveActivities?.stop;
  if (!bridge) return false;
  void Promise.resolve(bridge({ followId })).catch(() => undefined);
  return true;
}