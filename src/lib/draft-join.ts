/**
 * Pulling everyone into their league's draft room (pure, tested).
 *
 * Each of your leagues reports its draft time and draft status. A league "wants" you in
 * its room when its draft is live/paused, or its draft time has come (up to 45 minutes
 * after) and the draft isn't finished. Each reason pulls you in once per device
 * (the key changes when the draft actually goes live, so the start pulls you back once).
 */

export interface LeagueDraftInfo {
  leagueId: string;
  name: string;
  sport: string;
  scheduledAt: string | null;
  /** null = no draft yet; "live" | "paused" | "complete". */
  status: string | null;
  /** Changes for every new draft (draft id, rookie draft, season). */
  draftKey: string | null;
}

export const JOIN_WINDOW_MS = 45 * 60_000;

export type JoinReason = "live" | "time";

export interface JoinTarget {
  league: LeagueDraftInfo;
  reason: JoinReason;
  key: string;
}

/** Why this league wants you in its room right now, if it does. */
export function joinReason(l: LeagueDraftInfo, now: number): JoinReason | null {
  if (l.status === "live" || l.status === "paused") return "live";
  if (l.status === "complete") return null;
  const at = l.scheduledAt ? Date.parse(l.scheduledAt) : NaN;
  if (Number.isFinite(at) && now >= at && now - at <= JOIN_WINDOW_MS) return "time";
  return null;
}

export function joinKey(l: LeagueDraftInfo, reason: JoinReason) {
  return `bb-draft-join:${l.leagueId}:${reason === "live" ? `live:${l.draftKey ?? "x"}` : `time:${l.scheduledAt ?? "x"}`}`;
}

/**
 * The league to pull you into now: live drafts first, then ones whose time has come.
 * Skips the league whose room you're already in and anything already pulled for.
 */
export function joinTarget(leagues: LeagueDraftInfo[], now: number, opts: { inRoomFor: string | null; seen: (key: string) => boolean }): JoinTarget | null {
  const ranked = leagues
    .map((league) => ({ league, reason: joinReason(league, now) }))
    .filter((x): x is { league: LeagueDraftInfo; reason: JoinReason } => x.reason != null)
    .sort((a, b) => (a.reason === b.reason ? 0 : a.reason === "live" ? -1 : 1));
  for (const { league, reason } of ranked) {
    if (league.leagueId === opts.inRoomFor) continue;
    const key = joinKey(league, reason);
    if (opts.seen(key)) continue;
    return { league, reason, key };
  }
  return null;
}

/** Live drafts you're not in (for the "Join" bar once you've been pulled in and left). */
export function liveElsewhere(leagues: LeagueDraftInfo[], now: number, inRoomFor: string | null): LeagueDraftInfo[] {
  return leagues.filter((l) => l.leagueId !== inRoomFor && joinReason(l, now) === "live" && l.status === "live");
}

/** How often to check: every 5 s around a draft time or during a draft, else every minute. */
export function pollMs(leagues: LeagueDraftInfo[], now: number): number {
  const hot = leagues.some((l) => {
    if (l.status === "live" || l.status === "paused") return true;
    if (l.status === "complete" || !l.scheduledAt) return false;
    const at = Date.parse(l.scheduledAt);
    return Number.isFinite(at) && now >= at - 3 * 60_000 && now - at <= JOIN_WINDOW_MS;
  });
  return hot ? 5_000 : 60_000;
}
