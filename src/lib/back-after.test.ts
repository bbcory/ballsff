import { describe, expect, it } from "vitest";
import { agoWords, DAY, longAgo, newSince, STALE_GAME } from "./back-after";

const left = Date.parse("2027-01-04T20:00:00Z");
const weekOn = left + 7 * DAY;

describe("back after a week", () => {
  it("a game left a week ago no longer stops the screen; one left last night does", () => {
    expect(longAgo(left, STALE_GAME, weekOn)).toBe(true);
    expect(longAgo(left, STALE_GAME, left + DAY)).toBe(false);
  });
  it("a note says how old it is", () => expect([0, 1, 7, 21, 90].map((d) => agoWords(left, left + d * DAY))).toEqual(["today", "yesterday", "7 days ago", "3 weeks ago", "3 months ago"]));
  it("the career card counts only what came since he last opened it", () => {
    expect(newSince({ waiting: 3, queue: ["a", "b", "c"] }, ["a", "b"])).toBe(1);
    expect(newSince({ waiting: 2, queue: ["a", "b"] }, ["a", "b"])).toBe(0);
    expect(newSince({ waiting: 2 }, null)).toBe(2);
    expect(newSince({ waiting: 2 }, ["a", "b", "c"])).toBe(0);
  });
});
