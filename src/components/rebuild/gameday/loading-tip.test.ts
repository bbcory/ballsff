import { expect, it } from "vitest";
import { footballTips, hoopTips, sameOr, TIPS, tipFor } from "./loading-tip";

it("says the same through one wait, something else the next time", () => {
  const a = sameOr(0, ["football"], () => 1);
  expect(sameOr(4000, ["football"], () => 2)).toBe(a);
  expect(sameOr(4000, ["def"], () => 0)).toBe(TIPS.def[0]);
  expect(sameOr(60_000, ["def"], () => 0)).toBe(TIPS.def[0]);
  expect(sameOr(90_000, ["football"], () => 2)).toBe(TIPS.football[2]);
});

it("goes round all that fit, and only those", () => {
  const one = hoopTips({ men: 2, park: true, swipes: true });
  const seen = new Set(Array.from({ length: 40 }, (_, n) => tipFor(one, n)));
  expect(seen).toEqual(new Set([...TIPS.hoops, ...TIPS.swipes]));
});
it("no passing with nobody there, no swipes for whoever has buttons, the arc only three on three", () => {
  expect(hoopTips({ men: 2, park: true, swipes: false })).toEqual(["hoops"]);
  expect(hoopTips({ men: 6, park: true, swipes: true })).toContain("three");
  expect(hoopTips({ men: 10, park: true, swipes: true })).not.toContain("three");
  expect(hoopTips({ men: 10, park: false, swipes: false })).toEqual(["hoops", "mates"]);
});
it("short enough to read while it loads", () => {
  for (const l of Object.values(TIPS).flat()) expect(l.length).toBeLessThanOrEqual(90);
  expect(tipFor([], 3)).toBe("");
});
it("a career hears its own, and nobody else does", () => {
  expect(hoopTips({ men: 10, park: false, swipes: false, career: true })).toContain("hoopsCareer");
  expect(footballTips({ job: null, two: false })).toEqual(["football", "fire", "halves", "franchise"]);
  expect(footballTips({ job: "def", two: false })).toEqual(["def", "fire", "footballCareer"]);
  expect(footballTips({ job: null, two: true })).not.toContain("halves");
});
