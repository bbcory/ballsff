import { describe, expect, it } from "vitest";
import { act, atMost, mark } from "../nba/tale/read";
import { PACK as HOOPS } from "../nba/tale";
import { SHARED } from "./shared";
import type { TaleNow } from "./types";

const now = (sport: "nba" | "nfl", stage: string, marks: string[] = []): TaleNow =>
  ({ save: { sport }, stage, step: 9, games: 5, tale: { marks: Object.fromEntries(marks.map((k) => [k, { at: 1 }])), seen: {}, people: {}, threads: {}, notes: {}, open: [], v: 1 } }) as unknown as TaleNow;
const said = (lines: { t: unknown; if?: (n: TaleNow) => boolean }[], n: TaleNow) => lines.filter((l) => l.if?.(n) ?? true).map((l) => String(l.t));

describe("the story, as it was settled when the three parts were joined", () => {
  it("a sport with its own reporter and kid in high school meets the shared ones in college", () => {
    for (const id of ["all.press.the-light", "all.kid.marker"]) {
      const m = SHARED.moments.find((x) => x.id === id)!;
      expect(m.stage).toEqual(["hs", "college"]);
      expect(m.if(now("nba", "hs"))).toBe(false);
      expect(m.if(now("nba", "college"))).toBe(true);
      expect(m.if(now("nfl", "hs"))).toBe(true);
      expect(m.if(now("nfl", "college"))).toBe(false);
    }
  });

  it("an ending looks back at two things at most, the heaviest first", () => {
    const ls = atMost(2, act("a", mark("a")), act("b", mark("b")), act("c", mark("c")), act("d"));
    expect(said(ls, now("nba", "pro", ["a", "b", "c"]))).toEqual(["a", "b"]);
    expect(said(ls, now("nba", "pro", ["c"]))).toEqual(["c", "d"]);
    expect(said(ls, now("nba", "pro"))).toEqual(["d"]);
    // (The two endings that had five: with every mark there, two are said.)
    for (const [id, word, marks] of [
      ["nba.bell.end-delivered", "You think about", ["said-nothing", "piled-on", "too-busy", "page-nine", "said-his-name"]],
      ["nba.tay.end-door", "You remember", ["said-youll-be-great", "missed-the-twelfth", "left-the-kitchen", "call-you-tomorrow", "exclamation-mark"]],
    ] as const) {
      const m = HOOPS.moments.find((x) => x.id === id)!;
      const back = m.lines.filter((l) => typeof l.t === "string" && l.t.startsWith(word));
      expect(back.length).toBe(5);
      expect(said(back, now("nba", "retired", [...marks])).length).toBe(2);
      expect(said(back, now("nba", "retired", [marks[4]])).length).toBe(1);
    }
  });

  it("his knee: he sits on a bench, and every line that looks back says bench", () => {
    const all = JSON.stringify(HOOPS.moments.map((m) => [m.lines, m.choices]), (_k, v) => (typeof v === "function" ? String(v) : v));
    expect(all).not.toMatch(/folding chair/);
    expect(all).toMatch(/on a bench under the basket/);
    expect(all).toMatch(/from this bench/);
    expect(all).toMatch(/a bench under a basket, and a day when you had a game tomorrow/);
  });
});
