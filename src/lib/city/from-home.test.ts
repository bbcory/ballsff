import { describe, expect, it } from "vitest";
import { fromHome } from "./from-home";
import { SAYS_MAX } from "./says";

type Save = Parameters<typeof fromHome>[0];
const save = (facts: { k: string; v?: number | string; t?: string }[], more: object = {}): Save =>
  ({ storyMode: "full", story: { cast: { parent: "Dad", friend: "Christopher Lindqvist" } }, facts: facts.map((f) => ({ ...f, s: 2025, at: 0 })), ...more }) as unknown as Save;

describe("what the parent says on Coral Street", () => {
  it("says nothing with no career, or with the story off", () => {
    expect(fromHome(null)).toBeNull();
    expect(fromHome(save([], { storyMode: "off" }))).toBeNull();
  });
  it("goes by the newest thing that happened", () => {
    expect(fromHome(save([{ k: "game.loss" }, { k: "game.win" }, { k: "stars", v: 4 }]))!.pass).toBe("Heard you won.");
    expect(fromHome(save([{ k: "game.win" }, { k: "commit", t: "Signed with Lakeside State" }]))!.tap).toContain("Lakeside State");
  });
  it("is the career's own parent and friend", () => {
    const h = fromHome(save([], { story: { cast: { parent: "Mom", friend: "Trey Okafor" } } }))!;
    expect([h.name, h.pass]).toEqual(["Mom", "Trey was by."]);
    expect(fromHome(save([], { tale: { people: { tay: { name: "Tay Brooks" } } } }))!.pass).toBe("Tay was by.");
  });
  it("fits the bubble", () => {
    const long = "Signed with North Carolina Agricultural and Technical";
    for (const k of ["game.win", "game.loss", "commit", "draft.pick", "draft.undrafted", "contract", "trade", "cut", "none"]) {
      const h = fromHome(save([{ k, v: 260, t: long }]))!;
      expect(h.pass.length).toBeLessThanOrEqual(SAYS_MAX.pass);
      expect(h.tap.length, k).toBeLessThanOrEqual(SAYS_MAX.tap);
    }
  });
});
