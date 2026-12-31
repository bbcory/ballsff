import { expect, test } from "vitest";
import { lineBeforeSnap } from "./first-lines";

test("one line a snap: who he is, then SWAT, then PICK, then nothing", () => {
  const told = new Set<string>();
  const seen: (string | null)[] = [];
  for (let i = 0; i < 4; i++) {
    const k = lineBeforeSnap(told, true);
    seen.push(k);
    if (k) told.add(k);
  }
  expect(seen).toEqual(["you", "swat", "pick", null]);
});

test("a rusher is told who he is and nothing about the ball", () => {
  expect(lineBeforeSnap(new Set(), false)).toBe("you");
  expect(lineBeforeSnap(new Set(["you"]), false)).toBe(null);
});
