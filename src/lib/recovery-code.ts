/**
 * Recovery codes let someone reset a forgotten password without email (logins
 * are usernames, so there is no inbox to send a link to). Pure helpers; the
 * server stores only a hash of the code.
 */

// 32 characters with no look-alikes (no 0/O, 1/I), so 16 characters = 80 bits.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const RECOVERY_CODE_LENGTH = 16;

/** Formats random bytes as "ABCD-EFGH-JKLM-NPQR". */
export function formatRecoveryCode(bytes: Uint8Array): string {
  if (bytes.length < RECOVERY_CODE_LENGTH) throw new Error("Need 16 random bytes.");
  let out = "";
  for (let i = 0; i < RECOVERY_CODE_LENGTH; i++) {
    if (i > 0 && i % 4 === 0) out += "-";
    out += ALPHABET[bytes[i]! % 32];
  }
  return out;
}

export function newRecoveryCode(): string {
  return formatRecoveryCode(crypto.getRandomValues(new Uint8Array(RECOVERY_CODE_LENGTH)));
}

/** Accepts the code however it was typed: lower case, spaces, missing dashes. */
export function normalizeRecoveryCode(raw: string): string | null {
  const s = (raw ?? "").toUpperCase().replace(/[\s-]/g, "");
  if (s.length !== RECOVERY_CODE_LENGTH) return null;
  for (const ch of s) if (!ALPHABET.includes(ch)) return null;
  return s;
}

/** SHA-256 of the code tied to one account, hex encoded. */
export async function hashRecoveryCode(userId: string, normalized: string): Promise<string> {
  const data = new TextEncoder().encode(`bb-recovery:${userId}:${normalized}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const MAX_FREE_ATTEMPTS = 5;

/**
 * After 5 wrong tries the account's code is locked: 15 minutes, doubling with
 * each further miss, capped at a day. Returns null while still under the limit.
 */
export function lockoutUntil(failedAttempts: number, now: Date): Date | null {
  if (failedAttempts < MAX_FREE_ATTEMPTS) return null;
  const minutes = Math.min(15 * 2 ** (failedAttempts - MAX_FREE_ATTEMPTS), 24 * 60);
  return new Date(now.getTime() + minutes * 60_000);
}
