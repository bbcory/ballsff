import { describe, expect, it } from "vitest";
import type { CareerSave, SeasonLine } from "./contract";
import { mainStory } from "./main-story";

const save = (...k: string[]) => ({ facts: k.map((x) => ({ k: x, s: 1, at: 1 })) }) as unknown as CareerSave;
const line = (stage: string, gp = 12) => ({ stage, gp }) as unknown as SeasonLine;

describe("the main story bar", () => {
  it("moves at story points only, and never back on the way", () => {
    const way = [
      mainStory(save(), [], "hs"),
      mainStory(save("commit"), [], "hs"),
      mainStory(save("commit"), [], "college"),
      mainStory(save("commit"), [line("college")], "college"),
      mainStory(save("commit", "declare"), [line("college")], "predraft"),
      mainStory(save(), [line("college")], "pro"),
      mainStory(save(), [line("college"), line("pro")], "pro"),
      mainStory(save(), Array.from({ length: 20 }, () => line("pro")), "pro"),
      mainStory(save(), [], "retired"),
      mainStory(save("hof"), [], "retired"),
    ].map((x) => x.pct);
    expect(way).toEqual([0, 4, 5, 10, 10, 25, 30, 80, 90, 100]);
  });
  it("stands still while he stays, and says why", () => {
    const two = mainStory(save(), [line("college"), line("college")], "college");
    const one = mainStory(save(), [line("college")], "college");
    expect(two).toEqual(one);
    expect(one.waits).toBe("The story goes on at the draft.");
  });
  it("does not count a season he sat out whole", () => {
    expect(mainStory(save(), [line("college", 0)], "college").pct).toBe(5);
  });
});
