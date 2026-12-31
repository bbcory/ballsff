import { expect, it } from "vitest";
import { flight } from "./fly";

const own = { left: 100, top: 200, width: 200, height: 200 };
it("begins exactly where it was on the page and ends in its own place", () => {
  const f = flight({ x: 260, y: 180, w: 150 }, own, 1, false);
  expect(f[0]!.transform).toBe("translate(60px, -120px) scale(0.75, 0.75)");
  expect(f.at(-1)!.transform).toBe("translate(0px, 0px) scale(1, 1)");
});
it("in something drawn bigger the way is shorter in its own measure", () => expect(flight({ x: 240, y: 340, w: 200 }, own, 2, false)[0]!.transform).toBe("translate(20px, 20px) scale(1, 1)"));
it("one that looks the other way turns round in the middle", () => expect(flight({ x: 200, y: 300, w: 200 }, own, 1, true)).toHaveLength(3));
