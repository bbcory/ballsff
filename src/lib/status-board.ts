/** Shared, browser-safe rules for the Status (injury) board. */
import type { SportKey } from "./sports-config";

/**
 * Leagues that publish an injury report ESPN exposes. Racing, golf, tennis,
 * soccer, UFC and college baseball have no feed, so they are not offered.
 */
export const STATUS_SPORTS = ["nfl", "nba", "mlb", "nhl", "wnba", "ncaaf", "ncaam", "ncaaw"] as const satisfies readonly SportKey[];
export type StatusSport = (typeof STATUS_SPORTS)[number];

export function isStatusSport(value: unknown): value is StatusSport {
  return typeof value === "string" && (STATUS_SPORTS as readonly string[]).includes(value);
}

/** Colleges aren't required to publish injury reports, so their lists are often empty. */
export function isCollegeStatusSport(sport: string) {
  return sport === "ncaaf" || sport === "ncaam" || sport === "ncaaw";
}

/**
 * Plain injury label from the feed's structured fields, e.g. "Left Knee Sprain".
 * Placeholder values ("Other", "Not Specified") are dropped, never guessed at.
 */
export function injuryLabel(type: string | null | undefined, detail?: string | null, side?: string | null): string {
  const clean = (v: string | null | undefined) => {
    const t = (v ?? "").trim();
    return /^(other|not specified|unspecified|undisclosed|n\/a)$/i.test(t) ? "" : t;
  };
  const t = clean(type);
  const d = clean(detail);
  const s = /^(left|right)$/i.test((side ?? "").trim()) ? (side ?? "").trim() : "";
  const extra = d && d.toLowerCase() !== t.toLowerCase() ? d : "";
  if (!t) return extra;
  return [s, t, extra].filter(Boolean).join(" ");
}
export type StatusLevel = "out" | "doubtful" | "questionable" | "probable" | "limited" | "dtd";

export interface StatusEntry {
  athleteId: string;
  name: string;
  headshot: string;
  position: string;
  teamId: string;
  teamCode: string;
  teamName: string;
  teamLogo: string;
  status: string;
  level: StatusLevel;
  reason: string;
  detail: string;
  updated: string;
  /** ESPN's expected return date (YYYY-MM-DD), empty when not given. */
  returnDate: string;
  /** "Left" or "Right" when the report names a side, else empty. */
  side?: string;
}

/** Map a feed status word to one board level; null means not notable. */
export function statusLevel(raw: string | null | undefined): StatusLevel | null {
  const v = (raw ?? "").trim().toLowerCase();
  if (!v || /^(active|healthy|na)$/.test(v)) return null;
  if (/doubt/.test(v)) return "doubtful";
  if (/question/.test(v)) return "questionable";
  if (/probable/.test(v)) return "probable";
  if (/limited/.test(v)) return "limited";
  if (/day[- ]?to[- ]?day|dtd/.test(v)) return "dtd";
  if (/out|injured reserve|^ir$|il|suspend|pup|nfi|inactive|reserve/.test(v)) return "out";
  return null;
}

export const LEVEL_ORDER: StatusLevel[] = ["out", "doubtful", "questionable", "dtd", "limited", "probable"];

export const LEVEL_LABEL: Record<StatusLevel, string> = {
  out: "Out",
  doubtful: "Doubtful",
  questionable: "Questionable",
  dtd: "Day-to-Day",
  limited: "Limited",
  probable: "Probable",
};

/** Red = out, orange = doubtful/questionable/DTD, yellow = limited/probable. */
export function levelTone(level: StatusLevel): "red" | "orange" | "yellow" {
  if (level === "out") return "red";
  if (level === "limited" || level === "probable") return "yellow";
  return "orange";
}

/** Status changed within the last 24 hours. */
export function isJustUpdated(updated: string, now = Date.now()) {
  const t = Date.parse(updated);
  return Number.isFinite(t) && now - t >= 0 && now - t < 86_400_000;
}

/** Plain "expected back" wording from the feed's return date; empty when unknown or past. */
export function returnLabel(returnDate: string | undefined, now = new Date()): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(returnDate ?? "");
  if (!m) return "";
  const back = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((back.getTime() - today.getTime()) / 86_400_000);
  if (days < 0) return "";
  const date = back.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (days === 0) return "Expected back today";
  if (days === 1) return "Expected back tomorrow";
  if (days < 14) return `Expected back ${date} · ${days} days`;
  const weeks = Math.round(days / 7);
  if (days < 60) return `Expected back ${date} · ~${weeks} wks`;
  return `Expected back ${date} · ~${Math.round(days / 30)} mos`;
}

export interface NextGame { date: string; opp: string; oppLogo: string; home: boolean }
export interface StatusExtra {
  since: string | null;
  rostered: number | null;
  rosteredChange: number | null;
  proj: number | null;
  fillIn: { name: string; proj: number | null; rostered: number | null } | null;
  recovery: { median: number; low: number; high: number; cases: number; playedThrough: number | null } | null;
}
export interface Returning { athleteId: string; name: string; position: string; teamCode: string; returnedOn: string; startedOn: string; rostered: number | null }

