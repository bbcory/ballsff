import { describe, expect, it } from "vitest";
import { judge, mayLose, streakWord, wayBack, type Standing } from "./hard-truths";

const run = (k: string, n: number, s = 2030) => Array.from({ length: n }, () => ({ k, s }));

describe("a run of games", () => {
  it("is spoken of from the fourth, once a run and twice a season", () => {
    const facts = run("game.loss", 3);
    expect(streakWord(facts, undefined, "Mom")).toBeNull();
    facts.push(...run("game.loss", 1));
    const first = streakWord(facts, undefined, "Mom")!;
    expect(first.line).toMatch(/four|Four/);
    expect(streakWord([...facts, ...run("game.loss", 2)], first.said, "Mom")).toBeNull();
    const more = [...facts, ...run("game.win", 4)];
    const second = streakWord(more, first.said, "Mom")!;
    expect(second.said.said).toBe(2);
    expect(streakWord([...more, ...run("game.loss", 5)], second.said, "Mom")).toBeNull();
    expect(streakWord([...more, ...run("game.loss", 4, 2031)], second.said, "Mom")!.said.said).toBe(1);
  });
  it("does not reach into last season", () => {
    expect(streakWord([...run("game.loss", 3, 2029), ...run("game.loss", 1, 2030)], undefined, "Dad")).toBeNull();
  });
});

describe("keeping his place", () => {
  it("warns first, then lets him go, and a good season wipes it", () => {
    let st: Standing = {};
    const seen: string[] = [];
    for (let year = 1; year <= 6; year++) {
      const out = judge(st, true, year, false);
      st = out.st;
      seen.push(out.verdict);
    }
    expect(seen.indexOf("warn")).toBe(2);
    expect(seen.indexOf("out")).toBe(3);
    // (Never a second time.)
    expect(judge({ quiet: 9, looked: true, outs: 1 }, true, 12, false).verdict).toBe("safe");
    const many = Array.from({ length: 1000 }, (_, i) => mayLose(i)).filter(Boolean).length;
    expect(many).toBeGreaterThan(250);
    expect(many).toBeLessThan(350);
    expect([st.outs, st.gone]).toEqual([1, true]);
    expect(judge({ quiet: 3, looked: true }, false, 6, false).st).toEqual({});
  });
  it("leaves a big fresh deal alone", () => {
    expect(judge({ quiet: 3, looked: true }, true, 6, true).verdict).toBe("safe");
  });
  it("always gives the first way back, and not always the next", () => {
    expect(wayBack(1, 33, 60, 0.99)).toBe(true);
    expect(wayBack(2, 28, 66, 0.99)).toBe(true);
    expect(wayBack(2, 31, 66, 0.99)).toBe(false);
    expect(wayBack(2, 31, 72, 0.3)).toBe(true);
  });
});
