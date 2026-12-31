import { afterEach, describe, expect, it } from "vitest";
import { armFirstPlay, first, leaveFirstPlay, skipFirstPlay, stillTeaching, thumbMoved, WAIT_MOST, waitsForHim } from "./first-play";

afterEach(leaveFirstPlay);

describe("the first play waits", () => {
  it("never holds a game that was not armed", () => {
    expect(waitsForHim(0, true)).toBe(false);
    armFirstPlay(false);
    expect(waitsForHim(0, true)).toBe(false);
    expect(stillTeaching()).toBe(false);
  });
  it("holds from when he has the ball until his thumb moves, and never again", () => {
    armFirstPlay(true);
    expect(waitsForHim(0, false)).toBe(false);
    expect(waitsForHim(5000, true)).toBe(true);
    thumbMoved();
    expect(waitsForHim(5001, true)).toBe(false);
  });
  it("lets go by itself after twenty seconds of having the ball", () => {
    armFirstPlay(true);
    expect(waitsForHim(1000, true)).toBe(true);
    expect(waitsForHim(999 + WAIT_MOST, true)).toBe(true);
    expect(waitsForHim(1000 + WAIT_MOST, true)).toBe(false);
    expect(waitsForHim(1001, true)).toBe(false);
  });
  it("one tap ends the wait and the lessons", () => {
    armFirstPlay(true);
    skipFirstPlay();
    expect(waitsForHim(0, true)).toBe(false);
    expect(stillTeaching()).toBe(false);
  });
  it("teaches until both are done once, and is gone when the game is left", () => {
    armFirstPlay(true);
    first.moved = true;
    expect(stillTeaching()).toBe(true);
    first.threw = true;
    expect(stillTeaching()).toBe(false);
    leaveFirstPlay();
    armFirstPlay(false);
    expect(waitsForHim(0, true)).toBe(false);
  });
});
