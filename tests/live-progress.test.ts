import { describe, expect, it } from "vitest";
import { clockSeconds, isBehind } from "../src/lib/live-progress";

const s = (status: string, period: number, clock: string, statusDetail = "") => ({ status, period, clock, statusDetail });

describe("clockSeconds", () => {
  it("reads every clock the feeds send", () => {
    expect(clockSeconds("6:09")).toBe(369);
    expect(clockSeconds("0.0")).toBe(0);
    expect(clockSeconds("24.3")).toBe(24.3);
    expect(clockSeconds("45'+2'")).toBe(47 * 60);
    expect(clockSeconds("67'")).toBe(67 * 60);
    expect(clockSeconds("")).toBeNaN();
  });
});

describe("isBehind", () => {
  it("catches the Monday night step back (6:02 then 6:09 in the 3rd)", () => {
    expect(isBehind("nfl", s("in", 3, "6:02"), s("in", 3, "6:09"))).toBe(true);
    expect(isBehind("nfl", s("in", 3, "6:09"), s("in", 3, "6:02"))).toBe(false);
  });
  it("lets the same moment through (the row still gets its check time)", () => {
    expect(isBehind("nfl", s("in", 3, "6:09"), s("in", 3, "6:09"))).toBe(false);
  });
  it("orders by period first, then status", () => {
    expect(isBehind("nba", s("in", 3, "11:40"), s("in", 2, "0.0"))).toBe(true);
    expect(isBehind("nba", s("in", 2, "0.0"), s("in", 3, "11:40"))).toBe(false);
    expect(isBehind("nfl", s("post", 4, "0:00"), s("in", 4, "0:12"))).toBe(true);
    expect(isBehind("nfl", s("in", 1, "15:00"), s("pre", 0, ""))).toBe(true);
    expect(isBehind("nfl", s("pre", 0, ""), s("in", 1, "14:55"))).toBe(false);
  });
  it("counts soccer's clock up", () => {
    expect(isBehind("soccer", s("in", 2, "67'"), s("in", 2, "64'"))).toBe(true);
    expect(isBehind("soccer", s("in", 2, "64'"), s("in", 2, "67'"))).toBe(false);
  });
  it("uses the half inning for baseball", () => {
    expect(isBehind("mlb", s("in", 5, "", "Bot 5th"), s("in", 5, "", "Top 5th"))).toBe(true);
    expect(isBehind("mlb", s("in", 5, "", "Top 5th"), s("in", 5, "", "Bot 5th"))).toBe(false);
    expect(isBehind("mlb", s("in", 5, "", "Top 5th"), s("in", 5, "", ""))).toBe(false);
  });
  it("never blocks when a clock can't be read", () => {
    expect(isBehind("nhl", s("in", 2, "??"), s("in", 2, "10:00"))).toBe(false);
  });
});
