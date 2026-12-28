import { describe, expect, it } from "vitest";
import type { CareerSave, SeasonLine } from "./contract";
import { mainStory } from "./main-story";

const save = (...k: string[]) => ({ facts: k.map((x) => ({ k: x, s: 1, at: 1 })) }) as unknown as CareerSave;
const line = (stage: string, gp = 12) => ({ stage, gp }) as unknown as SeasonLine;

describe("the main story bar", () => {
  it("moves at story points only, and never back on the way", () => {
    const league = (ch: string, got: number) => ({ facts: [], tale: { notes: { "base.league": true, "base.season": JSON.stringify({ ch, got }) } } }) as unknown as CareerSave;
    const way = [
      mainStory(save(), [], "hs"),
      mainStory(save("commit"), [], "hs"),
      mainStory(save("commit"), [], "college"),
      mainStory(save("commit"), [line("college")], "college"),
      mainStory(save("commit", "declare"), [line("college")], "predraft"),
      mainStory(save(), [line("college")], "pro"),
      mainStory(league("chair", 3), [line("college")], "pro"),
      mainStory(league("name", 0), [line("college"), line("pro")], "pro"),
      mainStory(league("last", 2), [line("pro")], "retired"),
      mainStory(save("hof"), [], "retired"),
    ].map((x) => x.pct);
    expect(way).toEqual([0, 4, 5, 10, 10, 20, 28, 50, 100, 100]);
  });
  it("does not move with games played", () => {
    const at = (n: number) => mainStory(save(), Array.from({ length: n }, () => line("pro", 82)), "pro").pct;
    expect(at(1)).toBe(at(12));
  });
  it("stands still while he stays, and says why", () => {
    const two = mainStory(save(), [line("college"), line("college")], "college");
    const one = mainStory(save(), [line("college")], "college");
    expect(two).toEqual(one);
    expect(one.waits).toBe("The story goes on at the draft.");
  });
  it("is never a bare 0% in school: it names where he is and what it waits for", () => {
    const hs = mainStory(save(), [], "hs");
    expect([hs.chapter, hs.waits]).toEqual(["High school", "It moves when you sign with a college."]);
    expect(mainStory(save("commit"), [], "hs").waits).toBeUndefined();
    expect(mainStory(save("commit"), [], "college").chapter).toBe("College");
  });
  it("does not count a season he sat out whole", () => {
    expect(mainStory(save(), [line("college", 0)], "college").pct).toBe(5);
  });
});
