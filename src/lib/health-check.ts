/**
 * Backend health verdict for /api/public/status (pure, tested in tests/auth-errors.test.ts).
 *
 * The endpoint is polled by an outside uptime monitor, so Cory hears about a
 * stalled backend even when the backend is too broken to send its own alerts.
 * It only reports up/down and timings — never data, keys or error details.
 */

export type CheckResult = { ok: boolean; ms: number };

/** A check that answers but takes longer than this counts as down: the app is unusable at that speed. */
export const SLOW_MS = 4_000;
/** Each check gives up after this. */
export const CHECK_TIMEOUT_MS = 5_000;

export function healthVerdict(checks: { db: CheckResult; auth: CheckResult }) {
  const problems: string[] = [];
  if (!checks.db.ok) problems.push("database not answering");
  else if (checks.db.ms > SLOW_MS) problems.push("database slow");
  if (!checks.auth.ok) problems.push("sign-in service not answering");
  else if (checks.auth.ms > SLOW_MS) problems.push("sign-in service slow");
  const ok = problems.length === 0;
  return { ok, status: ok ? 200 : 503, problems };
}
