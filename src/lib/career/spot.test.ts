import { expect, it } from "vitest";
import { spotFor, type CareerCard } from "./store";

const him = { name: "Somebody" } as CareerCard;
it("a new player never lands on somebody who is already there", () => {
  expect(spotFor([null, null, null], 0)).toBe(0);
  expect(spotFor([him, null, null], 0)).toBe(1);
  expect(spotFor([him, null, him], 2)).toBe(1);
  expect(spotFor([null, him, null], 2)).toBe(2);
  expect(spotFor([him, him, him], 1)).toBe(-1);
});
