import { describe, expect, it } from "vitest";
import { isNetworkFailure, retrySafeSave, saveRetryDelay } from "@/lib/save-retry";

describe("save retry rule", () => {
  it("treats a request that never got an answer as retryable", () => {
    expect(isNetworkFailure(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkFailure(new TypeError("Load failed"))).toBe(true);
    expect(isNetworkFailure(new Error("The network connection was lost."))).toBe(true);
    expect(isNetworkFailure(Object.assign(new Error("Bad gateway"), { status: 502 }))).toBe(true);
  });
  it("never retries a save the server answered", () => {
    expect(isNetworkFailure(new Error("Players cannot move after their NFL game starts."))).toBe(false);
    expect(isNetworkFailure(new Error("This week's lineup is locked."))).toBe(false);
    expect(isNetworkFailure(Object.assign(new Error("Failed to fetch"), { status: 403 }))).toBe(false);
    expect(isNetworkFailure(Object.assign(new Error("aborted"), { name: "AbortError" }))).toBe(false);
    expect(isNetworkFailure(null)).toBe(false);
  });
  it("stops after two more tries", () => {
    const net = new TypeError("Failed to fetch");
    expect(retrySafeSave(0, net)).toBe(true);
    expect(retrySafeSave(1, net)).toBe(true);
    expect(retrySafeSave(2, net)).toBe(false);
    expect(retrySafeSave(0, new Error("A QB cannot start at RB."))).toBe(false);
    expect(saveRetryDelay(0)).toBe(600);
    expect(saveRetryDelay(1)).toBe(1500);
  });
});
