import { describe, expect, it } from "vitest";

import { detailParts, isRealStall, settleBoard } from "../src/lib/event-feed-health";

const now = Date.parse("2026-11-27T12:00:00Z");

describe("event feed health", () => {
  it("a tournament still marked live two days after it ended is finished", () => {
    const [e] = settleBoard([{ id: "1", state: "in", start: "2026-11-18T10:00:00Z", end: "2026-11-24T05:00:00Z" }], now);
    expect(e!.state).toBe("post");
  });
  it("an event on its last day stays live", () => {
    const [e] = settleBoard([{ id: "1", state: "in", start: "2026-11-24T10:00:00Z", end: "2026-11-27T05:00:00Z" }], now);
    expect(e!.state).toBe("in");
  });
  it("reads detail keys", () => {
    expect(detailParts("detail:tennis:atp:713:")).toEqual({ board: "board:tennis:atp", eventId: "713" });
    expect(detailParts("ufc-fight:9")).toBeNull();
  });
  it("only a detail still live on its board counts as a stalled feed", () => {
    const boards = new Map([["board:tennis:atp", [
      { id: "old", state: "in", end: "2026-11-23T05:00:00Z" },
      { id: "live", state: "in", end: "2026-11-29T05:00:00Z" },
    ]]]);
    expect(isRealStall("detail:tennis:atp:old:", boards, now)).toBe(false);
    expect(isRealStall("detail:tennis:atp:gone:", boards, now)).toBe(false);
    expect(isRealStall("detail:tennis:atp:live:", boards, now)).toBe(true);
    expect(isRealStall("ufc-fight:9", boards, now)).toBe(true);
  });
});
