/**
 * Pure layout rules for chat screens (tested in tests/chat-layout.test.ts):
 * how messages group into runs, when a day label or a time shows, the
 * "Seen" line, the online / last-active label and the merged Chats list.
 */

/** Messages from one person within this gap stack into one run. */
export const GROUP_GAP_MS = 5 * 60_000;
/** A time label shows above a message after a gap this long. */
export const TIME_GAP_MS = 15 * 60_000;
/** Someone counts as online if they were active this recently. */
export const ONLINE_MS = 3 * 60_000;

export type LayoutInput = { id: string; userId: string; createdAt: string };

export type MessageLayout = {
  /** First message of a new calendar day: show the day label. */
  newDay: boolean;
  /** A quiet gap (or a new day) before this one: show a small time label. */
  showTime: boolean;
  /** First message of a run from one person: show name + badge. */
  startsRun: boolean;
  /** Last message of a run: gets the bubble tail and the avatar. */
  endsRun: boolean;
};

function dayKey(iso: string): string {
  return new Date(iso).toDateString();
}

function joins(a: LayoutInput | undefined, b: LayoutInput | undefined): boolean {
  if (!a || !b) return false;
  if (a.userId !== b.userId) return false;
  if (dayKey(a.createdAt) !== dayKey(b.createdAt)) return false;
  return Math.abs(Date.parse(b.createdAt) - Date.parse(a.createdAt)) < GROUP_GAP_MS;
}

/** Layout flags for each message, in the same order as the input (oldest first). */
export function layoutMessages(messages: LayoutInput[]): MessageLayout[] {
  return messages.map((m, i) => {
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const newDay = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
    const gap = prev ? Date.parse(m.createdAt) - Date.parse(prev.createdAt) : Infinity;
    return {
      newDay,
      showTime: newDay || gap >= TIME_GAP_MS,
      startsRun: newDay || gap >= TIME_GAP_MS || !joins(prev, m),
      endsRun: !next || !joins(m, next) || Date.parse(next.createdAt) - Date.parse(m.createdAt) >= TIME_GAP_MS,
    };
  });
}

/**
 * The "Seen" line under your newest message. Only your last sent message
 * gets it, and only when someone else has read up to it.
 */
export function seenLine(
  messages: LayoutInput[],
  meId: string | null,
  seenAtByUser: Record<string, string | null>,
  kind: "dm" | "group",
): { messageId: string; label: string } | null {
  if (!meId) return null;
  const last = messages[messages.length - 1];
  if (!last || last.userId !== meId || last.id.startsWith("tmp-")) return null;
  const readers = Object.entries(seenAtByUser).filter(
    ([userId, at]) => userId !== meId && at && at >= last.createdAt,
  );
  if (readers.length === 0) return null;
  if (kind === "dm") return { messageId: last.id, label: "Seen" };
  const others = Object.keys(seenAtByUser).filter((id) => id !== meId).length;
  return { messageId: last.id, label: readers.length >= others ? "Seen by everyone" : `Seen by ${readers.length}` };
}

/** "Online", "Active 12m ago", "Active 3h ago", "Active 2d ago" — or null when hidden/unknown. */
export function activeLabel(lastSeen: string | null | undefined, now = Date.now()): string | null {
  if (!lastSeen) return null;
  const t = Date.parse(lastSeen);
  if (!Number.isFinite(t)) return null;
  const diff = Math.max(0, now - t);
  if (diff < ONLINE_MS) return "Online";
  const mins = Math.round(diff / 60_000);
  if (mins < 60) return `Active ${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Active ${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days <= 30) return `Active ${days}d ago`;
  return null;
}

/** Short list time: "now", "5m", "3h", "Tue", "Sep 20". */
export function listTime(iso: string | null, now = Date.now()): string {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const diff = Math.max(0, now - t);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const date = new Date(t);
  if (diff < 6 * 86_400_000) return date.toLocaleDateString([], { weekday: "short" });
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export type ConversationRow = {
  key: string;
  kind: "league" | "dm" | "group";
  id: string;
  title: string;
  preview: string;
  lastMessageAt: string | null;
  lastFromMe: boolean;
  unread: boolean;
};

/** A room is unread when its newest message came from someone else after you last opened it. */
export function isUnread(lastMessageAt: string | null, lastFromMe: boolean, seenAt: string | null): boolean {
  if (!lastMessageAt || lastFromMe) return false;
  return !seenAt || lastMessageAt > seenAt;
}

/**
 * One Chats list: league rooms pinned on top (newest first), then DMs and
 * groups newest first. Search matches title or preview.
 */
export function mergeConversations<T extends ConversationRow>(rows: T[], search = ""): { pinned: T[]; recent: T[] } {
  const q = search.trim().toLowerCase();
  const match = (r: T) => !q || `${r.title} ${r.preview}`.toLowerCase().includes(q);
  const byNewest = (a: T, b: T) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "");
  const filtered = rows.filter(match);
  return {
    pinned: filtered.filter((r) => r.kind === "league").sort(byNewest),
    recent: filtered.filter((r) => r.kind !== "league").sort(byNewest),
  };
}
