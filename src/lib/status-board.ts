/** Shared, browser-safe rules for the Status (injury) board. */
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
