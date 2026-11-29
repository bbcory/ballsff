/**
 * Site-admin-only alerts (Nov 29, 2026, Cory: "more admin only notifications… like when
 * people are active on the app"). Only users with the admin role can read or change these,
 * and only they receive them. Pure, tested in tests/admin-alerts.test.ts.
 */

export const ADMIN_ALERTS = [
  { key: "active", label: "Someone opens the app", hint: "When someone opens BB Sports after being away 2+ hours. Several at once come as one alert." },
  { key: "signups", label: "New sign-ups", hint: "Each new account, with their name." },
  { key: "leagues", label: "New leagues", hint: "When anyone creates a league: name, sport and format." },
  { key: "feedback", label: "New feedback", hint: "When someone sends feedback or a bug report, with the first line of it." },
  { key: "daily", label: "Daily summary", hint: "9 AM: yesterday's active people, sign-ups and new leagues." },
  { key: "health", label: "App health", hint: "A background job failing or live scores going stale." },
] as const;

export type AdminAlertKey = (typeof ADMIN_ALERTS)[number]["key"];
export type AdminAlertPrefs = Record<AdminAlertKey, boolean>;

/** Health alerts were already on for the admin before this existed; the rest start off. */
export const ADMIN_ALERT_DEFAULTS: AdminAlertPrefs = { active: false, signups: false, leagues: false, feedback: true, daily: false, health: true };

export function cleanAdminPrefs(raw: unknown): AdminAlertPrefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out = { ...ADMIN_ALERT_DEFAULTS };
  for (const { key } of ADMIN_ALERTS) if (typeof r[key] === "boolean") out[key] = r[key] as boolean;
  return out;
}

/** Away this long before a new visit counts as "opened the app". */
export const AWAY_MS = 2 * 3_600_000;

/**
 * Who just came back: a session that started in this window, for someone whose previous
 * activity was AWAY_MS or more before it (or who has none), and who wasn't announced in the
 * last AWAY_MS. The admins themselves are skipped.
 */
export function cameBack(
  fresh: Array<{ user_id: string; started_at: string }>,
  previousSeen: Map<string, number>,
  lastAnnounced: Record<string, string>,
  skip: Set<string>,
  now: number,
): string[] {
  const out: string[] = [];
  for (const s of fresh) {
    if (skip.has(s.user_id) || out.includes(s.user_id)) continue;
    const start = Date.parse(s.started_at);
    const prev = previousSeen.get(s.user_id);
    if (prev != null && start - prev < AWAY_MS) continue;
    const told = lastAnnounced[s.user_id];
    if (told && now - Date.parse(told) < AWAY_MS) continue;
    out.push(s.user_id);
  }
  return out;
}

/** "Chris opened the app" / "Chris and Jake…" / "Chris, Jake and 3 others…". */
export function namesLine(names: string[], verb: string): string {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} ${verb}`;
  if (names.length === 2) return `${names[0]} and ${names[1]} ${verb}`;
  const rest = names.length - 2;
  return `${names[0]}, ${names[1]} and ${rest} other${rest === 1 ? "" : "s"} ${verb}`;
}
