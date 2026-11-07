import { describe, expect, it } from "vitest";
import { BACKUP_KEY, clearBackup, loginIsDead, readBackup, retryDelay, writeBackup } from "../src/lib/session-keeper";

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

describe("session keeper", () => {
  it("only gives up on a login when the server says it's finished", () => {
    expect(loginIsDead({ status: 400, code: "refresh_token_not_found", message: "Invalid Refresh Token: Refresh Token Not Found" })).toBe(true);
    expect(loginIsDead({ status: 400, code: "refresh_token_already_used" })).toBe(true);
    expect(loginIsDead({ status: 403, code: "session_not_found" })).toBe(true);
    expect(loginIsDead({ status: 400, message: "Invalid Refresh Token: Already Used" })).toBe(true);
    // Outages, timeouts and anything unknown keep the login.
    expect(loginIsDead({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" })).toBe(false);
    expect(loginIsDead({ status: 500, message: "Internal Server Error" })).toBe(false);
    expect(loginIsDead({ status: 503 })).toBe(false);
    expect(loginIsDead({ status: 429, message: "rate limit" })).toBe(false);
    expect(loginIsDead({ name: "TimeoutError", message: "restore timed out" })).toBe(false);
    expect(loginIsDead({ status: 400, message: "something odd" })).toBe(false);
    expect(loginIsDead(null)).toBe(false);
  });

  it("backs off 3s, 6s, 12s … up to 30s", () => {
    expect([0, 1, 2, 3, 4, 10].map(retryDelay)).toEqual([3000, 6000, 12000, 24000, 30000, 30000]);
  });

  it("saves, reads and clears the copy, ignoring junk", () => {
    const s = mem();
    expect(readBackup(s)).toBeNull();
    writeBackup(s, { access_token: "a", refresh_token: "r", user: { id: "u1" } });
    expect(readBackup(s)?.user.id).toBe("u1");
    clearBackup(s);
    expect(readBackup(s)).toBeNull();
    s.setItem(BACKUP_KEY, "{not json");
    expect(readBackup(s)).toBeNull();
    s.setItem(BACKUP_KEY, JSON.stringify({ access_token: "a", user: { id: "u" } }));
    expect(readBackup(s)).toBeNull();
  });
});
