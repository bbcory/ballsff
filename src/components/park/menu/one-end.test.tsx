import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { oneEndCues } from "@/components/rebuild/gameday/audio/one-end";
import { ONE } from "@/lib/park/football/one/go";
import { manOf } from "@/lib/park/today";
import { END } from "./go-end";
import { endWord, OneEnd } from "./one-end";

describe("the moment after the fourth ball", () => {
  it("has said everything within a second, and takes the next tap long before that", () => {
    expect(END.ball * (ONE.balls - 1) + 200).toBeLessThan(END.word + 100);
    expect(END.word + 500).toBeLessThanOrEqual(1050);
    expect(END.armed).toBeLessThan(350);
  });
  it("says how near it was, and only calls a best what is one", () => {
    expect(endWord(15, 14)).toBe("New best");
    expect(endWord(3, 0)).toBe("New best");
    expect(endWord(14, 14)).toBe("Even with your best");
    expect(endWord(11, 14)).toBe("3 short of your best");
    expect(endWord(9, 14)).toBe("5 short of your best");
    expect([endWord(17, 35), endWord(8, 14), endWord(0, 0)]).toEqual(["", "", ""]);
  });
  it("reads out the score once, with AGAIN and Done", () => {
    const html = renderToStaticMarkup(<OneEnd balls={[10, 0, 5, 4]} score={19} was={14} onAgain={() => undefined} onLeave={() => undefined} />);
    // (The word after the number is today's man's while he stands there, his own best after: which one depends on the day.)
    expect(html).toMatch(/aria-label="19 points\. [^"]+\."/);
    expect(html.match(/<button/g)).toHaveLength(2);
  });
  it("says under a zero what became of the ball, and only there", () => {
    const html = renderToStaticMarkup(<OneEnd balls={[10, 0, 0, 4]} kinds={["caught", "dropped", "picked", "saved"]} score={14} was={20} onAgain={() => undefined} onLeave={() => undefined} />);
    expect(html.match(/<small/g)).toHaveLength(2);
    expect(html).toContain(">Dropped<");
    expect(html).toContain(">Picked off<");
  });
  it("counts its balls close enough together to be heard as one climb", () => {
    let t = 10;
    const rates = [5, 5, 5, 5].map((p) => oneEndCues("ball", p, (t += END.ball / 1000))[0]!.rate!);
    expect(rates).toEqual([...rates].sort((a, b) => a - b));
    expect(new Set(rates).size).toBe(ONE.balls);
  });
  it("is about today's man while he stands there, and about his own best again once he is beaten", () => {
    const man = { man: { ...manOf(20000), n: "Overtime" }, num: 14, beaten: false, now: false };
    expect(endWord(15, 20, { ...man, now: true })).toBe("Overtime beaten");
    expect([endWord(14, 20, man), endWord(11, 20, man), endWord(2, 20, man)]).toEqual(["1 short of Overtime", "4 short of Overtime", ""]);
    expect(endWord(12, 9, man)).toBe("New best");
    expect(endWord(17, 20, { ...man, beaten: true })).toBe("3 short of your best");
  });
});
