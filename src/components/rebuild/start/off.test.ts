import { describe, expect, it } from "vitest";
import { START_SCENE, startShows } from ".";

describe("the start scene's off switch", () => {
  it("is on: the start that costs no loading time is measured, and every door opens", () => expect(START_SCENE).toBe(true));
  it("off: no door shows it, whatever the look", () => {
    expect([startShows(false, true), startShows(false, false)]).toEqual([false, false]);
  });
  it("on: only in the new look", () => {
    expect([startShows(true, true), startShows(true, false)]).toEqual([true, false]);
  });
});
