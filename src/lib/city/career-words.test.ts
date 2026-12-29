import { describe, expect, it } from "vitest";
import { CAREER_VOICES, careerPairs, careerSays, lastNight, lastPage, type LastNight, type Told } from "./career-words";
import { SAYS_MAX, STREET_VOICES } from "./says";
import { NEWS_MAX } from "./newsstand";

const night = (o: Partial<LastNight> = {}): LastNight => ({ name: "Abernathy-Lee", sport: "nba", won: true, key: "nba:0:3", score: [112, 108], foe: "Washington Wizards", stage: "pro", stats: { pts: 31, reb: 4, ast: 2 }, ...o });
const bare = (l: LastNight, k: "score" | "foe") => {
  const out = { ...l };
  delete out[k];
  return out;
};
const save = (story: object, facts: string[] = []) => ({ sport: "nfl", slot: 1, player: { last: "Reyes" }, facts: facts.map((k) => ({ k, s: 1, at: 1 })), story }) as unknown as Parameters<typeof lastNight>[0];

describe("what the town says about his career", () => {
  it("has lines for everybody on the street but the parent, short enough for a phone", () => {
    expect([...CAREER_VOICES].sort()).toEqual(STREET_VOICES.map((v) => v.id).filter((id) => id !== "city-dad").sort());
    for (const id of CAREER_VOICES)
      for (const won of [true, false]) {
        const pairs = careerPairs(id, won);
        expect(pairs.length).toBeGreaterThanOrEqual(2);
        for (const how of [0, 1]) expect(pairs.some((p) => !p[how]!.includes("{s}"))).toBe(true);
        for (const [pass, tap] of pairs) {
          expect(pass.replace("{n}", "Abernathy-Lee").replace("{s}", "112-108").length).toBeLessThanOrEqual(SAYS_MAX.pass);
          expect(tap.replace(/\{n\}/g, "Abernathy-Lee").replace(/\{s\}/g, "112-108").length).toBeLessThanOrEqual(SAYS_MAX.tap);
        }
      }
  });
  it("says it once in passing and once on a tap, and again only after another game", () => {
    let told: Told = {};
    const ask = (l: LastNight, how: "pass" | "tap") => {
      const out = careerSays(l, "city-lou", how, told);
      told = out.told;
      return out.line;
    };
    const first = ask(night(), "pass");
    expect(first).not.toBe("");
    expect(ask(night(), "pass")).toBe("");
    expect(ask(night(), "tap")).not.toBe("");
    let was = first;
    for (let i = 4; i < 30; i++) {
      const line = ask(night({ key: `nba:0:${i}` }), "pass");
      expect(line).not.toBe(was);
      was = line;
    }
  });
  it("never leaves a hole where the save has no score, and says nothing with no game", () => {
    for (const id of CAREER_VOICES) {
      const { line } = careerSays(bare(night({ won: false }), "score"), id, "tap", {});
      expect(line).not.toBe("");
      expect(line).not.toMatch(/[{}]|undefined/);
    }
    expect(careerSays(null, "city-lou", "pass", {}).line).toBe("");
    expect(lastNight(save({}))).toBeNull();
  });
  it("reads the kept game, and an older career's win or loss without a score", () => {
    expect(lastNight(save({ last: { won: false, score: [10, 24], stats: {}, stage: "hs", at: 9 } }))).toMatchObject({ name: "Reyes", won: false, key: "nfl:1:9", score: [10, 24] });
    const old = lastNight(save({}, ["game.loss", "game.win", "award"]));
    expect(old).toMatchObject({ won: true, key: "nfl:1:f1" });
    expect(old!.score).toBeUndefined();
    expect(lastPage(old)).toBeNull();
  });
  it("prints a page with the real score, with or without the other team's name", () => {
    for (const l of [night(), bare(night(), "foe"), night({ sport: "nfl", won: false, score: [10, 24], stats: { pyd: 123, ptd: 1 } })]) {
      const page = lastPage(l)!;
      expect(page.head.length).toBeLessThanOrEqual(NEWS_MAX.head);
      expect(page.head + page.under).not.toMatch(/undefined|NaN/);
      expect(page.score).toBe(l.score![0] === 112 ? "112-108" : "24-10");
    }
  });
});
