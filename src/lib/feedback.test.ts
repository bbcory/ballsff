import { describe, expect, it } from "vitest";
import { deviceLabel, validFeedback, FEEDBACK_PER_HOUR } from "./feedback";

describe("feedback rules", () => {
  it("rejects messages under 3 characters", () => {
    expect(validFeedback("  hi ")).toBe(false);
    expect(validFeedback("bug")).toBe(true);
  });
  it("rejects messages over 2000 characters", () => {
    expect(validFeedback("a".repeat(2001))).toBe(false);
    expect(validFeedback("a".repeat(2000))).toBe(true);
  });
  it("limits to 5 per hour", () => {
    expect(FEEDBACK_PER_HOUR).toBe(5);
  });
  it("labels the Median iPhone app", () => {
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) median")).toBe("iPhone (app)");
  });
});
