import { expect, it } from "vitest";
import { billOf } from "./bill";
it("says who beat whom, the winner's points first, and nothing where they have never met", () => {
  expect([billOf([19, 21]), billOf([26, 22]), billOf(null), billOf([5, 5])]).toEqual(["They beat you 21 to 19.", "You beat them 26 to 22.", null, null]);
});
