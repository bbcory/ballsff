import { expect, test } from "vitest";
import { many } from "./many";

test("one of a thing has the word for one", () => {
  expect([many(1, "yard"), many(2, "yard"), many(0, "year"), many(1, "catch", "catches"), many(3, "catch", "catches")]).toEqual(["1 yard", "2 yards", "0 years", "1 catch", "3 catches"]);
});
