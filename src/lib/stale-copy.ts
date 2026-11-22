/**
 * Saved copies of a fantasy matchup paint instantly while the fresh read
 * loads, and that must stay instant: a copy is never thrown away in favour of
 * a loading state. The one thing an old copy must not do is show a game as
 * still being played when it ended long ago (a matchup last opened during
 * Thursday's game, reopened on Sunday).
 *
 * settleFinishedGames returns the same copy with those games marked finished,
 * using only what the copy carries (a player row's `gameStatus` + `kickoff`).
 * The numbers stay as saved; the fresh read replaces them a moment later.
 */

/** Past this long after kickoff a game is over in every sport the app covers, overtime included. */
export const GAME_OVER_MS = 4.5 * 60 * 60_000;

const MAX_DEPTH = 6;

type Walk = { value: unknown; changed: boolean; stillLive: boolean };

function walk(value: unknown, now: number, depth: number): Walk {
  if (value === null || typeof value !== "object" || depth > MAX_DEPTH) return { value, changed: false, stillLive: false };
  if (Array.isArray(value)) {
    let changed = false;
    let stillLive = false;
    const next = value.map((v) => {
      const r = walk(v, now, depth + 1);
      changed ||= r.changed;
      stillLive ||= r.stillLive;
      return r.value;
    });
    return { value: changed ? next : value, changed, stillLive };
  }
  const o = value as Record<string, unknown>;
  if (o["gameStatus"] === "in") {
    const start = typeof o["kickoff"] === "string" ? Date.parse(o["kickoff"]) : NaN;
    if (!Number.isFinite(start) || now - start <= GAME_OVER_MS) return { value, changed: false, stillLive: true };
    const done: Record<string, unknown> = { ...o, gameStatus: "post", isRedZone: false, hasPossession: false };
    // A finished game has nothing left to project: the live number is what he has.
    if (typeof o["points"] === "number" && typeof o["liveProjected"] === "number") done["liveProjected"] = o["points"];
    if ("liveScript" in o) done["liveScript"] = "";
    return { value: done, changed: true, stillLive: false };
  }
  let changed = false;
  let stillLive = false;
  const next: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    const r = walk(v, now, depth + 1);
    changed ||= r.changed;
    stillLive ||= r.stillLive;
    next[k] = r.value;
  }
  return { value: changed ? next : value, changed, stillLive };
}

/**
 * The copy with long-finished games shown as finished. Returns the very same
 * object when nothing needed changing.
 */
export function settleFinishedGames<T>(data: T, now = Date.now()): T {
  const r = walk(data, now, 0);
  if (!r.changed) return data;
  const out = r.value as Record<string, unknown>;
  // No game left in progress in this copy: it is no longer a "live" screen.
  if (!r.stillLive && out["live"] === true) return { ...out, live: false } as T;
  return out as T;
}
