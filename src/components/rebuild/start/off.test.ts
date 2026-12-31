import { describe, expect, it } from "vitest";
import { START_SCENE, startShows } from ".";

describe("the start scene's off switch", () => {
  it("is off until the quicker start is proven", () => expect(START_SCENE).toBe(false));
  it("off: no door shows it, whatever the look", () => {
    expect([startShows(false, true), startShows(false, false)]).toEqual([false, false]);
  });
  it("on: only in the new look", () => {
    expect([startShows(true, true), startShows(true, false)]).toEqual([true, false]);
  });
});
