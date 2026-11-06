import { describe, expect, it } from "vitest";

import { SIGN_IN_MESSAGES, TimeoutError, signInMessage, signInProblem, withTimeout } from "@/lib/auth-errors";
import { healthVerdict } from "@/lib/health-check";

describe("signInProblem", () => {
  it("blames the password only when the server says so", () => {
    expect(signInProblem({ name: "AuthApiError", status: 400, code: "invalid_credentials", message: "Invalid login credentials" })).toBe("wrong");
    expect(signInProblem({ status: 400, message: "Invalid login credentials" })).toBe("wrong");
  });

  it("treats a server that doesn't answer as unreachable, not a wrong password", () => {
    expect(signInProblem({ name: "AuthRetryableFetchError", status: 0, message: "Failed to fetch" })).toBe("unreachable");
    expect(signInProblem({ name: "AuthApiError", status: 504, message: "Gateway Timeout" })).toBe("unreachable");
    expect(signInProblem({ name: "AuthApiError", status: 500, message: "Database error querying schema" })).toBe("unreachable");
    expect(signInProblem(new TimeoutError("sign-in", 15_000))).toBe("unreachable");
    expect(signInProblem({ message: "Load failed" })).toBe("unreachable");
  });

  it("flags rate limits separately", () => {
    expect(signInProblem({ status: 429, code: "over_request_rate_limit", message: "Request rate limit reached" })).toBe("busy");
  });

  it("falls back to a neutral message", () => {
    expect(signInProblem({ status: 422, code: "something_new", message: "Unexpected" })).toBe("unknown");
    expect(signInMessage({ status: 422, code: "something_new" })).toBe(SIGN_IN_MESSAGES.unknown);
    expect(signInMessage({ status: 503 })).not.toMatch(/wrong/i);
  });
});

describe("withTimeout", () => {
  it("passes a fast result through", async () => {
    await expect(withTimeout(Promise.resolve(7), 50)).resolves.toBe(7);
  });

  it("passes a fast failure through", async () => {
    await expect(withTimeout(Promise.reject(new Error("nope")), 50)).rejects.toThrow("nope");
  });

  it("gives up on a stalled request", async () => {
    const stalled = new Promise<number>(() => {});
    await expect(withTimeout(stalled, 20, "session")).rejects.toBeInstanceOf(TimeoutError);
  });
});

describe("healthVerdict", () => {
  it("is healthy when both checks pass in time", () => {
    const v = healthVerdict({ db: { ok: true, ms: 120 }, auth: { ok: true, ms: 80 } });
    expect(v.ok).toBe(true);
    expect(v.status).toBe(200);
  });

  it("fails when either check fails", () => {
    expect(healthVerdict({ db: { ok: false, ms: 5000 }, auth: { ok: true, ms: 80 } }).status).toBe(503);
    expect(healthVerdict({ db: { ok: true, ms: 100 }, auth: { ok: false, ms: 5000 } }).status).toBe(503);
  });

  it("fails when the backend answers but far too slowly", () => {
    const v = healthVerdict({ db: { ok: true, ms: 4500 }, auth: { ok: true, ms: 100 } });
    expect(v.ok).toBe(false);
    expect(v.status).toBe(503);
    expect(v.problems.join(" ")).toMatch(/slow/i);
  });
});
