/**
 * Saved copies of fantasy screens (device cache, last-seen matchup, an older
 * in-memory copy) paint instantly while a fresh read loads. That is only
 * honest while the copy still describes the present. A copy taken during
 * Thursday's game shows that game "live" when it is opened on Sunday.
 *
 * outdatedCopy says when the games have moved past what a copy shows, so the
 * caller drops it and shows a loading state for the moment the fresh read
 * takes. Pure: it reads only fields the copies already carry (`live`,
 * `gameWindow`, a player row's `gameStatus` + `kickoff`, a side's `inPlay` /
 * `yetToPlay`).
 */

/** A copy this young is shown as is: the re-check behind it lands within seconds. */
export const COPY_FRESH_MS = 90_000;
/** With players still to play and no kickoff times to go by, a copy older than this is not trusted. */
export const COPY_PENDING_MAX_MS = 3 * 60 * 60_000;

const MAX_DEPTH = 6;

function movedOn(value: unknown, age: number, now: number, depth: number): boolean {
  if (value === null || typeof value !== "object" || depth > MAX_DEPTH) return false;
  if (Array.isArray(value)) return value.some((v) => movedOn(v, age, now, depth + 1));
  const o = value as Record<string, unknown>;
  // Taken while games were on, or right around a kickoff.
  if (o["live"] === true || o["gameWindow"] === true) return true;
  // A player whose game was in progress, or has kicked off since.
  if (o["gameStatus"] === "in") return true;
  if (o["gameStatus"] === "pre" && typeof o["kickoff"] === "string") {
    const start = Date.parse(o["kickoff"]);
    if (Number.isFinite(start) && start <= now) return true;
  }
  // Matchup totals: someone was mid-game, or still had players to go a long while back.
  if (typeof o["inPlay"] === "number" && o["inPlay"] > 0) return true;
  if (typeof o["yetToPlay"] === "number" && o["yetToPlay"] > 0 && age > COPY_PENDING_MAX_MS) return true;
  for (const v of Object.values(o)) if (typeof v === "object" && v !== null && movedOn(v, age, now, depth + 1)) return true;
  return false;
}

/**
 * True when a copy saved at `savedAt` (ms; 0 or missing = unknown, treated as old)
 * shows game state that is no longer current.
 */
export function outdatedCopy(data: unknown, savedAt: number | null | undefined, now = Date.now()): boolean {
  const age = savedAt && savedAt > 0 ? now - savedAt : Infinity;
  if (age <= COPY_FRESH_MS) return false;
  return movedOn(data, age, now, 0);
}
