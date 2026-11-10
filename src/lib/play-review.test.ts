import { describe, expect, it } from "vitest";

import { isReviewStoppage, reviewedPlay, reviewHeadline, reviewTimeouts } from "./play-review";

const p = (sequence: number, text: string, playType = "", period = 4) => ({ sequence, period, playType, text });

describe("reviewTimeouts", () => {
  it("marks an official timeout as a review when the play before it was reviewed", () => {
    const plays = [
      p(10, "(6:30) J.Allen pass short right to K.Shakir for 9 yards. The Replay Official reviewed the pass completion ruling, and the play was REVERSED. J.Allen pass incomplete.", "Pass Incompletion"),
      p(11, "Official Timeout at 06:30.", "Official Timeout"),
      p(12, "(6:30) J.Cook up the middle for 3 yards", "Rush"),
    ];
    expect(reviewTimeouts(plays)).toEqual(new Map([[11, "reversed"]]));
  });

  it("reads the result from the play after, and a challenge that stands", () => {
    const plays = [
      p(20, "Official Timeout at 03:10.", "Official Timeout"),
      p(21, "MIN challenged the runner was down by contact ruling, and the play was Upheld. The ruling on the field stands. (Timeout #2 at 03:10.)", "Rush"),
    ];
    expect(reviewTimeouts(plays).get(20)).toBe("upheld");
  });

  it("leaves TV timeouts after a score alone", () => {
    const plays = [
      p(30, "T.Bass extra point is GOOD, Center-R.Ferguson, Holder-S.Martin.", "Extra Point Good"),
      p(31, "Official Timeout at 06:17.", "Official Timeout"),
      p(32, "T.Bass kicks 65 yards from BUF 35 to end zone, Touchback.", "Kickoff"),
    ];
    expect(reviewTimeouts(plays).size).toBe(0);
  });

  it("doesn't look across a period break or newest-first ordering trips it", () => {
    const plays = [
      p(41, "Official Timeout at 15:00.", "Official Timeout", 3),
      p(40, "The Replay Official reviewed the fumble ruling, and the play was REVERSED.", "Rush", 2),
    ];
    expect(reviewTimeouts(plays).size).toBe(0);
  });
});

describe("league-feed reviews and reviewed plays", () => {
  it("knows a stoppage that names a review", () => {
    expect(isReviewStoppage({ playType: "Video Review", text: "Video review — call reversed" })).toBe(true);
    expect(isReviewStoppage({ playType: "Stoppage", text: "Stoppage: icing" })).toBe(false);
    expect(isReviewStoppage({ playType: "Pass", text: "Pass for 12 yards, under review" })).toBe(false);
  });

  it("tags a real play whose call was reviewed", () => {
    expect(reviewedPlay({ text: "The Replay Official reviewed the pass completion ruling, and the play was REVERSED." })).toBe("reversed");
    expect(reviewedPlay({ text: "MIN challenged the catch ruling, and the play was Upheld." })).toBe("upheld");
    expect(reviewedPlay({ text: "J.Cook for 11 yards" })).toBeNull();
  });

  it("headlines", () => {
    expect(reviewHeadline("pending")).toBe("Play under review");
    expect(reviewHeadline("reversed")).toBe("Video review — call reversed");
    expect(reviewHeadline("upheld")).toBe("Video review — call stands");
  });
});
