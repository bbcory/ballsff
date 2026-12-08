import { describe, expect, it } from "vitest";
import { notifStyle, shortAgo, splitPath } from "../src/lib/notification-style";

describe("notification styling", () => {
  it("maps categories to a label and icon", () => {
    expect(notifStyle("trades")).toMatchObject({ label: "Trade", icon: "trade" });
    expect(notifStyle("draft")).toMatchObject({ label: "Draft", tone: "live" });
    expect(notifStyle("something_new")).toMatchObject({ label: "Alert", icon: "bell" });
    expect(notifStyle("cards", "Cory sent you a gift box")).toMatchObject({ label: "Gift", icon: "gift" });
  });
  it("short times", () => {
    const now = Date.parse("2026-11-15T12:00:00Z");
    expect(shortAgo("2026-11-15T11:59:50Z", now)).toBe("now");
    expect(shortAgo("2026-11-15T11:56:00Z", now)).toBe("4m");
    expect(shortAgo("2026-11-15T10:00:00Z", now)).toBe("2h");
    expect(shortAgo("2026-11-12T12:00:00Z", now)).toBe("3d");
  });
  it("splits paths with a query", () => {
    expect(splitPath("/draft?league=abc")).toEqual({ to: "/draft", search: { league: "abc" }, league: null });
    expect(splitPath("/trades?tab=deals&pl=abc")).toEqual({ to: "/trades", search: { tab: "deals" }, league: "abc" });
    expect(splitPath(null)).toEqual({ to: "/", search: {}, league: null });
  });
});
