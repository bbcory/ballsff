import { describe, expect, it } from "vitest";
import { DESKTOP_QUERY, railVisible } from "./desktop";

describe("railVisible", () => {
  it("shows on the main sections", () => {
    for (const p of ["/", "/live", "/live/123", "/lab/trade", "/cards", "/games", "/status", "/stubs", "/start", "/matchups"]) {
      expect(railVisible(p, true)).toBe(true);
    }
  });
  it("hides on sign-in, legal and studio screens", () => {
    for (const p of ["/login", "/unlock", "/privacy", "/terms", "/admin/creator", "/wrapped", "/wrapped/abc", "/awards-night/xyz"]) {
      expect(railVisible(p, true)).toBe(false);
    }
  });
  it("hides on the signed-out welcome only", () => {
    expect(railVisible("/", false)).toBe(false);
    expect(railVisible("/live", false)).toBe(true);
  });
  it("ignores trailing slashes", () => {
    expect(railVisible("/login/", true)).toBe(false);
  });
  it("needs a mouse, not just a wide screen", () => {
    expect(DESKTOP_QUERY).toContain("pointer: fine");
    expect(DESKTOP_QUERY).toContain("min-width: 1024px");
  });
});
