import { afterEach, describe, expect, it, vi } from "vitest";
import * as look from "./arcade";
import { againstWhite, apart } from "./team-colors";

const navy = { c: "#002244", c2: "#c60c30" };
const gold = { c: "#d3bc8d", c2: "#000000" };

describe("team colors side by side", () => {
  afterEach(() => vi.restoreAllMocks());
  it("changes nothing in the old look", () => {
    vi.spyOn(look, "arcadeOn").mockReturnValue(false);
    expect(apart(navy.c, navy)).toBe(navy.c);
    expect(againstWhite(gold)).toBe(gold);
  });
  it("new look: the second color, or white, when two are the same", () => {
    vi.spyOn(look, "arcadeOn").mockReturnValue(true);
    expect(apart("#002244", navy)).toBe("#c60c30");
    expect(apart("#000000", { c: "#000000", c2: "#000000" })).toBe("#f4f5f7");
    expect(apart("#97233f", navy)).toBe(navy.c);
  });
  it("new look: light gold wears black against white", () => {
    vi.spyOn(look, "arcadeOn").mockReturnValue(true);
    expect(againstWhite(gold).c).toBe("#000000");
    expect(againstWhite(navy)).toBe(navy);
  });
});
