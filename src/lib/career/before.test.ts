import { describe, expect, it } from "vitest";
import { beforeBeats, NUMBER_ASK, type Before } from "./before";
import type { CareerSave } from "./contract";

const old: Before = { name: "Marcus Hale", num: "7", hung: "Portland Trail Blazers", hof: true };
const save = (before?: Before, num = "7") => ({ storyMode: "full", player: { num }, story: { step: 3, queue: [] }, ...(before ? { before } : {}) }) as unknown as CareerSave;
const ids = (s: CareerSave) => s.story.queue.map((q) => q.id);

describe("the man before him", () => {
  it("says nothing where there was none", () => {
    const s = save();
    expect(beforeBeats(s, { stage: "hs", when: "", team: null })).toBe(s);
  });
  it("is named at school for the same number, once", () => {
    const one = beforeBeats(save(old), { stage: "hs", when: "", team: null });
    expect(ids(one)).toEqual(["before.school"]);
    expect(beforeBeats(one, { stage: "hs", when: "", team: null })).toBe(one);
    expect(ids(beforeBeats(save(old, "8"), { stage: "hs", when: "", team: null }))).toEqual([]);
  });
  it("speaks of him on a big night and offers his number at his club", () => {
    expect(ids(beforeBeats(save(old), { stage: "pro", when: "", team: "Portland Trail Blazers" }, true))).toEqual(["before.night", NUMBER_ASK]);
    expect(ids(beforeBeats(save(old), { stage: "pro", when: "", team: "Boston Celtics" }))).toEqual([]);
  });
  it("keeps the grown-ups quiet about a man the Hall didn't take", () => {
    expect(ids(beforeBeats(save({ ...old, hof: false }), { stage: "pro", when: "", team: "Portland Trail Blazers" }, true))).toEqual([]);
  });
});
