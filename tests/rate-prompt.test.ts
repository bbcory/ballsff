import { describe, expect, it } from "vitest";
import { RATE_RULES, shouldAsk } from "../src/lib/rate-prompt";

const DAY = 86_400_000;
const NOW = Date.parse("2026-12-16T12:00:00Z");

describe("Ratings Asker rules", () => {
  it("waits 3 days after the first open, then asks at most every 90 days, 3 times ever", () => {
    expect(shouldAsk({ firstSeen: NOW - 1 * DAY, last: null, count: 0, done: false }, NOW)).toBe(false);
    expect(shouldAsk({ firstSeen: NOW - 5 * DAY, last: null, count: 0, done: false }, NOW)).toBe(true);
    expect(shouldAsk({ firstSeen: NOW - 200 * DAY, last: NOW - 30 * DAY, count: 1, done: false }, NOW)).toBe(false);
    expect(shouldAsk({ firstSeen: NOW - 200 * DAY, last: NOW - 91 * DAY, count: 1, done: false }, NOW)).toBe(true);
    expect(shouldAsk({ firstSeen: NOW - 400 * DAY, last: NOW - 200 * DAY, count: RATE_RULES.maxAsks, done: false }, NOW)).toBe(false);
  });
  it("never asks again once they rated or said don't ask", () => {
    expect(shouldAsk({ firstSeen: NOW - 400 * DAY, last: null, count: 0, done: true }, NOW)).toBe(false);
  });
});
