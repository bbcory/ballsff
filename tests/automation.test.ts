import { describe, expect, it } from "vitest";

import { calibrate } from "@/lib/win-calibration";
import { gradeForecastCall, rateBefore, rateSince, summarizeCalls } from "@/lib/call-grades";
import { errorFingerprint, normalizeMessage, shouldReport } from "@/lib/client-errors";
import { mergeBaseline, projectionDrops } from "@/lib/projection-watch";

describe("win-chance calibration", () => {
  it("counts only finished matchups and weights each matchup once", () => {
    const pts = [
      // won from 70: three readings
      { key: "a", at: 1, pct: 70 }, { key: "a", at: 2, pct: 75 }, { key: "a", at: 3, pct: 72 }, { key: "a", at: 4, pct: 100 },
      // lost from 70: one reading
      { key: "b", at: 1, pct: 71 }, { key: "b", at: 2, pct: 0 },
      // not final yet
      { key: "c", at: 1, pct: 60 }, { key: "c", at: 2, pct: 65 },
    ];
    const r = calibrate(pts);
    expect(r.matchups).toBe(2);
    const b70 = r.buckets.find((b) => b.lo === 70)!;
    expect(b70.weight).toBe(2);
    expect(b70.actual).toBe(50);
    expect(r.openingHitRate).toBe(50);
    expect(r.brier).toBeGreaterThan(0.2);
  });

  it("returns empty report with no finished games", () => {
    const r = calibrate([{ key: "x", at: 1, pct: 40 }]);
    expect(r.matchups).toBe(0);
    expect(r.brier).toBeNull();
  });
});

describe("graded Lab calls", () => {
  const weekly = new Map([[1, 10], [2, 10], [3, 10], [5, 14], [6, 13], [7, 15], [8, 12]]);
  it("measures rates before and after the call, skipping byes", () => {
    expect(rateBefore(weekly, 5)).toBe(10);
    expect(rateSince(weekly, 5)).toEqual({ rate: 13.5, games: 4 });
  });

  it("grades each call type by its own rule", () => {
    const since = rateSince(weekly, 5);
    expect(gradeForecastCall("breakout", 10, since, 4)).toBe("hit");
    expect(gradeForecastCall("buy_low", 10, since, 4)).toBe("hit");
    expect(gradeForecastCall("sell_high", 10, since, 4)).toBe("miss");
    expect(gradeForecastCall("sell_high", 16, since, 4)).toBe("hit");
  });

  it("waits for games and voids calls the player never played out", () => {
    expect(gradeForecastCall("buy_low", 10, { rate: 12, games: 1 }, 2)).toBe("pending");
    expect(gradeForecastCall("buy_low", 10, { rate: 12, games: 2 }, 2)).toBe("pending");
    expect(gradeForecastCall("buy_low", 10, { rate: 12, games: 2 }, 5)).toBe("hit");
    expect(gradeForecastCall("buy_low", 10, { rate: null, games: 0 }, 6)).toBe("void");
  });

  it("summarizes hit rates per call, ignoring pending and void", () => {
    const s = summarizeCalls([
      { call: "buy_low", result: "hit" }, { call: "buy_low", result: "miss" }, { call: "buy_low", result: "pending" },
      { call: "sell_high", result: "void" },
    ]);
    expect(s.buy_low).toEqual({ call: "buy_low", hits: 1, graded: 2, pending: 1, hitRate: 50 });
    expect(s.sell_high.hitRate).toBeNull();
  });
});

describe("client error capture", () => {
  it("skips noise but keeps broken code downloads", () => {
    expect(shouldReport("ResizeObserver loop completed with undelivered notifications.")).toBe(false);
    expect(shouldReport("Script error.")).toBe(false);
    expect(shouldReport("Failed to fetch")).toBe(false);
    expect(shouldReport("Failed to fetch dynamically imported module: https://x/assets/a.js")).toBe(true);
    expect(shouldReport("x is undefined", "at chrome-extension://abc/content.js")).toBe(false);
    expect(shouldReport("Cannot read properties of undefined (reading 'week')")).toBe(true);
  });

  it("groups the same bug across ids and query strings", () => {
    expect(normalizeMessage("Player 12345 missing for f1d20746-4f05-4f58-b75b-8d45d309b832?x=1")).toBe("Player <n> missing for <id>");
    expect(errorFingerprint("boom", "/live/401772/box?tab=1")).toBe(errorFingerprint("boom", "/live/401999/box"));
  });
});

describe("projection-drop alerts", () => {
  it("flags sharp drops for players who opened as starters", () => {
    const base = { a: 15, b: 15, c: 6, d: 12, e: 14 };
    const now = new Map([["a", 8], ["b", 12], ["c", 1], ["d", 0], ["e", 9]]);
    const drops = projectionDrops(base, now);
    expect(drops.map((d) => d.id)).toEqual(["a", "e"]);
    expect(drops[0]).toEqual({ id: "a", before: 15, after: 8, pct: 47 });
  });

  it("keeps the opening baseline and adds late players", () => {
    expect(mergeBaseline({ a: 15 }, new Map([["a", 5], ["b", 9], ["c", 0]]))).toEqual({ a: 15, b: 9 });
  });
});
