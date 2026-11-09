import { describe, expect, it } from "vitest";
import { allowPush, digestMessage, groupByUser } from "../src/lib/notify-burst";

describe("notify burst rules", () => {
  it("caps non-urgent pushes at 3 per window", () => {
    expect(allowPush("player_news", 2)).toBe(true);
    expect(allowPush("player_news", 3)).toBe(false);
  });
  it("always pushes urgent trade alerts", () => {
    expect(allowPush("trades", 50)).toBe(true);
  });
  it("bundles several news items into one push", () => {
    const d = digestMessage([{ title: "a", body: "x" }, { title: "b", body: "y" }, { title: "c", body: "z" }]);
    expect(d?.title).toBe("Player news (3 updates)");
  });
  it("groups items per user", () => {
    const g = groupByUser([{ users: ["u1", "u2"], item: 1 }, { users: ["u1"], item: 2 }]);
    expect(g.get("u1")).toEqual([1, 2]);
    expect(g.get("u2")).toEqual([1]);
  });
});

import { deliveryFor, inQuietWindow, localHour, validTimeZone } from "../src/lib/notify-burst";

describe("quiet hours follow the real time zone", () => {
  it("uses the zone name across daylight saving", () => {
    // 3:30 UTC on Nov 9, 2026 = 10:30 PM in New York (EST, UTC-5).
    const now = new Date("2026-11-09T03:30:00Z");
    expect(localHour(now, "America/New_York", -240)).toBe(22);
    // The old saved summer offset (-240) would have said 11 PM.
    expect(localHour(now, null, -240)).toBe(23);
    expect(localHour(now, "Not/AZone", -300)).toBe(22);
  });
  it("handles windows that cross midnight", () => {
    expect(inQuietWindow(23, 22, 8)).toBe(true);
    expect(inQuietWindow(7, 22, 8)).toBe(true);
    expect(inQuietWindow(8, 22, 8)).toBe(false);
    expect(inQuietWindow(12, 9, 17)).toBe(true);
    expect(inQuietWindow(12, 5, 5)).toBe(false);
  });
  it("validates zone names", () => {
    expect(validTimeZone("America/New_York")).toBe(true);
    expect(validTimeZone("UTC")).toBe(true);
    expect(validTimeZone("bogus")).toBe(false);
  });
});

describe("delivery options", () => {
  it("gives draft alerts a short life and game alerts a collapse key", () => {
    expect(deliveryFor("draft", "/draft").ttlSeconds).toBe(300);
    expect(deliveryFor("draft", "/draft").timeSensitive).toBe(true);
    const ga = deliveryFor("game_alerts", "/live/401?sport=nfl");
    expect(ga.group).toBe("live-401");
    expect(ga.collapseKey).toBe("live-401-latest");
    expect(deliveryFor("chat_all", "/chat/league/abc").group).toBe("chat-league-abc");
  });
});
