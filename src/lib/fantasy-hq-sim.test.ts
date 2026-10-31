import { describe, expect, it } from "vitest";
import { bracketByes } from "./fantasy-hq";

describe("playoff bracket byes", () => {
  it("8-team playoffs have no byes", () => expect(bracketByes(8)).toBe(0));
  it("6-team playoffs give the top 2 seeds byes", () => expect(bracketByes(6)).toBe(2));
});
