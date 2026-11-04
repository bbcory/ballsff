import { describe, expect, it } from "vitest";

import { formatRecoveryCode, hashRecoveryCode, lockoutUntil, newRecoveryCode, normalizeRecoveryCode } from "./recovery-code";

describe("recovery codes", () => {
  it("formats 16 characters in groups of four", () => {
    const code = formatRecoveryCode(new Uint8Array(16).map((_, i) => i));
    expect(code).toBe("2345-6789-ABCD-EFGH");
    expect(newRecoveryCode()).toMatch(/^[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){3}$/);
  });

  it("accepts the code typed loosely", () => {
    expect(normalizeRecoveryCode("abcd efgh jkmn pqrs")).toBe("ABCDEFGHJKMNPQRS");
    expect(normalizeRecoveryCode("ABCD-EFGH-JKMN-PQRS")).toBe("ABCDEFGHJKMNPQRS");
  });

  it("rejects wrong lengths and characters outside the alphabet", () => {
    expect(normalizeRecoveryCode("ABCD-EFGH")).toBeNull();
    // O and I are never issued, so a code containing them is a typo.
    expect(normalizeRecoveryCode("ABCD-EFGH-JKMN-PQRO")).toBeNull();
    expect(normalizeRecoveryCode("")).toBeNull();
  });

  it("hashes per account", async () => {
    const a = await hashRecoveryCode("user-a", "ABCDEFGHJKMNPQRS");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashRecoveryCode("user-a", "ABCDEFGHJKMNPQRS")).toBe(a);
    expect(await hashRecoveryCode("user-b", "ABCDEFGHJKMNPQRS")).not.toBe(a);
  });

  it("locks after five misses and doubles the wait", () => {
    const now = new Date("2026-11-04T12:00:00Z");
    expect(lockoutUntil(4, now)).toBeNull();
    expect(lockoutUntil(5, now)?.toISOString()).toBe("2026-11-04T12:15:00.000Z");
    expect(lockoutUntil(6, now)?.toISOString()).toBe("2026-11-04T12:30:00.000Z");
    expect(lockoutUntil(30, now)?.toISOString()).toBe("2026-11-05T12:00:00.000Z");
  });
});
