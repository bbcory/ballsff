import { describe, expect, it } from "vitest";
import { noPick, pickNow, pickOver, TWO_DANCE, TWO_DANCES, twoDancesOn } from "./dances";

describe("TWO ON TWO: the celebration he picks", () => {
  it("is off", () => expect(twoDancesOn()).toBe(false));
  it("there are five, each with its own word and its own move", () => {
    expect(TWO_DANCES).toHaveLength(5);
    expect(new Set(TWO_DANCES.map((d) => d[0])).size).toBe(5);
    expect(new Set(TWO_DANCES.map((d) => d[1])).size).toBe(5);
  });
  it("the end of the drive waits while the five stand there, and no longer when he picks nothing", () => {
    const p = noPick();
    expect(pickOver(p, 0)).toBe(true);
    p.since = 0;
    expect(pickOver(p, TWO_DANCE.asks - 0.1)).toBe(false);
    expect(pickOver(p, TWO_DANCE.asks)).toBe(true);
  });
  it("his pick is told to his man once, and looked at before the end comes", () => {
    const p = noPick();
    p.since = 0;
    expect(pickNow(p)).toBeNull();
    [p.move, p.at] = ["clFlex", 0];
    expect(pickNow(p)).toBe("clFlex");
    expect(pickNow(p)).toBeNull();
    // (Even past the time the five would have stood there.)
    expect(pickOver(p, TWO_DANCE.shown - 0.1)).toBe(false);
    expect(pickOver(p, TWO_DANCE.shown)).toBe(true);
  });
});
