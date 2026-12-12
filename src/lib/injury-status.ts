/**
 * Sleeper blanks injury_status when a player is released or listed only by
 * roster status, so injured free agents (e.g. Tyreek Hill after an ACL) look
 * healthy. Fall back to roster status and the still-present injury body part.
 */
export function resolveInjuryStatus(p: {
  team?: string | null;
  status?: string | null;
  injury_status?: string | null;
  injury_body_part?: string | null;
}): string {
  const tag = (p.injury_status ?? "").trim();
  if (tag && !/^NA$/i.test(tag)) return tag;
  const status = (p.status ?? "").trim();
  if (/injured reserve/i.test(status)) return "IR";
  if (/physically unable/i.test(status)) return "PUP";
  if (/non.?football/i.test(status)) return "NFI";
  if (/suspend/i.test(status)) return "Sus";
  if (!p.team && (p.injury_body_part ?? "").trim()) return "Out";
  // Sleeper leaves a stale "NA" (e.g. personal leave) on players who are back
  // on an active roster; ESPN lists them active, so treat them as healthy.
  if (/^NA$/i.test(tag) && p.team && /^active$/i.test(status)) return "";
  return tag;
}

/**
 * Not playing this week: the ONE list every screen, lineup tool and the projection model use
 * (Dec 12, 2026 projection audit: there were ten hand-written lists and they disagreed, so the
 * auto-lineup tools would start a player on the Non-Football Injury list, a "Susp" or a
 * "Did Not Report", while My Team showed him at zero). Doubtful counts as Out.
 */
const NOT_PLAYING = new Set([
  "O", "OUT", "INACTIVE", "D", "DOUBTFUL",
  "IR", "INJURED RESERVE", "INJURED_RESERVE", "PUP", "NFI",
  "SUS", "SUSP", "SUSPENDED", "SUSPENSION", "DNR", "DID NOT REPORT", "DID_NOT_REPORT",
  "NA", "COV",
]);
export function notPlaying(status: string | null | undefined): boolean {
  return NOT_PLAYING.has((status ?? "").trim().toUpperCase());
}
