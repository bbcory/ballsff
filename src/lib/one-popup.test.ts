import { describe, expect, it } from "vitest";
import { firstOf } from "./one-popup";

describe("one pop-up a visit", () => {
  it("gives the place to the most important one", () => expect(firstOf(["whatsNew", "awards", "gameday"])).toBe("awards"));
  it("gives it to nobody when nobody asks", () => expect(firstOf([])).toBeNull());
});
