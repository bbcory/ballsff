import { describe, expect, it } from "vitest";
import { LIVE_MS, gameNeedsPull, slateRefreshMs } from "@/lib/score-freshness";

const now = Date.parse("2026-11-08T18:00:00Z");
const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

describe("slate freshness", () => {
  it("always refreshes an empty slate", () => expect(slateRefreshMs([], "2026-11-08", "2026-11-08", now)).toBe(0));
  it("keeps live slates on the live pace", () => {
    expect(slateRefreshMs([{ status: "in", startTime: null }, { status: "post", startTime: null }], "2026-11-08", "2026-11-08", now)).toBe(LIVE_MS);
    expect(slateRefreshMs([{ status: "pre", startTime: new Date(now + 5 * 60_000).toISOString() }], "2026-11-08", "2026-11-08", now)).toBe(LIVE_MS);
  });
  it("lets finished past days sit for hours", () => {
    expect(slateRefreshMs([{ status: "post", startTime: null }], "2026-11-07", "2026-11-08", now)).toBe(6 * 60 * 60_000);
  });
  it("checks today's finished or far-off slates every 10 minutes", () => {
    expect(slateRefreshMs([{ status: "post", startTime: null }], "2026-11-08", "2026-11-08", now)).toBe(10 * 60_000);
    expect(slateRefreshMs([{ status: "pre", startTime: new Date(now + 5 * 3600_000).toISOString() }], "2026-11-09", "2026-11-08", now)).toBe(10 * 60_000);
  });
});

describe("game page pulls", () => {
  it("serves a live game from storage whenever plays are stored (heartbeat + realtime catch up)", () => {
    expect(gameNeedsPull({ status: "in", updatedAt: iso(2_000) }, true, now)).toBe(false);
    expect(gameNeedsPull({ status: "in", updatedAt: iso(20_000) }, true, now)).toBe(false);
    expect(gameNeedsPull({ status: "in", updatedAt: iso(10 * 60_000) }, true, now)).toBe(false);
  });
  it("still waits on the feed for a live game with nothing stored yet", () => {
    expect(gameNeedsPull({ status: "in", updatedAt: iso(2_000) }, false, now)).toBe(false);
    expect(gameNeedsPull({ status: "in", updatedAt: iso(20_000) }, false, now)).toBe(true);
  });
  it("serves long-finished games from storage once plays are stored", () => {
    expect(gameNeedsPull({ status: "post", updatedAt: iso(2 * 3600_000) }, true, now)).toBe(false);
    expect(gameNeedsPull({ status: "post", updatedAt: iso(2 * 3600_000) }, false, now)).toBe(true);
    expect(gameNeedsPull({ status: "post", updatedAt: iso(60_000) }, true, now)).toBe(true);
  });
  it("still checks games that haven't started", () => expect(gameNeedsPull({ status: "pre", updatedAt: iso(1_000) }, false, now)).toBe(true));
});
