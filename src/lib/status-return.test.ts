import { describe, expect, it } from "vitest";
import { returnLabel } from "./status-board";
const now = new Date(2026, 9, 19);
describe("returnLabel", () => {
  it("shows date and days for short absences", () => expect(returnLabel("2026-10-25", now)).toBe("Expected back Oct 25 · 6 days"));
  it("shows weeks for longer absences", () => expect(returnLabel("2026-11-16", now)).toBe("Expected back Nov 16 · ~4 wks"));
  it("hides missing or past dates", () => { expect(returnLabel("", now)).toBe(""); expect(returnLabel("2026-10-01", now)).toBe(""); });
});
