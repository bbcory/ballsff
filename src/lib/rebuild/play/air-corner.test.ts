import { describe, expect, it } from "vitest";
import { ball, THUMBS } from "../../../../scripts/air/goals";

/** How many of 60 a good thumb catches, and where the corner is as the ball leaves the hand. */
const with_ = (level: number, thumb = THUMBS.good) => {
  let got = 0, picks = 0, ahead = 0;
  for (let n = 0; n < 60; n++) {
    let first = true;
    const s = ball(n, "covered", thumb, level, undefined, (s) => {
      if (first && s.free.ball) (first = false), (ahead += (s.cb!.y - s.wr.y) / 60);
    });
    if (s.end?.kind === "caught" || s.end?.kind === "saved") got++;
    if (s.end?.kind === "picked") picks++;
  }
  return { got, picks, ahead };
};
describe("the computer's corner", () => {
  const [easy, mid, best] = [with_(0.1), with_(0.5), with_(0.9)];
  it("isn't run past: he is on top of his man as the ball is thrown", () => {
    for (const c of [easy, mid, best]) expect(c.ahead).toBeGreaterThan(0.3);
  });
  it("takes more the better he is, and mostly by knocking it away", () => {
    expect(easy.got).toBeGreaterThan(mid.got);
    expect(mid.got).toBeGreaterThan(best.got);
    expect(easy.got).toBeGreaterThan(48);
    expect(best.got).toBeLessThan(42);
    expect(best.picks).toBeLessThan((60 - best.got) / 3);
  });
  it("a perfect press is worth it against the best one too", () => {
    expect(with_(0.9, THUMBS.perfect).got).toBeGreaterThan(best.got + 8);
  });
});
