/**
 * Keeps the last matchup payload on the device so the home screen can paint
 * real numbers the instant it opens, then quietly swap in fresh ones.
 */
const KEY = "bb.last-matchup";

function store(): Record<string, unknown> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function lastMatchup<T>(leagueId: string | null): T | undefined {
  if (!leagueId) return undefined;
  return store()[leagueId] as T | undefined;
}

export function rememberMatchup(leagueId: string | null, payload: unknown) {
  if (!leagueId || !payload || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...store(), [leagueId]: payload }));
  } catch {
    /* storage full or blocked — the live fetch still fills the screen */
  }
}
