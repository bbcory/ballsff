import { describe, expect, it } from "vitest";
import { lineText } from "@/components/career/nfl/engine/game";
import { isBigPlay } from "@/components/rebuild/gameday/big-play";
import { statText } from "@/components/rebuild/gameday/final";
import { statLine } from "@/lib/career/nfl/world/run";
import { yds } from "./yards";

describe("one yard is a yd", () => {
  it("the word", () => expect([1, -1, 0, 2, 12].map(yds)).toEqual(["1 yd", "-1 yd", "0 yds", "2 yds", "12 yds"]));
  it("in his line after a game, on the final card and in the box score", () => {
    expect(lineText("RB", { car: 3, ryd: 1 })).toBe("3 car, 1 yd");
    expect(lineText("QB", { att: 2, cmp: 1, pyd: 1 })).toBe("1/2, 1 yd");
    expect(lineText("WR", { tgt: 2, rec: 1, recyd: 1, rectd: 1 })).toBe("1 rec on 2 targets, 1 yd, 1 TD");
    expect(statText({ rc: 1, wy: 1 } as never)).toBe("1 rec, 1 yd");
    expect(statLine({ car: 4, ryd: 1 })).toBe("4 car, 1 yd");
    expect(statLine({ car: 4, ryd: 11 })).toBe("4 car, 11 yds");
  });
});
describe("a knockout's word gives way to a big result", () => {
  it("a sack stands alone, a short run doesn't", () => {
    expect(isBigPlay({ kind: "sack", yards: -7 } as never)).toBe(true);
    expect(isBigPlay({ kind: "run", yards: 4 } as never)).toBe(false);
  });
});
