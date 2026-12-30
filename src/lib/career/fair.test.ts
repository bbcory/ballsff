import { afterEach, describe, expect, it } from "vitest";
import { boxGrade, CHART, fairClimb, fairNight, GRADES, SCOUTS, SPEND } from "./fair";
import { blankBuild } from "./math";
import { openOverall, openRest, scratch, usual } from "./open";
import { pieOf } from "./pie";
import { tables } from "./nfl/engine/tables";

const all = [GRADES, SCOUTS, CHART, SPEND];
afterEach(() => all.forEach((x) => (x.honest = true)));

describe("the fair rules", () => {
  it("are on (Cory, Dec 30, 2026); switched off, they change nothing", () => {
    expect(all.map((x) => x.honest)).toEqual([true, true, true, true]);
    all.forEach((x) => (x.honest = false));
    expect(fairNight({ q: -1 }, { grade: 99, won: true })).toEqual({ q: -1 });
    expect(fairClimb(["me", "a", "b", "c"], "me", 4, 3, [20])).toEqual(["me", "a", "b", "c"]);
  });
  it("a box score is worth what everybody would say", () => {
    expect(boxGrade("RB", { ryd: 120, rtd: 4 })).toBeGreaterThan(90);
    expect(boxGrade("WR", { recyd: 21, rec: 4 })).toBeLessThan(55);
    expect(boxGrade("QB", { pyd: 279, ptd: 2, rtd: 1 })).toBeGreaterThan(75);
    expect([boxGrade("LB", { tkl: 9 }), boxGrade("RB", { fum: 9 })]).toEqual([null, 20]);
  });
  it("a win with a B is never under an ordinary night; a loss and a B- are as before", () => {
    const q = (grade: number, won: boolean, was = -1) => fairNight({ q: was }, { grade, won }).q;
    expect([q(68, true), q(69, true), q(80, true), q(90, false), q(80, true, 0.9)]).toEqual([-1, 0, 0.35, -1, 0.9]);
  });
  it("he climbs one place a game, and starts after an A- or two good games in a row", () => {
    const up = ["me", "a", "b", "c"], at = (was: number, starters: number, grades: number[], order = up) => fairClimb(order, "me", was, starters, grades).indexOf("me") + 1;
    // (Cory's receiver: 4th, three start, 21 yards.)
    expect([at(4, 3, [70]), at(4, 3, [70, 60]), at(4, 3, [70, 71]), at(4, 3, [82])]).toEqual([4, 4, 3, 3]);
    expect([at(4, 1, [70]), at(2, 1, [90]), at(1, 1, [30]), at(2, 1, [90], ["a", "b", "c", "me"])]).toEqual([3, 1, 1, 4]);
  });
  it("take nothing back: whoever starts goes on starting where he would have, and no night is worth less than it was", () => {
    for (const order of [["me", "a", "b"], ["a", "me", "b"], ["a", "b", "me"]]) expect(fairClimb(order, "me", 1, 1, [40])).toEqual(order);
    for (const grade of [30, 69, 95]) for (const won of [true, false]) for (const q of [-1, 0.2, 1]) expect(fairNight({ q }, { grade, won }).q).toBeGreaterThanOrEqual(q);
  });
  it("spent for him, a passer who picked accuracy and arm is no faster than usual, and as good overall", () => {
    const t = tables().QB!, bare = scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body[0]!)), was = ((SPEND.honest = false), openRest(t, bare));
    SPEND.honest = true;
    const x = openRest(t, bare);
    expect(was.ceil["spd"]).toBeGreaterThan(85);
    expect(x.ceil["spd"]).toBeLessThanOrEqual(Math.round(usual(t)["spd"]!));
    expect(Math.abs(openOverall(t, x.ceil) - openOverall(t, was.ceil))).toBeLessThanOrEqual(1);
  });
});
