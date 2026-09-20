/**
 * Remembers the week each league was last on so the scoreboard can start
 * loading immediately instead of waiting for the week lookup to come back.
 */
const memory = new Map<string, number>();
const KEY = "bb.last-week";

function store(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

export function lastKnownWeek(leagueId: string | null): number | null {
  if (!leagueId) return null;
  const hit = memory.get(leagueId);
  if (hit) return hit;
  const saved = store()[leagueId];
  if (saved) memory.set(leagueId, saved);
  return saved ?? null;
}

export function rememberWeek(leagueId: string | null, week: number | null | undefined) {
  if (!leagueId || !week) return;
  if (memory.get(leagueId) === week) return;
  memory.set(leagueId, week);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...store(), [leagueId]: week }));
  } catch {
    /* storage full or blocked — the in-memory copy still helps this session */
  }
}
