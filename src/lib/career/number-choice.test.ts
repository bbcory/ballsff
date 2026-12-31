import { afterEach, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { freeNumbers, numberFact, numberIn, numberTodo } from "./number-choice";
import { fits } from "./numbers";
import { hisPlace } from "./his-place";

afterEach(() => forceArcade(false));

describe("another number", () => {
  it("offers free ones that fit, popular first in basketball, never 62", () => {
    const guard = freeNumbers("nba", "PG", "7", new Set(["0", "3"]));
    expect(guard.slice(0, 3)).toEqual(["1", "5", "11"]);
    // (All of them: whoever wants 99 finds it. 100 less the two taken, his own, 62 and 69.)
    expect(guard).toHaveLength(95);
    expect(guard).toContain("99");
    expect(guard).not.toContain("69");
    for (const pos of ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"] as const) {
      const list = freeNumbers("nfl", pos, "12", new Set());
      expect(list.length, pos).toBeGreaterThan(3);
      for (const n of list) expect(fits("nfl", pos, "pro", n), `${pos} ${n}`).toBe(true);
      expect(list).not.toContain("62");
    }
    expect(numberTodo("num", "nba", "PG", "7", new Set(), "Jo Ray")[0]!.note).toBe("Jo Ray wears 7 here, and isn't giving it up.");
  });
  it("a shirt already hanging keeps the number he wore", () => {
    const facts = [numberFact("7", "3", 2031)].map((f) => ({ ...f, s: 2031, at: 1 }));
    expect([numberIn(2030, "3", facts), numberIn(2031, "3", facts)]).toEqual(["7", "3"]);
    const line = (season: number) => ({ ab: "GS", team: "Golden State", stage: "pro" as const, season, gp: 10 });
    const room = hisPlace({ sport: "nba", first: "A", last: "V", num: "3", facts, history: [line(2030), line(2031)] as never, colors: () => null });
    expect(room.shirts.map((s) => s.num)).toEqual(["7", "3"]);
  });
});
