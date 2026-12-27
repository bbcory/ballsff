import { expect, it } from "vitest";
import { soonFill } from "./arcade-hud";
it("Park's ring round a button fills from nothing to full as the moment comes", () => {
  expect([soonFill(20, 20), soonFill(10, 20), soonFill(0, 20), soonFill(-3, 20), soonFill(0, 0)]).toEqual([0, 0.5, 1, 1, 1]);
});
