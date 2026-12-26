import { describe, expect, it } from "vitest";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { footballNext } from "./football-side";

const [a, b, c] = FOOTBALL_TEAMS.map((t) => t.id) as [string, string, string];
describe("football's first button", () => {
  it("starts with the easiest, plays a loss again, and goes on after a win", () => {
    expect(footballNext("", {})).toEqual({ id: a, why: "Start with" });
    expect(footballNext(a, { [a]: [0, 2] })).toEqual({ id: a, why: "Last time you played" });
    expect(footballNext(a, { [a]: [1, 0] })).toEqual({ id: b, why: "Next up" });
    expect(footballNext(a, { [a]: [1, 0], [b]: [1, 0] })).toEqual({ id: c, why: "Next up" });
  });
  it("stays with the last team when nobody is left above it", () => {
    const last = FOOTBALL_TEAMS.at(-1)!.id;
    expect(footballNext(last, { [last]: [3, 0] })).toEqual({ id: last, why: "Last time you played" });
  });
});
