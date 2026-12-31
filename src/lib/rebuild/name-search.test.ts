import { describe, expect, it } from "vitest";
import { byName, findPlayers, playerIndex, searching } from "./name-search";

const L = [{ n: "Marcus D'Antoni" }, { n: "José Álvarez" }, { n: "T.J. Marsh" }];
const found = (q: string) => byName(L, q).map((p) => p.n);

describe("search by name", () => {
  it("any part, any case, any order", () => {
    expect(found("MARC")).toEqual(["Marcus D'Antoni"]);
    expect(found("ant mar")).toEqual(["Marcus D'Antoni"]);
    expect(found("mar")).toEqual(["Marcus D'Antoni", "T.J. Marsh"]);
  });
  it("accents, dots and apostrophes don't count", () => {
    expect(found("jose alvarez")).toEqual(["José Álvarez"]);
    expect(found("tj")).toEqual(["T.J. Marsh"]);
    expect(found("dantoni")).toEqual(["Marcus D'Antoni"]);
  });
  it("nothing typed is everybody", () => {
    expect(found("  ")).toHaveLength(3);
    expect(searching("  ")).toBe(false);
    expect(searching("a")).toBe(true);
  });
});

describe("findPlayers", () => {
  const index = playerIndex([
    { id: "1", n: "A. J. Brown", pos: "WR", ovr: 88, team: "PHI", also: "Philadelphia Eagles PHI" },
    { id: "2", n: "Marcus Brown", pos: "CB", ovr: 92, team: "KC", also: "Kansas City Chiefs KC" },
    { id: "3", n: "Jo Smith", pos: "WR", ovr: 70, team: "KC", also: "Kansas City Chiefs KC" },
  ]);
  it("waits for two letters and puts the best first", () => {
    expect(findPlayers(index, "b")).toEqual([]);
    expect(findPlayers(index, "brown").map((p) => p.id)).toEqual(["2", "1"]);
  });
  it("finds by team, position and both", () => {
    expect(findPlayers(index, "chiefs").map((p) => p.id)).toEqual(["2", "3"]);
    expect(findPlayers(index, "wr").map((p) => p.id)).toEqual(["1", "3"]);
    expect(findPlayers(index, "kc wr").map((p) => p.id)).toEqual(["3"]);
    expect(findPlayers(index, "aj br").map((p) => p.id)).toEqual(["1"]);
  });
  it("stops at the number asked", () => expect(findPlayers(index, "br", 1)).toHaveLength(1));
});
