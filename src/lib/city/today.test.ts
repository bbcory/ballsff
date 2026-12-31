import { describe, expect, it } from "vitest";
import { dayOf, doneToday, TODAY, TODAY_MAX, TODAY_PAYS, todayIn, todayLine } from "./today";

const all = [...TODAY.look, ...TODAY.play, ...TODAY.stop];

describe("today in Banner Bay", () => {
  it("twenty-three things, each said once, short enough for the board, and nothing about money but coins", () => {
    expect(all).toHaveLength(23);
    expect(new Set(all.map((x) => x.id)).size).toBe(23);
    expect(new Set(all.map((x) => x.t)).size).toBe(23);
    for (const x of all) {
      expect(x.t.length, x.t).toBeLessThanOrEqual(TODAY_MAX);
      expect(x.t).not.toMatch(/\b(bet|odds|wager|cash|dollar|buy|luck|chance|spin|win big)\b|\$/i);
      expect(x.t).not.toMatch(/—|;/);
    }
  });
  it("a day has one to look at, one to play and one to stop by, the same whoever asks", () => {
    for (let d = 20000; d < 20400; d++) {
      const b = todayIn(d);
      expect(b.things.map((x) => x.kind)).toEqual(["look", "play", "stop"]);
      expect(todayIn(d)).toEqual(b);
    }
    expect(todayIn(new Date(2026, 11, 27, 23, 59))).toEqual(todayIn(new Date(2026, 11, 27, 0, 1)));
    expect(dayOf(new Date(2026, 11, 28))).toBe(dayOf(new Date(2026, 11, 27)) + 1);
  });
  it("nothing comes two days running, and every one of them comes round", () => {
    const seen = new Set<string>();
    for (let d = 20000; d < 20056; d++) {
      const a = todayIn(d).things, b = todayIn(d + 1).things;
      for (let i = 0; i < 3; i++) expect(a[i]!.id).not.toBe(b[i]!.id);
      for (const x of a) seen.add(x.id);
    }
    expect(seen.size).toBe(23);
  });
  it("pays fixed numbers: once each, ten more for a win, fifteen for all three, and nothing is lost by a day missed", () => {
    // (A day whose game is at a court: the one a win pays more for.)
    const day = [20100, 20101, 20102, 20103, 20104, 20105, 20106].find((d) => todayIn(d).things[1].id.startsWith("played:"))!;
    const b = todayIn(day), [look, play, stop] = b.things.map((x) => x.id) as [string, string, string];
    expect(doneToday(b, [])).toMatchObject({ done: [false, false, false], coins: 0, left: 70 });
    expect(doneToday(b, [look, look, look]).coins).toBe(TODAY_PAYS.look);
    expect(doneToday(b, [play]).coins).toBe(25);
    expect(doneToday(b, [play], true).coins).toBe(35);
    // (A win without the day's game is somebody else's game.)
    expect(doneToday(b, [look], true).coins).toBe(10);
    expect(doneToday(b, [look, play, stop])).toMatchObject({ done: [true, true, true], coins: 60, left: 0, say: "That's the day. 60 BB Coins." });
    expect(doneToday(b, [look, play, stop], true).coins).toBe(70);
    // Yesterday's things do nothing today.
    expect(doneToday(todayIn(day + 1), [look, play, stop]).coins).toBe(0);
  });
  it("says what a line pays on the board", () => {
    expect(todayLine(TODAY.play[0]!)).toBe("Play a game at the Cage. 25, and 10 for a win");
    expect(todayLine(TODAY.look[0]!)).toBe("Hear what Renata has to say at the fish counter. 10");
  });
});
