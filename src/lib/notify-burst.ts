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
