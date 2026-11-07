/**
 * Keeps a login alive through backend outages.
 *
 * When Lovable Cloud restarts or stalls (it has, more than once, often right
 * after a Publish), a login renewal can fail and the auth library may drop the
 * stored session — the person lands on the sign-in screen, and signing in fails
 * too because the server isn't answering. Nothing was actually wrong with their
 * login.
 *
 * So we keep our own copy of the last good session. If the session goes missing
 * without the person pressing Sign out, we keep them signed in and quietly retry
 * restoring it until the server answers. The copy is only dropped when the
 * server itself says the login is no longer valid, or on an explicit Sign out.
 * The copy holds the same tokens the auth library already keeps in this
 * browser's storage — nothing new leaves the device.
 */
import type { AuthErrorLike } from "./auth-errors";

export const BACKUP_KEY = "bb-session-backup";

export interface SessionBackup {
  access_token: string;
  refresh_token: string;
  user: { id: string; email?: string | undefined; [k: string]: unknown };
  saved_at: number;
}

/** Errors that mean the login itself is gone, so retrying can never work. */
const DEAD_CODES = new Set([
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_not_found",
  "session_expired",
  "user_not_found",
  "user_banned",
  "invalid_grant",
]);

/**
 * True only when the server answered and said this login is finished. Network
 * failures, timeouts, 5xx, 429 and anything unrecognized are "try again later".
 */
export function loginIsDead(err: AuthErrorLike): boolean {
  if (!err) return false;
  const code = (err.code ?? "").toLowerCase();
  const msg = (err.message ?? "").toLowerCase();
  const status = typeof err.status === "number" ? err.status : 0;
  if (DEAD_CODES.has(code)) return true;
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return msg.includes("invalid refresh token") || msg.includes("refresh token not found") || msg.includes("already used") || msg.includes("session not found") || msg.includes("user not found");
  }
  return false;
}

/** Wait before the next restore attempt: 3s, 6s, 12s … capped at 30s. */
export function retryDelay(attempt: number): number {
  return Math.min(30_000, 3_000 * 2 ** Math.max(0, attempt));
}

export function readBackup(storage: Pick<Storage, "getItem"> | null): SessionBackup | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(BACKUP_KEY);
    if (!raw) return null;
    const b = JSON.parse(raw) as Partial<SessionBackup>;
    if (typeof b.access_token !== "string" || typeof b.refresh_token !== "string" || !b.user || typeof b.user.id !== "string") return null;
    return b as SessionBackup;
  } catch {
    return null;
  }
}

export function writeBackup(storage: Pick<Storage, "setItem"> | null, s: { access_token: string; refresh_token: string; user: { id: string } }) {
  if (!storage) return;
  try {
    storage.setItem(BACKUP_KEY, JSON.stringify({ access_token: s.access_token, refresh_token: s.refresh_token, user: s.user, saved_at: Date.now() }));
  } catch {
    /* storage full or private mode */
  }
}

export function clearBackup(storage: Pick<Storage, "removeItem"> | null) {
  try { storage?.removeItem(BACKUP_KEY); } catch { /* fine */ }
}

export function browserStorage(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; } catch { return null; }
}

/**
 * Sign out on this device no matter what the server is doing. The auth
 * library's normal sign-out asks the server first and, if the server doesn't
 * answer, gives up and leaves you signed in. Here a failed server call falls
 * back to a local sign-out, and as a last resort the stored login is wiped.
 */
export async function signOutEverywhereOrLocal(auth: { signOut: (o?: { scope?: "global" | "local" | "others" }) => Promise<{ error: unknown }> }, storage: Storage | null) {
  clearBackup(storage);
  let cleared = false;
  try {
    const res = await Promise.race([auth.signOut(), new Promise<{ error: unknown }>((r) => setTimeout(() => r({ error: new Error("timeout") }), 6_000))]);
    cleared = !res.error;
  } catch { /* fall through */ }
  if (!cleared) {
    try { const res = await auth.signOut({ scope: "local" }); cleared = !res.error; } catch { /* fall through */ }
  }
  // Last resort: remove the stored login directly.
  try {
    if (storage) for (const k of Object.keys(storage)) if (/^sb-.*-auth-token/.test(k)) storage.removeItem(k);
  } catch { /* fine */ }
}
