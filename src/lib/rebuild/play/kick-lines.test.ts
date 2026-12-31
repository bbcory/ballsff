import { describe, expect, it } from "vitest";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import { BOARD, KICK_TALK, kickTalk, momentOf, SAY, type Moment } from "./kick-lines";

const kick = (k: Partial<Kick>): Kick => ({ kind: "fg", ours: true, good: true, togo: 0, yl: 70, far: 40, back: null, touchback: false, forWhat: null, q: 1, left: 500, text: "", ...k });
const all = Object.keys(SAY) as Moment[];

describe("kick lines", () => {
  it("is off until seen", () => expect(KICK_TALK.on).toBe(false));
  it("never says a line twice in a game, and goes quiet when a kind runs out", () => {
    const say = kickTalk(7), seen = new Set<string>();
    for (const m of all)
      for (let i = 0; i < SAY[m].length + 2; i++) {
        const w = say(m);
        expect(BOARD[m]).toContain(w.board);
        if (i >= SAY[m].length) expect(w.line).toBeNull();
        else {
          expect(seen.has(w.line!)).toBe(false);
          seen.add(w.line!);
        }
      }
  });
  it("has no line written twice, and none too long for three lines on a phone", () => {
    const lines = all.flatMap((m) => SAY[m]);
    expect(new Set(lines).size).toBe(lines.length);
    for (const l of lines) expect(l.length, l).toBeLessThanOrEqual(75);
  });
  it("knows which kick it was", () => {
    expect(momentOf(kick({ far: 52 }))).toBe("fg.long");
    expect(momentOf(kick({ forWhat: "win" }))).toBe("fg.win");
    expect(momentOf(kick({ good: false, far: 58 }))).toBe("fg.short");
    expect(momentOf(kick({ kind: "xp", good: false }))).toBe("xp.miss");
    expect(momentOf(kick({ kind: "punt", yl: 45, far: 45, back: null }))).toBe("punt.pin");
    expect(momentOf(kick({ kind: "punt", yl: 20, far: 40, back: 25 }))).toBe("ret.big");
    expect(momentOf(kick({ kind: "punt", yl: 20, far: 40 }))).toBe("punt.fair");
    expect(momentOf(kick({ kind: "ko", td: true, back: 99 }))).toBe("ret.td");
    expect(momentOf(kick({ kind: "ko", back: null }))).toBe("ko.out");
    expect(momentOf(kick({ kind: "ko", onside: "got" }))).toBe("onside.got");
  });
});
