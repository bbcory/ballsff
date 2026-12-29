import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../depth";
import { newSave, rosterOf } from "../season";
import { PASS_PLAYS } from "./design";
import { COVERED, PlaySim } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
/** The odds for every man, with a corner `off` yards from where the ball would come down. */
const odds = (covered: boolean, off: number) => {
  const sim = new PlaySim({
    off: side(6),
    def: side(11),
    play: PASS_PLAYS[0]!,
    look: "zone",
    los: 30,
    rng: makeRng(3),
    ...(covered ? { covered: true } : {}),
  });
  const s = sim as unknown as {
    catchOdds(
      r: unknown,
      d: unknown,
      dR: number,
      dD: number,
      depth: number,
      kind: string,
      help: number,
    ): { p: number };
  };
  const r = sim.targets[0]!;
  const d = sim.ents.find((e) => e.side === "d" && e.p.p === "CB")!;
  return s.catchOdds(r, d, 0.3, off, 8, "touch", 0).p;
};

describe("a man on the ball (career)", () => {
  it("holds the catch to the cap", () => {
    expect(odds(true, 1.5)).toBeLessThanOrEqual(COVERED.most);
    expect(odds(false, 1.5)).toBeGreaterThan(COVERED.most);
  });
  it("leaves an open man as he was", () => {
    expect(odds(true, 2.5)).toBe(odds(false, 2.5));
  });
});
