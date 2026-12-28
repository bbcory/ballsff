import { describe, expect, it } from "vitest";
import { drawnOnly } from "./drawn";

const post = (name: string) => ({ name, x: 0, z: 0, r: 1 });

describe("only what is drawn blocks", () => {
  const named = [post("city-lou"), post("city-dee")];
  const rest = [post("somebody"), post("somebody")];
  it("nobody blocks before anybody is drawn", () => {
    expect(drawnOnly(named, rest, () => false, () => false)).toEqual([]);
  });
  it("each named one blocks from when their model is in", () => {
    expect(drawnOnly(named, rest, (id) => id === "city-dee", () => false).map((p) => p.name)).toEqual(["city-dee"]);
  });
  it("the others block once they are built", () => {
    expect(drawnOnly(named, rest, () => true, () => true)).toHaveLength(4);
  });
});
