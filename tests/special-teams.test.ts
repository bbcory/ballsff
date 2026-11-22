import { describe, expect, it } from "vitest";
import { specialTeamsPlay, touchdownTry } from "../src/lib/special-teams";

describe("football special-teams facts", () => {
  it("separates kickoff distance from returned yards", () => {
    const row = specialTeamsPlay("Kickoff", "H.Butker kicks 65 yards. X.Worthy returns for 24 yards to KC 29.");
    expect(row?.returnYards).toBe("24");
    expect(row?.kickDistance).toBe("65");
    expect(row?.kicker).toBe("H.Butker");
    expect(row?.outcome).toBe("24-yd return");
    expect(row?.spot).toBe("KC 29");
  });
  it("reads an ESPN return without a returns verb", () => {
    const row = specialTeamsPlay("Kickoff", "C.Boswell kicks 65 yards from PIT 35 to end zone. K.Turpin to DAL 27 for 27 yards (M.Killebrew).");
    expect(row?.returner).toBe("K.Turpin");
    expect(row?.returnYards).toBe("27");
  });
  it("does not call a touchback a return", () => {
    const row = specialTeamsPlay("Kickoff", "J.Tucker kicks 65 yards to end zone, Touchback.");
    expect(row?.outcome).toBe("Touchback");
    expect(row?.isReturn).toBe(false);
  });
  it("distinguishes fair catches from punt returns", () => {
    expect(specialTeamsPlay("Punt", "A.Cole punts 48 yards to KC 12, fair catch by X.Worthy.")?.outcome).toBe("Fair catch");
  });
  it("keeps an unreported return pending", () => {
    expect(specialTeamsPlay("Kickoff", "J.Tucker kicks off 65 yards.")?.outcome).toBe("Return pending");
  });
  it("does not interpret no good as good", () => {
    expect(specialTeamsPlay("Field Goal", "J.Elliott 48 yard field goal is No Good, Wide Left.")?.outcome).toBe("No good");
  });
  it("keeps a pending extra point pending", () => {
    expect(specialTeamsPlay("Extra Point", "Extra point attempt")?.outcome).toBe("Result pending");
  });
  it("recognizes blocked kicks", () => {
    expect(specialTeamsPlay("Punt", "A.Cole punt is blocked by J.Smith.")?.outcome).toBe("Blocked");
  });
  it("distinguishes a downed punt from a return", () => {
    expect(specialTeamsPlay("Punt", "A.Cole punts 51 yards to KC 8, downed by LV.")?.outcome).toBe("Downed");
  });
  it("recognizes a kick out of bounds", () => {
    expect(specialTeamsPlay("Kickoff", "J.Tucker kicks 60 yards, out of bounds at KC 5.")?.outcome).toBe("Out of bounds");
  });
  it("does not count a nullified return as the result", () => {
    expect(specialTeamsPlay("Punt", "A.Cole punts 51 yards. Return for 15 yards. PENALTY, No Play.")?.outcome).toBe("No play");
  });
  it("reports a made extra point", () => {
    expect(specialTeamsPlay("Extra Point", "J.Elliott extra point is GOOD.")?.outcome).toBe("Good");
  });
  it("shows the onside recovery", () => {
    expect(specialTeamsPlay("Kickoff", "Onside kick recovered by DAL at DAL 45.")?.outcome).toBe("Recovered by DAL at DAL 45");
  });
  it("preserves a muff and recovery", () => {
    expect(specialTeamsPlay("Punt", "A.Cole punts 40 yards. X.Worthy MUFFS catch, recovered by LV at KC 20.")?.outcome).toBe("Muffed · recovered by LV at KC 20");
  });
  it("recognizes a return touchdown", () => {
    expect(specialTeamsPlay("Kickoff Return Touchdown", "K.Turpin returns for 99 yards, TOUCHDOWN.")?.outcome).toBe("Return touchdown");
  });
  it("keeps a touchdown a touchdown when its text carries the extra point", () => {
    const pass = "(Shotgun) J.Goff pass short left to A.St. Brown for 9 yards, TOUCHDOWN. J.Bates extra point is GOOD, Center-H.Hatten, Holder-J.Fox.";
    expect(specialTeamsPlay("Passing Touchdown", pass)).toBeNull();
    expect(touchdownTry("Passing Touchdown", pass)).toEqual({ kind: "Extra point", outcome: "Good" });
    const run = "N.Chubb up the middle for 2 yards, TOUCHDOWN. K.Fairbairn extra point is No Good, Wide Right.";
    expect(specialTeamsPlay("Rushing Touchdown", run)).toBeNull();
    expect(touchdownTry("Rushing Touchdown", run)).toEqual({ kind: "Extra point", outcome: "No good" });
  });
  it("still reads a return touchdown as the return, with its try", () => {
    const text = "B.Aubrey kicks 65 yards. K.Turpin returns for 99 yards, TOUCHDOWN. C.McLaughlin extra point is GOOD.";
    expect(specialTeamsPlay("Kickoff Return Touchdown", text)?.kind).toBe("Kickoff");
    expect(specialTeamsPlay("Kickoff Return Touchdown", text)?.outcome).toBe("Return touchdown");
    expect(touchdownTry("Kickoff Return Touchdown", text)?.outcome).toBe("Good");
  });
  it("names the returner when the feed words a return touchdown without 'returns'", () => {
    const row = specialTeamsPlay("Kickoff Return Touchdown", "R.Fitzgerald kicks 51 yards from CAR 35 to BLT 14. D.Walker for 86 yards, TOUCHDOWN. R.Patterson extra point is GOOD, Center-N.Moore, Holder-R.Eckley.");
    expect(row?.kind).toBe("Kickoff");
    expect(row?.outcome).toBe("Return touchdown");
    expect(row?.returner).toBe("D.Walker");
    expect(row?.returnYards).toBe("86");
    expect(row?.kicker).toBe("R.Fitzgerald");
    expect(row?.kickDistance).toBe("51");
    expect(row?.spot).toBe("");
  });
  it("reads two-point tries after a touchdown", () => {
    expect(touchdownTry("Passing Touchdown", "J.Allen pass to K.Shakir for 5 yards, TOUCHDOWN. TWO-POINT CONVERSION ATTEMPT. J.Allen pass to D.Kincaid is complete. ATTEMPT SUCCEEDS.")).toEqual({ kind: "2-pt try", outcome: "Good" });
    expect(touchdownTry("Rushing Touchdown", "J.Cook for 1 yard, TOUCHDOWN. TWO-POINT CONVERSION ATTEMPT. J.Allen pass is incomplete. ATTEMPT FAILS.")).toEqual({ kind: "2-pt try", outcome: "No good" });
    expect(touchdownTry("Rushing Touchdown", "James Cook 11 Yd Run (Tyler Bass Kick)")).toBeNull();
    expect(touchdownTry("Pass", "Pass complete for 12 yards")).toBeNull();
  });
  it("uses the feed's play type for a kick with no result words", () => {
    expect(specialTeamsPlay("Field Goal Good", "Ryan Fitzgerald 45 Yd Field Goal")?.outcome).toBe("Good");
    expect(specialTeamsPlay("Field Goal Missed", "Ryan Fitzgerald 52 Yd Field Goal")?.outcome).toBe("No good");
    expect(specialTeamsPlay("Field Goal", "J.Elliott 61 yard field goal is No Good, Short.")?.outcome).toBe("No good");
  });
  it("does not turn an ordinary pass into a kicking play", () => {
    expect(specialTeamsPlay("Pass", "Pass complete for 12 yards")).toBeNull();
  });
});