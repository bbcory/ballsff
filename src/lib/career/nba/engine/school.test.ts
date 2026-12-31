import { describe, expect, it } from "vitest";
import { NGameSim } from "@/lib/rebuild/nba/engine";
import { BX } from "@/lib/rebuild/nba/types";
import { boxOf, schoolRules, sidesOf } from "../world/sim";
import { CareerGame } from "./game";
import { askFor } from "./made-up";

/** Every man's line over many games of a level. */
function games(level: "hs" | "college" | "pro", five: boolean, n = 300) {
  const fouls: number[] = [];
  let extra = 0, points = 0;
  for (let i = 0; i < n; i++) {
    const { box, eng } = boxOf(askFor("sim", 100 + i, { level, ...(five ? { five: true as const } : {}) }));
    for (const s of eng!.sides) for (const row of s.st) fouls.push(row[BX.pf]!);
    points += box.hs + box.as;
    if (box.ot) (extra++, expect(eng!.ot).toBe(five && level === "hs" ? 240 : undefined));
  }
  return { most: Math.max(...fouls), extra, points: points / n };
}

describe("school rules", () => {
  it("five fouls put a man out in school, six in the pros and in a game asked for before", () => {
    for (const level of ["hs", "college"] as const) {
      expect(games(level, true).most).toBe(5);
      expect(games(level, false).most).toBe(6);
    }
    expect(games("pro", false).most).toBe(6);
  });
  it("changes little else: the points stay where they were", () => {
    for (const level of ["hs", "college"] as const) expect(Math.abs(games(level, true).points - games(level, false).points)).toBeLessThan(2);
  });
  it("is only asked of the engine by level", () => {
    expect(schoolRules(askFor("sim", 1, { level: "hs", five: true }))).toEqual({ foulOut: 5, ot: 240 });
    expect(schoolRules(askFor("sim", 1, { level: "college", five: true }))).toEqual({ foulOut: 5 });
    expect(schoolRules(askFor("sim", 1, { level: "college" }))).toEqual({});
    expect("foulOut" in new NGameSim(sidesOf(askFor("sim", 1)).h, sidesOf(askFor("sim", 1)).w, 1)).toBe(false);
  });
  it("is played by hand under the same rules", () => {
    const g = new CareerGame(askFor("full", 7, { level: "college", five: true }), { arcade: true, sharp: true, shifts: true });
    expect(g.carry()).toBe(true);
    expect(g.hoop!.career?.foulOut).toBe(5);
  });
});
