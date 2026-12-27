import { describe, expect, it } from "vitest";
import { LinkTally, tallyFor, tallyNow, tallyOver } from "./link-tally";

describe("how the line did", () => {
  it("counts each silence once, keeps the longest, and adds up the standing", () => {
    const t = new LinkTally();
    for (const silent of [100, 2500, 3200, 0, 1900, 2100]) t.tick({ silent, stood: 0.5, moves: 1, mended: 2 });
    for (const ms of [300, 100, 900]) t.pressed(ms);
    expect(t.words()).toBe("friend game: press 300 ms, worst 900 (3), quiet 2 (longest 3.2 s), stood 3.0 s, changed phones 1, put right 2");
    expect(new LinkTally().words()).toBe("friend game: no presses timed, quiet 0, stood 0.0 s, changed phones 0, put right 0");
  });
  it("is there only while its game is", () => {
    const a = new LinkTally(), b = new LinkTally();
    tallyFor(a);
    tallyFor(b);
    tallyOver(a);
    expect(tallyNow()).toBe(b);
    tallyOver(b);
    expect(tallyNow()).toBeNull();
  });
});
