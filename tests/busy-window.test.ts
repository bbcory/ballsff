import { describe, expect, it } from "vitest";
import { nflBusyWindow } from "../src/lib/busy-window";

describe("NFL busy window (Eastern)", () => {
  const at = (iso: string) => nflBusyWindow(Date.parse(iso));
  it("covers Sunday from noon and the night games", () => {
    expect(at("2026-12-06T17:00:00Z")).toBe(true); // Sun 12:00 ET
    expect(at("2026-12-06T20:54:00Z")).toBe(true); // Sun 3:54 PM ET
    expect(at("2026-12-07T04:30:00Z")).toBe(true); // Sun 11:30 PM ET
    expect(at("2026-12-08T01:30:00Z")).toBe(true); // Mon 8:30 PM ET
    expect(at("2026-12-08T05:30:00Z")).toBe(true); // Tue 12:30 AM ET, Monday's game running late
    expect(at("2026-12-11T01:30:00Z")).toBe(true); // Thu 8:30 PM ET
  });
  it("leaves the rest of the week alone", () => {
    expect(at("2026-12-06T11:00:00Z")).toBe(false); // Sun 6:00 AM ET
    expect(at("2026-12-07T15:00:00Z")).toBe(false); // Mon 10:00 AM ET
    expect(at("2026-12-09T20:00:00Z")).toBe(false); // Wed 3:00 PM ET
    expect(at("2026-12-08T07:00:00Z")).toBe(false); // Tue 2:00 AM ET
  });
});

import { inLeague } from "../src/lib/notify-burst";
describe("notification links that name their league", () => {
  it("adds the league marker without breaking the link", () => {
    const id = "11111111-2222-4333-8444-555555555555";
    expect(inLeague("/war-room", id)).toBe(`/war-room?pl=${id}`);
    expect(inLeague("/trades?tab=deals", id)).toBe(`/trades?tab=deals&pl=${id}`);
    expect(inLeague(`/draft?league=${id}`, id)).toBe(`/draft?league=${id}`);
    expect(inLeague(`/scores?pl=${id}`, id)).toBe(`/scores?pl=${id}`);
    expect(inLeague("/playoffs", null)).toBe("/playoffs");
  });
});
