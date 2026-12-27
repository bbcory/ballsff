import { expect, it } from "vitest";
import { parkWord } from "@/components/rebuild/gameday/duel-hud";
it("Park has one word for early and one for late", () => {
  expect(["TOO SOON", "TOO EARLY", "TOO LATE", "OPEN"].map(parkWord)).toEqual(["EARLY", "EARLY", "LATE", "OPEN"]);
});
