/**
 * Scheduled draft time — pure rules (tested in tests/draft-schedule.test.ts).
 * The commissioner sets draft.scheduled_at (+ optional auto_start); everyone is
 * told right away, reminded 24 h / 1 h / 10 min before, and the app pops up.
 */

const DAY = 24 * 3600_000;

/** A clean ISO time, or null: unparseable, more than a year out, or more than a day past. */
export function cleanDraftTime(value: unknown, now = Date.now()): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t)) return null;
  if (t > now + 365 * DAY || t < now - DAY) return null;
  return new Date(t).toISOString();
}

export type DraftReminder = "day" | "hour" | "soon" | "start";

/**
 * Which reminder is due for a draft at `at` (ms), checked every minute.
 * Windows are wide enough that a late job still catches them; each is sent once.
 * A draft set for 3 hours from now skips the 24-hour one (it would land right
 * after the "draft scheduled" notice).
 */
export function reminderDue(at: number, now: number): DraftReminder | null {
  const left = at - now;
  if (left <= 0) return left > -30 * 60_000 ? "start" : null;
  if (left <= 10 * 60_000) return "soon";
  if (left >= 50 * 60_000 && left <= 60 * 60_000) return "hour";
  if (left >= 23 * 3600_000 && left <= DAY) return "day";
  return null;
}

/** "2d 4h", "3h 12m", "8m 05s", "Now". */
export function countdownText(ms: number) {
  if (ms <= 0) return "Now";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${String(sec).padStart(2, "0")}s`;
}

/** "Sun, Nov 15 · 9:00 AM" in the viewer's time zone (or the one given). */
export function draftTimeLabel(iso: string, timeZone?: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", ...(timeZone ? { timeZone } : {}) });
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", ...(timeZone ? { timeZone } : {}) });
  return `${day} · ${time}`;
}

/** ISO → the value a <input type="datetime-local"> expects, in local time. */
export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** <input type="datetime-local"> value (local time) → ISO, or null when empty/invalid. */
export function fromLocalInput(value: string) {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** What the in-app pop-up should say right now, or null for nothing. */
export function popupPhase(at: number | null, now: number, draftStatus: string | null): "scheduled" | "starting" | "live" | null {
  if (draftStatus === "live") return "live";
  if (draftStatus === "complete" || draftStatus === "paused" || at == null) return null;
  const left = at - now;
  if (left <= 15 * 60_000 && left > -60 * 60_000) return "starting";
  if (left > 15 * 60_000) return "scheduled";
  return null;
}

/** A draft row counts as this draft time's draft when it's running, or finished after starting near that time. */
export function draftBegunFor(dr: { status?: string | null; kind?: string | null; started_at?: string | null } | undefined | null, at: string): boolean {
  if (!dr || dr.kind === "rookie") return false;
  if (dr.status === "live" || dr.status === "paused") return true;
  if (dr.status === "complete") {
    const started = dr.started_at ? Date.parse(dr.started_at) : NaN;
    return Number.isFinite(started) && started >= Date.parse(at) - 24 * 3600_000;
  }
  return false;
}
