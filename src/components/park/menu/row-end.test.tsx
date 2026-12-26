import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { rowBalls, RowEnd, rowWord, type Score } from "./row-end";

const wins = (n: number): Score[] => Array.from({ length: n }, (_, i) => [7, i % 6]);
describe("the end of a game at the Cage", () => {
  it("says how far the next best is, and calls only that a best", () => {
    expect([rowWord(2, 4, null), rowWord(4, 4, null), rowWord(5, 4, null), rowWord(1, 0, null), rowWord(2, 12, null)]).toEqual(["3 more for a new best", "One more for a new best", "New best", "New best", ""]);
    expect([rowWord(3, 4, [5, 7]), rowWord(4, 4, [5, 7]), rowWord(5, 4, [5, 7]), rowWord(1, 12, [5, 7]), rowWord(0, 4, [5, 7])]).toEqual(["1 short of your best", "Even with your best", "Your best streak", "", "2 short"]);
  });
  it("always shows the game just played, and never more balls than fit", () => {
    for (let best = 0; best < 20; best++)
      for (let n = 0; n < 20; n++) {
        if (n) {
          const b = rowBalls(wins(n), best, null);
          expect(b.length).toBeLessThanOrEqual(7);
          expect(b.filter((x) => x.points !== undefined).map((x) => x.text)).toEqual([`7-${(n - 1) % 6}`]);
          expect(b.some((x) => x.look === "goal")).toBe(n <= best);
        }
        const l = rowBalls(wins(n), best, [5, 7]);
        expect(l.length).toBeLessThanOrEqual(7);
        if (n) expect(l.at(-1)).toMatchObject({ text: "5-7", look: "ring", under: "Lost" });
      }
  });
  it("goes on with the next man after a win, and again after a loss", () => {
    const html = (lost: Score | null) => renderToStaticMarkup(<RowEnd won={wins(2)} lost={lost} best={4} onNext={() => undefined} onLeave={() => undefined} />);
    expect(html(null)).toContain('aria-label="Next man"');
    expect(html([5, 7])).toContain('aria-label="Again"');
  });
  it("tells what the man always does after a loss, and only then", () => {
    const html = (lost: Score | null) => renderToStaticMarkup(<RowEnd won={wins(3)} lost={lost} best={4} against="Jet" tells="Jet always goes right" onNext={() => undefined} onLeave={() => undefined} />);
    expect(html([5, 7])).toContain("Jet always goes right");
    expect(html([5, 7])).toContain("Lost to Jet");
    expect(html(null)).not.toContain("Jet always");
  });
  it("offers the one rematch and says what hangs on it, and never after a win", () => {
    const html = (lost: Score | null, again: boolean) => renderToStaticMarkup(<RowEnd won={wins(3)} lost={lost} best={4} again={again} onNext={() => undefined} onLeave={() => undefined} />);
    expect(html([5, 7], true)).toContain("Run it back. Win and it&#x27;s 4, lose and it&#x27;s over");
    expect(html([5, 7], true)).toContain(">Later<");
    expect(html([5, 7], false)).toContain(">Done<");
    expect(html([5, 7], false)).toContain('aria-label="Again"');
    expect(html(null, false)).toContain('aria-label="Next man"');
  });
});
