/**
 * Posting sessions: the fixed times the site admin sits down to schedule
 * posts, built around his shifts (home 7:30 AM Mon–Fri, 2:30 AM Saturday
 * after the Friday shift, and a short stop Sunday 6:45 PM before work).
 * Each session covers every post from its own time until the next session
 * starts, so every post belongs to exactly one session. Pure: no I/O.
 */
import { addDays, easternToUtc, weekdayOf } from "./content-plan";

export interface PostingSession { weekday: number; time: string; label: string }

/** Sunday = 0. Times are Eastern. */
export const POSTING_SESSIONS: PostingSession[] = [
  { weekday: 1, time: "07:30", label: "Monday morning" },
  { weekday: 2, time: "07:30", label: "Tuesday morning" },
  { weekday: 3, time: "07:30", label: "Wednesday morning" },
  { weekday: 4, time: "07:30", label: "Thursday morning" },
  { weekday: 5, time: "07:30", label: "Friday morning" },
  { weekday: 6, time: "02:30", label: "Saturday, after the Friday shift" },
  { weekday: 0, time: "18:45", label: "Sunday, before work" },
];

/** How long after a session starts its push may still go out (a late job run still counts). */
export const SESSION_PUSH_WINDOW_MS = 90 * 60_000;

export interface SessionWindow { key: string; label: string; day: string; startsAt: string; endsAt: string }

/** Every session that starts on `day` (Eastern date), with its coverage window. */
function sessionsOn(day: string): SessionWindow[] {
  const w = weekdayOf(day);
  return POSTING_SESSIONS.filter((s) => s.weekday === w).map((s) => ({ key: `${day}@${s.time}`, label: s.label, day, startsAt: easternToUtc(day, s.time), endsAt: "" }));
}

/** Sessions in time order from `fromDay` for `days` days, each ending where the next begins. */
export function sessionWindows(fromDay: string, days = 9): SessionWindow[] {
  const list: SessionWindow[] = [];
  for (let i = 0; i <= days; i++) list.push(...sessionsOn(addDays(fromDay, i)));
  list.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  for (let i = 0; i < list.length - 1; i++) list[i]!.endsAt = list[i + 1]!.startsAt;
  return list.slice(0, -1);
}

/** The session a moment falls in (the last one that started at or before it). */
export function sessionAt(ms: number, today: string): SessionWindow | null {
  const list = sessionWindows(addDays(today, -7), 15);
  let hit: SessionWindow | null = null;
  for (const s of list) if (Date.parse(s.startsAt) <= ms) hit = s; else break;
  return hit;
}

/** The session whose window holds a post time. */
export function sessionForPost(postAt: string, today: string): SessionWindow | null {
  return sessionAt(Date.parse(postAt), today);
}

/**
 * The session to work right now: the current one, or (between sessions) the
 * next one, since working ahead is always allowed.
 */
export function workingSession(ms: number, today: string): { session: SessionWindow; current: boolean } | null {
  const cur = sessionAt(ms, today);
  if (cur && Date.parse(cur.endsAt) > ms) return { session: cur, current: true };
  const next = sessionWindows(today, 8).find((s) => Date.parse(s.startsAt) > ms);
  return next ? { session: next, current: false } : null;
}

/** A session's push is due when it started less than the push window ago. */
export function sessionPushDue(ms: number, today: string): SessionWindow | null {
  const cur = sessionAt(ms, today);
  if (!cur) return null;
  const since = ms - Date.parse(cur.startsAt);
  return since >= 0 && since < SESSION_PUSH_WINDOW_MS ? cur : null;
}

/* ------------------------------------------------------------ the pack */

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "16:08" → "4-08 PM" (file-name safe: no colon). */
export function fileClock(time: string) {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return `${h % 12 || 12}-${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

/** "16:08" → "4:08 PM". */
export function niceClock(time: string) {
  return fileClock(time).replace("-", ":");
}

/** Strip characters Windows and macOS don't allow in file names. */
export function safeName(s: string, max = 48) {
  return s.replace(/[\\/:*?"<>|#%&{}$!'@+`=]/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim() || "Post";
}

/** One post's folder in the pack: sorts in posting order and says when to schedule it. */
export function packFolder(n: number, day: string, time: string, title: string) {
  return `${String(n).padStart(2, "0")} - ${WEEKDAY[weekdayOf(day)]} ${fileClock(time)} - ${safeName(title)}`;
}

export interface PackPost { day: string; time: string; title: string; caption: string; slides: number }

/** The schedule sheet at the top of the pack. */
export function packSchedule(posts: PackPost[]) {
  const lines = [
    "BB Sports - TikTok posts to schedule",
    "",
    "For each folder: TikTok Studio > Upload > select all the images in the folder (in order),",
    "paste caption.txt, turn on Schedule, pick the day and time below, then Schedule.",
    "",
  ];
  posts.forEach((p, i) => lines.push(`${String(i + 1).padStart(2, "0")}. ${WEEKDAY[weekdayOf(p.day)]} ${p.day.slice(5).replace("-", "/")} at ${niceClock(p.time)} ET - ${p.title} (${p.slides} image${p.slides === 1 ? "" : "s"})`));
  lines.push("", "Back in the calendar, tap Mark all scheduled when you're done. They switch to Posted at their times.");
  return lines.join("\r\n");
}
