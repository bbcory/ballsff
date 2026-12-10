import { DEFAULT_LAB_SCORING, SCORING_PRESETS } from "./lab";

/** Only finite public presets can select a guest snapshot. */
export function guestPreset(value: unknown) {
  return SCORING_PRESETS.find((p) => p.key === value) ?? SCORING_PRESETS.find((p) => p.key === "ppr");
}

export function guestScoring(value: unknown) {
  return { ...DEFAULT_LAB_SCORING, ...guestPreset(value)?.scoring };
}

/** Do not accept external redirects, encoded separators or auth destinations. */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") || /[\\\r\n]|%2f|%5c/i.test(value)) return null;
  const url = new URL(value, "https://bbsports.app");
  if (url.origin !== "https://bbsports.app" || /^(\/login|\/unlock|\/api)(\/|$)/.test(url.pathname)) return null;
  return url.pathname + url.search;
}

export function gameShareUrl(sport: string, gameId: string, competition = "") {
  const url = new URL(`/live/${encodeURIComponent(gameId)}`, "https://bbsports.app");
  url.searchParams.set("sport", sport);
  if (competition) url.searchParams.set("competition", competition);
  return url.toString();
}
