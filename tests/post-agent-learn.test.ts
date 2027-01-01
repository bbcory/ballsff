import { describe, expect, it } from "vitest";

import { addReading, chooseWording, mainIds, scorePosts, tasteFrom, unknownIds, type Measured, type Scored } from "../src/lib/post-agent-learn";
import { FUN_SLOTS, gapTo, planFun, rankFun, type Use } from "../src/lib/post-agent-rotation";
import { addDays, seeded } from "../src/lib/post-agent";
import { writeWithoutAi } from "../src/lib/post-agent-writer";

const NOW = Date.parse("2027-01-10T18:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const post = (template: string, views: number, watch: number, age = 3): Measured => ({ template, text: "", readings: { [age]: [views, watch] } });
const typical = Array.from({ length: 6 }, () => post("other", 200, 6));

describe("readings kept on a sent row", () => {
  it("keeps one per day of age, up to seven, and nothing TikTok hasn't reported", () => {
    expect(addReading(undefined, ago(0.5), NOW, 100, 5)).toBeNull();
    expect(addReading(undefined, ago(2), NOW, 0, 0)).toBeNull();
    expect(addReading(undefined, ago(2), NOW, 100, 5.126)).toEqual({ 2: [100, 5.13] });
    expect(addReading({ 2: [100, 5] }, ago(2), NOW, 150, 5)).toBeNull();
    expect(addReading({ 2: [100, 5] }, ago(30), NOW, 400, 6)).toEqual({ 2: [100, 5], 7: [400, 6] });
  });
});

describe("scores", () => {
  const score = (p: Measured) => scorePosts([...typical, p]).find((s) => s.template === p.template)!.score;
  it("counts watch time more than views", () => {
    expect(score(post("a", 200, 12))).toBeGreaterThan(score(post("a", 400, 6)));
    expect(score(post("a", 200, 6))).toBeCloseTo(0);
    expect(score(post("a", 100, 3))).toBeLessThan(0);
  });
  it("judges a video against others at the same age", () => {
    const young = Array.from({ length: 6 }, () => post("young", 50, 6, 1));
    const scored = scorePosts([...typical, ...young, post("a", 50, 6, 1)]);
    expect(scored.find((s) => s.template === "a")!.score).toBeCloseTo(0);
  });
  it("pulls a template with few posts toward the average", () => {
    const one = tasteFrom([{ template: "a", text: "", score: 1 }, ...Array.from({ length: 8 }, () => ({ template: "b", text: "", score: 0.6 }))]);
    expect(one.value["a"]!.score).toBeLessThan(one.value["b"]!.score);
  });
  it("says nothing until there is enough", () => {
    expect(tasteFrom([{ template: "a", text: "", score: 1 }]).value).toEqual({});
  });
});

const run = (n: number, taste?: Parameters<typeof planFun>[2]) => {
  const uses: Use[] = [];
  for (let i = 0; i < n; i++) {
    const day = addDays("2027-01-04", i);
    planFun(day, uses, taste).forEach((template, k) => uses.push({ day, slot: FUN_SLOTS[k]!, template }));
  }
  return uses;
};
const TASTE = { value: { "blind-rank": { score: 0.6, n: 6 }, "perfect-season": { score: 0.4, n: 6 }, "guess-the-player": { score: -0.6, n: 6 }, "fleece-or-fair": { score: -0.5, n: 6 } }, broken: new Set<string>() };

describe("picking by score", () => {
  it("is the old rotation when there are no numbers", () => {
    expect(run(14, tasteFrom([]))).toEqual(run(14));
  });
  it("gives the watched ones more turns, keeps everything days apart and still tries the rest", () => {
    const uses = run(42, TASTE);
    uses.forEach((u, i) => expect(gapTo(u.template, u.day, uses.filter((_, j) => j !== i)), `${u.day} ${u.template}`).toBeGreaterThanOrEqual(3));
    const count = (t: string) => uses.filter((u) => u.template === t).length;
    expect(count("blind-rank")).toBeGreaterThan(count("guess-the-player"));
    expect(count("perfect-season")).toBeGreaterThan(count("fleece-or-fair"));
    expect(count("stat-shock")).toBeGreaterThan(0);
    expect(count("guess-the-player")).toBeGreaterThan(0);
  });
  it("leaves one that failed its check for last", () => {
    expect(rankFun("2027-01-05", 11, [], { value: {}, broken: new Set(["power-12"]) }).at(-1)).toBe("power-12");
  });
});

describe("openings", () => {
  const posts: Scored[] = [
    ...Array.from({ length: 4 }, () => ({ template: "x", text: "Name him before clue 3. A QB.", score: 0.8 })),
    ...Array.from({ length: 4 }, () => ({ template: "x", text: "How fast can you get him? A QB.", score: -0.8 })),
  ];
  const options = ["Name him before clue 3.", "How fast can you get him?", "Got him on clue 1? Prove it."];
  it("favours the watched wording and still tries the unused one", () => {
    const rand = seeded(5);
    const got = Array.from({ length: 300 }, () => chooseWording(options, posts, rand));
    expect(got.filter((o) => o === options[0]).length).toBeGreaterThan(170);
    expect(got.filter((o) => o === options[2]).length).toBeGreaterThan(40);
    expect(got).not.toContain(options[1]);
  });
  it("leaves the draw alone without numbers", () => {
    expect(chooseWording(options, [], seeded(1))).toBeUndefined();
    expect(chooseWording(["a", "b"], posts, seeded(1))).toBeUndefined();
    const facts = { pos: "QB" };
    expect(writeWithoutAi("guess-the-player", facts, 3, () => undefined)).toEqual(writeWithoutAi("guess-the-player", facts, 3));
    expect(writeWithoutAi("guess-the-player", facts, 3, (xs) => xs[2])["caption"]).toContain("Got him on clue 1? Prove it.");
  });
});

describe("who a video is about", () => {
  it("is the first listed, or both sides of a pair", () => {
    expect(mainIds("stat-shock", ["a", "b"])).toEqual(["a"]);
    expect(mainIds("fleece-or-fair", ["a", "b"])).toEqual(["a", "b"]);
    expect(mainIds("random-week-bracket", ["a", "b", "c"])).toEqual(["a"]);
    expect(mainIds("perfect-season", undefined)).toEqual([]);
  });
  it("knows who most viewers know", () => {
    expect(unknownIds([{ id: "s", pos: "WR", posRank: 3 }, { id: "d", pos: "WR", posRank: 55 }, { id: "n", pos: "TE", posRank: null }])).toEqual(["d", "n"]);
  });
});
