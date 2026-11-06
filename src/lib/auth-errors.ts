/**
 * Sign-in and launch safety helpers (pure, tested in tests/auth-errors.test.ts).
 *
 * 2026-11-06: the backend stalled, launch sat on the splash for ~38 s, the
 * stored login didn't restore, and sign-in said "Wrong username or password"
 * for what was really the server not answering. These helpers keep launch
 * bounded and only blame the password when the server actually said so.
 */

export type SignInProblem = "wrong" | "busy" | "unreachable" | "unknown";

export type AuthErrorLike =
  | { name?: string | undefined; status?: number | undefined; code?: string | undefined; message?: string | undefined }
  | null
  | undefined;

/** What actually went wrong with a sign-in attempt. */
export function signInProblem(err: AuthErrorLike): SignInProblem {
  if (!err) return "unknown";
  const code = (err.code ?? "").toLowerCase();
  const msg = (err.message ?? "").toLowerCase();
  const status = typeof err.status === "number" ? err.status : 0;
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "wrong";
  if (status === 429 || code.includes("rate_limit") || msg.includes("rate limit")) return "busy";
  if (
    err.name === "AuthRetryableFetchError" ||
    err.name === "TimeoutError" ||
    status === 0 ||
    status >= 500 ||
    msg.includes("failed to fetch") ||
    msg.includes("network") ||
    msg.includes("timed out") ||
    msg.includes("load failed")
  ) {
    return "unreachable";
  }
  return "unknown";
}

export const SIGN_IN_MESSAGES: Record<SignInProblem, string> = {
  wrong: "Wrong username or password.",
  busy: "Too many sign-in attempts. Wait a minute and try again.",
  unreachable: "Can't reach the BB Sports server right now. Your password wasn't checked — try again in a minute.",
  unknown: "Sign-in didn't go through. Try again in a minute.",
};

export function signInMessage(err: AuthErrorLike): string {
  return SIGN_IN_MESSAGES[signInProblem(err)];
}

export class TimeoutError extends Error {
  override name = "TimeoutError";
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms} ms`);
  }
}

/** Reject if the promise hasn't settled in `ms`. The underlying work keeps running. */
export function withTimeout<T>(promise: PromiseLike<T>, ms: number, label = "request"): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/** Launch limits: the splash never waits on the backend longer than this. */
export const LAUNCH_LIMITS = {
  /** One attempt at restoring the stored login. */
  sessionMs: 6_000,
  /** Attempts at restoring the stored login before showing the app anyway. */
  sessionAttempts: 2,
  /** Profile + roles read before showing the app anyway (retried in the background). */
  profileMs: 6_000,
  /** One sign-in attempt. */
  signInMs: 15_000,
} as const;
