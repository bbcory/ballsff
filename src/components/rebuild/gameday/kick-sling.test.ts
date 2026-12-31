import { expect, it } from "vitest";
import { slingOf } from "./kick-by-hand";

/** Where the end of the strip lies, from the ball: it hangs straight down, then it is turned. */
const end = (s: { long: number; turn: number }) => [-Math.sin(s.turn) * s.long, Math.cos(s.turn) * s.long];
it("the line goes up the field and opposite to the thumb, as far as it always did", () => {
  const [w, h, full] = [844, 390, 109];
  for (const [dx, dy] of [[0, full], [40, 90], [-70, 60], [0, 30], [20, 400]] as const) {
    const [x, y] = end(slingOf(dx, dy, full, w, h));
    expect(x).toBeCloseTo(-(dx / full) * 0.14 * w, 6);
    expect(y).toBeCloseTo(-(Math.min(dy, full) / full) * 0.34 * h, 6);
  }
});
