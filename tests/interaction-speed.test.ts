import { describe, expect, it } from "vitest";
import { addInteraction, contentShown, EMPTY_LOG, interactionLine, middleByKind, navKind, pushSlow, readInteractions, screenLabel, SLOW_MAX, type Interaction } from "@/lib/interaction-speed";

const rec = (over: Partial<Interaction>): Interaction => ({ kind: "screen", label: "/roster", ms: 100, at: "2026-12-14T00:00:00Z", ...over });

describe("whole-app speed log", () => {
  it("folds ids out of a screen address", () => {
    expect(screenLabel("/scores/14/7b1c2d3e-0000-4000-8000-123456789abc?tab=x")).toBe("/scores/:n/:id");
    expect(screenLabel("/")).toBe("/");
    expect(screenLabel("/live/player/nfl/4362628")).toBe("/live/player/nfl/:n");
  });

  it("names the kind of screen change", () => {
    expect(navKind({ back: true, fromTabBar: true, fromPath: "/roster", toPath: "/" })).toBe("back");
    expect(navKind({ back: false, fromTabBar: true, fromPath: "/", toPath: "/roster" })).toBe("tab");
    expect(navKind({ back: false, fromTabBar: false, fromPath: "/roster", toPath: "/live" })).toBe("section");
    expect(navKind({ back: false, fromTabBar: false, fromPath: "/roster", toPath: "/players" })).toBe("screen");
    expect(navKind({ back: false, fromTabBar: false, fromPath: "/live", toPath: "/live/abc" })).toBe("screen");
  });

  it("content is showing once no mounted query is on its first load", () => {
    expect(contentShown([])).toBe(true);
    expect(contentShown([{ status: "pending", fetchStatus: "fetching", observers: 1 }])).toBe(false);
    // Has data, re-checking in the background: the person is looking at content.
    expect(contentShown([{ status: "success", fetchStatus: "fetching", observers: 1 }])).toBe(true);
    // A prefetch nobody is showing does not hold the screen.
    expect(contentShown([{ status: "pending", fetchStatus: "fetching", observers: 0 }])).toBe(true);
    // Switched off (enabled: false) is not loading.
    expect(contentShown([{ status: "pending", fetchStatus: "idle", observers: 1 }])).toBe(true);
  });

  it("keeps the slowest, one row per screen or action", () => {
    let list: Interaction[] = [];
    list = pushSlow(list, rec({ ms: 300 }));
    list = pushSlow(list, rec({ ms: 200 }));
    expect(list).toHaveLength(1);
    expect(list[0]!.ms).toBe(300);
    list = pushSlow(list, rec({ ms: 900 }));
    expect(list[0]!.ms).toBe(900);
    list = pushSlow(list, rec({ kind: "back", ms: 50 }));
    expect(list.map((r) => r.kind)).toEqual(["screen", "back"]);
    for (let i = 0; i < 40; i += 1) list = pushSlow(list, rec({ label: `/s${i}`, ms: 1000 + i }));
    expect(list).toHaveLength(SLOW_MAX);
    expect(list[0]!.ms).toBe(1039);
    expect(list.every((r, i) => i === 0 || list[i - 1]!.ms >= r.ms)).toBe(true);
  });

  it("reads a saved log back safely", () => {
    expect(readInteractions(null)).toEqual(EMPTY_LOG);
    expect(readInteractions("{bad")).toEqual(EMPTY_LOG);
    const log = addInteraction(EMPTY_LOG, rec({ ms: 420 }));
    const back = readInteractions(JSON.stringify({ slow: [...log.slow, { kind: "nope", label: 1 }], recent: log.recent }));
    expect(back.slow).toHaveLength(1);
    expect(back.recent[0]!.ms).toBe(420);
  });

  it("gives a middle time per kind and a readable row", () => {
    const recent = [rec({ ms: 100 }), rec({ ms: 300 }), rec({ ms: 200 }), rec({ kind: "save", label: "Lineup save", ms: 800 }), rec({ kind: "save", label: "Lineup save", ms: 9000, ok: false })];
    expect(middleByKind(recent)).toEqual([{ kind: "screen", ms: 200, count: 3 }, { kind: "save", ms: 800, count: 1 }]);
    expect(interactionLine(rec({ kind: "back", ms: 40, instant: true }))).toBe("back /roster 0.04s (from memory)");
    expect(interactionLine(rec({ ms: 1234, routeMs: 20 }))).toBe("open /roster 1.23s (route 0.02s)");
    expect(interactionLine(rec({ kind: "save", label: "Lineup save", ms: 800, ok: false, on: "/roster" }))).toBe("save Lineup save 0.80s (failed, on /roster)");
  });
});

import { addLiveLag, EMPTY_LIVE, LIVE_LAG_MAX, liveLagLine, liveLagSummary, readLiveLag } from "@/lib/interaction-speed";

describe("live delay log", () => {
  const at = "2026-12-14T00:00:00Z";
  it("keeps the newest readings per kind and reads them back safely", () => {
    let log = EMPTY_LIVE;
    for (let i = 0; i < LIVE_LAG_MAX + 5; i += 1) log = addLiveLag(log, "play", { sourceMs: 1000 + i, deliveryMs: 300, at });
    expect(log.play).toHaveLength(LIVE_LAG_MAX);
    expect(log.play[0]!.sourceMs).toBe(1000 + LIVE_LAG_MAX + 4);
    expect(readLiveLag(JSON.stringify(log)).play).toHaveLength(LIVE_LAG_MAX);
    expect(readLiveLag("nope")).toEqual(EMPTY_LIVE);
    expect(readLiveLag(JSON.stringify({ play: [{ at, sourceMs: "x" }], score: 4 }))).toEqual(EMPTY_LIVE);
  });
  it("summarises the middle and the worst", () => {
    let log = EMPTY_LIVE;
    for (const ms of [4000, 6000, 14000]) log = addLiveLag(log, "play", { sourceMs: ms, deliveryMs: 400, at });
    log = addLiveLag(log, "score", { sourceMs: null, deliveryMs: 700, at });
    const rows = liveLagSummary(log);
    expect(rows.map((r) => r.kind)).toEqual(["play", "score"]);
    expect(liveLagLine(rows[0]!)).toBe("plays 6.0s behind (ours 0.4s, worst 14.0s, 3 seen)");
    expect(liveLagLine(rows[1]!)).toBe("scores 0.7s behind (worst 0.7s, 1 seen)");
  });
});

