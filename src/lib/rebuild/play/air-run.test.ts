import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { footballLineup } from "@/lib/park/football/brain/men";
import { lineupOf } from "@/lib/park/football/down";
import { LotGame } from "@/lib/park/football/lot/game";
import { AirPractice, orderOf, type AirEnd } from "./air-practice";
import { ALL_PLAYS } from "./design";
import { RUN, runCount, runGood, runLevel, runMode } from "./air-run";

describe("a run of balls in the jump-ball practice", () => {
  it("is alone for six balls and has the corner from the seventh", () => {
    const modes = Array.from({ length: 10 }, (_, k) => runMode(k, 6, "alone"));
    expect(modes.slice(0, 6)).toEqual(Array(6).fill("alone"));
    expect(modes.slice(6)).toEqual(Array(4).fill("covered"));
    // (Covering is his own choice, from the first ball.)
    expect(runMode(0, 6, "corner")).toBe("corner");
    expect(runMode(9, 6, "corner")).toBe("corner");
  });
  it("counts catches in a row, starts over on a miss, and never lowers the best", () => {
    const ends: AirEnd["kind"][] = ["caught", "saved", "caught", "dropped", "caught", "missed", "picked", "knocked", "caught", "caught"];
    let c = { row: 0, best: 2 };
    const rows = ends.map((kind) => (c = runCount(c, runGood("covered", kind))).row);
    expect(rows).toEqual([1, 2, 3, 0, 1, 0, 0, 0, 1, 2]);
    expect(c.best).toBe(3);
    // (A best brought from the phone stands until it is beaten.)
    expect(runCount({ row: 0, best: 9 }, true)).toEqual({ row: 1, best: 9 });
  });
  it("counts a stop, not a catch, when he covers", () => {
    expect(runGood("corner", "picked")).toBe(true);
    expect(runGood("corner", "knocked")).toBe(true);
    expect(runGood("corner", "caught")).toBe(false);
    expect(runGood("alone", "knocked")).toBe(false);
  });
  it("gives him a better corner the longer his run is, up to a top", () => {
    expect(runLevel(0)).toBeCloseTo(RUN.level);
    expect(runLevel(4)).toBeGreaterThan(runLevel(1));
    expect(runLevel(500)).toBe(RUN.most);
  });
  it("has him alone in it for the first balls and the corner from the seventh, with the Lot's own players", () => {
    const game = new LotGame("night", 5);
    const [thrower, snapper, a, b] = game.mates as [typeof game.me, typeof game.me, typeof game.me, typeof game.me];
    const [off, def] = [lineupOf([thrower, snapper, game.me, a, b]), footballLineup(game.team, 5)];
    const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!;
    const ball = (k: number) => {
      const mode = runMode(k, 6, "alone");
      return new AirPractice({ off, def, play, los: 62, rng: makeRng(k + 1) }, mode, orderOf(mode)[k % orderOf(mode).length]!, k % 2 ? 1 : -1, runLevel(0));
    };
    const [sixth, seventh] = [ball(5), ball(6)];
    // (Who is in it. Two passers who take turns and the corners who relieve each other stand on the field besides.)
    expect(sixth.free.men.length).toBe(1);
    expect(sixth.cb).toBeNull();
    expect(seventh.free.men.length).toBe(2);
    expect(seventh.cb).not.toBeNull();
    // (He is the receiver both times: his own man, not one of the other four.)
    expect(sixth.me.id).toBe(game.me.id);
    expect(seventh.me.id).toBe(game.me.id);
  });
});
