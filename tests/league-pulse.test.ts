import { describe, expect, it } from "vitest";
import { standingLine } from "../src/lib/league-pulse";

const row = (id: string, wins: number, losses: number, ties = 0) => ({ id, wins, losses, ties });
const rows = [row("a", 10, 3), row("b", 8, 5), row("c", 7, 6), row("d", 7, 6), row("e", 6, 6, 1), row("f", 2, 11)];

describe("standings tile line", () => {
  it("says how far inside or outside the playoff line a team is", () => {
    expect(standingLine(rows, "a", 3)).toEqual({ record: "10-3", sub: "1st · in by 3 games", inField: true });
    expect(standingLine(rows, "c", 3)).toEqual({ record: "7-6", sub: "3rd · in on a tiebreaker", inField: true });
    expect(standingLine(rows, "d", 3)).toEqual({ record: "7-6", sub: "4th · out on a tiebreaker", inField: false });
    expect(standingLine(rows, "e", 3)).toEqual({ record: "6-6-1", sub: "5th · 0.5 games out", inField: false });
    expect(standingLine(rows, "b", 3)!.sub).toBe("2nd · in by 1 game");
  });
  it("falls back to place only without a playoff line, and hides before any games or for an unknown team", () => {
    expect(standingLine(rows, "f", 0)!.sub).toBe("6th of 6");
    expect(standingLine([row("a", 0, 0), row("b", 0, 0)], "a", 1)).toBeNull();
    expect(standingLine(rows, "zzz", 3)).toBeNull();
  });
});
