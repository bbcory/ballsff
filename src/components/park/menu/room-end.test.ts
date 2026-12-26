import { describe, expect, it } from "vitest";
import { bestOf, names } from "./room-end";

const s = (o: object) => ({ pts: 0, reb: 0, ast: 0, stl: 0, blk: 0, tpm: 0, ...o });
describe("the end of a game with friends", () => {
  it("says the best thing somebody did, and one of it as one", () => {
    expect(bestOf(s({ pts: 9, reb: 4, blk: 3 }))).toBe("3 blocks");
    expect(bestOf(s({ reb: 7, ast: 2, tpm: 1 }))).toBe("7 rebounds");
    expect(bestOf(s({ stl: 1 }))).toBe("1 steal");
    expect(bestOf(s({ pts: 12 }))).toBe("");
  });
  it("names who is waited for the way it is said", () => {
    expect([[], ["Dre"], ["Dre", "Sam"], ["Dre", "Sam", "Tommy"]].map(names)).toEqual(["", "Dre", "Dre and Sam", "Dre, Sam and Tommy"]);
  });
});
