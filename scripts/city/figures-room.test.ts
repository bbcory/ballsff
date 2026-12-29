import { describe, expect, it } from "vitest";
import { fill, roomFor } from "./figures";

describe("room in a crowd's shader", () => {
  it("comes in sixteens, so crowds of different sizes share one shader", () => {
    expect([0, 1, 5, 7, 16, 17].map(roomFor)).toEqual([16, 16, 16, 16, 16, 32]);
  });
  it("is filled to the end, and the same list is kept", () => {
    const list = [1, 2];
    expect(fill(list, 4, () => 0)).toBe(list);
    expect(list).toEqual([1, 2, 0, 0]);
  });
});
