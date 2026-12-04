/**
 * When a saved league copy can be served (pure; I/O in league-copy.server.ts).
 *  - "serve": same league data and young enough: no rebuild.
 *  - "serve-rebuild": the league changed or the copy is old: serve it now, build a new one after the reply.
 *  - "build": no copy, or older than a week: build while the caller waits.
 * `version` null = the version table isn't there: age alone decides, on a 10-minute clock.
 */
export type CopyDecision = "serve" | "serve-rebuild" | "build";
export const COPY_WEEK = 7 * 86_400_000;

export function decideLeagueCopy(copy: { v: number; builtAt: number } | null, version: number | null, now: number, maxAgeMs: number): CopyDecision {
  if (!copy || !Number.isFinite(copy.builtAt)) return "build";
  const age = now - copy.builtAt;
  if (age >= COPY_WEEK) return "build";
  const same = version === null ? age < 10 * 60_000 : copy.v === version;
  return same && age < maxAgeMs ? "serve" : "serve-rebuild";
}
