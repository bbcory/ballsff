import { describe, expect, it } from "vitest";
import { joinReason, joinTarget, liveElsewhere, pollMs, type LeagueDraftInfo } from "../src/lib/draft-join";

const T = Date.parse("2026-11-14T23:00:00Z");
const lg = (o: Partial<LeagueDraftInfo>): LeagueDraftInfo => ({ leagueId: "a", name: "A", sport: "nfl", scheduledAt: null, status: null, draftKey: null, ...o });
const none = () => false;

describe("pulling people into their league's draft room", () => {
  it("wants you in when the draft time comes, until 45 minutes after", () => {
    const l = lg({ scheduledAt: new Date(T).toISOString() });
    expect(joinReason(l, T - 1000)).toBeNull();
    expect(joinReason(l, T)).toBe("time");
    expect(joinReason(l, T + 44 * 60_000)).toBe("time");
    expect(joinReason(l, T + 46 * 60_000)).toBeNull();
  });

  it("wants you in whenever the draft is live or paused, never once it's done", () => {
    expect(joinReason(lg({ status: "live" }), T)).toBe("live");
    expect(joinReason(lg({ status: "paused" }), T)).toBe("live");
    expect(joinReason(lg({ status: "complete", scheduledAt: new Date(T).toISOString() }), T)).toBeNull();
  });

  it("picks the right league — not the one you happen to be looking at", () => {
    const other = lg({ leagueId: "other", name: "Other" });
    const draft = lg({ leagueId: "dyn", name: "Dynasty", scheduledAt: new Date(T).toISOString() });
    expect(joinTarget([other, draft], T + 1000, { inRoomFor: null, seen: none })?.league.leagueId).toBe("dyn");
  });

  it("puts live drafts ahead of scheduled ones and skips the room you're already in", () => {
    const sched = lg({ leagueId: "s", scheduledAt: new Date(T).toISOString() });
    const live = lg({ leagueId: "l", status: "live", draftKey: "d1" });
    expect(joinTarget([sched, live], T, { inRoomFor: null, seen: none })?.league.leagueId).toBe("l");
    expect(joinTarget([sched, live], T, { inRoomFor: "l", seen: none })?.league.leagueId).toBe("s");
  });

  it("pulls once for the time and once more when it actually goes live", () => {
    const seen = new Set<string>();
    const at = new Date(T).toISOString();
    const first = joinTarget([lg({ scheduledAt: at })], T, { inRoomFor: null, seen: (k) => seen.has(k) });
    expect(first?.reason).toBe("time");
    seen.add(first!.key);
    expect(joinTarget([lg({ scheduledAt: at })], T + 60_000, { inRoomFor: null, seen: (k) => seen.has(k) })).toBeNull();
    const started = joinTarget([lg({ scheduledAt: at, status: "live", draftKey: "d9" })], T + 120_000, { inRoomFor: null, seen: (k) => seen.has(k) });
    expect(started?.reason).toBe("live");
  });

  it("lists live drafts you're not in and checks often only when it matters", () => {
    const live = lg({ leagueId: "l", status: "live" });
    expect(liveElsewhere([live], T, null).map((l) => l.leagueId)).toEqual(["l"]);
    expect(liveElsewhere([live], T, "l")).toEqual([]);
    expect(pollMs([lg({ scheduledAt: new Date(T + 2 * 60_000).toISOString() })], T)).toBe(5_000);
    expect(pollMs([lg({ scheduledAt: new Date(T + 10 * 60_000).toISOString() })], T)).toBe(60_000);
    expect(pollMs([live], T)).toBe(5_000);
  });
});
