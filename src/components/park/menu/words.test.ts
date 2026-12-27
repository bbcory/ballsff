import { expect, it } from "vitest";
import { overMe, parkWord } from "@/components/rebuild/gameday/duel-hud";
it("Park has one word for early and one for late", () => {
  expect(["TOO SOON", "TOO EARLY", "TOO LATE", "OPEN"].map(parkWord)).toEqual(["EARLY", "EARLY", "LATE", "OPEN"]);
});
it("over his own head the Lot says what was done to him, over another man what he did", () => {
  expect([overMe("beat:juke:them1:me:2", "BROKE HIS ANKLES!", "me"), overMe("beat:juke:me:them1:2", "BROKE HIS ANKLES!", "me"), overMe("beat:dodge:me:them1:2", "SLIPPED HIM!", "me")]).toEqual(["HE GOT BY YOU", "BROKE HIS ANKLES!", "SLIPPED HIM!"]);
});
