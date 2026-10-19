import { describe, expect, it } from "vitest";
import { isJustUpdated, levelTone, statusLevel } from "@/lib/status-board";

describe("status board", () => {
  it("out is red", () => expect(levelTone(statusLevel("Injured Reserve")!)).toBe("red"));
  it("questionable is orange", () => expect(levelTone(statusLevel("Questionable")!)).toBe("orange"));
  it("probable is yellow", () => expect(levelTone(statusLevel("Probable")!)).toBe("yellow"));
  it("active is not listed", () => expect(statusLevel("Active")).toBeNull());
  it("just updated means last 24 hours", () => {
    const now = Date.parse("2026-10-19T12:00:00Z");
    expect(isJustUpdated("2026-10-19T00:00:00Z", now)).toBe(true);
    expect(isJustUpdated("2026-10-18T11:00:00Z", now)).toBe(false);
  });
});
