import { describe, expect, it } from "vitest";
import { HANDS_AT, SWAT_AT } from "./football-moves2";

describe("where a hand meets the ball", () => {
  it("every swat meets the ball where an arm can reach, and has time to", () => {
    for (const [id, [ahead, right, up, frame]] of Object.entries(SWAT_AT)) {
      // (On his feet his palm is within an arm of his shoulder; the two that leave the ground go further.)
      if (id !== "swDive" && id !== "swFly") expect(Math.hypot(ahead, right, up - 0.8), id).toBeLessThan(0.75);
      // (Known half a second ahead: every one of them has time for all of it.)
      expect(frame / 30, id).toBeLessThan(0.46);
    }
  });
  it("every catch the picker can choose says where its hands are", () => {
    for (const id of ["ctTurnBack", "ctTurnLow", "ctHighBack", "ctFade", "ctBackHip", "ctOutFront", "ctOutLow", "ctPickOne", "ctMoss", "ctDive"]) expect(HANDS_AT[id], id).toBeDefined();
  });
});
