import { describe, expect, it } from "vitest";
import { byName, searching } from "./name-search";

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
