import { describe, expect, it } from "vitest";
import { HALL_MORE, hallMore, hofVote } from "./math";

describe("the basketball Hall's bar for new careers", () => {
  it("is asked only of a career whose world says so", () => {
    expect(hallMore({ hall: true })).toBe(HALL_MORE);
    expect(hallMore({ seed: 1 })).toBe(0);
  });
  it("keeps out a good score that got in before, and lets a great one in", () => {
    expect(hofVote(100, 1, 0.5).inn).toBe(true);
    expect(hofVote(100 - HALL_MORE, 1, 0.5).inn).toBe(false);
    expect(hofVote(200 - HALL_MORE, 1, 0.5).inn).toBe(true);
  });
});
