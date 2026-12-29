import { describe, expect, it } from "vitest";

import { swipeNeeds, swipeProgress } from "./back-swipe";

describe("back swipe", () => {
  it("needs about half the screen, far more than a brush of the edge", () => {
    expect(swipeNeeds(390)).toBe(176);
    expect(swipeProgress(80, 390)).toBeLessThan(0.5);
    expect(swipeProgress(176, 390)).toBe(1);
  });
  it("is never more than a thumb can do on a wide screen, and sliding back takes it away", () => {
    expect(swipeNeeds(1180)).toBe(420);
    expect(swipeProgress(-30, 390)).toBe(0);
  });
});
