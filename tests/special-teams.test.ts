import { describe, expect, it } from "vitest";
import { specialTeamsPlay } from "../src/lib/special-teams";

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
  it("does not turn an ordinary pass into a kicking play", () => {
    expect(specialTeamsPlay("Pass", "Pass complete for 12 yards")).toBeNull();
  });
});