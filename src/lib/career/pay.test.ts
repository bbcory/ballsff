import { describe, expect, it } from "vitest";
import { CAREER_PAY, firstsOf } from "./pay";

describe("BB Points for career firsts", () => {
  it("a new career has none, a full one has them all", () => {
    expect(firstsOf([])).toEqual([]);
    expect(firstsOf([{ k: "commit", v: "Tennessee" }, { k: "draft.pick", v: 40 }, { k: "stage", v: "pro" }, { k: "roster.made" }, { k: "starter" }, { k: "allstar" }, { k: "title", v: "pro" }, { k: "mvp" }, { k: "hof", v: "in" }])).toEqual(CAREER_PAY.map((x) => x.k));
  });
  it("starting in college isn't starting in the pros, and a college title isn't a pro one", () => {
    expect(firstsOf([{ k: "commit" }, { k: "starter" }, { k: "title", v: "national" }])).toEqual(["signed"]);
    expect(firstsOf([{ k: "hof", v: "out" }])).toEqual([]);
  });
  it("stays small: they can't be checked", () => expect(CAREER_PAY.reduce((n, x) => n + x.amount, 0)).toBeLessThanOrEqual(400));
});
