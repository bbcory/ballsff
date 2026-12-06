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
