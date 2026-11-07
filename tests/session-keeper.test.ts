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

describe("sign out", () => {
  it("falls back to a local sign-out and wipes the stored login when the server is down", async () => {
    const { signOutEverywhereOrLocal } = await import("../src/lib/session-keeper");
    const store = new Map<string, string>([["sb-abc-auth-token", "x"], ["bb-session-backup", "y"], ["keep", "z"]]);
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), key: () => null, clear: () => store.clear(), get length() { return store.size; } } as unknown as Storage;
    Object.defineProperty(storage, "keys", { value: undefined });
    const scopes: string[] = [];
    const auth = { signOut: async (o?: { scope?: string }) => { scopes.push(o?.scope ?? "global"); return { error: o?.scope === "local" ? new Error("still failing") : new Error("Failed to fetch") }; } };
    // Object.keys on a plain object needs real own keys:
    const plain = Object.assign(Object.create(null), Object.fromEntries(store)) as Record<string, string>;
    const s2 = { ...storage, removeItem: (k: string) => { store.delete(k); delete plain[k]; } } as unknown as Storage;
    Object.assign(s2, plain);
    await signOutEverywhereOrLocal(auth as never, s2);
    expect(scopes).toEqual(["global", "local"]);
    expect(store.has("sb-abc-auth-token")).toBe(false);
    expect(store.has("bb-session-backup")).toBe(false);
    expect(store.has("keep")).toBe(true);
  });
});
