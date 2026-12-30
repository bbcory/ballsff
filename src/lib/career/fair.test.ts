import { afterEach, describe, expect, it } from "vitest";
import { boxGrade, CHART, fairClimb, fairNight, GRADES, SCOUTS, SPEND } from "./fair";
import { blankBuild } from "./math";
import { openOverall, openRest, scratch, usual } from "./open";
import { pieOf } from "./pie";
import { tables } from "./nfl/engine/tables";

const all = [GRADES, SCOUTS, CHART, SPEND];
afterEach(() => all.forEach((x) => (x.honest = false)));

describe("the fair rules", () => {
  it("are off until Cory says yes, and change nothing then", () => {
    expect(all.map((x) => x.honest)).toEqual([false, false, false, false]);
    expect(fairNight({ q: -1 }, 99)).toEqual({ q: -1 });
    expect(fairClimb(["me", "a", "b", "c"], "me", 4, 20)).toEqual(["me", "a", "b", "c"]);
  });
  it("a box score is worth what everybody would say", () => {
    expect(boxGrade("RB", { ryd: 120, rtd: 4 })).toBeGreaterThan(90);
    expect(boxGrade("WR", { recyd: 21, rec: 4 })).toBeLessThan(55);
    expect(boxGrade("QB", { pyd: 279, ptd: 2, rtd: 1 })).toBeGreaterThan(75);
    expect([boxGrade("LB", { tkl: 9 }), boxGrade("RB", { fum: 9 })]).toEqual([null, 20]);
  });
  it("a good night is never under an ordinary one, and he climbs one place a game, two after an A-", () => {
    SCOUTS.honest = CHART.honest = true;
    expect([fairNight({ q: -1 }, 62).q, fairNight({ q: -1 }, 63).q, fairNight({ q: -1 }, 80).q, fairNight({ q: 0.9 }, 80).q]).toEqual([-1, 0, 0.35, 0.9]);
    const up = ["me", "a", "b", "c"];
    expect([fairClimb(up, "me", 4, 70), fairClimb(up, "me", 4, 85), fairClimb(up, "me", 2, 70), fairClimb(["a", "b", "c", "me"], "me", 2, 85)]).toEqual([["a", "b", "me", "c"], ["a", "me", "b", "c"], up, ["a", "b", "c", "me"]]);
  });
  it("spent for him, a passer who picked accuracy and arm is no faster than usual, and as good overall", () => {
    const t = tables().QB!, bare = scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body[0]!)), was = openRest(t, bare);
    SPEND.honest = true;
    const x = openRest(t, bare);
    expect(was.ceil["spd"]).toBeGreaterThan(85);
    expect(x.ceil["spd"]).toBeLessThanOrEqual(Math.round(usual(t)["spd"]!));
    expect(Math.abs(openOverall(t, x.ceil) - openOverall(t, was.ceil))).toBeLessThanOrEqual(1);
  });
});
