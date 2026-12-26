import { describe, expect, it } from "vitest";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { bestOf, nextTeam } from "./room-end";

const s = (o: object) => ({ pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tpm: 0, ...o });
describe("the end of a game with friends", () => {
  it("says the best thing somebody did, and one of it as one", () => {
    expect(bestOf(s({ pts: 9, reb: 4, blk: 3 }))).toBe("3 blocks");
    expect(bestOf(s({ reb: 7, ast: 2, tpm: 1 }))).toBe("7 rebounds");
    expect(bestOf(s({ stl: 1 }))).toBe("1 steal");
    expect(bestOf(s({ pts: 12 }))).toBe("");
  });
  it("knows who comes next, and that nobody comes after the last", () => {
    expect(nextTeam(PARK_TEAMS[0]!.id)?.id).toBe(PARK_TEAMS[1]!.id);
    expect(nextTeam(PARK_TEAMS.at(-1)!.id)).toBeUndefined();
  });
});
