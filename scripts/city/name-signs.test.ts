import { describe, expect, it } from "vitest";
import { NAME_SIGNS, signBoxes } from "./name-signs";
import { place, tailRoom } from "./speech";

describe("speech keeps off the boards that name a street", () => {
  // (A flat picture of them: ten pixels a foot, the screen 402 wide.)
  const screen = (x: number, y: number) => (Math.abs(x) <= 20 ? ([201 + x * 10, 500 - y * 10] as const) : null);
  it("gives the room of every board in sight, and none out of it", () => {
    expect(signBoxes("coral", screen)).toEqual([[111, 384, 291, 405]]);
    expect(signBoxes("field", () => null)).toEqual([]);
    for (const signs of Object.values(NAME_SIGNS)) for (const [x0, x1, y0, y1] of signs) expect(x1 > x0 && y1 > y0).toBe(true);
  });
  it("moves what would lie on one", () => {
    const sign = signBoxes("coral", screen)[0]!;
    const no = [[180, 420, 222, 560], [180, 470, 222, 560]] as const;
    const lies = (w: number, h: number) => {
      const at = place({ mouth: [260, 440], head: 428, signs: 380, w, h, W: 402, H: 874, no, boards: [sign] });
      return at.x < sign[2] && at.x + w > sign[0] && at.y < sign[3] && at.y + h > sign[1];
    };
    expect(lies(60, 40)).toBe(false);
    // (A full bubble too: it goes over the board when there is no room under or beside it.)
    expect(lies(240, 100)).toBe(false);
  });
  it("stops a tail short of a board under the bubble", () => {
    const board = [111, 291, 384, 405] as const;
    expect(tailRoom([board], 260, 277)).toBe(14);
    expect(tailRoom([board], 260, 420)).toBe(Infinity);
    expect(tailRoom([board], 20, 277)).toBe(Infinity);
  });
});
