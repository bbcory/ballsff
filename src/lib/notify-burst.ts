/**
 * Pure anti-burst rules for push delivery (tested in tests/notify-burst.test.ts).
 * Every alert is still saved to the in-app Activity feed; these rules only
 * decide whether a phone buzz goes out too.
 */

/** Alerts that need someone to act now always buzz. */
export const URGENT_CATEGORIES = new Set([
  "direct_messages",
  "chat_mentions",
  "trades",
  "draft",
  "draft_reminders",
  "lineup_reminders",
]);

export const BURST_WINDOW_MS = 10 * 60_000;
export const BURST_MAX_PUSHES = 3;
/** News older than this when first seen is saved quietly, never pushed. */
export const NEWS_PUSH_WINDOW_MS = 45 * 60_000;

/** Should a non-urgent push go out, given how many pushes the user got in the window? */
export function allowPush(category: string, recentPushes: number) {
  if (URGENT_CATEGORIES.has(category)) return true;
  return recentPushes < BURST_MAX_PUSHES;
}

export type DigestItem = { title: string; body: string; path?: string };

/** Turn several items for one user into a single push. */
export function digestMessage(items: DigestItem[], label = "Player news"): DigestItem | null {
  if (items.length === 0) return null;
  if (items.length === 1) return items[0]!;
  const lead = items[0]!.body;
  return {
    title: `${label} (${items.length} updates)`,
    body: `${lead.slice(0, 110)} · +${items.length - 1} more in Activity`,
    path: items[0]!.path ?? "/",
  };
}

/** Group items by recipient so each user gets one digest. */
export function groupByUser<T>(entries: Array<{ users: string[]; item: T }>) {
  const map = new Map<string, T[]>();
  for (const e of entries) for (const u of new Set(e.users)) {
    const list = map.get(u) ?? [];
    list.push(e.item);
    map.set(u, list);
  }
  return map;
}

/* ---------- Quiet hours and delivery options ---------- */

/** Draft-clock alerts still buzz during quiet hours: missing your pick costs you. */
export const QUIET_HOURS_BYPASS = new Set(["draft"]);

/**
 * The user's local hour (0–23). Uses the saved time zone name when there is one,
 * so daylight saving changes are followed; falls back to the saved offset.
 */
export function localHour(now: Date, timeZone: string | null | undefined, offsetMinutes: number) {
  if (timeZone) {
    try {
      const h = new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now);
      const n = Number(h);
      if (Number.isFinite(n)) return n % 24;
    } catch {
      /* unknown zone: use the offset */
    }
  }
  return new Date(now.getTime() + offsetMinutes * 60_000).getUTCHours();
}

export function inQuietWindow(hour: number, start: number, end: number) {
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** True when the zone name is a real IANA zone this runtime knows. */
export function validTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$|^UTC$/.test(tz);
  } catch {
    return false;
  }
}

export interface DeliveryOptions {
  /** Drop the push if the phone hasn't received it within this many seconds. */
  ttlSeconds?: number;
  /** Lock-screen grouping (iOS thread, Android group). */
  group?: string;
  /** A newer push with the same key replaces the old one on the lock screen. */
  collapseKey?: string;
  /** iOS: show through Focus modes. */
  timeSensitive?: boolean;
}

/** Per-category delivery: short lifetimes for things that go stale, grouping by league/game. */
export function deliveryFor(category: string, path?: string): DeliveryOptions {
  const parts = (path ?? "").split("?")[0]!.split("/").filter(Boolean);
  const group = parts.length >= 2 ? `${parts[0]}-${parts.slice(1, 3).join("-")}`.slice(0, 64) : parts[0] ?? category;
  switch (category) {
    case "draft":
      return { ttlSeconds: 300, group, timeSensitive: true };
    case "game_alerts":
      return { ttlSeconds: 1800, group, collapseKey: `${group}-latest`.slice(0, 64) };
    case "lineup_reminders":
      return { ttlSeconds: 3 * 3600, group: "lineups", timeSensitive: true };
    case "trades":
      return { ttlSeconds: 2 * 86_400, group: "trades" };
    case "chat_all":
    case "chat_mentions":
    case "direct_messages":
      return { ttlSeconds: 86_400, group };
    case "player_news":
      return { ttlSeconds: 6 * 3600, group: "news" };
    default:
      return { group };
  }
}

/**
 * A notification link that also says which league it is about: `pl=<league id>` is read when the
 * link opens (components/launch-reset LinkLeague), the app switches to that league if the person
 * is in it, and the marker is removed. Without it a tap opens the right screen in whatever
 * league was last open.
 */
export function inLeague(path: string, leagueId: string | null | undefined): string {
  if (!leagueId || /[?&]pl=/.test(path) || /[?&]league=/.test(path)) return path;
  const [base, hash = ""] = path.split("#");
  return `${base}${base!.includes("?") ? "&" : "?"}pl=${leagueId}${hash ? `#${hash}` : ""}`;
}

